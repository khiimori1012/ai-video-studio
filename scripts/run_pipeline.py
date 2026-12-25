#!/usr/bin/env python3
"""统一命令行入口（v1.0）：供用户手工调用，也供 V1/V2/V3 三只 Orca Bot 直接执行。"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path
from typing import List, Optional

REPO_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO_ROOT / "src"))

from studio.config import get_minimax_api_key  # noqa: E402
from studio.models import RenderResult, TopicInput  # noqa: E402
from studio.phone_preview import PREVIEW_FORMATS, write_phone_previews  # noqa: E402
from studio.pipeline import (  # noqa: E402
    check_colab_done_jobs,
    check_colab_sla_expired,
    enqueue_colab_batch,
    get_minimax_video_quota_report,
    harvest_minimax_bonus_video,
    prepare_script_and_flow_prompts,
    run_end_to_end,
    run_flow_inbox_ingest,
    run_local_render,
)
from studio.providers.minimax_video import _sanitize_secret  # noqa: E402
from studio.state_store import record_qa_rejection  # noqa: E402


def parse_args(argv: Optional[List[str]] = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="AI 科技热点与工具测评 - 自动化中文视频流水线（小红书 + X · v1.0）"
    )
    parser.add_argument(
        "--mode",
        choices=["mock", "fast", "colab_enqueue", "colab_gpu"],
        default="mock",
        help="运行模式：mock(本地模拟) | fast(谷歌官方API极速通道) | colab_enqueue(丢进Colab批处理) | colab_gpu(回收Colab素材渲染)",
    )
    parser.add_argument("--topic", default="", help="视频主题")
    parser.add_argument("--url", default="", help="来源网址或 GitHub 链接")
    parser.add_argument("--notes", default="", help="补充实测要点或原文摘录")
    parser.add_argument("--mood", default="tech_review", choices=["breaking", "tech_review", "warning", "tips"], help="视频情绪风格（用于匹配 Flow 音乐库）")
    parser.add_argument("--tags", default="", help="逗号分隔的视觉标签，如 chip,code,agent")
    parser.add_argument("--screenshot", action="append", default=[], help="真实网页截图路径（可多次传入）")
    parser.add_argument("--job-id", default="", help="可选：自定义任务编号")
    parser.add_argument("--config", default="", help="可选：自定义 YAML 配置路径")
    parser.add_argument("--colab-assets-dir", default="", help="可选：Colab 回传素材目录")
    parser.add_argument("--upload-drive", action="store_true", help="在 colab_enqueue 模式下同步上传到 Google Drive")
    parser.add_argument(
        "--voice-provider",
        choices=["edge_tts", "gemini_tts", "colab_fish_speech", "mock_macos_say"],
        default="",
        help="可选：临时指定口播语音引擎",
    )
    parser.add_argument("--voice-name", default="", help="可选：Edge-TTS 中文声线名")
    parser.add_argument("--renderer", choices=["remotion", "ffmpeg_pillow"], default="", help="渲染引擎：默认 remotion（电影级MG动效）")
    parser.add_argument("--style", choices=["warm_magazine", "tech_card", "cinema_v2"], default="", help="统一使用暖白杂志风，兼容旧参数名")
    parser.add_argument("--script-only", action="store_true", help="只先生成剧本与证据锁（方便去 Flow/Flow Music 网页端刷真素材后再合成）")
    parser.add_argument("--from-storyboard", default="", help="直接加载已有 storyboard.json 跳过写稿，结合刚拖入的 Flow 素材直接渲染")
    parser.add_argument("--prefer-minimax-video", action="store_true", help="兼容旧命令，镜头素材现由分镜指定")
    parser.add_argument("--local-audio", type=Path, help="直接使用已对齐的本地总音轨合成")
    parser.add_argument("--local-subtitles", type=Path, help="直接使用已有 SRT 字幕")
    parser.add_argument("--local-output", type=Path, help="离线合成输出目录")
    parser.add_argument("--preview-from", type=Path, help="仅为指定目录里的双画幅成片补手机预览")
    parser.add_argument("--preview-output", type=Path, help="补预览时指定输出目录，默认放在原片旁")

    # 运营与巡检子动作（供 Orca Bot 定时/预检调用）
    parser.add_argument("--ingest-flow-inbox", action="store_true", help="扫描 assets/flow_inbox/ 傻瓜收件箱自动分拣入库")
    parser.add_argument("--minimax-video-status", action="store_true", help="查看今日 MiniMax 每日赠送 3 条视频剩余额度（仅只读查询）")
    parser.add_argument("--live", action="store_true", help="搭配 --minimax-video-status 使用：联网核对服务端真实日/周剩余额度")
    parser.add_argument("--harvest-minimax-video", action="store_true", help="用 MiniMax 今日赠送视频额度生成 1 条 1080P 无水印镜头并自动入库")
    parser.add_argument("--video-prompt", default="", help="搭配 --harvest-minimax-video 使用的英文/中文镜头描述")
    parser.add_argument("--first-frame", default="", help="搭配 --harvest-minimax-video 使用：首帧图本地路径或 http(s):// 公网链接（图生视频）")
    parser.add_argument("--out-file", type=Path, default=None, help="搭配 --harvest-minimax-video 使用：直接将成片 MP4 落盘到指定路径")
    parser.add_argument("--no-vault", action="store_true", help="搭配 --harvest-minimax-video 使用：跳过写入 assets/flow_inbox 与 assets/flow_vault")
    parser.add_argument("--no-prompt-optimizer", action="store_true", help="搭配 --harvest-minimax-video 使用：关闭 MiniMax 提示词改写，严格按原指令执行")
    parser.add_argument("--check-colab-done", action="store_true", help="供 Orca --precheck 使用：有新 Colab 完成任务返回 0，否则 1")
    parser.add_argument("--check-colab-sla", action="store_true", help="巡检超过保鲜期（默认4小时）未完成的 Colab 急单")
    parser.add_argument("--qa-reject-state", default="", help="供 V3 审片发布官打回 V2 时记录返工次数并触发 2 轮熔断")
    parser.add_argument("--qa-reject-reason", default="画面或事实核验未通过", help="打回原因说明")
    parser.add_argument("--json", action="store_true", help="以 JSON 格式输出结果")
    args = parser.parse_args(argv)
    local = args.local_audio or args.local_subtitles or args.local_output
    if local and (not args.from_storyboard or not args.local_audio or not args.local_output):
        parser.error("离线合成请同时指定 --from-storyboard、--local-audio 和 --local-output")
    if args.preview_output and not args.preview_from:
        parser.error("--preview-output 需要搭配 --preview-from")
    if local and args.preview_from:
        parser.error("离线合成会自动生成预览，请单独使用 --preview-from 给已有成片补预览")
    if args.live and not args.minimax_video_status:
        parser.error("--live 仅支持搭配 --minimax-video-status 使用")
    if args.first_frame and not args.harvest_minimax_video:
        parser.error("--first-frame 仅支持搭配 --harvest-minimax-video 使用")
    if args.out_file is not None and not args.harvest_minimax_video:
        parser.error("--out-file 仅支持搭配 --harvest-minimax-video 使用")
    if args.no_vault and not args.harvest_minimax_video:
        parser.error("--no-vault 仅支持搭配 --harvest-minimax-video 使用")
    if args.no_prompt_optimizer and not args.harvest_minimax_video:
        parser.error("--no-prompt-optimizer 仅支持搭配 --harvest-minimax-video 使用")
    return args


def main() -> int:
    args = parse_args()
    cfg_path = Path(args.config) if args.config else None

    if args.preview_from:
        sources = {key: args.preview_from / name for key, (name, _, _) in PREVIEW_FORMATS.items()}
        try:
            outputs = write_phone_previews(sources, args.preview_output or args.preview_from)
        except (OSError, ValueError, RuntimeError, subprocess.CalledProcessError) as error:
            print(error, file=sys.stderr)
            return 1
        if args.json:
            print(json.dumps({key: str(path) for key, path in outputs.items()}, ensure_ascii=False, indent=2))
        else:
            for path in outputs.values():
                print(f"{path}（{path.stat().st_size:,} 字节）")
        return 0

    if args.local_audio:
        try:
            result = run_local_render(
                storyboard_file=Path(args.from_storyboard), audio=args.local_audio,
                out_dir=args.local_output, subtitles=args.local_subtitles, config_path=cfg_path,
                renderer_override=args.renderer or None, job_id=args.job_id,
            )
        except (OSError, ValueError, RuntimeError, subprocess.CalledProcessError) as error:
            print(error, file=sys.stderr)
            return 1
        print_result(result, args.json)
        return 0

    if args.ingest_flow_inbox:
        summary = run_flow_inbox_ingest(config_path=cfg_path)
        print(json.dumps(summary, ensure_ascii=False, indent=2) if args.json else f"Flow 收件箱整理完成：{summary}")
        return 0

    if args.minimax_video_status:
        report = get_minimax_video_quota_report(config_path=cfg_path, check_remote=args.live)
        print(json.dumps(report, ensure_ascii=False, indent=2) if args.json else f"MiniMax 每日赠送视频额度：{report}")
        return 0

    if args.harvest_minimax_video:
        prompt = (args.video_prompt or args.topic).strip()
        if not prompt:
            print("错误：使用 --harvest-minimax-video 时请通过 --video-prompt 传入镜头描述。", file=sys.stderr)
            return 2
        tags_list = [t.strip() for t in args.tags.split(",") if t.strip()]
        first_frame = args.first_frame if args.first_frame != "" else None
        try:
            res = harvest_minimax_bonus_video(
                prompt=prompt,
                tags=tags_list,
                config_path=cfg_path,
                first_frame_image=first_frame,
                output_path=args.out_file,
                prompt_optimizer=not args.no_prompt_optimizer,
                ingest_to_vault=not args.no_vault,
            )
        except (FileNotFoundError, ValueError) as exc:
            err_msg = _sanitize_secret(str(exc), get_minimax_api_key())
            print(f"错误：首帧图或参数校验未通过：{err_msg}", file=sys.stderr)
            return 2
        except RuntimeError as exc:
            err_msg = _sanitize_secret(str(exc), get_minimax_api_key())
            print(f"错误：MiniMax 视频生成失败：{err_msg}", file=sys.stderr)
            return 1
        print(json.dumps(res, ensure_ascii=False, indent=2) if args.json else f"MiniMax 赠送视频囤货结果：{res}")
        return 0 if res.get("status") == "harvested" else 1

    if args.check_colab_done:
        return check_colab_done_jobs(config_path=cfg_path)

    if args.check_colab_sla:
        expired = check_colab_sla_expired(config_path=cfg_path)
        if args.json:
            print(json.dumps({"expired_count": len(expired), "jobs": expired}, ensure_ascii=False, indent=2))
        elif expired:
            print(f"发现 {len(expired)} 个超时等待 Colab 的急单，建议一键切 --mode fast：")
            for item in expired:
                print(f"  - {item['job_id']}（已等 {item['elapsed_hours']}h / 阈值 {item['sla_hours']}h）：{item['topic']}")
        else:
            print("当前没有超过保鲜期的 Colab 等待任务。")
        return 0 if expired else 1

    if args.qa_reject_state:
        updated = record_qa_rejection(Path(args.qa_reject_state), args.qa_reject_reason)
        print(json.dumps(updated, ensure_ascii=False, indent=2))
        return 0

    if not args.topic and not args.from_storyboard:
        print("错误：请通过 --topic 传入视频主题，或通过 --from-storyboard 指定已有分镜文件。", file=sys.stderr)
        return 2

    tags = [t.strip() for t in args.tags.split(",") if t.strip()]
    topic_input = TopicInput(
        topic=args.topic or "from-storyboard",
        url=args.url,
        notes=args.notes,
        screenshots=args.screenshot,
        job_id=args.job_id,
        mood=args.mood,
        tags=tags,
    )

    if args.script_only:
        sb, sb_path = prepare_script_and_flow_prompts(topic_input=topic_input, mode=args.mode, config_path=cfg_path)
        payload = {"status": "script_ready", "job_id": sb.job_id, "storyboard_path": str(sb_path), "scene_count": len(sb.scenes)}
        print(json.dumps(payload, ensure_ascii=False, indent=2) if args.json else f"剧本与证据锁已生成：{sb_path}")
        return 0

    if args.mode == "colab_enqueue":
        manifest = enqueue_colab_batch(
            topic_input=topic_input,
            mode="mock" if not args.upload_drive else "fast",
            upload_to_drive=args.upload_drive,
            config_path=cfg_path,
        )
        payload = {"status": "enqueued", "manifest_path": str(manifest)}
        print(json.dumps(payload, ensure_ascii=False, indent=2) if args.json else f"已生成 Colab 批处理任务包：{manifest}")
        return 0

    colab_dir = Path(args.colab_assets_dir) if args.colab_assets_dir else None
    sb_file = Path(args.from_storyboard) if args.from_storyboard else None
    result = run_end_to_end(
        topic_input=topic_input,
        mode=args.mode,
        config_path=cfg_path,
        colab_assets_dir=colab_dir,
        voice_provider_override=args.voice_provider or None,
        edge_voice_override=args.voice_name or None,
        renderer_override=args.renderer or None,
        storyboard_file=sb_file,
        prefer_minimax_video=args.prefer_minimax_video,
        visual_style_override=args.style or None,
    )

    print_result(result, args.json)
    return 0


def print_result(result: RenderResult, as_json: bool) -> None:
    if as_json:
        print(json.dumps(result.to_dict(), ensure_ascii=False, indent=2))
    else:
        print("=" * 64)
        print(f"成片渲染完成！任务编号：{result.job_id}（时长 {result.total_duration_sec:.1f} 秒）")
        print(f"  小红书竖屏 (9:16)     ：{result.xhs_video_path}")
        print(f"  小红书手机预览        ：{result.xhs_preview_path}")
        print(f"  小红书封面 (3:4)      ：{result.xhs_cover_path}")
        print(f"  小红书安全区自检图    ：{result.safezone_audit_path}")
        print(f"  X 横屏    (16:9)      ：{result.x_video_path}")
        print(f"  X 手机预览            ：{result.x_preview_path}")
        print(f"  审片卡片              ：{result.review_card_path}")
        print(f"  单任务状态机          ：{result.state_path}")
        print("=" * 64)


if __name__ == "__main__":
    raise SystemExit(main())
