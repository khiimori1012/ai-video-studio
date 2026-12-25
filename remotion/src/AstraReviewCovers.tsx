import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {FONT_SANS, V3_COLORS} from './AppleV3DeviceUI';

export type AstraReviewCoverProps = {
  hero3x4Img: string;
  hero16x9Img: string;
};

/* ============================================================================
   3:4 PORTRAIT COVER (1200x1600) — 小红书 / 微信视频号 / 抖音
   严格执行「一封只给一个承诺」与 0 海外模型英文原名：
   主标：用量翻三倍，但有个短板
   副标：独立评测与安全报告实查
   ============================================================================ */
export const AstraReviewCover3x4: React.FC<AstraReviewCoverProps> = ({hero3x4Img}) => {
  return (
    <AbsoluteFill
      style={{
        width: 1200,
        height: 1600,
        backgroundColor: '#F6F4EE',
        fontFamily: FONT_SANS,
        overflow: 'hidden',
      }}
    >
      {/* Full-bleed Nano Banana 3 Warm Alabaster Titanium Armillary Hero */}
      {hero3x4Img ? (
        <Img
          src={staticFile(hero3x4Img)}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'center bottom',
          }}
        />
      ) : null}

      {/* Soft Upper Daylight Veil keeping headline razor-crisp while sculpture gleams below */}
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(246, 244, 238, 0.94) 0%, rgba(246, 244, 238, 0.78) 34%, rgba(246, 244, 238, 0.14) 52%, rgba(255, 255, 255, 0) 68%)',
        }}
      />

      {/* Subtle Architectural Hairline Grid in upper negative space */}
      <svg
        width="1200"
        height="760"
        style={{position: 'absolute', top: 0, left: 0, opacity: 0.2, pointerEvents: 'none'}}
      >
        <defs>
          <pattern id="astra-cov-grid-3x4" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#94A3B8" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="1200" height="760" fill="url(#astra-cov-grid-3x4)" />
      </svg>

      {/* Single-Promise Editorial Headline Layer */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          height: '100%',
          padding: '84px 76px 64px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          boxSizing: 'border-box',
        }}
      >
        <div>
          {/* Quiet category eyebrow — zero overseas model English names */}
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 12,
              marginBottom: 28,
            }}
          >
            <div
              style={{
                width: 13,
                height: 13,
                borderRadius: 7,
                backgroundColor: '#2563EB',
              }}
            />
            <span
              style={{
                fontSize: 29,
                fontWeight: 700,
                letterSpacing: '0.05em',
                color: '#475569',
              }}
            >
              海外新旗舰大模型实测拆解
            </span>
          </div>

          {/* Giant Single-Promise Main Headline */}
          <div
            style={{
              fontSize: 112,
              fontWeight: 900,
              lineHeight: 1.14,
              letterSpacing: '-0.036em',
              color: '#18181B',
            }}
          >
            <div>
              用量翻<span style={{color: '#2563EB'}}>三倍</span>，
            </div>
            <div style={{marginTop: 14}}>
              但有个<span style={{color: '#DC2626'}}>短板</span>
            </div>
          </div>

          {/* Crisp Single-Line Promise Subtitle Pill */}
          <div
            style={{
              marginTop: 38,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 14,
              background: 'rgba(255, 255, 255, 0.96)',
              border: '1.5px solid #E5DDD0',
              boxShadow: V3_COLORS.shadowMd,
              borderRadius: 999,
              padding: '16px 36px',
            }}
          >
            <span
              style={{
                width: 11,
                height: 11,
                borderRadius: 6,
                backgroundColor: '#D97706',
                display: 'inline-block',
              }}
            />
            <span style={{fontSize: 38, fontWeight: 800, color: '#18181B', letterSpacing: '0.01em'}}>
              独立评测与安全报告实查
            </span>
          </div>
        </div>

        {/* Quiet bottom-left personal brand badge */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-start',
            alignItems: 'center',
          }}
        >
          <div
            style={{
              background: 'rgba(255, 255, 255, 0.90)',
              border: '1px solid rgba(15, 23, 42, 0.08)',
              borderRadius: 999,
              padding: '11px 26px',
              fontSize: 25,
              fontWeight: 700,
              color: '#334155',
              letterSpacing: '0.02em',
            }}
          >
            示例频道 · 实测拆解
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ============================================================================
   16:9 LANDSCAPE COVER (1920x1080) — YouTube
   共用同一唯一承诺主副标，零海外英文原名，左侧留白排版、右侧钛金属星轨主体完整呈现
   ============================================================================ */
export const AstraReviewCover16x9: React.FC<AstraReviewCoverProps> = ({hero16x9Img}) => {
  return (
    <AbsoluteFill
      style={{
        width: 1920,
        height: 1080,
        backgroundColor: '#F6F4EE',
        fontFamily: FONT_SANS,
        overflow: 'hidden',
      }}
    >
      {hero16x9Img ? (
        <Img
          src={staticFile(hero16x9Img)}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'right center',
          }}
        />
      ) : null}

      <AbsoluteFill
        style={{
          background:
            'linear-gradient(95deg, rgba(246, 244, 238, 0.95) 0%, rgba(246, 244, 238, 0.78) 44%, rgba(246, 244, 238, 0.10) 62%, rgba(255, 255, 255, 0) 76%)',
        }}
      />

      <svg
        width="1060"
        height="1080"
        style={{position: 'absolute', top: 0, left: 0, opacity: 0.2, pointerEvents: 'none'}}
      >
        <defs>
          <pattern id="astra-cov-grid-16x9" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#94A3B8" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="1060" height="1080" fill="url(#astra-cov-grid-16x9)" />
      </svg>

      <div
        style={{
          position: 'relative',
          zIndex: 2,
          width: 1080,
          height: '100%',
          padding: '96px 0 88px 96px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          boxSizing: 'border-box',
        }}
      >
        <div>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 12,
              marginBottom: 28,
            }}
          >
            <div style={{width: 13, height: 13, borderRadius: 7, backgroundColor: '#2563EB'}} />
            <span style={{fontSize: 30, fontWeight: 700, letterSpacing: '0.05em', color: '#475569'}}>
              海外新旗舰大模型实测拆解
            </span>
          </div>

          <div
            style={{
              fontSize: 122,
              fontWeight: 900,
              lineHeight: 1.13,
              letterSpacing: '-0.036em',
              color: '#18181B',
            }}
          >
            <div>
              用量翻<span style={{color: '#2563EB'}}>三倍</span>，
            </div>
            <div style={{marginTop: 14}}>
              但有个<span style={{color: '#DC2626'}}>短板</span>
            </div>
          </div>

          <div
            style={{
              marginTop: 40,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 16,
              background: 'rgba(255, 255, 255, 0.96)',
              border: '1.5px solid #E5DDD0',
              boxShadow: V3_COLORS.shadowMd,
              borderRadius: 999,
              padding: '18px 40px',
            }}
          >
            <span
              style={{
                width: 12,
                height: 12,
                borderRadius: 6,
                backgroundColor: '#D97706',
                display: 'inline-block',
              }}
            />
            <span style={{fontSize: 40, fontWeight: 800, color: '#18181B'}}>
              独立评测与安全报告实查
            </span>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-start',
          }}
        >
          <div
            style={{
              background: 'rgba(255, 255, 255, 0.90)',
              border: '1px solid rgba(15, 23, 42, 0.08)',
              borderRadius: 999,
              padding: '12px 28px',
              fontSize: 27,
              fontWeight: 700,
              color: '#334155',
              letterSpacing: '0.02em',
            }}
          >
            示例频道 · 实测拆解
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
