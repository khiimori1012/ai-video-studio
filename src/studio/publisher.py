"""审片卡片与安全发布总闸：带出事实证据锁、小红书 AI 辅助声明提醒与防误发拦截。"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict

from studio.models import RenderResult, Storyboard


def write_review_and_publish_bundle(
    storyboard: Storyboard,
    result: RenderResult,
    out_dir: Path,
    cfg: Dict[str, Any],
) -> None:
    bundle_path = out_dir / "publish_bundle.json"
    review_path = out_dir / "review_card.md"

    bundle: Dict[str, Any] = {
        "job_id": storyboard.job_id,
        "mode": result.mode,
        "created_at": storyboard.created_at,
        "topic": storyboard.topic,
        "source_url": storyboard.source_url,
        "duration_sec": round(result.total_duration_sec, 2),
        "scene_count": len(storyboard.scenes),
        "vault_assets_used": result.vault_assets_used,
        "safety_gate": {
            "auto_published": False,
            "requires_human_confirmation": True,
            "x_main_post_has_url": "http://" in storyboard.copy.x_post or "https://" in storyboard.copy.x_post,
            "xhs_ai_disclosure_note": storyboard.copy.xhs_ai_disclosure_note,
        },
        "evidence": [
            {
                "claim": e.claim,
                "source_quote": e.source_quote,
                "source_url": e.source_url,
                "verified_status": e.verified_status,
            }
            for e in storyboard.evidence
        ],
        "xiaohongshu": {
            "video_path": result.xhs_video_path,
            "preview_path": result.xhs_preview_path,
            "cover_path": result.xhs_cover_path,
            "safezone_audit_path": result.safezone_audit_path,
            "titles": storyboard.copy.xhs_titles,
            "body": storyboard.copy.xhs_body,
            "tags": storyboard.copy.xhs_tags,
            "publish_mode": cfg.get("platforms", {}).get("xiaohongshu", {}).get("publish_mode", "bundle_only"),
        },
        "x": {
            "video_path": result.x_video_path,
            "preview_path": result.x_preview_path,
            "post": storyboard.copy.x_post,
            "thread": storyboard.copy.x_thread,
            "publish_mode": cfg.get("platforms", {}).get("x", {}).get("publish_mode", "bundle_only"),
        },
        "google_flow_bonus_prompts": storyboard.flow_bonus_prompts,
    }
    bundle_path.write_text(json.dumps(bundle, ensure_ascii=False, indent=2), encoding="utf-8")

    titles_md = "\n".join(f"  {i+1}. {t}" for i, t in enumerate(storyboard.copy.xhs_titles))
    tags_md = " ".join(storyboard.copy.xhs_tags)
    thread_md = "\n".join(f"  - {item}" for item in storyboard.copy.x_thread) or "  - （无补充串推）"
    evidence_md = (
        "\n".join(
            f"  - **{e.claim}**（状态：`{e.verified_status}`）\n    > 依据：{e.source_quote}"
            for e in storyboard.evidence
        )
        if storyboard.evidence
        else "  - ⚠️ 未附事实证据项，请人工复核文案中全部数字！"
    )
    flow_md = (
        "\n".join(f"  - {p}" for p in storyboard.flow_bonus_prompts)
        if storyboard.flow_bonus_prompts
        else "  - （本期未附带额外 Flow 囤货提示词）"
    )
    vault_str = ", ".join(result.vault_assets_used) if result.vault_assets_used else "无（使用动态卡片/合成兜底）"

    review_md = f"""# 审片卡片｜{storyboard.topic}

- **任务编号**：`{storyboard.job_id}`
- **运行模式**：`{result.mode}`（当前仅生成本地成品，**尚未对外发布**）
- **节奏与时长**：{len(storyboard.scenes)} 镜快切，总时长 {result.total_duration_sec:.1f} 秒
- **命中的 Flow 免费素材**：{vault_str}
- **完整字幕**：`{result.srt_path}`
- **任务状态机**：`{result.state_path}`

---

## 一、事实证据核对（防 AI 编造参数翻车）
{evidence_md}

---

## 二、小红书套装（9:16 竖屏含安全区 + 3:4 封面）
- **竖屏成片**：`{result.xhs_video_path}`
- **竖屏手机预览**：`{result.xhs_preview_path}`
- **爆款封面**：`{result.xhs_cover_path}`
- **安全区防遮挡自检图**：`{result.safezone_audit_path}`
- **合规提醒**：{storyboard.copy.xhs_ai_disclosure_note}
- **备选标题（3选1）**：
{titles_md}
- **标签**：{tags_md}

### 小红书正文
{storyboard.copy.xhs_body}

---

## 三、X（原 Twitter）套装（16:9 横屏 · 主推文已确认无外链）
- **横屏成片**：`{result.x_video_path}`
- **横屏手机预览**：`{result.x_preview_path}`

### 主推文（零外链防降权）
{storyboard.copy.x_post}

### 跟帖串推（外链放在第 1 条）
{thread_md}

---

## 四、可选的 Flow 素材提示词（刷完直接拖进 `assets/flow_inbox/`）
{flow_md}

---

## 发布前检查
- 核对画面、字幕、证据和素材授权，修改有误的镜头。
- 确认无误后，由使用者自行决定是否发布。请勿公开包含本机路径的审片记录。
"""
    review_path.write_text(review_md, encoding="utf-8")
    result.publish_bundle_path = str(bundle_path)
    result.review_card_path = str(review_path)


def publish_dry_run_guard(platform: str, bundle_path: Path, confirm_publish: bool = False) -> str:
    """发布动作总闸：未显式传入 confirm_publish=True 时绝不触碰任何外部平台账号。"""
    if not bundle_path.exists():
        raise FileNotFoundError(f"未找到发布包文件: {bundle_path}")
    if not confirm_publish:
        return f"[安全拦截] 当前为预演模式，未向 {platform} 发起任何发布请求。核对 {bundle_path} 无误后再人工确认。"
    raise NotImplementedError(
        f"本项目只生成本地审片包，尚未接入 {platform} 的实际发布功能。"
    )
