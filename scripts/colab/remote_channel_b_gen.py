#!/usr/bin/env python3
"""Colab 通道 B（开源重型无审核视频 / 图生视频大模型生成）：适配 Colab A100 (40/80GB) 与 L4 (24GB)。

支持三种开箱即用、全部免 HuggingFace 门控审批（gated=False）的现役开源方案：
1. `l4_5b`（L4 24GB 稳妥主力 / A100 极速）：`Wan-AI/Wan2.2-TI2V-5B-Diffusers`（统一文生视频 + 图生视频，720p 24fps）
2. `a100_14b`（A100 旗舰画质）：`Wan-AI/Wan2.2-I2V-A14B-Diffusers`（图生视频）与 `Wan-AI/Wan2.2-T2V-A14B-Diffusers`（文生视频）
3. `flux_wan_i2v`（先开源无审核生图 -> 再 Wan 图生视频，专治 Flow 容易审核拦截或需高度定制的镜头）：
   默认首帧生图采用 `black-forest-labs/FLUX.2-klein-4B`（或 `--image-model z_image` 切 `Tongyi-MAI/Z-Image-Turbo`），
   生成首帧 PNG 后直接送入 Wan I2V 出动态视频。

可选参数 `--post-channel-a`：在同一台 Colab GPU 机器上直接衔接通道 A（RIFE 60fps 补帧 + 超分 + 电影级调色）。
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import time
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple


VIDEO_MODEL_REGISTRY: Dict[str, Dict[str, Any]] = {
    "wan22_5b": {
        "t2v_repo": "Wan-AI/Wan2.2-TI2V-5B-Diffusers",
        "i2v_repo": "Wan-AI/Wan2.2-TI2V-5B-Diffusers",
        "default_fps": 24,
        "min_vram_gb": 20,
        "default_steps": 30,
        "default_guidance": 5.0,
        "default_sizes": {"16:9": (1280, 704), "9:16": (704, 1280)},
    },
    "wan22_14b": {
        "t2v_repo": "Wan-AI/Wan2.2-T2V-A14B-Diffusers",
        "i2v_repo": "Wan-AI/Wan2.2-I2V-A14B-Diffusers",
        "default_fps": 16,
        "min_vram_gb": 38,
        "default_steps": 30,
        "default_guidance": 4.0,
        "default_sizes": {"16:9": (1280, 720), "9:16": (720, 1280)},
    },
}

IMAGE_MODEL_REGISTRY: Dict[str, Dict[str, Any]] = {
    "flux2_klein": {
        "repo": "black-forest-labs/FLUX.2-klein-4B",
        "steps": 4,
        "guidance": 1.0,
        "gated": False,
    },
    "z_image": {
        "repo": "Tongyi-MAI/Z-Image-Turbo",
        "steps": 8,
        "guidance": 0.0,
        "gated": False,
    },
    "flux1_schnell": {
        "repo": "black-forest-labs/FLUX.1-schnell",
        "steps": 4,
        "guidance": 0.0,
        "gated": True,  # 需设置 HF_TOKEN 并接受协议
    },
}

DEFAULT_NEGATIVE_PROMPT = (
    "blurry, distorted text, garbled Chinese characters, watermark, logo, low quality, "
    "jittering, deformed hands, static slideshow, overexposed"
)


def log(msg: str) -> None:
    print(f"[channel-b] {msg}", flush=True)


def detect_gpu() -> Tuple[bool, str, float]:
    try:
        import torch

        if torch.cuda.is_available():
            props = torch.cuda.get_device_properties(0)
            vram_gb = props.total_memory / (1024**3)
            return True, props.name, round(vram_gb, 1)
    except Exception:
        pass
    return False, "CPU/No-CUDA", 0.0


def choose_video_model_key(preset: str, vram_gb: float) -> str:
    """根据显存自动选择最合适的 Wan2.2 档位（A100 40/80GB 优先 14B 旗舰，L4 24GB 稳跑 5B）。"""
    if preset == "l4_5b":
        return "wan22_5b"
    if preset == "a100_14b":
        return "wan22_14b"
    if preset == "flux_wan_i2v":
        return "wan22_14b" if vram_gb >= 65.0 else "wan22_5b"
    # auto
    return "wan22_14b" if vram_gb >= 65.0 else "wan22_5b"


def compute_num_frames(duration_sec: float, fps: int) -> int:
    """Wan2.2 视频帧数必须满足 4k + 1 约束。"""
    raw = max(17, int(round(duration_sec * fps)))
    k = max(4, round((raw - 1) / 4))
    return int(4 * k + 1)


def snap_dimensions(aspect: str, model_key: str, width: Optional[int] = None, height: Optional[int] = None) -> Tuple[int, int]:
    """按 32 像素倍数对齐目标宽高，兼容 Wan2.2 VAE 16x16 压缩与 patch_size=2。"""
    default_w, default_h = VIDEO_MODEL_REGISTRY[model_key]["default_sizes"].get(aspect, (1280, 704))
    w = int(width or default_w)
    h = int(height or default_h)
    w = max(256, (w // 32) * 32)
    h = max(256, (h // 32) * 32)
    return w, h


def ensure_colab_dependencies() -> None:
    if sys.platform != "linux":
        return
    import importlib
    import importlib.metadata
    import importlib.util

    need_install = False
    try:
        ver_str = importlib.metadata.version("diffusers")
        parts = [int(x) for x in ver_str.split(".")[:2] if x.isdigit()]
        if tuple(parts) < (0, 37):
            need_install = True
    except Exception:
        need_install = True
    for mod in ("transformers", "accelerate", "ftfy", "imageio", "sentencepiece"):
        if importlib.util.find_spec(mod) is None:
            need_install = True
    if need_install:
        log("正在 Colab GPU 环境安装通道 B 开源视频/生图依赖（diffusers>=0.37, transformers, accelerate）...")
        subprocess.run(
            [
                sys.executable,
                "-m",
                "pip",
                "install",
                "-q",
                "-U",
                "diffusers>=0.37.0",
                "transformers",
                "accelerate",
                "sentencepiece",
                "ftfy",
                "imageio",
                "imageio-ffmpeg",
                "huggingface_hub",
            ],
            check=True,
        )
        importlib.invalidate_caches()


def load_tasks_from_args(args: argparse.Namespace) -> List[Dict[str, Any]]:
    if args.manifest:
        raw = json.loads(Path(args.manifest).expanduser().read_text(encoding="utf-8"))
        tasks = raw.get("tasks", raw) if isinstance(raw, dict) else raw
        if not isinstance(tasks, list) or not tasks:
            raise ValueError(f"任务清单为空或格式错误：{args.manifest}")
        return tasks

    if not args.prompt:
        raise ValueError("请提供 --prompt 或 --manifest 任务清单")

    mode = args.mode
    if mode == "auto":
        if args.ref_image:
            mode = "i2v"
        elif args.preset == "flux_wan_i2v":
            mode = "flux_i2v"
        else:
            mode = "t2v"

    return [
        {
            "scene_id": args.scene_id,
            "mode": mode,
            "prompt": args.prompt,
            "image_prompt": args.image_prompt or args.prompt,
            "negative_prompt": args.negative_prompt or DEFAULT_NEGATIVE_PROMPT,
            "aspect": args.aspect,
            "duration_sec": args.duration_sec,
            "ref_image": args.ref_image,
            "seed": args.seed,
            "num_variants": args.num_variants,
        }
    ]


def build_execution_plan(
    tasks: List[Dict[str, Any]],
    preset: str,
    image_model_key: str,
    vram_gb: float,
    vram_hint_gb: Optional[float] = None,
) -> Dict[str, Any]:
    effective_vram = vram_hint_gb if vram_hint_gb is not None else vram_gb
    video_key = choose_video_model_key(preset, effective_vram)
    vspec = VIDEO_MODEL_REGISTRY[video_key]
    ispec = IMAGE_MODEL_REGISTRY[image_model_key]

    planned: List[Dict[str, Any]] = []
    for idx, t in enumerate(tasks, start=1):
        scene_id = str(t.get("scene_id") or f"shot_{idx:02d}")
        mode = str(t.get("mode") or ("i2v" if t.get("ref_image") else "t2v")).lower()
        if preset == "flux_wan_i2v" and mode == "t2v" and not t.get("ref_image"):
            mode = "flux_i2v"
        aspect = str(t.get("aspect") or "9:16")
        duration_sec = float(t.get("duration_sec") or 5.0)
        fps = int(t.get("fps") or vspec["default_fps"])
        width, height = snap_dimensions(aspect, video_key, t.get("width"), t.get("height"))
        num_frames = compute_num_frames(duration_sec, fps)
        num_variants = max(1, min(4, int(t.get("num_variants") or 1)))
        repo = vspec["i2v_repo"] if mode in ("i2v", "flux_i2v") else vspec["t2v_repo"]

        planned.append(
            {
                "scene_id": scene_id,
                "mode": mode,
                "aspect": aspect,
                "width": width,
                "height": height,
                "fps": fps,
                "duration_sec": duration_sec,
                "num_frames": num_frames,
                "num_variants": num_variants,
                "video_model_key": video_key,
                "video_repo": repo,
                "image_repo": ispec["repo"] if mode == "flux_i2v" else None,
                "prompt": str(t["prompt"]),
                "image_prompt": str(t.get("image_prompt") or t["prompt"]),
                "negative_prompt": str(t.get("negative_prompt") or DEFAULT_NEGATIVE_PROMPT),
                "ref_image": str(t.get("ref_image") or ""),
                "seed": int(t.get("seed", 42)),
                "steps": int(t.get("steps") or vspec["default_steps"]),
                "guidance_scale": float(t.get("guidance_scale") or vspec["default_guidance"]),
                "use_cpu_offload": effective_vram < 70.0,
            }
        )

    return {
        "channel": "colab_channel_b_gen",
        "preset": preset,
        "assumed_vram_gb": effective_vram,
        "video_model_key": video_key,
        "image_model_key": image_model_key,
        "task_count": len(planned),
        "tasks": planned,
    }


def generate_keyframe_image(
    prompt: str,
    width: int,
    height: int,
    seed: int,
    image_model_key: str,
    out_png: Path,
    pipe_cache: Dict[str, Any],
    use_offload: bool,
) -> Path:
    import torch
    from diffusers import DiffusionPipeline

    spec = IMAGE_MODEL_REGISTRY[image_model_key]
    repo = spec["repo"]
    if repo not in pipe_cache:
        log(f"加载开源无审核首帧生图模型：{repo}")
        pipe = DiffusionPipeline.from_pretrained(repo, torch_dtype=torch.bfloat16)
        if use_offload:
            pipe.enable_model_cpu_offload()
        else:
            pipe.to("cuda")
        pipe_cache[repo] = pipe

    pipe = pipe_cache[repo]
    gen = torch.Generator(device="cuda" if not use_offload else "cpu").manual_seed(seed)
    kwargs: Dict[str, Any] = {
        "prompt": prompt,
        "width": width,
        "height": height,
        "num_inference_steps": spec["steps"],
        "generator": gen,
    }
    if spec["guidance"] is not None:
        kwargs["guidance_scale"] = spec["guidance"]

    img = pipe(**kwargs).images[0]
    out_png.parent.mkdir(parents=True, exist_ok=True)
    img.save(out_png)
    log(f"开源首帧图生成完成：{out_png.name} ({width}x{height})")
    return out_png


def run_wan_task(
    task: Dict[str, Any],
    out_dir: Path,
    image_model_key: str,
    pipe_cache: Dict[str, Any],
) -> List[Dict[str, Any]]:
    import torch
    from diffusers import WanImageToVideoPipeline, WanPipeline
    from diffusers.utils import export_to_video, load_image

    scene_id = task["scene_id"]
    mode = task["mode"]
    repo = task["video_repo"]
    use_offload = bool(task["use_cpu_offload"])

    ref_img_obj = None
    generated_keyframe: Optional[Path] = None
    if mode == "flux_i2v":
        generated_keyframe = out_dir / f"{scene_id}_keyframe.png"
        generate_keyframe_image(
            prompt=task["image_prompt"],
            width=task["width"],
            height=task["height"],
            seed=task["seed"],
            image_model_key=image_model_key,
            out_png=generated_keyframe,
            pipe_cache=pipe_cache,
            use_offload=use_offload,
        )
        # 卸载首帧生图模型腾出显存给 Wan 视频大模型
        for k in list(pipe_cache.keys()):
            if k != repo:
                del pipe_cache[k]
        torch.cuda.empty_cache()
        ref_img_obj = load_image(str(generated_keyframe)).resize((task["width"], task["height"]))
    elif mode == "i2v":
        ref_path = Path(task["ref_image"]).expanduser()
        if not ref_path.is_file():
            raise FileNotFoundError(f"I2V 缺少首帧参考图：{ref_path}")
        ref_img_obj = load_image(str(ref_path)).resize((task["width"], task["height"]))

    pipe_key = f"{mode}:{repo}"
    if pipe_key not in pipe_cache:
        log(f"加载开源视频大模型：{repo}（mode={mode}, cpu_offload={use_offload}）")
        cls = WanImageToVideoPipeline if mode in ("i2v", "flux_i2v") else WanPipeline
        pipe = cls.from_pretrained(repo, torch_dtype=torch.bfloat16)
        if use_offload:
            pipe.enable_model_cpu_offload()
        else:
            pipe.to("cuda")
        if hasattr(pipe, "vae") and hasattr(pipe.vae, "enable_tiling"):
            pipe.vae.enable_tiling()
        pipe_cache[pipe_key] = pipe

    pipe = pipe_cache[pipe_key]
    outputs: List[Dict[str, Any]] = []
    for v_idx in range(1, task["num_variants"] + 1):
        t0 = time.time()
        seed = int(task["seed"]) + (v_idx - 1) * 101
        gen = torch.Generator(device="cuda" if not use_offload else "cpu").manual_seed(seed)
        call_kwargs: Dict[str, Any] = {
            "prompt": task["prompt"],
            "negative_prompt": task["negative_prompt"],
            "height": task["height"],
            "width": task["width"],
            "num_frames": task["num_frames"],
            "num_inference_steps": task["steps"],
            "guidance_scale": task["guidance_scale"],
            "generator": gen,
        }
        if ref_img_obj is not None:
            call_kwargs["image"] = ref_img_obj

        frames = pipe(**call_kwargs).frames[0]
        suffix = f"_v{v_idx}" if task["num_variants"] > 1 else ""
        out_mp4 = out_dir / f"{scene_id}{suffix}.mp4"
        out_mp4.parent.mkdir(parents=True, exist_ok=True)
        export_to_video(frames, str(out_mp4), fps=task["fps"])
        elapsed = round(time.time() - t0, 2)
        log(f"生成完成：{out_mp4.name}（{task['width']}x{task['height']}@{task['fps']}fps, {elapsed}s）")
        outputs.append(
            {
                "scene_id": scene_id,
                "variant": v_idx,
                "mode": mode,
                "video_repo": repo,
                "keyframe_png": str(generated_keyframe) if generated_keyframe else task["ref_image"],
                "output_mp4": str(out_mp4),
                "seed": seed,
                "elapsed_sec": elapsed,
                "bytes": out_mp4.stat().st_size,
            }
        )
    return outputs


def parse_args(argv: Optional[List[str]] = None) -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Colab 通道 B：开源无审核重型视频 / 图生视频大模型生成")
    p.add_argument("--manifest", default="", help="批量任务清单 JSON 路径")
    p.add_argument("--prompt", default="", help="单条视频提示词（英文最佳）")
    p.add_argument("--image-prompt", default="", help="flux_i2v 模式专用的首帧生图提示词")
    p.add_argument("--negative-prompt", default="", help="负向提示词")
    p.add_argument("--ref-image", default="", help="I2V 首帧参考图路径")
    p.add_argument("--scene-id", default="shot_01", help="镜头编号")
    p.add_argument("--mode", choices=["auto", "t2v", "i2v", "flux_i2v"], default="auto")
    p.add_argument("--preset", choices=["auto", "l4_5b", "a100_14b", "flux_wan_i2v"], default="auto")
    p.add_argument("--image-model", choices=list(IMAGE_MODEL_REGISTRY.keys()), default="flux2_klein")
    p.add_argument("--aspect", choices=["9:16", "16:9"], default="9:16")
    p.add_argument("--duration-sec", type=float, default=5.0)
    p.add_argument("--num-variants", type=int, default=2, help="单镜生成版数（默认 2 版择优）")
    p.add_argument("--seed", type=int, default=42)
    p.add_argument("--output-dir", required=True, help="输出目录")
    p.add_argument("--cache-dir", default="/content/ai_video_cache/hf_cache", help="HuggingFace 权重缓存目录")
    p.add_argument("--post-channel-a", action="store_true", help="生成后同机直通通道 A（60fps 补帧 + 超分 + 调色）")
    p.add_argument("--channel-a-script", default="", help="通道 A 脚本路径（默认同目录 remote_channel_a_post.py）")
    p.add_argument("--grade", default="warm_editorial", help="联动通道 A 时的调色预设")
    p.add_argument("--target-res", default="1080p", choices=["1080p", "2k", "4k", "source"])
    p.add_argument("--report-json", default="", help="可选：写入结果报告 JSON")
    p.add_argument("--auto-install", action="store_true", help="在 Colab Linux 上自动安装缺失依赖")
    p.add_argument("--dry-run", action="store_true", help="仅校验参数、显存档位和执行计划，不下载模型、不跑推理")
    p.add_argument("--simulate-vram-gb", type=float, default=None, help="dry-run 时模拟显存大小（如 24 或 80）")
    return p.parse_args(argv)


def main(argv: Optional[List[str]] = None) -> int:
    args = parse_args(argv)
    out_dir = Path(args.output_dir).expanduser().resolve()
    tasks = load_tasks_from_args(args)
    has_cuda, gpu_name, vram_gb = detect_gpu()
    plan = build_execution_plan(
        tasks=tasks,
        preset=args.preset,
        image_model_key=args.image_model,
        vram_gb=vram_gb,
        vram_hint_gb=args.simulate_vram_gb,
    )
    plan["gpu"] = f"{gpu_name} ({vram_gb}GB)"
    plan["post_channel_a"] = bool(args.post_channel_a)

    if args.dry_run:
        if args.report_json:
            rp = Path(args.report_json).expanduser()
            rp.parent.mkdir(parents=True, exist_ok=True)
            rp.write_text(json.dumps(plan, ensure_ascii=False, indent=2), encoding="utf-8")
        print(json.dumps(plan, ensure_ascii=False, indent=2))
        return 0

    if not has_cuda:
        raise RuntimeError("通道 B 开源视频大模型需要 NVIDIA CUDA GPU（Colab L4/A100），当前未检测到 GPU。")

    os.environ.setdefault("HF_HOME", str(Path(args.cache_dir).expanduser()))
    if args.auto_install:
        ensure_colab_dependencies()

    out_dir.mkdir(parents=True, exist_ok=True)
    raw_dir = out_dir / "raw"
    raw_dir.mkdir(parents=True, exist_ok=True)

    pipe_cache: Dict[str, Any] = {}
    generated: List[Dict[str, Any]] = []
    for t in plan["tasks"]:
        generated.extend(run_wan_task(t, raw_dir, args.image_model, pipe_cache))

    post_report = None
    if args.post_channel_a and generated:
        ch_a_script = Path(args.channel_a_script) if args.channel_a_script else (Path(__file__).resolve().parent / "remote_channel_a_post.py")
        if not ch_a_script.is_file():
            raise FileNotFoundError(f"联动通道 A 失败，找不到脚本：{ch_a_script}")
        post_dir = out_dir / "post60"
        post_json = out_dir / "channel_a_report.json"
        cmd = [
            sys.executable,
            str(ch_a_script),
            "--input",
            str(raw_dir),
            "--output",
            str(post_dir),
            "--target-fps",
            "60",
            "--target-res",
            args.target_res,
            "--grade",
            args.grade,
            "--report-json",
            str(post_json),
        ]
        if args.auto_install:
            cmd.append("--auto-install")
        subprocess.run(cmd, check=True)
        post_report = json.loads(post_json.read_text(encoding="utf-8"))

    result = {
        "channel": "colab_channel_b_gen",
        "gpu": f"{gpu_name} ({vram_gb}GB)",
        "preset": args.preset,
        "generated_count": len(generated),
        "clips": generated,
        "post_channel_a": post_report,
    }
    if args.report_json:
        rp = Path(args.report_json).expanduser()
        rp.parent.mkdir(parents=True, exist_ok=True)
        rp.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
