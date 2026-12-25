"""Multi-platform reference download, local fallback, and frame-extraction archive engine."""

from __future__ import annotations

import argparse
import datetime as dt
import json
import math
import re
import shutil
import stat
import subprocess
import sys
import tempfile
from fractions import Fraction
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Tuple
from urllib.parse import urlsplit

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from motion_catalog import Catalog, NOTICE, Problem, ROOT, atomic_json
from guest_cdp_capture import GuestCaptureError, capture_guest_video

MAX_BYTES = 500 * 1024 * 1024
IMAGES = {".png": "PNG", ".jpeg": "JPEG", ".jpg": "JPEG", ".webp": "WEBP"}
EXTENSIONS = {".mp4", ".mov", *IMAGES}
FORMAT_ERROR = "仅支持常见视频（MP4/MOV）或图片（PNG/JPG/WebP），单个不超过 500MB"
AUTH_MESSAGE_TEMPLATE = (
    "该平台（{platform_label}）当前拦截免登录抓取，请改用右侧【导入本地视频/设计图】或命令行 --file，"
    "也可配置本机 config/local_cookies.txt（权限 0600）后重试。"
)
DOMAINS = {
    "youtube": ("youtu.be", "youtube.com"),
    "x": ("x.com", "twitter.com"),
    "bilibili": ("b23.tv", "bilibili.com"),
    "douyin": ("douyin.com", "iesdouyin.com"),
    "xiaohongshu": ("xiaohongshu.com", "xhslink.com", "xhslink.cn"),
}
PLATFORM_LABELS = {
    "youtube": "YouTube",
    "x": "X / Twitter",
    "bilibili": "B站",
    "douyin": "抖音",
    "xiaohongshu": "小红书",
    "direct": "外部站点",
    "local": "本地文件",
}
SHORT_SHARE_HOSTS = (
    "v.douyin.com",
    "iesdouyin.com",
    "xhslink.com",
    "xhslink.cn",
    "b23.tv",
    "youtu.be",
)
FONT_CANDIDATES = (
    "/System/Library/Fonts/PingFang.ttc",
    "/System/Library/Fonts/Supplemental/Arial Unicode.ttf",
    "/System/Library/Fonts/Hiragino Sans GB.ttc",
    "/System/Library/Fonts/Menlo.ttc",
)


def parse_share(value: Any) -> Tuple[str, str]:
    if not isinstance(value, str) or not value.strip() or len(value) > 16000:
        raise Problem("请粘贴有效链接或分享文案")
    match = re.search(r"""https?://[^\s<>"'，。；！、【】（）《》]+""", value, re.I)
    if not match:
        raise Problem("分享文案中没有可用链接")
    url = match.group().rstrip(".)],;!」”")
    try:
        parts = urlsplit(url)
        host = (parts.hostname or "").lower().rstrip(".")
        if not host or parts.username or parts.password:
            raise ValueError
        _ = parts.port
    except ValueError:
        raise Problem("链接格式有误")

    # On known Chinese short-share links (e.g., https://v.douyin.com/abc/复制打开抖音),
    # strip glued Chinese share-copy tails while preserving valid UTF-8 direct URLs.
    if any(host == d or host.endswith("." + d) for d in SHORT_SHARE_HOSTS):
        url = re.split(r"[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]", url, maxsplit=1)[0]
        url = url.rstrip(".)],;!」”")
        parts = urlsplit(url)
        host = (parts.hostname or "").lower().rstrip(".")

    platform = next(
        (
            name
            for name, domains in DOMAINS.items()
            if any(host == d or host.endswith("." + d) for d in domains)
        ),
        "direct",
    )
    return url, platform


def run(args: List[Any], timeout: int = 600) -> subprocess.CompletedProcess:
    try:
        return subprocess.run(
            [str(a) for a in args],
            stdin=subprocess.DEVNULL,
            capture_output=True,
            timeout=timeout,
        )
    except subprocess.TimeoutExpired:
        raise Problem("处理超时，请稍后再试或导入本地文件", "TIMEOUT", 504)
    except FileNotFoundError:
        raise Problem("本机缺少所需的媒体处理工具", "TOOL_MISSING", 503)


def ffmpeg(*args: Any) -> None:
    output = run(["ffmpeg", "-hide_banner", "-nostdin", "-loglevel", "error", "-y", *args])
    if output.returncode:
        raise Problem(FORMAT_ERROR, "INVALID_MEDIA")


def downloader(root: Path) -> List[Any]:
    local = root / ".venv312/bin/yt-dlp"
    if local.is_file():
        return [local]
    installed = shutil.which("yt-dlp")
    if installed:
        return [installed]
    if Path("/opt/homebrew/bin/uvx").is_file():
        return ["/opt/homebrew/bin/uvx", "yt-dlp"]
    raise Problem("本机缺少下载工具，请改用本地文件", "TOOL_MISSING", 503)


def _prepare_cookies(root: Path, folder: Path) -> Optional[Path]:
    cookies = root / "config/local_cookies.txt"
    if not cookies.exists():
        return None
    if cookies.is_symlink() or stat.S_IMODE(cookies.stat().st_mode) != 0o600:
        raise Problem("请将本机 Cookie 文件权限设为仅本人可读写（chmod 600 config/local_cookies.txt）")
    # yt-dlp may rewrite its cookie jar; pass a private 0600 temp copy so owner's file stays untouched.
    private_copy = folder / ".cookies"
    shutil.copyfile(cookies, private_copy)
    private_copy.chmod(0o600)
    return private_copy


def _try_alcedo_fallback(url: str, folder: Path) -> Optional[Path]:
    """Tier-2 optional local open-source fallback for Douyin/Xiaohongshu if installed on PATH."""
    alcedo_bin = shutil.which("alcedo-cli") or shutil.which("alcedo")
    if not alcedo_bin:
        return None
    out_dir = folder / "alcedo_out"
    out_dir.mkdir(exist_ok=True)
    res = run([alcedo_bin, "-o", str(out_dir), url], timeout=120)
    if res.returncode != 0:
        return None
    for candidate in sorted(out_dir.rglob("*")):
        if candidate.is_file() and candidate.suffix.lower() in {".mp4", ".mov"} and candidate.stat().st_size > 0:
            return candidate
    return None


def _is_auth_or_antibot_error(diagnostic: str, platform: str) -> bool:
    diag = diagnostic.lower()
    # Keep clear local/network failures distinct from platform auth/anti-bot blocks.
    network_terms = (
        "name or service not known",
        "temporary failure in name resolution",
        "nodename nor servname provided",
        "connection refused",
        "network is unreachable",
        "timed out",
    )
    if any(term in diag for term in network_terms):
        return False

    universal_auth_terms = (
        "cookie",
        "fresh cookies",
        "login",
        "sign in",
        "403",
        "captcha",
        "bot",
        "unauthorized",
        "risk control",
        "verify",
    )
    if any(term in diag for term in universal_auth_terms):
        return True

    if platform in ("douyin", "xiaohongshu"):
        platform_block_terms = (
            "429",
            "too many requests",
            "rate limit",
            "blocked",
            "unsupported",
            "unable to extract",
            "no video",
            "not available",
            "empty",
            "forbidden",
            "signature",
        )
        if any(term in diag for term in platform_block_terms):
            return True
    return False


_FORBIDDEN_MEDIA_CDN_HOSTS = ("douyinvod.com", "xhscdn.com")


def _safe_canonical_url(candidate: Any, fallback: Optional[str]) -> Optional[str]:
    for raw in (candidate, fallback):
        if not isinstance(raw, str) or not raw.strip():
            continue
        u = raw.strip()
        try:
            host = (urlsplit(u).hostname or "").lower().rstrip(".")
        except ValueError:
            continue
        if any(host == d or host.endswith("." + d) for d in _FORBIDDEN_MEDIA_CDN_HOSTS):
            continue
        return u
    return None


def _sanitize_info_meta(raw: Dict[str, Any], download_route: str) -> Dict[str, Any]:
    return {
        "id": str(raw.get("id") or "").strip(),
        "title": str(raw.get("title") or "").strip(),
        "author": str(raw.get("author") or raw.get("uploader") or "").strip(),
        "canonical_url": _safe_canonical_url(raw.get("canonical_url") or raw.get("webpage_url"), None) or "",
        "duration_sec": float(raw.get("duration_sec") or raw.get("duration") or 0.0),
        "download_route": download_route,
    }


def _run_yt_dlp_download(
    root: Path,
    url: str,
    folder: Path,
    private_cookies: Optional[Path],
) -> Tuple[Optional[Path], Dict[str, Any], str]:
    args = downloader(root) + [
        "--ignore-config",
        "--no-cache-dir",
        "--no-playlist",
        "--no-progress",
        "--socket-timeout",
        "15",
        "--retries",
        "1",
        "--extractor-retries",
        "1",
        "--max-filesize",
        "500M",
        "--write-info-json",
        "-f",
        "bestvideo[height<=1080][ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best",
        "--merge-output-format",
        "mp4",
        "--remux-video",
        "mp4",
        "-o",
        str(folder / "download.%(ext)s"),
    ]
    if private_cookies is not None:
        args += ["--cookies", private_cookies]

    result = run(args + ["--", url], timeout=360)
    source = folder / "download.mp4"
    info_meta: Dict[str, Any] = {}
    info_json_path = folder / "download.info.json"
    if info_json_path.is_file():
        try:
            loaded = json.loads(info_json_path.read_text(encoding="utf-8", errors="replace"))
            if isinstance(loaded, dict):
                info_meta = loaded
        except ValueError:
            pass

    if result.returncode == 0 and source.is_file() and source.stat().st_size > 0:
        return source, _sanitize_info_meta(info_meta, "yt_dlp"), ""
    return None, info_meta, result.stderr.decode(errors="replace")


def download(root: Path, url: str, platform: str, folder: Path) -> Tuple[Path, Dict[str, Any]]:
    private_cookies = _prepare_cookies(root, folder)
    guest_reason: Optional[str] = None
    guest_message: Optional[str] = None

    def _try_guest_cdp() -> Optional[Tuple[Path, Dict[str, Any]]]:
        nonlocal guest_reason, guest_message
        try:
            src, meta = capture_guest_video(
                root=root,
                url=url,
                platform=platform,
                folder=folder,
                validate_video=video_info,
            )
            return src, _sanitize_info_meta(meta, "guest_cdp")
        except GuestCaptureError as exc:
            guest_reason = exc.reason
            guest_message = exc.message
            if exc.reason in ("UNSUPPORTED_IMAGE_NOTE", "HLS_ONLY", "CONTENT_DELETED"):
                raise Problem(
                    exc.message,
                    "PLATFORM_AUTH_REQUIRED",
                    422,
                    extra={"platform": platform, "reason": exc.reason},
                )
            return None

    # For Douyin / Xiaohongshu without explicit local_cookies.txt, try isolated guest Chrome CDP first.
    if platform in ("douyin", "xiaohongshu") and private_cookies is None:
        captured = _try_guest_cdp()
        if captured is not None:
            return captured

    # Existing yt-dlp channel (primary for YouTube/X/Bilibili or when explicit cookies exist; fallback otherwise).
    yt_source: Optional[Path] = None
    yt_meta: Dict[str, Any] = {}
    diagnostic = ""
    try:
        yt_source, yt_meta, diagnostic = _run_yt_dlp_download(root, url, folder, private_cookies)
    except Problem as exc:
        if guest_reason == "VERIFICATION_REQUIRED":
            msg = AUTH_MESSAGE_TEMPLATE.format(platform_label=PLATFORM_LABELS.get(platform, platform))
            raise Problem(msg, "PLATFORM_AUTH_REQUIRED", 422, extra={"platform": platform, "reason": guest_reason})
        raise exc

    if yt_source is not None:
        return yt_source, yt_meta

    # If user had explicit cookies that failed on Douyin / Xiaohongshu, still allow guest CDP fallback.
    if platform in ("douyin", "xiaohongshu") and private_cookies is not None:
        captured = _try_guest_cdp()
        if captured is not None:
            return captured

    # Tier-2 optional local fallback for Douyin / Xiaohongshu
    if platform in ("douyin", "xiaohongshu"):
        alcedo_file = _try_alcedo_fallback(url, folder)
        if alcedo_file is not None:
            return alcedo_file, _sanitize_info_meta(yt_meta, "alcedo")

    if guest_reason == "VERIFICATION_REQUIRED" or _is_auth_or_antibot_error(diagnostic, platform):
        msg = AUTH_MESSAGE_TEMPLATE.format(platform_label=PLATFORM_LABELS.get(platform, platform))
        extra: Dict[str, Any] = {"platform": platform}
        if guest_reason:
            extra["reason"] = guest_reason
        raise Problem(msg, "PLATFORM_AUTH_REQUIRED", 422, extra=extra)
    raise Problem(
        guest_message or "下载未完成，请检查链接是否可公开访问或改用本地文件导入",
        "DOWNLOAD_FAILED",
        422,
        extra={"platform": platform},
    )


def video_info(path: Path) -> Tuple[Dict[str, Any], float, float, List[str]]:
    result = run(
        [
            "ffprobe",
            "-v",
            "error",
            "-protocol_whitelist",
            "file,pipe",
            "-f",
            "mov",
            "-of",
            "json",
            "-show_streams",
            "-show_format",
            path,
        ],
        timeout=45,
    )
    try:
        data = json.loads(result.stdout)
        stream = next(
            s
            for s in data["streams"]
            if s["codec_type"] == "video" and not s.get("disposition", {}).get("attached_pic")
        )
        duration = float(data["format"]["duration"])
        fps = float(Fraction(stream["avg_frame_rate"]))
        if not (0 < duration < math.inf and fps > 0 and stream["width"] > 0 and stream["height"] > 0):
            raise ValueError
        audio = [s["codec_name"] for s in data["streams"] if s["codec_type"] == "audio"]
        return stream, duration, fps, audio
    except (ValueError, StopIteration, ZeroDivisionError, KeyError):
        raise Problem(FORMAT_ERROR, "INVALID_MEDIA")


def browser_preview(path: Path, preview: Path) -> None:
    common = [
        "-protocol_whitelist",
        "file,pipe",
        "-f",
        "mov",
        "-i",
        path,
        "-map",
        "0:v:0",
        "-map",
        "0:a:0?",
        "-vf",
        "scale=ceil(iw/2)*2:ceil(ih/2)*2",
        "-c:a",
        "aac",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
    ]
    try:
        # M5 Pro hardware VBR encoding prevents low-res clips from bloating under fixed 5M CBR.
        ffmpeg(*common, "-c:v", "h264_videotoolbox", "-q:v", "65", preview)
    except Problem:
        ffmpeg(*common, "-c:v", "libx264", "-crf", "20", preview)


def extract_frames(path: Path, directory: Path, duration: float) -> List[float]:
    """Strictly follow ai-video-editing-playbook §5: 0-3s @ 2fps (0.5s) + >3s @ 1fps (1.0s), full duration."""
    stamps: List[float] = []
    for start, rate in ((0, 2), (3, 1)):
        if start >= duration:
            break
        end = min(3.0, duration) if start == 0 else duration
        count = math.ceil((end - start) * rate - 1e-7)
        if count <= 0:
            continue
        # Clone last decoded frame so sub-frame tails always yield exact expected timestamps.
        filt = (
            f"tpad=stop_mode=clone:stop_duration=1,"
            f"fps={rate}:start_time=0:round=up,"
            f"scale=480:480:force_original_aspect_ratio=decrease"
        )
        first = len(stamps)
        ffmpeg(
            "-ss",
            str(start),
            "-protocol_whitelist",
            "file,pipe",
            "-i",
            path,
            "-map",
            "0:v:0",
            "-vf",
            filt,
            "-frames:v",
            str(count),
            "-start_number",
            str(first),
            "-q:v",
            "3",
            directory / "%06d.jpg",
        )
        stamps.extend(round(start + i / rate, 2) for i in range(count))
    if len(list(directory.glob("*.jpg"))) != len(stamps):
        raise Problem("关键帧数量与素材时长不符，素材可能已损坏", "INVALID_MEDIA")
    return stamps


def _select_sheet_indices(stamps: List[float], max_tiles: int = 48) -> List[int]:
    """Always preserve ALL golden-hook frames (< 3.0s) and the final frame even on long videos."""
    total = len(stamps)
    if total <= max_tiles:
        return list(range(total))
    hook_indices = [i for i, t in enumerate(stamps) if t < 3.0]
    tail_start = len(hook_indices)
    remaining_slots = max(2, max_tiles - len(hook_indices))
    body_count = total - tail_start
    if body_count <= remaining_slots:
        return hook_indices + list(range(tail_start, total))
    body_picks = [
        tail_start + round(i * (body_count - 1) / max(1, remaining_slots - 1))
        for i in range(remaining_slots)
    ]
    # Deduplicate while preserving order
    seen = set()
    ordered = []
    for idx in hook_indices + body_picks:
        if idx not in seen:
            seen.add(idx)
            ordered.append(idx)
    return ordered


def _load_font(size: int) -> Any:
    from PIL import ImageFont

    for candidate in FONT_CANDIDATES:
        if Path(candidate).is_file():
            try:
                return ImageFont.truetype(candidate, size=size)
            except OSError:
                continue
    return ImageFont.load_default()


def contact_sheet(
    directory: Path,
    stamps: List[float],
    target: Path,
    *,
    title: str = "",
    subtitle: str = "",
) -> None:
    from PIL import Image, ImageDraw

    indices = _select_sheet_indices(stamps, max_tiles=48)
    count = len(indices)
    cols = min(6, max(1, count))
    rows = math.ceil(count / cols)
    pad = 16
    gap = 12
    tile_w = 220
    tile_h = 162
    header_h = 68

    canvas_w = pad * 2 + cols * tile_w + max(0, cols - 1) * gap
    canvas_h = header_h + pad + rows * tile_h + max(0, rows - 1) * gap + pad

    sheet = Image.new("RGB", (canvas_w, canvas_h), "#FAF5EE")
    draw = ImageDraw.Draw(sheet)
    title_font = _load_font(20)
    sub_font = _load_font(13)
    badge_font = _load_font(12)

    draw.text((pad, 14), (title or "关键帧联系表")[:60], fill="#1F1F1F", font=title_font)
    draw.text(
        (pad, 42),
        subtitle or f"共 {len(stamps)} 帧（展示 {count} 帧） · 蓝色为前 3 秒 0.5s 黄金钩子加密帧",
        fill="#6B6258",
        font=sub_font,
    )
    draw.line([(pad, header_h - 4), (canvas_w - pad, header_h - 4)], fill="#E5DDD2", width=1)

    for n, idx in enumerate(indices):
        col = n % cols
        row = n // cols
        x = pad + col * (tile_w + gap)
        y = header_h + pad // 2 + row * (tile_h + gap)
        draw.rounded_rectangle(
            [x, y, x + tile_w, y + tile_h],
            radius=10,
            fill="#FFFFFF",
            outline="#E5DDD2",
            width=1,
        )
        with Image.open(directory / ("%06d.jpg" % idx)) as tile:
            tile.thumbnail((tile_w - 16, tile_h - 38))
            tx = x + (tile_w - tile.width) // 2
            ty = y + 8 + ((tile_h - 38) - tile.height) // 2
            sheet.paste(tile, (tx, ty))
        t_val = stamps[idx]
        is_hook = t_val < 3.0 and len(stamps) > 1
        pill_bg = "#2563EB" if is_hook else "#1F1F1F"
        label = f"HOOK {t_val:.1f}s" if is_hook else f"{t_val:.1f}s"
        draw.rounded_rectangle([x + 8, y + tile_h - 26, x + 98, y + tile_h - 6], radius=6, fill=pill_bg)
        draw.text((x + 15, y + tile_h - 24), label, fill="#FFFFFF", font=badge_font)
        draw.text((x + tile_w - 58, y + tile_h - 24), f"#{idx:03d}", fill="#7A7065", font=badge_font)

    sheet.save(target)


def _derive_slug_and_title(
    *,
    slug: Optional[str],
    file: Optional[Path],
    platform: str,
    info_meta: Dict[str, Any],
) -> Tuple[str, str]:
    clean_slug = slug.strip() if isinstance(slug, str) else ""
    if clean_slug:
        return clean_slug, clean_slug
    if file is not None:
        stem = file.stem.strip() or "local-reference"
        return stem, stem
    title = re.sub(r"\s+", " ", str(info_meta.get("title") or "")).strip()
    vid_id = str(info_meta.get("id") or "").strip()
    display = title or (f"{PLATFORM_LABELS.get(platform, platform)}-{vid_id}" if vid_id else platform)
    raw_slug = f"{platform}-{title[:32]}-{vid_id[:12]}" if title else (f"{platform}-{vid_id}" if vid_id else platform)
    safe_slug = re.sub(r"[^\w-]+", "-", raw_slug).strip("-")[:64] or platform
    return safe_slug, display


def ingest(
    *,
    root: Path = ROOT,
    url: Optional[str] = None,
    file: Optional[Path] = None,
    slug: Optional[str] = None,
    note: str = "",
    progress: Callable[[str], None] = lambda s: None,
) -> Dict[str, Any]:
    from PIL import Image, ImageOps

    if (file is None) == (url is None):
        raise Problem("请选择链接或本地文件其中一种")
    if not isinstance(note, str) or len(note) > 16000:
        raise Problem("备注最长 16000 字")
    if slug is not None:
        if not isinstance(slug, str):
            raise Problem("归档名格式无效")
        slug = slug.strip() or None
        if slug is not None and not re.fullmatch(r"[\w-]{1,80}", slug):
            raise Problem("归档名仅支持 1 至 80 个汉字、字母、数字、横线或下划线")

    progress("解析")
    catalog = Catalog(root)
    refs = catalog.lib / "references"
    if refs.is_symlink():
        raise Problem("参考目录位置无效")
    refs.mkdir(exist_ok=True)

    with tempfile.TemporaryDirectory(prefix=".import-", dir=refs) as tmp:
        scratch = Path(tmp)
        destination = scratch / "ready"
        frames = destination / "frames"
        frames.mkdir(parents=True)

        info_meta: Dict[str, Any] = {}
        original, platform = (None, "local") if file is not None else parse_share(url)
        progress("下载")
        if file is not None:
            src = Path(file)
        else:
            src, info_meta = download(root, original or "", platform, scratch)

        ext = src.suffix.lower()
        if ext not in EXTENSIONS or not src.is_file() or not 0 < src.stat().st_size <= MAX_BYTES:
            raise Problem(FORMAT_ERROR)

        is_video = ext not in IMAGES
        filename = "reference.mp4" if is_video else "reference" + ext
        original_file = destination / filename
        preview_created = False
        codec_name = IMAGES.get(ext, "")

        progress("抽帧")
        if is_video:
            stream, duration, fps, audio = video_info(src)
            width, height = int(stream["width"]), int(stream["height"])
            codec_name = str(stream.get("codec_name") or "")
            if ext == ".mov":
                try:
                    ffmpeg(
                        "-protocol_whitelist",
                        "file,pipe",
                        "-f",
                        "mov",
                        "-i",
                        src,
                        "-map",
                        "0:v:0",
                        "-map",
                        "0:a:0?",
                        "-c",
                        "copy",
                        "-movflags",
                        "+faststart",
                        original_file,
                    )
                except Problem:
                    browser_preview(src, original_file)
            else:
                shutil.copyfile(src, original_file)

            needs_preview = (
                ext == ".mov"
                or stream["codec_name"] != "h264"
                or stream.get("pix_fmt") != "yuv420p"
                or any(a != "aac" for a in audio)
            )
            if needs_preview:
                browser_preview(src, destination / "reference_preview.mp4")
                preview_created = True
            stamps = extract_frames(original_file, frames, duration)
        else:
            try:
                with Image.open(src) as im:
                    if im.format != IMAGES[ext]:
                        raise ValueError
                    im.verify()
                with Image.open(src) as im:
                    thumb = ImageOps.exif_transpose(im).convert("RGB")
                    width, height = thumb.size
                    thumb.thumbnail((480, 480))
                    thumb.save(frames / "000000.jpg")
            except (OSError, ValueError, SyntaxError, Image.DecompressionBombError):
                raise Problem(FORMAT_ERROR, "INVALID_MEDIA")
            shutil.copyfile(src, original_file)
            duration, fps, stamps = 0.0, 0.0, [0.0]

        slug_part, display_title = _derive_slug_and_title(
            slug=slug,
            file=Path(file) if file is not None else None,
            platform=platform,
            info_meta=info_meta,
        )
        schedule_desc = "0-3s@2fps (0.5s) + >3s@1fps (1.0s)" if is_video else "静态设计图（1 帧）"
        sheet_subtitle = (
            f"{PLATFORM_LABELS.get(platform, platform)} · {width}×{height} · {duration:.2f}s · "
            f"{fps:.1f}fps · 共 {len(stamps)} 帧（蓝色为前 3s 加密帧）"
            if is_video
            else f"本地静态设计图 · {width}×{height} · 1 帧"
        )
        contact_sheet(
            frames,
            stamps,
            destination / "contact_sheet.png",
            title=display_title,
            subtitle=sheet_subtitle,
        )

        progress("建档")
        now = dt.datetime.now().astimezone()
        base = now.strftime("%Y%m%d-") + (re.sub(r"[^\w-]+", "-", slug_part).strip("-")[:70] or "reference")
        download_route = "local" if file is not None else str(info_meta.get("download_route") or "yt_dlp")
        clean_source_url = (
            None
            if file is not None
            else _safe_canonical_url(info_meta.get("canonical_url"), original)
        )
        meta: Dict[str, Any] = {
            "name": display_title,
            "title": display_title,
            "slug": slug_part,
            "platform": platform,
            "source_type": "local" if file is not None else "url",
            "source_url": clean_source_url,
            "download_route": download_route,
            "created_at": now.isoformat(),
            "filename": filename,
            "preview_file": "reference_preview.mp4" if preview_created else None,
            "media_type": "video" if is_video else "image",
            "codec": codec_name,
            "width": width,
            "height": height,
            "fps": round(fps, 3),
            "duration_sec": round(duration, 3),
            "frames_count": len(stamps),
            "frame_schedule": schedule_desc,
            "frame_times_sec": stamps,
            "copyright_notice": NOTICE,
            "status": "ingested",
            "workflow": "ingested",
            "catalog_status": "unrated",
            "rating": None,
            "notes": note,
            "reproduction_component_id": None,
        }

        with catalog.locked():
            key = base
            suffix = 2
            while (refs / key).exists():
                key = f"{base}-{suffix}"
                suffix += 1
            meta["id"] = key
            atomic_json(destination / "meta.json", meta)

            hook_rows = "\n".join(
                f"| `frames/{i:06d}.jpg` | `{t:.1f}s` | {'前 3 秒黄金钩子（0.5s 加密）' if t < 3.0 and is_video else '主体节奏帧'} |"
                for i, t in enumerate(stamps[:12])
            )
            brief = (
                f"# {display_title} · Remotion 动效复刻任务书\n\n"
                f"> **⚠️ 强制版权红线声明：{NOTICE}。**\n\n"
                f"## 1. 参考资产与技术规格\n"
                f"- **归档编号**：`{key}`\n"
                f"- **来源平台**：`{platform}`{f'（{clean_source_url}）' if clean_source_url else '（本地文件导入）'}\n"
                f"- **下载通道**：`{download_route}`\n"
                f"- **原始素材**：`library/references/{key}/{filename}`"
                + (f"\n- **网页预览转码**：`library/references/{key}/reference_preview.mp4`" if preview_created else "")
                + f"\n- **关键帧联系表**：`library/references/{key}/contact_sheet.png`\n"
                f"- **抽帧规格**：`{schedule_desc}`（共 `{len(stamps)}` 帧，保存在 `library/references/{key}/frames/`）\n"
                f"- **媒体参数**：`{width} × {height}`，时长 `{duration:.2f}s`，帧率 `{fps:.2f}fps`，编码 `{codec_name or 'unknown'}`\n"
                f"- **主人导入备注**：{note or '（无）'}\n\n"
                f"## 2. 黄金开头与关键帧索引（前 12 帧）\n"
                f"| 帧文件 | 时间戳 | 阶段 |\n"
                f"| :--- | :--- | :--- |\n"
                f"{hook_rows}\n\n"
                f"## 3. 四大视觉库选型与暖白改写要求\n"
                f"- 先查阅 `library/index.json` 与 `.agents/skills/remotion-best-practices/`。\n"
                f"- 手绘标注/荧光高亮用 `roughjs`（固定 `seed`）+ `@remotion/rough-notation` + `@remotion/paths`；\n"
                f"- 卡片弹性交错与光标交互用 `gsap` + `@remotion/gsap`（`useGsapTimeline()`）；\n"
                f"- 数据原地变形图用 `d3` 数学层 + React SVG；\n"
                f"- 轻 3D 空间层级用 `three` + `@react-three/fiber@9.8.2` + `@remotion/three`（`<ThreeCanvas>` + `useCurrentFrame()`，禁 `useFrame()`）。\n"
                f"- 全面改写为暖白杂志浅色风（`#FAF5EE` / `#FFFFFF` / `#1F1F1F` + 蓝/橙强调色），9:16 避开小红书安全区（顶 175px / 右 148px / 底 420px）。\n"
                f"- 将原创复刻组件写入 `remotion/src/library/reproductions/`，登记进 `registry.ts` 并执行 `npm run sync:library`，在 `http://127.0.0.1:18962` 板块三逐帧对比验收后一键入库。\n"
            )
            (destination / "repro_brief.md").write_text(brief, encoding="utf-8")
            destination.rename(refs / key)
            try:
                atomic_json(catalog.lib / "index.json", catalog.index(catalog.snapshot()))
            except BaseException:
                (refs / key).rename(destination)
                raise

        return {
            "ok": True,
            "id": key,
            "title": display_title,
            "platform": platform,
            "download_route": download_route,
            "path": f"library/references/{key}",
            "frame_count": len(stamps),
            "preview_transcoded": preview_created,
        }


def main() -> int:
    parser = argparse.ArgumentParser(description="外部动效参考下载、本地兜底与抽帧归档引擎")
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--url", help="分享链接或整段分享文案")
    source.add_argument("--file", type=Path, help="本地 MP4/MOV/PNG/JPG/WebP 文件路径")
    parser.add_argument("--slug", help="可选自定义归档短名")
    parser.add_argument("--note", default="", help="可选观察备注")
    parser.add_argument("--json", action="store_true", help="输出结构化 JSON")
    args = parser.parse_args()
    try:
        result = ingest(file=args.file, url=args.url, slug=args.slug, note=args.note)
    except (Problem, OSError) as exc:
        error = exc if isinstance(exc, Problem) else Problem("无法读取或写入本地资料", "IO_ERROR", 500)
        print(json.dumps(error.payload(), ensure_ascii=False) if args.json else str(error))
        return 2 if error.code == "PLATFORM_AUTH_REQUIRED" else 1
    print(json.dumps(result, ensure_ascii=False) if args.json else f"已归档 {result['path']}（共 {result['frame_count']} 帧）")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
