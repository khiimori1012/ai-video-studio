"""将本地画面和字幕素材交给 Remotion 渲染。"""

from __future__ import annotations

import json
import shutil
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import Any, Dict, List, Optional, Tuple

from studio.composer import mux_audio_track
from studio.config import REPO_ROOT
from studio.models import SceneSpec, Storyboard
from studio.phone_preview import probe_media
from studio.providers.visual_gen import render_shot_card, render_subtitle_overlay
from studio.shot_visuals import FRAME_SIZE, VIDEO_SUFFIXES, WARM_PAPER, portrait_safe_zone, shot_box, shot_media


DEFAULT_CHROME_CANDIDATES = [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
]


def is_remotion_available(require_local_browser: bool = False) -> bool:
    remotion_bin = REPO_ROOT / "remotion" / "node_modules" / ".bin" / "remotion"
    return remotion_bin.exists() and (not require_local_browser or _find_chrome_executable() is not None)


def _find_chrome_executable() -> Optional[str]:
    for cand in DEFAULT_CHROME_CANDIDATES:
        if Path(cand).exists():
            return cand
    return shutil.which("google-chrome") or shutil.which("chromium")


def _stage_asset(src_path: Optional[str], alias: str, public_dir: Path) -> str:
    if not src_path or not Path(src_path).is_file():
        return ""
    source = Path(src_path)
    filename = f"{alias}{source.suffix.lower()}"
    shutil.copy2(source, public_dir / filename)
    return filename


def _cinema_props(
    scene: SceneSpec,
    idx: int,
    public_dir: Path,
    platform: str,
    cfg: Dict[str, Any],
    shot_frame: Tuple[int, int, int, int],
) -> dict:
    portrait = platform == "xiaohongshu"
    width, height = FRAME_SIZE[platform]
    fps = int(cfg.get("runtime", {}).get("fps", 30))
    source = shot_media(scene, platform)
    if source:
        media = _stage_asset(str(source), f"scene_{idx:02d}_media", public_dir)
        if not media:
            raise FileNotFoundError(f"{scene.scene_id} 找不到画面素材 {source}")
    else:
        media = f"scene_{idx:02d}_card.png"
        render_shot_card(scene, public_dir / media, shot_frame[2], shot_frame[3], portrait, cfg)

    result: Dict[str, Any] = {"shotMediaUrl": media, "shotFullFrame": scene.visual_full_frame}
    if source and source.suffix.lower() in VIDEO_SUFFIXES:
        info = probe_media(source)
        video = next((s for s in info["streams"] if s["codec_type"] == "video"), None)
        if video is None:
            raise ValueError(f"{scene.scene_id} 素材没有画面 {source}")
        video_sec = float(video.get("duration") or info["format"]["duration"])
        result["shotVideoFrames"] = max(1, int(video_sec * fps + 0.000001))

    subtitles = []
    for cue_idx, cue in enumerate(scene.subtitle_cues):
        filename = f"scene_{idx:02d}_sub_{cue_idx:02d}.png"
        render_subtitle_overlay(cue, public_dir / filename, width, height, cfg)
        subtitles.append({
            "index": cue.index,
            "startSec": cue.start_sec,
            "endSec": cue.end_sec,
            "text": cue.text,
            "highlightWord": cue.highlight_word,
            "imageUrl": filename,
        })
    result["subtitleCues"] = subtitles
    return result


def render_with_remotion(
    storyboard: Storyboard,
    mixed_audio_wav: Path,
    out_mp4: Path,
    platform: str,
    cfg: Dict[str, Any],
    global_bg_image_path: Optional[str] = None,
    copy_audio: bool = False,
) -> Path:
    remotion_dir = REPO_ROOT / "remotion"
    remotion_bin = remotion_dir / "node_modules" / ".bin" / "remotion"
    if not remotion_bin.exists():
        raise RuntimeError("未检测到 Remotion 依赖，请在 remotion/ 目录运行 npm install。")

    runtime = cfg.get("runtime", {})
    composition = "CinemaV2Xhs" if platform == "xiaohongshu" else "CinemaV2X"
    width, height = FRAME_SIZE[platform]
    frame = shot_box(width, height, cfg)
    out_mp4.parent.mkdir(parents=True, exist_ok=True)

    with TemporaryDirectory(prefix="video-render-") as staging:
        public_dir = Path(staging) / "public"
        public_dir.mkdir()
        scenes_payload: List[Dict[str, Any]] = []
        for idx, scene in enumerate(storyboard.scenes):
            props = {
                "sceneId": scene.scene_id,
                "kind": scene.kind,
                "badge": scene.badge,
                "headline": scene.headline,
                "highlightWord": scene.highlight_word,
                "subpoints": scene.subpoints,
                "comparisonLeftTitle": scene.comparison_left_title,
                "comparisonLeftItems": scene.comparison_left_items,
                "comparisonRightTitle": scene.comparison_right_title,
                "comparisonRightItems": scene.comparison_right_items,
                "metricHighlight": scene.metric_highlight,
                "durationSec": scene.duration_sec,
            }
            props.update(_cinema_props(scene, idx, public_dir, platform, cfg, frame))
            scenes_payload.append(props)

        props = {
            "topic": storyboard.topic,
            "sourceUrl": storyboard.source_url,
            "channelBrand": cfg.get("project", {}).get("channel_brand", "示例频道"),
            "platform": platform,
            "fps": int(runtime.get("fps", 30)),
            "totalDurationSec": round(sum(scene.duration_sec for scene in storyboard.scenes), 3),
            "audioUrl": "" if copy_audio else _stage_asset(str(mixed_audio_wav), "master_audio", public_dir),
            "backgroundColor": WARM_PAPER,
            "safeZone": portrait_safe_zone(cfg),
            "shotBox": dict(zip(("left", "top", "width", "height"), frame)),
            "scenes": scenes_payload,
        }
        props_file = public_dir / "props.json"
        props_file.write_text(json.dumps(props, ensure_ascii=False, indent=2), encoding="utf-8")

        picture = Path(staging) / "picture.mp4" if copy_audio else out_mp4.resolve()
        cmd = [
            str(remotion_bin), "render", "src/index.ts", composition, str(picture),
            f"--props={props_file}", f"--public-dir={public_dir}",
            "--codec=h264", "--pixel-format=yuv420p", "--audio-codec=aac", "--audio-bitrate=192k",
            "--gl=angle",
            "--concurrency=6", "--log=error",
        ]
        chrome = _find_chrome_executable()
        if chrome:
            cmd.append(f"--browser-executable={chrome}")
        subprocess.run(cmd, cwd=str(remotion_dir), check=True)
        if copy_audio:
            mux_audio_track(picture, mixed_audio_wav, out_mp4, copy_audio=True)
    return out_mp4
