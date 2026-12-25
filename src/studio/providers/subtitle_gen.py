"""精准字幕切分与 SRT 生成模块：优先直接消费词/句级毫秒时间戳，保证字幕严丝合缝贴嘴不漂移。"""

from __future__ import annotations

import math
import re
import struct
import wave
from pathlib import Path
from typing import List, Optional, Tuple

from studio.models import SceneSpec, Storyboard, SubtitleCue, WordTiming


def _split_chinese_sentences(text: str, max_chars: int = 18) -> List[str]:
    """按标点与自然语义将口播拆为手机竖屏安全区内单行/双行最舒适的短句。"""
    raw_parts = [p.strip() for p in re.split(r"[。！？；!?;，,：:、——]+", text) if p.strip()]
    chunks: List[str] = []
    for part in raw_parts:
        if len(part) <= max_chars:
            chunks.append(part)
        else:
            mid = len(part) // 2
            split_pos = mid
            for offset in range(0, 5):
                for cand in (mid + offset, mid - offset):
                    if 4 <= cand <= len(part) - 4 and part[cand - 1] in " 的了和与把用让将给到在 ":
                        split_pos = cand
                        break
                else:
                    continue
                break
            for sub in (part[:split_pos].strip(), part[split_pos:].strip()):
                if sub:
                    chunks.append(sub)
    return chunks or [text.strip()]


def _group_word_timings(timings: List[WordTiming], max_chars: int = 16) -> List[Tuple[float, float, str]]:
    """将引擎返回的词级/短句级毫秒时间戳聚合成舒适易读的字幕条（绝不破坏精准时间边界）。"""
    if not timings:
        return []

    grouped: List[Tuple[float, float, str]] = []
    cur_text = ""
    cur_start: float = timings[0].start_sec
    cur_end: float = timings[0].end_sec

    for wt in timings:
        token = wt.text.strip()
        if not token:
            continue
        # 检测到真实说话停顿（换气/逗号/句号间歇 >= 0.14s）立即自然断句，绝不把前后两句粘在一起
        if cur_text and (wt.start_sec - cur_end) >= 0.14:
            grouped.append((cur_start, cur_end, cur_text))
            cur_text = ""

        ends_clause = token[-1] in "。！？；!?;，,：:"
        clean_tok = token.strip("。！？；!?;，,：:、")
        if not clean_tok:
            if cur_text:
                grouped.append((cur_start, cur_end, cur_text))
                cur_text = ""
            continue

        joiner = " " if (cur_text and cur_text[-1].isascii() and clean_tok[0].isascii()) else ""
        candidate = f"{cur_text}{joiner}{clean_tok}" if cur_text else clean_tok

        if cur_text and len(candidate) > max_chars:
            grouped.append((cur_start, cur_end, cur_text))
            cur_text = clean_tok
            cur_start = wt.start_sec
            cur_end = wt.end_sec
        else:
            if not cur_text:
                cur_start = wt.start_sec
            cur_text = candidate
            cur_end = max(cur_end, wt.end_sec)

        if ends_clause and cur_text:
            grouped.append((cur_start, cur_end, cur_text))
            cur_text = ""

    if cur_text:
        grouped.append((cur_start, cur_end, cur_text))
    return grouped


def detect_wav_speech_and_pauses(
    wav_path: Path,
    frame_ms: int = 20,
    silence_db: float = -34.0,
    min_pause_sec: float = 0.11,
) -> Optional[Tuple[float, float, List[Tuple[float, float, float]]]]:
    """分析单段 PCM WAV 波形的真实发声起止时间与内部换气停顿点。

    返回 ``(speech_start_sec, speech_end_sec, pauses)``，其中每个 pause 为
    ``(pause_start_sec, pause_end_sec, mid_sec)``；非标准 16-bit PCM 文件时返回 None。
    """
    if not wav_path.exists() or wav_path.suffix.lower() != ".wav":
        return None
    try:
        with wave.open(str(wav_path), "rb") as wf:
            n_channels = wf.getnchannels()
            sampwidth = wf.getsampwidth()
            sr = wf.getframerate()
            n_frames = wf.getnframes()
            if sampwidth != 2 or sr <= 0 or n_frames <= 0:
                return None
            raw = wf.readframes(n_frames)
    except Exception:
        return None

    frame_samples = max(1, int(sr * frame_ms / 1000))
    step_bytes = frame_samples * n_channels * 2
    rms_dbs: List[float] = []

    for off in range(0, len(raw) - step_bytes + 1, step_bytes):
        chunk = raw[off : off + step_bytes]
        samples = struct.unpack(f"<{len(chunk) // 2}h", chunk)
        if n_channels > 1:
            mono = [
                sum(samples[i : i + n_channels]) / n_channels
                for i in range(0, len(samples), n_channels)
            ]
        else:
            mono = samples
        mean_sq = sum(s * s for s in mono) / max(1, len(mono))
        rms = math.sqrt(mean_sq) / 32768.0
        db = 20.0 * math.log10(max(rms, 1e-6))
        rms_dbs.append(db)

    if not rms_dbs:
        return None

    peak_db = max(rms_dbs)
    if peak_db < -50.0:
        return None
    # 自适应门限：既参考整段峰值 -24dB，也守住绝对静音门限
    thresh_db = max(silence_db, peak_db - 24.0)
    active_flags = [db >= thresh_db for db in rms_dbs]

    active_indices = [i for i, ok in enumerate(active_flags) if ok]
    if not active_indices:
        return None

    frame_sec = frame_samples / sr
    speech_start = max(0.0, active_indices[0] * frame_sec - 0.02)
    speech_end = min(n_frames / sr, (active_indices[-1] + 1) * frame_sec + 0.04)

    # 提取发声区间内部的静音停顿谷底
    pauses: List[Tuple[float, float, float]] = []
    in_silence = False
    sil_start_idx = 0
    for i in range(active_indices[0], active_indices[-1] + 1):
        if not active_flags[i]:
            if not in_silence:
                in_silence = True
                sil_start_idx = i
        else:
            if in_silence:
                dur = (i - sil_start_idx) * frame_sec
                if dur >= min_pause_sec:
                    ps = sil_start_idx * frame_sec
                    pe = i * frame_sec
                    pauses.append((ps, pe, (ps + pe) / 2.0))
                in_silence = False

    return speech_start, speech_end, pauses


def _snap_boundaries_to_pauses(
    sentences: List[str],
    win_start: float,
    win_end: float,
    pauses: List[Tuple[float, float, float]],
) -> List[Tuple[float, float]]:
    """根据各短句字数比例算出预期切分点，并把它们优先吸附到真实的说话换气停顿中点。"""
    n = len(sentences)
    if n <= 1:
        return [(win_start, win_end)]

    usable = max(0.4, win_end - win_start)
    weights = [max(1, len(s)) for s in sentences]
    total_w = sum(weights)

    expected_cuts: List[float] = []
    acc = 0
    for w in weights[:-1]:
        acc += w
        expected_cuts.append(win_start + usable * (acc / total_w))

    used_pause_indices = set()
    chosen_cuts: List[float] = []
    prev_t = win_start

    for idx_cut, exp_t in enumerate(expected_cuts):
        remaining_cuts = len(expected_cuts) - idx_cut
        # 给后续每句至少留 0.25s 空间
        max_allowed = win_end - remaining_cuts * 0.25
        min_allowed = prev_t + 0.25
        # 搜索窗口：预期切分点左右 ±22% 总时长（但不超 0.85s）
        tol = min(0.85, max(0.35, usable * 0.22))

        best_p_idx: Optional[int] = None
        best_score = float("inf")
        for p_idx, (ps, pe, mid) in enumerate(pauses):
            if p_idx in used_pause_indices:
                continue
            if mid < min_allowed or mid > max_allowed:
                continue
            dist = abs(mid - exp_t)
            if dist <= tol:
                # 停顿越长、离字数预期越近，得分越低（越优）
                pause_bonus = min(0.25, (pe - ps) * 0.5)
                score = dist - pause_bonus
                if score < best_score:
                    best_score = score
                    best_p_idx = p_idx

        if best_p_idx is not None:
            used_pause_indices.add(best_p_idx)
            cut_t = pauses[best_p_idx][2]
        else:
            cut_t = max(min_allowed, min(max_allowed, exp_t))

        chosen_cuts.append(cut_t)
        prev_t = cut_t

    bounds: List[Tuple[float, float]] = []
    pts = [win_start] + chosen_cuts + [win_end]
    for i in range(n):
        st = pts[i]
        ed = max(st + 0.2, pts[i + 1])
        bounds.append((st, ed))
    return bounds


def _align_scene_cues(scene: SceneSpec, start_index: int) -> List[SubtitleCue]:
    """优先用原生词级时间戳；无词级边界时自动检测 WAV 波形停顿将短句严丝合缝卡在换气点上。"""
    cues: List[SubtitleCue] = []
    idx = start_index

    if len(scene.word_timings) >= 2:
        # 拥有精准多词边界，直接按词级时间戳组装
        groups = _group_word_timings(scene.word_timings, max_chars=16)
        for g_idx, (st, ed, txt) in enumerate(groups):
            # 若相邻字幕间有极短间隙（<0.15s），无缝衔接减少视觉闪烁
            if g_idx + 1 < len(groups) and 0 < (groups[g_idx + 1][0] - ed) < 0.15:
                ed = groups[g_idx + 1][0]
            st = max(0.0, min(st, scene.duration_sec - 0.12))
            ed = max(st + 0.18, min(ed, scene.duration_sec - 0.04))
            hl = scene.highlight_word if (scene.highlight_word and scene.highlight_word in txt) else ""
            cues.append(SubtitleCue(index=idx, start_sec=round(st, 3), end_sec=round(ed, 3), text=txt, highlight_word=hl))
            idx += 1
        return cues

    # 若无词级边界，先尝试分析本段音频 WAV 的真实说话起止和停顿谷底（对 Gemini TTS 特别管用！）
    wav_analysis = detect_wav_speech_and_pauses(Path(scene.audio_path)) if scene.audio_path else None
    pauses: List[Tuple[float, float, float]] = []
    if wav_analysis is not None:
        win_start, win_end, pauses = wav_analysis
        win_start = max(0.0, min(win_start, scene.duration_sec - 0.4))
        win_end = max(win_start + 0.4, min(win_end, scene.duration_sec - 0.04))
    elif len(scene.word_timings) == 1:
        win_start = max(0.0, scene.word_timings[0].start_sec)
        win_end = min(scene.duration_sec - 0.04, scene.word_timings[0].end_sec)
    else:
        win_start = 0.0
        win_end = max(0.6, scene.duration_sec - 0.15)

    sentences = _split_chinese_sentences(scene.narration, max_chars=14)
    bounds = _snap_boundaries_to_pauses(sentences, win_start, win_end, pauses)

    for sent, (st, ed) in zip(sentences, bounds):
        hl = scene.highlight_word if (scene.highlight_word and scene.highlight_word in sent) else ""
        cues.append(SubtitleCue(index=idx, start_sec=round(st, 3), end_sec=round(ed, 3), text=sent, highlight_word=hl))
        idx += 1
    return cues


def build_subtitles(storyboard: Storyboard, srt_out_path: Path) -> List[SubtitleCue]:
    """为整条视频生成高精度分段与全局字幕，并导出标准 .srt 文件。"""
    all_cues: List[SubtitleCue] = []
    global_cursor = 0.0
    cue_idx = 1

    for scene in storyboard.scenes:
        local_cues = _align_scene_cues(scene, start_index=cue_idx)
        scene.subtitle_cues = local_cues
        for lc in local_cues:
            all_cues.append(
                SubtitleCue(
                    index=lc.index,
                    start_sec=round(global_cursor + lc.start_sec, 3),
                    end_sec=round(global_cursor + lc.end_sec, 3),
                    text=lc.text,
                    highlight_word=lc.highlight_word,
                )
            )
            cue_idx += 1
        global_cursor += scene.duration_sec

    _write_srt(all_cues, srt_out_path)
    return all_cues


def use_saved_subtitles(storyboard: Storyboard, out_path: Path, source: Optional[Path] = None) -> None:
    """沿用已有字幕。外部 SRT 按镜头边界分段供渲染，保留原来的全片时点。"""
    if source is None:
        cursor = 0.0
        saved = []
        for scene in storyboard.scenes:
            for cue in scene.subtitle_cues:
                saved.append(SubtitleCue(
                    len(saved) + 1, cursor + cue.start_sec, cursor + cue.end_sec, cue.text, cue.highlight_word,
                ))
            cursor += scene.duration_sec
        _write_srt(saved, out_path)
        return

    def read_time(value: str) -> float:
        hours, minutes, seconds, millis = map(int, re.split(r"[:,.]", value))
        return hours * 3600 + minutes * 60 + seconds + millis / 1000

    original = source.read_text(encoding="utf-8-sig")
    cues = []
    stamp = r"\d{2,}:\d{2}:\d{2}[,.]\d{3}"
    for block in re.split(r"\n[ \t]*\n", original.strip()):
        match = re.fullmatch(rf"\d+\s*\n({stamp})[ \t]+-->[ \t]+({stamp})[^\n]*\n(.+)", block, flags=re.DOTALL)
        if not match or not match[3].strip():
            raise ValueError(f"{source} 的第 {len(cues) + 1} 个字幕块格式不对。")
        start, end = read_time(match[1]), read_time(match[2])
        if end <= start or (cues and start < cues[-1].end_sec):
            raise ValueError(f"{source} 的第 {len(cues) + 1} 条字幕时间倒序或重叠。")
        cues.append(SubtitleCue(len(cues) + 1, start, end, match[3].strip()))

    if cues[-1].end_sec > sum(scene.duration_sec for scene in storyboard.scenes) + 0.001:
        raise ValueError("字幕末条超过分镜总时长，请使用与你的音轨对齐的 SRT。")

    cursor = 0.0
    for scene in storyboard.scenes:
        end = cursor + scene.duration_sec
        scene.subtitle_cues = [
            SubtitleCue(
                cue.index, max(0.0, cue.start_sec - cursor), min(end, cue.end_sec) - cursor, cue.text,
                scene.highlight_word if scene.highlight_word in cue.text else "",
            )
            for cue in cues if cue.end_sec > cursor + 0.000001 and cue.start_sec < end - 0.000001
        ]
        cursor = end
    out_path.write_text(original, encoding="utf-8")


def _format_srt_ts(sec: float) -> str:
    ms_total = max(0, int(round(sec * 1000)))
    hours = ms_total // 3_600_000
    ms_total %= 3_600_000
    minutes = ms_total // 60_000
    ms_total %= 60_000
    seconds = ms_total // 1000
    millis = ms_total % 1000
    return f"{hours:02d}:{minutes:02d}:{seconds:02d},{millis:03d}"


def _write_srt(cues: List[SubtitleCue], srt_path: Path) -> None:
    blocks = [
        f"{c.index}\n{_format_srt_ts(c.start_sec)} --> {_format_srt_ts(c.end_sec)}\n{c.text}\n"
        for c in cues
    ]
    srt_path.write_text("\n".join(blocks), encoding="utf-8")
