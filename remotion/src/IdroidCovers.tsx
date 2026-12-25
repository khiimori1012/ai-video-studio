import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {FONT_SANS, V3_COLORS} from './AppleV3DeviceUI';

export type IdroidCoverProps = {
  hero3x4Img: string;
  hero16x9Img: string;
};

/* ============================================================================
   3:4 PORTRAIT COVER (1200x1600) — 小红书 / 微信视频号 / 抖音
   严格执行「一封只给一个承诺」：
   主标：安卓装软件 / 直跑苹果
   副标：不刷机 · 120 帧
   （零目录堆砌、零海外 AI 模型英文原名、零 backdropFilter）
   ============================================================================ */
export const IdroidCover3x4: React.FC<IdroidCoverProps> = ({hero3x4Img}) => {
  return (
    <AbsoluteFill
      style={{
        width: 1200,
        height: 1600,
        backgroundColor: '#F6F3EE',
        fontFamily: FONT_SANS,
        overflow: 'hidden',
      }}
    >
      {/* Full-bleed Nano Banana 3 (nano3) Warm Alabaster Layered Smartphone Cutaway */}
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

      {/* Soft Upper Daylight Veil ensuring razor-sharp headline while keeping lower phone cutaway vivid */}
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(246, 243, 238, 0.90) 0%, rgba(246, 243, 238, 0.62) 34%, rgba(246, 243, 238, 0.08) 54%, rgba(255, 255, 255, 0) 68%)',
        }}
      />

      {/* Subtle Swiss Architectural Hairline Grid in upper negative space */}
      <svg
        width="1200"
        height="760"
        style={{position: 'absolute', top: 0, left: 0, opacity: 0.22, pointerEvents: 'none'}}
      >
        <defs>
          <pattern id="idroid-cov-grid-3x4" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#94A3B8" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="1200" height="760" fill="url(#idroid-cov-grid-3x4)" />
      </svg>

      {/* Single-Promise Editorial Headline Layer */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          height: '100%',
          padding: '86px 76px 64px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          boxSizing: 'border-box',
        }}
      >
        <div>
          {/* Brand quiet accent line */}
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 12,
              marginBottom: 26,
            }}
          >
            <div
              style={{
                width: 12,
                height: 12,
                borderRadius: 6,
                backgroundColor: '#16A34A',
              }}
            />
            <span
              style={{
                fontSize: 28,
                fontWeight: 700,
                letterSpacing: '0.06em',
                color: '#475569',
              }}
            >
              iDroid 开源拆解
            </span>
          </div>

          {/* Giant Single-Promise Headline */}
          <div
            style={{
              fontSize: 118,
              fontWeight: 900,
              lineHeight: 1.12,
              letterSpacing: '-0.038em',
              color: '#111317',
            }}
          >
            <div>安卓装软件</div>
            <div style={{marginTop: 12}}>
              直跑<span style={{color: '#0071E3'}}>苹果</span>
            </div>
          </div>

          {/* Crisp Single-Line Promise Subtitle */}
          <div
            style={{
              marginTop: 34,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 18,
              background: 'rgba(255, 255, 255, 0.94)',
              border: '1.5px solid rgba(15, 23, 42, 0.09)',
              boxShadow: V3_COLORS.shadowMd,
              borderRadius: 999,
              padding: '16px 34px',
            }}
          >
            <span style={{fontSize: 38, fontWeight: 800, color: '#141619'}}>不刷机</span>
            <span style={{fontSize: 34, fontWeight: 700, color: '#94A3B8'}}>·</span>
            <span style={{fontSize: 38, fontWeight: 900, color: '#16A34A'}}>120 帧</span>
          </div>
        </div>

        {/* Quiet bottom-left brand signature */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-start',
            alignItems: 'center',
          }}
        >
          <div
            style={{
              background: 'rgba(255, 255, 255, 0.88)',
              border: '1px solid rgba(15, 23, 42, 0.08)',
              borderRadius: 999,
              padding: '10px 24px',
              fontSize: 24,
              fontWeight: 700,
              color: '#334155',
              letterSpacing: '0.02em',
            }}
          >
            16.2 MB 普通软件 · 卸载即清空
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ============================================================================
   16:9 LANDSCAPE COVER (1920x1080) — YouTube
   复用同主题暖雪花石膏白 + 透明分层手机底图（左留白主标 + 右完整透视手机主体）
   ============================================================================ */
export const IdroidCover16x9: React.FC<IdroidCoverProps> = ({hero16x9Img}) => {
  return (
    <AbsoluteFill
      style={{
        width: 1920,
        height: 1080,
        backgroundColor: '#F6F3EE',
        fontFamily: FONT_SANS,
        overflow: 'hidden',
      }}
    >
      {/* Full-bleed Nano Banana 3 Warm Alabaster 16:9 Layered Smartphone Cutaway */}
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

      {/* Gentle Left Studio Veil keeping right phone architecture crystal sharp */}
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(95deg, rgba(246, 243, 238, 0.92) 0%, rgba(246, 243, 238, 0.72) 42%, rgba(246, 243, 238, 0.05) 62%, rgba(255, 255, 255, 0) 76%)',
        }}
      />

      {/* Left Swiss Hairline Grid */}
      <svg
        width="1040"
        height="1080"
        style={{position: 'absolute', top: 0, left: 0, opacity: 0.22, pointerEvents: 'none'}}
      >
        <defs>
          <pattern id="idroid-cov-grid-16x9" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#94A3B8" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="1040" height="1080" fill="url(#idroid-cov-grid-16x9)" />
      </svg>

      {/* Left Editorial Typography Block */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          width: 1020,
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
            <div style={{width: 13, height: 13, borderRadius: 7, backgroundColor: '#16A34A'}} />
            <span style={{fontSize: 30, fontWeight: 700, letterSpacing: '0.05em', color: '#475569'}}>
              iDroid 开源拆解
            </span>
          </div>

          <div
            style={{
              fontSize: 126,
              fontWeight: 900,
              lineHeight: 1.12,
              letterSpacing: '-0.038em',
              color: '#111317',
            }}
          >
            <div>安卓装软件</div>
            <div style={{marginTop: 14}}>
              直跑<span style={{color: '#0071E3'}}>苹果</span>
            </div>
          </div>

          <div
            style={{
              marginTop: 38,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 20,
              background: 'rgba(255, 255, 255, 0.95)',
              border: '1.5px solid rgba(15, 23, 42, 0.09)',
              boxShadow: V3_COLORS.shadowMd,
              borderRadius: 999,
              padding: '18px 38px',
            }}
          >
            <span style={{fontSize: 40, fontWeight: 800, color: '#141619'}}>不刷机</span>
            <span style={{fontSize: 34, fontWeight: 700, color: '#94A3B8'}}>·</span>
            <span style={{fontSize: 40, fontWeight: 900, color: '#16A34A'}}>120 帧</span>
            <span style={{fontSize: 34, fontWeight: 700, color: '#94A3B8'}}>·</span>
            <span style={{fontSize: 36, fontWeight: 800, color: '#0071E3'}}>16.2 MB</span>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            fontSize: 28,
            fontWeight: 700,
            color: '#475569',
          }}
        >
          <span>开源 1 天破 3,500 星</span>
          <span style={{color: '#CBD5E1'}}>|</span>
          <span>只换内核 · 非模拟器</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};
