import type React from 'react';
import type {MotionThemeId} from './themes';

export type MotionCategory =
  | 'annotation'
  | 'typography'
  | 'ui-interaction'
  | 'ui-entrance'
  | 'camera'
  | 'data-viz'
  | 'three-3d'
  | 'transition';

export type MotionEngine = 'remotion' | 'three' | 'gsap' | 'roughjs' | 'd3';

export type MotionAspectRatio = '9:16' | '16:9' | '1:1';

export interface MotionComponentMeta {
  id: string;
  name: string;
  category: MotionCategory;
  engine: Array<MotionEngine>;
  aspectRatios: Array<MotionAspectRatio>;
  width: number;
  height: number;
  fps: number;
  durationInFrames: number;
  description: string;
  sourcePath: string;
  warmThemeCompliant: boolean;
  themes?: MotionThemeId[];
  posterFrame?: number;
  narrativeRelations?: string[];
  upstreamAttribution?: {
    repo: string;
    license: string;
    recipe: string;
    url: string;
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface MotionComponentEntry<TProps extends Record<string, unknown> = any> {
  meta: MotionComponentMeta;
  defaultProps: TProps;
  component: React.ComponentType<TProps>;
}

export const WARM_THEME = {
  bgPaper: '#FAF5EE',
  bgSurface: '#FFFFFF',
  bgSoft: '#F4EDE3',
  borderWarm: '#E7DDD0',
  inkPrimary: '#1F1F1F',
  inkSecondary: '#575049',
  inkMuted: '#8B8177',
  accentBlue: '#2563EB',
  accentBlueSoft: '#EFF6FF',
  accentOrange: '#EA580C',
  accentOrangeSoft: '#FFF7ED',
  accentGold: '#FACC15',
  accentGreen: '#16A34A',
  shadowCard: '0 24px 60px rgba(31, 24, 18, 0.08), 0 4px 16px rgba(31, 24, 18, 0.04)',
  fontSans:
    '-apple-system, BlinkMacSystemFont, "SF Pro Display", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif',
  fontMono: '"SF Mono", Menlo, Monaco, Consolas, monospace',
} as const;

export const XHS_SAFE_ZONE = {
  top: 175,
  right: 148,
  bottom: 420,
  left: 64,
} as const;

export const getSafeStagePadding = (width: number, height: number) => {
  const isPortrait = height > width;
  if (isPortrait) {
    return {
      isPortrait: true,
      paddingTop: XHS_SAFE_ZONE.top + 16,
      paddingRight: XHS_SAFE_ZONE.right + 16,
      paddingBottom: XHS_SAFE_ZONE.bottom + 16,
      paddingLeft: XHS_SAFE_ZONE.left + 12,
    };
  }
  return {
    isPortrait: false,
    paddingTop: 72,
    paddingRight: 96,
    paddingBottom: 72,
    paddingLeft: 96,
  };
};
