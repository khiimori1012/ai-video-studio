"""Flow 傻瓜收件箱与冷却防撞脸素材库：把网页端刷好的图/音/视频往 flow_inbox 一扔即自动入库管理。"""

from __future__ import annotations

import datetime as dt
import hashlib
import json
import shutil
import subprocess
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from PIL import Image


VIDEO_EXTS = {".mp4", ".mov", ".webm"}
IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp"}
AUDIO_EXTS = {".mp3", ".wav", ".m4a", ".aac", ".flac"}


def _now_dt() -> dt.datetime:
    return dt.datetime.now(dt.timezone(dt.timedelta(hours=8)))


def _probe_media_meta(path: Path, kind: str) -> Dict[str, Any]:
    if kind == "covers":
        with Image.open(path) as im:
            return {"width": im.width, "height": im.height}
    try:
        out = subprocess.check_output(
            [
                "ffprobe",
                "-v",
                "error",
                "-show_entries",
                "format=duration:stream=width,height,codec_type",
                "-of",
                "json",
                str(path),
            ],
            text=True,
        )
        data = json.loads(out)
        meta: Dict[str, Any] = {"duration_sec": round(float(data.get("format", {}).get("duration", 0.0)), 2)}
        for s in data.get("streams", []):
            if s.get("codec_type") == "video":
                meta["width"] = int(s.get("width", 0))
                meta["height"] = int(s.get("height", 0))
                break
        return meta
    except Exception:
        return {}


def _infer_tags_from_name(stem: str) -> List[str]:
    lower = stem.lower()
    mapping = {
        "chip": ["chip", "gpu", "hardware", "芯片", "显卡", "算力"],
        "code": ["code", "dev", "terminal", "github", "代码", "编程"],
        "agent": ["agent", "bot", "ai", "robot", "智能体", "模型"],
        "breaking": ["breaking", "fast", "urgent", "快讯", "突发"],
        "tech_review": ["review", "chill", "tech", "测评", "科技", "极客"],
        "warning": ["warn", "dark", "alert", "避坑", "悬疑"],
        "tips": ["tips", "upbeat", "light", "干货", "轻快"],
    }
    tags: List[str] = []
    for tag, keywords in mapping.items():
        if any(kw in lower for kw in keywords):
            tags.append(tag)
    return tags or ["general", "tech_review"]


def load_vault_index(vault_root: Path) -> Dict[str, Any]:
    idx_path = vault_root / "vault_index.json"
    if not idx_path.exists():
        return {"schema_version": "1.0", "items": []}
    return json.loads(idx_path.read_text(encoding="utf-8"))


def save_vault_index(vault_root: Path, index_data: Dict[str, Any]) -> Path:
    vault_root.mkdir(parents=True, exist_ok=True)
    idx_path = vault_root / "vault_index.json"
    idx_path.write_text(json.dumps(index_data, ensure_ascii=False, indent=2), encoding="utf-8")
    return idx_path


def ingest_flow_inbox(inbox_dir: Path, vault_root: Path) -> Dict[str, Any]:
    """扫描傻瓜收件箱，按文件格式自动分拣到 covers / music / video 并建立索引（按 SHA256 去重）。"""
    inbox_dir.mkdir(parents=True, exist_ok=True)
    for sub in ("covers", "music", "video"):
        (vault_root / sub).mkdir(parents=True, exist_ok=True)

    index_data = load_vault_index(vault_root)
    existing_hashes = {item.get("sha256") for item in index_data.get("items", [])}
    added: List[Dict[str, Any]] = []
    skipped_dups = 0

    for src in sorted(inbox_dir.iterdir()):
        if not src.is_file() or src.name.startswith("."):
            continue
        ext = src.suffix.lower()
        if ext in VIDEO_EXTS:
            kind = "video"
        elif ext in IMAGE_EXTS:
            kind = "covers"
        elif ext in AUDIO_EXTS:
            kind = "music"
        else:
            continue

        file_hash = hashlib.sha256(src.read_bytes()).hexdigest()[:16]
        if file_hash in existing_hashes:
            skipped_dups += 1
            src.unlink(missing_ok=True)
            continue

        stamp = _now_dt().strftime("%Y%m%d")
        dst_name = f"{kind}-{stamp}-{file_hash[:8]}{ext}"
        dst_path = vault_root / kind / dst_name
        shutil.move(str(src), str(dst_path))

        meta = _probe_media_meta(dst_path, kind)
        entry = {
            "id": f"{kind}_{file_hash[:8]}",
            "kind": kind,
            "path": str(dst_path),
            "original_name": src.name,
            "sha256": file_hash,
            "tags": _infer_tags_from_name(src.stem),
            "meta": meta,
            "added_at": _now_dt().isoformat(timespec="seconds"),
            "use_count": 0,
            "last_used_at": None,
        }
        index_data.setdefault("items", []).append(entry)
        existing_hashes.add(file_hash)
        added.append(entry)

    save_vault_index(vault_root, index_data)
    return {
        "added_count": len(added),
        "skipped_duplicates": skipped_dups,
        "total_items": len(index_data.get("items", [])),
        "added_ids": [a["id"] for a in added],
    }


def _days_since(iso_str: Optional[str]) -> float:
    if not iso_str:
        return 9999.0
    try:
        ts = dt.datetime.fromisoformat(iso_str)
    except ValueError:
        return 9999.0
    if ts.tzinfo is None:
        ts = ts.replace(tzinfo=dt.timezone(dt.timedelta(hours=8)))
    return (_now_dt() - ts).total_seconds() / 86400.0


def pick_vault_asset(
    vault_root: Path,
    kind: str,
    preferred_tags: Optional[List[str]] = None,
    cooldown_days: int = 14,
    mark_used: bool = True,
) -> Optional[Tuple[str, Path]]:
    """按标签匹配 + 冷却期防撞脸选出一份 Flow 素材（优先选从未用过或最久没用过的）。"""
    index_data = load_vault_index(vault_root)
    candidates: List[Tuple[int, float, int, Dict[str, Any]]] = []
    pref = set(preferred_tags or [])

    for item in index_data.get("items", []):
        if item.get("kind") != kind:
            continue
        p = Path(item.get("path", ""))
        if not p.exists():
            continue
        days = _days_since(item.get("last_used_at"))
        if days < cooldown_days:
            continue
        tag_hits = len(pref.intersection(set(item.get("tags", []))))
        # 排序优先级：标签命中多 -> 使用次数少 -> 距上次使用天数久
        candidates.append((-tag_hits, int(item.get("use_count", 0)), -days, item))

    if not candidates:
        return None

    candidates.sort(key=lambda row: (row[0], row[1], row[2]))
    chosen = candidates[0][3]
    if mark_used:
        chosen["use_count"] = int(chosen.get("use_count", 0)) + 1
        chosen["last_used_at"] = _now_dt().isoformat(timespec="seconds")
        save_vault_index(vault_root, index_data)
    return chosen["id"], Path(chosen["path"])
