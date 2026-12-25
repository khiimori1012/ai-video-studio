"""配置与环境变量加载器：优先读取 pipeline.yaml，缺省时自动回退到模板配置。"""

from __future__ import annotations

import os
from pathlib import Path
from typing import Any, Dict, Optional

import yaml


REPO_ROOT = Path(__file__).resolve().parents[2]


def get_google_api_key() -> str:
    """仅使用环境变量或项目 .env 中配置的 Google AI Studio 密钥。"""
    load_dotenv_file()
    for env_name in ("GEMINI_API_KEY", "GOOGLE_API_KEY", "GOOGLE_GENERATIVE_AI_API_KEY"):
        val = os.environ.get(env_name, "").strip()
        if val:
            return val

    return ""


def get_minimax_api_key() -> str:
    """安全读取 MiniMax 订阅 Key（仅从环境变量或本项目 .env 读取，仅用于每日赠送视频接口，绝不打印明文）。"""
    load_dotenv_file()
    for env_name in ("MINIMAX_VIDEO_API_KEY", "MINIMAX_API_KEY"):
        val = os.environ.get(env_name, "").strip()
        if val:
            return val
    return ""


def load_dotenv_file(env_path: Optional[Path] = None) -> Dict[str, str]:
    """轻量加载 .env 文件（不覆盖已存在的系统环境变量）。"""
    path = env_path or (REPO_ROOT / ".env")
    loaded: Dict[str, str] = {}
    if not path.exists():
        return loaded

    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = val
            loaded[key] = val
    return loaded


def load_config(config_path: Optional[Path] = None, mode_override: Optional[str] = None) -> Dict[str, Any]:
    """读取流水线配置，并根据运行模式自动对齐各环节默认执行方式。"""
    load_dotenv_file()

    if config_path is not None:
        target = Path(config_path)
    else:
        custom = REPO_ROOT / "config" / "pipeline.yaml"
        target = custom if custom.exists() else (REPO_ROOT / "config" / "pipeline.example.yaml")

    if not target.exists():
        raise FileNotFoundError(f"未找到流水线配置文件: {target}")

    with target.open("r", encoding="utf-8") as fh:
        cfg: Dict[str, Any] = yaml.safe_load(fh) or {}

    runtime = cfg.setdefault("runtime", {})
    runtime["visual_style"] = "warm_magazine"
    if mode_override:
        runtime["mode"] = mode_override

    mode = runtime.get("mode", "mock")
    # 按模式给出合理默认切换，避免手工逐项改 YAML 容易漏改
    if mode == "mock":
        cfg.setdefault("script", {})["provider"] = "mock"
        # mock 模式优先保留神经语音 edge_tts（若配置指定了其他离线方案则尊重配置）
        cfg.setdefault("voice", {}).setdefault("provider", "edge_tts")
        cfg.setdefault("music", {})["provider"] = "mock_synth"
        cfg.setdefault("visual", {})["provider"] = "mock_cards"
    elif mode == "fast":
        cfg.setdefault("script", {}).setdefault("provider", "gemini")
        if cfg["script"]["provider"] == "mock":
            cfg["script"]["provider"] = "gemini"
        if cfg.setdefault("voice", {}).get("provider") in {"mock_macos_say", "edge_tts", None}:
            # 正式模式优先用 Gemini 原生播客级人声（也可在 pipeline.yaml 改为 edge_tts 零消耗）
            cfg["voice"]["provider"] = "gemini_tts"
        if cfg.setdefault("music", {}).get("provider") == "mock_synth":
            cfg["music"]["provider"] = "google_lyria"
        if cfg.setdefault("visual", {}).get("provider") == "mock_cards":
            cfg["visual"]["provider"] = "google_video_api"

    cfg["_meta"] = {
        "repo_root": str(REPO_ROOT),
        "config_path": str(target),
        "mode": mode,
    }
    return cfg


def resolve_font_path(cfg: Dict[str, Any]) -> str:
    """从配置候选列表中挑出本机真实存在的中文字体。"""
    candidates = cfg.get("visual", {}).get("font_candidates", [])
    for item in candidates:
        if Path(item).exists():
            return item
    raise FileNotFoundError(
        "未在系统里找到可用中文字体，请在 config/pipeline.yaml 的 visual.font_candidates 中填入本机字体路径。"
    )
