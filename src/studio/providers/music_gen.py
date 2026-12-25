"""背景音乐模块：支持 Flow 素材轮换、Lyria API、本地曲库与合成音。"""

from __future__ import annotations

import base64
import hashlib
import os
import subprocess
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from studio.config import REPO_ROOT, get_google_api_key
from studio.flow_vault import pick_vault_asset


def generate_bgm_track(
    total_duration_sec: float,
    work_dir: Path,
    cfg: Dict[str, Any],
    preferred_tags: Optional[List[str]] = None,
) -> Tuple[Path, Optional[str]]:
    """返回 (BGM WAV 路径, 使用的 Flow 素材 ID 或 None)。"""
    music_cfg = cfg.get("music", {})
    vault_cfg = cfg.get("flow_vault", {})
    provider = music_cfg.get("provider", "mock_synth")
    out_wav = work_dir / "bgm_track.wav"

    # 无论何种在线/本地模式，先尝试吃 Flow Music 囤货库（免费且带 7 天防撞歌冷却）
    vault_root = REPO_ROOT / vault_cfg.get("vault_dir", "assets/flow_vault")
    music_cooldown = int(vault_cfg.get("music_cooldown_days", 7))
    picked = pick_vault_asset(
        vault_root=vault_root,
        kind="music",
        preferred_tags=preferred_tags,
        cooldown_days=music_cooldown,
        mark_used=True,
    )
    if picked is not None:
        asset_id, src_audio = picked
        _fit_audio_to_duration(src_audio, out_wav, total_duration_sec)
        return out_wav, asset_id

    if provider == "mock_synth" or provider == "flow_vault":
        _synth_mock_tech_bgm(out_wav, total_duration_sec)
        return out_wav, None
    if provider == "local_library":
        return _pick_from_local_library(out_wav, total_duration_sec, music_cfg), None
    if provider == "google_lyria":
        return _generate_google_lyria_bgm(out_wav, total_duration_sec, music_cfg), None

    raise ValueError(f"不支持的背景音乐引擎: {provider}")


def _synth_mock_tech_bgm(out_wav: Path, duration_sec: float) -> None:
    """合成柔和温暖的极简科技垫底氛围音（低通滤波不喧宾夺主）。"""
    fade_out_start = max(0.0, duration_sec - 1.6)
    expr = (
        "0.22*sin(2*PI*220*t)*0.5*(1+0.25*sin(2*PI*2*t))"
        "+0.16*sin(2*PI*261.63*t)"
        "+0.14*sin(2*PI*329.63*t)"
        "+0.10*sin(2*PI*440*t)*0.5*(1+sin(2*PI*0.5*t))"
    )
    af = (
        f"lowpass=f=900,highpass=f=80,volume=-16dB,"
        f"afade=t=in:st=0:d=1.0,afade=t=out:st={fade_out_start:.2f}:d=1.6"
    )
    subprocess.run(
        [
            "ffmpeg", "-y", "-f", "lavfi",
            "-i", f"aevalsrc='{expr}|{expr}':s=44100:d={duration_sec:.3f}",
            "-af", af, "-c:a", "pcm_s16le", str(out_wav),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )


def _fit_audio_to_duration(src_audio: Path, dst_wav: Path, duration_sec: float) -> None:
    fade_out_start = max(0.0, duration_sec - 1.6)
    subprocess.run(
        [
            "ffmpeg", "-y", "-stream_loop", "-1", "-i", str(src_audio),
            "-t", f"{duration_sec:.3f}", "-ar", "44100", "-ac", "2",
            "-af", f"afade=t=in:st=0:d=0.8,afade=t=out:st={fade_out_start:.2f}:d=1.6",
            "-c:a", "pcm_s16le", str(dst_wav),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )


def _pick_from_local_library(out_wav: Path, duration_sec: float, music_cfg: Dict[str, Any]) -> Path:
    lib_dir = REPO_ROOT / music_cfg.get("local_library_dir", "assets/bgm_cache")
    candidates = sorted(
        [p for p in lib_dir.glob("*") if p.suffix.lower() in {".mp3", ".wav", ".m4a"}]
    ) if lib_dir.exists() else []
    if not candidates:
        _synth_mock_tech_bgm(out_wav, duration_sec)
        return out_wav
    _fit_audio_to_duration(candidates[0], out_wav, duration_sec)
    return out_wav


def _generate_google_lyria_bgm(out_wav: Path, duration_sec: float, music_cfg: Dict[str, Any]) -> Path:
    """调用 Google Lyria 官方 API 生成专属配乐并缓存复用。"""
    prompt = music_cfg.get(
        "style_prompt",
        "Modern minimalist tech podcast background beat, subtle synth pulse, no vocals",
    )
    lib_dir = REPO_ROOT / music_cfg.get("local_library_dir", "assets/bgm_cache")
    lib_dir.mkdir(parents=True, exist_ok=True)
    cache_key = hashlib.sha256(prompt.encode("utf-8")).hexdigest()[:12]
    cached_mp3 = lib_dir / f"lyria-{cache_key}.mp3"

    if cached_mp3.exists():
        _fit_audio_to_duration(cached_mp3, out_wav, duration_sec)
        return out_wav

    api_key = get_google_api_key()
    if not api_key:
        raise RuntimeError(
            "当前背景音乐设置为 google_lyria，但未检测到 Google AI Studio 密钥。请在 .env 配置 GEMINI_API_KEY，或把 Flow Music 音频拖进 assets/flow_inbox/。"
        )
    try:
        from google import genai
    except ImportError as exc:
        raise RuntimeError("请先安装 `pip install google-genai` 后再启用 Google Lyria 音乐接口。") from exc

    model_name = music_cfg.get("lyria_model", "lyria-3-clip-preview")
    client = genai.Client(api_key=api_key)
    resp = client.models.generate_content(model=model_name, contents=prompt)
    raw_bytes = None
    for cand in getattr(resp, "candidates", []) or []:
        for part in getattr(cand.content, "parts", []) or []:
            inline = getattr(part, "inline_data", None)
            if inline and getattr(inline, "data", None):
                raw_bytes = base64.b64decode(inline.data) if isinstance(inline.data, str) else inline.data
                break
        if raw_bytes:
            break

    if not raw_bytes:
        raise RuntimeError(f"Google Lyria 未返回音频内容（模型: {model_name}），请核实后台模型权限。")

    cached_mp3.write_bytes(raw_bytes)
    _fit_audio_to_duration(cached_mp3, out_wav, duration_sec)
    return out_wav
