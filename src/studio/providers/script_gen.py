"""文案与快节奏分镜生成模块：8 镜快切（4~7秒/镜）+ 强制事实证据锁 + X 主推文绝不塞外链。"""

from __future__ import annotations

import datetime as dt
import json
import os
import re
from typing import Any, Dict, List

from studio.config import get_google_api_key
from studio.models import EvidenceItem, PlatformCopy, SceneSpec, Storyboard, TopicInput


def _make_job_id(topic: str, explicit_id: str = "") -> str:
    if explicit_id:
        return explicit_id
    stamp = dt.datetime.now().strftime("%Y%m%d-%H%M%S")
    slug = re.sub(r"[^0-9A-Za-z\u4e00-\u9fff]+", "-", topic).strip("-")[:18] or "video"
    return f"{stamp}-{slug}"


def _smart_short_title(topic: str, max_len: int = 22) -> str:
    """按词边界友好截断标题，避免把英文单词劈成半截。"""
    text = topic.strip()
    if len(text) <= max_len:
        return text
    cut = text[:max_len]
    if text[max_len - 1].isascii() and text[max_len - 1].isalpha() and text[max_len].isascii() and text[max_len].isalpha():
        m = re.search(r"^(.*[^A-Za-z0-9])[A-Za-z0-9]+$", cut)
        if m and len(m.group(1).strip()) >= 6:
            cut = m.group(1)
    return cut.strip(" +-·—，,")


def _enforce_x_no_main_url(x_post: str, x_thread: List[str], source_url: str) -> tuple:
    """X 防降权铁律：主推文严禁出现外链，若误带外链则自动剥离并补到第 1 条串推。"""
    url_re = re.compile(r"https?://\S+")
    found = url_re.findall(x_post)
    clean_post = re.sub(r"\n?[^\n]*https?://\S+[^\n]*", "", x_post).strip()
    thread = list(x_thread)
    target_url = source_url or (found[0] if found else "")
    if target_url and not any(target_url in t for t in thread):
        thread.insert(0, f"🔗 原文 / 开源项目直达：{target_url}")
    return clean_post, thread


def generate_storyboard(topic_input: TopicInput, cfg: Dict[str, Any]) -> Storyboard:
    provider = cfg.get("script", {}).get("provider", "mock")
    if provider == "mock":
        sb = _generate_mock_storyboard(topic_input, cfg)
    elif provider == "gemini":
        sb = _generate_gemini_storyboard(topic_input, cfg)
    else:
        raise ValueError(f"不支持的文案生成引擎: {provider}")

    if cfg.get("platforms", {}).get("x", {}).get("strip_url_from_main_post", True):
        sb.copy.x_post, sb.copy.x_thread = _enforce_x_no_main_url(
            sb.copy.x_post, sb.copy.x_thread, sb.source_url
        )
    return sb


def _generate_mock_storyboard(topic_input: TopicInput, cfg: Dict[str, Any]) -> Storyboard:
    """纯本地模拟：8 镜快切（每镜 4~7 秒），含真实截图位、对比卡、全屏金句卡与事实证据锁。"""
    job_id = _make_job_id(topic_input.topic, topic_input.job_id)
    now_str = dt.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    topic = topic_input.topic.strip()
    short_title = _smart_short_title(topic, max_len=24)
    source_url = topic_input.url or "https://github.com/example/ai-video-studio"
    shot_0 = topic_input.screenshots[0] if len(topic_input.screenshots) > 0 else ""
    shot_1 = topic_input.screenshots[1] if len(topic_input.screenshots) > 1 else shot_0

    scenes: List[SceneSpec] = [
        SceneSpec(
            scene_id="01_hook",
            kind="hook_video",
            badge="01 · 开场钩子",
            headline=f"{short_title} 真能零额外花钱？",
            narration="先别急着买云端剪辑会员。今天实测这套纯中文自动视频流水线。",
            highlight_word="自动视频流水线",
            sfx_type="whoosh",
            subpoints=[
                "小红书 9:16 + X 16:9 一键双出",
                "全程纯声音口播，4~6 秒快节奏切镜",
            ],
            visual_prompt=(
                "Realistic technology workspace in warm daylight, warm-white surfaces, graphite equipment, "
                "a restrained blue accent, calm editorial framing, slow camera movement, 4K, no text"
            ),
        ),
        SceneSpec(
            scene_id="02_pain",
            kind="quote_card",
            badge="02 · 核心痛点",
            headline="全片烧 AI 视频，100 美金只够半个月",
            narration="很多人一上来就拿 AI 硬生 60 秒全片，不仅画面飘，算完账每天还出不了一条。",
            highlight_word="每天还出不了一条",
            sfx_type="pop",
            subpoints=["60 秒全烧视频接口 ≈ 5~7 美元/篇"],
        ),
        SceneSpec(
            scene_id="03_demo_1",
            kind="screenshot_demo",
            badge="03 · 实拍拆解",
            headline="丢个链接，机器人自己去官网截高清图",
            narration="科技测评最吃香的其实是真界面。机器人直接用内置浏览器去官网和仓库抓图。",
            highlight_word="内置浏览器",
            sfx_type="whoosh",
            subpoints=[
                f"抓取源：{source_url}",
                "真实界面 + 荧光标注，比乱飘的 AI 科幻画面更涨粉",
            ],
            screenshot_path=shot_0,
        ),
        SceneSpec(
            scene_id="04_demo_2",
            kind="screenshot_demo",
            badge="04 · 素材管理",
            headline="把已有素材整理成可复用的素材库",
            narration="把片头、封面和配乐放进同一个目录，导入时自动分类，再按使用间隔轮换。",
            highlight_word="自动分类",
            sfx_type="pop",
            subpoints=[
                "视频、封面、音乐分开存放",
                "可分别设置三类素材的复用间隔",
            ],
            screenshot_path=shot_1,
        ),
        SceneSpec(
            scene_id="05_compare",
            kind="comparison_card",
            badge="05 · 实测对比",
            headline="手工剪 2 小时 vs 流水线 5 分钟",
            narration="同样一条一分钟测评，以前录口播对字幕剪横竖两版要两小时，现在五分钟自动齐活。",
            highlight_word="五分钟自动齐活",
            sfx_type="whoosh",
            comparison_left_title="传统手工剪辑",
            comparison_left_items=[
                "找素材、录口播、调字幕耗时 2 小时",
                "小红书竖屏与 X 横屏得重复剪两遍",
                "音乐容易踩版权坑，封面还得另做",
            ],
            comparison_right_title="自动化流水线",
            comparison_right_items=[
                "词级精准字幕 + 人声自动压低配乐",
                "内置小红书防遮挡安全区，绝不挡字",
                "一键同步导出双画幅成片与封面",
            ],
            metric_highlight="制作耗时直降 85% · 额外成本趋近于 $0",
        ),
        SceneSpec(
            scene_id="06_quote",
            kind="quote_card",
            badge="06 · 关键护栏",
            headline="事实必带出处，绝不让 AI 瞎编参数",
            narration="我们还给文案加了事实证据锁，每个价格和参数必须带原网页摘录，审片机器人抽帧把关。",
            highlight_word="事实证据锁",
            sfx_type="ding",
            subpoints=["V3 多模态抽帧检查遮挡、吞字与数据出处"],
        ),
        SceneSpec(
            scene_id="07_rules",
            kind="takeaway_card",
            badge="07 · 平台铁律",
            headline="小红书和 X 防限流 3 条底线",
            narration="发片也有门道：X 主推文绝不放外链，把地址留给第一条回复；小红书先审片进草稿最稳。",
            highlight_word="主推文绝不放外链",
            sfx_type="pop",
            subpoints=[
                "01 · X 主帖只放视频与观点，外链放 Thread 第 1 条防降权",
                "02 · 小红书避开底部与右侧按钮区，按需勾选 AI 辅助声明",
                "03 · 绝不拿主号跑高频硬发脚本，全部人审拍板再发",
            ],
        ),
        SceneSpec(
            scene_id="08_cta",
            kind="quote_card",
            badge="08 · 互动收尾",
            headline="觉得实用记得点赞收藏，下期看实拍跑通",
            narration="用这套工具可以从同一份分镜生成横竖两版视频。觉得实用记得点赞收藏！",
            highlight_word="点赞收藏",
            sfx_type="ding",
            subpoints=["评论区留言“流水线”，持续更新免费显卡实测"],
        ),
    ]

    evidence = [
        EvidenceItem(
            claim="示例支持分别配置视频、音乐与封面的复用间隔",
            source_quote="示例数据，请对照本地素材库设置复核",
            source_url=source_url,
            verified_status="official_claim",
        ),
        EvidenceItem(
            claim="X 平台主推文不放外链、放进第一条跟帖回复可降低外链降权风险",
            source_quote="X 创作者运营通用规范，本流水线通过 strip_url_from_main_post 自动兜底",
            source_url=source_url,
            verified_status="verified",
        ),
    ]

    copy = PlatformCopy(
        xhs_titles=[
            f"实测 {short_title}！8镜快切自动出双平台科技口播🔥",
            "把片头、封面和配乐放在一起，如何避免重复选片？",
            "5分钟出小红书+X双成片！自带防遮挡安全区的 AI 视频流水线",
        ],
        xhs_cover_title=f"5分钟自动出片\n{short_title}",
        xhs_cover_subtitle="纯声音口播 + 8镜快切 + 安全区防遮挡",
        xhs_cover_badge="AI 极客实测",
        xhs_body=(
            f"把「{topic}」升级到了第一版正式流程，全程纯中文、8 镜快节奏实测下来太顺了👇\n\n"
            "✅ 避开 3 个大坑：\n"
            "1）小红书竖屏内置了防遮挡安全区，字幕稳稳躲开底部正文和右侧点赞栏；\n"
            "2）每 4~6 秒切一次画面（官网真截图 + 对比卡 + 全屏金句 + Flow 高清片头），不再像枯燥 PPT；\n"
            "3）文案强制带原文出处，不让 AI 瞎编参数，发布前还有审片机器人抽帧把关。\n\n"
            "💡 你平时做科技口播最头疼哪一步？评论区聊聊～\n"
            f"🔗 参考源：{source_url}"
        ),
        xhs_tags=[
            "#AI工具测评",
            "#科技热点解读",
            "#自动化工作流",
            "#短视频提效",
            "#小红书运营",
            "#AI视频生成",
        ],
        # X 主推文故意不含任何 URL，外链全部放进 x_thread[0]
        x_post=(
            f"把「{topic}」做成了 横竖屏两版中文科技视频：\n\n"
            "• 热点选题官写稿必带原文证据锁，防 AI 编造参数翻车\n"
            "• 视频制片 8 镜快切（4~6秒/镜）+ 词级字幕 + 轻转场音效，一键吐出 9:16 和 16:9\n"
            "• 把视频、封面和音乐分开管理，按使用间隔轮换素材\n"
            "• 审片发布官抽帧查安全区遮挡，人工点头才发\n\n"
            "完整细节和链接放下面评论区 👇"
        ),
        x_thread=[
            f"1/3 🔗 项目与配置参考：{source_url}",
            "2/3 素材管理：先导入有权使用的视频、图片和配乐，再按需要选择在线生成服务。",
            "3/3 音频细节：口播用神经语音/克隆人声直出词级时间轴，叠 0.2 秒极克制科技转场音效 + FFmpeg 人声闪避压低背景音乐，听感直接告别机器人腔。",
        ],
    )

    flow_bonus_prompts = [
        "【Flow 暖白片头素材】Realistic technology workspace in warm daylight, light ivory surfaces, graphite equipment, soft shadows and a restrained blue accent. Keep the foreground clear of the platform overlays, 4K, no text.",
        "【浅色封面插图】A technology object photographed in soft daylight on warm white paper, subtle warm-gray shadows and a small blue accent. Simple editorial composition, 3:4 vertical, no text.",
    ]

    return Storyboard(
        job_id=job_id,
        topic=topic,
        source_url=source_url,
        created_at=now_str,
        mood=topic_input.mood,
        tags=topic_input.tags or ["tech_review", "ai", "agent"],
        scenes=scenes,
        copy=copy,
        evidence=evidence,
        flow_bonus_prompts=flow_bonus_prompts,
    )


def _generate_gemini_storyboard(topic_input: TopicInput, cfg: Dict[str, Any]) -> Storyboard:
    """真实模式：调用 Google AI Studio 官方 Gemini API（强制 8 镜快切 + 事实证据锁 + X 主帖禁外链）。"""
    api_key = get_google_api_key()
    if not api_key:
        raise RuntimeError(
            "当前为 Gemini 真实模式，但未检测到 Google AI Studio 密钥。请在 .env 填入 GEMINI_API_KEY，或使用 --mode mock 跑本地模拟。"
        )
    try:
        from google import genai
        from google.genai import types
    except ImportError as exc:
        raise RuntimeError("请先安装 `pip install google-genai` 后再启用 Gemini 真实模式。") from exc

    model_name = cfg.get("script", {}).get("gemini_model", "gemini-3.8-flash")
    client = genai.Client(api_key=api_key)

    prompt = f"""
你是专业中文 AI/科技热点解读与工具测评短视频编导，面向小红书（9:16竖屏）和 X（16:9横屏），只输出中文内容。
请围绕以下素材输出严格 JSON（绝不要发明别的字段名，必须严格按下方模板键名输出）：
- 主题：{topic_input.topic}
- 来源链接：{topic_input.url or '无'}
- 原文摘要/实测笔记：{topic_input.notes or '无'}

硬性要求：
1. scenes 数组必须恰好 8 个快节奏镜头（每镜 narration 严格控制在 **16~25 个中文字**，确保 8 镜总时长紧凑落在 **55~75 秒**黄金完播区间；口语像真实博主聊天，禁用“大家好今天介绍”）。
2. 8 镜的 kind 建议分布：01 hook_video -> 02 quote_card -> 03 comparison_card -> 04 screenshot_demo -> 05 comparison_card -> 06 quote_card -> 07 takeaway_card -> 08 quote_card。
3. **事实证据锁（evidence 数组）**：文案里出现的每一个数字、硬件配置、功能必须在 evidence 标明依据；未实测数字必须写“官方宣称/待实测”。
4. **X 防降权规范**：`copy.x_post` 中严禁出现任何 http/https 链接，链接必须放进 `copy.x_thread` 的第 1 条！

严格按以下 JSON 键名输出（每个字段都必须非空）：
{{
  "scenes": [
    {{
      "scene_id": "01_hook",
      "kind": "hook_video",
      "badge": "01 · 开场钩子",
      "headline": "不超过16字的醒目中文标题",
      "narration": "22~34字自然口语化中文口播稿",
      "highlight_word": "口播中2~6字核心关键词",
      "sfx_type": "whoosh",
      "subpoints": ["要点1（不超过16字）", "要点2（不超过16字）"],
      "visual_prompt": "Short English light editorial tech visual prompt, warm-white surfaces, soft daylight, no text",
      "comparison_left_title": "",
      "comparison_left_items": [],
      "comparison_right_title": "",
      "comparison_right_items": [],
      "metric_highlight": ""
    }},
    {{
      "scene_id": "04_compare",
      "kind": "comparison_card",
      "badge": "04 · 实测对比",
      "headline": "对比标题",
      "narration": "22~34字口播",
      "highlight_word": "关键词",
      "sfx_type": "pop",
      "subpoints": [],
      "visual_prompt": "",
      "comparison_left_title": "旧方案痛点",
      "comparison_left_items": ["痛点1", "痛点2", "痛点3"],
      "comparison_right_title": "新方案优势",
      "comparison_right_items": ["优势1", "优势2", "优势3"],
      "metric_highlight": "一句话亮眼总结"
    }}
  ],
  "evidence": [
    {{
      "claim": "文案里的具体结论或参数",
      "source_quote": "原文依据或标明官方宣称",
      "source_url": "{topic_input.url}",
      "verified_status": "official_claim"
    }}
  ],
  "copy": {{
    "xhs_titles": ["备选标题1", "备选标题2", "备选标题3"],
    "xhs_cover_title": "两行极短封面大字（用\\n换行）",
    "xhs_cover_subtitle": "一行封面副标题",
    "xhs_cover_badge": "AI 极客实测",
    "xhs_body": "小红书分段中文正文",
    "xhs_tags": ["#AI工具测评", "#科技热点解读", "#开源项目", "#AI语音", "#自媒体提效"],
    "x_post": "X 中文主推文（严禁带任何网址链接）",
    "x_thread": ["1/3 🔗 项目直达：{topic_input.url}", "2/3 补充细节", "3/3 避坑建议"]
  }},
  "flow_bonus_prompts": ["给 Google Flow 网页端囤货的英文提示词"]
}}
""".strip()

    response = client.models.generate_content(
        model=model_name,
        contents=prompt,
        config=types.GenerateContentConfig(response_mime_type="application/json"),
    )
    raw = json.loads(response.text)
    job_id = _make_job_id(topic_input.topic, topic_input.job_id)
    now_str = dt.datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    scenes: List[SceneSpec] = []
    shot_idx = 0
    for idx, item in enumerate(raw.get("scenes", [])):
        kind = item.get("kind", "quote_card")
        shot_path = ""
        if kind == "screenshot_demo" and topic_input.screenshots:
            shot_path = topic_input.screenshots[min(shot_idx, len(topic_input.screenshots) - 1)]
            shot_idx += 1
        headline = str(item.get("headline") or item.get("title") or "").strip()
        narration = str(item.get("narration") or item.get("voiceover") or item.get("script") or item.get("text") or "").strip()
        if not headline or not narration:
            raise ValueError(f"Gemini 生成的第 {idx+1} 镜缺少 headline 或 narration，已自动拦截防止空配音：{item}")
        scenes.append(
            SceneSpec(
                scene_id=item.get("scene_id", f"{idx+1:02d}_{kind}"),
                kind=kind,
                badge=item.get("badge", f"0{idx+1}"),
                headline=headline,
                narration=narration,
                highlight_word=str(item.get("highlight_word") or "").strip(),
                sfx_type=item.get("sfx_type", "whoosh"),
                subpoints=item.get("subpoints", []),
                visual_prompt=item.get("visual_prompt", ""),
                comparison_left_title=item.get("comparison_left_title", ""),
                comparison_left_items=item.get("comparison_left_items", []),
                comparison_right_title=item.get("comparison_right_title", ""),
                comparison_right_items=item.get("comparison_right_items", []),
                metric_highlight=item.get("metric_highlight", ""),
                screenshot_path=shot_path,
            )
        )
    if len(scenes) < 4:
        raise ValueError(f"Gemini 返回的分镜数量异常偏少（{len(scenes)} 镜），已拦截。")

    evidence = [
        EvidenceItem(
            claim=e.get("claim", ""),
            source_quote=e.get("source_quote", ""),
            source_url=e.get("source_url", topic_input.url),
            verified_status=e.get("verified_status", "official_claim"),
        )
        for e in raw.get("evidence", [])
    ]

    c = raw.get("copy", {})
    copy = PlatformCopy(
        xhs_titles=c.get("xhs_titles", [topic_input.topic]),
        xhs_cover_title=c.get("xhs_cover_title", _smart_short_title(topic_input.topic, 14)),
        xhs_cover_subtitle=c.get("xhs_cover_subtitle", "AI 热点深度实测"),
        xhs_cover_badge=c.get("xhs_cover_badge", "极客实测"),
        xhs_body=c.get("xhs_body", ""),
        xhs_tags=c.get("xhs_tags", ["#AI工具测评"]),
        x_post=c.get("x_post", topic_input.topic),
        x_thread=c.get("x_thread", []),
    )

    return Storyboard(
        job_id=job_id,
        topic=topic_input.topic,
        source_url=topic_input.url,
        created_at=now_str,
        mood=topic_input.mood,
        tags=topic_input.tags or ["tech_review", "ai"],
        scenes=scenes,
        copy=copy,
        evidence=evidence,
        flow_bonus_prompts=raw.get("flow_bonus_prompts", []),
    )
