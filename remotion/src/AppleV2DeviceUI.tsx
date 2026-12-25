import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';

export const FONT_SANS =
  '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "SF Pro Display", "Helvetica Neue", sans-serif';

export const V2_COLORS = {
  ink: '#111827',
  muted: '#4B5563',
  softMuted: '#6B7280',
  blue: '#0071E3',
  blueLight: '#E8F2FE',
  blueBorder: 'rgba(0, 113, 227, 0.34)',
  orange: '#EA580C',
  orangeLight: '#FFF3E8',
  orangeBorder: 'rgba(234, 88, 12, 0.38)',
  red: '#DC2626',
  redLight: '#FEF2F2',
  green: '#16A34A',
  greenIos: '#34C759',
  greenLight: '#ECFDF3',
  greenBorder: 'rgba(22, 163, 74, 0.35)',
  cardBg: 'rgba(255, 255, 255, 0.96)',
  cardBorder: 'rgba(15, 23, 42, 0.09)',
  shadowLg: '0 24px 60px rgba(15, 23, 42, 0.18), 0 4px 14px rgba(15, 23, 42, 0.08)',
  shadowMd: '0 14px 34px rgba(15, 23, 42, 0.12), 0 2px 8px rgba(15, 23, 42, 0.05)',
};

export interface V2SubtitleCue {
  index: number;
  startSec: number;
  endSec: number;
  text: string;
  highlightWord?: string;
}

export function useCleanReveal(
  frame: number,
  fps: number,
  delaySec: number,
  yOffset = 20,
): React.CSSProperties {
  const start = Math.round(delaySec * fps);
  if (frame < start) {
    return {opacity: 0, visibility: 'hidden'};
  }
  if (frame >= start + Math.round(fps * 0.85)) {
    return {opacity: 1};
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

export const EyebrowBadge: React.FC<{
  label: string;
  accent?: string;
  portrait: boolean;
}> = ({label, accent = V2_COLORS.blue, portrait}) => (
  <div
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 10,
      padding: portrait ? '9px 20px' : '8px 18px',
      borderRadius: 999,
      background: '#FFFFFF',
      border: '1.5px solid rgba(15, 23, 42, 0.09)',
      boxShadow: '0 8px 22px rgba(15, 23, 42, 0.09)',
      width: 'fit-content',
      fontFamily: FONT_SANS,
    }}
  >
    <span
      style={{
        width: 10,
        height: 10,
        borderRadius: 999,
        backgroundColor: accent,
        display: 'inline-block',
      }}
    />
    <span
      style={{
        fontSize: portrait ? 25 : 22,
        fontWeight: 800,
        color: V2_COLORS.ink,
        letterSpacing: '0.01em',
      }}
    >
      {label}
    </span>
  </div>
);

export type GlyphKind =
  | 'chat'
  | 'note'
  | 'map'
  | 'camera'
  | 'wallet'
  | 'calendar'
  | 'music'
  | 'search'
  | 'browser'
  | 'book'
  | 'mail'
  | 'gear'
  | 'clock'
  | 'photo'
  | 'bag'
  | 'cloud'
  | 'run'
  | 'heart'
  | 'lamp'
  | 'ac'
  | 'lock'
  | 'ear'
  | 'headphones'
  | 'mic'
  | 'ghost';

export const GlyphSvg: React.FC<{kind: GlyphKind; size?: number; color?: string}> = ({
  kind,
  size = 24,
  color = '#FFFFFF',
}) => {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: color,
    strokeWidth: 2.1,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  switch (kind) {
    case 'ear':
      return (
        <svg {...common}>
          <path d="M6 10a6 6 0 1 1 11.2 3c-.7 1.3-2 2.2-2.7 3.5-.6 1.1-.9 2.5-2.5 2.5-1.4 0-2-.9-2-2" />
          <path d="M10 10a2.5 2.5 0 0 1 4.5 1.5c0 1.4-1.5 2-1.5 3" />
          <circle cx="18.5" cy="6.5" r="2" fill={color} stroke="none" />
        </svg>
      );
    case 'headphones':
      return (
        <svg {...common}>
          <path d="M4 13a8 8 0 0 1 16 0" />
          <rect x="3" y="13" width="4" height="7" rx="2" fill={color} />
          <rect x="17" y="13" width="4" height="7" rx="2" fill={color} />
        </svg>
      );
    case 'mic':
      return (
        <svg {...common}>
          <rect x="9" y="3" width="6" height="11" rx="3" fill={color} />
          <path d="M5 11a7 7 0 0 0 14 0" />
          <path d="M12 18v3" />
          <path d="M8.5 21h7" />
        </svg>
      );
    case 'run':
      return (
        <svg {...common}>
          <circle cx="15" cy="5" r="2" fill={color} />
          <path d="M7 17l3-4 2 2 3-4" />
          <path d="M10 11l3-2 3 2 2-1" />
          <path d="M13 15l3 5" />
        </svg>
      );
    case 'heart':
      return (
        <svg {...common}>
          <path
            d="M12 20s-7-4.6-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.4-7 10-7 10z"
            fill={color}
          />
        </svg>
      );
    case 'lamp':
      return (
        <svg {...common}>
          <path d="M9 18h6" />
          <path d="M10 21h4" />
          <path d="M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.4 1 2.5h6c0-1.1.3-1.8 1-2.5A6 6 0 0 0 12 3z" />
        </svg>
      );
    case 'ac':
      return (
        <svg {...common}>
          <rect x="3" y="5" width="18" height="8" rx="2" />
          <path d="M7 17c0 1.5-1 2.5-1 3" />
          <path d="M12 17c0 1.5-1 2.5-1 3" />
          <path d="M17 17c0 1.5-1 2.5-1 3" />
        </svg>
      );
    case 'lock':
      return (
        <svg {...common}>
          <rect x="5" y="11" width="14" height="9" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
      );
    case 'chat':
      return (
        <svg {...common}>
          <path
            d="M4 11.5C4 7.4 7.6 4 12 4s8 3.4 8 7.5S16.4 19 12 19c-1.3 0-2.5-.3-3.6-.8L4 20l1.1-3.4A7.2 7.2 0 0 1 4 11.5z"
            fill={color}
          />
        </svg>
      );
    case 'note':
      return (
        <svg {...common}>
          <rect x="5" y="4" width="14" height="16" rx="2" />
          <path d="M8 9h8M8 13h8M8 17h5" />
        </svg>
      );
    case 'map':
      return (
        <svg {...common}>
          <path d="M12 21s-6-5.5-6-10a6 6 0 1 1 12 0c0 4.5-6 10-6 10z" />
          <circle cx="12" cy="11" r="2.2" fill={color} />
        </svg>
      );
    case 'camera':
      return (
        <svg {...common}>
          <rect x="3" y="7" width="18" height="12" rx="3" />
          <circle cx="12" cy="13" r="3.2" />
          <path d="M8 7l1.5-2h5L16 7" />
        </svg>
      );
    case 'wallet':
      return (
        <svg {...common}>
          <rect x="3" y="6" width="18" height="12" rx="2.5" />
          <path d="M3 10h18" />
          <circle cx="16.5" cy="14" r="1.2" fill={color} />
        </svg>
      );
    case 'calendar':
      return (
        <svg {...common}>
          <rect x="4" y="5" width="16" height="15" rx="2.5" />
          <path d="M4 10h16M8 3v4M16 3v4" />
        </svg>
      );
    case 'music':
      return (
        <svg {...common}>
          <path d="M9 18V6l10-2v12" />
          <circle cx="6.5" cy="18" r="2.5" fill={color} />
          <circle cx="16.5" cy="16" r="2.5" fill={color} />
        </svg>
      );
    case 'search':
      return (
        <svg {...common}>
          <circle cx="11" cy="11" r="6" />
          <path d="M20 20l-4.2-4.2" />
        </svg>
      );
    case 'browser':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" />
          <path d="M15 9l-2 6-4-2 6-4z" fill={color} />
        </svg>
      );
    case 'book':
      return (
        <svg {...common}>
          <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21V5.5z" />
          <path d="M8 7h8" />
        </svg>
      );
    case 'mail':
      return (
        <svg {...common}>
          <rect x="3" y="6" width="18" height="12" rx="2" />
          <path d="M4 7l8 6 8-6" />
        </svg>
      );
    case 'gear':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3.2" />
          <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" />
        </svg>
      );
    case 'clock':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 7.5V12l3 2" />
        </svg>
      );
    case 'photo':
      return (
        <svg {...common}>
          <rect x="4" y="5" width="16" height="14" rx="2.5" />
          <circle cx="9" cy="10" r="1.5" fill={color} />
          <path d="M4 16l4.5-4 3.5 3.5 2.5-2.5L20 17" />
        </svg>
      );
    case 'bag':
      return (
        <svg {...common}>
          <path d="M5 8h14l-1 12H6L5 8z" />
          <path d="M9 8V6a3 3 0 0 1 6 0v2" />
        </svg>
      );
    case 'cloud':
      return (
        <svg {...common}>
          <path d="M7 18h10a4 4 0 0 0 .8-7.9A5.5 5.5 0 0 0 7.2 9 3.8 3.8 0 0 0 7 18z" />
        </svg>
      );
    case 'ghost':
    default:
      return (
        <svg {...common}>
          <rect x="5" y="5" width="14" height="14" rx="4" strokeDasharray="3 3" />
          <path d="M9 12h6" />
        </svg>
      );
  }
};

export const AppIconTile: React.FC<{
  kind: GlyphKind;
  bg: string;
  label?: string;
  size?: number;
  labelSize?: number;
  highlight?: 'orange' | 'blue' | 'red' | 'none';
  jiggleDeg?: number;
  showMinus?: boolean;
  ghost?: boolean;
}> = ({
  kind,
  bg,
  label,
  size = 64,
  labelSize = 15,
  highlight = 'none',
  jiggleDeg = 0,
  showMinus = false,
  ghost = false,
}) => {
  const ringColor =
    highlight === 'orange'
      ? V2_COLORS.orange
      : highlight === 'red'
      ? V2_COLORS.red
      : highlight === 'blue'
      ? V2_COLORS.blue
      : 'transparent';

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 6,
        position: 'relative',
        transform: jiggleDeg ? `rotate(${jiggleDeg.toFixed(2)}deg)` : undefined,
      }}
    >
      <div
        style={{
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.24),
          background: ghost ? 'rgba(203, 213, 225, 0.55)' : bg,
          border: ghost
            ? '2px dashed rgba(100, 116, 139, 0.65)'
            : highlight !== 'none'
            ? `3.5px solid ${ringColor}`
            : '1px solid rgba(255, 255, 255, 0.4)',
          boxShadow:
            highlight !== 'none'
              ? `0 0 0 5px ${
                  highlight === 'orange'
                    ? 'rgba(234, 88, 12, 0.20)'
                    : highlight === 'red'
                    ? 'rgba(220, 38, 38, 0.22)'
                    : 'rgba(0, 113, 227, 0.20)'
                }, 0 8px 18px rgba(15, 23, 42, 0.14)`
              : ghost
              ? 'none'
              : '0 4px 12px rgba(15, 23, 42, 0.12)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
          opacity: ghost ? 0.72 : 1,
        }}
      >
        <GlyphSvg
          kind={kind}
          size={Math.round(size * 0.52)}
          color={ghost ? '#64748B' : '#FFFFFF'}
        />
        {showMinus ? (
          <span
            style={{
              position: 'absolute',
              top: -6,
              left: -6,
              width: 20,
              height: 20,
              borderRadius: 999,
              background: '#CBD5E1',
              color: '#334155',
              fontSize: 15,
              fontWeight: 900,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '1.5px solid #FFFFFF',
            }}
          >
            −
          </span>
        ) : null}
      </div>
      {label ? (
        <span
          style={{
            fontSize: labelSize,
            fontWeight: highlight !== 'none' ? 800 : 600,
            color:
              highlight === 'orange'
                ? V2_COLORS.orange
                : highlight === 'red'
                ? V2_COLORS.red
                : ghost
                ? '#64748B'
                : V2_COLORS.ink,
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

export const IPhoneFrame: React.FC<{
  width: number;
  height: number;
  wallpaper?: string;
  statusDark?: boolean;
  children: React.ReactNode;
}> = ({
  width,
  height,
  wallpaper = 'linear-gradient(160deg, #EAF3FF 0%, #F7F9FC 48%, #FFF5EC 100%)',
  statusDark = true,
  children,
}) => {
  const statusColor = statusDark ? '#111827' : '#FFFFFF';
  return (
    <div
      style={{
        width,
        height,
        borderRadius: 50,
        padding: 10,
        background: 'linear-gradient(145deg, #D5D9DF 0%, #AEB5BF 45%, #DCE0E6 100%)',
        boxShadow: '0 26px 64px rgba(15, 23, 42, 0.24), 0 4px 14px rgba(15, 23, 42, 0.10)',
        boxSizing: 'border-box',
        position: 'relative',
        fontFamily: FONT_SANS,
      }}
    >
      {/* Inner thin black display bezel */}
      <div
        style={{
          width: '100%',
          height: '100%',
          borderRadius: 42,
          padding: 4,
          background: '#141619',
          boxSizing: 'border-box',
          overflow: 'hidden',
        }}
      >
        {/* Bright lit OLED screen */}
        <div
          style={{
            width: '100%',
            height: '100%',
            borderRadius: 38,
            background: wallpaper,
            position: 'relative',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* iOS Status Bar + Dynamic Island */}
          <div
            style={{
              height: 42,
              padding: '0 24px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              position: 'relative',
              zIndex: 10,
              flexShrink: 0,
            }}
          >
            <span style={{fontSize: 16, fontWeight: 700, color: statusColor}}>9:41</span>
            <div
              style={{
                width: 96,
                height: 24,
                borderRadius: 999,
                background: '#111317',
              }}
            />
            <div style={{display: 'flex', alignItems: 'center', gap: 6}}>
              <svg width="16" height="12" viewBox="0 0 16 12" fill={statusColor}>
                <rect x="0" y="8" width="3" height="4" rx="0.8" />
                <rect x="4.5" y="5.5" width="3" height="6.5" rx="0.8" />
                <rect x="9" y="3" width="3" height="9" rx="0.8" />
                <rect x="13.5" y="0.5" width="2.5" height="11.5" rx="0.8" />
              </svg>
              <div
                style={{
                  width: 24,
                  height: 12,
                  borderRadius: 3.5,
                  border: `1.5px solid ${statusColor}`,
                  padding: 1.5,
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                <div style={{width: '88%', height: '100%', borderRadius: 1.5, background: statusColor}} />
              </div>
            </div>
          </div>

          {/* Screen Body */}
          <div style={{flex: 1, position: 'relative', overflow: 'hidden'}}>{children}</div>

          {/* Home Indicator */}
          <div
            style={{
              height: 18,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              zIndex: 10,
            }}
          >
            <div
              style={{
                width: 118,
                height: 5,
                borderRadius: 999,
                background: 'rgba(15, 23, 42, 0.28)',
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export const MacWindow: React.FC<{
  title: string;
  subtitle?: string;
  width: number;
  height?: number;
  rightPill?: React.ReactNode;
  children: React.ReactNode;
}> = ({title, subtitle, width, height, rightPill, children}) => (
  <div
    style={{
      width,
      height,
      borderRadius: 24,
      background: '#FFFFFF',
      border: '1.5px solid rgba(15, 23, 42, 0.10)',
      boxShadow: V2_COLORS.shadowLg,
      overflow: 'hidden',
      display: 'flex',
      flexDirection: 'column',
      fontFamily: FONT_SANS,
    }}
  >
    {/* macOS Sequoia Titlebar */}
    <div
      style={{
        height: 52,
        padding: '0 20px',
        background: '#F8FAFC',
        borderBottom: '1px solid rgba(15, 23, 42, 0.08)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        flexShrink: 0,
      }}
    >
      <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
          <span style={{width: 13, height: 13, borderRadius: 999, background: '#FF5F57', display: 'inline-block'}} />
          <span style={{width: 13, height: 13, borderRadius: 999, background: '#FEBC2E', display: 'inline-block'}} />
          <span style={{width: 13, height: 13, borderRadius: 999, background: '#28C840', display: 'inline-block'}} />
        </div>
        <span style={{fontSize: 20, fontWeight: 800, color: V2_COLORS.ink}}>{title}</span>
        {subtitle ? (
          <span style={{fontSize: 17, fontWeight: 600, color: V2_COLORS.softMuted}}>{subtitle}</span>
        ) : null}
      </div>
      {rightPill || null}
    </div>
    <div style={{flex: 1, position: 'relative', overflow: 'hidden'}}>{children}</div>
  </div>
);

export const TouchFingerRing: React.FC<{
  x: number;
  y: number;
  pressed?: boolean;
  opacity?: number;
}> = ({x, y, pressed = false, opacity = 1}) => {
  if (opacity <= 0.01) return null;
  const sz = pressed ? 44 : 52;
  return (
    <div
      style={{
        position: 'absolute',
        left: x - sz / 2,
        top: y - sz / 2,
        width: sz,
        height: sz,
        borderRadius: 999,
        background: pressed ? 'rgba(0, 113, 227, 0.34)' : 'rgba(255, 255, 255, 0.72)',
        border: `3px solid ${pressed ? '#0071E3' : 'rgba(15, 23, 42, 0.45)'}`,
        boxShadow: '0 6px 18px rgba(0, 113, 227, 0.26)',
        opacity,
        pointerEvents: 'none',
        zIndex: 40,
      }}
    />
  );
};

export const MacPointerSvg: React.FC<{x: number; y: number; opacity?: number}> = ({
  x,
  y,
  opacity = 1,
}) => {
  if (opacity <= 0.01) return null;
  return (
    <svg
      width="28"
      height="32"
      viewBox="0 0 28 32"
      style={{
        position: 'absolute',
        left: x,
        top: y,
        opacity,
        pointerEvents: 'none',
        zIndex: 50,
        filter: 'drop-shadow(0 3px 6px rgba(15,23,42,0.28))',
      }}
    >
      <path
        d="M3 2L3 24L9 18.5L13.8 28L17.4 26.2L12.6 16.8L21 16.5L3 2Z"
        fill="#111827"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export const SubtitleBarV2: React.FC<{
  cues: V2SubtitleCue[];
  portrait: boolean;
}> = ({cues, portrait}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const time = frame / fps;
  const active = cues.find((c) => time >= c.startSec && time < c.endSec);
  if (!active) return null;

  const renderText = () => {
    const hl = active.highlightWord?.trim();
    if (!hl || !active.text.includes(hl)) {
      return <span>{active.text}</span>;
    }
    const idx = active.text.indexOf(hl);
    return (
      <>
        {idx > 0 ? <span>{active.text.slice(0, idx)}</span> : null}
        <span style={{color: V2_COLORS.blue}}>{hl}</span>
        {idx + hl.length < active.text.length ? (
          <span>{active.text.slice(idx + hl.length)}</span>
        ) : null}
      </>
    );
  };

  // 小红书安全区严格保护：left>=64, right>=148 (width=868), bottom>=420 -> 底边停在 y=1482 (bottom: 438px)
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
          boxShadow: '0 12px 32px rgba(15, 23, 42, 0.14), 0 2px 6px rgba(15, 23, 42, 0.06)',
          borderRadius: 22,
          padding: portrait ? '14px 26px' : '13px 32px',
          maxWidth: portrait ? 844 : 1460,
          textAlign: 'center',
          fontSize: portrait ? 39 : 36,
          fontWeight: 800,
          lineHeight: 1.32,
          letterSpacing: '-0.01em',
          color: V2_COLORS.ink,
          fontFamily: FONT_SANS,
        }}
      >
        {renderText()}
      </div>
    </div>
  );
};
