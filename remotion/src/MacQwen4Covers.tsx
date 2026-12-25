import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {FONT_SANS, V3_COLORS} from './AppleV3DeviceUI';

export type MacQwen4CoverProps = {
  hero3x4Img: string;
  hero16x9Img: string;
};

/* ============================================================================
   3:4 PORTRAIT COVER (1200x1600) — 小红书 / 抖音
   主标题：Mac 跑本地千问 / 改个开关飙到 127
   副标题：48G 模型只占 29G 内存 · 128 次并发实测
   （零 AI 汇报小标签、零黑底终端框、零 backdropFilter）
   ============================================================================ */
export const MacQwen4Cover3x4: React.FC<MacQwen4CoverProps> = ({hero3x4Img}) => {
  return (
    <AbsoluteFill
      style={{
        width: 1200,
        height: 1600,
        backgroundColor: '#F5F3EE',
        fontFamily: FONT_SANS,
        overflow: 'hidden',
      }}
    >
      {/* Full-bleed Nano Banana 3 (nano3) Sunlit Open-Lid MacBook Hero Photo */}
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

      {/* Gentle Upper Studio Daylight Veil keeping Open Lit Screen Vivid & Unobstructed (zero backdropFilter) */}
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(247, 245, 240, 0.86) 0%, rgba(247, 245, 240, 0.56) 36%, rgba(247, 245, 240, 0.04) 56%, rgba(255, 255, 255, 0) 70%)',
        }}
      />

      {/* Fine Swiss Grid Hairline Accent in Upper Open Area */}
      <svg
        width="1200"
        height="860"
        style={{position: 'absolute', top: 0, left: 0, opacity: 0.22, pointerEvents: 'none'}}
      >
        <defs>
          <pattern id="mq4-cov-grid-3x4" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#94A3B8" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="1200" height="860" fill="url(#mq4-cov-grid-3x4)" />
      </svg>

      {/* Editorial Content Layer */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          height: '100%',
          padding: '60px 68px 56px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          boxSizing: 'border-box',
        }}
      >
        {/* Top Headline & Subtitle + Compact Frosted Swiss Telemetry Card */}
        <div>
          <div
            style={{
              fontSize: 98,
              fontWeight: 900,
              lineHeight: 1.13,
              letterSpacing: '-0.035em',
              color: '#141619',
            }}
          >
            <div>
              Mac 跑本地<span style={{color: '#0071E3'}}>千问</span>
            </div>
            <div style={{marginTop: 10}}>
              改个开关飙到 <span style={{color: '#16A34A'}}>127</span>
            </div>
          </div>

          <div
            style={{
              marginTop: 22,
              fontSize: 36,
              fontWeight: 700,
              color: '#374151',
              lineHeight: 1.35,
              letterSpacing: '-0.01em',
            }}
          >
            48G 模型只占 29G 内存 · 128 次并发实测
          </div>

          {/* Crisp Frosted Swiss-Grid Metric Card Floating Cleanly ABOVE Open Laptop Bezel (zero backdropFilter) */}
          <div
            style={{
              marginTop: 28,
              background: 'rgba(255, 255, 255, 0.93)',
              borderRadius: 26,
              border: '1.5px solid rgba(15, 23, 42, 0.09)',
              boxShadow: V3_COLORS.shadowLg,
              padding: '22px 30px',
              display: 'flex',
              flexDirection: 'column',
              gap: 15,
            }}
          >
            <div style={{display: 'flex', alignItems: 'baseline', justifyContent: 'space-between'}}>
              <div style={{display: 'flex', alignItems: 'baseline', gap: 14}}>
                <span style={{fontSize: 34, fontWeight: 700, color: '#64748B', textDecoration: 'line-through'}}>
                  33.8
                </span>
                <span style={{fontSize: 32, fontWeight: 800, color: '#94A3B8'}}>→</span>
                <span style={{fontSize: 56, fontWeight: 900, color: '#16A34A', letterSpacing: '-0.03em'}}>
                  127.4 TPS
                </span>
              </div>
              <div
                style={{
                  background: '#ECFDF3',
                  border: '1.5px solid rgba(22, 163, 74, 0.28)',
                  color: '#15803D',
                  borderRadius: 14,
                  padding: '8px 18px',
                  fontSize: 25,
                  fontWeight: 800,
                }}
              >
                提速近 4 倍
              </div>
            </div>

            {/* 3-Stage Clean Horizontal Bar Preview */}
            <div style={{display: 'flex', flexDirection: 'column', gap: 12}}>
              {[
                {label: '旧版 Qwen3.6', val: '33.8 TPS', pct: 27, color: '#94A3B8', text: '#64748B'},
                {label: '后台限速 PRI=4', val: '45~77 TPS · 59 超时', pct: 52, color: '#EA580C', text: '#C2410C'},
                {label: '改 Interactive PRI=31', val: '127.4 TPS · 0 超时', pct: 100, color: '#16A34A', text: '#15803D'},
              ].map((row) => (
                <div key={row.label} style={{display: 'flex', alignItems: 'center', gap: 16}}>
                  <div style={{width: 248, fontSize: 23, fontWeight: 700, color: '#334155', flexShrink: 0}}>
                    {row.label}
                  </div>
                  <div
                    style={{
                      flex: 1,
                      height: 18,
                      borderRadius: 9,
                      background: '#F1F5F9',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${row.pct}%`,
                        height: '100%',
                        borderRadius: 9,
                        background: row.color,
                      }}
                    />
                  </div>
                  <div
                    style={{
                      width: 248,
                      textAlign: 'right',
                      fontSize: 23,
                      fontWeight: 800,
                      color: row.text,
                      flexShrink: 0,
                    }}
                  >
                    {row.val}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Subtle Anchored Fact Strip (leaves laptop silhouette completely unobstructed!) */}
        <div
          style={{
            alignSelf: 'flex-start',
            background: 'rgba(255, 255, 255, 0.90)',
            border: '1.5px solid rgba(15, 23, 42, 0.08)',
            boxShadow: V3_COLORS.shadowMd,
            borderRadius: 18,
            padding: '14px 24px',
            display: 'flex',
            alignItems: 'center',
            gap: 20,
            fontSize: 24,
            fontWeight: 800,
            color: '#1E293B',
          }}
        >
          <span>64G 统一内存实测</span>
          <span style={{color: '#CBD5E1'}}>|</span>
          <span style={{color: '#0071E3'}}>常驻 29.2 GB</span>
          <span style={{color: '#CBD5E1'}}>|</span>
          <span style={{color: '#16A34A'}}>0 换页 · 闲置 5 分钟自动卸载</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ============================================================================
   16:9 HORIZONTAL COVER (1920x1080) — B站 / YouTube / X
   主标题：Mac 跑本地千问 / 改个开关飙到 127
   副标题：48G 模型只占 29G 内存 · 128 次并发实测
   （零 AI 汇报小标签、零黑底终端框、零 backdropFilter）
   ============================================================================ */
export const MacQwen4Cover16x9: React.FC<MacQwen4CoverProps> = ({hero16x9Img}) => {
  return (
    <AbsoluteFill
      style={{
        width: 1920,
        height: 1080,
        backgroundColor: '#F5F3EE',
        fontFamily: FONT_SANS,
        overflow: 'hidden',
      }}
    >
      {/* Full-bleed Nano Banana 3 (nano3) 16:9 Sunlit Open-Lid Silver MacBook Hero */}
      {hero16x9Img ? (
        <Img
          src={staticFile(hero16x9Img)}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'right bottom',
          }}
        />
      ) : null}

      {/* Gentle Directional Veil keeping Left Typography Crisp and Right Open Lit Screen Vivid */}
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(96deg, rgba(248, 246, 241, 0.92) 0%, rgba(248, 246, 241, 0.74) 40%, rgba(248, 246, 241, 0.14) 58%, rgba(255, 255, 255, 0) 74%)',
        }}
      />

      {/* Subtle Swiss Architectural Grid Overlay on Left Half */}
      <svg
        width="1260"
        height="1080"
        style={{position: 'absolute', top: 0, left: 0, opacity: 0.20, pointerEvents: 'none'}}
      >
        <defs>
          <pattern id="mq4-cov-grid-16x9" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#94A3B8" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="1260" height="1080" fill="url(#mq4-cov-grid-16x9)" />
      </svg>

      {/* Editorial Left Column + Open Right Laptop Stage */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          height: '100%',
          padding: '78px 88px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          boxSizing: 'border-box',
        }}
      >
        {/* Top-Left Bold Title Block */}
        <div style={{maxWidth: 1120}}>
          <div
            style={{
              fontSize: 108,
              fontWeight: 900,
              lineHeight: 1.14,
              letterSpacing: '-0.035em',
              color: '#141619',
            }}
          >
            <div>
              Mac 跑本地<span style={{color: '#0071E3'}}>千问</span>
            </div>
            <div style={{marginTop: 14}}>
              改个开关飙到 <span style={{color: '#16A34A'}}>127</span>
            </div>
          </div>

          <div
            style={{
              marginTop: 28,
              fontSize: 40,
              fontWeight: 700,
              color: '#374151',
              lineHeight: 1.38,
            }}
          >
            48G 模型只占 29G 内存 · 128 次并发实测
          </div>
        </div>

        {/* Lower-Left Clean Swiss Frosted Benchmark Card (Right Laptop 100% Unobstructed!) */}
        <div
          style={{
            width: 890,
            background: 'rgba(255, 255, 255, 0.93)',
            borderRadius: 28,
            border: '1.5px solid rgba(15, 23, 42, 0.09)',
            boxShadow: V3_COLORS.shadowLg,
            padding: '28px 34px',
            display: 'flex',
            flexDirection: 'column',
            gap: 18,
          }}
        >
          <div style={{display: 'flex', alignItems: 'baseline', justifyContent: 'space-between'}}>
            <div style={{display: 'flex', alignItems: 'baseline', gap: 14}}>
              <span style={{fontSize: 34, fontWeight: 700, color: '#64748B', textDecoration: 'line-through'}}>
                33.8 TPS
              </span>
              <span style={{fontSize: 32, fontWeight: 800, color: '#94A3B8'}}>→</span>
              <span style={{fontSize: 54, fontWeight: 900, color: '#16A34A', letterSpacing: '-0.03em'}}>
                127.4 TPS
              </span>
            </div>
            <div style={{fontSize: 25, fontWeight: 800, color: '#0071E3'}}>
              常驻 29.2 GB · 0 换页 · 0 超时
            </div>
          </div>

          <div style={{display: 'flex', flexDirection: 'column', gap: 12}}>
            {[
              {label: '旧版 Qwen3.6', val: '33.8 TPS · 占 34.5 GB', pct: 27, color: '#94A3B8', text: '#64748B'},
              {label: '后台 Background (PRI=4)', val: '45~77 TPS · 59 次超时', pct: 52, color: '#EA580C', text: '#C2410C'},
              {label: '改 Interactive (PRI=31)', val: '127.4 TPS · 0 次超时', pct: 100, color: '#16A34A', text: '#15803D'},
            ].map((row) => (
              <div key={row.label} style={{display: 'flex', alignItems: 'center', gap: 16}}>
                <div style={{width: 285, fontSize: 23, fontWeight: 700, color: '#334155', flexShrink: 0}}>
                  {row.label}
                </div>
                <div
                  style={{
                    flex: 1,
                    height: 18,
                    borderRadius: 9,
                    background: '#F1F5F9',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${row.pct}%`,
                      height: '100%',
                      borderRadius: 9,
                      background: row.color,
                    }}
                  />
                </div>
                <div
                  style={{
                    width: 265,
                    textAlign: 'right',
                    fontSize: 23,
                    fontWeight: 800,
                    color: row.text,
                    flexShrink: 0,
                  }}
                >
                  {row.val}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
