export interface SubtitleCueProp {
  index: number;
  startSec: number;
  endSec: number;
  text: string;
  highlightWord?: string;
  imageUrl?: string;
}

export interface SceneProp {
  sceneId: string;
  kind: 'hook_video' | 'quote_card' | 'screenshot_demo' | 'comparison_card' | 'takeaway_card' | string;
  badge: string;
  headline: string;
  highlightWord?: string;
  subpoints: string[];
  comparisonLeftTitle?: string;
  comparisonLeftItems?: string[];
  comparisonRightTitle?: string;
  comparisonRightItems?: string[];
  metricHighlight?: string;
  durationSec: number;
  videoAssetUrl?: string;
  bgImageUrl?: string;
  screenshotUrl?: string;
  shotMediaUrl?: string;
  shotFullFrame?: boolean;
  shotVideoFrames?: number;
  subtitleCues: SubtitleCueProp[];
}

export type VideoCompositionProps = {
  topic: string;
  sourceUrl: string;
  channelBrand: string;
  platform: 'xiaohongshu' | 'x';
  fps: number;
  totalDurationSec: number;
  audioUrl: string;
  backgroundColor?: string;
  globalBgImageUrl?: string;
  safeZone: {
    top: number;
    bottom: number;
    left: number;
    right: number;
  };
  shotBox?: {left: number; top: number; width: number; height: number};
  scenes: SceneProp[];
};
