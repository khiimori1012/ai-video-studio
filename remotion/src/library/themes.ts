import type {CSSProperties} from 'react';
import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {WARM_THEME as warm, XHS_SAFE_ZONE} from './types';

export type MotionThemeId = 'warm-editorial' | 'cool-minimal' | 'obsidian-tech';

export interface MotionThemeTokens {
  id: MotionThemeId;
  label: string;
  isDark: boolean;
  bgCanvas: string;
  bgSurface: string;
  bgSurfaceAlt: string;
  bgSoft: string;
  border: string;
  borderStrong: string;
  inkPrimary: string;
  inkSecondary: string;
  inkMuted: string;
  accentPrimary: string;
  accentPrimarySoft: string;
  accentSecondary: string;
  accentSecondarySoft: string;
  accentPositive: string;
  accentDanger: string;
  shadowCard: string;
  fontSans: string;
  fontMono: string;
}

const editorial: MotionThemeTokens = {
  id: 'warm-editorial', label: '暖白杂志', isDark: false,
  bgCanvas: warm.bgPaper, bgSurface: warm.bgSurface, bgSurfaceAlt: warm.bgSoft,
  bgSoft: '#FCF9F5', border: warm.borderWarm, borderStrong: '#C6B9AB',
  inkPrimary: warm.inkPrimary, inkSecondary: warm.inkSecondary, inkMuted: warm.inkMuted,
  accentPrimary: warm.accentBlue, accentPrimarySoft: warm.accentBlueSoft,
  accentSecondary: warm.accentOrange, accentSecondarySoft: warm.accentOrangeSoft,
  accentPositive: warm.accentGreen, accentDanger: '#DC2626', shadowCard: warm.shadowCard,
  fontSans: warm.fontSans, fontMono: warm.fontMono,
};

const cool: MotionThemeTokens = {
  ...editorial, id: 'cool-minimal', label: '冷淡白描',
  bgCanvas: '#F6F8FB', bgSurfaceAlt: '#EEF2F6', bgSoft: '#F8FAFC',
  border: '#DCE3EC', borderStrong: '#BAC8DB',
  inkPrimary: '#0F172A', inkSecondary: '#475569', inkMuted: '#64748B',
  accentSecondary: '#0284C7', accentSecondarySoft: '#E0F2FE', accentPositive: '#059669',
  shadowCard: '0 12px 32px rgba(30,64,110,0.07)',
};

// 同步旗舰片的深色面板与文字层次，边线按动效小卡尺寸加亮。
const dark: MotionThemeTokens = {
  ...editorial, id: 'obsidian-tech', label: '深黑旗舰', isDark: true,
  bgCanvas: '#09090B', bgSurface: '#10131B', bgSurfaceAlt: '#141925', bgSoft: '#1B2232',
  border: 'rgba(255, 255, 255, 0.10)', borderStrong: 'rgba(255, 255, 255, 0.20)',
  inkPrimary: '#F8FAFC', inkSecondary: '#94A3B8', inkMuted: '#64748B',
  accentPrimary: '#3B82F6', accentPrimarySoft: '#14274B',
  accentSecondary: '#38BDF8', accentSecondarySoft: '#0C2B40',
  accentPositive: '#10B981', accentDanger: '#F43F5E',
  shadowCard: '0 24px 56px rgba(0,0,0,0.45)',
};

export const getMotionTheme = (id?: MotionThemeId): MotionThemeTokens =>
  id === 'obsidian-tech' ? dark : id === 'cool-minimal' ? cool : editorial;

export const progress = (time: number, start: number, duration: number) =>
  interpolate(time, [start, start + duration], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  });

export const clamp = (n: number, low: number, high: number) =>
  Math.min(high, Math.max(low, Number.isFinite(n) ? n : low));

// 依照中文全角与数字的字宽预留空间，避免测量浏览器布局带来的逐帧跳字。
export const fit = (text: string, width: number, size: number) => {
  const em = Array.from(text ?? '').reduce((n, ch) =>
    n + (/^[0-9]$/.test(ch) ? 0.69 : /^[ .,\/:-]$/.test(ch) ? 0.42 : 1.03), 0);
  return Math.min(size, width / Math.max(1, em));
};

export const smooth = (p: number) => p * p * (3 - 2 * p);
export const pop = (p: number) => 1 + (p - 1) ** 2 * (2.65 * p - 1);

// 两种设计尺寸按同一比例缩放，阴影和掠过的远景也留在安全框内。
export function useMotionStage(theme?: MotionThemeId) {
  const {width, height, fps} = useVideoConfig();
  const t = useCurrentFrame() / fps;
  const portrait = height > width;
  const c = getMotionTheme(theme);
  const {top, left, right, bottom} = portrait ? XHS_SAFE_ZONE : {top: 40, left: 80, right: 80, bottom: 40};
  const w = (portrait ? 1080 : 1920) - left - right;
  const h = (portrait ? 1920 : 1080) - top - bottom;
  const scale = Math.min(width / (w + left + right), height / (h + top + bottom));
  const canvas: CSSProperties = {
    position: 'absolute', inset: 0, background: c.bgCanvas, color: c.inkPrimary,
    fontFamily: c.fontSans, fontVariantNumeric: 'tabular-nums', lineHeight: 1.2,
  };
  const stage: CSSProperties = {
    position: 'absolute', width: w, height: h, overflow: 'hidden',
    top: (height - scale * (h + bottom - top)) / 2, left: (width - scale * (w + right - left)) / 2,
    transform: 'scale(' + scale + ')', transformOrigin: 'top left',
    display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center',
    gap: portrait ? 56 : 40,
  };
  const panel: CSSProperties = {
    boxSizing: 'border-box', borderRadius: 36, background: c.bgSurface,
    border: '2px solid ' + c.border, boxShadow: c.shadowCard, position: 'relative',
  };
  const pill: CSSProperties = {
    display: 'inline-flex', alignItems: 'center', gap: 12, borderRadius: 999,
    background: c.accentPrimarySoft, color: c.isDark ? c.accentSecondary : c.accentPrimary,
    fontSize: 28, fontWeight: 650, padding: '12px 23px', whiteSpace: 'nowrap',
  };
  const headline: CSSProperties = {
    fontSize: portrait ? 76 : 82, fontWeight: 820, letterSpacing: '-0.035em',
    textAlign: 'center', maxWidth: '94%', textWrap: 'balance', overflowWrap: 'anywhere',
  };
  return {c, t, portrait, w, h, canvas, stage, panel, pill, headline};
}
