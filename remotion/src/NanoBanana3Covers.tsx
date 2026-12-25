import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {EditorialPaperBg, FONT_SANS, V3_COLORS} from './AppleV3DeviceUI';

export type NB3CoverProps = {
  sodaCanStill: string;
  transparentStickersImg: string;
  brandControlImg: string;
};

/* Clean Light Checkerboard Background for Transparent PNG Layer Showcase */
const AlphaCheckerBg: React.FC = () => (
  <svg width="100%" height="100%" style={{position: 'absolute', inset: 0}}>
    <defs>
      <pattern id="nb3-checker" width="20" height="20" patternUnits="userSpaceOnUse">
        <rect width="10" height="10" fill="#F1F5F9" />
        <rect x="10" y="10" width="10" height="10" fill="#F1F5F9" />
        <rect x="10" width="10" height="10" fill="#FFFFFF" />
        <rect y="10" width="10" height="10" fill="#FFFFFF" />
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill="url(#nb3-checker)" />
  </svg>
);

/* ============================================================================
   3:4 PORTRAIT COVER (1200x1600) — 小红书 / 抖音
   主标题：AI 改图终于能分层了 / 还能一键抠透明底
   副标题：谷歌刚发 Nano Banana 3 · 拆图层 · 矢量改字 · 8K 放大
   （零 AI 汇报小标签、零 backdropFilter）
   ============================================================================ */
export const NanoBanana3Cover3x4: React.FC<NB3CoverProps> = ({
  sodaCanStill,
  transparentStickersImg,
  brandControlImg,
}) => {
  return (
    <AbsoluteFill
      style={{
        width: 1200,
        height: 1600,
        backgroundColor: '#F6F4EF',
        fontFamily: FONT_SANS,
        overflow: 'hidden',
      }}
    >
      <EditorialPaperBg />

      <div
        style={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          height: '100%',
          padding: '86px 68px 66px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          boxSizing: 'border-box',
        }}
      >
        {/* Top Clean Editorial Title Block (ZERO AI eyebrow pills!) */}
        <div>
          <div
            style={{
              fontSize: 94,
              fontWeight: 900,
              lineHeight: 1.18,
              letterSpacing: '-0.03em',
              color: '#141619',
            }}
          >
            <div>
              AI 改图终于能<span style={{color: '#0071E3'}}>分层</span>了
            </div>
            <div style={{marginTop: 12}}>
              还能一键抠<span style={{color: '#EA580C'}}>透明底</span>
            </div>
          </div>

          <div
            style={{
              marginTop: 30,
              fontSize: 34,
              fontWeight: 700,
              color: '#374151',
              lineHeight: 1.4,
            }}
          >
            谷歌刚发 Nano Banana 3 · 拆图层 · 矢量改字 · 8K 放大
          </div>
        </div>

        {/* Center/Bottom High-Impact Editorial Collage of Real Official Visuals + Exploded Layers */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 24,
            marginTop: 42,
            flex: 1,
            justifyContent: 'space-between',
          }}
        >
          {/* Main split visual: Left Exploded 3-Layer Card + Right Official 4K Silver SODA Can */}
          <div style={{display: 'flex', gap: 22, height: 615}}>
            {/* Left: Exploded 3-Layer Stack Visual */}
            <div
              style={{
                flex: 1.05,
                background: '#FFFFFF',
                borderRadius: 30,
                padding: 26,
                border: '1.5px solid rgba(15, 23, 42, 0.08)',
                boxShadow: V3_COLORS.shadowLg,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div style={{fontSize: 28, fontWeight: 800, color: '#141619'}}>
                单图一键拆 3 层
              </div>

              <div style={{display: 'flex', flexDirection: 'column', gap: 16}}>
                {[
                  {num: '03', name: '文字层', sub: '指定字体 · 曲面可改', color: '#7C3AED', soft: '#F3EEFF'},
                  {num: '02', name: '物体层', sub: '单点换色 · 影随物动', color: '#EA580C', soft: '#FFF4EB'},
                  {num: '01', name: '背景层', sub: '遮挡区域自动补齐', color: '#0071E3', soft: '#EBF4FF'},
                ].map((layer) => (
                  <div
                    key={layer.num}
                    style={{
                      background: layer.soft,
                      border: `2px solid ${layer.color}`,
                      borderRadius: 20,
                      padding: '18px 20px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <div>
                      <div style={{fontSize: 28, fontWeight: 900, color: layer.color}}>{layer.name}</div>
                      <div style={{fontSize: 20, fontWeight: 600, color: '#4B5563', marginTop: 4}}>{layer.sub}</div>
                    </div>
                    <div
                      style={{
                        width: 46,
                        height: 46,
                        borderRadius: 14,
                        background: layer.color,
                        color: '#FFFFFF',
                        fontSize: 22,
                        fontWeight: 900,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {layer.num}
                    </div>
                  </div>
                ))}
              </div>

              <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
                <div style={{width: 24, height: 24, borderRadius: 7, background: '#EC6831'}} />
                <span style={{fontSize: 21, fontWeight: 700, color: '#374151'}}>精确色号 #EC6831 · 不重画其余画面</span>
              </div>
            </div>

            {/* Right: Real 4K Silver Soda Can Curved Vector Text */}
            <div
              style={{
                flex: 0.95,
                background: '#FFFFFF',
                borderRadius: 30,
                padding: 14,
                border: '1.5px solid rgba(15, 23, 42, 0.08)',
                boxShadow: V3_COLORS.shadowLg,
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div style={{position: 'relative', flex: 1, borderRadius: 20, overflow: 'hidden'}}>
                {sodaCanStill ? (
                  <Img
                    src={staticFile(sodaCanStill)}
                    style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center center'}}
                  />
                ) : null}
                <div
                  style={{
                    position: 'absolute',
                    left: 16,
                    bottom: 16,
                    background: 'rgba(255, 255, 255, 0.95)',
                    borderRadius: 14,
                    padding: '8px 16px',
                    fontSize: 21,
                    fontWeight: 800,
                    color: '#141619',
                  }}
                >
                  金属弧面实时改字
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Strip: Real Transparent Checkerboard Stickers Showcase */}
          <div
            style={{
              position: 'relative',
              height: 410,
              background: '#FFFFFF',
              borderRadius: 30,
              padding: 16,
              border: '1.5px solid rgba(15, 23, 42, 0.08)',
              boxShadow: V3_COLORS.shadowMd,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div style={{position: 'relative', flex: 1, borderRadius: 18, overflow: 'hidden'}}>
              <AlphaCheckerBg />
              {transparentStickersImg ? (
                <Img
                  src={staticFile(transparentStickersImg)}
                  style={{position: 'relative', zIndex: 1, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center center'}}
                />
              ) : null}
            </div>
            <div style={{marginTop: 10, padding: '0 8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
              <span style={{fontSize: 22, fontWeight: 800, color: '#141619'}}>透明底贴纸 / 图标直出 · 14 张参考图定画风</span>
              <span style={{fontSize: 18, fontWeight: 600, color: '#6B7280'}}>图源：Google 官方演示</span>
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ============================================================================
   16:9 HORIZONTAL COVER (1920x1080) — B站 / YouTube / X
   主标题：AI 改图终于能分层了 / 还能一键抠透明底
   副标题：谷歌刚发 Nano Banana 3 · 拆图层 · 矢量改字 · 8K 放大
   ============================================================================ */
export const NanoBanana3Cover16x9: React.FC<NB3CoverProps> = ({
  sodaCanStill,
  transparentStickersImg,
  brandControlImg,
}) => {
  return (
    <AbsoluteFill
      style={{
        width: 1920,
        height: 1080,
        backgroundColor: '#F6F4EF',
        fontFamily: FONT_SANS,
        overflow: 'hidden',
      }}
    >
      <EditorialPaperBg />

      <div
        style={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          height: '100%',
          padding: '74px 82px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 54,
          boxSizing: 'border-box',
        }}
      >
        {/* Left Column: Massive Clean Typography + Key Feature Pills */}
        <div
          style={{
            flex: 1.05,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            height: '100%',
          }}
        >
          <div style={{marginTop: 22}}>
            <div
              style={{
                fontSize: 98,
                fontWeight: 900,
                lineHeight: 1.16,
                letterSpacing: '-0.03em',
                color: '#141619',
              }}
            >
              <div>
                AI 改图终于能<span style={{color: '#0071E3'}}>分层</span>了
              </div>
              <div style={{marginTop: 14}}>
                还能一键抠<span style={{color: '#EA580C'}}>透明底</span>
              </div>
            </div>

            <div
              style={{
                marginTop: 28,
                fontSize: 33,
                fontWeight: 700,
                color: '#374151',
                lineHeight: 1.45,
              }}
            >
              谷歌刚发 Nano Banana 3 · 拆图层 · 矢量改字 · 8K 放大
            </div>
          </div>

          {/* Middle Visual Proof: Exploded 3-Layer Stack Card */}
          <div
            style={{
              background: '#FFFFFF',
              borderRadius: 26,
              padding: '22px 26px',
              border: '1.5px solid rgba(15, 23, 42, 0.08)',
              boxShadow: V3_COLORS.shadowMd,
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
          >
            {[
              {num: '03', name: '文字层', sub: '指定字体 · 金属弧面实时改字', color: '#7C3AED', soft: '#F3EEFF'},
              {num: '02', name: '物体层', sub: '单点换色号 · 拖动影随物动', color: '#EA580C', soft: '#FFF4EB'},
              {num: '01', name: '背景层', sub: '遮挡区域自动补齐 · 不重画其余画面', color: '#0071E3', soft: '#EBF4FF'},
            ].map((layer) => (
              <div
                key={layer.num}
                style={{
                  background: layer.soft,
                  border: `2px solid ${layer.color}`,
                  borderRadius: 18,
                  padding: '14px 20px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{display: 'flex', alignItems: 'center', gap: 16}}>
                  <span
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 12,
                      background: layer.color,
                      color: '#FFFFFF',
                      fontSize: 20,
                      fontWeight: 900,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {layer.num}
                  </span>
                  <span style={{fontSize: 26, fontWeight: 900, color: layer.color}}>{layer.name}</span>
                </div>
                <span style={{fontSize: 21, fontWeight: 700, color: '#374151'}}>{layer.sub}</span>
              </div>
            ))}
          </div>

          <div style={{fontSize: 20, fontWeight: 600, color: '#6B7280'}}>
            画面素材来自 Google 官方 4K 演示 · 支持 14 张参考图与 5 张批量修图
          </div>
        </div>

        {/* Right Column: Real 4K SODA Can + Transparent Stickers + BrandControl */}
        <div
          style={{
            flex: 0.95,
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            gap: 22,
          }}
        >
          {/* Top: Official 4K Soda Can + Brand Control */}
          <div style={{display: 'flex', gap: 20, flex: 1.15}}>
            <div
              style={{
                flex: 1.1,
                background: '#FFFFFF',
                borderRadius: 28,
                padding: 12,
                border: '1.5px solid rgba(15, 23, 42, 0.08)',
                boxShadow: V3_COLORS.shadowLg,
                display: 'flex',
              }}
            >
              <div style={{position: 'relative', flex: 1, borderRadius: 18, overflow: 'hidden'}}>
                {sodaCanStill ? (
                  <Img src={staticFile(sodaCanStill)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
                ) : null}
                <div
                  style={{
                    position: 'absolute',
                    left: 14,
                    bottom: 14,
                    background: 'rgba(255,255,255,0.95)',
                    borderRadius: 12,
                    padding: '6px 14px',
                    fontSize: 20,
                    fontWeight: 800,
                    color: '#141619',
                  }}
                >
                  弧面矢量实时改字
                </div>
              </div>
            </div>

            <div
              style={{
                flex: 0.9,
                background: '#FFFFFF',
                borderRadius: 28,
                padding: 12,
                border: '1.5px solid rgba(15, 23, 42, 0.08)',
                boxShadow: V3_COLORS.shadowLg,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <div style={{flex: 1, borderRadius: 16, overflow: 'hidden', background: '#F8F9FA'}}>
                {brandControlImg ? (
                  <Img
                    src={staticFile(brandControlImg)}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      objectPosition: '76% 48%',
                      transform: 'scale(1.38)',
                    }}
                  />
                ) : null}
              </div>
              <div style={{padding: '4px 8px', display: 'flex', alignItems: 'center', gap: 8}}>
                <div style={{width: 18, height: 18, borderRadius: 5, background: '#EC6831'}} />
                <span style={{fontSize: 19, fontWeight: 800, color: '#141619'}}>色号精准控制</span>
              </div>
            </div>
          </div>

          {/* Bottom: Real Transparent Stickers on Light Checkerboard */}
          <div
            style={{
              flex: 0.85,
              background: '#FFFFFF',
              borderRadius: 28,
              padding: 14,
              border: '1.5px solid rgba(15, 23, 42, 0.08)',
              boxShadow: V3_COLORS.shadowMd,
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div style={{position: 'relative', flex: 1, borderRadius: 16, overflow: 'hidden'}}>
              <AlphaCheckerBg />
              {transparentStickersImg ? (
                <Img
                  src={staticFile(transparentStickersImg)}
                  style={{position: 'relative', zIndex: 1, width: '100%', height: '100%', objectFit: 'contain', padding: 6}}
                />
              ) : null}
            </div>
            <div style={{marginTop: 8, padding: '0 8px', display: 'flex', justifyContent: 'space-between'}}>
              <span style={{fontSize: 20, fontWeight: 800, color: '#141619'}}>透明底 PNG 直出</span>
              <span style={{fontSize: 18, fontWeight: 700, color: '#0071E3'}}>背景 · 物体 · 文字独立分层</span>
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
