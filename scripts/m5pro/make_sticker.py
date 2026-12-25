#!/usr/bin/env python3
"""利用 macOS 26 原生人像抠图 + 报纸半调网点白边，1 秒制作商业杂志风专属贴纸。

支持直接喂入图片或口播视频（按秒截一帧正脸后自动抠图加风格）。
"""

from __future__ import annotations

import argparse
import json
import subprocess
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageOps

SCRIPT_DIR = Path(__file__).resolve().parent
CUTOUT_BIN = SCRIPT_DIR / "cutout_macos"
CUTOUT_SRC = SCRIPT_DIR / "cutout_macos.swift"


def ensure_cutout_binary() -> Path:
    if not CUTOUT_BIN.exists() or CUTOUT_SRC.stat().st_mtime > CUTOUT_BIN.stat().st_mtime:
        subprocess.run(
            ["swiftc", "-O", str(CUTOUT_SRC), "-o", str(CUTOUT_BIN)],
            check=True,
        )
    return CUTOUT_BIN


def apply_editorial_sticker_style(
    cutout_png: Path,
    out_png: Path,
    halftone: bool = True,
    outline_px: int = 12,
    dot_step: int = 8,
) -> Path:
    """把透明底人像加工成黑白高反差 + 半调报纸网点 + 暖白贴纸白边。"""
    img = Image.open(cutout_png).convert("RGBA")
    pad = outline_px * 2 + 8
    canvas_w = img.width + pad * 2
    canvas_h = img.height + pad * 2
    padded = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
    padded.paste(img, (pad, pad), img)

    alpha = padded.getchannel("A")
    # 1. 生成暖白粗描边贴纸底板
    outline_mask = alpha.filter(ImageFilter.MaxFilter(outline_px * 2 + 1))
    outline_mask = outline_mask.filter(ImageFilter.GaussianBlur(radius=0.8))
    outline_layer = Image.new("RGBA", (canvas_w, canvas_h), (252, 250, 245, 255))
    outline_layer.putalpha(outline_mask)

    # 2. 主体转高反差杂志黑白
    gray = ImageOps.autocontrast(padded.convert("L"), cutoff=3)
    if halftone:
        # 报纸半调点阵叠加（保留清晰五官同时带印刷颗粒感）
        dots = Image.new("L", (canvas_w, canvas_h), 245)
        draw = ImageDraw.Draw(dots)
        px = gray.load()
        half = dot_step // 2
        for y in range(half, canvas_h, dot_step):
            for x in range(half, canvas_w, dot_step):
                lum = px[x, y]
                radius = (1.0 - lum / 255.0) * (dot_step * 0.54)
                if radius >= 0.7:
                    draw.ellipse(
                        (x - radius, y - radius, x + radius, y + radius),
                        fill=20,
                    )
        # 与原灰度图按 65% 原图 + 35% 网点融合，保证人脸清晰又有网点质感
        blended_l = Image.blend(gray, dots, alpha=0.35)
    else:
        blended_l = gray

    fg_rgba = Image.merge("RGBA", (blended_l, blended_l, blended_l, alpha))
    final = Image.alpha_composite(outline_layer, fg_rgba)
    out_png.parent.mkdir(parents=True, exist_ok=True)
    final.save(out_png, format="PNG")
    return out_png


def main() -> None:
    parser = argparse.ArgumentParser(description="macOS 原生 1 秒抠图 + 杂志网点贴纸生成")
    parser.add_argument("source", type=Path, help="输入图片或视频文件")
    parser.add_argument("--out", type=Path, required=True, help="输出透明底贴纸 PNG")
    parser.add_argument("--frame-sec", type=float, default=None, help="若输入是视频，指定截帧秒数")
    parser.add_argument("--no-halftone", action="store_true", help="保留纯透明抠图，不加黑白网点")
    parser.add_argument("--outline", type=int, default=12, help="贴纸白边像素宽度")
    args = parser.parse_args()

    bin_path = ensure_cutout_binary()
    video_exts = {".mp4", ".mov", ".mkv", ".webm", ".m4v"}

    with tempfile.TemporaryDirectory() as td:
        td_path = Path(td)
        if args.source.suffix.lower() in video_exts:
            sec = args.frame_sec if args.frame_sec is not None else 1.0
            frame_img = td_path / "frame.png"
            subprocess.run(
                [
                    "ffmpeg",
                    "-y",
                    "-ss",
                    f"{sec:.3f}",
                    "-i",
                    str(args.source),
                    "-frames:v",
                    "1",
                    str(frame_img),
                ],
                check=True,
                capture_output=True,
            )
            in_img = frame_img
        else:
            in_img = args.source

        raw_cutout = td_path / "raw_cutout.png"
        res = subprocess.run([str(bin_path), str(in_img), str(raw_cutout)], capture_output=True, text=True)
        if res.returncode != 0:
            raise SystemExit(f"原生抠图失败: {res.stderr.strip() or res.stdout.strip()}")

        if args.no_halftone:
            args.out.parent.mkdir(parents=True, exist_ok=True)
            args.out.write_bytes(raw_cutout.read_bytes())
        else:
            apply_editorial_sticker_style(
                raw_cutout,
                args.out,
                halftone=True,
                outline_px=args.outline,
            )

    im = Image.open(args.out)
    print(
        json.dumps(
            {
                "sticker_png": str(args.out.resolve()),
                "width": im.width,
                "height": im.height,
                "style": "raw_cutout" if args.no_halftone else "editorial_halftone",
            },
            ensure_ascii=False,
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
