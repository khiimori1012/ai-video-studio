"""Google Colab 免费显卡任务交换桥（基于 Google Drive 文件信箱，完全遵守 Colab 使用条款）。"""

from __future__ import annotations

import json
import os
import shutil
import subprocess
from pathlib import Path
from typing import Any, Dict, List, Optional

from studio.models import Storyboard


def _resolve_orca_cli() -> Optional[str]:
    env_bin = os.environ.get("ORCA_CLI_COMMAND", "").strip()
    if env_bin and Path(env_bin).exists():
        return env_bin
    for cand in ["/Applications/Orca.app/Contents/Resources/bin/orca", shutil.which("orca") or ""]:
        if cand and Path(cand).exists():
            return cand
    return None


def build_colab_job_manifest(storyboard: Storyboard, cfg: Dict[str, Any]) -> Dict[str, Any]:
    """把分镜转成 Colab A+B 双通道（后期 60fps 提质 + 开源无审核视频生成）标准任务包 JSON。"""
    voice_cfg = cfg.get("voice", {})
    visual_cfg = cfg.get("visual", {})
    colab_ab = cfg.get("colab_ab", {})
    ch_a = colab_ab.get("channel_a", {})
    ch_b = colab_ab.get("channel_b", {})

    post_tasks: List[Dict[str, Any]] = []
    for s in storyboard.scenes:
        assets = getattr(s, "visual_assets", None) or {}
        for platform, asset_path in assets.items():
            if str(asset_path).lower().endswith((".mp4", ".mov", ".mkv", ".webm")):
                post_tasks.append(
                    {
                        "scene_id": s.scene_id,
                        "platform": platform,
                        "source_clip": str(asset_path),
                        "target_fps": int(ch_a.get("target_fps", 60)),
                        "interp_engine": str(ch_a.get("interp_engine", "auto")),
                        "upscale": str(ch_a.get("upscale", "auto")),
                        "target_res": str(ch_a.get("target_res", "1080p")),
                        "grade": str(ch_a.get("grade", "warm_editorial")),
                    }
                )

    return {
        "schema_version": "2.0",
        "job_id": storyboard.job_id,
        "topic": storyboard.topic,
        "language": cfg.get("project", {}).get("language", "zh-CN"),
        "colab_channels": {
            "preferred_gpu": str(colab_ab.get("preferred_gpu", "A100")),
            "fallback_gpu": str(colab_ab.get("fallback_gpu", "L4")),
            "channel_a_post": {
                "enabled": bool(ch_a.get("enabled", True)),
                "target_fps": int(ch_a.get("target_fps", 60)),
                "interp_engine": str(ch_a.get("interp_engine", "auto")),
                "upscale": str(ch_a.get("upscale", "auto")),
                "target_res": str(ch_a.get("target_res", "1080p")),
                "grade": str(ch_a.get("grade", "warm_editorial")),
            },
            "channel_b_gen": {
                "enabled": bool(ch_b.get("enabled", True)),
                "preset": str(ch_b.get("preset", "auto")),
                "default_5b_model": str(ch_b.get("default_5b_model", "Wan-AI/Wan2.2-TI2V-5B-Diffusers")),
                "flagship_14b_i2v_model": str(ch_b.get("flagship_14b_i2v_model", "Wan-AI/Wan2.2-I2V-A14B-Diffusers")),
                "flagship_14b_t2v_model": str(ch_b.get("flagship_14b_t2v_model", "Wan-AI/Wan2.2-T2V-A14B-Diffusers")),
                "uncensored_image_model": str(ch_b.get("uncensored_image_model", "black-forest-labs/FLUX.2-klein-4B")),
            },
        },
        "voice_task": {
            "engine": "fish_speech",
            "ref_audio_relpath": voice_cfg.get("fish_speech_ref_audio", "assets/voice_ref/my_voice.wav"),
            "ref_text": voice_cfg.get("fish_speech_ref_text", ""),
            "segments": [
                {"scene_id": s.scene_id, "text": s.narration}
                for s in storyboard.scenes
            ],
        },
        "post_tasks": post_tasks,
        "video_tasks": [
            {
                "scene_id": s.scene_id,
                "mode": "t2v",
                "model": visual_cfg.get("colab_video_model", "Wan-AI/Wan2.2-TI2V-5B-Diffusers"),
                "prompt": s.visual_prompt,
                "duration_sec": 5,
                "num_variants": int(ch_b.get("default_variants", 2)),
            }
            for s in storyboard.scenes
            if s.kind == "hook_video" and s.visual_prompt
        ],
        "webhook_url_env": "ORCA_WEBHOOK_URL",
    }


def enqueue_for_colab(
    storyboard: Storyboard,
    local_staging_dir: Path,
    cfg: Dict[str, Any],
    upload_to_drive: bool = False,
) -> Path:
    """写出待 Colab 处理的任务包；开启 upload_to_drive 时调用 Orca 原生 `orca drive upload` 同步到云盘。"""
    pending_dir = local_staging_dir / "pending" / storyboard.job_id
    pending_dir.mkdir(parents=True, exist_ok=True)

    manifest = build_colab_job_manifest(storyboard, cfg)
    manifest_path = pending_dir / "colab_job.json"
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")

    storyboard_path = pending_dir / "storyboard.json"
    storyboard_path.write_text(
        json.dumps(storyboard.to_dict(), ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    if upload_to_drive:
        orca_bin = _resolve_orca_cli()
        folder_id = os.environ.get("GOOGLE_DRIVE_FOLDER_ID", "").strip()
        if not orca_bin:
            raise RuntimeError("未找到 Orca CLI，无法自动上传 Google Drive。请先在 Orca 中连接 Google。")
        if not folder_id:
            raise RuntimeError("未在 .env 中设置 GOOGLE_DRIVE_FOLDER_ID（Google Drive 目标文件夹 ID）。")
        subprocess.run(
            [orca_bin, "drive", "upload", str(manifest_path), "--parent", folder_id],
            check=True,
        )
    return manifest_path


def find_completed_colab_jobs(local_staging_dir: Path) -> List[Path]:
    """检查本地回收目录中已完成（包含 DONE.json）的 Colab 显卡产物任务。"""
    done_root = local_staging_dir / "done"
    if not done_root.exists():
        return []
    return sorted([p.parent for p in done_root.glob("*/DONE.json")])
