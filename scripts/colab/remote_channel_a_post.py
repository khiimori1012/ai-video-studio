#!/usr/bin/env python3
"""Colab 通道 A（后期提质）：60fps 丝滑补帧（RIFE v4.26 / FFmpeg 光流）+ Real-ESRGAN 超分（spandrel）+ 电影级调色。

既可直接由 `colab exec` / `colab run` 投递到 Colab A100/L4 GPU 执行，
也支持在本机以 `--interp-engine ffmpeg --upscale none` 运行做端到端闭环验收。
"""

from __future__ import annotations

import argparse
import json
import math
import os
import shutil
import subprocess
import sys
import time
import urllib.request
import zipfile
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple


VIDEO_EXTENSIONS = {".mp4", ".mov", ".mkv", ".webm", ".m4v"}

REAL_ESRGAN_URLS = {
    "x2": (
        "RealESRGAN_x2plus.pth",
        "https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.1/RealESRGAN_x2plus.pth",
    ),
    "x4": (
        "RealESRGAN_x4plus.pth",
        "https://github.com/xinntao/Real-ESRGAN/releases/download/v0.1.0/RealESRGAN_x4plus.pth",
    ),
}

RIFE_HF_REPO = "hzwer/RIFE"
RIFE_ZIP_NAME = "RIFEv4.26_0921.zip"
RIFE_DIRECT_URL = f"https://huggingface.co/{RIFE_HF_REPO}/resolve/main/{RIFE_ZIP_NAME}"

# 电影级调色预设（贴合 ai-video-studio 苹果官网 / 暖白杂志浅色风，兼顾电影清透感）
GRADE_FILTERS: Dict[str, str] = {
    # 默认：清亮暖白杂志质感——轻微提亮高光、克制增加反差与自然饱和、极轻微暖色调微调与局部微锐化
    "warm_editorial": (
        "eq=contrast=1.05:brightness=0.015:saturation=1.06:gamma=1.01,"
        "colorbalance=rs=0.015:gs=0.005:bs=-0.015:rm=0.01:bm=-0.01,"
        "unsharp=5:5:0.45:3:3:0.15"
    ),
    # 电影清透高动态：轻微冷暗暖亮对比 + 干净锐度
    "cinematic_clean": (
        "eq=contrast=1.08:brightness=0.005:saturation=1.08:gamma=0.99,"
        "colorbalance=rs=-0.015:bs=0.02:rh=0.02:gh=0.008:bh=-0.015,"
        "unsharp=5:5:0.55:3:3:0.20"
    ),
    # 中性保真：仅轻度恢复清晰度，不改变原片白平衡
    "neutral": "unsharp=5:5:0.25:3:3:0.0",
}

TARGET_LONG_EDGE: Dict[str, Optional[int]] = {
    "source": None,
    "1080p": 1920,
    "2k": 2560,
    "4k": 3840,
}


def log(msg: str) -> None:
    print(f"[channel-a] {msg}", flush=True)


def probe_video(path: Path) -> Dict[str, Any]:
    """用 ffprobe 读取输入视频真实分辨率、帧率、时长与是否含音轨。"""
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-print_format",
        "json",
        "-show_streams",
        "-show_format",
        str(path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=True)
    data = json.loads(res.stdout)
    vstream = next((s for s in data.get("streams", []) if s.get("codec_type") == "video"), None)
    if not vstream:
        raise RuntimeError(f"未在 {path} 中检测到视频流")
    astream = next((s for s in data.get("streams", []) if s.get("codec_type") == "audio"), None)

    fps_raw = vstream.get("avg_frame_rate") or vstream.get("r_frame_rate") or "24/1"
    if "/" in str(fps_raw):
        num, den = str(fps_raw).split("/", 1)
        fps = float(num) / max(1.0, float(den))
    else:
        fps = float(fps_raw)

    duration = float(vstream.get("duration") or data.get("format", {}).get("duration") or 0.0)
    return {
        "width": int(vstream["width"]),
        "height": int(vstream["height"]),
        "fps": fps,
        "duration_sec": duration,
        "has_audio": astream is not None,
        "codec": str(vstream.get("codec_name", "")),
    }


def compute_target_dimensions(src_w: int, src_h: int, target_res: str) -> Tuple[int, int]:
    """保持原始横竖屏比例计算目标偶数宽高（1080p / 2k / 4k / source）。"""
    long_target = TARGET_LONG_EDGE[target_res]
    if long_target is None:
        return (src_w // 2 * 2, src_h // 2 * 2)

    long_src = max(src_w, src_h)
    scale = long_target / float(long_src)
    out_w = max(2, int(round(src_w * scale)) // 2 * 2)
    out_h = max(2, int(round(src_h * scale)) // 2 * 2)
    return out_w, out_h


def resolve_upscale_mode(src_w: int, src_h: int, target_res: str, requested: str, has_cuda: bool) -> str:
    """根据原片分辨率、目标画质与显卡环境自动决定超分倍数（避免给已是 4K 的素材重复超分）。"""
    if requested == "none":
        return "none"
    if not has_cuda and requested == "auto":
        return "none"
    if requested in ("x2", "x4"):
        return requested

    # auto 模式：仅当需要放大且具备 CUDA 时开启神经超分
    out_w, out_h = compute_target_dimensions(src_w, src_h, target_res)
    ratio = max(out_w / max(1, src_w), out_h / max(1, src_h))
    if max(src_w, src_h) >= 3800 or ratio <= 1.05:
        return "none"
    return "x4" if ratio > 2.2 else "x2"


def ensure_colab_dependencies(need_rife: bool, need_upscale: bool) -> None:
    """在 Colab Linux GPU 环境下按需安装最小依赖（绝不触碰本机 macOS 环境）。"""
    if sys.platform != "linux":
        return
    packages: List[str] = []
    if need_rife:
        for mod, pkg in (("cv2", "opencv-python-headless"), ("huggingface_hub", "huggingface_hub")):
            try:
                __import__(mod)
            except ImportError:
                packages.append(pkg)
    if need_upscale:
        try:
            __import__("spandrel")
        except ImportError:
            packages.append("spandrel")
    if packages:
        log(f"正在 Colab GPU 环境安装通道 A 依赖：{', '.join(packages)}")
        subprocess.run([sys.executable, "-m", "pip", "install", "-q", *packages], check=True)


def download_file(url: str, dst: Path) -> Path:
    dst.parent.mkdir(parents=True, exist_ok=True)
    if dst.exists() and dst.stat().st_size > 100_000:
        return dst
    tmp = dst.with_suffix(dst.suffix + ".part")
    log(f"下载权重：{url} -> {dst.name}")
    urllib.request.urlretrieve(url, tmp)
    tmp.replace(dst)
    return dst


def ensure_rife_model(cache_dir: Path) -> Path:
    """下载并解压官方 hzwer/RIFE v4.26 权重包，返回含 RIFE_HDv3.py 与 flownet.pkl 的目录。"""
    extract_root = cache_dir / "rife_v426"
    existing = _find_rife_dir(extract_root)
    if existing:
        return existing

    zip_path = cache_dir / RIFE_ZIP_NAME
    if not zip_path.exists() or zip_path.stat().st_size < 1_000_000:
        try:
            from huggingface_hub import hf_hub_download

            downloaded = hf_hub_download(
                repo_id=RIFE_HF_REPO,
                filename=RIFE_ZIP_NAME,
                local_dir=str(cache_dir),
            )
            zip_path = Path(downloaded)
        except Exception as exc:
            log(f"huggingface_hub 拉取 RIFE 失败，回退直连下载：{exc}")
            download_file(RIFE_DIRECT_URL, zip_path)

    extract_root.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(zip_path, "r") as zf:
        zf.extractall(extract_root)

    model_dir = _find_rife_dir(extract_root)
    if not model_dir:
        raise RuntimeError(f"解压 {zip_path} 后未找到 RIFE_HDv3.py 与 flownet.pkl")
    return model_dir


def _find_rife_dir(root: Path) -> Optional[Path]:
    if not root.exists():
        return None
    for pkl in sorted(root.rglob("flownet.pkl")):
        if "__MACOSX" in pkl.parts or pkl.name.startswith("._"):
            continue
        if (pkl.parent / "RIFE_HDv3.py").exists():
            return pkl.parent
    return None


def _ensure_rife_runtime_shims(model_dir: Path) -> Path:
    """为 Practical-RIFE v4.26 权重目录补齐 model/warplayer.py 与 train_log 包路径，避免缺包报错。"""
    shim_root = model_dir.parent / "_rife_shim"
    model_pkg = shim_root / "model"
    model_pkg.mkdir(parents=True, exist_ok=True)
    (model_pkg / "__init__.py").write_text("", encoding="utf-8")

    warplayer_py = model_pkg / "warplayer.py"
    if not warplayer_py.exists():
        warplayer_py.write_text(
            "import torch\n"
            "import torch.nn.functional as F\n"
            "backwarp_tenGrid = {}\n"
            "def warp(tenInput, tenFlow):\n"
            "    flow_device = tenFlow.device\n"
            "    k = (str(flow_device), str(tenFlow.size()))\n"
            "    if k not in backwarp_tenGrid:\n"
            "        tenHorizontal = torch.linspace(-1.0, 1.0, tenFlow.shape[3], device=flow_device).view(\n"
            "            1, 1, 1, tenFlow.shape[3]).expand(tenFlow.shape[0], -1, tenFlow.shape[2], -1)\n"
            "        tenVertical = torch.linspace(-1.0, 1.0, tenFlow.shape[2], device=flow_device).view(\n"
            "            1, 1, tenFlow.shape[2], 1).expand(tenFlow.shape[0], -1, -1, tenFlow.shape[3])\n"
            "        backwarp_tenGrid[k] = torch.cat([tenHorizontal, tenVertical], 1).to(flow_device)\n"
            "    tenFlow = torch.cat([\n"
            "        tenFlow[:, 0:1, :, :] / ((tenInput.shape[3] - 1.0) / 2.0),\n"
            "        tenFlow[:, 1:2, :, :] / ((tenInput.shape[2] - 1.0) / 2.0),\n"
            "    ], 1)\n"
            "    g = (backwarp_tenGrid[k] + tenFlow).permute(0, 2, 3, 1)\n"
            "    return F.grid_sample(input=tenInput, grid=g, mode='bilinear', padding_mode='border', align_corners=True)\n",
            encoding="utf-8",
        )

    # 若 RIFE_HDv3.py 存在 `from model.loss import *`（训练用），给纯推理兜底空壳防依赖拉崩
    loss_py = model_pkg / "loss.py"
    if not loss_py.exists():
        loss_py.write_text(
            "import torch.nn as nn\n"
            "class EPE(nn.Module):\n"
            "    def forward(self, *a, **kw): return 0\n"
            "class SOBEL(nn.Module):\n"
            "    def forward(self, *a, **kw): return 0\n"
            "class LapLoss(nn.Module):\n"
            "    def __init__(self, *a, **kw): super().__init__()\n"
            "    def forward(self, *a, **kw): return 0\n",
            encoding="utf-8",
        )

    train_log_link = shim_root / "train_log"
    if not train_log_link.exists():
        try:
            train_log_link.symlink_to(model_dir)
        except OSError:
            shutil.copytree(model_dir, train_log_link, dirs_exist_ok=True)
    return shim_root


class RifeInterpolator:
    """封装官方 Practical-RIFE v4.26 任意时间戳光流插帧（含场景硬切防鬼影保护）。"""

    def __init__(self, model_dir: Path, scale: float = 1.0, scene_cut_threshold: float = 0.28) -> None:
        import torch

        self.torch = torch
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.scale = scale
        self.scene_cut_threshold = scene_cut_threshold

        shim_root = _ensure_rife_runtime_shims(model_dir)
        # Practical-RIFE 内部会做 `from model.warplayer import warp` 与 `from train_log.IFNet_HDv3 import IFNet`
        for p in (str(shim_root), str(model_dir), str(model_dir.parent)):
            if p not in sys.path:
                sys.path.insert(0, p)

        import importlib.util

        spec = importlib.util.spec_from_file_location("rife_hdv3_runtime", model_dir / "RIFE_HDv3.py")
        if spec is None or spec.loader is None:
            raise RuntimeError(f"无法加载 {model_dir / 'RIFE_HDv3.py'}")
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)

        self.model = mod.Model()
        self.model.load_model(str(model_dir), -1)
        self.model.eval()
        self.model.device()
        log(f"已加载 RIFE v4.26 补帧引擎（device={self.device}, scale={self.scale}）")

    def interpolate_pair(self, frame0_rgb: Any, frame1_rgb: Any, alpha: float) -> Any:
        import numpy as np
        import torch
        import torch.nn.functional as F

        if alpha <= 1e-3:
            return frame0_rgb
        if alpha >= 1.0 - 1e-3:
            return frame1_rgb

        h, w, _ = frame0_rgb.shape
        i0 = torch.from_numpy(frame0_rgb).permute(2, 0, 1).unsqueeze(0).to(self.device, dtype=torch.float32) / 255.0
        i1 = torch.from_numpy(frame1_rgb).permute(2, 0, 1).unsqueeze(0).to(self.device, dtype=torch.float32) / 255.0

        # 硬切防鬼影：两帧差异过大时直接切镜，不硬插过渡帧
        if float((i0 - i1).abs().mean().item()) > self.scene_cut_threshold:
            return frame0_rgb if alpha < 0.5 else frame1_rgb

        align = max(128, int(128 / self.scale))
        ph = ((h - 1) // align + 1) * align
        pw = ((w - 1) // align + 1) * align
        pad = (0, pw - w, 0, ph - h)

        with torch.no_grad():
            mid = self.model.inference(F.pad(i0, pad), F.pad(i1, pad), timestep=float(alpha), scale=self.scale)
            mid = mid[:, :, :h, :w].clamp(0.0, 1.0)
        return (mid[0].permute(1, 2, 0).cpu().numpy() * 255.0).round().astype(np.uint8)


class SpandrelUpscaler:
    """用 spandrel 原生加载 Real-ESRGAN 权重（PyTorch 2.x 零 basicsr 依赖 + 分块防爆显存）。"""

    def __init__(self, scale_key: str, cache_dir: Path, tile_size: int = 512, tile_pad: int = 32) -> None:
        import spandrel
        import torch

        filename, url = REAL_ESRGAN_URLS[scale_key]
        weight_path = download_file(url, cache_dir / "upscalers" / filename)

        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.use_fp16 = self.device.type == "cuda"
        self.tile_size = tile_size
        self.tile_pad = tile_pad

        descriptor = spandrel.ModelLoader(device=self.device).load_from_file(str(weight_path))
        self.scale = int(descriptor.scale)
        self.model = descriptor.model.eval().to(self.device)
        if self.use_fp16:
            self.model = self.model.half()
        log(f"已加载超分引擎 {filename}（scale={self.scale}x, fp16={self.use_fp16}, tile={self.tile_size}）")

    def upscale_rgb(self, frame_rgb: Any) -> Any:
        import numpy as np
        import torch

        h, w, _ = frame_rgb.shape
        dtype = torch.float16 if self.use_fp16 else torch.float32
        img = torch.from_numpy(frame_rgb).permute(2, 0, 1).unsqueeze(0).to(self.device, dtype=dtype) / 255.0

        out_h, out_w = h * self.scale, w * self.scale
        output = torch.empty((1, 3, out_h, out_w), device=self.device, dtype=dtype)

        tiles_x = math.ceil(w / self.tile_size)
        tiles_y = math.ceil(h / self.tile_size)
        with torch.no_grad():
            for ty in range(tiles_y):
                for tx in range(tiles_x):
                    x0 = tx * self.tile_size
                    x1 = min(x0 + self.tile_size, w)
                    y0 = ty * self.tile_size
                    y1 = min(y0 + self.tile_size, h)

                    px0 = max(x0 - self.tile_pad, 0)
                    px1 = min(x1 + self.tile_pad, w)
                    py0 = max(y0 - self.tile_pad, 0)
                    py1 = min(y1 + self.tile_pad, h)

                    tile_out = self.model(img[:, :, py0:py1, px0:px1])
                    ox0, ox1 = x0 * self.scale, x1 * self.scale
                    oy0, oy1 = y0 * self.scale, y1 * self.scale
                    tx0 = (x0 - px0) * self.scale
                    tx1 = (x1 - px0) * self.scale
                    ty0 = (y0 - py0) * self.scale
                    ty1 = (y1 - py0) * self.scale
                    output[:, :, oy0:oy1, ox0:ox1] = tile_out[:, :, ty0:ty1, tx0:tx1]

        out_np = output.float().clamp(0.0, 1.0)[0].permute(1, 2, 0).cpu().numpy()
        return (out_np * 255.0).round().astype(np.uint8)


def build_ffmpeg_post_vf(
    out_w: int,
    out_h: int,
    grade: str,
    interp_ffmpeg_fps: Optional[float] = None,
    fast_ffmpeg_interp: bool = False,
) -> str:
    """拼接 FFmpeg 滤镜链：可选光流补帧 + Lanczos 精准缩放 + 电影调色 + BT.709 输出准备。"""
    filters: List[str] = []
    if interp_ffmpeg_fps is not None:
        if fast_ffmpeg_interp:
            filters.append(f"minterpolate=fps={interp_ffmpeg_fps:g}:mi_mode=blend")
        else:
            filters.append(
                f"minterpolate=fps={interp_ffmpeg_fps:g}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1"
            )
    filters.append(f"scale={out_w}:{out_h}:flags=lanczos+accurate_rnd+full_chroma_int")
    grade_expr = GRADE_FILTERS[grade]
    if grade_expr:
        filters.append(grade_expr)
    filters.append("format=yuv420p")
    return ",".join(filters)


def process_clip_gpu_stream(
    src_path: Path,
    dst_path: Path,
    meta: Dict[str, Any],
    target_fps: float,
    out_w: int,
    out_h: int,
    grade: str,
    crf: int,
    rife: Optional[RifeInterpolator],
    upscaler: Optional[SpandrelUpscaler],
) -> None:
    """流式读取原片帧 -> RIFE 60fps 补帧 -> 可选 Real-ESRGAN 超分 -> 管道直出 FFmpeg 调色封装（低内存、零丢音轨）。"""
    import cv2

    cap = cv2.VideoCapture(str(src_path))
    if not cap.isOpened():
        raise RuntimeError(f"无法打开输入视频：{src_path}")

    src_fps = meta["fps"] or 24.0
    src_w, src_h = meta["width"], meta["height"]
    raw_frames: List[Any] = []
    while True:
        ok, bgr = cap.read()
        if not ok:
            break
        raw_frames.append(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB))
    cap.release()

    if not raw_frames:
        raise RuntimeError(f"输入视频未读取到任何视频帧：{src_path}")

    pipe_w = src_w * (upscaler.scale if upscaler else 1)
    pipe_h = src_h * (upscaler.scale if upscaler else 1)

    dst_path.parent.mkdir(parents=True, exist_ok=True)
    vf = build_ffmpeg_post_vf(out_w=out_w, out_h=out_h, grade=grade, interp_ffmpeg_fps=None)

    cmd = [
        "ffmpeg",
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgb24",
        "-s",
        f"{pipe_w}x{pipe_h}",
        "-r",
        f"{target_fps:g}",
        "-i",
        "pipe:0",
    ]
    if meta["has_audio"]:
        cmd.extend(["-i", str(src_path), "-map", "0:v:0", "-map", "1:a:0", "-c:a", "aac", "-b:a", "192k", "-shortest"])
    else:
        cmd.extend(["-map", "0:v:0", "-an"])

    cmd.extend(
        [
            "-vf",
            vf,
            "-c:v",
            "libx264",
            "-preset",
            "slow",
            "-crf",
            str(crf),
            "-color_primaries",
            "bt709",
            "-color_trc",
            "bt709",
            "-colorspace",
            "bt709",
            "-movflags",
            "+faststart",
            str(dst_path),
        ]
    )

    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    assert proc.stdin is not None
    try:
        num_src = len(raw_frames)
        duration = num_src / src_fps
        out_count = max(1, int(round(duration * target_fps)))
        for k in range(out_count):
            src_pos = (k * src_fps) / target_fps
            idx0 = min(int(math.floor(src_pos)), num_src - 1)
            idx1 = min(idx0 + 1, num_src - 1)
            alpha = src_pos - idx0

            if rife is not None and idx0 != idx1:
                frame = rife.interpolate_pair(raw_frames[idx0], raw_frames[idx1], alpha)
            else:
                frame = raw_frames[idx0]

            if upscaler is not None:
                frame = upscaler.upscale_rgb(frame)

            proc.stdin.write(frame.tobytes())
    finally:
        proc.stdin.close()
        ret = proc.wait()
    if ret != 0:
        raise RuntimeError(f"FFmpeg 封装失败（退出码 {ret}）：{dst_path}")


def process_clip_ffmpeg_only(
    src_path: Path,
    dst_path: Path,
    meta: Dict[str, Any],
    target_fps: float,
    out_w: int,
    out_h: int,
    grade: str,
    crf: int,
    fast_ffmpeg_interp: bool = False,
) -> None:
    """纯 FFmpeg 光流补帧 + Lanczos 缩放 + 电影调色（本机验证或无 GPU 时的稳定回退路径）。"""
    dst_path.parent.mkdir(parents=True, exist_ok=True)
    need_interp = abs(meta["fps"] - target_fps) > 0.5
    vf = build_ffmpeg_post_vf(
        out_w=out_w,
        out_h=out_h,
        grade=grade,
        interp_ffmpeg_fps=target_fps if need_interp else None,
        fast_ffmpeg_interp=fast_ffmpeg_interp,
    )
    cmd = [
        "ffmpeg",
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-i",
        str(src_path),
        "-vf",
        vf,
        "-r",
        f"{target_fps:g}",
        "-c:v",
        "libx264",
        "-preset",
        "medium",
        "-crf",
        str(crf),
        "-color_primaries",
        "bt709",
        "-color_trc",
        "bt709",
        "-colorspace",
        "bt709",
        "-movflags",
        "+faststart",
    ]
    if meta["has_audio"]:
        cmd.extend(["-c:a", "aac", "-b:a", "192k"])
    else:
        cmd.append("-an")
    cmd.append(str(dst_path))
    subprocess.run(cmd, check=True)


def collect_input_videos(input_path: Path) -> List[Path]:
    if input_path.is_file():
        return [input_path]
    if input_path.is_dir():
        return sorted([p for p in input_path.iterdir() if p.is_file() and p.suffix.lower() in VIDEO_EXTENSIONS])
    raise FileNotFoundError(f"找不到输入路径：{input_path}")


def detect_cuda() -> Tuple[bool, str]:
    try:
        import torch

        if torch.cuda.is_available():
            name = torch.cuda.get_device_name(0)
            vram_gb = torch.cuda.get_device_properties(0).total_memory / (1024**3)
            return True, f"{name} ({vram_gb:.1f}GB)"
    except Exception:
        pass
    return False, "CPU/No-CUDA"


def parse_args(argv: Optional[List[str]] = None) -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Colab 通道 A：60fps 丝滑补帧 + Real-ESRGAN 超分 + 电影级调色")
    p.add_argument("--input", required=True, help="输入 MP4 文件或包含多段 Flow 素材的目录")
    p.add_argument("--output", required=True, help="输出 MP4 文件路径或输出目录")
    p.add_argument("--target-fps", type=float, default=60.0, help="目标帧率（默认 60fps）")
    p.add_argument(
        "--interp-engine",
        choices=["auto", "rife", "ffmpeg", "none"],
        default="auto",
        help="补帧引擎：auto(CUDA用RIFE v4.26，否则回退FFmpeg光流) | rife | ffmpeg | none",
    )
    p.add_argument(
        "--upscale",
        choices=["auto", "x2", "x4", "none"],
        default="auto",
        help="超分档位：auto(720p自动x2，4K自动跳过) | x2 | x4 | none",
    )
    p.add_argument(
        "--target-res",
        choices=["1080p", "2k", "4k", "source"],
        default="1080p",
        help="最终成片画幅长边（自动保持 9:16 或 16:9 比例，默认 1080p）",
    )
    p.add_argument(
        "--grade",
        choices=list(GRADE_FILTERS.keys()),
        default="warm_editorial",
        help="调色预设：warm_editorial(暖白杂志默认) | cinematic_clean | neutral",
    )
    p.add_argument("--crf", type=int, default=16, help="H.264 视觉无损压缩质量（默认 16）")
    p.add_argument("--tile-size", type=int, default=512, help="Real-ESRGAN 分块尺寸（防爆显存，默认 512）")
    p.add_argument("--scene-cut-threshold", type=float, default=0.28, help="RIFE 场景硬切防鬼影阈值")
    p.add_argument("--cache-dir", default="/content/ai_video_cache", help="权重缓存目录")
    p.add_argument("--report-json", default="", help="可选：写入结构化质检报告 JSON 路径")
    p.add_argument("--auto-install", action="store_true", help="在 Colab Linux 上自动安装缺失依赖")
    p.add_argument("--fast-ffmpeg-interp", action="store_true", help="本地测试加速开关：FFmpeg 补帧使用 blend 模式")
    return p.parse_args(argv)


def main(argv: Optional[List[str]] = None) -> int:
    args = parse_args(argv)
    in_path = Path(args.input).expanduser().resolve()
    out_path = Path(args.output).expanduser().resolve()
    cache_dir = Path(args.cache_dir).expanduser()

    videos = collect_input_videos(in_path)
    if not videos:
        raise RuntimeError(f"输入路径下未找到可处理的视频文件：{in_path}")

    has_cuda, gpu_desc = detect_cuda()
    log(f"硬件环境：{gpu_desc} | 待处理片段：{len(videos)} 段 | 目标：{args.target_fps:g}fps / {args.target_res} / {args.grade}")

    want_rife = args.interp_engine == "rife" or (args.interp_engine == "auto" and has_cuda)
    if want_rife and not has_cuda:
        log("未检测到 CUDA，RIFE 自动回退到 FFmpeg 光流补帧")
        want_rife = False

    # 预先判断这批视频是否需要 Real-ESRGAN
    metas = {v: probe_video(v) for v in videos}
    upscale_modes = {
        v: resolve_upscale_mode(metas[v]["width"], metas[v]["height"], args.target_res, args.upscale, has_cuda)
        for v in videos
    }
    need_any_upscale = any(mode != "none" for mode in upscale_modes.values())
    if args.auto_install:
        ensure_colab_dependencies(need_rife=want_rife, need_upscale=need_any_upscale)

    rife_engine: Optional[RifeInterpolator] = None
    if want_rife:
        try:
            rife_dir = ensure_rife_model(cache_dir)
            rife_scale = 0.5 if max(max(m["width"], m["height"]) for m in metas.values()) >= 1920 else 1.0
            rife_engine = RifeInterpolator(rife_dir, scale=rife_scale, scene_cut_threshold=args.scene_cut_threshold)
        except Exception as exc:
            log(f"RIFE 初始化失败（将自动回退 FFmpeg 光流补帧）：{exc}")
            rife_engine = None

    upscalers: Dict[str, SpandrelUpscaler] = {}
    results: List[Dict[str, Any]] = []

    single_file_output = len(videos) == 1 and out_path.suffix.lower() in VIDEO_EXTENSIONS
    if not single_file_output:
        out_path.mkdir(parents=True, exist_ok=True)

    for src in videos:
        t0 = time.time()
        meta = metas[src]
        out_w, out_h = compute_target_dimensions(meta["width"], meta["height"], args.target_res)
        up_mode = upscale_modes[src]
        dst = out_path if single_file_output else (out_path / f"{src.stem}_post60.mp4")

        upscaler: Optional[SpandrelUpscaler] = None
        if up_mode != "none" and has_cuda:
            if up_mode not in upscalers:
                upscalers[up_mode] = SpandrelUpscaler(up_mode, cache_dir, tile_size=args.tile_size)
            upscaler = upscalers[up_mode]

        used_interp = "none"
        if rife_engine is not None or upscaler is not None:
            used_interp = "rife_v4.26" if rife_engine is not None else "none"
            process_clip_gpu_stream(
                src_path=src,
                dst_path=dst,
                meta=meta,
                target_fps=args.target_fps if rife_engine is not None else meta["fps"],
                out_w=out_w,
                out_h=out_h,
                grade=args.grade,
                crf=args.crf,
                rife=rife_engine,
                upscaler=upscaler,
            )
            # 若仅启用超分未启用 RIFE，但仍需补帧到目标 fps（auto 或 ffmpeg），则用 FFmpeg 光流补齐
            if rife_engine is None and args.interp_engine in ("auto", "ffmpeg") and abs(meta["fps"] - args.target_fps) > 0.5:
                tmp_dst = dst.with_suffix(".tmp.mp4")
                shutil.move(str(dst), str(tmp_dst))
                process_clip_ffmpeg_only(
                    src_path=tmp_dst,
                    dst_path=dst,
                    meta=probe_video(tmp_dst),
                    target_fps=args.target_fps,
                    out_w=out_w,
                    out_h=out_h,
                    grade="neutral",
                    crf=args.crf,
                    fast_ffmpeg_interp=args.fast_ffmpeg_interp,
                )
                tmp_dst.unlink(missing_ok=True)
                used_interp = "ffmpeg_minterpolate"
        else:
            used_interp = "ffmpeg_minterpolate" if args.interp_engine != "none" else "none"
            process_clip_ffmpeg_only(
                src_path=src,
                dst_path=dst,
                meta=meta,
                target_fps=args.target_fps if args.interp_engine != "none" else meta["fps"],
                out_w=out_w,
                out_h=out_h,
                grade=args.grade,
                crf=args.crf,
                fast_ffmpeg_interp=args.fast_ffmpeg_interp,
            )

        out_meta = probe_video(dst)
        elapsed = round(time.time() - t0, 2)
        item = {
            "input": str(src),
            "output": str(dst),
            "source_meta": meta,
            "output_meta": out_meta,
            "interp_engine": used_interp,
            "upscale": up_mode if upscaler is not None else "none",
            "grade": args.grade,
            "elapsed_sec": elapsed,
            "bytes": dst.stat().st_size,
        }
        results.append(item)
        log(
            f"完成 {src.name} -> {dst.name} | "
            f"{meta['width']}x{meta['height']}@{meta['fps']:.1f}fps -> "
            f"{out_meta['width']}x{out_meta['height']}@{out_meta['fps']:.1f}fps | "
            f"interp={used_interp}, upscale={item['upscale']} ({elapsed}s)"
        )

    report = {
        "channel": "colab_channel_a_post",
        "gpu": gpu_desc,
        "count": len(results),
        "clips": results,
    }
    if args.report_json:
        rp = Path(args.report_json).expanduser()
        rp.parent.mkdir(parents=True, exist_ok=True)
        rp.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
