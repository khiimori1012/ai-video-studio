"""流水线核心数据结构定义（第一版正式架构，兼容 Python 3.9+）。"""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from typing import Any, Dict, List, Optional


@dataclass
class TopicInput:
    """用户或 Orca Bot 传入的单期视频选题。"""

    topic: str
    url: str = ""
    notes: str = ""
    screenshots: List[str] = field(default_factory=list)
    job_id: str = ""
    mood: str = "tech_review"  # breaking | tech_review | warning | tips
    tags: List[str] = field(default_factory=list)


@dataclass
class EvidenceItem:
    """事实证据锁：文案中每个关键数字/功能必须对应原文出处，防 AI 幻觉翻车。"""

    claim: str
    source_quote: str
    source_url: str = ""
    verified_status: str = "unverified_mock"  # verified | official_claim | unverified_mock


@dataclass
class WordTiming:
    """精准到毫秒的词/短句语音时间戳（来自 edge-tts 边界事件或 Faster-Whisper）。"""

    text: str
    start_sec: float
    end_sec: float


@dataclass
class SubtitleCue:
    """单条精确到毫秒的字幕切片。"""

    index: int
    start_sec: float
    end_sec: float
    text: str
    highlight_word: str = ""


@dataclass
class SceneSpec:
    """单段快节奏分镜（4~7秒/镜）的文案、画面积木类型与视觉参数。"""

    scene_id: str
    kind: str  # hook_video | screenshot_demo | comparison_card | quote_card | takeaway_card
    badge: str
    headline: str
    narration: str
    highlight_word: str = ""
    sfx_type: str = "whoosh"  # none | whoosh | pop | ding
    subpoints: List[str] = field(default_factory=list)
    visual_prompt: str = ""
    comparison_left_title: str = ""
    comparison_left_items: List[str] = field(default_factory=list)
    comparison_right_title: str = ""
    comparison_right_items: List[str] = field(default_factory=list)
    metric_highlight: str = ""
    # 运行阶段填充的产物路径、时间戳与实测时长
    audio_path: str = ""
    duration_sec: float = 0.0
    video_asset_path: str = ""
    bg_image_path: str = ""
    screenshot_path: str = ""
    word_timings: List[WordTiming] = field(default_factory=list)
    subtitle_cues: List[SubtitleCue] = field(default_factory=list)
    visual_role: str = ""  # opening | tool | principle | comparison | summary
    visual_assets: Dict[str, str] = field(default_factory=dict)  # xiaohongshu | x
    visual_full_frame: bool = False  # 已排好安全区的画面铺满整帧


@dataclass
class PlatformCopy:
    """双平台中文发布文案包（遵循 X 主推文不带外链原则）。"""

    xhs_titles: List[str]
    xhs_cover_title: str
    xhs_cover_subtitle: str
    xhs_cover_badge: str
    xhs_body: str
    xhs_tags: List[str]
    x_post: str
    x_thread: List[str]
    xhs_ai_disclosure_note: str = "发布时建议按平台规则勾选“包含 AI 合成/辅助内容”声明。"
    xhs_cover_image_path: str = ""  # 明确指定给暖白封面使用的本地插图


@dataclass
class Storyboard:
    """一整期视频的结构化分镜脚本（含事实证据锁）。"""

    job_id: str
    topic: str
    source_url: str
    created_at: str
    mood: str
    tags: List[str]
    scenes: List[SceneSpec]
    copy: PlatformCopy
    evidence: List[EvidenceItem] = field(default_factory=list)
    flow_bonus_prompts: List[str] = field(default_factory=list)

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class RenderResult:
    """整期渲染完成后的双平台成品清单与验收路径。"""

    job_id: str
    mode: str
    output_dir: str
    total_duration_sec: float
    voice_track_path: str
    bgm_track_path: str
    mixed_audio_path: str
    srt_path: str
    xhs_video_path: Optional[str] = None
    xhs_cover_path: Optional[str] = None
    x_video_path: Optional[str] = None
    safezone_audit_path: Optional[str] = None
    publish_bundle_path: str = ""
    review_card_path: str = ""
    state_path: str = ""
    vault_assets_used: List[str] = field(default_factory=list)
    xhs_preview_path: Optional[str] = None
    x_preview_path: Optional[str] = None

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)
