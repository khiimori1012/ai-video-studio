"""MiniMax TokenPlanMax 每日白送视频专用通道（严格只调视频生成与只读余量接口）。"""

from __future__ import annotations

import base64
import datetime as dt
import hashlib
import io
import json
import shutil
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any, Dict, Optional, Tuple, Union

from PIL import Image, UnidentifiedImageError

from studio.config import REPO_ROOT, get_minimax_api_key

BJ_TZ = dt.timezone(dt.timedelta(hours=8))
MAX_FIRST_FRAME_BYTES = 20 * 1024 * 1024
MIN_FIRST_FRAME_SHORT_SIDE = 300
MIN_FIRST_FRAME_ASPECT = 0.4
MAX_FIRST_FRAME_ASPECT = 2.5
ALLOWED_FIRST_FRAME_SUFFIXES = {".jpg", ".jpeg", ".png", ".webp"}
FIRST_FRAME_FORMAT_TO_MIME = {
    "JPEG": "image/jpeg",
    "PNG": "image/png",
    "WEBP": "image/webp",
}


def _today_bj() -> str:
    return dt.datetime.now(BJ_TZ).strftime("%Y-%m-%d")


def _ms_to_bj_iso(ms_value: Any) -> Optional[str]:
    if ms_value is None or ms_value == "":
        return None
    try:
        ms_num = float(ms_value)
    except (TypeError, ValueError):
        return None
    if ms_num <= 0:
        return None
    return dt.datetime.fromtimestamp(ms_num / 1000.0, tz=BJ_TZ).isoformat(timespec="seconds")


def _quota_ledger_path(cfg: Dict[str, Any]) -> Path:
    mm_cfg = cfg.get("minimax_video", {})
    rel = mm_cfg.get("quota_ledger", "assets/ultra_cache/minimax_video_daily_quota.json")
    p = Path(rel)
    return p if p.is_absolute() else (REPO_ROOT / p)


def _video_cache_dir(cfg: Dict[str, Any]) -> Path:
    mm_cfg = cfg.get("minimax_video", {})
    rel = mm_cfg.get("cache_dir", "assets/ultra_cache/minimax_videos")
    p = Path(rel)
    return p if p.is_absolute() else (REPO_ROOT / p)


def _sanitize_secret(text: str, secret: Optional[str]) -> str:
    out = str(text)
    if secret:
        raw_secret = str(secret)
        cleaned = raw_secret.strip()
        if cleaned:
            out = out.replace(cleaned, "***REDACTED***")
        if raw_secret != cleaned:
            out = out.replace(raw_secret, "***REDACTED***")
    return out


def _prepare_first_frame_image(first_frame_image: Union[str, Path]) -> Tuple[str, str]:
    """校验首帧图并转换为 MiniMax I2V 可接收的公网 URL 或 Data URL，同时返回缓存指纹。"""
    if isinstance(first_frame_image, str):
        raw_str = first_frame_image.strip()
        if not raw_str:
            raise ValueError("首帧图路径或链接不能为空")
        parsed = urllib.parse.urlparse(raw_str)
        scheme = (parsed.scheme or "").lower()
        if scheme in {"http", "https"}:
            if not parsed.netloc:
                raise ValueError(f"首帧图链接缺少有效域名: {raw_str}")
            return raw_str, f"url:{raw_str}"
        if scheme and (
            "://" in raw_str
            or scheme in {"data", "file", "ftp", "ftps", "javascript", "blob", "mailto"}
        ):
            raise ValueError(f"首帧图不支持该协议 ({scheme})，仅支持本地图片文件或 http(s):// 公网链接")
        path = Path(raw_str).expanduser()
    elif isinstance(first_frame_image, Path):
        path = first_frame_image.expanduser()
    else:
        raise ValueError("首帧图参数必须为本地文件路径或 http(s):// 链接")

    if not path.exists() or not path.is_file():
        raise FileNotFoundError(f"找不到首帧图文件或目标不是常规文件: {path}")

    if path.suffix.lower() not in ALLOWED_FIRST_FRAME_SUFFIXES:
        raise ValueError(f"首帧图仅支持 JPG/JPEG/PNG/WEBP 格式，当前后缀不支持: {path.suffix or '(无后缀)'}")

    file_size = path.stat().st_size
    if file_size <= 0:
        raise ValueError(f"首帧图文件为空: {path}")
    if file_size > MAX_FIRST_FRAME_BYTES:
        raise ValueError(
            f"首帧图体积超过 20MB 上限 ({file_size} bytes > {MAX_FIRST_FRAME_BYTES} bytes): {path}"
        )

    raw_bytes = path.read_bytes()
    if len(raw_bytes) <= 0 or len(raw_bytes) > MAX_FIRST_FRAME_BYTES:
        raise ValueError(f"首帧图体积不合规 ({len(raw_bytes)} bytes，需在 1B~20MB 之间): {path}")

    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            real_format = (img.format or "").upper()
            img.load()
            width, height = img.size
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise ValueError(f"首帧图无法解码或已损坏: {path} ({exc})") from exc

    if real_format not in FIRST_FRAME_FORMAT_TO_MIME:
        raise ValueError(f"首帧图真实图片格式不受支持 ({real_format or 'UNKNOWN'})，仅支持 JPEG/PNG/WEBP")

    if width <= 0 or height <= 0:
        raise ValueError(f"首帧图尺寸无效: {width}x{height}")

    if min(width, height) <= MIN_FIRST_FRAME_SHORT_SIDE:
        raise ValueError(
            f"首帧图短边必须大于 {MIN_FIRST_FRAME_SHORT_SIDE}px，当前尺寸为 {width}x{height}"
        )

    aspect = width / float(height)
    if aspect < MIN_FIRST_FRAME_ASPECT or aspect > MAX_FIRST_FRAME_ASPECT:
        raise ValueError(
            f"首帧图宽高比需在 {MIN_FIRST_FRAME_ASPECT}~{MAX_FIRST_FRAME_ASPECT} 之间，当前为 {aspect:.3f} ({width}x{height})"
        )

    mime = FIRST_FRAME_FORMAT_TO_MIME[real_format]
    b64 = base64.b64encode(raw_bytes).decode("ascii")
    sha256_hex = hashlib.sha256(raw_bytes).hexdigest()
    return f"data:{mime};base64,{b64}", f"file_sha256:{sha256_hex}"


def _load_daily_ledger(ledger_path: Path) -> Dict[str, Any]:
    if not ledger_path.exists():
        return {"days": {}}
    try:
        data = json.loads(ledger_path.read_text(encoding="utf-8"))
        if isinstance(data, dict) and isinstance(data.get("days"), dict):
            return data
    except Exception:
        pass
    return {"days": {}}


def _save_daily_ledger(ledger_path: Path, data: Dict[str, Any]) -> None:
    ledger_path.parent.mkdir(parents=True, exist_ok=True)
    ledger_path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def _http_json(url: str, api_key: str, payload: Optional[Dict[str, Any]] = None, timeout: int = 60) -> Dict[str, Any]:
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(url, data=data, headers=headers, method="POST" if data is not None else "GET")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        err_txt = _sanitize_secret(exc.read().decode("utf-8", errors="ignore")[:300], api_key)
        raise RuntimeError(f"MiniMax 视频接口请求失败 ({exc.code}): {err_txt}") from exc
    except urllib.error.URLError as exc:
        reason = _sanitize_secret(str(exc.reason or exc), api_key)
        raise RuntimeError(f"MiniMax 视频接口网络异常: {reason}") from exc


def fetch_minimax_remote_video_remains(
    cfg: Dict[str, Any],
    api_key: str,
    timeout: Optional[int] = None,
) -> Dict[str, Any]:
    """只读查询 MiniMax TokenPlan 服务端 video 池实时日/周余量（0 消耗额度）。"""
    mm_cfg = cfg.get("minimax_video", {})
    base_url = str(mm_cfg.get("base_url", "https://api.minimax.cn")).rstrip("/")
    timeout_sec = max(1, int(timeout if timeout is not None else mm_cfg.get("remains_timeout_sec", 8)))
    url = f"{base_url}/v1/token_plan/remains"
    data = _http_json(url, api_key, payload=None, timeout=timeout_sec)
    if not isinstance(data, dict):
        raise RuntimeError("MiniMax 实时余量响应格式异常")

    base_resp = data.get("base_resp") or {}
    if int(base_resp.get("status_code", 0)) != 0:
        msg = _sanitize_secret(str(base_resp.get("status_msg") or data), api_key)
        raise RuntimeError(f"MiniMax 实时余量接口返回错误: {msg}")

    model_remains = data.get("model_remains")
    if not isinstance(model_remains, list):
        raise RuntimeError("MiniMax 实时余量响应缺少 model_remains 列表")

    video_entry: Optional[Dict[str, Any]] = None
    for item in model_remains:
        if isinstance(item, dict) and str(item.get("model_name") or "").strip().lower() == "video":
            video_entry = item
            break
    if video_entry is None:
        raise RuntimeError("MiniMax 实时余量响应中未找到 video 池信息")

    for required_field in (
        "current_interval_total_count",
        "current_interval_usage_count",
        "current_weekly_total_count",
        "current_weekly_usage_count",
    ):
        if video_entry.get(required_field) is None:
            raise RuntimeError(f"MiniMax 实时余量响应缺少字段: {required_field}")

    daily_limit = int(video_entry["current_interval_total_count"])
    used_today = int(video_entry["current_interval_usage_count"])
    remaining_today = max(0, daily_limit - used_today)

    weekly_limit = int(video_entry["current_weekly_total_count"])
    weekly_used = int(video_entry["current_weekly_usage_count"])
    weekly_remaining = max(0, weekly_limit - weekly_used)

    return {
        "remote_used_today": used_today,
        "remote_daily_limit": daily_limit,
        "remote_remaining_today": remaining_today,
        "remote_weekly_used": weekly_used,
        "remote_weekly_limit": weekly_limit,
        "remote_weekly_remaining": weekly_remaining,
        "remote_daily_reset_at_bj": _ms_to_bj_iso(video_entry.get("end_time")),
        "remote_weekly_reset_at_bj": _ms_to_bj_iso(video_entry.get("weekly_end_time")),
    }


def get_minimax_daily_video_status(
    cfg: Dict[str, Any],
    check_remote: bool = False,
) -> Dict[str, Any]:
    """查看今日（北京时间）MiniMax 免费赠送视频额度状态（默认纯本地只读，可选联网核对服务端余量）。"""
    mm_cfg = cfg.get("minimax_video", {})
    enabled = bool(mm_cfg.get("enabled", True))
    daily_limit = int(mm_cfg.get("daily_free_limit", 3))
    require_sub_key = bool(mm_cfg.get("require_subscription_key", True))
    key = get_minimax_api_key()
    key_configured = bool(key)
    key_is_subscription = key.startswith("sk-cp-") if key else False
    key_allowed = key_configured and (key_is_subscription or not require_sub_key)

    today = _today_bj()
    ledger = _load_daily_ledger(_quota_ledger_path(cfg))
    today_items = ledger.get("days", {}).get(today, [])
    used_today = len(today_items) if isinstance(today_items, list) else 0
    local_remaining = max(0, daily_limit - used_today)
    remaining = local_remaining

    result: Dict[str, Any] = {
        "enabled": enabled,
        "date_bj": today,
        "key_configured": key_configured,
        "key_is_subscription": key_is_subscription,
        "require_subscription_key": require_sub_key,
        "daily_free_limit": daily_limit,
        "used_today": used_today,
        "local_remaining_today": local_remaining,
        "remaining_today": remaining,
        "can_generate_now": bool(enabled and key_allowed and remaining > 0),
        "remote_checked": False,
        "model": mm_cfg.get("model", "MiniMax-Hailuo-2.3"),
        "resolution": mm_cfg.get("resolution", "1080P"),
        "duration_sec": int(mm_cfg.get("duration_sec", 6)),
    }

    if not check_remote:
        return result

    if not enabled:
        result["remote_warning"] = "MiniMax 赠送视频通道未启用，已跳过服务端余量核对"
        return result
    if not key_configured:
        result["remote_warning"] = "未配置 MINIMAX_API_KEY，已跳过服务端余量核对"
        return result
    if require_sub_key and not key_is_subscription:
        result["remote_warning"] = "当前密钥非 sk-cp- 订阅 Key，已按安全红线拦截并跳过服务端余量核对"
        return result

    try:
        remote_info = fetch_minimax_remote_video_remains(cfg, key)
    except Exception as exc:
        result["remote_checked"] = False
        result["remote_warning"] = _sanitize_secret(
            f"服务端余量核对失败，已安全降级为本地账本判断: {exc}",
            key,
        )
        return result

    effective_remaining = min(
        local_remaining,
        int(remote_info["remote_remaining_today"]),
        int(remote_info["remote_weekly_remaining"]),
    )
    result["remote_checked"] = True
    result.update(remote_info)
    result["remaining_today"] = effective_remaining
    result["can_generate_now"] = bool(enabled and key_allowed and effective_remaining > 0)
    return result


def generate_minimax_bonus_video(
    prompt: str,
    cfg: Dict[str, Any],
    copy_to_flow_inbox_name: Optional[str] = None,
    first_frame_image: Optional[Union[str, Path]] = None,
    output_path: Optional[Path] = None,
    prompt_optimizer: bool = True,
) -> Optional[Path]:
    """
    仅使用 TokenPlanMax 每日免费赠送的视频额度（MiniMax-Hailuo-2.3，1080P 6秒无水印，支持文生视频与首帧图生视频）。
    硬红线：
      1. 严格只调视频生成与只读余量接口；
      2. 默认只允许 sk-cp- 订阅 Key，防止误扣账户按量余额；
      3. 严格按本地账本与服务端日/周余量取最小保守拦截，超额直接返回 None。
    """
    first_frame_payload: Optional[str] = None
    frame_fingerprint = "none"
    is_i2v = False
    if first_frame_image is not None and (isinstance(first_frame_image, Path) or first_frame_image != ""):
        first_frame_payload, frame_fingerprint = _prepare_first_frame_image(first_frame_image)
        is_i2v = True

    status = get_minimax_daily_video_status(cfg, check_remote=False)
    if not status["enabled"] or not status["key_configured"]:
        return None
    if status["require_subscription_key"] and not status["key_is_subscription"]:
        return None

    mm_cfg = cfg.get("minimax_video", {})
    model = str(mm_cfg.get("model", "MiniMax-Hailuo-2.3"))
    resolution = str(mm_cfg.get("resolution", "1080P"))
    duration = int(mm_cfg.get("duration_sec", 6))
    base_url = str(mm_cfg.get("base_url", "https://api.minimax.cn")).rstrip("/")
    poll_interval = max(3, int(mm_cfg.get("poll_interval_sec", 8)))
    max_polls = max(5, int(mm_cfg.get("max_polls", 45)))
    opt_flag = bool(prompt_optimizer)

    base_prompt = prompt.strip()
    if is_i2v:
        lower_prompt = base_prompt.lower()
        if "no watermark" not in lower_prompt and "no text" not in lower_prompt:
            clean_prompt = f"{base_prompt} Strictly NO text, NO watermark.".strip()
        else:
            clean_prompt = base_prompt
        clean_prompt = clean_prompt[:1900]
    else:
        clean_prompt = f"{base_prompt}. Cinematic motion, crisp studio lighting, strictly NO text, NO watermark."

    cache_dir = _video_cache_dir(cfg)
    cache_key = f"{model}|{resolution}|{duration}|opt={int(opt_flag)}|frame={frame_fingerprint}|{clean_prompt}"
    h = hashlib.sha256(cache_key.encode("utf-8")).hexdigest()[:12]
    dst = cache_dir / f"mm-{h}.mp4"
    if dst.exists() and dst.stat().st_size > 50_000:
        if output_path is not None:
            _copy_to_output(dst, output_path)
        if copy_to_flow_inbox_name:
            _copy_to_inbox(dst, cfg, copy_to_flow_inbox_name)
        return dst

    # 命中缓存不扣每日次数；只有真正要发网络请求前才做本地 + 远端保守双闸拦截
    if status["remaining_today"] <= 0:
        return None

    live_status = get_minimax_daily_video_status(cfg, check_remote=True)
    if live_status["remote_checked"] and (
        int(live_status.get("remote_remaining_today", 0)) <= 0
        or int(live_status.get("remote_weekly_remaining", 0)) <= 0
        or int(live_status.get("remaining_today", 0)) <= 0
    ):
        return None

    api_key = get_minimax_api_key()
    create_payload: Dict[str, Any] = {
        "model": model,
        "prompt": clean_prompt[:1900],
        "duration": duration,
        "resolution": resolution,
        "prompt_optimizer": opt_flag,
        "aigc_watermark": False,
    }
    if is_i2v and first_frame_payload is not None:
        create_payload["first_frame_image"] = first_frame_payload

    created = _http_json(f"{base_url}/v1/video_generation", api_key, payload=create_payload, timeout=60)
    base_resp = created.get("base_resp") or {}
    if int(base_resp.get("status_code", 0)) != 0:
        err_detail = _sanitize_secret(str(base_resp.get("status_msg") or created), api_key)
        raise RuntimeError(f"MiniMax 创建视频任务失败: {err_detail}")

    task_id = str(created.get("task_id") or "").strip()
    if not task_id:
        raise RuntimeError(f"MiniMax 未返回 task_id: {_sanitize_secret(str(created), api_key)}")

    # 只要任务已成功提交即刻记入当日免费账本（宁可保守记账，绝不超刷，且绝不写入 base64 或密钥）
    ledger_path = _quota_ledger_path(cfg)
    ledger = _load_daily_ledger(ledger_path)
    today = _today_bj()
    ledger.setdefault("days", {}).setdefault(today, []).append(
        {
            "task_id": task_id,
            "model": model,
            "mode": "i2v" if is_i2v else "t2v",
            "resolution": resolution,
            "duration_sec": duration,
            "prompt_optimizer": opt_flag,
            "at": dt.datetime.now(BJ_TZ).isoformat(timespec="seconds"),
            "prompt_hash": h,
        }
    )
    _save_daily_ledger(ledger_path, ledger)

    # 异步轮询直至拿到 file_id
    file_id = ""
    query_url = f"{base_url}/v1/query/video_generation?{urllib.parse.urlencode({'task_id': task_id})}"
    for _ in range(max_polls):
        time.sleep(poll_interval)
        polled = _http_json(query_url, api_key, payload=None, timeout=60)
        st = str(polled.get("status") or "").strip()
        if st.lower() == "success":
            file_id = str(polled.get("file_id") or "").strip()
            break
        if st.lower() in {"fail", "failed", "cancelled"}:
            raise RuntimeError(
                f"MiniMax 视频生成失败 (task_id={task_id}): {_sanitize_secret(str(polled), api_key)}"
            )

    if not file_id:
        raise RuntimeError(f"MiniMax 视频生成超时或未返回 file_id (task_id={task_id})")

    # 获取下载地址并落盘 MP4
    retrieve_url = f"{base_url}/v1/files/retrieve?{urllib.parse.urlencode({'file_id': file_id})}"
    retrieved = _http_json(retrieve_url, api_key, payload=None, timeout=60)
    download_url = str(((retrieved.get("file") or {}).get("download_url")) or "").strip()
    if not download_url:
        raise RuntimeError(
            f"MiniMax 未返回成片下载链接 (file_id={file_id}): {_sanitize_secret(str(retrieved), api_key)}"
        )

    req = urllib.request.Request(download_url, method="GET")
    with urllib.request.urlopen(req, timeout=180) as resp:
        raw_bytes = resp.read()
    if len(raw_bytes) < 50_000:
        raise RuntimeError(f"MiniMax 下载的视频体积异常偏小 ({len(raw_bytes)} bytes)")
    cache_dir.mkdir(parents=True, exist_ok=True)
    dst.write_bytes(raw_bytes)

    if output_path is not None:
        _copy_to_output(dst, output_path)
    if copy_to_flow_inbox_name:
        _copy_to_inbox(dst, cfg, copy_to_flow_inbox_name)
    return dst


def _copy_to_output(src_mp4: Path, output_path: Path) -> Path:
    target = Path(output_path)
    target.parent.mkdir(parents=True, exist_ok=True)
    if src_mp4.resolve() != target.resolve():
        shutil.copy2(src_mp4, target)
    return target


def _copy_to_inbox(src_mp4: Path, cfg: Dict[str, Any], stem_name: str) -> Path:
    inbox_rel = cfg.get("flow_vault", {}).get("inbox_dir", "assets/flow_inbox")
    inbox_dir = REPO_ROOT / inbox_rel
    inbox_dir.mkdir(parents=True, exist_ok=True)
    safe_stem = "".join(ch if (ch.isalnum() or ch in ("_", "-")) else "_" for ch in stem_name).strip("_") or "minimax_video"
    target = inbox_dir / f"{safe_stem}.mp4"
    shutil.copy2(src_mp4, target)
    return target
