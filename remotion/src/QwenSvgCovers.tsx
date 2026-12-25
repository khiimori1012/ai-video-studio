import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {FONT_SANS, V3_COLORS} from './AppleV3DeviceUI';

export type QwenSvgCoverProps = {
  hero3x4Img: string;
  hero16x9Img: string;
};

/* ============================================================================
   3:4 PORTRAIT COVER (1200x1600) — 小红书 / 微信视频号 / 抖音
   严格执行「一封只给一个承诺」与 0 海外模型英文原名：
   主标：45KB 纯代码 / 出有声动画
   副标：零音频文件 · 浏览器直放
   ============================================================================ */
export const QwenSvgCover3x4: React.FC<QwenSvgCoverProps> = ({hero3x4Img}) => {
  return (
    <AbsoluteFill
      style={{
        width: 1200,
        height: 1600,
        backgroundColor: '#FAF5EE',
        fontFamily: FONT_SANS,
        overflow: 'hidden',
      }}
    >
      {/* Full-bleed Nano Banana 3 (nano3) Warm Alabaster Sculptural Code-to-Wave Hero */}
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

      {/* Soft Upper Daylight Veil keeping headline ultra-crisp while lower glass wave shines */}
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(250, 245, 238, 0.92) 0%, rgba(250, 245, 238, 0.70) 36%, rgba(250, 245, 238, 0.12) 56%, rgba(255, 255, 255, 0) 70%)',
        }}
      />

      {/* Subtle Swiss Architectural Hairline Grid in upper negative space */}
      <svg
        width="1200"
        height="780"
        style={{position: 'absolute', top: 0, left: 0, opacity: 0.22, pointerEvents: 'none'}}
      >
        <defs>
          <pattern id="qsvg-cov-grid-3x4" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#94A3B8" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="1200" height="780" fill="url(#qsvg-cov-grid-3x4)" />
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
          {/* Quiet category dot — zero overseas model English names */}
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
                backgroundColor: '#0D9488',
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
              千问新项目实测拆解
            </span>
          </div>

          {/* Giant Single-Promise Headline */}
          <div
            style={{
              fontSize: 112,
              fontWeight: 900,
              lineHeight: 1.13,
              letterSpacing: '-0.036em',
              color: '#111317',
            }}
          >
            <div>
              <span style={{color: '#EA580C'}}>45KB</span> 纯代码
            </div>
            <div style={{marginTop: 14}}>
              出<span style={{color: '#2563EB'}}>有声动画</span>
            </div>
          </div>

          {/* Crisp Single-Line Promise Subtitle Pill */}
          <div
            style={{
              marginTop: 36,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 18,
              background: 'rgba(255, 255, 255, 0.95)',
              border: '1.5px solid rgba(15, 23, 42, 0.09)',
              boxShadow: V3_COLORS.shadowMd,
              borderRadius: 999,
              padding: '16px 34px',
            }}
          >
            <span style={{fontSize: 36, fontWeight: 800, color: '#0D9488'}}>零音频文件</span>
            <span style={{fontSize: 32, fontWeight: 700, color: '#94A3B8'}}>·</span>
            <span style={{fontSize: 36, fontWeight: 800, color: '#141619'}}>浏览器直放</span>
          </div>
        </div>

        {/* Quiet bottom-left proof pill */}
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
            298 行纯文本 · 暂未开源权重
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ============================================================================
   16:9 LANDSCAPE COVER (1920x1080) — YouTube & 推特 (X)
   ============================================================================ */
export const QwenSvgCover16x9: React.FC<QwenSvgCoverProps> = ({hero16x9Img}) => {
  return (
    <AbsoluteFill
      style={{
        width: 1920,
        height: 1080,
        backgroundColor: '#FAF5EE',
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
            'linear-gradient(95deg, rgba(250, 245, 238, 0.94) 0%, rgba(250, 245, 238, 0.76) 44%, rgba(250, 245, 238, 0.08) 64%, rgba(255, 255, 255, 0) 78%)',
        }}
      />

      <svg
        width="1060"
        height="1080"
        style={{position: 'absolute', top: 0, left: 0, opacity: 0.22, pointerEvents: 'none'}}
      >
        <defs>
          <pattern id="qsvg-cov-grid-16x9" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#94A3B8" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="1060" height="1080" fill="url(#qsvg-cov-grid-16x9)" />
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
            <div style={{width: 13, height: 13, borderRadius: 7, backgroundColor: '#0D9488'}} />
            <span style={{fontSize: 30, fontWeight: 700, letterSpacing: '0.05em', color: '#475569'}}>
              Qwen-SVG 实情拆解
            </span>
          </div>

          <div
            style={{
              fontSize: 120,
              fontWeight: 900,
              lineHeight: 1.12,
              letterSpacing: '-0.036em',
              color: '#111317',
            }}
          >
            <div>
              <span style={{color: '#EA580C'}}>45KB</span> 纯代码
            </div>
            <div style={{marginTop: 14}}>
              出<span style={{color: '#2563EB'}}>有声动画</span>
            </div>
          </div>

          <div
            style={{
              marginTop: 38,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 20,
              background: 'rgba(255, 255, 255, 0.96)',
              border: '1.5px solid rgba(15, 23, 42, 0.09)',
              boxShadow: V3_COLORS.shadowMd,
              borderRadius: 999,
              padding: '18px 38px',
            }}
          >
            <span style={{fontSize: 38, fontWeight: 800, color: '#0D9488'}}>零音频文件</span>
            <span style={{fontSize: 32, fontWeight: 700, color: '#94A3B8'}}>·</span>
            <span style={{fontSize: 38, fontWeight: 800, color: '#141619'}}>浏览器直放</span>
            <span style={{fontSize: 32, fontWeight: 700, color: '#94A3B8'}}>·</span>
            <span style={{fontSize: 36, fontWeight: 800, color: '#2563EB'}}>298 行</span>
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
          <span>体积不到 MP4 十分之一</span>
          <span style={{color: '#CBD5E1'}}>|</span>
          <span>暂未开源模型权重</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};
