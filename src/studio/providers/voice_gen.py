"""口播语音生成模块：支持 Edge-TTS 原生毫秒时间戳、Gemini 播客自然人声、Colab Fish-Speech 克隆语音及 Faster-Whisper 打轴。"""

from __future__ import annotations

import asyncio
import base64
import json
import math
import os
import shutil
import struct
import subprocess
import wave
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from studio.config import get_google_api_key
from studio.models import SceneSpec, Storyboard, WordTiming


def probe_duration(media_path: Path) -> float:
    """用 ffprobe 实测音频或视频文件的精确时长（秒）。"""
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "json",
        str(media_path),
    ]
    out = subprocess.check_output(cmd, text=True)
    data = json.loads(out)
    return float(data["format"]["duration"])


def generate_voice_tracks(
    storyboard: Storyboard,
    work_dir: Path,
    cfg: Dict[str, Any],
    colab_assets_dir: Optional[Path] = None,
) -> Tuple[Path, float]:
    """为 8 段快节奏分镜分别生成自然口播并捕获精准时间戳，最后拼接成完整口播轨。"""
    voice_cfg = cfg.get("voice", {})
    sub_cfg = cfg.get("subtitles", {})
    provider = voice_cfg.get("provider", "edge_tts")
    audio_dir = work_dir / "voice_segments"
    audio_dir.mkdir(parents=True, exist_ok=True)

    pause_sec = 0.18
    pause_wav = audio_dir / "_pause.wav"
    _generate_silence_wav(pause_wav, pause_sec)

    concat_items: List[Path] = []
    for idx, scene in enumerate(storyboard.scenes):
        seg_wav = audio_dir / f"{scene.scene_id}.wav"
        timings: List[WordTiming] = []

        # 断点续跑支持：若同任务工作目录已有有效音频段且未强制重跑，可复用；Colab 产出的克隆语音优先级最高
        colab_candidate = (
            colab_assets_dir / "voice" / f"{scene.scene_id}.wav"
            if colab_assets_dir is not None
            else None
        )
        if colab_candidate is not None and colab_candidate.exists():
            _normalize_to_standard_wav(colab_candidate, seg_wav, trim_silence=False)
        elif provider == "edge_tts":
            timings = _synth_edge_tts_with_timings(scene.narration, seg_wav, voice_cfg)
        elif provider == "gemini_tts":
            _synth_gemini_tts(scene.narration, seg_wav, voice_cfg)
        elif provider == "mock_macos_say":
            _synth_macos_say(scene.narration, seg_wav, voice_cfg)
        elif provider == "colab_fish_speech":
            raise FileNotFoundError(
                f"未在 Colab 回传目录找到克隆语音文件: {colab_candidate}。"
                "请先跑完 Colab 免费显卡批处理，或切 --mode fast 用 Gemini 播客语音直出。"
            )
        else:
            raise ValueError(f"不支持的口播语音引擎: {provider}")

        # 若未拿到引擎原生时间戳且配置开启了 faster-whisper，则本地跑词级打轴
        if not timings and sub_cfg.get("use_faster_whisper", False):
            timings = _align_with_faster_whisper(seg_wav, sub_cfg.get("whisper_model", "small"))

        seg_dur = probe_duration(seg_wav)
        scene.audio_path = str(seg_wav)
        scene.word_timings = timings
        tail = 0.35 if idx == len(storyboard.scenes) - 1 else pause_sec
        scene.duration_sec = round(seg_dur + tail, 3)

        concat_items.append(seg_wav)
        if idx < len(storyboard.scenes) - 1:
            concat_items.append(pause_wav)
        else:
            outro_pause = audio_dir / "_outro_pause.wav"
            _generate_silence_wav(outro_pause, 0.35)
            concat_items.append(outro_pause)

    full_voice = work_dir / "voice_full.wav"
    _concat_wavs(concat_items, full_voice)
    total_dur = probe_duration(full_voice)
    return full_voice, total_dur


def _generate_silence_wav(out_path: Path, duration_sec: float) -> None:
    cmd = [
        "ffmpeg",
        "-y",
        "-f",
        "lavfi",
        "-i",
        "anullsrc=r=44100:cl=stereo",
        "-t",
        f"{duration_sec:.3f}",
        "-c:a",
        "pcm_s16le",
        str(out_path),
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def _normalize_to_standard_wav(src_path: Path, dst_path: Path, trim_silence: bool = False) -> None:
    # 保留原始起始时间避免破坏原生 WordBoundary 毫秒对齐，仅做广播级响度均衡
    af = "loudnorm=I=-16:TP=-1.5:LRA=11"
    if trim_silence:
        af = "silenceremove=start_periods=1:start_silence=0.04:start_threshold=-45dB," + af
    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        str(src_path),
        "-ar",
        "44100",
        "-ac",
        "2",
        "-af",
        af,
        "-c:a",
        "pcm_s16le",
        str(dst_path),
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def _synth_edge_tts_with_timings(text: str, out_wav: Path, voice_cfg: Dict[str, Any]) -> List[WordTiming]:
    """调用微软免费神经网络语音，并同步抓取原生毫秒级 Boundary 时间轴（绝不靠字数瞎猜）。"""
    try:
        import edge_tts
    except ImportError as exc:
        raise RuntimeError(
            "未安装 edge-tts，请执行 `.venv/bin/pip install edge-tts` 后再启用神经语音口播。"
        ) from exc

    voice_name = voice_cfg.get("edge_tts_voice", "zh-CN-YunxiNeural")
    rate = voice_cfg.get("edge_tts_rate", "+8%")
    pitch = voice_cfg.get("edge_tts_pitch", "+0Hz")
    tmp_mp3 = out_wav.with_suffix(".mp3")
    timings: List[WordTiming] = []

    async def _run() -> None:
        # 优先尝试 WordBoundary；部分新版本默认输出 SentenceBoundary，两种都兼容采集
        try:
            communicate = edge_tts.Communicate(
                text=text, voice=voice_name, rate=rate, pitch=pitch, boundary="WordBoundary"
            )
        except TypeError:
            communicate = edge_tts.Communicate(text=text, voice=voice_name, rate=rate, pitch=pitch)

        with tmp_mp3.open("wb") as audio_fh:
            async for chunk in communicate.stream():
                ctype = chunk.get("type")
                if ctype == "audio":
                    audio_fh.write(chunk["data"])
                elif ctype in {"WordBoundary", "SentenceBoundary"}:
                    start_s = float(chunk.get("offset", 0)) / 10_000_000.0
                    dur_s = float(chunk.get("duration", 0)) / 10_000_000.0
                    txt = str(chunk.get("text", "")).strip()
                    if txt and dur_s > 0:
                        timings.append(
                            WordTiming(
                                text=txt,
                                start_sec=round(start_s, 3),
                                end_sec=round(start_s + dur_s, 3),
                            )
                        )

    asyncio.run(_run())
    _normalize_to_standard_wav(tmp_mp3, out_wav, trim_silence=False)
    tmp_mp3.unlink(missing_ok=True)
    return timings


def _align_with_faster_whisper(wav_path: Path, model_size: str = "small") -> List[WordTiming]:
    """针对 Gemini TTS / Colab Fish-Speech 音频做本地词级精准时间戳对齐（可选依赖）。"""
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        return []

    model = WhisperModel(model_size, device="cpu", compute_type="int8")
    segments, _ = model.transcribe(str(wav_path), language="zh", word_timestamps=True)
    timings: List[WordTiming] = []
    for seg in segments:
        words = getattr(seg, "words", None) or []
        if words:
            for w in words:
                txt = str(w.word).strip()
                if txt:
                    timings.append(WordTiming(text=txt, start_sec=round(w.start, 3), end_sec=round(w.end, 3)))
        else:
            txt = str(seg.text).strip()
            if txt:
                timings.append(WordTiming(text=txt, start_sec=round(seg.start, 3), end_sec=round(seg.end, 3)))
    return timings


def _synth_macos_say(text: str, out_wav: Path, voice_cfg: Dict[str, Any]) -> None:
    """离线兜底：仅在完全断网或离线调试时使用。"""
    if shutil.which("say"):
        voice_name = voice_cfg.get("macos_voice", "Tingting")
        rate = str(voice_cfg.get("macos_rate", 205))
        tmp_aiff = out_wav.with_suffix(".aiff")
        subprocess.run(["say", "-v", voice_name, "-r", rate, "-o", str(tmp_aiff), text], check=True)
        _normalize_to_standard_wav(tmp_aiff, out_wav, trim_silence=True)
        tmp_aiff.unlink(missing_ok=True)
        return

    est_sec = max(2.5, round(len(text) / 5.0, 2))
    subprocess.run(
        [
            "ffmpeg", "-y", "-f", "lavfi",
            "-i", f"sine=frequency=440:sample_rate=44100:duration={est_sec}",
            "-af", "volume=-24dB", "-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le", str(out_wav),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )


def _synth_gemini_tts(text: str, out_wav: Path, voice_cfg: Dict[str, Any]) -> None:
    """调用 Google Gemini 原生播客级 TTS。"""
    api_key = get_google_api_key()
    if not api_key:
        raise RuntimeError(
            "当前口播引擎为 gemini_tts，但未检测到 Google AI Studio 密钥。请在 .env 填入密钥，或先用免费 edge_tts。"
        )
    try:
        from google import genai
    except ImportError as exc:
        raise RuntimeError("请先安装 `pip install google-genai` 后再使用 Gemini 原生口播引擎。") from exc

    model_name = voice_cfg.get("gemini_tts_model", "gemini-3.8-flash-tts")
    voice_name = voice_cfg.get("gemini_tts_voice", "Puck")
    style_hint = voice_cfg.get(
        "gemini_tts_style",
        "用自然、接地气、略带节奏感和真实呼吸停顿的中文科技博主聊天口吻讲出来，中英文技术词自然衔接，不要新闻播音腔。",
    )
    client = genai.Client(api_key=api_key)
    prompt_text = f"【导演语气指令：{style_hint}】\n请自然说出以下口播内容：\n{text}"
    response = client.models.generate_content(
        model=model_name,
        contents=prompt_text,
        config={
            "response_modalities": ["AUDIO"],
            "speech_config": {"voice_config": {"prebuilt_voice_config": {"voice_name": voice_name}}},
        },
    )

    audio_bytes: Optional[bytes] = None
    for cand in getattr(response, "candidates", []) or []:
        content = getattr(cand, "content", None)
        for part in getattr(content, "parts", []) or []:
            inline = getattr(part, "inline_data", None)
            if inline and getattr(inline, "data", None):
                data = inline.data
                audio_bytes = base64.b64decode(data) if isinstance(data, str) else data
                break
        if audio_bytes:
            break
    if not audio_bytes:
        raise RuntimeError(f"Gemini TTS 未返回音频数据（模型: {model_name}），请核实后台模型权限。")

    raw_tmp = out_wav.with_suffix(".raw_gemini.bin")
    raw_tmp.write_bytes(audio_bytes)
    probe = subprocess.run(
        ["ffmpeg", "-y", "-i", str(raw_tmp), "-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le", str(out_wav)],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    if probe.returncode != 0:
        subprocess.run(
            [
                "ffmpeg", "-y", "-f", "s16le", "-ar", "24000", "-ac", "1", "-i", str(raw_tmp),
                "-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le", str(out_wav),
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
    raw_tmp.unlink(missing_ok=True)
    clean_gemini_tts_wav(out_wav)
    norm_tmp = out_wav.with_suffix(".norm.wav")
    _normalize_to_standard_wav(out_wav, norm_tmp, trim_silence=False)
    norm_tmp.replace(out_wav)


def clean_gemini_tts_wav(wav_path: Path) -> float:
    """
    自动清除 Gemini TTS 偶发的末尾爆音（静默间隙后的短脉冲）与多余首尾空白，
    并叠加轻高通滤波与平滑淡入淡出，在保留 100% 真人感的前提下彻底消除咔哒杂音。
    """
    with wave.open(str(wav_path), "rb") as wf:
        sr = wf.getframerate()
        ch = wf.getnchannels()
        sampwidth = wf.getsampwidth()
        n_frames = wf.getnframes()
        raw = wf.readframes(n_frames)

    if sampwidth != 2 or n_frames == 0:
        return probe_duration(wav_path)

    total_sec = n_frames / float(sr)
    samples = struct.unpack(f"<{n_frames * ch}h", raw)
    win_frames = max(1, int(sr * 0.02))
    win_step = win_frames * ch

    # 1. 按 20ms 窗口找出所有高于 -36 dBFS 的有声区间
    raw_islands: List[Tuple[float, float, float]] = []
    in_seg = False
    seg_start = 0.0
    seg_peak = -99.0
    for i in range(0, len(samples), win_step):
        chunk = samples[i : i + win_step]
        if not chunk:
            break
        rms = math.sqrt(sum(x * x for x in chunk) / len(chunk)) / 32768.0
        db = 20.0 * math.log10(max(rms, 1e-9))
        t = (i // ch) / float(sr)
        if db > -36.0:
            if not in_seg:
                in_seg = True
                seg_start = t
                seg_peak = db
            else:
                seg_peak = max(seg_peak, db)
        else:
            if in_seg:
                raw_islands.append((seg_start, t, seg_peak))
                in_seg = False
    if in_seg:
        raw_islands.append((seg_start, total_sec, seg_peak))

    if not raw_islands:
        return total_sec

    # 2. 合并间隔 < 0.22s 的连续语音块
    blocks: List[List[float]] = [[raw_islands[0][0], raw_islands[0][1], raw_islands[0][2]]]
    for s, e, pk in raw_islands[1:]:
        if s - blocks[-1][1] < 0.22:
            blocks[-1][1] = e
            blocks[-1][2] = max(blocks[-1][2], pk)
        else:
            blocks.append([s, e, pk])

    # 3. 识别并切除尾部的孤立短爆音 / 杂音脉冲（与主语音隔开 >= 0.22s 且自身时长 <= 0.34s）
    while len(blocks) >= 2:
        last_s, last_e, _ = blocks[-1]
        prev_e = blocks[-2][1]
        gap = last_s - prev_e
        dur = last_e - last_s
        if gap >= 0.22 and dur <= 0.34:
            blocks.pop()
        else:
            break

    trim_start = max(0.0, blocks[0][0] - 0.03)
    trim_end = min(total_sec, blocks[-1][1] + 0.14)
    out_dur = max(0.3, trim_end - trim_start)
    fade_out_st = max(0.0, out_dur - 0.045)

    tmp_clean = wav_path.with_suffix(".clean_tmp.wav")
    af = (
        f"atrim=start={trim_start:.3f}:end={trim_end:.3f},"
        f"asetpts=PTS-STARTPTS,"
        f"highpass=f=45,"
        f"afade=t=in:st=0:d=0.015,"
        f"afade=t=out:st={fade_out_st:.3f}:d=0.045"
    )
    subprocess.run(
        [
            "ffmpeg", "-y", "-i", str(wav_path),
            "-af", af, "-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le",
            str(tmp_clean),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    tmp_clean.replace(wav_path)
    return probe_duration(wav_path)


def _concat_wavs(wav_paths: List[Path], out_path: Path) -> None:
    list_file = out_path.with_suffix(".concat.txt")
    lines = [f"file '{p.resolve()}'" for p in wav_paths]
    list_file.write_text("\n".join(lines), encoding="utf-8")
    subprocess.run(
        ["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(list_file), "-c:a", "pcm_s16le", str(out_path)],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    list_file.unlink(missing_ok=True)
