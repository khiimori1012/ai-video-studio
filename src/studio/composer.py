"""FFmpeg 音视频合成引擎：8 镜快切推镜 + 透明安全区字幕 + 三路混音（口播 + 人声闪避配乐 + 转场音效）。"""

from __future__ import annotations

import math
import subprocess
from pathlib import Path
from typing import Any, Dict, List, Optional

from studio.models import SceneSpec, Storyboard
from studio.providers.visual_gen import render_shot_card, render_subtitle_overlay
from studio.shot_visuals import VIDEO_SUFFIXES, WARM_PAPER, shot_box, shot_media


def mix_audio_master(
    voice_wav: Path,
    bgm_wav: Path,
    out_wav: Path,
    cfg: Dict[str, Any],
    sfx_wav: Optional[Path] = None,
) -> Path:
    """广播级三路混音：口播为主轨，BGM 由人声触发自动闪避压低，再叠切镜轻音效。"""
    music_cfg = cfg.get("music", {})
    bgm_db = float(music_cfg.get("bgm_volume_db", -18.0))
    ducking = bool(music_cfg.get("ducking_enabled", True))

    inputs = ["-i", str(voice_wav), "-i", str(bgm_wav)]
    if sfx_wav is not None and sfx_wav.exists():
        inputs.extend(["-i", str(sfx_wav)])
        has_sfx = True
    else:
        has_sfx = False

    if ducking:
        bgm_chain = (
            "[0:a]asplit=2[voice_main][voice_sc];"
            f"[1:a]volume={bgm_db:.1f}dB[bgm_lvl];"
            "[bgm_lvl][voice_sc]sidechaincompress=threshold=0.03:ratio=6:attack=25:release=320[bgm_ducked];"
        )
        v_lbl = "[voice_main]"
        b_lbl = "[bgm_ducked]"
    else:
        bgm_chain = f"[1:a]volume={bgm_db:.1f}dB[bgm_lvl];"
        v_lbl = "[0:a]"
        b_lbl = "[bgm_lvl]"

    if has_sfx:
        filter_complex = (
            f"{bgm_chain}"
            f"{v_lbl}{b_lbl}[2:a]amix=inputs=3:duration=first:dropout_transition=2:normalize=0[mixed]"
        )
    else:
        filter_complex = (
            f"{bgm_chain}"
            f"{v_lbl}{b_lbl}amix=inputs=2:duration=first:dropout_transition=2:normalize=0[mixed]"
        )

    subprocess.run(
        [
            "ffmpeg", "-y", *inputs,
            "-filter_complex", filter_complex,
            "-map", "[mixed]",
            "-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le",
            str(out_wav),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    return out_wav


def render_platform_video(
    storyboard: Storyboard,
    mixed_audio_wav: Path,
    out_mp4: Path,
    work_dir: Path,
    width: int,
    height: int,
    platform_key: str,
    cfg: Dict[str, Any],
    copy_audio: bool = False,
) -> Path:
    """按目标平台画幅（小红书 9:16 含安全区，或 X 16:9 横屏）渲染完整 MP4。"""
    fps = int(cfg.get("runtime", {}).get("fps", 30))
    plat_work = work_dir / f"render_{platform_key}"
    plat_work.mkdir(parents=True, exist_ok=True)
    platform = "xiaohongshu" if platform_key == "xhs" else "x"

    segment_mp4s: List[Path] = []
    elapsed = 0.0
    for index, scene in enumerate(storyboard.scenes):
        start = math.floor(elapsed * fps + 0.5)
        elapsed += scene.duration_sec
        end = math.ceil(elapsed * fps - 0.000001) if index == len(storyboard.scenes) - 1 else math.floor(elapsed * fps + 0.5)
        seg_mp4 = _render_single_scene_clip(
            scene=scene,
            work_dir=plat_work,
            width=width,
            height=height,
            fps=fps,
            cfg=cfg,
            platform=platform,
            scene_frames=max(1, end - start),
        )
        segment_mp4s.append(seg_mp4)

    silent_video = plat_work / f"{platform_key}_silent.mp4"
    _concat_mp4s(segment_mp4s, silent_video)
    return mux_audio_track(silent_video, mixed_audio_wav, out_mp4, copy_audio=copy_audio)


def mux_audio_track(
    video: Path,
    audio: Path,
    out_mp4: Path,
    copy_audio: bool = False,
) -> Path:
    """添加总音轨，已编码的 AAC 可直接封装。"""
    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            "ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-y",
            "-i", str(video), "-i", str(audio),
            "-map", "0:v:0", "-map", "1:a:0",
            "-c:v", "copy",
            *(["-c:a", "copy"] if copy_audio else ["-c:a", "aac", "-b:a", "192k"]),
            "-movflags", "+faststart",
            str(out_mp4),
        ],
        check=True,
    )
    return out_mp4


def _render_single_scene_clip(
    scene: SceneSpec,
    work_dir: Path,
    width: int,
    height: int,
    fps: int,
    cfg: Dict[str, Any],
    platform: str,
    scene_frames: int,
) -> Path:
    out_clip = work_dir / f"{scene.scene_id}.mp4"

    sub_overlays: List[tuple] = []
    for cue in scene.subtitle_cues:
        sub_png = work_dir / f"{scene.scene_id}_sub_{cue.index:03d}.png"
        render_subtitle_overlay(cue, sub_png, width, height, cfg)
        sub_overlays.append((cue, sub_png))

    source = shot_media(scene, platform)
    left, top, box_w, box_h = (0, 0, width, height) if scene.visual_full_frame else shot_box(width, height, cfg)
    if source is None:
        source = render_shot_card(scene, work_dir / f"{scene.scene_id}_card.png", box_w, box_h, height > width, cfg)
    video = source.suffix.lower() in VIDEO_SUFFIXES
    if video:
        inputs = [] if scene.visual_full_frame else ["-stream_loop", "-1"]
    else:
        inputs = ["-loop", "1", "-framerate", str(fps)]
    inputs.extend(["-i", str(source)])
    hold_end = "tpad=stop_mode=clone:stop=-1," if video and scene.visual_full_frame else ""
    filter_parts = [
        f"[0:v]fps={fps},{hold_end}scale={box_w}:{box_h}:force_original_aspect_ratio=decrease,"
        f"setsar=1,format=rgba,pad={width}:{height}:{left}+({box_w}-iw)/2:{top}+({box_h}-ih)/2"
        f":color=0x{WARM_PAPER[1:]}[base]"
    ]

    prev_label = "base"
    for idx, (cue, sub_png) in enumerate(sub_overlays, start=1):
        inputs.extend(["-loop", "1", "-i", str(sub_png)])
        next_label = f"ov{idx}"
        active = f"gte(t,{cue.start_sec:.3f})*lt(t,{cue.end_sec:.3f})"
        filter_parts.append(
            f"[{prev_label}][{idx}:v]overlay=0:0:shortest=0:"
            f"enable='{active}'[{next_label}]"
        )
        prev_label = next_label

    filter_parts.append(f"[{prev_label}]format=yuv420p[vout]")

    subprocess.run(
        [
            "ffmpeg", "-y", "-filter_complex_threads", "2", *inputs,
            "-filter_complex", ";".join(filter_parts),
            "-map", "[vout]",
            "-frames:v", str(scene_frames),
            "-r", str(fps),
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
            str(out_clip),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    return out_clip


def extract_frame(video_path: Path, at_sec: float, out_png: Path) -> Path:
    """从成品视频抽取指定秒数的一帧，供 V3 审片发布官多模态视觉质检。"""
    subprocess.run(
        [
            "ffmpeg", "-y", "-ss", f"{max(0, at_sec):.3f}",
            "-i", str(video_path), "-frames:v", "1", str(out_png),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    return out_png


def _concat_mp4s(mp4_paths: List[Path], out_path: Path) -> None:
    list_file = out_path.with_suffix(".concat.txt")
    list_file.write_text("\n".join(f"file '{p.resolve()}'" for p in mp4_paths), encoding="utf-8")
    subprocess.run(
        ["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(list_file), "-c", "copy", str(out_path)],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    list_file.unlink(missing_ok=True)
