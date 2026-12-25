#!/usr/bin/env python3
"""第一版端到端本地模拟验收脚本：验收 8 镜快切、免费神经语音、转场音效、小红书安全区自检图、证据锁与 X 主帖禁外链。"""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

from PIL import Image

REPO_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO_ROOT / "src"))

from studio.models import TopicInput  # noqa: E402
from studio.pipeline import enqueue_colab_batch, run_end_to_end  # noqa: E402
from studio.publisher import publish_dry_run_guard  # noqa: E402


def probe_streams(mp4_path: Path) -> dict:
    out = subprocess.check_output(
        [
            "ffprobe", "-v", "error",
            "-show_entries", "stream=codec_type,codec_name,width,height,r_frame_rate:format=duration,size",
            "-of", "json", str(mp4_path),
        ],
        text=True,
    )
    return json.loads(out)


def verify_video(mp4_path: Path, expected_w: int, expected_h: int) -> dict:
    assert mp4_path.exists(), f"成片文件不存在: {mp4_path}"
    info = probe_streams(mp4_path)
    streams = info.get("streams", [])
    v_streams = [s for s in streams if s.get("codec_type") == "video"]
    a_streams = [s for s in streams if s.get("codec_type") == "audio"]
    assert len(v_streams) == 1, f"视频流异常: {mp4_path}"
    assert len(a_streams) == 1, f"音频流缺失: {mp4_path}"
    assert int(v_streams[0]["width"]) == expected_w
    assert int(v_streams[0]["height"]) == expected_h
    dur = float(info["format"]["duration"])
    size_bytes = int(info["format"]["size"])
    assert dur >= 25.0, f"时长异常偏短: {dur}s"
    assert size_bytes > 200_000, f"体积异常过小: {size_bytes}"
    return {"duration": round(dur, 2), "size_kb": round(size_bytes / 1024, 1)}


def main() -> int:
    print("▶ [1/4] 正在运行第一版全流程渲染（8镜快切 + 自然神经语音 + 转场音效 + 小红书安全区）...")
    topic = TopicInput(
        topic="Google Ultra + Orca Bot 中文科技视频流水线",
        url="https://github.com/example/ai-video-studio",
        notes="第一版全流程验收：8镜快切 + 词级字幕 + 转场微音效 + 安全区防遮挡",
        job_id="mock-v1-final",
        mood="tech_review",
        tags=["ai", "agent", "tech_review"],
    )
    res = run_end_to_end(topic_input=topic, mode="mock")

    print("▶ [2/4] 正在逐项验收音视频、封面、安全区自检图、证据锁与 X 主帖防降权...")
    xhs_stats = verify_video(Path(res.xhs_video_path), 1080, 1920)
    x_stats = verify_video(Path(res.x_video_path), 1920, 1080)

    with Image.open(res.xhs_cover_path) as im:
        assert im.size == (1080, 1440), f"封面尺寸不符: {im.size}"
    with Image.open(res.safezone_audit_path) as im:
        assert im.size == (1080, 1920), f"安全区验收图尺寸不符: {im.size}"

    bundle = json.loads(Path(res.publish_bundle_path).read_text(encoding="utf-8"))
    assert bundle["scene_count"] == 8
    assert bundle["safety_gate"]["auto_published"] is False
    assert bundle["safety_gate"]["x_main_post_has_url"] is False, "X 主推文违规包含外链！"
    assert len(bundle["evidence"]) >= 2, "事实证据锁缺失"
    assert Path(res.state_path).exists(), "单任务状态机 state.json 缺失"

    print("▶ [3/4] 正在验收 Colab 8 镜任务打包与保鲜期状态机...")
    manifest_path = enqueue_colab_batch(topic_input=topic, mode="mock", upload_to_drive=False)
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    assert len(manifest["voice_task"]["segments"]) == 8

    print("▶ [4/4] 正在验收防误发安全总闸...")
    assert "安全拦截" in publish_dry_run_guard("xiaohongshu", Path(res.publish_bundle_path), confirm_publish=False)

    print("\n✅ 第一版全部端到端验收通过！")
    print(f"  - 小红书竖屏 9:16     : {res.xhs_video_path} ({xhs_stats['duration']}s, {xhs_stats['size_kb']} KB)")
    print(f"  - 小红书封面 3:4      : {res.xhs_cover_path} (1080x1440)")
    print(f"  - 小红书安全区自检图  : {res.safezone_audit_path} (1080x1920)")
    print(f"  - X 横屏    16:9      : {res.x_video_path} ({x_stats['duration']}s, {x_stats['size_kb']} KB)")
    print(f"  - 完整字幕文件        : {res.srt_path}")
    print(f"  - 审片卡片            : {res.review_card_path}")
    print(f"  - 单任务状态机        : {res.state_path}")
    print(f"  - Colab 任务包        : {manifest_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
