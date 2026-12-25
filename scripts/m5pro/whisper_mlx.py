#!/usr/bin/env python3
"""M5 Pro 苹果芯片原生毫秒级逐字打轴工具（优先 mlx-whisper GPU 加速，缺省回退 faster-whisper）。

输出：
1. 精确到毫秒的词/字级 JSON（供《视觉编排表》精准卡关键词出口，不卡句首）
2. 标准 SRT 字幕文件
3. 可选关键词毫秒命中列表（--keywords 割韭菜,免费,提速）
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import time
from pathlib import Path
from typing import Any, Dict, List

import numpy as np

os.environ.setdefault("HF_ENDPOINT", "https://hf-mirror.com")
os.environ.setdefault("HF_HUB_DISABLE_XET", "1")


def _fmt_srt_ts(sec: float) -> str:
    ms_total = max(0, int(round(sec * 1000)))
    h, rem = divmod(ms_total, 3_600_000)
    m, rem = divmod(rem, 60_000)
    s, ms = divmod(rem, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def transcribe_mlx(audio_path: Path, model_repo: str, language: str) -> Dict[str, Any]:
    import mlx_whisper

    t0 = time.perf_counter()
    result = mlx_whisper.transcribe(
        str(audio_path),
        path_or_hf_repo=model_repo,
        language=language or None,
        word_timestamps=True,
        condition_on_previous_text=True,
    )
    elapsed = round(time.perf_counter() - t0, 2)
    segments = []
    words = []
    for seg in result.get("segments", []):
        seg_words = []
        for w in seg.get("words", []) or []:
            item = {
                "word": str(w.get("word", "")).strip(),
                "start_sec": round(float(w.get("start", 0.0)), 3),
                "end_sec": round(float(w.get("end", 0.0)), 3),
                "start_ms": int(round(float(w.get("start", 0.0)) * 1000)),
                "end_ms": int(round(float(w.get("end", 0.0)) * 1000)),
            }
            if item["word"]:
                seg_words.append(item)
                words.append(item)
        segments.append(
            {
                "text": str(seg.get("text", "")).strip(),
                "start_sec": round(float(seg.get("start", 0.0)), 3),
                "end_sec": round(float(seg.get("end", 0.0)), 3),
                "start_ms": int(round(float(seg.get("start", 0.0)) * 1000)),
                "end_ms": int(round(float(seg.get("end", 0.0)) * 1000)),
                "words": seg_words,
            }
        )
    return {
        "backend": "mlx-whisper (Apple Silicon Metal GPU)",
        "model": model_repo,
        "language": result.get("language", language),
        "elapsed_sec": elapsed,
        "full_text": str(result.get("text", "")).strip(),
        "segments": segments,
        "words": words,
    }


def _decode_audio_16k_mono(media_path: Path) -> np.ndarray:
    """用本机 ffmpeg 统一解码成 16kHz 单声道 float32，绕过 PyAV 19 与 faster-whisper 的兼容 bug。"""
    cmd = [
        "ffmpeg",
        "-v",
        "error",
        "-i",
        str(media_path),
        "-ac",
        "1",
        "-ar",
        "16000",
        "-f",
        "f32le",
        "-",
    ]
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32)


def transcribe_faster_whisper(audio_path: Path, model_size: str, language: str) -> Dict[str, Any]:
    from faster_whisper import WhisperModel

    t0 = time.perf_counter()
    audio_np = _decode_audio_16k_mono(audio_path)
    model = WhisperModel(model_size, device="cpu", compute_type="int8")
    segs_iter, info = model.transcribe(
        audio_np,
        language=language or None,
        word_timestamps=True,
        vad_filter=True,
    )
    segments = []
    words = []
    texts = []
    for seg in segs_iter:
        seg_words = []
        for w in seg.words or []:
            item = {
                "word": str(w.word).strip(),
                "start_sec": round(float(w.start), 3),
                "end_sec": round(float(w.end), 3),
                "start_ms": int(round(float(w.start) * 1000)),
                "end_ms": int(round(float(w.end) * 1000)),
            }
            if item["word"]:
                seg_words.append(item)
                words.append(item)
        t = seg.text.strip()
        texts.append(t)
        segments.append(
            {
                "text": t,
                "start_sec": round(float(seg.start), 3),
                "end_sec": round(float(seg.end), 3),
                "start_ms": int(round(float(seg.start) * 1000)),
                "end_ms": int(round(float(seg.end) * 1000)),
                "words": seg_words,
            }
        )
    return {
        "backend": "faster-whisper (CPU int8 fallback)",
        "model": model_size,
        "language": getattr(info, "language", language),
        "elapsed_sec": round(time.perf_counter() - t0, 2),
        "full_text": "".join(texts),
        "segments": segments,
        "words": words,
    }


def find_keyword_anchors(words: List[Dict[str, Any]], keywords: List[str]) -> List[Dict[str, Any]]:
    """按连续词/字拼接匹配关键词精确出口毫秒，避免切镜/弹字早一拍。"""
    anchors = []
    joined = ""
    char_to_word: List[int] = []
    for idx, w in enumerate(words):
        token = w["word"]
        for _ in token:
            char_to_word.append(idx)
        joined += token

    for kw in keywords:
        kw_clean = kw.strip()
        if not kw_clean:
            continue
        pos = 0
        while True:
            found = joined.find(kw_clean, pos)
            if found == -1:
                break
            start_idx = char_to_word[found]
            end_idx = char_to_word[min(len(char_to_word) - 1, found + len(kw_clean) - 1)]
            anchors.append(
                {
                    "keyword": kw_clean,
                    "start_sec": words[start_idx]["start_sec"],
                    "end_sec": words[end_idx]["end_sec"],
                    "start_ms": words[start_idx]["start_ms"],
                    "end_ms": words[end_idx]["end_ms"],
                }
            )
            pos = found + len(kw_clean)
    return anchors


def write_srt(segments: List[Dict[str, Any]], out_srt: Path) -> None:
    lines: List[str] = []
    for i, seg in enumerate(segments, 1):
        lines.append(str(i))
        lines.append(f"{_fmt_srt_ts(seg['start_sec'])} --> {_fmt_srt_ts(seg['end_sec'])}")
        lines.append(seg["text"])
        lines.append("")
    out_srt.parent.mkdir(parents=True, exist_ok=True)
    out_srt.write_text("\n".join(lines), encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description="M5 Pro 苹果 GPU 毫秒级逐字打轴工具")
    parser.add_argument("media", type=Path, help="输入音频或口播视频路径")
    parser.add_argument("--out-json", type=Path, required=True, help="输出词级毫秒 JSON")
    parser.add_argument("--out-srt", type=Path, default=None, help="可选输出 SRT 字幕")
    parser.add_argument("--lang", default="zh", help="语言代码（默认 zh）")
    parser.add_argument(
        "--mlx-model",
        default="mlx-community/whisper-large-v3-turbo",
        help="mlx-whisper HuggingFace 仓库（M5 Pro 64GB 推荐 large-v3-turbo）",
    )
    parser.add_argument("--fallback-model", default="small", help="回退 faster-whisper 时的模型大小或本地目录")
    parser.add_argument("--prefer-local", action="store_true", help="优先直接用本地已缓存的 faster-whisper 目录（零联网秒出）")
    parser.add_argument("--keywords", default="", help="逗号分隔的卡点关键词，自动输出精确触发毫秒")
    args = parser.parse_args()

    local_default = Path(__file__).resolve().parents[2] / "assets" / "models" / "faster-whisper-small"
    if args.prefer_local or (Path(args.fallback_model).exists()):
        model_ref = args.fallback_model if Path(args.fallback_model).exists() else str(local_default)
        data = transcribe_faster_whisper(args.media, model_ref, args.lang)
    else:
        try:
            data = transcribe_mlx(args.media, args.mlx_model, args.lang)
        except Exception:
            model_ref = str(local_default) if local_default.exists() else args.fallback_model
            data = transcribe_faster_whisper(args.media, model_ref, args.lang)

    if args.keywords:
        kws = [k.strip() for k in args.keywords.split(",") if k.strip()]
        data["keyword_anchors"] = find_keyword_anchors(data["words"], kws)

    args.out_json.parent.mkdir(parents=True, exist_ok=True)
    args.out_json.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    if args.out_srt:
        write_srt(data["segments"], args.out_srt)

    summary = {
        "backend": data["backend"],
        "elapsed_sec": data["elapsed_sec"],
        "segments_count": len(data["segments"]),
        "words_count": len(data["words"]),
        "out_json": str(args.out_json.resolve()),
        "out_srt": str(args.out_srt.resolve()) if args.out_srt else None,
        "keyword_anchors": data.get("keyword_anchors", []),
    }
    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
