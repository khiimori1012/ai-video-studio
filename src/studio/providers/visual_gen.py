"""暖白杂志画面、通用字幕层和小红书封面。"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

from studio.config import resolve_font_path
from studio.models import SceneSpec, Storyboard, SubtitleCue
from studio.shot_visuals import IMAGE_SUFFIXES, WARM_PAPER, portrait_safe_zone, shot_box, shot_media, shot_role


MAGAZINE_INK = (29, 29, 31)
MAGAZINE_MUTED = (110, 110, 115)
MAGAZINE_BLUE = (0, 113, 227)
MAGAZINE_ORANGE = (232, 111, 44)
MAGAZINE_BORDER = (232, 227, 219)
MAGAZINE_WHITE = (255, 255, 255)
MAGAZINE_TINT = (234, 243, 253)
Box = Tuple[int, int, int, int]


def _font(font_path: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(font_path, size=size)


def _wrap_text(draw: ImageDraw.ImageDraw, text: str, font: ImageFont.FreeTypeFont, max_width: int) -> List[str]:
    """按像素宽度精准自动换行：中文逐字折行、英文/数字单词保持完整不被劈开。"""
    lines: List[str] = []
    for paragraph in text.split("\n"):
        if not paragraph:
            lines.append("")
            continue
        tokens = re.findall(r"[A-Za-z0-9_./:%+-]+|\s+|.", paragraph)
        current = ""
        for tok in tokens:
            if not current and tok.isspace():
                continue
            test = current + tok
            bbox = draw.textbbox((0, 0), test, font=font)
            if (bbox[2] - bbox[0]) <= max_width or not current:
                current = test
            else:
                lines.append(current.rstrip())
                current = tok.lstrip() if not tok.isspace() else ""
        if current.strip():
            lines.append(current.rstrip())
    return lines


def _paint_text(
    draw: ImageDraw.ImageDraw,
    text: str,
    font_path: str,
    box: Box,
    size: int,
    color: tuple = MAGAZINE_INK,
    center_y: bool = False,
) -> None:
    if not text.strip():
        return
    left, top, right, bottom = box
    for scale in range(size, 17, -2):
        font = _font(font_path, scale)
        lines = _wrap_text(draw, text, font, right - left)
        advance = round(scale * 1.22)
        used = len(lines) * advance
        if used <= bottom - top and all(draw.textlength(line, font=font) <= right - left for line in lines):
            y = top + ((bottom - top - used) // 2 if center_y else 0)
            for line in lines:
                draw.text((left, y), line, font=font, fill=color, anchor="lt")
                y += advance
            return
    raise ValueError(f"画面文字放不进安全区，请缩短：{text[:32]}")


def _white_cards(img: Image.Image, boxes: List[Box], radius: int = 32) -> ImageDraw.ImageDraw:
    """一次绘制同组卡片投影，再加暖灰细边。"""
    shadow = Image.new("RGBA", img.size)
    shadow_draw = ImageDraw.Draw(shadow)
    for left, top, right, bottom in boxes:
        shadow_draw.rounded_rectangle((left, top + 8, right, bottom + 8), radius, fill=(46, 37, 22, 25))
    img.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(13)))
    draw = ImageDraw.Draw(img)
    for box in boxes:
        draw.rounded_rectangle(box, radius, fill=MAGAZINE_WHITE, outline=MAGAZINE_BORDER, width=2)
    return draw


def _contain_image(img: Image.Image, source: Path, box: Box) -> None:
    left, top, right, bottom = box
    with Image.open(source) as image:
        picture = ImageOps.contain(ImageOps.exif_transpose(image).convert("RGBA"), (right - left, bottom - top))
    img.alpha_composite(picture, (left + (right - left - picture.width) // 2, top + (bottom - top - picture.height) // 2))


def _paint_opening(img: Image.Image, scene: SceneSpec, font_path: str, portrait: bool) -> None:
    width, height = img.size
    pad = 36 if portrait else 52
    draw = _white_cards(img, [(pad, pad, width - pad, height - pad)], radius=46)
    x, r = pad + 54, width - pad - 54
    y = pad + 65

    _paint_text(draw, scene.badge, font_path, (x, y, r, y + 52), 34, MAGAZINE_BLUE)
    title_bottom = y + (350 if portrait else 315)
    _paint_text(draw, scene.headline, font_path, (x, y + 105, r, title_bottom), 87 if portrait else 102, center_y=True)

    info_top = title_bottom + (56 if portrait else 32)
    draw.rounded_rectangle((x, info_top, x + 64, info_top + 7), radius=3, fill=MAGAZINE_BLUE)
    text = "\n".join(scene.subpoints)
    info_bottom = height - pad - (145 if scene.metric_highlight else 62)
    _paint_text(draw, text, font_path, (x, info_top + 48, r, info_bottom), 43 if portrait else 46, MAGAZINE_MUTED)

    if scene.metric_highlight:
        foot = height - pad - 110
        _paint_text(draw, scene.metric_highlight, font_path, (x, foot, r, height - pad - 42), 32, MAGAZINE_BLUE)


def render_shot_card(
    scene: SceneSpec,
    out_png: Path,
    width: int,
    height: int,
    portrait: bool,
    cfg: Dict[str, Any],
) -> Path:
    """用分镜已有文字绘制暖白开场、比较、总结和缺素材时的画面。"""
    font_path = resolve_font_path(cfg)
    img = Image.new("RGBA", (width, height), WARM_PAPER)
    role = shot_role(scene)
    if role == "opening":
        _paint_opening(img, scene, font_path, portrait)
    else:
        pad, gap = 36, 22
        heading_h = 172 if portrait else 145
        metric = scene.metric_highlight.strip()
        content_bottom = height - pad - (102 if metric else 0)

        comparison = role == "comparison" and bool(scene.comparison_left_items or scene.comparison_right_items)
        if comparison:
            groups = [
                (scene.comparison_left_title, "\n".join(scene.comparison_left_items)),
                (scene.comparison_right_title, "\n".join(scene.comparison_right_items)),
            ]
        else:
            groups = [("", point) for point in scene.subpoints]
        columns = 2 if not portrait and (comparison or role == "summary" and len(groups) > 1) else 1
        rows = max(1, (len(groups) + columns - 1) // columns)
        card_w = (width - pad * 2 - gap * (columns - 1)) // columns
        card_h = (content_bottom - heading_h - gap * (rows - 1)) // rows
        boxes: List[Box] = []
        for index in range(len(groups)):
            x = pad + (index % columns) * (card_w + gap)
            y = heading_h + (index // columns) * (card_h + gap)
            boxes.append((x, y, x + card_w, y + card_h))
        if boxes and card_h < 78:
            raise ValueError(f"{scene.scene_id} 的要点太多，单镜安全区放不下。")

        draw = _white_cards(img, boxes)
        _paint_text(draw, scene.headline, font_path, (pad, 31, width - pad, heading_h - 24), 62 if portrait else 68)
        for index, ((title, points), (left, top, right, bottom)) in enumerate(zip(groups, boxes)):
            if comparison:
                accent = MAGAZINE_ORANGE if index == 0 else MAGAZINE_BLUE
                draw.rounded_rectangle((left + 32, top + 35, left + 70, top + 42), radius=3, fill=accent)
                _paint_text(draw, title, font_path, (left + 32, top + 61, right - 32, top + 124), 40)
                _paint_text(draw, points, font_path, (left + 32, top + 139, right - 32, bottom - 26), 37, MAGAZINE_MUTED)
            else:
                _paint_text(
                    draw, points, font_path, (left + 32, top + 18, right - 32, bottom - 18),
                    54 if role == "summary" else 42, center_y=True,
                )
        if metric:
            box = (pad, content_bottom + 20, width - pad, height - pad)
            draw.rounded_rectangle(box, radius=26, fill=MAGAZINE_TINT)
            _paint_text(draw, metric, font_path, (pad + 28, box[1] + 12, box[2] - 28, box[3] - 8), 33, MAGAZINE_BLUE, center_y=True)

    img.convert("RGB").save(out_png, format="PNG")
    return out_png


def render_scene_frame(
    scene: SceneSpec,
    storyboard: Storyboard,
    out_png: Path,
    width: int,
    height: int,
    cfg: Dict[str, Any],
) -> Path:
    """兼容旧的单帧入口，使用当前模板的安全区与浅色背景。"""
    portrait = height > width
    source = shot_media(scene, "xiaohongshu" if portrait else "x")
    left, top, w, h = (0, 0, width, height) if scene.visual_full_frame else shot_box(width, height, cfg)
    img = Image.new("RGBA", (width, height), WARM_PAPER)
    if source and source.suffix.lower() in IMAGE_SUFFIXES:
        _contain_image(img, source, (left, top, left + w, top + h))
    else:
        render_shot_card(scene, out_png, w, h, portrait, cfg)
        with Image.open(out_png) as card:
            img.paste(card, (left, top))
    img.convert("RGB").save(out_png, format="PNG")
    return out_png


def render_subtitle_overlay(
    cue: SubtitleCue,
    out_png: Path,
    width: int,
    height: int,
    cfg: Dict[str, Any],
) -> Path:
    """渲染透明高亮字幕层：小红书竖屏严格落在安全区内（避开底部正文与右侧按钮栏）。"""
    font_path = resolve_font_path(cfg)
    portrait = height > width
    img = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img, "RGBA")

    font_size = 44 if portrait else 42
    f_sub = _font(font_path, font_size)

    if portrait:
        sz = portrait_safe_zone(cfg)
        safe_left = sz["left"]
        safe_right = width - sz["right"]
        safe_w = safe_right - safe_left
        max_text_w = safe_w - 56
    else:
        safe_left = 120
        safe_right = width - 120
        safe_w = safe_right - safe_left
        max_text_w = int(width * 0.76)

    lines = _wrap_text(draw, cue.text, f_sub, max_text_w)
    while font_size > 24 and (len(lines) > 2 or any(draw.textlength(line, font=f_sub) > max_text_w for line in lines)):
        font_size -= 2
        f_sub = _font(font_path, font_size)
        lines = _wrap_text(draw, cue.text, f_sub, max_text_w)
    if not lines or len(lines) > 2 or any(draw.textlength(line, font=f_sub) > max_text_w for line in lines):
        raise ValueError(f"请检查第 {cue.index} 条字幕的文字和长度。")
    line_h = int(font_size * 1.35)
    line_widths = [draw.textbbox((0, 0), ln, font=f_sub)[2] for ln in lines]
    box_w = min(safe_w, max(line_widths) + 56)
    box_h = len(lines) * line_h + 30

    # 在安全区水平居中（小红书竖屏略偏左以完美躲开右侧按钮栏）
    box_x = safe_left + (safe_w - box_w) // 2
    if portrait:
        # 字幕下沿严格停在底部安全线（height - bottom_px）上方 28px 处
        box_y = height - sz["bottom"] - box_h - 28
    else:
        box_y = height - box_h - 56

    draw.rounded_rectangle(
        [(box_x, box_y), (box_x + box_w, box_y + box_h)],
        radius=26,
        fill=MAGAZINE_WHITE + (246,),
        outline=MAGAZINE_BORDER + (255,),
        width=2,
    )

    ty = box_y + 15
    for ln in lines:
        bbox = draw.textbbox((0, 0), ln, font=f_sub)
        lw = bbox[2] - bbox[0]
        tx = box_x + (box_w - lw) // 2
        if cue.highlight_word and cue.highlight_word in ln:
            before, after = ln.split(cue.highlight_word, 1)
            cx = tx
            for part, col in [(before, MAGAZINE_INK), (cue.highlight_word, MAGAZINE_BLUE), (after, MAGAZINE_INK)]:
                if not part:
                    continue
                draw.text((cx, ty), part, font=f_sub, fill=col + (255,), anchor="lt")
                cx += draw.textlength(part, font=f_sub)
        else:
            draw.text((tx, ty), ln, font=f_sub, fill=MAGAZINE_INK + (255,), anchor="lt")
        ty += line_h

    img.save(out_png, format="PNG")
    return out_png


def render_xhs_cover(
    storyboard: Storyboard,
    out_png: Path,
    cfg: Dict[str, Any],
    cover_bg_path: Optional[str] = None,
) -> Path:
    """在 3:4 封面安全区内排出标题、看点与明确指定的插图。"""
    xhs_cfg = cfg.get("platforms", {}).get("xiaohongshu", {})
    w, h = 1080, 1440
    output_size = (int(xhs_cfg.get("cover_width", w)), int(xhs_cfg.get("cover_height", h)))
    font_path = resolve_font_path(cfg)
    img = Image.new("RGBA", (w, h), WARM_PAPER)
    zone = portrait_safe_zone(cfg)
    left, right = zone["left"] + 32, w - zone["right"] - 32
    top, bottom = zone["top"] + 38, h - zone["bottom"] - 32
    card_h = bottom - top
    if min(right - left, card_h) < 180:
        raise ValueError("封面安全区没有足够空间，请检查预留边距。")
    draw = _white_cards(img, [(left, top, right, bottom)], radius=46)

    inset = round((right - left) * 0.061)
    x, r = left + inset, right - inset
    label = storyboard.copy.xhs_cover_badge.strip()
    _paint_text(draw, label, font_path, (x, top + round(card_h * 0.062), r, top + round(card_h * 0.13)), 34, MAGAZINE_BLUE)
    title = storyboard.copy.xhs_cover_title.strip() or storyboard.topic
    title_top = top + round(card_h * (0.159 if label else 0.085))
    title_bottom = top + round(card_h * 0.47)
    _paint_text(draw, title, font_path, (x, title_top, r, title_bottom), 94, center_y=True)

    divider = top + round(card_h * 0.517)
    draw.rounded_rectangle((x, divider, x + 70, divider + 7), radius=4, fill=MAGAZINE_BLUE)
    _paint_text(
        draw, storyboard.copy.xhs_cover_subtitle, font_path,
        (x, top + round(card_h * 0.562), r, top + round(card_h * 0.71)),
        40, MAGAZINE_MUTED,
    )

    feature_top = top + round(card_h * 0.721)
    image_path = cover_bg_path or storyboard.copy.xhs_cover_image_path
    if image_path and Path(image_path).is_file():
        _contain_image(img, Path(image_path), (x, feature_top, r, bottom - round(card_h * 0.048)))
    else:
        highlights: List[str] = []
        for scene in storyboard.scenes[1:]:
            headline = scene.headline.strip()
            if headline and headline not in title and headline not in highlights:
                highlights.append(headline)
            if len(highlights) == 2:
                break
        y = feature_top
        row_h = round(card_h * 0.087)
        for line in highlights:
            draw.rounded_rectangle((x, y, r, y + row_h), radius=18, fill=MAGAZINE_TINT)
            _paint_text(draw, line, font_path, (x + 23, y + 5, r - 23, y + row_h - 4), 29, center_y=True)
            y += row_h + round(card_h * 0.021)

    finished = img.convert("RGB")
    if output_size != (w, h):
        finished = finished.resize(output_size, Image.Resampling.LANCZOS)
    finished.save(out_png, format="PNG")
    return out_png


def render_xhs_safezone_audit(frame_png: Path, out_audit_png: Path, cfg: Dict[str, Any]) -> Path:
    """叠一层半透明红框标出小红书顶部/右侧按钮/底部正文遮挡区，供 V3 审片官一眼确认零遮挡。"""
    font_path = resolve_font_path(cfg)
    sz = portrait_safe_zone(cfg)
    base = Image.open(frame_png).convert("RGBA")
    w, h = base.size
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay, "RGBA")
    f_lbl = _font(font_path, 26)

    red_fill = (235, 64, 64, 92)
    red_line = (255, 92, 92, 230)

    # 顶部状态栏区
    draw.rectangle([(0, 0), (w, sz["top"])], fill=red_fill, outline=red_line, width=3)
    draw.text((32, 68), "▲ 小红书顶部状态栏 / 搜索图标遮挡区", font=f_lbl, fill=(107, 27, 27, 255))

    # 底部昵称/正文/话题区
    draw.rectangle([(0, h - sz["bottom"]), (w, h)], fill=red_fill, outline=red_line, width=3)
    draw.text((32, h - sz["bottom"] + 36), "▼ 小红书底部作者昵称 / 正文 / 话题标签遮挡区", font=f_lbl, fill=(107, 27, 27, 255))

    # 右侧点赞/收藏/评论按钮区
    draw.rectangle([(w - sz["right"], sz["top"]), (w, h - sz["bottom"])], fill=red_fill, outline=red_line, width=3)
    draw.text((w - sz["right"] + 16, h // 2 - 40), "右侧\n互动\n按钮\n遮挡区", font=f_lbl, fill=(107, 27, 27, 255))

    # 绿色虚线框出黄金安全区
    draw.rectangle([(sz["left"], sz["top"]), (w - sz["right"], h - sz["bottom"])], outline=(74, 222, 128, 255), width=4)

    merged = Image.alpha_composite(base, overlay)
    merged.convert("RGB").save(out_audit_png, format="PNG")
    return out_audit_png
