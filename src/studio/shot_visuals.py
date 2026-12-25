"""按镜头选择本地画面，并为横竖画幅留出独立的字幕位置。"""

from pathlib import Path
from typing import Optional, Tuple

from studio.models import SceneSpec
from studio.phone_preview import probe_media


ROLE_BY_KIND = {
    "hook_video": "opening",
    "screenshot_demo": "tool",
    "quote_card": "principle",
    "comparison_card": "comparison",
    "takeaway_card": "summary",
}
VIDEO_SUFFIXES = {".mp4", ".mov"}
IMAGE_SUFFIXES = {".png", ".jpg", ".jpeg"}
WARM_PAPER = "#F7F6F2"
FRAME_SIZE = {"xiaohongshu": (1080, 1920), "x": (1920, 1080)}


def shot_role(scene: SceneSpec) -> str:
    return scene.visual_role or ROLE_BY_KIND.get(scene.kind, "principle")


def shot_media(scene: SceneSpec, platform: str) -> Optional[Path]:
    role = shot_role(scene)
    supplied = scene.visual_assets.get(platform)
    if scene.visual_full_frame:
        if not supplied:
            raise ValueError(f"{scene.scene_id} 已启用全画幅，请提供 {platform} 的画面素材。")
        return Path(supplied)
    if role == "summary":
        return None
    if supplied:
        return Path(supplied)
    legacy = scene.screenshot_path if role == "tool" else ""
    if legacy and Path(legacy).is_file():
        return Path(legacy)
    return None


def validate_full_frame(scene_id: str, source: Path, platform: str) -> None:
    """校验成品画幅，避免将已排版的画面拉伸或留边。"""
    info = probe_media(source)
    picture = next((stream for stream in info["streams"] if stream["codec_type"] == "video"), {})
    width, height = (9, 16) if platform == "xiaohongshu" else (16, 9)
    rotation = next(
        (entry["rotation"] for entry in picture.get("side_data_list", []) if "rotation" in entry),
        picture.get("tags", {}).get("rotate", 0),
    )
    if (
        not picture.get("width")
        or not picture.get("height")
        or picture["width"] * height != picture["height"] * width
        or picture.get("sample_aspect_ratio") not in (None, "N/A", "0:1", "1:1")
        or float(rotation) % 360
    ):
        raise ValueError(f"{scene_id} 的全画幅素材需以 {width}:{height} 正向、方形像素导出。检查 {source}")


def portrait_safe_zone(cfg: dict) -> dict:
    configured = cfg.get("platforms", {}).get("xiaohongshu", {}).get("safe_zone", {})
    minimums = {"top": 175, "bottom": 420, "left": 64, "right": 148}
    return {side: max(minimum, int(configured.get(f"{side}_px", minimum))) for side, minimum in minimums.items()}


def shot_box(width: int, height: int, cfg: dict) -> Tuple[int, int, int, int]:
    if height > width:
        zone = portrait_safe_zone(cfg)
        left, top = zone["left"], zone["top"]
        right, bottom = zone["right"], zone["bottom"] + 180
    else:
        left, top, right, bottom = 88, 48, 88, 188
    media_w, media_h = width - left - right, height - top - bottom
    if min(media_w, media_h) <= 0:
        raise ValueError("安全区设置过大，画面没有可用空间。")
    return left, top, media_w, media_h
