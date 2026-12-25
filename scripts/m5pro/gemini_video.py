#!/usr/bin/env python3
"""Gemini API 后台全自动出片工具（融合 @leaf_sanren 4 大防坑规则与 ai-video-studio 安全读键）。

内置硬护栏：
1. 自动从环境变量 / .env 读取 Key，绝不打印明文；
2. 参考视频自动用 ffmpeg 去音轨；超过 10 秒自动按段切分（每段预留 +0.15s 安全余量）；
3. 默认 360p 试样（避免误按 720p 一条花 $1.58）；提交前先跑 --prepare 展示费用预估；
4. 出片完成后支持一键回填原音轨，并生成 6 帧并排对比验收图。
"""

from __future__ import annotations

import argparse
import base64
import json
import math
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT / "src"))
sys.path.insert(0, str(Path(__file__).resolve().parent))

from media_probe import make_contact_sheet, probe_media  # noqa: E402
from studio.config import get_google_api_key  # noqa: E402

# 经验单价参考（美元/秒，按作者实测 9.5 秒 720p ≈ $1.58 换算；实际以 Google Cloud 结算为准）
EST_USD_PER_SEC = {
    "360p": 0.055,
    "720p": 0.166,
    "1080p": 0.25,
}


def list_video_models() -> List[Dict[str, str]]:
    key = get_google_api_key()
    if not key:
        raise RuntimeError("未检测到 Google API Key（请检查 GEMINI_API_KEY / .env）")
    url = f"https://generativelanguage.googleapis.com/v1beta/models?pageSize=200&key={key}"
    req = urllib.request.Request(url, headers={"User-Agent": "ai-video-studio"})
    with urllib.request.urlopen(req, timeout=20) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    found = []
    for m in data.get("models", []):
        name = str(m.get("name", ""))
        low = name.lower()
        if any(tok in low for tok in ("omni", "veo", "video", "imagen", "nano-banana")):
            found.append(
                {
                    "name": name.replace("models/", ""),
                    "displayName": m.get("displayName", ""),
                    "methods": ",".join(m.get("supportedGenerationMethods", [])),
                }
            )
    return found


def prepare_reference_segments(
    ref_video: Path,
    work_dir: Path,
    resolution: str = "360p",
    max_seg_sec: float = 9.8,
    overlap_sec: float = 1.0,
) -> Dict[str, Any]:
    """按 Gemini API 硬边界预处理参考视频：剥离音轨 + 超 10 秒切段 + 计算预估费用。"""
    work_dir.mkdir(parents=True, exist_ok=True)
    info = probe_media(ref_video)
    total_dur = info["duration_sec"]
    if total_dur <= 0:
        raise ValueError(f"无法读取参考视频时长: {ref_video}")

    # 保存原音轨供成片回填
    orig_audio = work_dir / "original_audio.m4a"
    has_audio = info["has_audio"]
    if has_audio:
        subprocess.run(
            ["ffmpeg", "-y", "-i", str(ref_video), "-vn", "-c:a", "aac", "-b:a", "192k", str(orig_audio)],
            check=True,
            capture_output=True,
        )

    segments: List[Dict[str, Any]] = []
    if total_dur <= 10.0:
        out_seg = work_dir / "ref_seg_01_nosound.mp4"
        subprocess.run(
            ["ffmpeg", "-y", "-i", str(ref_video), "-an", "-c:v", "copy", str(out_seg)],
            check=True,
            capture_output=True,
        )
        # 目标生成时长比参考视频少留 0.15s，避免“参考片比生成时长短”被拒
        safe_target = max(1.0, round(total_dur - 0.15, 2))
        segments.append(
            {
                "index": 1,
                "start_sec": 0.0,
                "end_sec": round(total_dur, 3),
                "ref_duration_sec": round(total_dur, 3),
                "recommended_target_sec": safe_target,
                "file": str(out_seg.resolve()),
            }
        )
    else:
        step = max(1.0, max_seg_sec - overlap_sec)
        count = max(2, math.ceil((total_dur - overlap_sec) / step))
        for idx in range(count):
            start = round(idx * step, 3)
            end = round(min(total_dur, start + max_seg_sec), 3)
            seg_dur = round(end - start, 3)
            if seg_dur < 1.5:
                break
            out_seg = work_dir / f"ref_seg_{idx+1:02d}_nosound.mp4"
            subprocess.run(
                [
                    "ffmpeg",
                    "-y",
                    "-ss",
                    f"{start:.3f}",
                    "-t",
                    f"{seg_dur:.3f}",
                    "-i",
                    str(ref_video),
                    "-an",
                    "-c:v",
                    "h264_videotoolbox",
                    "-b:v",
                    "5M",
                    "-pix_fmt",
                    "yuv420p",
                    str(out_seg),
                ],
                check=True,
                capture_output=True,
            )
            segments.append(
                {
                    "index": idx + 1,
                    "start_sec": start,
                    "end_sec": end,
                    "ref_duration_sec": seg_dur,
                    "recommended_target_sec": max(1.0, round(seg_dur - 0.15, 2)),
                    "file": str(out_seg.resolve()),
                }
            )

    total_gen_sec = sum(s["recommended_target_sec"] for s in segments)
    rate = EST_USD_PER_SEC.get(resolution, 0.055)
    est_usd = round(total_gen_sec * rate, 2)

    plan = {
        "source_video": str(ref_video.resolve()),
        "source_duration_sec": total_dur,
        "has_original_audio": has_audio,
        "original_audio_file": str(orig_audio.resolve()) if has_audio else None,
        "resolution": resolution,
        "segments_count": len(segments),
        "estimated_usd_approx": est_usd,
        "note": "估算仅作花钱前参考（实际费用以服务方账单为准）",
        "segments": segments,
    }
    plan_file = work_dir / "prepare_plan.json"
    plan_file.write_text(json.dumps(plan, ensure_ascii=False, indent=2), encoding="utf-8")
    return plan


def mux_audio_and_compare(
    orig_video: Path,
    gen_video: Path,
    out_mp4: Path,
    compare_png: Path,
) -> Dict[str, str]:
    """把原视频音轨配回成片，并生成 6 帧并排对比验收图。"""
    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    orig_info = probe_media(orig_video)
    if orig_info["has_audio"]:
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-i",
                str(gen_video),
                "-i",
                str(orig_video),
                "-map",
                "0:v:0",
                "-map",
                "1:a:0",
                "-c:v",
                "copy",
                "-c:a",
                "aac",
                "-b:a",
                "192k",
                "-shortest",
                str(out_mp4),
            ],
            check=True,
            capture_output=True,
        )
    else:
        out_mp4.write_bytes(gen_video.read_bytes())

    sheet = make_contact_sheet(orig_video, out_mp4, compare_png, num_frames=6)
    return {
        "final_mp4": str(out_mp4.resolve()),
        "compare_png": str(sheet.resolve()),
    }


def _extract_video_bytes(obj: Any) -> Optional[bytes]:
    if isinstance(obj, dict):
        mime = str(obj.get("mime_type") or obj.get("mimeType") or "").lower()
        data = obj.get("data")
        if isinstance(data, str) and len(data) > 20_000 and ("video" in mime or "mp4" in mime or not mime):
            try:
                return base64.b64decode(data)
            except Exception:
                pass
        for k, v in obj.items():
            if k == "data":
                continue
            found = _extract_video_bytes(v)
            if found:
                return found
    elif isinstance(obj, list):
        for item in obj:
            found = _extract_video_bytes(item)
            if found:
                return found
    return None


def submit_omni_interaction(
    prompt: str,
    model: str,
    out_mp4: Path,
    ref_video: Optional[Path] = None,
    ref_images: Optional[List[Path]] = None,
    resolution: str = "360p",
    poll_timeout_sec: int = 360,
) -> Dict[str, Any]:
    """异步提交到 Gemini Omni 视频接口并轮询下载（需显式加 --confirm 才会真正花额度）。"""
    key = get_google_api_key()
    if not key:
        raise RuntimeError("未找到 Google API Key")

    parts: List[Dict[str, Any]] = [{"type": "text", "text": f"{prompt}\nOutput resolution: {resolution}."}]
    if ref_video:
        info = probe_media(ref_video)
        if info["has_audio"]:
            raise RuntimeError("安全拦截：参考视频仍带音轨，请先运行 --prepare 去掉声音后再提交！")
        if info["duration_sec"] > 10.05:
            raise RuntimeError("安全拦截：参考视频超过 10 秒，请先运行 --prepare 切片后再提交！")
        parts.append(
            {
                "type": "video",
                "mime_type": "video/mp4",
                "data": base64.b64encode(ref_video.read_bytes()).decode("ascii"),
            }
        )
    for img in ref_images or []:
        mime = "image/png" if img.suffix.lower() == ".png" else "image/jpeg"
        parts.append(
            {
                "type": "image",
                "mime_type": mime,
                "data": base64.b64encode(img.read_bytes()).decode("ascii"),
            }
        )

    base_url = "https://generativelanguage.googleapis.com/v1beta/interactions"
    payload = json.dumps({"model": model, "input": parts if len(parts) > 1 else parts[0]["text"]}).encode("utf-8")
    req = urllib.request.Request(
        f"{base_url}?key={key}",
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=180) as resp:
            body = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        err_txt = exc.read().decode("utf-8", errors="ignore")[:500]
        raise RuntimeError(f"提交失败 ({exc.code}): {err_txt}") from exc

    inter_id = body.get("id")
    t0 = time.perf_counter()
    while time.perf_counter() - t0 < poll_timeout_sec:
        status = str(body.get("status", "")).lower()
        if status in {"completed", "failed", "cancelled", ""}:
            break
        if not inter_id:
            break
        time.sleep(5)
        poll_req = urllib.request.Request(f"{base_url}/{inter_id}?key={key}", method="GET")
        with urllib.request.urlopen(poll_req, timeout=60) as presp:
            body = json.loads(presp.read().decode("utf-8"))

    video_bytes = _extract_video_bytes(body)
    if not video_bytes:
        raise RuntimeError(f"未在响应中拿到视频数据，最终状态={body.get('status')}，摘要={json.dumps(body, ensure_ascii=False)[:400]}")

    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    out_mp4.write_bytes(video_bytes)
    return {
        "interaction_id": inter_id,
        "status": body.get("status"),
        "output_mp4": str(out_mp4.resolve()),
        "bytes": len(video_bytes),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Gemini API 后台出片与防坑预处理工具")
    sub = parser.add_subparsers(dest="cmd", required=True)

    sub.add_parser("list-models", help="查询当前账号可用的 Gemini 视频/生图模型")

    p_prep = sub.add_parser("prepare", help="剥离音轨 + ≤10s 切段 + 输出费用预估（零扣费）")
    p_prep.add_argument("ref_video", type=Path)
    p_prep.add_argument("--work-dir", type=Path, required=True)
    p_prep.add_argument("--resolution", choices=["360p", "720p", "1080p"], default="360p")

    p_mux = sub.add_parser("mux-compare", help="把原音轨配回成片，并输出 6 帧并排对比图")
    p_mux.add_argument("orig_video", type=Path)
    p_mux.add_argument("gen_video", type=Path)
    p_mux.add_argument("--out-mp4", type=Path, required=True)
    p_mux.add_argument("--out-png", type=Path, required=True)

    p_sub = sub.add_parser("submit", help="异步提交出片请求（必须显式传 --confirm 才发请求）")
    p_sub.add_argument("--prompt", required=True)
    p_sub.add_argument("--model", default="gemini-omni-1.2-flash")
    p_sub.add_argument("--ref-video", type=Path, default=None)
    p_sub.add_argument("--ref-image", type=Path, action="append", default=[])
    p_sub.add_argument("--resolution", choices=["360p", "720p", "1080p"], default="360p")
    p_sub.add_argument("--out", type=Path, required=True)
    p_sub.add_argument("--confirm", action="store_true", help="显式确认扣额度后才真正提交")

    args = parser.parse_args()
    if args.cmd == "list-models":
        print(json.dumps(list_video_models(), ensure_ascii=False, indent=2))
    elif args.cmd == "prepare":
        plan = prepare_reference_segments(args.ref_video, args.work_dir, resolution=args.resolution)
        print(json.dumps(plan, ensure_ascii=False, indent=2))
    elif args.cmd == "mux-compare":
        res = mux_audio_and_compare(args.orig_video, args.gen_video, args.out_mp4, args.out_png)
        print(json.dumps(res, ensure_ascii=False, indent=2))
    elif args.cmd == "submit":
        if not args.confirm:
            raise SystemExit("安全拦截：未传 --confirm。请先用 prepare 核对预估费用，确认后再加 --confirm 提交。")
        res = submit_omni_interaction(
            prompt=args.prompt,
            model=args.model,
            out_mp4=args.out,
            ref_video=args.ref_video,
            ref_images=args.ref_image,
            resolution=args.resolution,
        )
        print(json.dumps(res, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
