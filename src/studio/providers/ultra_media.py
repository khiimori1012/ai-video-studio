"""Google AI Ultra 官方多模态媒体生成：Nano Banana 2.1 生图 + Gemini Omni 1.2 Flash 真 AI 视频（自动哈希缓存省额度）。"""

from __future__ import annotations

import base64
import hashlib
import json
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any, Dict, Optional

from studio.config import REPO_ROOT, get_google_api_key


def generate_nano_banana_image(
    prompt: str,
    cfg: Dict[str, Any],
    aspect_hint: str = "3:4 vertical",
) -> Optional[Path]:
    """调用 gemini-nano-banana-2.1 生成商业级 3D 科技插画/封面底图，自动缓存复用不重复扣费。"""
    api_key = get_google_api_key()
    if not api_key:
        return None

    try:
        from google import genai
    except ImportError:
        return None

    cache_dir = REPO_ROOT / "assets" / "ultra_cache" / "images"
    cache_dir.mkdir(parents=True, exist_ok=True)
    full_prompt = f"{prompt}. Composition: {aspect_hint}, clean dark space for typography, NO text, NO letters, NO watermark."
    h = hashlib.sha256(full_prompt.encode("utf-8")).hexdigest()[:12]
    for ext in ("jpg", "png"):
        existing = cache_dir / f"nb-{h}.{ext}"
        if existing.exists() and existing.stat().st_size > 10_000:
            return existing

    model_name = cfg.get("visual", {}).get("nano_banana_model", "gemini-nano-banana-2.1")
    client = genai.Client(api_key=api_key)
    resp = client.models.generate_content(
        model=model_name,
        contents=full_prompt,
        config={"response_modalities": ["IMAGE"]},
    )
    for cand in getattr(resp, "candidates", []) or []:
        for part in getattr(cand.content, "parts", []) or []:
            inline = getattr(part, "inline_data", None)
            if inline and getattr(inline, "data", None):
                mime = getattr(inline, "mime_type", "image/jpeg") or "image/jpeg"
                ext = "png" if "png" in mime else "jpg"
                raw = base64.b64decode(inline.data) if isinstance(inline.data, str) else inline.data
                dst = cache_dir / f"nb-{h}.{ext}"
                dst.write_bytes(raw)
                return dst
    return None


def generate_gemini_omni_video(
    prompt: str,
    cfg: Dict[str, Any],
) -> Optional[Path]:
    """调用 gemini-omni-1.2-flash 官方 Interactions REST API 生成电影级动态 AI 视频，自动缓存复用。"""
    api_key = get_google_api_key()
    if not api_key:
        return None

    cache_dir = REPO_ROOT / "assets" / "ultra_cache" / "videos"
    cache_dir.mkdir(parents=True, exist_ok=True)
    h = hashlib.sha256(prompt.encode("utf-8")).hexdigest()[:12]
    dst = cache_dir / f"omni-{h}.mp4"
    if dst.exists() and dst.stat().st_size > 50_000:
        return dst

    model_name = cfg.get("visual", {}).get("google_video_model", "gemini-omni-1.2-flash")
    base_url = "https://generativelanguage.googleapis.com/v1beta/interactions"
    payload = json.dumps({"model": model_name, "input": prompt}).encode("utf-8")
    req = urllib.request.Request(
        f"{base_url}?key={api_key}",
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=180) as resp:
            body = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        err_txt = exc.read().decode("utf-8", errors="ignore")[:300]
        raise RuntimeError(f"Gemini Omni 视频生成请求失败 ({exc.code}): {err_txt}") from exc

    # 若服务端异步执行则短轮询直至完成
    inter_id = body.get("id")
    for _ in range(30):
        status = str(body.get("status", "")).lower()
        if status in {"completed", "failed", "cancelled", ""}:
            break
        if not inter_id:
            break
        time.sleep(3)
        poll_req = urllib.request.Request(f"{base_url}/{inter_id}?key={api_key}", method="GET")
        with urllib.request.urlopen(poll_req, timeout=60) as presp:
            body = json.loads(presp.read().decode("utf-8"))

    video_bytes = _extract_video_bytes(body)
    if video_bytes:
        dst.write_bytes(video_bytes)
        return dst
    return None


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
