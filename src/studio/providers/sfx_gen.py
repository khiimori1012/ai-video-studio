"""极克制科技风转场微音效（SFX）生成器：优先复用本地 18 条商用精选实录音效库并兼容旧版 3 音效兜底。"""

from __future__ import annotations

import json
import subprocess
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from studio.config import REPO_ROOT
from studio.models import Storyboard

_BUILTIN_ALIASES: Dict[str, str] = {
    "whoosh": "whoosh-soft",
    "pop": "pop-crisp",
    "ding": "ding-subtle",
    "camera_shutter": "camera-shutter",
}


def _read_sfx_index(sfx_dir: Path) -> Optional[Dict[str, Any]]:
    index_path = sfx_dir / "sfx-index.json"
    if not index_path.is_file() or index_path.is_symlink():
        return None
    try:
        data = json.loads(index_path.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else None
    except (OSError, ValueError):
        return None


def load_sfx_metadata(sfx_dir: Path) -> Dict[str, Dict[str, Any]]:
    """读取 sfx-index.json 元数据并同时注册 canonical ID 与兼容别名索引。"""
    index_data = _read_sfx_index(sfx_dir)
    if not index_data:
        return {}
    by_id: Dict[str, Dict[str, Any]] = {}
    for item in index_data.get("items") or []:
        if not isinstance(item, dict):
            continue
        sfx_id = str(item.get("id") or "").strip()
        if sfx_id:
            by_id[sfx_id] = dict(item)

    aliases = dict(_BUILTIN_ALIASES)
    raw_aliases = index_data.get("aliases")
    if isinstance(raw_aliases, dict):
        for alias_key, target_id in raw_aliases.items():
            if isinstance(alias_key, str) and isinstance(target_id, str):
                aliases[alias_key] = target_id

    for alias_key, target_id in aliases.items():
        if target_id in by_id and alias_key not in by_id:
            by_id[alias_key] = by_id[target_id]
    return by_id


def ensure_default_sfx_library(sfx_dir: Path) -> Dict[str, Path]:
    """优先加载 sfx-index.json 全部已落盘精选音效并注册兼容别名；无索引时保持原 3 音效合成兜底。"""
    sfx_dir.mkdir(parents=True, exist_ok=True)
    index_data = _read_sfx_index(sfx_dir)
    if index_data:
        indexed_paths: Dict[str, Path] = {}
        for item in index_data.get("items") or []:
            if not isinstance(item, dict):
                continue
            sfx_id = str(item.get("id") or "").strip()
            fname = str(item.get("file") or "").strip()
            if not sfx_id or not fname or Path(fname).name != fname:
                continue
            wav_path = sfx_dir / fname
            if wav_path.is_file() and wav_path.stat().st_size > 0:
                indexed_paths[sfx_id] = wav_path

        aliases = dict(_BUILTIN_ALIASES)
        raw_aliases = index_data.get("aliases")
        if isinstance(raw_aliases, dict):
            for alias_key, target_id in raw_aliases.items():
                if isinstance(alias_key, str) and isinstance(target_id, str):
                    aliases[alias_key] = target_id

        for alias_key, target_id in aliases.items():
            if target_id in indexed_paths and alias_key not in indexed_paths:
                indexed_paths[alias_key] = indexed_paths[target_id]

        if indexed_paths:
            return indexed_paths

    specs = {
        # 轻气流感切镜音效（柔和滤波白噪包络，0.22s）
        "whoosh": (
            "anoisesrc=color=pink:r=44100:d=0.22",
            "bandpass=f=1100:width_type=h:w=900,afade=t=in:st=0:d=0.07,afade=t=out:st=0.09:d=0.13,volume=-8dB",
        ),
        # 卡片轻快弹出音效（短促高频柔波，0.14s）
        "pop": (
            "aevalsrc='sin(2*PI*(520+260*t)*t)*exp(-24*t)|sin(2*PI*(520+260*t)*t)*exp(-24*t)':s=44100:d=0.14",
            "lowpass=f=2400,volume=-10dB",
        ),
        # 金句提示清脆微铃（双和声极轻提示，0.28s）
        "ding": (
            "aevalsrc='(0.6*sin(2*PI*880*t)+0.4*sin(2*PI*1320*t))*exp(-12*t)|(0.6*sin(2*PI*880*t)+0.4*sin(2*PI*1320*t))*exp(-12*t)':s=44100:d=0.28",
            "lowpass=f=3200,volume=-12dB",
        ),
    }

    paths: Dict[str, Path] = {}
    for name, (src_expr, af) in specs.items():
        out_wav = sfx_dir / f"{name}.wav"
        if not out_wav.exists():
            subprocess.run(
                [
                    "ffmpeg", "-y", "-f", "lavfi", "-i", src_expr,
                    "-af", af, "-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le", str(out_wav),
                ],
                check=True,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
        paths[name] = out_wav
    return paths


def build_sfx_track(
    storyboard: Storyboard,
    total_duration_sec: float,
    work_dir: Path,
    cfg: Dict[str, Any],
) -> Optional[Path]:
    """根据每段分镜切换时间点，将轻科技音效合成一条与全片等长的独立音效轨。"""
    sfx_cfg = cfg.get("sfx", {})
    if not sfx_cfg.get("enabled", True):
        return None

    raw_cache_dir = Path(sfx_cfg.get("cache_dir", "assets/sfx"))
    sfx_dir = raw_cache_dir if raw_cache_dir.is_absolute() else (REPO_ROOT / raw_cache_dir)
    lib = ensure_default_sfx_library(sfx_dir)
    meta_map = load_sfx_metadata(sfx_dir)

    explicit_vol = sfx_cfg.get("volume_db")
    use_item_recommended = explicit_vol is None or bool(sfx_cfg.get("use_recommended_db", False))
    fallback_vol_db = -14.0 if explicit_vol is None else float(explicit_vol)

    events: List[Tuple[int, Path, float]] = []
    cursor_sec = 0.0
    for idx, scene in enumerate(storyboard.scenes):
        # 第 01 镜开场不抢人声，从第 2 镜切镜起按分镜类型触发轻音效
        if idx > 0 and scene.sfx_type in lib:
            delay_ms = max(0, int(round(cursor_sec * 1000)))
            item_meta = meta_map.get(scene.sfx_type, {})
            rec_db = item_meta.get("recommendedDb")
            if use_item_recommended and isinstance(rec_db, (int, float)):
                ev_vol_db = float(rec_db)
            else:
                ev_vol_db = fallback_vol_db
            events.append((delay_ms, lib[scene.sfx_type], ev_vol_db))
        cursor_sec += scene.duration_sec

    if not events:
        return None

    out_wav = work_dir / "sfx_track.wav"
    # 基底为与全片等长的静音轨，所有切镜音效用 adelay 精确落点叠加
    inputs: List[str] = [
        "-f", "lavfi", "-i", f"anullsrc=r=44100:cl=stereo:d={total_duration_sec:.3f}",
    ]
    filter_parts: List[str] = []
    mix_labels: List[str] = ["[0:a]"]

    for idx, (delay_ms, wav_path, ev_vol_db) in enumerate(events, start=1):
        inputs.extend(["-i", str(wav_path)])
        lbl = f"s{idx}"
        filter_parts.append(f"[{idx}:a]adelay={delay_ms}|{delay_ms},volume={ev_vol_db:.1f}dB[{lbl}]")
        mix_labels.append(f"[{lbl}]")

    filter_parts.append(
        f"{''.join(mix_labels)}amix=inputs={len(mix_labels)}:duration=first:normalize=0[sfx_out]"
    )

    subprocess.run(
        [
            "ffmpeg", "-y", *inputs,
            "-filter_complex", ";".join(filter_parts),
            "-map", "[sfx_out]",
            "-t", f"{total_duration_sec:.3f}",
            "-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le",
            str(out_wav),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    return out_wav
