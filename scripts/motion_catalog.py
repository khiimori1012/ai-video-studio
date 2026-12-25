"""Shared catalogue, cross-process locking, and journaled JSON writes for workbench and CLI."""

from __future__ import annotations

import datetime as dt
import fcntl
import json
import os
import re
import tempfile
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Dict, Iterator, List, Optional, Tuple
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
NOTICE = "仅复刻动效规律与视觉结构，严禁搬运原片文案、Logo、画面与配乐"
DEFAULTS: Dict[str, Any] = {"rating": None, "status": "unrated", "notes": ""}
SECTIONS = ("components", "productions", "references")
STATUSES = ("unrated", "recommended", "top_pick", "archived")
SOURCE_MAP = {
    "iphone-one-page-layout-2026": "AppleMinimalLayoutVideo",
    "iphone-one-page-layout-2026-v2": "AppleMinimalLayoutV2Video",
    "iphone-one-page-layout-2026-v3": "AppleMinimalLayoutV3Video",
    "mac-local-qwen4-127tps-2026": "MacQwen4Video",
    "nano-banana-3-2026": "NanoBanana3Video",
    "idroid-ios-on-android-2026": "IdroidVideo",
}


class Problem(Exception):
    def __init__(
        self,
        message: str,
        code: str = "INVALID_INPUT",
        status: int = 400,
        extra: Optional[Dict[str, Any]] = None,
    ):
        super().__init__(message)
        self.code = code
        self.status = status
        self.extra = extra or {}

    def payload(self) -> Dict[str, Any]:
        return {"ok": False, "error_code": self.code, "message": str(self), **self.extra}


def _assert_contained(path: Path, base: Path, label: str = "资料文件位置无效") -> Path:
    base_resolved = base.resolve()
    if path.is_symlink():
        raise Problem(label, status=403)
    resolved = path.resolve()
    try:
        resolved.relative_to(base_resolved)
    except ValueError:
        raise Problem(label, status=403)
    if resolved != path.resolve():
        raise Problem(label, status=403)
    return resolved


def read_json(path: Path, default: Any = None, base: Optional[Path] = None) -> Any:
    if not path.exists():
        return default
    if path.is_symlink():
        raise Problem("资料文件位置无效")
    if base is not None:
        _assert_contained(path, base)
    with path.open(encoding="utf-8") as file:
        return json.load(file)


def optional_metadata(path: Path, base: Optional[Path] = None) -> Dict[str, Any]:
    try:
        data = read_json(path, default={}, base=base)
        return data if isinstance(data, dict) else {}
    except (OSError, ValueError, UnicodeError, Problem):
        return {}


def safe_read_text(path: Path, base: Path, max_bytes: int = 64 * 1024) -> str:
    if not path.exists() or path.is_symlink() or not path.is_file():
        return ""
    try:
        resolved = _assert_contained(path, base)
        raw = resolved.read_bytes()[:max_bytes]
        return raw.decode("utf-8", errors="replace")
    except (OSError, Problem):
        return ""


def atomic_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile("w", dir=path.parent, delete=False, encoding="utf-8") as file:
        temp = Path(file.name)
        try:
            json.dump(data, file, ensure_ascii=False, indent=2, allow_nan=False)
            file.write("\n")
            file.flush()
            os.fsync(file.fileno())
        except BaseException:
            temp.unlink(missing_ok=True)
            raise
    try:
        os.replace(temp, path)
    finally:
        temp.unlink(missing_ok=True)


def media(root: Path, directory: Path, *names: str) -> Optional[str]:
    root_res = root.resolve()
    dir_res = directory.resolve()
    for name in names:
        if not name or Path(name).name != name or name.startswith("."):
            continue
        path = directory / name
        if path.is_symlink() or not path.is_file():
            continue
        resolved = path.resolve()
        try:
            resolved.relative_to(dir_res)
            rel = resolved.relative_to(root_res).as_posix()
        except ValueError:
            continue
        return "/media/" + quote(rel)
    return None


def ledger(root: Path) -> Dict[str, Dict[str, str]]:
    path = root / "docs/CONTENT_LEDGER.md"
    if not path.is_file() or path.is_symlink():
        return {}
    rows = [
        line.strip().strip("|").split("|")
        for line in path.read_text(encoding="utf-8", errors="replace").splitlines()
        if line.startswith("|")
    ]
    if not rows:
        return {}
    header = [col.strip() for col in rows[0]]
    result: Dict[str, Dict[str, str]] = {}
    for row in rows[2:]:
        if len(row) == len(header):
            job_id = row[1].strip().strip("`")
            result[job_id] = dict(zip(header, (c.strip() for c in row)))
    return result


def folders(path: Path) -> Iterator[Path]:
    if path.is_symlink():
        raise Problem("资料目录位置无效")
    if path.exists():
        for entry in sorted(
            (d for d in path.iterdir() if not d.is_symlink() and d.is_dir() and not d.name.startswith(".")),
            reverse=True,
        ):
            yield entry


def _extract_date_from_iso(value: Any) -> str:
    if not isinstance(value, str):
        return ""
    match = re.match(r"^(\d{4}-\d{2}-\d{2})", value.strip())
    return match.group(1) if match else ""


def _newest_media_mtime(directory: Path) -> float:
    newest = 0.0
    for candidate in (
        "preview_xiaohongshu_9x16.mp4",
        "xiaohongshu_9x16.mp4",
        "preview_x_16x9.mp4",
        "x_16x9.mp4",
    ):
        fp = directory / candidate
        if fp.is_file() and not fp.is_symlink():
            try:
                newest = max(newest, fp.stat().st_mtime)
            except OSError:
                pass
    return newest


def productions(root: Path) -> List[Dict[str, Any]]:
    log = ledger(root)
    outputs_root = root / "outputs"
    collected: List[Tuple[Tuple[int, str, float, str], Dict[str, Any]]] = []
    for directory in folders(outputs_root):
        if directory.name == "voice_samples":
            continue
        v_preview = media(root, directory, "preview_xiaohongshu_9x16.mp4")
        v_full = media(root, directory, "xiaohongshu_9x16.mp4")
        h_preview = media(root, directory, "preview_x_16x9.mp4")
        h_full = media(root, directory, "x_16x9.mp4")
        videos = {
            "9:16": v_preview or v_full,
            "16:9": h_preview or h_full,
        }
        if not any(videos.values()):
            continue

        state = optional_metadata(directory / "state.json", base=outputs_root)
        item = log.get(directory.name, {})
        bundle = optional_metadata(directory / "publish_bundle.json", base=outputs_root)
        production = bundle.get("production")
        supplied = state.get("sourcePath") or (
            production.get("sourcePath") if isinstance(production, dict) else None
        )
        documented = (
            re.fullmatch(r"remotion/src/(\w+)\.tsx", supplied) if isinstance(supplied, str) else None
        )
        source = documented.group(1) if documented else SOURCE_MAP.get(directory.name)
        if not source:
            review_text = safe_read_text(directory / "review_card.md", base=outputs_root)
            if review_text:
                match = re.search(r"\b(\w+(?:Video|Composition)|CinemaV2)\.tsx\b", review_text)
                source = match.group(1) if match else None
        candidate_path = f"remotion/src/{source}.tsx" if source else ""
        verified_source = (
            candidate_path
            if candidate_path and (root / candidate_path).is_file() and not (root / candidate_path).is_symlink()
            else ""
        )

        # Transparent date resolution: ledger -> state.json -> newest video mtime
        newest_mtime = _newest_media_mtime(directory)
        ledger_date = item.get("日期", "").strip()
        state_date = _extract_date_from_iso(state.get("updated_at")) or _extract_date_from_iso(
            state.get("created_at")
        )
        if ledger_date:
            date_str, date_source = ledger_date, "ledger"
        elif state_date:
            date_str, date_source = state_date, "state"
        elif newest_mtime > 0:
            date_str = dt.datetime.fromtimestamp(newest_mtime).strftime("%Y-%m-%d")
            date_source = "media_mtime"
        else:
            date_str, date_source = "", "unknown"

        mode = item.get("模式") or str(state.get("mode") or "")
        is_mock = directory.name.startswith("mock-") or mode.lower() == "mock"
        title = (
            item.get("主题 / 工具名")
            or (bundle.get("topic") if isinstance(bundle.get("topic"), str) else "")
            or (state.get("topic") if isinstance(state.get("topic"), str) else "")
            or directory.name
        )

        record: Dict[str, Any] = {
            "id": directory.name,
            "name": title,
            "title": title,
            "category": "production",
            "date": date_str,
            "dateSource": date_source,
            "mode": mode or ("mock" if is_mock else "fast"),
            "duration": item.get("时长", ""),
            "xhsStatus": item.get("小红书状态") or str(state.get("status") or ""),
            "xStatus": item.get("X 状态") or str(state.get("x_status") or ""),
            "summary": item.get("播放 / 互动简记", ""),
            "ledger": item,
            "workflow": state.get("status"),
            "outputDir": f"outputs/{directory.name}",
            "hasVertical": bool(videos["9:16"]),
            "hasHorizontal": bool(videos["16:9"]),
            "verticalVideoUrl": videos["9:16"],
            "verticalFullVideoUrl": v_full,
            "horizontalVideoUrl": videos["16:9"],
            "horizontalFullVideoUrl": h_full,
            "videos": videos,
            "covers": {
                "9:16": media(root, directory, "xhs_cover_3x4.png"),
                "16:9": media(root, directory, "cover_16x9.png"),
            },
            "coverVerticalUrl": media(root, directory, "xhs_cover_3x4.png"),
            "coverHorizontalUrl": media(root, directory, "cover_16x9.png"),
            "audit": media(root, directory, "xhs_safezone_audit.png"),
            "safezoneAuditUrl": media(root, directory, "xhs_safezone_audit.png"),
            "sourcePath": verified_source,
            "sourceStatus": "verified" if verified_source else "unverified",
        }
        sort_key = (0 if is_mock else 1, date_str, newest_mtime, directory.name)
        collected.append((sort_key, record))

    collected.sort(key=lambda pair: pair[0], reverse=True)
    return [rec for _, rec in collected]


def references(root: Path) -> List[Dict[str, Any]]:
    refs_root = root / "library/references"
    items: List[Dict[str, Any]] = []
    for directory in folders(refs_root):
        meta = optional_metadata(directory / "meta.json", base=refs_root)
        if not meta:
            continue
        title = str(meta.get("name") or meta.get("title") or directory.name)
        media_filename = str(meta.get("filename") or meta.get("reference_file") or "reference.mp4")
        preview_filename = str(meta.get("preview_file") or "reference_preview.mp4")
        media_url = media(root, directory, preview_filename, media_filename)
        sheet_url = media(root, directory, "contact_sheet.png")
        brief_url = media(root, directory, "repro_brief.md")
        brief_text = safe_read_text(directory / "repro_brief.md", base=directory)
        frame_times = meta.get("frame_times_sec")
        frames_count = (
            len(frame_times)
            if isinstance(frame_times, list)
            else int(meta.get("frames_count") or 0)
        )
        media_type = str(meta.get("media_type") or "video")
        frame_schedule = str(
            meta.get("frame_schedule")
            or ("0-3s@2fps (0.5s) + >3s@1fps (1.0s)" if media_type == "video" else "静态设计图（1 帧）")
        )
        raw_status = meta.get("status")
        catalog_status = meta.get(
            "catalog_status",
            raw_status if raw_status in STATUSES else "unrated",
        )
        items.append(
            {
                **meta,
                "id": directory.name,
                "name": title,
                "title": title,
                "category": "reference",
                "platform": str(meta.get("platform") or "local"),
                "sourceUrl": meta.get("source_url"),
                "createdAt": str(meta.get("created_at") or directory.name),
                "mediaType": media_type,
                "width": meta.get("width"),
                "height": meta.get("height"),
                "fps": meta.get("fps"),
                "durationSec": round(float(meta.get("duration_sec") or 0), 2),
                "framesCount": frames_count,
                "frameSchedule": frame_schedule,
                "copyrightNotice": str(meta.get("copyright_notice") or NOTICE),
                "workflow": meta.get("workflow", raw_status or "ingested"),
                "status": catalog_status,
                "sourcePath": f"library/references/{directory.name}/repro_brief.md",
                "reproBriefPath": f"library/references/{directory.name}/repro_brief.md",
                "reproBrief": brief_text,
                "referenceUrl": media_url,
                "mediaUrl": media_url,
                "sheet": sheet_url,
                "contactSheetUrl": sheet_url,
                "briefUrl": brief_url,
                "reproductionComponentId": meta.get("reproduction_component_id"),
                "extractionBrief": meta.get("extraction_brief"),
            }
        )
    items.sort(key=lambda r: r.get("createdAt", r["id"]), reverse=True)
    return items


def sfx_library(root: Path) -> Tuple[List[Dict[str, Any]], str]:
    """Read-only loader for assets/sfx/sfx-index.json (returns empty list cleanly if absent)."""
    sfx_dir = root / "assets/sfx"
    if not sfx_dir.is_dir() or sfx_dir.is_symlink():
        return [], ""
    index_path = sfx_dir / "sfx-index.json"
    if not index_path.is_file() or index_path.is_symlink():
        return [], ""
    meta = optional_metadata(index_path, base=sfx_dir)
    raw_items = meta.get("items")
    if not isinstance(raw_items, list):
        return [], ""

    sfx_dir_res = sfx_dir.resolve()
    items: List[Dict[str, Any]] = []
    for entry in raw_items:
        if not isinstance(entry, dict):
            continue
        sfx_id = str(entry.get("id") or "").strip()
        fname = str(entry.get("file") or "").strip()
        if not sfx_id or not fname or Path(fname).name != fname or fname.startswith("."):
            continue
        wav_path = sfx_dir / fname
        file_exists = False
        if wav_path.is_file() and not wav_path.is_symlink():
            try:
                wav_path.resolve().relative_to(sfx_dir_res)
                file_exists = wav_path.stat().st_size > 0
            except (ValueError, OSError):
                file_exists = False
        use_cases = entry.get("useCases")
        items.append(
            {
                "id": sfx_id,
                "name": str(entry.get("name") or sfx_id),
                "file": fname,
                "relativePath": str(entry.get("relativePath") or f"assets/sfx/{fname}"),
                "category": str(entry.get("category") or ""),
                "categoryLabel": str(entry.get("categoryLabel") or ""),
                "durationSec": round(float(entry.get("durationSec") or 0.0), 2),
                "tone": str(entry.get("tone") or ""),
                "useCases": [str(u) for u in use_cases if isinstance(u, str)] if isinstance(use_cases, list) else [],
                "recommendedDb": int(entry["recommendedDb"]) if isinstance(entry.get("recommendedDb"), (int, float)) else -14,
                "source": str(entry.get("source") or ""),
                "sourceAssetId": str(entry.get("sourceAssetId") or ""),
                "sourceProvider": str(entry.get("sourceProvider") or ""),
                "license": str(entry.get("license") or ""),
                "licenseUrl": str(entry.get("licenseUrl") or ""),
                "commercialUse": bool(entry.get("commercialUse", True)),
                "redistributionAllowed": bool(entry.get("redistributionAllowed", False)),
                "audioUrl": "/media/assets/sfx/" + quote(fname),
                "fileExists": file_exists,
            }
        )
    license_summary = str(meta.get("licenseSummary") or "")
    return items, license_summary


def _normalize_legacy_state(raw_state: Any) -> Dict[str, Dict[str, Dict[str, Any]]]:
    """Read catalog_state.json strictly (refuse invalid types) while handling top-level section keys."""
    if raw_state is None:
        return {}
    if not isinstance(raw_state, dict):
        raise Problem("评分状态文件格式损坏，已阻止覆盖以保护原有记录", "STATE_CORRUPT", 500)
    # Support legacy nested {"items": {...}} read-only migration if ever encountered
    source = raw_state.get("items") if isinstance(raw_state.get("items"), dict) and not any(s in raw_state for s in SECTIONS) else raw_state
    normalized: Dict[str, Dict[str, Dict[str, Any]]] = {}
    for section in SECTIONS:
        sec_map = source.get(section)
        if sec_map is None:
            continue
        if not isinstance(sec_map, dict):
            raise Problem("评分状态文件格式损坏，已阻止覆盖以保护原有记录", "STATE_CORRUPT", 500)
        normalized[section] = {}
        for item_id, entry in sec_map.items():
            if isinstance(entry, dict):
                normalized[section][str(item_id)] = dict(entry)
    return normalized


class Catalog:
    def __init__(self, root: Path = ROOT):
        self.root = root.resolve()
        self.lib = self.root / "library"
        if self.lib.is_symlink():
            raise Problem("动效库目录位置无效")
        self.lib.mkdir(exist_ok=True)
        self.journal = self.lib / ".pending.json"

    @contextmanager
    def locked(self) -> Iterator[None]:
        # Cross-process flock serializes both multi-threaded HTTP requests and CLI scripts.
        with (self.lib / ".catalog.lock").open("a", encoding="utf-8") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            try:
                if self.journal.exists():
                    pending = read_json(self.journal, base=self.lib)
                    if isinstance(pending, dict):
                        self._apply(pending)
                yield
            finally:
                fcntl.flock(lock, fcntl.LOCK_UN)

    def _apply(self, changes: Dict[str, Any]) -> None:
        lib_resolved = self.lib.resolve()
        for relative, data in changes.items():
            rel_path = Path(relative)
            if rel_path.is_absolute() or ".." in rel_path.parts:
                raise Problem("动效库文件位置无效")
            path = self.lib / rel_path
            if path.is_symlink() or path.parent.is_symlink():
                raise Problem("动效库文件位置无效")
            resolved = path.resolve()
            try:
                resolved.relative_to(lib_resolved)
            except ValueError:
                raise Problem("动效库文件位置无效")
            atomic_json(resolved, data)
        self.journal.unlink(missing_ok=True)

    def snapshot(self, state: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        manifest = read_json(
            self.lib / "components.json",
            default={"components": [], "reproductions": []},
            base=self.lib,
        )
        if state is None:
            raw = read_json(self.lib / "catalog_state.json", default={}, base=self.lib)
            state = _normalize_legacy_state(raw)
        sfx_items, sfx_license_summary = sfx_library(self.root)
        data: Dict[str, Any] = {
            "copyrightNotice": NOTICE,
            "components": list(manifest.get("components", [])),
            "reproductions": list(manifest.get("reproductions", [])),
            "productions": productions(self.root),
            "references": references(self.root),
            "sfx": sfx_items,
            "sfxLicenseSummary": sfx_license_summary,
        }
        for section in SECTIONS:
            sec_state = state.get(section, {})
            merged = []
            for item in data[section]:
                saved = sec_state.get(item["id"], {})
                merged.append({**DEFAULTS, **item, **saved})
            data[section] = merged

        high_rated = sum(
            1
            for c in data["components"]
            if (isinstance(c.get("rating"), int) and c["rating"] >= 4)
            or c.get("status") in ("recommended", "top_pick")
        )
        data["counts"] = {
            "componentsTotal": len(data["components"]),
            "highRatedComponents": high_rated,
            "productionsTotal": len(data["productions"]),
            "referencesTotal": len(data["references"]),
            "sfxTotal": len(sfx_items),
        }
        return data

    @staticmethod
    def index(snapshot: Dict[str, Any]) -> Dict[str, Any]:
        mapped_repros = {r["id"]: r for r in snapshot.get("reproductions", [])}

        def _comp_row(r: Dict[str, Any]) -> Dict[str, Any]:
            return {
                "id": r.get("id"),
                "name": r.get("name"),
                "category": r.get("category"),
                "engine": r.get("engine", []),
                "aspectRatios": r.get("aspectRatios", []),
                "rating": r.get("rating"),
                "status": r.get("status"),
                "sourcePath": r.get("sourcePath"),
                "notes": r.get("notes", ""),
                **{key: r[key] for key in (
                    "themes", "narrativeRelations", "upstreamAttribution", "posterFrame",
                ) if key in r},
            }

        all_components = [_comp_row(r) for r in snapshot.get("components", [])]
        top_components = [
            row
            for row in all_components
            if row["rating"] or row["status"] in ("recommended", "top_pick")
        ]
        top_components.sort(
            key=lambda r: (r["status"] == "top_pick", r["rating"] or 0),
            reverse=True,
        )

        prod_rows = [
            {
                "id": r.get("id"),
                "title": r.get("title"),
                "category": "production",
                "date": r.get("date", ""),
                "dateSource": r.get("dateSource", ""),
                "rating": r.get("rating"),
                "status": r.get("status"),
                "sourcePath": r.get("sourcePath", ""),
                "sourceStatus": r.get("sourceStatus", "unverified"),
                "outputDir": r.get("outputDir", ""),
                "notes": r.get("notes", ""),
            }
            for r in snapshot.get("productions", [])
        ]

        ref_rows = []
        for r in snapshot.get("references", []):
            if r.get("status") != "archived":
                continue
            linked = mapped_repros.get(r.get("reproductionComponentId"))
            ref_rows.append(
                {
                    "id": r.get("id"),
                    "title": r.get("title"),
                    "category": "reference",
                    "platform": r.get("platform"),
                    "rating": r.get("rating"),
                    "status": r.get("status"),
                    "reproductionComponentId": r.get("reproductionComponentId"),
                    "sourcePath": linked["sourcePath"] if linked else r.get("sourcePath"),
                    "briefPath": r.get("reproBriefPath") or r.get("sourcePath"),
                    "notes": r.get("notes", ""),
                }
            )

        sfx_rows = [
            {
                "id": s.get("id"),
                "name": s.get("name"),
                "file": s.get("file"),
                "relativePath": s.get("relativePath"),
                "category": s.get("category"),
                "categoryLabel": s.get("categoryLabel"),
                "durationSec": s.get("durationSec"),
                "tone": s.get("tone"),
                "useCases": s.get("useCases", []),
                "recommendedDb": s.get("recommendedDb"),
                "sourceProvider": s.get("sourceProvider"),
                "license": s.get("license"),
                "fileExists": bool(s.get("fileExists")),
            }
            for s in snapshot.get("sfx", [])
        ]

        return {
            "schemaVersion": 2,
            "copyrightNotice": NOTICE,
            "topComponents": top_components,
            "components": all_components,
            "availableReproductions": [
                {
                    "id": r.get("id"),
                    "name": r.get("name"),
                    "category": r.get("category"),
                    "sourcePath": r.get("sourcePath"),
                }
                for r in snapshot.get("reproductions", [])
            ],
            "productions": prod_rows,
            "references": ref_rows,
            "sfxLibrary": sfx_rows,
        }

    def refresh(self) -> Dict[str, Any]:
        with self.locked():
            snap = self.snapshot()
            idx = self.index(snap)
            atomic_json(self.lib / "index.json", idx)
            return idx

    def update(
        self,
        section: str,
        key: str,
        patch: Dict[str, Any],
        promote: Optional[str] = None,
    ) -> Dict[str, Any]:
        if section not in SECTIONS:
            raise Problem("没有这个资料区", status=404)
        allowed_keys = {"rating", "status", "notes", "reproductionComponentId"}
        if not isinstance(patch, dict) or set(patch) - allowed_keys:
            raise Problem("保存内容格式不正确")
        if "rating" in patch and patch["rating"] is not None:
            if type(patch["rating"]) is not int or not 1 <= patch["rating"] <= 5:
                raise Problem("评分只能是 1 至 5 星")
        if "status" in patch and patch["status"] not in STATUSES:
            raise Problem("状态无效")
        if "notes" in patch and (not isinstance(patch["notes"], str) or len(patch["notes"]) > 16000):
            raise Problem("备注最长 16000 字")

        with self.locked():
            raw_state = read_json(self.lib / "catalog_state.json", default={}, base=self.lib)
            state = _normalize_legacy_state(raw_state)
            snapshot = self.snapshot(state)
            row = next((r for r in snapshot[section] if r["id"] == key), None)
            if row is None:
                raise Problem("没有找到这条资料", status=404)

            choices = {r["id"]: r for r in snapshot["reproductions"]}
            link = patch.get("reproductionComponentId", row.get("reproductionComponentId"))
            if link == "":
                link = None
                patch = {**patch, "reproductionComponentId": None}
            if "reproductionComponentId" in patch and (
                section != "references"
                or (link is not None and (not isinstance(link, str) or link not in choices))
            ):
                raise Problem("请选择已登记的复刻组件")

            changes: Dict[str, Any] = {}
            result: Dict[str, Any] = {"ok": True, "id": key}

            if (
                promote is not None
                or (section == "references" and patch.get("status", row["status"]) == "archived")
            ):
                if not link or link not in choices:
                    raise Problem("请先完成复刻组件关联")

            if promote is not None:
                if promote not in ("archive", "extract"):
                    raise Problem("请选择入库或提炼")
                patch = {**patch, "status": "archived"}
                if promote == "extract":
                    linked_info = choices[link]
                    note_text = patch.get("notes", row.get("notes", ""))
                    brief_obj = {
                        "任务": "提炼可复用动效零件",
                        "参考档案": key,
                        "复刻组件": link,
                        "复刻源码": linked_info["sourcePath"],
                        "要求": [
                            "将文案、数据、强调色与时长参数化，导出标准 MotionComponentMeta + defaultProps",
                            "保持暖白杂志浅色风（#FAF5EE / #FFFFFF / #1F1F1F）与小红书 9:16 安全区避让",
                            "移入 remotion/src/library/components/ 并注册进 registry.ts 与 Root.tsx，运行 npm run sync:library",
                            NOTICE,
                        ],
                        "制片备注": note_text,
                    }
                    result["extractionBrief"] = brief_obj
                    result["extractPrompt"] = (
                        f"请将已验收的复刻组件「{linked_info['name']}」（ID: {link}，源码：{linked_info['sourcePath']}，"
                        f"对应参考档案：library/references/{key}）提炼为板块一通用暖白动效零件：\n"
                        f"1. 将文案、数字指标、强调色参数化并导出标准 MotionComponentMeta + defaultProps；\n"
                        f"2. 同时适配 9:16（避让小红书安全区 顶175/右148/底420）与 16:9 横屏；\n"
                        f"3. 放入 remotion/src/library/components/，注册至 registry.ts 与 Root.tsx，并执行 npm run sync:library；\n"
                        f"4. 严格遵守版权红线：{NOTICE}。"
                        + (f"\n主人微调备注：{note_text}" if note_text else "")
                    )
                    result["message"] = "已入库并生成 V2 通用零件提炼指令，Agent 索引已更新"
                else:
                    result["message"] = "已入库并更新 Agent 索引"

            row.update(patch)
            state.setdefault(section, {}).setdefault(key, {}).update(patch)

            if section == "references":
                rel = f"references/{key}/meta.json"
                meta = read_json(self.lib / rel, base=self.lib)
                if not isinstance(meta, dict):
                    raise Problem("参考元数据格式损坏", "STATE_CORRUPT", 500)
                meta.update(
                    {
                        k: v
                        for k, v in patch.items()
                        if k not in ("status", "reproductionComponentId")
                    }
                )
                if meta.get("reproduction_component_id") != link:
                    meta.pop("extraction_brief", None)
                meta["reproduction_component_id"] = link
                meta["workflow"] = (
                    "archived"
                    if row["status"] == "archived"
                    else ("reviewing" if link else "ingested")
                )
                meta["status"] = meta["workflow"]
                meta["catalog_status"] = row["status"]
                if "extractionBrief" in result:
                    meta["extraction_brief"] = result["extractionBrief"]
                changes[rel] = meta

            new_index = self.index(snapshot)
            changes["catalog_state.json"] = state
            changes["index.json"] = new_index
            atomic_json(self.journal, changes)
            self._apply(changes)
            result["item"] = row
            return result
