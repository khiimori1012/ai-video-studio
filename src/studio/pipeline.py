"""端到端自动化视频流水线总编排（v1.1：Remotion 电影级动效引擎 + Ultra 全模态真接口 + Flow 冷却库 + 状态机）。"""

from __future__ import annotations

import json
import math
import re
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import List, Optional, Union

from studio.colab_bridge import enqueue_for_colab, find_completed_colab_jobs
from studio.composer import extract_frame, mix_audio_master, render_platform_video
from studio.config import REPO_ROOT, load_config
from studio.flow_vault import ingest_flow_inbox
from studio.models import EvidenceItem, PlatformCopy, RenderResult, SceneSpec, Storyboard, SubtitleCue, TopicInput, WordTiming
from studio.phone_preview import PREVIEW_FORMATS, probe_media, write_phone_previews
from studio.providers.minimax_video import generate_minimax_bonus_video, get_minimax_daily_video_status
from studio.providers.music_gen import generate_bgm_track
from studio.providers.script_gen import generate_storyboard
from studio.providers.sfx_gen import build_sfx_track
from studio.providers.subtitle_gen import build_subtitles, use_saved_subtitles
from studio.providers.visual_gen import render_xhs_cover, render_xhs_safezone_audit
from studio.providers.voice_gen import generate_voice_tracks, probe_duration
from studio.publisher import write_review_and_publish_bundle
from studio.remotion_renderer import is_remotion_available, render_with_remotion
from studio.shot_visuals import (
    FRAME_SIZE, IMAGE_SUFFIXES, ROLE_BY_KIND, VIDEO_SUFFIXES, shot_media, validate_full_frame,
)
from studio.state_store import find_expired_colab_jobs, init_or_update_stage


def load_storyboard_file(path: Path) -> Storyboard:
    """从已有 storyboard.json 恢复分镜（支持先生成剧本 -> 去 Flow 刷真素材 -> 再一键合成）。"""
    raw = json.loads(path.read_text(encoding="utf-8"))
    scenes: List[SceneSpec] = []
    for s in raw.get("scenes", []):
        s_copy = dict(s)
        s_copy["word_timings"] = [WordTiming(**wt) for wt in s_copy.get("word_timings", [])]
        s_copy["subtitle_cues"] = [SubtitleCue(**c) for c in s_copy.get("subtitle_cues", [])]
        if s_copy.get("screenshot_path"):
            screenshot = path.parent / s_copy["screenshot_path"]
            if screenshot.is_file():
                s_copy["screenshot_path"] = str(screenshot.resolve())
        if s_copy.get("visual_role") and s_copy["visual_role"] not in ROLE_BY_KIND.values():
            raise ValueError(f"{s_copy['scene_id']} 的 visual_role 无法识别。")
        full_frame = s_copy.get("visual_full_frame", False)
        if not isinstance(full_frame, bool):
            raise ValueError(f"{s_copy['scene_id']} 的 visual_full_frame 请填 true 或 false。")
        visuals = s_copy.get("visual_assets") or {}
        if not isinstance(visuals, dict) or visuals.keys() - PREVIEW_FORMATS.keys():
            raise ValueError(f"{s_copy['scene_id']} 的 visual_assets 只接受 xiaohongshu 和 x。")
        s_copy["visual_assets"] = {}
        for platform, asset in visuals.items():
            if not isinstance(asset, str) or not asset.strip():
                raise ValueError(f"{s_copy['scene_id']} 的 {platform} 素材路径为空。")
            local = (path.parent / asset).resolve()
            if local.suffix.lower() not in VIDEO_SUFFIXES | IMAGE_SUFFIXES:
                raise ValueError(f"{s_copy['scene_id']} 画面素材请用 MP4、MOV、PNG 或 JPEG。")
            if not local.is_file():
                raise FileNotFoundError(f"{s_copy['scene_id']} 找不到画面素材 {local}")
            if full_frame:
                validate_full_frame(s_copy["scene_id"], local, platform)
            s_copy["visual_assets"][platform] = str(local)
        scenes.append(SceneSpec(**s_copy))
    evidence = [EvidenceItem(**e) for e in raw.get("evidence", [])]
    copy = PlatformCopy(**raw["copy"])
    if copy.xhs_cover_image_path:
        image = (path.parent / copy.xhs_cover_image_path).resolve()
        if not image.is_file() or image.suffix.lower() not in IMAGE_SUFFIXES:
            raise ValueError(f"找不到可用的封面插图，请提供本地 PNG 或 JPEG。检查 {image}")
        copy.xhs_cover_image_path = str(image)
    return Storyboard(
        job_id=raw["job_id"],
        topic=raw["topic"],
        source_url=raw.get("source_url", ""),
        created_at=raw.get("created_at", ""),
        mood=raw.get("mood", "tech_review"),
        tags=raw.get("tags", []),
        scenes=scenes,
        copy=copy,
        evidence=evidence,
        flow_bonus_prompts=raw.get("flow_bonus_prompts", []),
    )


def prepare_script_and_flow_prompts(
    topic_input: TopicInput,
    mode: str = "fast",
    config_path: Optional[Path] = None,
) -> tuple:
    """生成剧本、参考依据和素材提示词，准备好素材后再合成。"""
    cfg = load_config(config_path=config_path, mode_override=mode)
    storyboard = generate_storyboard(topic_input, cfg)
    out_root = REPO_ROOT / cfg.get("runtime", {}).get("output_dir", "outputs")
    job_out = out_root / storyboard.job_id
    job_out.mkdir(parents=True, exist_ok=True)

    sb_path = job_out / "storyboard.json"
    sb_path.write_text(json.dumps(storyboard.to_dict(), ensure_ascii=False, indent=2), encoding="utf-8")

    state_path = job_out / "state.json"
    init_or_update_stage(
        state_path, storyboard.job_id, storyboard.topic, mode, "SCRIPT_READY",
        extra={"storyboard": str(sb_path)},
    )
    return storyboard, sb_path


def run_end_to_end(
    topic_input: TopicInput,
    mode: str = "mock",
    config_path: Optional[Path] = None,
    colab_assets_dir: Optional[Path] = None,
    voice_provider_override: Optional[str] = None,
    edge_voice_override: Optional[str] = None,
    renderer_override: Optional[str] = None,
    storyboard_file: Optional[Path] = None,
    prefer_minimax_video: bool = False,
    visual_style_override: Optional[str] = None,
) -> RenderResult:
    """根据分镜、语音和字幕生成暖白杂志风审片包。"""
    cfg = load_config(config_path=config_path, mode_override=mode)
    if voice_provider_override:
        cfg.setdefault("voice", {})["provider"] = voice_provider_override
    if edge_voice_override:
        cfg.setdefault("voice", {})["edge_tts_voice"] = edge_voice_override
    rt_cfg = cfg.get("runtime", {})
    renderer = renderer_override or rt_cfg.get("renderer", "remotion")
    if renderer == "remotion" and not is_remotion_available():
        renderer = "ffmpeg_pillow"

    max_rev = int(rt_cfg.get("max_revisions", 2))
    sla_hours = float(rt_cfg.get("colab_sla_hours", 4.0))

    # 1. 自动清扫 Flow 傻瓜收件箱
    vault_cfg = cfg.get("flow_vault", {})
    inbox_dir = REPO_ROOT / vault_cfg.get("inbox_dir", "assets/flow_inbox")
    vault_root = REPO_ROOT / vault_cfg.get("vault_dir", "assets/flow_vault")
    ingest_flow_inbox(inbox_dir, vault_root)

    storyboard = load_storyboard_file(storyboard_file) if storyboard_file else generate_storyboard(topic_input, cfg)

    out_root = REPO_ROOT / rt_cfg.get("output_dir", "outputs")
    work_root = REPO_ROOT / rt_cfg.get("work_dir", "work")
    job_out = out_root / storyboard.job_id
    job_work = work_root / storyboard.job_id
    job_out.mkdir(parents=True, exist_ok=True)
    job_work.mkdir(parents=True, exist_ok=True)
    state_path = job_out / "state.json"

    init_or_update_stage(
        state_path, storyboard.job_id, storyboard.topic, mode, "SCRIPT_READY",
        max_revisions=max_rev, colab_sla_hours=sla_hours,
    )

    vault_used: List[str] = []

    # 2. 口播人声与字幕时间轴。画面由分镜明确指定，缺省用本地浅色排版。
    voice_full, total_dur = generate_voice_tracks(
        storyboard=storyboard,
        work_dir=job_work,
        cfg=cfg,
        colab_assets_dir=colab_assets_dir,
    )
    srt_path = job_out / "subtitles.srt"
    build_subtitles(storyboard, srt_path)

    # 3. 背景音乐、切镜音效与混音
    bgm_tags = [storyboard.mood] + list(storyboard.tags)
    bgm_wav, bgm_vault_id = generate_bgm_track(total_dur, job_work, cfg, preferred_tags=bgm_tags)
    if bgm_vault_id:
        vault_used.append(bgm_vault_id)

    sfx_wav = build_sfx_track(storyboard, total_dur, job_work, cfg)
    mixed_wav = job_work / "mixed_audio.wav"
    mix_audio_master(voice_full, bgm_wav, mixed_wav, cfg, sfx_wav=sfx_wav)

    init_or_update_stage(
        state_path, storyboard.job_id, storyboard.topic, mode, "ASSETS_READY",
        extra={"renderer": renderer, "voice_full": str(voice_full), "mixed_audio": str(mixed_wav), "vault_used": vault_used},
        max_revisions=max_rev, colab_sla_hours=sla_hours,
    )

    (job_out / "storyboard.json").write_text(
        json.dumps(storyboard.to_dict(), ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    result = RenderResult(
        job_id=storyboard.job_id,
        mode=mode,
        output_dir=str(job_out),
        total_duration_sec=total_dur,
        voice_track_path=str(voice_full),
        bgm_track_path=str(bgm_wav),
        mixed_audio_path=str(mixed_wav),
        srt_path=str(srt_path),
        state_path=str(state_path),
        vault_assets_used=vault_used,
    )
    return _render_outputs(storyboard, result, mixed_wav, job_work, cfg, renderer)


def run_local_render(
    storyboard_file: Path,
    audio: Path,
    out_dir: Path,
    subtitles: Optional[Path] = None,
    config_path: Optional[Path] = None,
    renderer_override: Optional[str] = None,
    job_id: str = "",
) -> RenderResult:
    """从已经对齐的本地音轨和字幕合成，跳过素材获取、配音和混音。"""
    cfg = load_config(config_path=config_path, mode_override="local")
    rt_cfg = cfg["runtime"]
    renderer = renderer_override or rt_cfg.get("renderer", "remotion")
    if renderer == "remotion" and not is_remotion_available(require_local_browser=True):
        renderer = "ffmpeg_pillow"

    storyboard = load_storyboard_file(storyboard_file)
    storyboard.job_id = job_id or storyboard.job_id
    fps = int(rt_cfg.get("fps", 30))
    scene_ids = {scene.scene_id for scene in storyboard.scenes}
    if not storyboard.scenes or len(scene_ids) != len(storyboard.scenes) or any(
        not re.fullmatch(r"[\w-]+", scene_id) for scene_id in scene_ids
    ):
        raise ValueError("分镜须有唯一的镜头编号，编号可用字母、数字、下划线和短横线。")
    if fps <= 0 or any(
        not math.isfinite(scene.duration_sec) or scene.duration_sec < 1 / fps for scene in storyboard.scenes
    ):
        raise ValueError("每个镜头至少要有一帧。")

    originals = {storyboard_file.resolve(), audio.resolve()}
    if subtitles:
        originals.add(subtitles.resolve())
    if storyboard.copy.xhs_cover_image_path:
        originals.add(Path(storyboard.copy.xhs_cover_image_path).resolve())
    for scene in storyboard.scenes:
        for platform in PREVIEW_FORMATS:
            if not cfg.get("platforms", {}).get(platform, {}).get("enabled", True):
                continue
            media = shot_media(scene, platform)
            if media:
                originals.add(media.resolve())
    output_names = {
        "storyboard.json", "subtitles.srt", "xhs_cover_3x4.png", "xhs_safezone_audit.png",
        "publish_bundle.json", "review_card.md", "state.json",
    }
    for name, _, _ in PREVIEW_FORMATS.values():
        output_names.update((name, f"preview_{name}"))
    if originals.intersection((out_dir / name).resolve() for name in output_names):
        raise ValueError("离线合成的输出会覆盖输入素材，请另选输出目录。")
    if not audio.is_file():
        raise FileNotFoundError(f"找不到总音轨 {audio}")

    with TemporaryDirectory(prefix="local-video-") as temp:
        work = Path(temp)
        master = audio.resolve()
        copy_audio = False
        if audio.suffix.lower() == ".m4a":
            info = probe_media(master)
            track = next((stream for stream in info["streams"] if stream["codec_type"] == "audio"), {})
            copy_audio = track.get("codec_name") == "aac"
        if copy_audio:
            duration = track.get("duration") or info.get("format", {}).get("duration")
            audio_sec = float(duration)
        else:
            master = work / "master.wav"
            conversion = subprocess.run(
                [
                    "ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-i", str(audio.resolve()),
                    "-map", "0:a:0", "-c:a", "pcm_s16le", str(master),
                ],
                capture_output=True, text=True, check=False,
            )
            if conversion.returncode:
                raise ValueError(f"无法读取总音轨 {audio}\n{conversion.stderr.strip()}")
            audio_sec = probe_duration(master)
        total_dur = sum(scene.duration_sec for scene in storyboard.scenes)
        if abs(audio_sec - total_dur) > 1 / fps + 0.001:
            raise ValueError(f"分镜合计 {total_dur:.3f} 秒，总音轨 {audio_sec:.3f} 秒，请按总音轨校对镜头切点。")
        storyboard.scenes[-1].duration_sec += max(0.0, audio_sec - total_dur)
        srt = work / "subtitles.srt"
        use_saved_subtitles(storyboard, srt, subtitles)

        out_dir.mkdir(parents=True, exist_ok=True)
        srt_path = out_dir / srt.name
        srt_path.write_bytes(srt.read_bytes())
        (out_dir / "storyboard.json").write_text(json.dumps(storyboard.to_dict(), ensure_ascii=False, indent=2), encoding="utf-8")
        result = RenderResult(
            job_id=storyboard.job_id, mode="local", output_dir=str(out_dir),
            total_duration_sec=max(audio_sec, total_dur), voice_track_path=str(audio.resolve()),
            bgm_track_path="", mixed_audio_path=str(audio.resolve()), srt_path=str(srt_path),
            state_path=str(out_dir / "state.json"),
        )
        init_or_update_stage(
            Path(result.state_path), storyboard.job_id, storyboard.topic, result.mode, "ASSETS_READY",
            extra={"renderer": renderer, "mixed_audio": str(audio.resolve())},
            max_revisions=int(rt_cfg.get("max_revisions", 2)),
            colab_sla_hours=float(rt_cfg.get("colab_sla_hours", 4.0)),
        )
        return _render_outputs(storyboard, result, master, work, cfg, renderer, copy_audio=copy_audio)


def _render_outputs(
    storyboard: Storyboard,
    result: RenderResult,
    mixed_wav: Path,
    job_work: Path,
    cfg: dict,
    renderer: str,
    copy_audio: bool = False,
) -> RenderResult:
    """为正式出片、Colab 回收和本地素材合成统一生成成片与手机预览。"""
    job_out = Path(result.output_dir)
    rt_cfg = cfg.get("runtime", {})
    platforms = cfg.get("platforms", {})
    xhs_video: Optional[str] = None
    xhs_cover: Optional[str] = None
    safezone_audit: Optional[str] = None
    x_video: Optional[str] = None

    if platforms.get("xiaohongshu", {}).get("enabled", True):
        width, height = FRAME_SIZE["xiaohongshu"]
        xhs_out = job_out / "xiaohongshu_9x16.mp4"
        if renderer == "remotion":
            xhs_mp4 = render_with_remotion(
                storyboard=storyboard,
                mixed_audio_wav=mixed_wav,
                out_mp4=xhs_out,
                platform="xiaohongshu",
                cfg=cfg,
                copy_audio=copy_audio,
            )
        else:
            xhs_mp4 = render_platform_video(
                storyboard=storyboard,
                mixed_audio_wav=mixed_wav,
                out_mp4=xhs_out,
                work_dir=job_work,
                width=width,
                height=height,
                platform_key="xhs",
                cfg=cfg,
                copy_audio=copy_audio,
            )
        cover_png = render_xhs_cover(storyboard, job_out / "xhs_cover_3x4.png", cfg)

        fps = int(rt_cfg.get("fps", 30))
        sample_sec = min(
            max(2.0, result.total_duration_sec * 0.45),
            max(0.0, result.total_duration_sec - 1 / fps),
        )
        raw_frame = extract_frame(xhs_mp4, sample_sec, job_work / "xhs_audit_raw.png")
        audit_png = render_xhs_safezone_audit(raw_frame, job_out / "xhs_safezone_audit.png", cfg)

        xhs_video = str(xhs_mp4)
        xhs_cover = str(cover_png)
        safezone_audit = str(audit_png)

    if platforms.get("x", {}).get("enabled", True):
        width, height = FRAME_SIZE["x"]
        x_out = job_out / "x_16x9.mp4"
        if renderer == "remotion":
            x_mp4 = render_with_remotion(
                storyboard=storyboard,
                mixed_audio_wav=mixed_wav,
                out_mp4=x_out,
                platform="x",
                cfg=cfg,
                copy_audio=copy_audio,
            )
        else:
            x_mp4 = render_platform_video(
                storyboard=storyboard,
                mixed_audio_wav=mixed_wav,
                out_mp4=x_out,
                work_dir=job_work,
                width=width,
                height=height,
                platform_key="x",
                cfg=cfg,
                copy_audio=copy_audio,
            )
        x_video = str(x_mp4)

    sources = {key: Path(value) for key, value in (("xiaohongshu", xhs_video), ("x", x_video)) if value}
    previews = write_phone_previews(sources, job_out)
    result.xhs_video_path = xhs_video
    result.xhs_cover_path = xhs_cover
    result.x_video_path = x_video
    result.safezone_audit_path = safezone_audit
    if "xiaohongshu" in previews:
        result.xhs_preview_path = str(previews["xiaohongshu"])
    if "x" in previews:
        result.x_preview_path = str(previews["x"])
    write_review_and_publish_bundle(storyboard, result, job_out, cfg)

    init_or_update_stage(
        Path(result.state_path), storyboard.job_id, storyboard.topic, result.mode, "RENDERED",
        extra={
            "renderer": renderer,
            "xhs_video": xhs_video,
            "xhs_cover": xhs_cover,
            "safezone_audit": safezone_audit,
            "x_video": x_video,
            "xhs_preview": result.xhs_preview_path,
            "x_preview": result.x_preview_path,
            "review_card": result.review_card_path,
        },
        max_revisions=int(rt_cfg.get("max_revisions", 2)),
        colab_sla_hours=float(rt_cfg.get("colab_sla_hours", 4.0)),
    )
    return result


def enqueue_colab_batch(
    topic_input: TopicInput,
    mode: str = "mock",
    upload_to_drive: bool = False,
    config_path: Optional[Path] = None,
) -> Path:
    cfg = load_config(config_path=config_path, mode_override=mode)
    rt_cfg = cfg.get("runtime", {})
    storyboard = generate_storyboard(topic_input, cfg)
    staging = REPO_ROOT / rt_cfg.get("work_dir", "work") / "colab_exchange"
    manifest_path = enqueue_for_colab(storyboard, staging, cfg, upload_to_drive=upload_to_drive)

    state_path = manifest_path.parent / "state.json"
    init_or_update_stage(
        state_path,
        storyboard.job_id,
        storyboard.topic,
        "colab_gpu",
        "WAITING_COLAB",
        extra={"colab_manifest": str(manifest_path)},
        max_revisions=int(rt_cfg.get("max_revisions", 2)),
        colab_sla_hours=float(rt_cfg.get("colab_sla_hours", 4.0)),
    )
    return manifest_path


def check_colab_done_jobs(config_path: Optional[Path] = None) -> int:
    cfg = load_config(config_path=config_path)
    staging = REPO_ROOT / cfg.get("runtime", {}).get("work_dir", "work") / "colab_exchange"
    return 0 if find_completed_colab_jobs(staging) else 1


def check_colab_sla_expired(config_path: Optional[Path] = None) -> List[dict]:
    cfg = load_config(config_path=config_path)
    rt_cfg = cfg.get("runtime", {})
    staging = REPO_ROOT / rt_cfg.get("work_dir", "work") / "colab_exchange"
    return find_expired_colab_jobs(staging, default_sla_hours=float(rt_cfg.get("colab_sla_hours", 4.0)))


def run_flow_inbox_ingest(config_path: Optional[Path] = None) -> dict:
    cfg = load_config(config_path=config_path)
    vault_cfg = cfg.get("flow_vault", {})
    return ingest_flow_inbox(
        REPO_ROOT / vault_cfg.get("inbox_dir", "assets/flow_inbox"),
        REPO_ROOT / vault_cfg.get("vault_dir", "assets/flow_vault"),
    )


def get_minimax_video_quota_report(
    config_path: Optional[Path] = None,
    check_remote: bool = False,
) -> dict:
    """查看今日 MiniMax 免费赠送视频额度（只读，不消耗额度、不打印密钥）。"""
    cfg = load_config(config_path=config_path)
    return get_minimax_daily_video_status(cfg, check_remote=check_remote)


def harvest_minimax_bonus_video(
    prompt: str,
    tags: Optional[List[str]] = None,
    config_path: Optional[Path] = None,
    first_frame_image: Optional[Union[str, Path]] = None,
    output_path: Optional[Path] = None,
    prompt_optimizer: bool = True,
    ingest_to_vault: bool = True,
) -> dict:
    """用今日免费赠送的 MiniMax 视频额度生成 1080P 无水印镜头，支持首帧图直连、定向落盘与按需入冷却素材库。"""
    cfg = load_config(config_path=config_path)
    tag_prefix = "_".join([t.strip() for t in (tags or ["tech_review"]) if t.strip()]) or "tech_review"
    stamp = str(int(__import__("time").time()))[-6:]
    normalized_frame: Optional[Union[str, Path]] = (
        first_frame_image
        if (isinstance(first_frame_image, Path) or first_frame_image not in (None, ""))
        else None
    )
    mode_str = "i2v" if normalized_frame is not None else "t2v"
    copy_name = f"minimax_bonus_{tag_prefix}_{stamp}" if ingest_to_vault else None
    mp4 = generate_minimax_bonus_video(
        prompt=prompt,
        cfg=cfg,
        copy_to_flow_inbox_name=copy_name,
        first_frame_image=normalized_frame,
        output_path=output_path,
        prompt_optimizer=prompt_optimizer,
    )
    if mp4 is None:
        local_quota = get_minimax_daily_video_status(cfg, check_remote=False)
        if not local_quota["enabled"]:
            return {
                "status": "skipped",
                "reason": "MiniMax 免费视频通道已禁用",
                "quota": local_quota,
            }
        if not local_quota["key_configured"] or (
            local_quota["require_subscription_key"] and not local_quota["key_is_subscription"]
        ):
            return {
                "status": "skipped",
                "reason": "未配置 sk-cp- 订阅 Key，已按安全红线拦截",
                "quota": local_quota,
            }
        if local_quota["remaining_today"] <= 0:
            return {
                "status": "skipped",
                "reason": f"本地账本显示今日 {local_quota['daily_free_limit']} 条免费视频额度已用满",
                "quota": local_quota,
            }
        live_quota = get_minimax_daily_video_status(cfg, check_remote=True)
        if live_quota.get("remote_checked") and int(live_quota.get("remote_weekly_remaining", 1)) <= 0:
            reason = "服务端本周免费视频额度已用满"
        elif live_quota.get("remote_checked") and int(live_quota.get("remote_remaining_today", 1)) <= 0:
            reason = "服务端今日免费视频额度已用满"
        else:
            reason = "未配置 sk-cp- 订阅 Key 或今日/本周免费视频额度已用满"
        return {
            "status": "skipped",
            "reason": reason,
            "quota": live_quota,
        }
    ingest_res = run_flow_inbox_ingest(config_path=config_path) if ingest_to_vault else None
    return {
        "status": "harvested",
        "mode": mode_str,
        "cached_mp4": str(mp4),
        "output_path": str(output_path) if output_path is not None else None,
        "ingest_to_vault": bool(ingest_to_vault),
        "ingest": ingest_res,
        "prompt_optimizer": bool(prompt_optimizer),
        "quota": get_minimax_daily_video_status(cfg, check_remote=False),
    }
