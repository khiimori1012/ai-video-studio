"""从完整成片生成适合手机传阅的两种 720p 预览。"""

from __future__ import annotations

import json
import math
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import Dict


PREVIEW_LIMIT = 5_000_000
PREVIEW_FORMATS = {
    "xiaohongshu": ("xiaohongshu_9x16.mp4", 720, 1280),
    "x": ("x_16x9.mp4", 1280, 720),
}


def probe_media(path: Path) -> dict:
    if not path.is_file():
        raise FileNotFoundError(f"找不到本地素材 {path}")
    result = subprocess.run(
        ["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(path.resolve())],
        check=False,
        capture_output=True,
        text=True,
    )
    if result.returncode:
        raise ValueError(f"无法读取视频或音频 {path}\n{result.stderr.strip()}")
    return json.loads(result.stdout)


def _encode_preview(source: Path, target: Path, width: int, height: int) -> None:
    info = probe_media(source)
    video = next((s for s in info["streams"] if s["codec_type"] == "video" and not s.get("disposition", {}).get("attached_pic")), None)
    audio = next((s for s in info["streams"] if s["codec_type"] == "audio"), None)
    if video is None or audio is None:
        raise ValueError(f"手机预览需要完整的音视频流，检查 {source}")
    duration = float(info.get("format", {}).get("duration", 0))
    if not math.isfinite(duration) or duration <= 0:
        raise ValueError(f"读不到成片时长，检查 {source}")

    # 用真实输入标记转换色彩。没有标记的 HD 成片按 BT.709 处理。
    color = ["all=bt709", "range=tv", "format=yuv420p"]
    for field, option in {
        "color_space": "ispace",
        "color_primaries": "iprimaries",
        "color_transfer": "itrc",
    }.items():
        if video.get(field) in (None, "unknown", "unspecified"):
            color.append(f"{option}=bt709")
    if video.get("color_range") not in ("tv", "pc"):
        source_range = "pc" if video.get("pix_fmt", "").startswith("yuvj") else "tv"
        color.append(f"irange={source_range}")
    filters = ",".join([
        "colorspace=" + ":".join(color),
        f"scale={width}:{height}:force_original_aspect_ratio=decrease:force_divisible_by=2",
        f"pad={width}:{height}:(ow-iw)/2:(oh-ih)/2",
        "setsar=1",
    ])

    # 给 MP4 索引和编码波动留出余量。长片优先保住音轨和完整时长。
    total_rate = int(PREVIEW_LIMIT * 0.94 * 8 / duration)
    channels = 1 if audio.get("channels") == 1 else 2
    audio_rate = min(96_000 if channels == 1 else 112_000, max(64_000, total_rate // 5))
    video_rate = min(3_500_000, total_rate - audio_rate)

    for _ in range(4):
        if video_rate < 48_000:
            break
        command = [
            "ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-y",
            "-i", str(source.resolve()), "-map", f"0:{video['index']}", "-map", f"0:{audio['index']}",
            "-vf", filters, "-c:v", "libx264", "-preset", "fast", "-pix_fmt", "yuv420p",
            "-b:v", str(video_rate), "-maxrate", str(round(video_rate * 1.35)), "-bufsize", str(video_rate * 2),
            "-colorspace", "bt709", "-color_trc", "bt709", "-color_primaries", "bt709", "-color_range", "tv",
            # 给 AAC 重编码的瞬时峰值留余量，保留音量和声画同步。
            "-af", "alimiter=limit=0.68:level=false:latency=true",
            "-c:a", "aac", "-b:a", str(audio_rate), "-ac", str(channels),
            "-map_metadata", "-1", "-map_chapters", "-1", "-movflags", "+faststart", str(target),
        ]
        proc = subprocess.run(command, check=False, capture_output=True, text=True)
        if proc.returncode:
            raise RuntimeError(f"生成手机预览失败 {source}\n{proc.stderr.strip()}")
        size = target.stat().st_size
        if 0 < size <= PREVIEW_LIMIT:
            return
        video_rate = int(video_rate * min(0.85, PREVIEW_LIMIT / max(1, size) * 0.9))

    raise RuntimeError(f"无法在保留 720p 画面和音轨的情况下将 {source.name} 压到 {PREVIEW_LIMIT:,} 字节。")


def write_phone_previews(sources: Dict[str, Path], out_dir: Path) -> Dict[str, Path]:
    """先确认每份预览满足上限，再用实测合格的文件替换旧预览。"""
    if not sources:
        return {}
    paths = {platform: out_dir / f"preview_{PREVIEW_FORMATS[platform][0]}" for platform in sources}
    original_paths = {path.resolve() for path in sources.values()}
    for source in sources.values():
        if not source.is_file():
            raise FileNotFoundError(f"找不到成片 {source}")
    if any(path.resolve() in original_paths for path in paths.values()):
        raise ValueError("预览输出路径与原片重合。")
    for path in paths.values():
        if path.is_dir():
            raise IsADirectoryError(f"预览文件的位置已被目录占用 {path}")

    out_dir.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix=".phone-preview-", dir=out_dir) as temp:
        for platform, source in sources.items():
            _, width, height = PREVIEW_FORMATS[platform]
            _encode_preview(source, Path(temp) / paths[platform].name, width, height)
        for path in paths.values():
            (Path(temp) / path.name).replace(path)
    return paths
