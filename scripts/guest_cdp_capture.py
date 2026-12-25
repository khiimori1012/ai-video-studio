"""Zero-new-dependency guest Chrome CDP media capture for Douyin (+ best-effort Xiaohongshu).

Design & safety boundaries:
- Uses system Chrome (or bundled chrome-headless-shell fallback) with an isolated temporary
  --user-data-dir created per invocation and forcibly terminated/deleted in ``finally``.
- Never touches user Chrome profiles, cookie databases, or macOS Keychain.
- Never persists signed temporary CDN URLs, cookies, or request headers to returned metadata or logs.
- Immediately aborts with structured reason codes on captcha/slider/login-wall/deleted/image-note
  so callers cleanly degrade with zero retry loops.
- Compatible with both Python 3.9 (.venv) and Python 3.12 (.venv312).
"""

from __future__ import annotations

import base64
import json
import os
import re
import shutil
import signal
import socket
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from collections import deque
from pathlib import Path
from typing import Any, Callable, Deque, Dict, List, Optional, Tuple
from urllib.parse import parse_qs, urljoin, urlsplit

DEFAULT_CHROME_PATH = Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
MAX_MEDIA_BYTES = 500 * 1024 * 1024
DEFAULT_CAPTURE_BUDGET_SEC = 20.0
DEFAULT_DOWNLOAD_TIMEOUT_SEC = 180.0
DESKTOP_USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/134.0.0.0 Safari/537.36"
)

_IMAGE_URL_TOKENS = ("cover", "poster", "thumbnail", "tplv-")
_IMAGE_EXTS = (".jpg", ".jpeg", ".png", ".webp", ".heic", ".avif", ".gif", ".bmp")
_DOUYIN_ID_PATTERNS = (
    re.compile(r"/(?:video|note)/(\d{8,25})"),
    re.compile(r"/share/(?:video|note)/(\d{8,25})"),
    re.compile(r"[?&](?:modal_id|aweme_id)=(\d{8,25})"),
)
_XHS_ID_PATTERN = re.compile(r"/(?:explore|discovery/item|note)/([0-9a-zA-Z]{8,40})")

_CAPTCHA_TERMS = (
    "请完成下列验证",
    "向右拖动滑块",
    "滑动拼图",
    "拖动滑块",
    "安全验证",
    "人机验证",
    "请完成验证",
    "图形验证码",
    "verifycenter",
)
_DELETED_TERMS = (
    "作品已删除",
    "该视频不存在",
    "作品不见了",
    "你要观看的视频不存在",
    "视频已失效",
    "已设为私密",
    "该笔记不存在",
    "笔记已删除",
    "当前笔记暂时无法浏览",
    "内容不存在",
)
_HARD_LOGIN_TERMS_XHS = (
    "登录后查看",
    "扫码登录",
    "安全限制",
    "访问受限",
)
_HARD_LOGIN_TERMS_DOUYIN = (
    "登录后即可观看",
    "请登录后查看",
)


class GuestCaptureError(Exception):
    """Structured failure raised by guest Chrome CDP capture (no signed URLs in message)."""

    def __init__(self, reason: str, message: str):
        super().__init__(message)
        self.reason = reason
        self.message = message


def find_chrome_binary(root: Optional[Path] = None) -> Optional[Path]:
    """Discover Chrome binary: env override -> macOS Chrome -> bundled headless shell."""
    if "GUEST_CDP_CHROME_BIN" in os.environ:
        override = os.environ["GUEST_CDP_CHROME_BIN"].strip()
        if not override:
            return None
        candidate = Path(override)
        return candidate if candidate.is_file() else None

    if DEFAULT_CHROME_PATH.is_file():
        return DEFAULT_CHROME_PATH

    if root is not None:
        shell_root = root / "remotion/node_modules/.remotion/chrome-headless-shell"
        if shell_root.is_dir():
            for hit in sorted(shell_root.rglob("chrome-headless-shell")):
                if hit.is_file() and os.access(hit, os.X_OK):
                    return hit
    return None


def _host_matches(url: str, root_domain: str) -> bool:
    try:
        host = (urlsplit(url).hostname or "").lower().rstrip(".")
    except ValueError:
        return False
    return bool(host) and (host == root_domain or host.endswith("." + root_domain))


def _is_image_or_cover_url(url: str) -> bool:
    if not isinstance(url, str) or not url.startswith(("http://", "https://")):
        return True
    try:
        parsed = urlsplit(url)
    except ValueError:
        return True
    path_lower = parsed.path.lower()
    if any(tok in path_lower for tok in _IMAGE_URL_TOKENS):
        return True
    if any(path_lower.endswith(ext) for ext in _IMAGE_EXTS):
        return True
    return False


def _is_hls_url(url: str) -> bool:
    if not isinstance(url, str):
        return True
    try:
        parsed = urlsplit(url)
    except ValueError:
        return True
    path_lower = parsed.path.lower()
    query_lower = parsed.query.lower()
    if ".m3u8" in path_lower or ".m3u8" in query_lower:
        return True
    if "/hls/" in path_lower or path_lower.endswith("/hls"):
        return True
    if path_lower.endswith(".ts") or path_lower.endswith(".m2ts") or ".m2ts" in path_lower:
        return True
    return False


def extract_douyin_aweme_id(url: str) -> Optional[str]:
    if not isinstance(url, str):
        return None
    for pat in _DOUYIN_ID_PATTERNS:
        m = pat.search(url)
        if m:
            return m.group(1)
    return None


def extract_xhs_note_id(url: str) -> Optional[str]:
    if not isinstance(url, str):
        return None
    m = _XHS_ID_PATTERN.search(url)
    return m.group(1) if m else None


def resolve_xhs_redirect_path(current_url: str) -> Optional[str]:
    """Follow redirectPath query parameter only when target remains on *.xiaohongshu.com."""
    if not _host_matches(current_url, "xiaohongshu.com"):
        return None
    parsed = urlsplit(current_url)
    params = parse_qs(parsed.query)
    raw_list = params.get("redirectPath")
    if not raw_list:
        return None
    target = raw_list[0].strip()
    if not target:
        return None
    if target.startswith("/") and not target.startswith("//"):
        resolved = urljoin("https://www.xiaohongshu.com", target)
    elif target.startswith(("http://", "https://")):
        resolved = target
    else:
        return None
    if not _host_matches(resolved, "xiaohongshu.com"):
        return None
    if resolved == current_url:
        return None
    return resolved


def classify_page_state(
    platform: str,
    page_url: str,
    page_text: str,
    has_captcha_dom: bool = False,
) -> Optional[str]:
    """Classify hard captcha/slider/login-wall/deleted page states without retry loops."""
    text = page_text or ""
    text_lower = text.lower()
    url_lower = (page_url or "").lower()

    if any(term in text for term in _DELETED_TERMS):
        return "CONTENT_DELETED"

    if has_captcha_dom or any(term in text or term in text_lower for term in _CAPTCHA_TERMS):
        return "VERIFICATION_REQUIRED"

    if "captcha" in url_lower or "verify" in url_lower and "douyin.com" in url_lower:
        return "VERIFICATION_REQUIRED"

    if platform == "xiaohongshu":
        try:
            path_lower = urlsplit(page_url).path.lower()
        except ValueError:
            path_lower = ""
        if "/login" in path_lower or "/website-login" in path_lower:
            return "VERIFICATION_REQUIRED"
        if any(term in text for term in _HARD_LOGIN_TERMS_XHS):
            return "VERIFICATION_REQUIRED"
    elif platform == "douyin":
        if any(term in text for term in _HARD_LOGIN_TERMS_DOUYIN):
            return "VERIFICATION_REQUIRED"

    return None


def _clean_url_list(raw_urls: Any) -> List[str]:
    if not isinstance(raw_urls, list):
        return []
    out: List[str] = []
    seen = set()
    for item in raw_urls:
        if not isinstance(item, str):
            continue
        u = item.strip()
        if not u.startswith(("http://", "https://")):
            continue
        if _is_image_or_cover_url(u) or _is_hls_url(u):
            continue
        if u not in seen:
            seen.add(u)
            out.append(u)
    return out


def _extract_douyin_audio_urls(video: Dict[str, Any]) -> List[str]:
    raw_audio = video.get("bit_rate_audio")
    if not isinstance(raw_audio, list):
        return []
    candidates: List[Tuple[int, List[str]]] = []
    for entry in raw_audio:
        if not isinstance(entry, dict):
            continue
        urls: List[str] = []
        audio_meta = entry.get("audio_meta")
        if isinstance(audio_meta, dict):
            url_obj = audio_meta.get("url_list")
            if isinstance(url_obj, dict):
                for key in ("main_url", "backup_url", "fallback_url"):
                    val = url_obj.get(key)
                    if isinstance(val, str) and val.startswith(("http://", "https://")):
                        urls.append(val)
            elif isinstance(url_obj, list):
                urls.extend(u for u in url_obj if isinstance(u, str))
        play_addr = entry.get("play_addr")
        if isinstance(play_addr, dict):
            urls.extend(_clean_url_list(play_addr.get("url_list")))
        cleaned = _clean_url_list(urls)
        if not cleaned:
            continue
        bitrate = int(
            (audio_meta.get("bitrate") if isinstance(audio_meta, dict) else 0)
            or entry.get("bit_rate")
            or 0
        )
        candidates.append((bitrate, cleaned))
    candidates.sort(key=lambda x: x[0], reverse=True)
    merged: List[str] = []
    for _, ulist in candidates:
        for u in ulist:
            if u not in merged:
                merged.append(u)
    return merged


def parse_douyin_detail_payload(
    payload: Dict[str, Any],
    target_aweme_id: Optional[str] = None,
) -> Optional[Dict[str, Any]]:
    """Parse /aweme/v1/web/aweme/detail JSON into stream candidates and clean sanitized meta."""
    if not isinstance(payload, dict):
        return None
    aweme_detail = payload.get("aweme_detail")
    if not isinstance(aweme_detail, dict):
        filter_detail = payload.get("filter_detail")
        if isinstance(filter_detail, dict) and (
            filter_detail.get("notice") or filter_detail.get("detail_msg") or filter_detail.get("filter_reason")
        ):
            raise GuestCaptureError("CONTENT_DELETED", "该抖音视频已删除或不可公开访问")
        return None

    detail_id = str(aweme_detail.get("aweme_id") or "").strip()
    if target_aweme_id and detail_id and detail_id != target_aweme_id:
        return None

    aweme_type = aweme_detail.get("aweme_type")
    if aweme_type in (68, 150):
        raise GuestCaptureError("UNSUPPORTED_IMAGE_NOTE", "该抖音链接为图文笔记（非公开视频），请改用本地文件导入")

    video = aweme_detail.get("video")
    if not isinstance(video, dict):
        if aweme_detail.get("images"):
            raise GuestCaptureError("UNSUPPORTED_IMAGE_NOTE", "该抖音链接为图文笔记（非公开视频），请改用本地文件导入")
        return None

    audio_urls = _extract_douyin_audio_urls(video)
    candidates: List[Tuple[Tuple[int, int, int, int, int], List[str], bool]] = []

    bit_rate_list = video.get("bit_rate")
    if isinstance(bit_rate_list, list):
        for item in bit_rate_list:
            if not isinstance(item, dict):
                continue
            play_addr = item.get("play_addr")
            if not isinstance(play_addr, dict):
                continue
            urls = _clean_url_list(play_addr.get("url_list"))
            if not urls:
                continue
            width = int(play_addr.get("width") or video.get("width") or 0)
            height = int(play_addr.get("height") or video.get("height") or 0)
            pixels = min(width * height, 3840 * 2160)
            bitrate = int(item.get("bit_rate") or 0)
            data_size = int(play_addr.get("data_size") or 0)
            is_h265 = int(item.get("is_h265") or 0)
            fmt = str(item.get("format") or "").lower()
            is_video_only = fmt == "dash" or any("media-video-" in u for u in urls)
            if is_video_only and not audio_urls:
                # Prefer muxed streams if DASH has no paired audio track in payload.
                muxed_rank = 0
            elif is_video_only:
                muxed_rank = 1
            else:
                muxed_rank = 2
            score = (pixels, muxed_rank, bitrate, data_size, 1 if is_h265 == 0 else 0)
            candidates.append((score, urls, is_video_only))

    for fallback_key in ("play_addr", "play_addr_h264", "play_addr_265", "download_addr"):
        addr = video.get(fallback_key)
        if not isinstance(addr, dict):
            continue
        urls = _clean_url_list(addr.get("url_list"))
        if not urls:
            continue
        width = int(addr.get("width") or video.get("width") or 0)
        height = int(addr.get("height") or video.get("height") or 0)
        pixels = min(width * height, 3840 * 2160)
        data_size = int(addr.get("data_size") or 0)
        is_video_only = any("media-video-" in u for u in urls)
        muxed_rank = 1 if is_video_only else 2
        h264_bonus = 1 if fallback_key != "play_addr_265" else 0
        candidates.append(((pixels, muxed_rank, 0, data_size, h264_bonus), urls, is_video_only))

    if not candidates:
        if aweme_detail.get("images"):
            raise GuestCaptureError("UNSUPPORTED_IMAGE_NOTE", "该抖音链接为图文笔记（非公开视频），请改用本地文件导入")
        return None

    candidates.sort(key=lambda c: c[0], reverse=True)
    _, best_video_urls, best_is_video_only = candidates[0]

    # Collect backup muxed URLs from remaining candidates in case primary CDN host fails.
    extra_urls: List[str] = []
    for _, ulist, is_vo in candidates[1:]:
        if is_vo == best_is_video_only:
            for u in ulist:
                if u not in best_video_urls and u not in extra_urls:
                    extra_urls.append(u)

    vid_id = detail_id or target_aweme_id or ""
    title = str(aweme_detail.get("desc") or "").strip()
    author_obj = aweme_detail.get("author") if isinstance(aweme_detail.get("author"), dict) else {}
    author = str(author_obj.get("nickname") or "").strip()
    raw_dur = aweme_detail.get("duration") or video.get("duration") or 0
    try:
        dur_val = float(raw_dur)
        duration_sec = round(dur_val / 1000.0, 3) if dur_val > 1000 else round(dur_val, 3)
    except (TypeError, ValueError):
        duration_sec = 0.0

    clean_meta = {
        "id": vid_id,
        "title": title,
        "author": author,
        "canonical_url": f"https://www.douyin.com/video/{vid_id}" if vid_id else "",
        "duration_sec": max(0.0, duration_sec),
        "download_route": "guest_cdp",
    }
    return {
        "video_urls": best_video_urls + extra_urls[:4],
        "audio_urls": audio_urls if best_is_video_only else [],
        "meta": clean_meta,
    }


def parse_xhs_note_object(
    note: Dict[str, Any],
    target_note_id: str,
) -> Optional[Dict[str, Any]]:
    """Parse a Xiaohongshu note object strictly bound to target_note_id (MP4 on xhscdn.com only)."""
    if not isinstance(note, dict) or not target_note_id:
        return None

    note_id = str(note.get("noteId") or note.get("note_id") or note.get("id") or "").strip()
    if note_id and note_id != target_note_id:
        return None

    note_type = str(note.get("type") or "").lower()
    video = note.get("video")
    if note_type == "normal" or not isinstance(video, dict):
        raise GuestCaptureError("UNSUPPORTED_IMAGE_NOTE", "该小红书链接为图文笔记（非公开视频），请改用本地文件导入")

    media = video.get("media") if isinstance(video.get("media"), dict) else {}
    stream_map = media.get("stream") if isinstance(media.get("stream"), dict) else {}

    candidates: List[Tuple[Tuple[int, int, int], List[str]]] = []
    saw_hls = False

    codec_order = (("h264", 3), ("h265", 2), ("av1", 1))
    for codec_key, codec_priority in codec_order:
        entries = stream_map.get(codec_key)
        if not isinstance(entries, list):
            continue
        for entry in entries:
            if not isinstance(entry, dict):
                continue
            raw_urls: List[str] = []
            for k in ("masterUrl", "master_url", "url"):
                v = entry.get(k)
                if isinstance(v, str) and v.strip():
                    raw_urls.append(v.strip())
            for bk in ("backupUrls", "backup_urls"):
                b = entry.get(bk)
                if isinstance(b, list):
                    raw_urls.extend(u.strip() for u in b if isinstance(u, str) and u.strip())

            valid_urls: List[str] = []
            for u in raw_urls:
                if _is_hls_url(u):
                    saw_hls = True
                    continue
                if not _host_matches(u, "xhscdn.com"):
                    continue
                if _is_image_or_cover_url(u):
                    continue
                if u not in valid_urls:
                    valid_urls.append(u)
            if not valid_urls:
                continue
            width = int(entry.get("width") or 0)
            height = int(entry.get("height") or 0)
            bitrate = int(entry.get("videoBitrate") or entry.get("avgBitrate") or 0)
            candidates.append(((codec_priority, width * height, bitrate), valid_urls))

    if not candidates:
        if saw_hls:
            raise GuestCaptureError("HLS_ONLY", "该小红书视频仅提供 HLS 分片流，请改用本地文件导入")
        raise GuestCaptureError("UNSUPPORTED_IMAGE_NOTE", "未找到可直下的小红书 MP4 视频流，请改用本地文件导入")

    candidates.sort(key=lambda c: c[0], reverse=True)
    ordered_urls: List[str] = []
    for _, ulist in candidates:
        for u in ulist:
            if u not in ordered_urls:
                ordered_urls.append(u)

    user = note.get("user") if isinstance(note.get("user"), dict) else {}
    title = str(note.get("title") or note.get("desc") or "").strip()
    author = str(user.get("nickname") or user.get("nickName") or "").strip()

    capa = video.get("capa") if isinstance(video.get("capa"), dict) else {}
    media_video = media.get("video") if isinstance(media.get("video"), dict) else {}
    raw_dur = capa.get("duration") or media_video.get("duration") or 0
    try:
        dur_val = float(raw_dur)
        duration_sec = round(dur_val / 1000.0, 3) if dur_val > 3600 else round(dur_val, 3)
    except (TypeError, ValueError):
        duration_sec = 0.0

    clean_meta = {
        "id": target_note_id,
        "title": title,
        "author": author,
        "canonical_url": f"https://www.xiaohongshu.com/explore/{target_note_id}",
        "duration_sec": max(0.0, duration_sec),
        "download_route": "guest_cdp",
    }
    return {
        "video_urls": ordered_urls[:6],
        "audio_urls": [],
        "meta": clean_meta,
    }


def extract_xhs_note_from_api_payload(
    payload: Dict[str, Any],
    target_note_id: str,
) -> Optional[Dict[str, Any]]:
    """Extract target note from /api/sns/web/v1/feed or /api/sns/web/v1/note/info response."""
    if not isinstance(payload, dict) or not target_note_id:
        return None
    data = payload.get("data")
    if not isinstance(data, dict):
        return None
    items = data.get("items")
    if isinstance(items, list):
        for item in items:
            if not isinstance(item, dict):
                continue
            item_id = str(item.get("id") or "").strip()
            card = item.get("note_card") if isinstance(item.get("note_card"), dict) else item
            card_id = str(card.get("note_id") or card.get("noteId") or item_id).strip()
            if card_id == target_note_id:
                return parse_xhs_note_object(card, target_note_id)
    # Direct note object under data
    if str(data.get("note_id") or data.get("noteId") or "").strip() == target_note_id:
        return parse_xhs_note_object(data, target_note_id)
    return None


def extract_xhs_note_from_initial_state(
    state: Dict[str, Any],
    target_note_id: str,
) -> Optional[Dict[str, Any]]:
    """Extract target note strictly from window.__INITIAL_STATE__.note.noteDetailMap[targetNoteId]."""
    if not isinstance(state, dict) or not target_note_id:
        return None
    note_section = state.get("note")
    if not isinstance(note_section, dict):
        return None
    detail_map = note_section.get("noteDetailMap")
    if not isinstance(detail_map, dict):
        return None
    entry = detail_map.get(target_note_id)
    if not isinstance(entry, dict):
        return None
    note_obj = entry.get("note") if isinstance(entry.get("note"), dict) else entry
    return parse_xhs_note_object(note_obj, target_note_id)


def _direct_opener() -> urllib.request.OpenerDirector:
    """Bypass any system/env HTTP proxy when talking to 127.0.0.1 DevTools."""
    return urllib.request.build_opener(urllib.request.ProxyHandler({}))


class _CDPClient:
    """Minimal synchronous CDP client over websockets.sync.client."""

    def __init__(self, ws: Any):
        self.ws = ws
        self._next_id = 0
        self._events: Deque[Dict[str, Any]] = deque()

    def call(self, method: str, params: Optional[Dict[str, Any]] = None, timeout: float = 6.0) -> Dict[str, Any]:
        self._next_id += 1
        cmd_id = self._next_id
        payload: Dict[str, Any] = {"id": cmd_id, "method": method}
        if params:
            payload["params"] = params
        self.ws.send(json.dumps(payload))
        deadline = time.monotonic() + timeout
        while True:
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                raise TimeoutError(f"CDP command timeout: {method}")
            try:
                raw = self.ws.recv(timeout=remaining)
            except (TimeoutError, socket.timeout):
                raise TimeoutError(f"CDP command timeout: {method}")
            msg = json.loads(raw)
            if msg.get("id") == cmd_id:
                if "error" in msg:
                    raise RuntimeError(f"CDP error on {method}")
                return msg.get("result") or {}
            if "method" in msg:
                self._events.append(msg)

    def pop_event(self, timeout: float = 0.25) -> Optional[Dict[str, Any]]:
        if self._events:
            return self._events.popleft()
        try:
            raw = self.ws.recv(timeout=timeout)
        except (TimeoutError, socket.timeout):
            return None
        msg = json.loads(raw)
        if "method" in msg:
            return msg
        return None


def _terminate_process_tree(proc: subprocess.Popen) -> None:
    if proc.poll() is not None:
        return
    try:
        os.killpg(proc.pid, signal.SIGTERM)
    except (ProcessLookupError, PermissionError, OSError):
        try:
            proc.terminate()
        except OSError:
            pass
    try:
        proc.wait(timeout=3.0)
        return
    except subprocess.TimeoutExpired:
        pass
    try:
        os.killpg(proc.pid, signal.SIGKILL)
    except (ProcessLookupError, PermissionError, OSError):
        try:
            proc.kill()
        except OSError:
            pass
    try:
        proc.wait(timeout=3.0)
    except subprocess.TimeoutExpired:
        pass


class _GuestChromeSession:
    """Context manager managing a single isolated guest Chrome instance + CDP client."""

    def __init__(self, chrome_bin: Path):
        self.chrome_bin = chrome_bin
        self._tmp: Optional[tempfile.TemporaryDirectory] = None
        self._proc: Optional[subprocess.Popen] = None
        self._ws: Any = None
        self.cdp: Optional[_CDPClient] = None

    def __enter__(self) -> _CDPClient:
        from websockets.sync.client import connect as ws_connect

        try:
            self._tmp = tempfile.TemporaryDirectory(prefix="guest-cdp-")
            tmp_path = Path(self._tmp.name)
            cmd = [
                str(self.chrome_bin),
                "--headless=new",
                "--remote-debugging-port=0",
                f"--user-data-dir={tmp_path}",
                "--no-first-run",
                "--no-default-browser-check",
                "--disable-blink-features=AutomationControlled",
                "--mute-audio",
                "--disable-extensions",
                "--disable-background-networking",
                "--disable-sync",
                "--window-size=1440,900",
                "about:blank",
            ]
            self._proc = subprocess.Popen(
                cmd,
                stdin=subprocess.DEVNULL,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                start_new_session=True,
            )
            port_file = tmp_path / "DevToolsActivePort"
            port: Optional[int] = None
            deadline = time.monotonic() + 12.0
            while time.monotonic() < deadline:
                if self._proc.poll() is not None:
                    raise GuestCaptureError("CAPTURE_FAILED", "临时浏览器未能启动")
                if port_file.is_file():
                    lines = port_file.read_text(encoding="utf-8", errors="replace").splitlines()
                    if lines and lines[0].strip().isdigit():
                        port = int(lines[0].strip())
                        break
                time.sleep(0.08)

            if port is None:
                raise GuestCaptureError("CAPTURE_FAILED", "临时浏览器调试端口启动超时")

            opener = _direct_opener()
            ws_url: Optional[str] = None
            list_deadline = time.monotonic() + 6.0
            while time.monotonic() < list_deadline:
                try:
                    with opener.open(f"http://127.0.0.1:{port}/json/list", timeout=2.0) as resp:
                        targets = json.loads(resp.read().decode("utf-8", errors="replace"))
                    if isinstance(targets, list):
                        for target in targets:
                            if isinstance(target, dict) and target.get("type") == "page" and target.get("webSocketDebuggerUrl"):
                                ws_url = str(target["webSocketDebuggerUrl"])
                                break
                    if ws_url:
                        break
                except (OSError, ValueError):
                    pass
                time.sleep(0.1)

            if not ws_url:
                raise GuestCaptureError("CAPTURE_FAILED", "未找到可用临时浏览器页面通道")

            self._ws = ws_connect(
                ws_url,
                proxy=None,
                open_timeout=10,
                close_timeout=2,
                max_size=32 * 1024 * 1024,
                max_queue=512,
            )
            self.cdp = _CDPClient(self._ws)
            return self.cdp
        except BaseException:
            self.__exit__(*sys.exc_info())
            raise

    def __exit__(self, exc_type: Any, exc: Any, tb: Any) -> None:
        self.cdp = None
        if self._ws is not None:
            try:
                self._ws.close()
            except Exception:
                pass
            self._ws = None
        if self._proc is not None:
            _terminate_process_tree(self._proc)
            self._proc = None
        if self._tmp is not None:
            for _ in range(3):
                try:
                    self._tmp.cleanup()
                    break
                except OSError:
                    time.sleep(0.15)
            else:
                shutil.rmtree(self._tmp.name, ignore_errors=True)
            self._tmp = None


def _eval_js(cdp: _CDPClient, expr: str, timeout: float = 3.0) -> Any:
    try:
        res = cdp.call(
            "Runtime.evaluate",
            {"expression": expr, "returnByValue": True, "awaitPromise": False},
            timeout=timeout,
        )
        return (res.get("result") or {}).get("value")
    except Exception:
        return None


def _probe_page_snapshot(cdp: _CDPClient) -> Dict[str, Any]:
    expr = (
        "(function(){"
        "var sels='#captcha_container,.captcha_verify_container,"
        "iframe[src*=\"verify\"],iframe[src*=\"captcha\"],[class*=\"captcha\"][class*=\"modal\"]';"
        "var nodes=document.querySelectorAll(sels);"
        "var captcha=false;"
        "for(var i=0;i<nodes.length;i++){"
        "var el=nodes[i];"
        "var st=window.getComputedStyle?window.getComputedStyle(el):null;"
        "var vis=!st||(st.display!=='none'&&st.visibility!=='hidden'&&parseFloat(st.opacity||'1')>0.05);"
        "if(vis&&el.offsetWidth>20&&el.offsetHeight>20){captcha=true;break;}"
        "}"
        "var txt=(document.body&&document.body.innerText?document.body.innerText:'').slice(0,2000);"
        "return {href:String(location.href||''),title:String(document.title||''),text:txt,captcha:captcha};"
        "})()"
    )
    snap = _eval_js(cdp, expr)
    if isinstance(snap, dict):
        return snap
    return {"href": "", "title": "", "text": "", "captcha": False}


def _stream_download_file(
    url: str,
    dest: Path,
    *,
    referer: str,
    user_agent: str = DESKTOP_USER_AGENT,
    max_bytes: int = MAX_MEDIA_BYTES,
    timeout_sec: float = DEFAULT_DOWNLOAD_TIMEOUT_SEC,
) -> bool:
    """Stream-download a media URL to dest with strict size & wall-timeout limits."""
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": user_agent,
            "Referer": referer,
            "Accept": "*/*",
        },
    )
    deadline = time.monotonic() + timeout_sec
    downloaded = 0
    try:
        with urllib.request.urlopen(req, timeout=min(30.0, timeout_sec)) as resp:
            status = getattr(resp, "status", 200)
            if status >= 400:
                return False
            ctype = str(resp.headers.get("Content-Type") or "").lower()
            if ctype.startswith(("text/html", "application/json", "image/")):
                return False
            with dest.open("wb") as out:
                while True:
                    if time.monotonic() > deadline:
                        raise TimeoutError("media download timeout")
                    chunk = resp.read(65536)
                    if not chunk:
                        break
                    downloaded += len(chunk)
                    if downloaded > max_bytes:
                        raise ValueError("media exceeds max size")
                    out.write(chunk)
        return downloaded > 0
    except Exception:
        dest.unlink(missing_ok=True)
        return False


def _merge_dash_streams(video_path: Path, audio_path: Path, out_path: Path) -> bool:
    try:
        proc = subprocess.run(
            [
                "ffmpeg",
                "-hide_banner",
                "-nostdin",
                "-loglevel",
                "error",
                "-y",
                "-protocol_whitelist",
                "file,pipe",
                "-i",
                str(video_path),
                "-i",
                str(audio_path),
                "-map",
                "0:v:0",
                "-map",
                "1:a:0",
                "-c",
                "copy",
                "-movflags",
                "+faststart",
                str(out_path),
            ],
            stdin=subprocess.DEVNULL,
            capture_output=True,
            timeout=120,
        )
    except (subprocess.TimeoutExpired, OSError):
        out_path.unlink(missing_ok=True)
        return False
    return proc.returncode == 0 and out_path.is_file() and out_path.stat().st_size > 0


def _capture_douyin_streams(
    cdp: _CDPClient,
    url: str,
    capture_budget_sec: float,
) -> Dict[str, Any]:
    target_aweme_id = extract_douyin_aweme_id(url)
    cdp.call("Network.enable", {"maxTotalBufferSize": 64 * 1024 * 1024, "maxResourceBufferSize": 16 * 1024 * 1024})
    cdp.call("Page.enable")
    cdp.call(
        "Page.addScriptToEvaluateOnNewDocument",
        {"source": "Object.defineProperty(navigator, 'webdriver', {get: () => undefined});"},
    )
    cdp.call("Page.navigate", {"url": url})

    pending_detail_reqs: Dict[str, str] = {}
    fallback_video_urls: List[Tuple[int, str]] = []
    fallback_audio_urls: List[Tuple[int, str]] = []
    seen_fallback = set()

    started = time.monotonic()
    deadline = started + capture_budget_sec
    last_probe = started
    last_page_title = ""
    last_page_href = url

    while time.monotonic() < deadline:
        event = cdp.pop_event(timeout=0.25)
        if event:
            method = event.get("method")
            params = event.get("params") or {}
            if method == "Network.responseReceived":
                req_id = str(params.get("requestId") or "")
                resp = params.get("response") or {}
                r_url = str(resp.get("url") or "")
                status = int(resp.get("status") or 0)
                mime = str(resp.get("mimeType") or "").lower()
                headers = {str(k).lower(): str(v) for k, v in (resp.get("headers") or {}).items()}
                try:
                    clen = int(headers.get("content-length") or 0)
                except ValueError:
                    clen = 0

                if "/aweme/v1/web/aweme/detail" in r_url and status == 200:
                    pending_detail_reqs[req_id] = r_url
                elif _host_matches(r_url, "douyinvod.com") and status in (200, 206):
                    if not _is_image_or_cover_url(r_url) and not _is_hls_url(r_url) and r_url not in seen_fallback:
                        seen_fallback.add(r_url)
                        if mime.startswith("audio/") or "media-audio-" in r_url:
                            fallback_audio_urls.append((clen, r_url))
                        elif mime.startswith("video/") or "/video/tos/" in r_url or "media-video-" in r_url:
                            fallback_video_urls.append((clen, r_url))

            elif method == "Network.loadingFinished":
                req_id = str(params.get("requestId") or "")
                if req_id in pending_detail_reqs:
                    pending_detail_reqs.pop(req_id, None)
                    try:
                        body_res = cdp.call("Network.getResponseBody", {"requestId": req_id}, timeout=5.0)
                        raw_body = body_res.get("body") or ""
                        if body_res.get("base64Encoded"):
                            raw_body = base64.b64decode(raw_body).decode("utf-8", errors="replace")
                        parsed = json.loads(raw_body)
                        captured = parse_douyin_detail_payload(parsed, target_aweme_id=target_aweme_id)
                        if captured:
                            return captured
                    except GuestCaptureError:
                        raise
                    except Exception:
                        pass

        now = time.monotonic()
        if now - last_probe >= 1.2:
            last_probe = now
            snap = _probe_page_snapshot(cdp)
            href = str(snap.get("href") or "")
            if href:
                last_page_href = href
                resolved_id = extract_douyin_aweme_id(href)
                if resolved_id and not target_aweme_id:
                    target_aweme_id = resolved_id
            if snap.get("title"):
                last_page_title = str(snap["title"]).replace(" - 抖音", "").strip()

            state = classify_page_state(
                "douyin",
                href,
                str(snap.get("text") or ""),
                has_captcha_dom=bool(snap.get("captcha")),
            )
            if state == "CONTENT_DELETED":
                raise GuestCaptureError("CONTENT_DELETED", "该抖音视频已删除或不可公开访问")
            if state == "VERIFICATION_REQUIRED" and (bool(snap.get("captcha")) or now - started >= 4.0):
                raise GuestCaptureError("VERIFICATION_REQUIRED", "抖音触发安全验证或登录拦截")

            # If fallback direct stream already captured and we waited long enough for detail API, use it.
            if fallback_video_urls and now - started >= 6.0:
                break

    if fallback_video_urls:
        fallback_video_urls.sort(key=lambda x: x[0], reverse=True)
        fallback_audio_urls.sort(key=lambda x: x[0], reverse=True)
        vid_urls = [u for _, u in fallback_video_urls[:4]]
        is_dash = any("media-video-" in u for u in vid_urls)
        aud_urls = [u for _, u in fallback_audio_urls[:3]] if is_dash else []
        vid_id = target_aweme_id or extract_douyin_aweme_id(last_page_href) or ""
        return {
            "video_urls": vid_urls,
            "audio_urls": aud_urls,
            "meta": {
                "id": vid_id,
                "title": last_page_title,
                "author": "",
                "canonical_url": f"https://www.douyin.com/video/{vid_id}" if vid_id else "",
                "duration_sec": 0.0,
                "download_route": "guest_cdp",
            },
        }

    raise GuestCaptureError("CAPTURE_FAILED", "未能在超时时间内获取抖音公开视频流")


def _capture_xiaohongshu_streams(
    cdp: _CDPClient,
    url: str,
    capture_budget_sec: float,
) -> Dict[str, Any]:
    target_note_id = extract_xhs_note_id(url)
    cdp.call("Network.enable", {"maxTotalBufferSize": 64 * 1024 * 1024, "maxResourceBufferSize": 16 * 1024 * 1024})
    cdp.call("Page.enable")
    cdp.call(
        "Page.addScriptToEvaluateOnNewDocument",
        {"source": "Object.defineProperty(navigator, 'webdriver', {get: () => undefined});"},
    )
    cdp.call("Page.navigate", {"url": url})

    pending_api_reqs: Dict[str, str] = {}
    followed_redirect = False
    started = time.monotonic()
    deadline = started + capture_budget_sec
    last_probe = started

    while time.monotonic() < deadline:
        event = cdp.pop_event(timeout=0.25)
        if event:
            method = event.get("method")
            params = event.get("params") or {}
            if method == "Network.responseReceived":
                req_id = str(params.get("requestId") or "")
                resp = params.get("response") or {}
                r_url = str(resp.get("url") or "")
                status = int(resp.get("status") or 0)
                if status == 200 and (
                    "/api/sns/web/v1/feed" in r_url or "/api/sns/web/v1/note/info" in r_url
                ):
                    pending_api_reqs[req_id] = r_url
            elif method == "Network.loadingFinished":
                req_id = str(params.get("requestId") or "")
                if req_id in pending_api_reqs:
                    pending_api_reqs.pop(req_id, None)
                    if not target_note_id:
                        href_now = str(_eval_js(cdp, "String(location.href || '')") or "")
                        target_note_id = extract_xhs_note_id(href_now)
                    if target_note_id:
                        try:
                            body_res = cdp.call("Network.getResponseBody", {"requestId": req_id}, timeout=5.0)
                            raw_body = body_res.get("body") or ""
                            if body_res.get("base64Encoded"):
                                raw_body = base64.b64decode(raw_body).decode("utf-8", errors="replace")
                            parsed = json.loads(raw_body)
                            captured = extract_xhs_note_from_api_payload(parsed, target_note_id)
                            if captured:
                                return captured
                        except GuestCaptureError:
                            raise
                        except Exception:
                            pass

        now = time.monotonic()
        if now - last_probe >= 1.2:
            last_probe = now
            snap = _probe_page_snapshot(cdp)
            href = str(snap.get("href") or "")
            if href:
                if not followed_redirect:
                    redir = resolve_xhs_redirect_path(href)
                    if redir:
                        followed_redirect = True
                        resolved_id = extract_xhs_note_id(redir)
                        if resolved_id:
                            target_note_id = resolved_id
                        cdp.call("Page.navigate", {"url": redir})
                        continue
                resolved_id = extract_xhs_note_id(href)
                if resolved_id and not target_note_id:
                    target_note_id = resolved_id

            if target_note_id:
                state_raw = _eval_js(
                    cdp,
                    "(function(){try{return window.__INITIAL_STATE__?JSON.stringify(window.__INITIAL_STATE__):null;}catch(e){return null;}})()",
                )
                if isinstance(state_raw, str) and state_raw:
                    try:
                        state_obj = json.loads(state_raw)
                        captured = extract_xhs_note_from_initial_state(state_obj, target_note_id)
                        if captured:
                            return captured
                    except GuestCaptureError:
                        raise
                    except Exception:
                        pass

            state_flag = classify_page_state(
                "xiaohongshu",
                href,
                str(snap.get("text") or ""),
                has_captcha_dom=bool(snap.get("captcha")),
            )
            if state_flag == "CONTENT_DELETED":
                raise GuestCaptureError("CONTENT_DELETED", "该小红书笔记已删除或暂不可访问")
            if state_flag == "VERIFICATION_REQUIRED" and (bool(snap.get("captcha")) or now - started >= 2.5):
                raise GuestCaptureError("VERIFICATION_REQUIRED", "小红书当前需要登录或触发安全验证")

    raise GuestCaptureError("CAPTURE_FAILED", "未能在超时时间内获取小红书公开视频直链")


def capture_guest_video(
    *,
    root: Path,
    url: str,
    platform: str,
    folder: Path,
    validate_video: Callable[[Path], Any],
    capture_budget_sec: float = DEFAULT_CAPTURE_BUDGET_SEC,
    download_timeout_sec: float = DEFAULT_DOWNLOAD_TIMEOUT_SEC,
) -> Tuple[Path, Dict[str, Any]]:
    """Capture and download a public video via isolated guest Chrome CDP.

    Returns ``(downloaded_mp4_path, clean_info_meta)`` with strictly sanitized metadata.
    Raises ``GuestCaptureError`` with a structured ``reason`` on failure.
    """
    if platform not in ("douyin", "xiaohongshu"):
        raise GuestCaptureError("CAPTURE_FAILED", "游客通道仅支持抖音与小红书")

    chrome_bin = find_chrome_binary(root)
    if chrome_bin is None:
        raise GuestCaptureError("CHROME_UNAVAILABLE", "本机未找到可用 Chrome 浏览器")

    try:
        with _GuestChromeSession(chrome_bin) as cdp:
            if platform == "douyin":
                captured = _capture_douyin_streams(cdp, url, capture_budget_sec)
                referer = "https://www.douyin.com/"
            else:
                captured = _capture_xiaohongshu_streams(cdp, url, capture_budget_sec)
                referer = "https://www.xiaohongshu.com/"
    except GuestCaptureError:
        raise
    except Exception:
        raise GuestCaptureError("CAPTURE_FAILED", "临时浏览器抓取通道异常，已转入备用下载方式")

    video_urls: List[str] = list(captured.get("video_urls") or [])
    audio_urls: List[str] = list(captured.get("audio_urls") or [])
    clean_meta: Dict[str, Any] = {
        "id": str((captured.get("meta") or {}).get("id") or ""),
        "title": str((captured.get("meta") or {}).get("title") or ""),
        "author": str((captured.get("meta") or {}).get("author") or ""),
        "canonical_url": str((captured.get("meta") or {}).get("canonical_url") or ""),
        "duration_sec": float((captured.get("meta") or {}).get("duration_sec") or 0.0),
        "download_route": "guest_cdp",
    }

    if not video_urls:
        raise GuestCaptureError("CAPTURE_FAILED", "未提取到有效视频流")

    output_mp4 = folder / "download.mp4"
    tmp_video = folder / ".cdp_video.mp4"
    tmp_audio = folder / ".cdp_audio.m4a"

    # If DASH separated video+audio streams were captured, download both and remux via ffmpeg -c copy.
    if audio_urls:
        audio_ok = False
        for a_url in audio_urls:
            if _stream_download_file(a_url, tmp_audio, referer=referer, timeout_sec=download_timeout_sec):
                audio_ok = True
                break
        if audio_ok:
            for v_url in video_urls:
                if not _stream_download_file(v_url, tmp_video, referer=referer, timeout_sec=download_timeout_sec):
                    continue
                merged_ok = _merge_dash_streams(tmp_video, tmp_audio, output_mp4)
                tmp_video.unlink(missing_ok=True)
                if merged_ok:
                    try:
                        validate_video(output_mp4)
                        tmp_audio.unlink(missing_ok=True)
                        return output_mp4, clean_meta
                    except Exception:
                        output_mp4.unlink(missing_ok=True)
            tmp_audio.unlink(missing_ok=True)
        tmp_video.unlink(missing_ok=True)

    # Muxed direct MP4 download loop (trying fallback CDN hosts in order).
    for v_url in video_urls:
        output_mp4.unlink(missing_ok=True)
        if not _stream_download_file(v_url, output_mp4, referer=referer, timeout_sec=download_timeout_sec):
            continue
        try:
            validate_video(output_mp4)
            return output_mp4, clean_meta
        except Exception:
            output_mp4.unlink(missing_ok=True)

    raise GuestCaptureError("DOWNLOAD_INVALID", "捕获到的视频流下载失败或未能通过完整性校验")
