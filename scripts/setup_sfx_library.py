"""Idempotent setup & offline verifier for the 18 curated royalty-free Chinese-annotated SFX library.

Downloads real recordings exclusively from verified commercial-free sources:
- Mixkit Sound Effects Free License (lossless WAV)
- Freesound CC0 1.0 (public domain)
- Kenney Audio Packs CC0 1.0 (fallback)

Standardizes every asset via FFmpeg:
- Trim leading/trailing silence
- Cap long textures (e.g. typing-short ~1.2s, riser-short ~1.4s) with smooth fades
- Peak normalize to -3 dBFS
- Output 44.1kHz stereo 16-bit PCM WAV into assets/sfx/<id>.wav
- Write verified metadata + ffprobe durations into assets/sfx/sfx-index.json
"""

from __future__ import annotations

import argparse
import datetime as dt
import io
import json
import os
import re
import subprocess
import sys
import tempfile
import urllib.request
import zipfile
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

SCRIPT_DIR = Path(__file__).resolve().parent
ROOT = SCRIPT_DIR.parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from motion_catalog import Catalog, atomic_json

SFX_DIR = ROOT / "assets/sfx"
INDEX_FILENAME = "sfx-index.json"
ALLOWED_LICENSES = {
    "CC0 1.0",
    "Mixkit Sound Effects Free License",
}
REQUIRED_CATEGORIES = ("transition", "pop", "ui", "emphasis", "rhythm")
CATEGORY_LABELS = {
    "transition": "转场 / 切换",
    "pop": "元素弹出 / 气泡",
    "ui": "界面 / 鼠标 / 键盘",
    "emphasis": "强调 / 提示 / 结论",
    "rhythm": "节奏 / 起伏 / 反馈",
}
DEFAULT_ALIASES = {
    "whoosh": "whoosh-soft",
    "pop": "pop-crisp",
    "ding": "ding-subtle",
    "camera_shutter": "camera-shutter",
}
LICENSE_SUMMARY = (
    "全部条目仅限 CC0 1.0 与 Mixkit Sound Effects Free License"
    "（均免费可商用视频免署名；Mixkit 禁止 raw 文件独立二次分发，已由 .gitignore 隔离在本地）"
)
AUDIO_SPEC = "44.1kHz stereo 16-bit PCM WAV, trimmed silence, peak -3 dBFS"
USER_AGENT = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36"


def _mixkit(asset_num: int, page_slug: str) -> Dict[str, Any]:
    return {
        "provider": "Mixkit",
        "assetId": f"mk:{asset_num}",
        "downloadUrl": f"https://assets.mixkit.co/active_storage/sfx/{asset_num}/{asset_num}.wav",
        "source": f"https://mixkit.co/free-sound-effects/{page_slug}/",
        "license": "Mixkit Sound Effects Free License",
        "licenseUrl": "https://mixkit.co/license/#sfxFree",
        "commercialUse": True,
        "redistributionAllowed": False,
        "ext": ".wav",
    }


def _freesound_cc0(sound_id: int, preview_url: str) -> Dict[str, Any]:
    return {
        "provider": "Freesound",
        "assetId": f"fs:{sound_id}",
        "downloadUrl": preview_url,
        "source": f"https://freesound.org/s/{sound_id}/",
        "license": "CC0 1.0",
        "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
        "commercialUse": True,
        "redistributionAllowed": True,
        "ext": ".mp3",
    }


def _kenney_cc0(pack_slug: str, filename_stem: str) -> Dict[str, Any]:
    return {
        "provider": "Kenney",
        "assetId": f"kenney:{pack_slug}/{filename_stem}",
        "packSlug": pack_slug,
        "memberStem": filename_stem,
        "source": f"https://kenney.nl/assets/{pack_slug}",
        "license": "CC0 1.0",
        "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
        "commercialUse": True,
        "redistributionAllowed": True,
        "ext": ".ogg",
    }


CURATED_SFX_SPECS: List[Dict[str, Any]] = [
    {
        "id": "whoosh-soft",
        "category": "transition",
        "name": "柔和气流转场",
        "tone": "柔软空气流动感，温和不突兀",
        "useCases": ["暖白大板块切换", "镜头柔和滑入", "章节过渡"],
        "recommendedDb": -14,
        "sources": [
            _mixkit(1489, "whoosh"),
            _freesound_cc0(71852, "https://cdn.freesound.org/previews/71/71852_1062668-hq.mp3"),
        ],
    },
    {
        "id": "whoosh-fast",
        "category": "transition",
        "name": "利落快切风声",
        "tone": "短促干脆、瞬态清晰",
        "useCases": ["快节奏硬切", "对比分屏切出", "前 3 秒钩子切镜"],
        "recommendedDb": -13,
        "sources": [
            _mixkit(1490, "whoosh"),
            _freesound_cc0(786514, "https://cdn.freesound.org/previews/786/786514_16837477-hq.mp3"),
        ],
    },
    {
        "id": "slide-paper",
        "category": "transition",
        "name": "纸张轻划翻页",
        "tone": "真实纸面轻摩擦，杂志质感",
        "useCases": ["暖白杂志卡片滑入", "文档清单翻页", "笔记展开"],
        "recommendedDb": -15,
        "sources": [
            _mixkit(1530, "paper"),
            _freesound_cc0(71852, "https://cdn.freesound.org/previews/71/71852_1062668-hq.mp3"),
        ],
    },
    {
        "id": "pop-bubble",
        "category": "pop",
        "name": "圆润轻气泡弹出",
        "tone": "轻快圆润、带微弹跳感",
        "useCases": ["要点气泡", "轻量标签", "小徽章依次冒出"],
        "recommendedDb": -14,
        "sources": [
            _mixkit(2357, "pop"),
            _freesound_cc0(447910, "https://cdn.freesound.org/previews/447/447910_9159316-hq.mp3"),
        ],
    },
    {
        "id": "pop-crisp",
        "category": "pop",
        "name": "清脆利落弹出",
        "tone": "干脆短促、颗粒感清晰",
        "useCases": ["核心数字指标", "关键词弹卡", "数据对比条出现"],
        "recommendedDb": -14,
        "sources": [
            _mixkit(3005, "pop"),
            _freesound_cc0(527522, "https://cdn.freesound.org/previews/527/527522_11664626-hq.mp3"),
        ],
    },
    {
        "id": "card-appear",
        "category": "pop",
        "name": "卡片轻盈显现",
        "tone": "明亮轻柔的界面展开感",
        "useCases": ["信息大卡片浮现", "功能面板展开", "总结卡片入场"],
        "recommendedDb": -15,
        "sources": [
            _mixkit(2574, "click"),
            _kenney_cc0("interface-sounds", "maximize_001"),
            _freesound_cc0(447910, "https://cdn.freesound.org/previews/447/447910_9159316-hq.mp3"),
        ],
    },
    {
        "id": "click-ui",
        "category": "ui",
        "name": "干净界面轻点",
        "tone": "极短促克制的软件按钮点击",
        "useCases": ["模拟鼠标点击按钮", "切换选项 Tab", "勾选清单"],
        "recommendedDb": -15,
        "sources": [
            _mixkit(1109, "click"),
            _kenney_cc0("interface-sounds", "click_001"),
            _freesound_cc0(527522, "https://cdn.freesound.org/previews/527/527522_11664626-hq.mp3"),
        ],
    },
    {
        "id": "mouse-double-click",
        "category": "ui",
        "name": "鼠标快速双击",
        "tone": "清晰连续两声机械微动",
        "useCases": ["模拟双击打开文件", "触发代码运行", "启动工具"],
        "recommendedDb": -14,
        "sources": [
            _mixkit(275, "mouse"),
            _kenney_cc0("interface-sounds", "click_001"),
        ],
    },
    {
        "id": "typing-short",
        "category": "ui",
        "name": "笔记本短打字声",
        "tone": "真实清脆短敲击（裁至 ~1.2s 淡入淡出）",
        "useCases": ["模拟搜索框输入", "终端敲命令", "代码逐字打出"],
        "recommendedDb": -17,
        "maxDurationSec": 1.2,
        "fadeInSec": 0.04,
        "fadeOutSec": 0.18,
        "sources": [
            _mixkit(2531, "keyboard"),
        ],
    },
    {
        "id": "switch-toggle",
        "category": "ui",
        "name": "拨动开关咔哒",
        "tone": "实体拨片轻切换声",
        "useCases": ["功能开关打开/关闭", "新旧模式切换对照"],
        "recommendedDb": -14,
        "sources": [
            _mixkit(2585, "switch"),
            _kenney_cc0("interface-sounds", "toggle_001"),
        ],
    },
    {
        "id": "chime-soft",
        "category": "emphasis",
        "name": "柔和温暖提示音",
        "tone": "温暖圆润轻钟音，无刺耳高频",
        "useCases": ["核心金句出现", "亮点总结揭晓", "温馨提示条"],
        "recommendedDb": -15,
        "sources": [
            _mixkit(3109, "notification"),
            _freesound_cc0(571513, "https://cdn.freesound.org/previews/571/571513_2226836-hq.mp3"),
        ],
    },
    {
        "id": "ding-subtle",
        "category": "emphasis",
        "name": "克制清脆微铃",
        "tone": "单声轻脆、衰减干净",
        "useCases": ["单个关键数字定格", "重点结论词卡点强调"],
        "recommendedDb": -15,
        "sources": [
            _mixkit(1107, "bell"),
            _kenney_cc0("interface-sounds", "glass_001"),
            _freesound_cc0(571513, "https://cdn.freesound.org/previews/571/571513_2226836-hq.mp3"),
        ],
    },
    {
        "id": "highlight-marker",
        "category": "emphasis",
        "name": "马克笔手绘划重点",
        "tone": "真实笔尖划纸感，配手绘绝佳",
        "useCases": ["RoughHighlightCallout 荧光涂抹", "手绘红圈与下划线", "重点句子划线"],
        "recommendedDb": -14,
        "sources": [
            _mixkit(2998, "marker"),
        ],
    },
    {
        "id": "stamp-confirm",
        "category": "emphasis",
        "name": "轻盖章定稿感",
        "tone": "沉稳短促落印感",
        "useCases": ["「实测通过」/「最终结论」印章落定", "核心判断盖章"],
        "recommendedDb": -13,
        "sources": [
            _freesound_cc0(470710, "https://cdn.freesound.org/previews/470/470710_9906084-hq.mp3"),
            _kenney_cc0("impact-sounds", "impactSoft_heavy_000"),
        ],
    },
    {
        "id": "camera-shutter",
        "category": "emphasis",
        "name": "相机快门咔嚓",
        "tone": "清脆真实快门声",
        "useCases": ["实机截图定格", "画面快照切入", "真机证据展示"],
        "recommendedDb": -14,
        "sources": [
            _mixkit(1133, "camera"),
        ],
    },
    {
        "id": "riser-short",
        "category": "rhythm",
        "name": "短促柔和蓄力上扬",
        "tone": "低调渐强气流（裁至 ~1.4s）",
        "useCases": ["章节大开场", "悬念反转前蓄力（尾端精准对齐切镜点）"],
        "recommendedDb": -16,
        "maxDurationSec": 1.4,
        "trimFromTail": True,
        "fadeInSec": 0.14,
        "fadeOutSec": 0.06,
        "sources": [
            _freesound_cc0(685256, "https://cdn.freesound.org/previews/685/685256_12265588-hq.mp3"),
        ],
    },
    {
        "id": "error-soft",
        "category": "rhythm",
        "name": "柔和低沉轻提醒",
        "tone": "克制下行微提示，不刺耳不吓人",
        "useCases": ["避坑打叉", "反面错误示例", "失败对比项标红"],
        "recommendedDb": -15,
        "sources": [
            _mixkit(2575, "error"),
            _freesound_cc0(478191, "https://cdn.freesound.org/previews/478/478191_10233023-hq.mp3"),
        ],
    },
    {
        "id": "success-clean",
        "category": "rhythm",
        "name": "干净明快通过音",
        "tone": "清爽正向完成提示",
        "useCases": ["测试全部 PASS", "任务跑通", "实测提速结果揭晓"],
        "recommendedDb": -14,
        "sources": [
            _mixkit(2865, "win"),
            _kenney_cc0("interface-sounds", "confirmation_001"),
            _freesound_cc0(571513, "https://cdn.freesound.org/previews/571/571513_2226836-hq.mp3"),
        ],
    },
]


def probe_audio(path: Path) -> Dict[str, Any]:
    """Probe WAV audio stream specs via ffprobe."""
    proc = subprocess.run(
        [
            "ffprobe",
            "-v",
            "error",
            "-of",
            "json",
            "-show_streams",
            "-show_format",
            str(path),
        ],
        capture_output=True,
        text=True,
        timeout=30,
        check=False,
    )
    if proc.returncode != 0:
        raise RuntimeError(f"ffprobe failed on {path.name}")
    data = json.loads(proc.stdout)
    streams = data.get("streams") or []
    audio = next((s for s in streams if s.get("codec_type") == "audio"), None)
    if not audio:
        raise RuntimeError(f"No audio stream in {path.name}")
    dur = float((data.get("format") or {}).get("duration") or audio.get("duration") or 0.0)
    return {
        "codec_name": str(audio.get("codec_name") or ""),
        "sample_rate": int(audio.get("sample_rate") or 0),
        "channels": int(audio.get("channels") or 0),
        "duration_sec": round(dur, 3),
        "size_bytes": path.stat().st_size,
    }


def _detect_max_volume_db(path: Path) -> float:
    proc = subprocess.run(
        [
            "ffmpeg",
            "-hide_banner",
            "-nostdin",
            "-i",
            str(path),
            "-af",
            "volumedetect",
            "-f",
            "null",
            "-",
        ],
        capture_output=True,
        text=True,
        timeout=30,
        check=False,
    )
    match = re.search(r"max_volume:\s*(-?\d+(?:\.\d+)?)\s*dB", proc.stderr)
    if not match:
        return -3.0
    return float(match.group(1))


def _download_bytes(url: str, timeout: int = 30) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        if getattr(resp, "status", 200) >= 400:
            raise RuntimeError(f"HTTP {resp.status} for {url}")
        data = resp.read()
        if not data:
            raise RuntimeError(f"Empty body for {url}")
        return data


def _download_kenney_member(pack_slug: str, member_stem: str, dest: Path) -> None:
    page_bytes = _download_bytes(f"https://kenney.nl/assets/{pack_slug}", timeout=20)
    html = page_bytes.decode("utf-8", errors="replace")
    zips = re.findall(r"https://kenney\.nl/[^\s\"'<>]+\.zip", html)
    if not zips:
        raise RuntimeError(f"Kenney zip link not found for {pack_slug}")
    raw_zip = _download_bytes(zips[0], timeout=45)
    with zipfile.ZipFile(io.BytesIO(raw_zip)) as zf:
        for name in zf.namelist():
            base = Path(name).stem.lower()
            if base == member_stem.lower() and Path(name).suffix.lower() in (".ogg", ".wav", ".mp3"):
                dest.write_bytes(zf.read(name))
                return
    raise RuntimeError(f"Kenney member {member_stem} not found in {pack_slug}")


def _fetch_source_to_file(source_spec: Dict[str, Any], raw_path: Path) -> None:
    if source_spec["provider"] == "Kenney":
        _download_kenney_member(source_spec["packSlug"], source_spec["memberStem"], raw_path)
    else:
        data = _download_bytes(source_spec["downloadUrl"], timeout=35)
        raw_path.write_bytes(data)


def _standardize_audio(raw_path: Path, out_wav: Path, spec: Dict[str, Any]) -> Dict[str, Any]:
    """Trim silence, cap duration with smooth fades, normalize peak to -3 dBFS, output 44.1kHz stereo PCM16."""
    with tempfile.TemporaryDirectory(prefix="sfx-proc-") as td:
        tmp_dir = Path(td)
        trimmed = tmp_dir / "trimmed.wav"

        # 1. Trim leading & trailing silence (fallback gently if source is very quiet).
        trim_ok = False
        for threshold in ("-45dB", "-60dB", None):
            cmd = [
                "ffmpeg",
                "-hide_banner",
                "-nostdin",
                "-loglevel",
                "error",
                "-y",
                "-i",
                str(raw_path),
            ]
            if threshold is not None:
                cmd += [
                    "-af",
                    f"silenceremove=start_periods=1:start_duration=0:start_threshold={threshold},"
                    f"areverse,"
                    f"silenceremove=start_periods=1:start_duration=0:start_threshold={threshold},"
                    f"areverse",
                ]
            cmd += ["-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le", str(trimmed)]
            res = subprocess.run(cmd, capture_output=True, timeout=45, check=False)
            if res.returncode == 0 and trimmed.is_file() and trimmed.stat().st_size > 100:
                info = probe_audio(trimmed)
                if info["duration_sec"] >= 0.06:
                    trim_ok = True
                    break
        if not trim_ok:
            raise RuntimeError(f"Audio trim produced empty output for {spec['id']}")

        cur_info = probe_audio(trimmed)
        cur_dur = cur_info["duration_sec"]
        max_dur = float(spec.get("maxDurationSec", 2.8))
        fade_in = float(spec.get("fadeInSec", 0.004))
        fade_out = float(spec.get("fadeOutSec", 0.015))
        trim_from_tail = bool(spec.get("trimFromTail", False))

        # 2. Cap over-long audio cleanly (preserving climax tail for risers).
        shaped = tmp_dir / "shaped.wav"
        filters: List[str] = []
        target_dur = min(cur_dur, max_dur)
        if cur_dur > max_dur + 0.02:
            if trim_from_tail:
                start_sec = max(0.0, cur_dur - max_dur)
                filters.append(f"atrim=start={start_sec:.3f}:end={cur_dur:.3f},asetpts=PTS-STARTPTS")
            else:
                filters.append(f"atrim=start=0:end={max_dur:.3f},asetpts=PTS-STARTPTS")
            if fade_out < 0.05:
                fade_out = 0.08
        if fade_in > 0 and target_dur > fade_in * 2:
            filters.append(f"afade=t=in:st=0:d={fade_in:.3f}")
        if fade_out > 0 and target_dur > fade_out * 1.5:
            fade_start = max(0.0, target_dur - fade_out)
            filters.append(f"afade=t=out:st={fade_start:.3f}:d={fade_out:.3f}")

        if filters:
            subprocess.run(
                [
                    "ffmpeg",
                    "-hide_banner",
                    "-nostdin",
                    "-loglevel",
                    "error",
                    "-y",
                    "-i",
                    str(trimmed),
                    "-af",
                    ",".join(filters),
                    "-ar",
                    "44100",
                    "-ac",
                    "2",
                    "-c:a",
                    "pcm_s16le",
                    str(shaped),
                ],
                check=True,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                timeout=45,
            )
        else:
            shaped = trimmed

        # 3. Measure true peak and normalize to -3.0 dBFS.
        max_vol = _detect_max_volume_db(shaped)
        gain_db = max(-30.0, min(30.0, -3.0 - max_vol))

        out_wav.parent.mkdir(parents=True, exist_ok=True)
        tmp_out = out_wav.parent / f".{out_wav.name}.tmp.wav"
        try:
            subprocess.run(
                [
                    "ffmpeg",
                    "-hide_banner",
                    "-nostdin",
                    "-loglevel",
                    "error",
                    "-y",
                    "-i",
                    str(shaped),
                    "-af",
                    f"volume={gain_db:.2f}dB",
                    "-ar",
                    "44100",
                    "-ac",
                    "2",
                    "-c:a",
                    "pcm_s16le",
                    str(tmp_out),
                ],
                check=True,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                timeout=45,
            )
            os.replace(tmp_out, out_wav)
        finally:
            tmp_out.unlink(missing_ok=True)

    return probe_audio(out_wav)


def setup_library(sfx_dir: Path = SFX_DIR, *, force: bool = False, refresh_catalog: bool = True) -> Dict[str, Any]:
    sfx_dir.mkdir(parents=True, exist_ok=True)
    existing_by_id: Dict[str, Dict[str, Any]] = {}
    index_path = sfx_dir / INDEX_FILENAME
    if index_path.is_file() and not force:
        try:
            old = json.loads(index_path.read_text(encoding="utf-8"))
            for row in old.get("items") or []:
                if isinstance(row, dict) and row.get("id"):
                    existing_by_id[str(row["id"])] = row
        except (OSError, ValueError):
            pass

    items: List[Dict[str, Any]] = []
    for spec in CURATED_SFX_SPECS:
        sfx_id = spec["id"]
        wav_name = f"{sfx_id}.wav"
        wav_path = sfx_dir / wav_name

        used_source: Optional[Dict[str, Any]] = None
        probed: Optional[Dict[str, Any]] = None

        # Reuse already-standardized WAV if present and valid when not forcing.
        if not force and wav_path.is_file() and sfx_id in existing_by_id:
            try:
                candidate_probe = probe_audio(wav_path)
                if (
                    candidate_probe["codec_name"] == "pcm_s16le"
                    and candidate_probe["sample_rate"] == 44100
                    and candidate_probe["channels"] == 2
                    and 0.05 < candidate_probe["duration_sec"] <= 3.0
                    and existing_by_id[sfx_id].get("license") in ALLOWED_LICENSES
                ):
                    probed = candidate_probe
                    prev = existing_by_id[sfx_id]
                    used_source = {
                        "source": prev["source"],
                        "assetId": prev["sourceAssetId"],
                        "provider": prev["sourceProvider"],
                        "license": prev["license"],
                        "licenseUrl": prev["licenseUrl"],
                        "commercialUse": bool(prev.get("commercialUse", True)),
                        "redistributionAllowed": bool(prev.get("redistributionAllowed", False)),
                    }
            except Exception:
                probed = None

        if probed is None or used_source is None:
            last_err: Optional[Exception] = None
            with tempfile.TemporaryDirectory(prefix=f"sfx-dl-{sfx_id}-") as td:
                for src in spec["sources"]:
                    raw_file = Path(td) / f"raw{src['ext']}"
                    try:
                        _fetch_source_to_file(src, raw_file)
                        probed = _standardize_audio(raw_file, wav_path, spec)
                        if not (0.05 < probed["duration_sec"] <= 3.0):
                            raise RuntimeError(
                                f"Standardized duration out of bounds ({probed['duration_sec']}s) for {sfx_id}"
                            )
                        used_source = src
                        break
                    except Exception as exc:
                        last_err = exc
                        raw_file.unlink(missing_ok=True)
            if probed is None or used_source is None:
                raise RuntimeError(f"Failed to acquire SFX {sfx_id}: {last_err}")

        items.append(
            {
                "id": sfx_id,
                "name": spec["name"],
                "file": wav_name,
                "relativePath": f"assets/sfx/{wav_name}",
                "category": spec["category"],
                "categoryLabel": CATEGORY_LABELS[spec["category"]],
                "durationSec": round(float(probed["duration_sec"]), 2),
                "tone": spec["tone"],
                "useCases": list(spec["useCases"]),
                "recommendedDb": int(spec["recommendedDb"]),
                "source": used_source["source"],
                "sourceAssetId": used_source["assetId"],
                "sourceProvider": used_source["provider"],
                "license": used_source["license"],
                "licenseUrl": used_source["licenseUrl"],
                "commercialUse": bool(used_source["commercialUse"]),
                "redistributionAllowed": bool(used_source["redistributionAllowed"]),
            }
        )

    payload = {
        "schemaVersion": 1,
        "generatedAt": dt.datetime.now().astimezone().isoformat(timespec="seconds"),
        "audioSpec": AUDIO_SPEC,
        "licenseSummary": LICENSE_SUMMARY,
        "aliases": dict(DEFAULT_ALIASES),
        "items": items,
    }
    atomic_json(index_path, payload)

    if refresh_catalog and (ROOT / "library").is_dir() and sfx_dir.resolve() == SFX_DIR.resolve():
        Catalog(ROOT).refresh()

    return payload


def verify_library(sfx_dir: Path = SFX_DIR) -> Tuple[bool, Dict[str, Any]]:
    """Offline verification of sfx-index.json + all 18 WAV files via ffprobe."""
    errors: List[str] = []
    index_path = sfx_dir / INDEX_FILENAME
    if not index_path.is_file():
        return False, {"ok": False, "errors": [f"Missing {index_path}"], "checked": 0}

    try:
        data = json.loads(index_path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        return False, {"ok": False, "errors": [f"Invalid JSON: {exc}"], "checked": 0}

    items = data.get("items")
    if not isinstance(items, list) or len(items) != len(CURATED_SFX_SPECS):
        errors.append(f"Expected {len(CURATED_SFX_SPECS)} items, found {len(items) if isinstance(items, list) else 'invalid'}")
        return False, {"ok": False, "errors": errors, "checked": 0}

    expected_ids = [s["id"] for s in CURATED_SFX_SPECS]
    actual_ids = [str(it.get("id") or "") for it in items if isinstance(it, dict)]
    if actual_ids != expected_ids:
        errors.append(f"Item ID list mismatch: missing={set(expected_ids)-set(actual_ids)}, extra={set(actual_ids)-set(expected_ids)}")

    seen_categories = set()
    checked_rows: List[Dict[str, Any]] = []
    for row in items:
        if not isinstance(row, dict):
            errors.append("Non-dict item entry")
            continue
        sfx_id = str(row.get("id") or "")
        for req_str in ("id", "name", "file", "relativePath", "category", "categoryLabel", "tone", "source", "sourceAssetId", "sourceProvider", "license", "licenseUrl"):
            val = row.get(req_str)
            if not isinstance(val, str) or not val.strip():
                errors.append(f"{sfx_id}: empty field {req_str}")
        if not isinstance(row.get("useCases"), list) or not row["useCases"]:
            errors.append(f"{sfx_id}: empty useCases")
        if not isinstance(row.get("recommendedDb"), (int, float)):
            errors.append(f"{sfx_id}: invalid recommendedDb")
        if row.get("license") not in ALLOWED_LICENSES:
            errors.append(f"{sfx_id}: disallowed license {row.get('license')}")
        if row.get("commercialUse") is not True:
            errors.append(f"{sfx_id}: commercialUse must be true")
        seen_categories.add(row.get("category"))

        wav_path = sfx_dir / str(row.get("file") or "")
        if not wav_path.is_file() or wav_path.stat().st_size <= 0:
            errors.append(f"{sfx_id}: missing or empty WAV {wav_path.name}")
            continue
        try:
            info = probe_audio(wav_path)
            if info["codec_name"] != "pcm_s16le":
                errors.append(f"{sfx_id}: expected pcm_s16le, got {info['codec_name']}")
            if info["sample_rate"] != 44100:
                errors.append(f"{sfx_id}: expected 44100Hz, got {info['sample_rate']}")
            if info["channels"] != 2:
                errors.append(f"{sfx_id}: expected 2ch stereo, got {info['channels']}")
            if not (0.05 < info["duration_sec"] <= 3.0):
                errors.append(f"{sfx_id}: duration {info['duration_sec']}s out of (0.05, 3.0]")
            idx_dur = float(row.get("durationSec") or 0.0)
            if abs(idx_dur - info["duration_sec"]) > 0.05:
                errors.append(f"{sfx_id}: durationSec {idx_dur} mismatches ffprobe {info['duration_sec']}")
            checked_rows.append({"id": sfx_id, **info, "license": row.get("license")})
        except Exception as exc:
            errors.append(f"{sfx_id}: ffprobe error: {exc}")

    missing_cats = set(REQUIRED_CATEGORIES) - seen_categories
    if missing_cats:
        errors.append(f"Missing categories: {sorted(missing_cats)}")

    ok = len(errors) == 0 and len(checked_rows) == len(CURATED_SFX_SPECS)
    return ok, {
        "ok": ok,
        "checked": len(checked_rows),
        "categories": sorted(c for c in seen_categories if c),
        "errors": errors,
        "items": checked_rows,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="初始化并校验 18 个免费可商用本地精选音效库")
    parser.add_argument("--sfx-dir", type=Path, default=SFX_DIR, help="音效存放目录（默认 assets/sfx）")
    parser.add_argument("--verify-only", action="store_true", help="仅做离线校验（不联网下载）")
    parser.add_argument("--force", action="store_true", help="强制重新下载并标准化全部 18 个音效")
    parser.add_argument("--json", action="store_true", help="输出 JSON 格式结果")
    args = parser.parse_args()

    if not args.verify_only:
        setup_library(args.sfx_dir, force=args.force, refresh_catalog=True)

    ok, report = verify_library(args.sfx_dir)
    if args.json:
        print(json.dumps(report, ensure_ascii=False, indent=2))
    else:
        if ok:
            print(f"精选音效库校验通过：{report['checked']}/18 条均符合 44.1kHz stereo PCM16 且授权合规")
            for row in report["items"]:
                print(
                    f"  - {row['id']:<20} {row['duration_sec']:5.2f}s  "
                    f"{row['sample_rate']}Hz {row['channels']}ch  {row['size_bytes']//1024:>4}KB  [{row['license']}]"
                )
        else:
            print("精选音效库校验失败：", file=sys.stderr)
            for err in report["errors"]:
                print(f"  * {err}", file=sys.stderr)
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
