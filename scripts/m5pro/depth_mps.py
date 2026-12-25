#!/usr/bin/env python3
"""M5 Pro Apple GPU（MPS）深度灰模（Depth Map）视频转换工具。

用途：把真人/带版权画面的彩色参考视频，转为“近白远黑”的灰色深度剪影，
抹除五官、衣物花纹与台标，只保留站位、动作和镜头运镜，供 Google Flow 顺利过审。
原作者在 8GB Intel Mac CPU 跑 15 秒约 20 分钟；M5 Pro 20 核 GPU（MPS）+ 硬编码可提速 10~20 倍。
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import time
from pathlib import Path
from typing import List

os.environ.setdefault("HF_ENDPOINT", "https://hf-mirror.com")
os.environ.setdefault("HF_HUB_DISABLE_XET", "1")

import numpy as np
import torch
from PIL import Image
from transformers import AutoImageProcessor, AutoModelForDepthEstimation


MODEL_MAP = {
    "small": "depth-anything/Depth-Anything-V2-Small-hf",
    "base": "depth-anything/Depth-Anything-V2-Base-hf",
    "large": "depth-anything/Depth-Anything-V2-Large-hf",
}


def _pick_device() -> torch.device:
    if torch.backends.mps.is_available():
        return torch.device("mps")
    if torch.cuda.is_available():
        return torch.device("cuda")
    return torch.device("cpu")


def _probe_video(src: Path) -> tuple[int, int, float]:
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-select_streams",
        "v:0",
        "-show_entries",
        "stream=width,height,avg_frame_rate,r_frame_rate",
        "-of",
        "json",
        str(src),
    ]
    data = json.loads(subprocess.run(cmd, capture_output=True, text=True, check=True).stdout)
    st = data["streams"][0]
    w, h = int(st["width"]), int(st["height"])
    raw_fps = st.get("avg_frame_rate") or st.get("r_frame_rate") or "30/1"
    num, den = raw_fps.split("/")
    fps = float(num) / float(den) if float(den) else 30.0
    return w, h, fps


def _resolve_model_dir(size: str) -> str:
    """优先读本地缓存，其次通过 ModelScope 国内高速 CDN 下载，最后回退 HuggingFace。"""
    model_id = MODEL_MAP[size]
    cache_root = Path(__file__).resolve().parents[2] / "assets" / "models" / "ms_cache"
    try:
        from modelscope.hub.snapshot_download import snapshot_download

        return snapshot_download(model_id, cache_dir=str(cache_root))
    except Exception:
        return model_id


def convert_to_depth_video(
    src: Path,
    out_mp4: Path,
    size: str = "small",
    batch_size: int = 8,
    max_width: int = 1280,
) -> dict:
    t0 = time.perf_counter()
    device = _pick_device()
    model_id = MODEL_MAP[size]
    model_path = _resolve_model_dir(size)
    w, h, fps = _probe_video(src)

    # 等比缩放到偶数尺寸，兼顾清晰度与速度
    if w > max_width:
        scale = max_width / float(w)
        out_w = int(round(w * scale)) // 2 * 2
        out_h = int(round(h * scale)) // 2 * 2
    else:
        out_w = w // 2 * 2
        out_h = h // 2 * 2

    processor = AutoImageProcessor.from_pretrained(model_path)
    model = AutoModelForDepthEstimation.from_pretrained(model_path).to(device)
    model.eval()

    out_mp4.parent.mkdir(parents=True, exist_ok=True)

    # 1. 解码原始视频流（RGB24 管道直读，避免磁盘落盘几百张 PNG）
    dec_cmd = [
        "ffmpeg",
        "-v",
        "error",
        "-i",
        str(src),
        "-vf",
        f"scale={out_w}:{out_h}",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgb24",
        "-",
    ]
    # 2. 用苹果 VideoToolbox 硬件编码直出无声灰模 MP4
    enc_cmd = [
        "ffmpeg",
        "-y",
        "-v",
        "error",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "gray",
        "-s",
        f"{out_w}x{out_h}",
        "-r",
        f"{fps:.4f}",
        "-i",
        "-",
        "-an",
        "-c:v",
        "h264_videotoolbox",
        "-b:v",
        "4M",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        str(out_mp4),
    ]

    dec = subprocess.Popen(dec_cmd, stdout=subprocess.PIPE)
    enc = subprocess.Popen(enc_cmd, stdin=subprocess.PIPE)
    assert dec.stdout is not None and enc.stdin is not None

    frame_bytes = out_w * out_h * 3
    batch: List[Image.Image] = []
    total_frames = 0

    def _flush(imgs: List[Image.Image]) -> None:
        nonlocal total_frames
        if not imgs:
            return
        inputs = processor(images=imgs, return_tensors="pt")
        inputs = {k: v.to(device) for k, v in inputs.items()}
        with torch.no_grad():
            outputs = model(**inputs)
            predicted = outputs.predicted_depth
        # 插值回目标宽高，每帧归一化到 0~255（近白远黑）
        interp = torch.nn.functional.interpolate(
            predicted.unsqueeze(1),
            size=(out_h, out_w),
            mode="bicubic",
            align_corners=False,
        ).squeeze(1)
        arr = interp.detach().cpu().numpy()
        for depth in arr:
            d_min = float(depth.min())
            d_max = float(depth.max())
            if d_max - d_min > 1e-6:
                norm = ((depth - d_min) / (d_max - d_min) * 255.0).clip(0, 255).astype(np.uint8)
            else:
                norm = np.zeros((out_h, out_w), dtype=np.uint8)
            enc.stdin.write(norm.tobytes())
            total_frames += 1

    try:
        while True:
            raw = dec.stdout.read(frame_bytes)
            if not raw or len(raw) < frame_bytes:
                break
            np_img = np.frombuffer(raw, dtype=np.uint8).reshape((out_h, out_w, 3))
            batch.append(Image.fromarray(np_img))
            if len(batch) >= batch_size:
                _flush(batch)
                batch.clear()
        if batch:
            _flush(batch)
            batch.clear()
    finally:
        dec.stdout.close()
        enc.stdin.close()
        dec.wait()
        rc = enc.wait()
        if rc != 0:
            raise RuntimeError(f"ffmpeg 硬件编码深度灰模失败，退出码 {rc}")

    elapsed = round(time.perf_counter() - t0, 2)
    return {
        "device": str(device),
        "model": model_id,
        "input": str(src.resolve()),
        "output": str(out_mp4.resolve()),
        "resolution": f"{out_w}x{out_h}",
        "fps": round(fps, 3),
        "frames": total_frames,
        "elapsed_sec": elapsed,
        "frames_per_sec": round(total_frames / max(elapsed, 0.01), 2),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="M5 Pro Apple GPU（MPS）深度灰模视频转换工具")
    parser.add_argument("input", type=Path, help="输入参考视频路径")
    parser.add_argument("--out", type=Path, required=True, help="输出深度灰模 MP4 路径")
    parser.add_argument("--size", choices=["small", "base", "large"], default="small", help="模型档位（默认 small 最快，精度更高可选 base/large）")
    parser.add_argument("--batch-size", type=int, default=8, help="GPU 批处理帧数（64GB 内存默认 8 非常稳）")
    parser.add_argument("--max-width", type=int, default=1280, help="最大宽度限制（默认 1280）")
    args = parser.parse_args()

    info = convert_to_depth_video(
        src=args.input,
        out_mp4=args.out,
        size=args.size,
        batch_size=args.batch_size,
        max_width=args.max_width,
    )
    print(json.dumps(info, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
