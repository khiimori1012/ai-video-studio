import React from 'react';
import {Easing, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';

export const FONT_SANS =
  '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "SF Pro Display", "Helvetica Neue", sans-serif';

export const V3_COLORS = {
  paper: '#F6F4EF',
  paperWarm: '#FBF9F5',
  ink: '#141619',
  inkSoft: '#374151',
  muted: '#6B7280',
  blue: '#0071E3',
  blueSoft: '#EBF4FF',
  blueBorder: 'rgba(0, 113, 227, 0.34)',
  orange: '#EA580C',
  orangeSoft: '#FFF4EB',
  orangeBorder: 'rgba(234, 88, 12, 0.42)',
  green: '#16A34A',
  greenSoft: '#ECFDF3',
  red: '#DC2626',
  cardBg: 'rgba(255, 255, 255, 0.96)',
  glassBg: 'rgba(255, 255, 255, 0.78)',
  cardBorder: 'rgba(15, 23, 42, 0.08)',
  shadowLg: '0 28px 64px rgba(15, 23, 42, 0.14), 0 4px 16px rgba(15, 23, 42, 0.06)',
  shadowMd: '0 14px 32px rgba(15, 23, 42, 0.10), 0 2px 8px rgba(15, 23, 42, 0.05)',
  shadowPhone:
    '0 34px 80px rgba(15, 23, 42, 0.22), 0 10px 26px rgba(15, 23, 42, 0.10), 0 0 0 1px rgba(15, 23, 42, 0.08)',
};

export interface V3SubtitleCue {
  index: number;
  startSec: number;
  endSec: number;
  text: string;
  highlightWord?: string;
}

export function useSmoothFade(
  t: number,
  startSec: number,
  durationSec = 0.28,
): number {
  return interpolate(t, [startSec, startSec + durationSec], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
}

export function useSpringPop(
  frame: number,
  fps: number,
  delaySec: number,
  yOffset = 18,
): React.CSSProperties {
  const start = Math.round(delaySec * fps);
  if (frame < start) {
    return {opacity: 0, visibility: 'hidden'};
  }
  const p = spring({
    frame: frame - start,
    fps,
    config: {damping: 22, stiffness: 170, mass: 0.85},
  });
  const op = interpolate(frame, [start, start + Math.max(4, Math.round(fps * 0.22))], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const ty = interpolate(p, [0, 1], [yOffset, 0]);
  return {
    opacity: op,
    transform: `translateY(${ty.toFixed(1)}px)`,
  };
}

/* Warm Apple editorial studio paper background with subtle micro dot-grid (zero clutter, zero backdropFilter) */
export const EditorialPaperBg: React.FC = () => (
  <div
    style={{
      position: 'absolute',
      inset: 0,
      background:
        'radial-gradient(circle at 22% 16%, #FFFFFF 0%, #F7F4EE 52%, #EFECE4 100%)',
      overflow: 'hidden',
    }}
  >
    <svg
      width="100%"
      height="100%"
      style={{position: 'absolute', inset: 0, opacity: 0.36}}
    >
      <defs>
        <pattern id="v3-dots" width="28" height="28" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.15" fill="#CBD5E1" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#v3-dots)" />
    </svg>
  </div>
);

export type V3GlyphKind =
  | 'phone'
  | 'chat'
  | 'message'
  | 'safari'
  | 'xhs'
  | 'bank'
  | 'wallet'
  | 'map'
  | 'camera'
  | 'calendar'
  | 'music'
  | 'mail'
  | 'note'
  | 'photo'
  | 'clock'
  | 'gear'
  | 'wrench'
  | 'calc'
  | 'cloud'
  | 'book'
  | 'bag'
  | 'search'
  | 'run'
  | 'heart'
  | 'steps'
  | 'bike'
  | 'yoga'
  | 'scale'
  | 'water'
  | 'sleep'
  | 'bebird'
  | 'lamp'
  | 'ac'
  | 'lock'
  | 'vacuum'
  | 'curtain'
  | 'plug'
  | 'cam_home'
  | 'thermo'
  | 'shokz';

export const V3GlyphSvg: React.FC<{
  kind: V3GlyphKind;
  size?: number;
  color?: string;
}> = ({kind, size = 24, color = '#FFFFFF'}) => {
  const c = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: color,
    strokeWidth: 2.05,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  switch (kind) {
    case 'phone':
      return (
        <svg {...c}>
          <path
            d="M6.6 3.8l2.5 3.4-1.6 1.9a12.5 12.5 0 0 0 7.4 7.4l1.9-1.6 3.4 2.5-1.1 2.5a2 2 0 0 1-2.1 1.1C10.1 20.1 3.9 13.9 3 7a2 2 0 0 1 1.1-2.1l2.5-1.1z"
            fill={color}
            stroke="none"
          />
        </svg>
      );
    case 'chat':
      return (
        <svg {...c}>
          <path
            d="M4.5 11.2C4.5 7.5 7.8 4.5 11.9 4.5s7.4 3 7.4 6.7-3.3 6.7-7.4 6.7c-1.1 0-2.2-.2-3.2-.6L5 19l.9-3a6.2 6.2 0 0 1-1.4-4.8z"
            fill={color}
            stroke="none"
          />
          <circle cx="9.5" cy="10.8" r="1.15" fill="#22C55E" stroke="none" />
          <circle cx="14.2" cy="10.8" r="1.15" fill="#22C55E" stroke="none" />
        </svg>
      );
    case 'message':
      return (
        <svg {...c}>
          <path
            d="M12 4.5c4.7 0 8.5 3.1 8.5 7s-3.8 7-8.5 7c-1.2 0-2.3-.2-3.3-.6L4.5 19.5l1.3-3.1A6.5 6.5 0 0 1 3.5 11.5c0-3.9 3.8-7 8.5-7z"
            fill={color}
            stroke="none"
          />
        </svg>
      );
    case 'safari':
      return (
        <svg {...c}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M15.8 8.2l-2.3 5.5-5.3 2.1 2.3-5.5 5.3-2.1z" fill={color} stroke="none" />
        </svg>
      );
    case 'xhs':
      return (
        <svg {...c}>
          <rect x="4.5" y="5" width="15" height="14" rx="3" />
          <path d="M8.5 9.5h7M8.5 13h7M8.5 16h4.5" />
        </svg>
      );
    case 'bank':
      return (
        <svg {...c}>
          <path d="M3.5 9.5L12 4.5l8.5 5H3.5z" fill={color} stroke="none" />
          <path d="M5.5 11.5v6M9.8 11.5v6M14.2 11.5v6M18.5 11.5v6M3.5 19.5h17" />
        </svg>
      );
    case 'wallet':
      return (
        <svg {...c}>
          <rect x="3.5" y="6" width="17" height="12" rx="2.5" />
          <path d="M3.5 10h17" />
          <circle cx="16.2" cy="14" r="1.2" fill={color} stroke="none" />
        </svg>
      );
    case 'map':
      return (
        <svg {...c}>
          <path d="M12 20.5s-6-5.3-6-9.7a6 6 0 1 1 12 0c0 4.4-6 9.7-6 9.7z" />
          <circle cx="12" cy="10.8" r="2.2" fill={color} stroke="none" />
        </svg>
      );
    case 'camera':
      return (
        <svg {...c}>
          <rect x="3.5" y="7" width="17" height="12" rx="3" />
          <circle cx="12" cy="13" r="3.2" />
          <path d="M8.5 7l1.3-2h4.4l1.3 2" />
        </svg>
      );
    case 'calendar':
      return (
        <svg {...c}>
          <rect x="4" y="5" width="16" height="15" rx="2.5" />
          <path d="M4 10h16M8.5 3.5v3M15.5 3.5v3" />
        </svg>
      );
    case 'music':
      return (
        <svg {...c}>
          <path d="M9.5 17.5V6.2l9.5-2v11.3" />
          <circle cx="7" cy="17.5" r="2.4" fill={color} stroke="none" />
          <circle cx="16.5" cy="15.5" r="2.4" fill={color} stroke="none" />
        </svg>
      );
    case 'mail':
      return (
        <svg {...c}>
          <rect x="3.5" y="6" width="17" height="12" rx="2.2" />
          <path d="M4.2 7.2L12 13l7.8-5.8" />
        </svg>
      );
    case 'note':
      return (
        <svg {...c}>
          <rect x="5" y="4" width="14" height="16" rx="2.2" />
          <path d="M8.2 9h7.6M8.2 12.8h7.6M8.2 16.5h4.8" />
        </svg>
      );
    case 'photo':
      return (
        <svg {...c}>
          <rect x="4" y="5" width="16" height="14" rx="2.5" />
          <circle cx="9.2" cy="10" r="1.5" fill={color} stroke="none" />
          <path d="M4.5 16.2l4.2-4 3.4 3.4 2.6-2.4 4.8 4" />
        </svg>
      );
    case 'clock':
      return (
        <svg {...c}>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 7.5V12l3.2 2" />
        </svg>
      );
    case 'gear':
      return (
        <svg {...c}>
          <circle cx="12" cy="12" r="3.2" />
          <path d="M12 3.5v2.6M12 17.9v2.6M3.5 12h2.6M17.9 12h2.6M6 6l1.9 1.9M16.1 16.1L18 18M18 6l-1.9 1.9M7.9 16.1L6 18" />
        </svg>
      );
    case 'wrench':
      return (
        <svg {...c}>
          <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4l-4.5 4.5a1.8 1.8 0 0 0 2.6 2.6l4.5-4.5a4 4 0 0 0 5.4-5.4l-2.3 2.3-2.6-2.6 2.3-2.3z" />
        </svg>
      );
    case 'calc':
      return (
        <svg {...c}>
          <rect x="5" y="3.5" width="14" height="17" rx="2.5" />
          <path d="M8 7.5h8M8.5 12h1.5M14 12h1.5M8.5 16h1.5M14 16h1.5" />
        </svg>
      );
    case 'cloud':
      return (
        <svg {...c}>
          <path d="M7 18h10a4 4 0 0 0 .8-7.9A5.5 5.5 0 0 0 7.2 9 3.8 3.8 0 0 0 7 18z" />
        </svg>
      );
    case 'book':
      return (
        <svg {...c}>
          <path d="M4.5 5.5A2.5 2.5 0 0 1 7 3h12.5v16H7a2.5 2.5 0 0 0-2.5 2.5v-16z" />
          <path d="M8.5 7.5h7.5" />
        </svg>
      );
    case 'bag':
      return (
        <svg {...c}>
          <path d="M5.5 8.5h13l-1 11.5h-11l-1-11.5z" />
          <path d="M9 8.5V6.5a3 3 0 0 1 6 0v2" />
        </svg>
      );
    case 'search':
      return (
        <svg {...c}>
          <circle cx="10.8" cy="10.8" r="6" />
          <path d="M19.8 19.8l-4.4-4.4" />
        </svg>
      );
    case 'run':
      return (
        <svg {...c}>
          <circle cx="15" cy="5.2" r="2" fill={color} stroke="none" />
          <path d="M6.8 17.5l3.2-4.2 2.2 2 3-4.2M9.5 10.8l3.2-2.2 3 2.2 2.2-1.1M13 15.2l3 4.8" />
        </svg>
      );
    case 'heart':
      return (
        <svg {...c}>
          <path
            d="M12 19.8s-7-4.5-7-9.8a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.3-7 9.8-7 9.8z"
            fill={color}
            stroke="none"
          />
        </svg>
      );
    case 'steps':
      return (
        <svg {...c}>
          <path d="M7.5 15c0-2.4 1.3-4.5 2.5-4.5s2 1.8 2 4.2c0 2.1-1 3.3-2.2 3.3S7.5 16.8 7.5 15z" fill={color} stroke="none" />
          <path d="M13.5 9.2c0-2.2 1.1-4.2 2.3-4.2s2.1 1.6 2.1 3.9c0 2-.9 3.1-2.1 3.1s-2.3-1.1-2.3-2.8z" fill={color} stroke="none" />
        </svg>
      );
    case 'bike':
      return (
        <svg {...c}>
          <circle cx="6.5" cy="16.5" r="3.2" />
          <circle cx="17.5" cy="16.5" r="3.2" />
          <path d="M6.5 16.5l4-7.5h4.5l2.5 7.5M10.5 9l1.8 7.5" />
        </svg>
      );
    case 'yoga':
      return (
        <svg {...c}>
          <circle cx="12" cy="5.5" r="2" fill={color} stroke="none" />
          <path d="M12 8.5v5.5M7 11.5l5-1.8 5 1.8M7.5 18.5c2-1.8 7-1.8 9 0" />
        </svg>
      );
    case 'scale':
      return (
        <svg {...c}>
          <rect x="4" y="4.5" width="16" height="15" rx="3" />
          <path d="M8.5 10.5a4 4 0 0 1 7 0" />
          <path d="M12 11l1.8-2.2" />
        </svg>
      );
    case 'water':
      return (
        <svg {...c}>
          <path d="M12 4.2s6 6.4 6 10.2a6 6 0 1 1-12 0c0-3.8 6-10.2 6-10.2z" fill={color} stroke="none" />
        </svg>
      );
    case 'sleep':
      return (
        <svg {...c}>
          <path d="M18.5 14.5A7 7 0 0 1 9.5 5.5a7 7 0 1 0 9 9z" fill={color} stroke="none" />
        </svg>
      );
    case 'bebird':
      return (
        <svg {...c}>
          <path d="M6.5 10.5a5.5 5.5 0 1 1 10.2 2.8c-.7 1.3-1.8 2.1-2.4 3.3-.6 1.1-.9 2.4-2.3 2.4-1.3 0-2-.8-2-1.9" />
          <path d="M10.2 10.5a2.2 2.2 0 0 1 4 1.3c0 1.2-1.3 1.8-1.3 2.8" />
          <circle cx="18.5" cy="6.2" r="2.2" fill={color} stroke="none" />
        </svg>
      );
    case 'lamp':
      return (
        <svg {...c}>
          <path d="M9.5 18h5M10.5 21h3M12 3.5a5.8 5.8 0 0 0-3.8 10.1c.7.7 1 1.4 1 2.4h5.6c0-1 .3-1.7 1-2.4A5.8 5.8 0 0 0 12 3.5z" />
        </svg>
      );
    case 'ac':
      return (
        <svg {...c}>
          <rect x="3.5" y="5" width="17" height="7.5" rx="2" />
          <path d="M7.5 16.5c0 1.5-.8 2.5-.8 3M12 16.5c0 1.5-.8 2.5-.8 3M16.5 16.5c0 1.5-.8 2.5-.8 3" />
        </svg>
      );
    case 'lock':
      return (
        <svg {...c}>
          <rect x="5" y="10.8" width="14" height="9.2" rx="2.2" />
          <path d="M8.2 10.8V7.6a3.8 3.8 0 0 1 7.6 0v3.2" />
        </svg>
      );
    case 'vacuum':
      return (
        <svg {...c}>
          <circle cx="12" cy="12" r="7.8" />
          <circle cx="12" cy="12" r="2.4" fill={color} stroke="none" />
          <path d="M8.5 7.5h7" />
        </svg>
      );
    case 'curtain':
      return (
        <svg {...c}>
          <path d="M4 5h16M6 5v14M18 5v14M6 12c2.5 0 4-2.5 4-7M18 12c-2.5 0-4-2.5-4-7" />
        </svg>
      );
    case 'plug':
      return (
        <svg {...c}>
          <path d="M9 4v4.5M15 4v4.5M7 8.5h10v3.5a5 5 0 0 1-10 0V8.5zM12 17v3.5" />
        </svg>
      );
    case 'cam_home':
      return (
        <svg {...c}>
          <circle cx="12" cy="10.5" r="5.5" />
          <circle cx="12" cy="10.5" r="2" fill={color} stroke="none" />
          <path d="M8 19.5h8M12 16v3.5" />
        </svg>
      );
    case 'thermo':
      return (
        <svg {...c}>
          <path d="M14 14.2V6a2 2 0 1 0-4 0v8.2a3.8 3.8 0 1 0 4 0z" />
        </svg>
      );
    case 'shokz':
      return (
        <svg {...c}>
          <path d="M4.5 13a7.5 7.5 0 0 1 15 0" strokeWidth="2.4" />
          <rect x="3.2" y="12.5" width="4" height="6.8" rx="2" fill={color} stroke="none" />
          <rect x="16.8" y="12.5" width="4" height="6.8" rx="2" fill={color} stroke="none" />
        </svg>
      );
    default:
      return (
        <svg {...c}>
          <circle cx="12" cy="12" r="7" />
        </svg>
      );
  }
};

export const IOSAppIcon: React.FC<{
  kind: V3GlyphKind;
  bg: string;
  label?: string;
  size?: number;
  labelSize?: number;
  highlight?: 'orange' | 'blue' | 'green' | 'none';
  dimmed?: boolean;
  badgeText?: string;
}> = ({
  kind,
  bg,
  label,
  size = 54,
  labelSize = 12,
  highlight = 'none',
  dimmed = false,
  badgeText,
}) => {
  const ringColor =
    highlight === 'orange'
      ? V3_COLORS.orange
      : highlight === 'blue'
      ? V3_COLORS.blue
      : highlight === 'green'
      ? V3_COLORS.green
      : 'transparent';

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: Math.max(4, Math.round(size * 0.09)),
        opacity: dimmed ? 0.25 : 1,
        position: 'relative',
      }}
    >
      <div
        style={{
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.235),
          background: bg,
          boxShadow:
            highlight !== 'none'
              ? `0 0 0 3.5px ${ringColor}, 0 0 0 8px ${
                  highlight === 'orange'
                    ? 'rgba(234, 88, 12, 0.22)'
                    : highlight === 'blue'
                    ? 'rgba(0, 113, 227, 0.20)'
                    : 'rgba(22, 163, 74, 0.20)'
                }, 0 10px 22px rgba(15, 23, 42, 0.16)`
              : '0 4px 10px rgba(15, 23, 42, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.36)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'linear-gradient(180deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 48%)',
            pointerEvents: 'none',
          }}
        />
        <V3GlyphSvg kind={kind} size={Math.round(size * 0.54)} color="#FFFFFF" />
      </div>
      {badgeText ? (
        <span
          style={{
            position: 'absolute',
            top: -8,
            right: -8,
            minWidth: 26,
            height: 26,
            padding: '0 7px',
            borderRadius: 999,
            background: V3_COLORS.orange,
            color: '#FFFFFF',
            fontSize: 15,
            fontWeight: 900,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 4px 12px rgba(234, 88, 12, 0.40)',
            border: '2px solid #FFFFFF',
          }}
        >
          {badgeText}
        </span>
      ) : null}
      {label ? (
        <span
          style={{
            fontSize: labelSize,
            fontWeight: highlight !== 'none' ? 800 : 600,
            color:
              highlight === 'orange'
                ? V3_COLORS.orange
                : highlight === 'blue'
                ? V3_COLORS.blue
                : V3_COLORS.ink,
            whiteSpace: 'nowrap',
            lineHeight: 1.15,
            fontFamily: FONT_SANS,
          }}
        >
          {label}
        </span>
      ) : null}
    </div>
  );
};

/* Frosted mini iOS folder (3×3 mini colored dots) — zero backdropFilter */
export const IOSFolderMini: React.FC<{
  label: string;
  colors: string[];
  size?: number;
  labelSize?: number;
  highlight?: boolean;
  dimmed?: boolean;
}> = ({label, colors, size = 54, labelSize = 11, highlight = false, dimmed = false}) => {
  const dot = Math.max(9, Math.round((size - 16) / 3));
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 4,
        opacity: dimmed ? 0.25 : 1,
      }}
    >
      <div
        style={{
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.24),
          background: 'linear-gradient(155deg, rgba(255,255,255,0.82) 0%, rgba(236,242,250,0.72) 100%)',
          border: highlight
            ? `2.5px solid ${V3_COLORS.blue}`
            : '1px solid rgba(255, 255, 255, 0.92)',
          boxShadow: highlight
            ? '0 0 0 5px rgba(0, 113, 227, 0.16), 0 6px 14px rgba(15, 23, 42, 0.10)'
            : '0 4px 10px rgba(15, 23, 42, 0.08)',
          padding: 5,
          boxSizing: 'border-box',
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: 3,
          alignItems: 'center',
          justifyItems: 'center',
        }}
      >
        {colors.slice(0, 9).map((bg, i) => (
          <span
            key={i}
            style={{
              width: dot,
              height: dot,
              borderRadius: Math.max(2.5, Math.round(dot * 0.28)),
              background: bg,
              display: 'block',
            }}
          />
        ))}
      </div>
      <span
        style={{
          fontSize: labelSize,
          fontWeight: highlight ? 800 : 600,
          color: highlight ? V3_COLORS.blue : '#374151',
          lineHeight: 1.15,
          fontFamily: FONT_SANS,
        }}
      >
        {label}
      </span>
    </div>
  );
};

/* True iPhone 16 Pro Frame — strictly locked to real 1 : 2.17 slim ratio (W/H ≈ 0.461) */
export const IPhone16ProFrame: React.FC<{
  width: number; // height is auto-computed as Math.round(width * 2.17) to guarantee true 1:2.17!
  wallpaper?: string;
  children: React.ReactNode;
}> = ({
  width,
  wallpaper = 'linear-gradient(170deg, #DDEEFF 0%, #F2F6FB 42%, #FAF4EC 100%)',
  children,
}) => {
  const height = Math.round(width * 2.17);
  const outerRadius = Math.round(width * 0.145);
  const bezelRadius = Math.round(width * 0.132);
  const screenRadius = Math.round(width * 0.12);
  const islandW = Math.round(width * 0.275);
  const islandH = Math.round(width * 0.068);

  return (
    <div
      style={{
        width,
        height,
        position: 'relative',
        fontFamily: FONT_SANS,
        flexShrink: 0,
      }}
    >
      {/* Left hardware buttons (Action + Volume Up + Volume Down) */}
      <div
        style={{
          position: 'absolute',
          left: -3,
          top: Math.round(height * 0.175),
          width: 3,
          height: Math.round(height * 0.036),
          borderRadius: '2px 0 0 2px',
          background: '#A8A39B',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: -3,
          top: Math.round(height * 0.238),
          width: 3,
          height: Math.round(height * 0.068),
          borderRadius: '2px 0 0 2px',
          background: '#A8A39B',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: -3,
          top: Math.round(height * 0.324),
          width: 3,
          height: Math.round(height * 0.068),
          borderRadius: '2px 0 0 2px',
          background: '#A8A39B',
        }}
      />
      {/* Right Power button */}
      <div
        style={{
          position: 'absolute',
          right: -3,
          top: Math.round(height * 0.265),
          width: 3,
          height: Math.round(height * 0.098),
          borderRadius: '0 2px 2px 0',
          background: '#A8A39B',
        }}
      />

      {/* Brushed Natural Titanium Chassis */}
      <div
        style={{
          width: '100%',
          height: '100%',
          borderRadius: outerRadius,
          padding: 4.5,
          background:
            'linear-gradient(155deg, #E3DFD8 0%, #B7B1A8 28%, #E1DDD6 58%, #9D9890 100%)',
          boxShadow: V3_COLORS.shadowPhone,
          boxSizing: 'border-box',
        }}
      >
        {/* Ultra-thin Obsidian Display Bezel */}
        <div
          style={{
            width: '100%',
            height: '100%',
            borderRadius: bezelRadius,
            padding: 5.5,
            background: '#0D0E11',
            boxSizing: 'border-box',
          }}
        >
          {/* Bright Lit OLED Screen */}
          <div
            style={{
              width: '100%',
              height: '100%',
              borderRadius: screenRadius,
              background: wallpaper,
              position: 'relative',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            {/* iOS Status Bar + True-Proportion Dynamic Island */}
            <div
              style={{
                height: Math.round(width * 0.112),
                padding: `0 ${Math.round(width * 0.068)}px`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                position: 'relative',
                zIndex: 12,
                flexShrink: 0,
              }}
            >
              <span
                style={{
                  fontSize: Math.round(width * 0.039),
                  fontWeight: 700,
                  color: '#111827',
                  letterSpacing: '-0.02em',
                }}
              >
                9:41
              </span>
              <div
                style={{
                  width: islandW,
                  height: islandH,
                  borderRadius: 999,
                  background: '#0A0B0D',
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  paddingRight: 7,
                  boxSizing: 'border-box',
                }}
              >
                <span
                  style={{
                    width: Math.round(islandH * 0.38),
                    height: Math.round(islandH * 0.38),
                    borderRadius: 999,
                    background: 'radial-gradient(circle, #253459 0%, #0D111C 70%)',
                    display: 'block',
                  }}
                />
              </div>
              <div style={{display: 'flex', alignItems: 'center', gap: 5}}>
                <svg width="14" height="10" viewBox="0 0 16 12" fill="#111827">
                  <rect x="0" y="8" width="3" height="4" rx="0.8" />
                  <rect x="4.5" y="5.5" width="3" height="6.5" rx="0.8" />
                  <rect x="9" y="3" width="3" height="9" rx="0.8" />
                  <rect x="13.5" y="0.5" width="2.5" height="11.5" rx="0.8" />
                </svg>
                <div
                  style={{
                    width: 21,
                    height: 10.5,
                    borderRadius: 3,
                    border: '1.4px solid #111827',
                    padding: 1.5,
                    display: 'flex',
                    alignItems: 'center',
                  }}
                >
                  <div
                    style={{
                      width: '86%',
                      height: '100%',
                      borderRadius: 1.2,
                      background: '#111827',
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Screen Body */}
            <div style={{flex: 1, position: 'relative', overflow: 'hidden'}}>
              {children}
            </div>

            {/* Home Indicator */}
            <div
              style={{
                height: 16,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                zIndex: 12,
              }}
            >
              <div
                style={{
                  width: Math.round(width * 0.34),
                  height: 4.5,
                  borderRadius: 999,
                  background: 'rgba(15, 23, 42, 0.30)',
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* Clean Subtitle Pill — Strictly inside Xiaohongshu Safe Zone (Zero backdropFilter) */
export const SubtitleBarV3: React.FC<{
  cues: V3SubtitleCue[];
  portrait: boolean;
}> = ({cues, portrait}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const time = frame / fps;
  const active = cues.find((c) => time >= c.startSec && time < c.endSec);
  if (!active) return null;

  const visualLen = (s: string) => {
    let n = 0;
    for (const ch of s) {
      n += ch.charCodeAt(0) <= 0x00ff ? 0.54 : 1.0;
    }
    return n;
  };

  const splitPortraitLines = (text: string): string[] => {
    if (!portrait || visualLen(text) <= 20.5) {
      return [text];
    }
    const commaIdx = text.indexOf('，');
    if (commaIdx > 0 && commaIdx < text.length - 1) {
      const l1 = text.slice(0, commaIdx + 1);
      const l2 = text.slice(commaIdx + 1);
      if (visualLen(l1) >= 5 && visualLen(l2) >= 5 && visualLen(l1) <= 20.5 && visualLen(l2) <= 20.5) {
        return [l1, l2];
      }
    }
    const aiConjIdx = text.indexOf('和 AI');
    if (aiConjIdx > 4 && aiConjIdx < text.length - 3) {
      return [text.slice(0, aiConjIdx).trimEnd(), text.slice(aiConjIdx).trimStart()];
    }
    return [text];
  };

  const renderHighlightedChunk = (chunk: string, hl?: string) => {
    if (!hl || !chunk.includes(hl)) {
      return <span>{chunk}</span>;
    }
    const idx = chunk.indexOf(hl);
    return (
      <>
        {idx > 0 ? <span>{chunk.slice(0, idx)}</span> : null}
        <span style={{color: V3_COLORS.blue}}>{hl}</span>
        {idx + hl.length < chunk.length ? <span>{chunk.slice(idx + hl.length)}</span> : null}
      </>
    );
  };

  const renderText = () => {
    const hl = active.highlightWord?.trim();
    const lines = splitPortraitLines(active.text);
    if (lines.length === 1) {
      return renderHighlightedChunk(lines[0], hl);
    }
    return (
      <>
        {lines.map((ln, idx) => (
          <React.Fragment key={idx}>
            {idx > 0 ? <br /> : null}
            {renderHighlightedChunk(ln, hl)}
          </React.Fragment>
        ))}
      </>
    );
  };

  // 小红书安全区严格保护：left>=64, right>=148 (width=868), bottom>=420 -> bottom: 438px
  const containerStyle: React.CSSProperties = portrait
    ? {
        position: 'absolute',
        left: 64,
        width: 868,
        bottom: 438,
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none',
        zIndex: 60,
      }
    : {
        position: 'absolute',
        left: 120,
        right: 120,
        bottom: 34,
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none',
        zIndex: 60,
      };

  return (
    <div style={containerStyle}>
      <div
        key={active.index}
        style={{
          background: 'rgba(255, 255, 255, 0.96)',
          border: '1.5px solid rgba(15, 23, 42, 0.08)',
          boxShadow: '0 12px 30px rgba(15, 23, 42, 0.13), 0 2px 6px rgba(15, 23, 42, 0.05)',
          borderRadius: 20,
          padding: portrait ? '13px 26px' : '12px 32px',
          maxWidth: portrait ? 844 : 1460,
          textAlign: 'center',
          fontSize: portrait ? 38 : 35,
          fontWeight: 800,
          lineHeight: 1.32,
          letterSpacing: '-0.01em',
          color: V3_COLORS.ink,
          fontFamily: FONT_SANS,
        }}
      >
        {renderText()}
      </div>
    </div>
  );
};
