#!/usr/bin/env python3
"""M5 Pro 媒体精准探测、整数帧对齐、音轨分离与 6 帧并排对照图工具。

专治 Editroom MCP 转场报错（差 1 帧）、并发音轨丢块，以及出片前后 6 帧并排验收。
"""

from __future__ import annotations

import argparse
import json
import math
import subprocess
import tempfile
from fractions import Fraction
from pathlib import Path
from typing import Any, Dict, List, Optional


def probe_media(path: Path) -> Dict[str, Any]:
    """用 ffprobe 读取精确帧率、真实时长、分辨率与音视频流信息。"""
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-show_format",
        "-show_streams",
        "-of",
        "json",
        str(path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=True)
    data = json.loads(res.stdout)
    streams = data.get("streams", [])
    fmt = data.get("format", {})

    v_stream = next((s for s in streams if s.get("codec_type") == "video"), None)
    a_stream = next((s for s in streams if s.get("codec_type") == "audio"), None)

    duration = float(fmt.get("duration") or (v_stream or {}).get("duration") or (a_stream or {}).get("duration") or 0.0)
    fps = 30.0
    width = 0
    height = 0
    nb_frames = 0
    if v_stream:
        raw_fps = v_stream.get("avg_frame_rate") or v_stream.get("r_frame_rate") or "30/1"
        if raw_fps and raw_fps != "0/0":
            fps = float(Fraction(raw_fps))
        width = int(v_stream.get("width") or 0)
        height = int(v_stream.get("height") or 0)
        if v_stream.get("nb_frames") and str(v_stream["nb_frames"]).isdigit():
            nb_frames = int(v_stream["nb_frames"])
        else:
            nb_frames = int(round(duration * fps))

    # 向下取整帧对应的精确安全时长（防止 Editroom 同轨撞帧或转场差 1 帧报错）
    aligned_frames = max(1, int(math.floor(duration * fps))) if v_stream else 0
    aligned_duration = round(aligned_frames / fps, 6) if v_stream and fps > 0 else round(duration, 6)

    return {
        "path": str(path.resolve()),
        "duration_sec": round(duration, 6),
        "aligned_frames": aligned_frames,
        "aligned_duration_sec": aligned_duration,
        "fps": round(fps, 4),
        "width": width,
        "height": height,
        "has_video": v_stream is not None,
        "has_audio": a_stream is not None,
        "video_codec": (v_stream or {}).get("codec_name"),
        "audio_codec": (a_stream or {}).get("codec_name"),
    }


def split_audio_video(src: Path, out_dir: Path, use_hw: bool = True) -> Dict[str, str]:
    """把带声音的视频拆成纯画面无声视频 + 独立 WAV 音轨，避免 Editroom 多光标并发丢声。"""
    out_dir.mkdir(parents=True, exist_ok=True)
    stem = src.stem
    video_only = out_dir / f"{stem}_nosound.mp4"
    audio_only = out_dir / f"{stem}_audio.wav"

    subprocess.run(
        ["ffmpeg", "-y", "-i", str(src), "-an", "-c:v", "copy", str(video_only)],
        check=True,
        capture_output=True,
    )
    info = probe_media(src)
    result = {"video_only": str(video_only.resolve()), "audio_only": ""}
    if info["has_audio"]:
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-i",
                str(src),
                "-vn",
                "-acodec",
                "pcm_s16le",
                "-ar",
                "48000",
                "-ac",
                "2",
                str(audio_only),
            ],
            check=True,
            capture_output=True,
        )
        result["audio_only"] = str(audio_only.resolve())
    return result


def make_contact_sheet(
    left_video: Path,
    right_video: Optional[Path],
    out_png: Path,
    num_frames: int = 6,
    tile_width: int = 420,
) -> Path:
    """从原片与成片各抽 N 帧拼成上下（或单条横排）对比图，一眼验收构图/换角/穿帮。"""
    out_png.parent.mkdir(parents=True, exist_ok=True)

    def _extract_strip(vid: Path, dst_strip: Path, label: str) -> None:
        info = probe_media(vid)
        dur = max(info["duration_sec"], 0.2)
        timestamps = [dur * (i + 0.5) / num_frames for i in range(num_frames)]
        frames: List[Path] = []
        with tempfile.TemporaryDirectory() as td:
            td_path = Path(td)
            for idx, ts in enumerate(timestamps):
                fp = td_path / f"f_{idx:02d}.png"
                subprocess.run(
                    [
                        "ffmpeg",
                        "-y",
                        "-ss",
                        f"{ts:.3f}",
                        "-i",
                        str(vid),
                        "-frames:v",
                        "1",
                        "-vf",
                        f"scale={tile_width}:-2",
                        str(fp),
                    ],
                    check=True,
                    capture_output=True,
                )
                frames.append(fp)
            # 横向拼接
            inputs: List[str] = []
            for f in frames:
                inputs.extend(["-i", str(f)])
            filter_str = f"hstack=inputs={len(frames)}"
            subprocess.run(
                ["ffmpeg", "-y", *inputs, "-filter_complex", filter_str, str(dst_strip)],
                check=True,
                capture_output=True,
            )

    with tempfile.TemporaryDirectory() as td:
        td_path = Path(td)
        strip_a = td_path / "strip_a.png"
        _extract_strip(left_video, strip_a, "Original")
        if right_video is None:
            out_png.write_bytes(strip_a.read_bytes())
        else:
            strip_b = td_path / "strip_b.png"
            _extract_strip(right_video, strip_b, "Generated")
            # 统一宽度后上下拼接
            subprocess.run(
                [
                    "ffmpeg",
                    "-y",
                    "-i",
                    str(strip_a),
                    "-i",
                    str(strip_b),
                    "-filter_complex",
                    "[1:v][0:v]scale2ref=w=iw:h=ow/mdar[b][a];[a][b]vstack=inputs=2",
                    str(out_png),
                ],
                check=True,
                capture_output=True,
            )
    return out_png


def main() -> None:
    parser = argparse.ArgumentParser(description="M5 Pro 媒体精准探测、分轨与 6 帧对照图工具")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_probe = sub.add_parser("probe", help="探测单个或多个媒体文件的精确帧长")
    p_probe.add_argument("files", nargs="+", type=Path)

    p_split = sub.add_parser("split", help="拆分无声视频与独立 WAV 音轨（专治 Editroom 并发丢声）")
    p_split.add_argument("video", type=Path)
    p_split.add_argument("--out-dir", type=Path, required=True)

    p_sheet = sub.add_parser("compare", help="抽 6 帧生成原片 vs 成片上下对照验收图")
    p_sheet.add_argument("left", type=Path)
    p_sheet.add_argument("--right", type=Path, default=None)
    p_sheet.add_argument("--out", type=Path, required=True)
    p_sheet.add_argument("--frames", type=int, default=6)

    args = parser.parse_args()
    if args.cmd == "probe":
        results = [probe_media(p) for p in args.files]
        print(json.dumps(results, ensure_ascii=False, indent=2))
    elif args.cmd == "split":
        res = split_audio_video(args.video, args.out_dir)
        print(json.dumps(res, ensure_ascii=False, indent=2))
    elif args.cmd == "compare":
        out = make_contact_sheet(args.left, args.right, args.out, num_frames=args.frames)
        print(json.dumps({"contact_sheet": str(out.resolve())}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
