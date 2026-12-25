import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  Freeze,
  Img,
  OffthreadVideo,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {
  EditorialPaperBg,
  FONT_SANS,
  V3_COLORS,
  V3SubtitleCue,
  useSmoothFade,
  useSpringPop,
} from './AppleV3DeviceUI';

export interface NB3Media {
  precisionFashionVideo: string;
  precisionFashionFrames: number;
  fashionEndStill: string;
  brandControlImg: string;
  textRenderingImg: string;
  transparentStickersImg: string;
  stickersVideo: string;
  stickersFrames: number;
  svgWrappingVideo: string;
  svgWrappingFrames: number;
  sodaCanVideo: string;
  sodaCanFrames: number;
  sodaCanStill: string;
  svgShadowVideo: string;
  svgShadowFrames: number;
  svgReflectionVideo: string;
  svgReflectionFrames: number;
  visualQualityImg: string;
  consistencyImg: string;
  p5DeskVideo: string;
  p5DeskFrames: number;
}

export interface NB3Timing {
  p1: {
    tEditColor: number;
    tRedrawFail: number;
    tNb3Reveal: number;
    tOfficialDemo: number;
    tLockSummaryCut: number;
  };
  p2: {
    tSplit: number;
    tBgLayer: number;
    tObjLayer: number;
    tTextLayer: number;
    tRevealHole: number;
    tAutoFill: number;
    tSingleClick: number;
    tBrandCut: number;
    tHexColor: number;
    tFontChange: number;
    tOthersStill: number;
  };
  p3: {
    tAlphaTag: number;
    tStickersCut: number;
    tFlowSvgCut: number;
    tSvgBadge: number;
    tSodaCut: number;
    tCurveText: number;
    tBendEdit: number;
    tShadowCut: number;
    tShadowLabel: number;
    tReflectCut: number;
  };
  p4: {
    t1k2k: number;
    t8k: number;
    tConsistencyCut: number;
    t14Ref: number;
    tLockStyle: number;
    tBatchCut: number;
    tBatch5: number;
  };
  p5: {
    tGemini: number;
    tFlow: number;
    tAdobe: number;
    tFigma: number;
    tCaveatCut: number;
    tWebOnly: number;
    tProUltra: number;
    tApiPaid: number;
    tWatermark: number;
  };
}

export type NanoBanana3VideoProps = {
  platform: 'xiaohongshu' | 'x';
  fps: number;
  audioUrl: string;
  durations: {
    p1: number;
    p2: number;
    p3: number;
    p4: number;
    p5: number;
  };
  timing: NB3Timing;
  media: NB3Media;
  subtitles: {
    p1: V3SubtitleCue[];
    p2: V3SubtitleCue[];
    p3: V3SubtitleCue[];
    p4: V3SubtitleCue[];
    p5: V3SubtitleCue[];
  };
};

/* Strictly non-looping video player (plays once cleanly; never jumps back to frame 0) */
const NonLoopVideo: React.FC<{
  src: string;
  videoFrames: number;
  durationInFrames: number;
  startFromFrame?: number;
  objectFit?: 'cover' | 'contain';
  objectPosition?: string;
}> = ({
  src,
  videoFrames,
  durationInFrames,
  startFromFrame = 0,
  objectFit = 'cover',
  objectPosition = 'center center',
}) => {
  const frame = useCurrentFrame();
  const safeStart = Math.max(0, Math.min(startFromFrame, Math.max(0, videoFrames - 8)));
  const usableFrames = Math.max(1, videoFrames - safeStart);

  const clip = (
    <OffthreadVideo
      muted
      src={staticFile(src)}
      startFrom={safeStart}
      style={{
        width: '100%',
        height: '100%',
        objectFit,
        objectPosition,
      }}
    />
  );

  return (
    <AbsoluteFill style={{overflow: 'hidden', backgroundColor: '#F6F4EF'}}>
      {usableFrames > 0 && usableFrames < durationInFrames ? (
        <Freeze frame={Math.max(0, usableFrames - 2)} active={frame >= usableFrames - 1}>
          {clip}
        </Freeze>
      ) : (
        clip
      )}
    </AbsoluteFill>
  );
};

/* Subtle directional warm veil over live-action background (zero backdropFilter) */
const WarmSoftVeil: React.FC<{mode: 'top' | 'left'}> = ({mode}) => {
  const bg =
    mode === 'top'
      ? 'linear-gradient(180deg, rgba(248, 246, 241, 0.86) 0%, rgba(248, 246, 241, 0.56) 44%, rgba(248, 246, 241, 0.14) 68%, rgba(255,255,255,0) 84%)'
      : 'linear-gradient(90deg, rgba(248, 246, 241, 0.90) 0%, rgba(248, 246, 241, 0.70) 48%, rgba(248, 246, 241, 0.18) 70%, rgba(255,255,255,0) 86%)';
  return <AbsoluteFill style={{background: bg, pointerEvents: 'none'}} />;
};

/* Subtle official source caption tucked unobtrusively beneath/inside media card */
const SourceNote: React.FC<{text?: string; lightOnDark?: boolean}> = ({
  text = '来源：Google 官方演示',
  lightOnDark = false,
}) => (
  <div
    style={{
      fontSize: 18,
      fontWeight: 600,
      color: lightOnDark ? 'rgba(255, 255, 255, 0.78)' : '#6B7280',
      letterSpacing: '0.01em',
    }}
  >
    {text}
  </div>
);

/* Balanced Subtitle Pill — strictly inside Xiaohongshu Safe Zone (bottom: 438px, zero backdropFilter) */
const SubtitleBarNB3: React.FC<{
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
    if (!portrait || visualLen(text) <= 18.5) {
      return [text];
    }
    const commaIdx = text.indexOf('，');
    if (commaIdx > 0 && commaIdx < text.length - 1) {
      const l1 = text.slice(0, commaIdx + 1);
      const l2 = text.slice(commaIdx + 1);
      if (visualLen(l1) >= 4.5 && visualLen(l2) >= 4.5) {
        return [l1, l2];
      }
    }
    const preferredBreaks = [
      '不用再',
      '还能直接',
      '已经陆续',
      '目前只能',
      '还能一次',
      '还会自动',
      '都会带',
      '或者',
      '把一张图',
    ];
    for (const marker of preferredBreaks) {
      const idx = text.indexOf(marker);
      if (idx >= 4 && idx <= text.length - 4) {
        const l1 = text.slice(0, idx).trimEnd();
        const l2 = text.slice(idx).trimStart();
        if (visualLen(l1) <= 18.5 && visualLen(l2) <= 18.5) {
          return [l1, l2];
        }
      }
    }
    const mid = Math.floor(text.length / 2);
    return [text.slice(0, mid), text.slice(mid)];
  };

  const renderHighlighted = (chunk: string, hl?: string) => {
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

  const lines = splitPortraitLines(active.text);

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
          fontSize: portrait ? 37 : 34,
          fontWeight: 800,
          lineHeight: 1.32,
          letterSpacing: '-0.01em',
          color: V3_COLORS.ink,
          fontFamily: FONT_SANS,
        }}
      >
        {lines.map((ln, idx) => (
          <React.Fragment key={idx}>
            {idx > 0 ? <br /> : null}
            {renderHighlighted(ln, active.highlightWord?.trim())}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
};

/* Clean check / lock micro SVG icons */
const MicroIcon: React.FC<{kind: 'check' | 'lock' | 'spark' | 'cursor' | 'desktop' | 'star' | 'code' | 'shield'; color?: string; size?: number}> = ({
  kind,
  color = '#0071E3',
  size = 20,
}) => {
  const base = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: color,
    strokeWidth: 2.3,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  switch (kind) {
    case 'check':
      return (
        <svg {...base}>
          <path d="M5 12.5l4.2 4.2L19 7" />
        </svg>
      );
    case 'lock':
      return (
        <svg {...base}>
          <rect x="5" y="11" width="14" height="9" rx="2.5" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </svg>
      );
    case 'spark':
      return (
        <svg {...base}>
          <path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3z" fill={color} stroke="none" />
        </svg>
      );
    case 'cursor':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <path
            d="M5 3.5l14.5 7.5-6.2 1.8-2.8 6.2L5 3.5z"
            fill="#141619"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'desktop':
      return (
        <svg {...base}>
          <rect x="3" y="4.5" width="18" height="12" rx="2" />
          <path d="M8.5 20h7M12 16.5V20" />
        </svg>
      );
    case 'star':
      return (
        <svg {...base}>
          <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5z" />
        </svg>
      );
    case 'code':
      return (
        <svg {...base}>
          <path d="M8.5 8L4 12l4.5 4M15.5 8L20 12l-4.5 4M13.5 6.5l-3 11" />
        </svg>
      );
    case 'shield':
      return (
        <svg {...base}>
          <path d="M12 3.5l7 3v5.5c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6.5l7-3z" />
          <path d="M9 12.2l2 2 4-4.2" />
        </svg>
      );
  }
};

/* ============================================================================
   SCENE 01 — 开场痛点直切官方 4K 局部精准修图对比 + 6.35s 弹出 Nano Banana 3
   ============================================================================ */
const Scene01Hook: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: NB3Media;
  timing: NB3Timing['p1'];
  cues: V3SubtitleCue[];
}> = ({portrait, durationInFrames, media, timing, cues}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const lockCutFrame = Math.min(durationInFrames - 20, Math.round(timing.tLockSummaryCut * fps));
  const isSummaryPart = frame >= lockCutFrame;

  const editPop = useSpringPop(frame, fps, timing.tEditColor, 14);
  const failPop = useSpringPop(frame, fps, timing.tRedrawFail, 14);
  const nb3Pop = useSpringPop(frame, fps, timing.tNb3Reveal, 18);
  const lockPop = useSpringPop(frame, fps, timing.tLockSummaryCut + 0.2, 14);

  const painDim = interpolate(t, [timing.tNb3Reveal - 0.34, timing.tNb3Reveal - 0.04], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Portrait safe box: left=64, width=868, top>=185, bottom above subtitle(1920-438=1482)
  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS}}>
      <EditorialPaperBg />

      {portrait ? (
        <div
          style={{
            position: 'absolute',
            left: 64,
            width: 868,
            top: 210,
            bottom: 530,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 28,
          }}
        >
          {/* Top clean stage: switches smoothly from pain-point cue -> Nano Banana 3 minimal giant title */}
          <div style={{position: 'relative', minHeight: 196, display: 'flex', alignItems: 'center'}}>
            {/* Before 6.35s: subtle pain-point chips */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                gap: 14,
                opacity: painDim,
              }}
            >
              <div style={{fontSize: 54, fontWeight: 800, color: V3_COLORS.ink, letterSpacing: '-0.025em', lineHeight: 1.18}}>
                AI 改图最烦的事
              </div>
              <div style={{display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap'}}>
                <div
                  style={{
                    ...editPop,
                    background: '#FFFFFF',
                    border: '1.5px solid rgba(15, 23, 42, 0.08)',
                    boxShadow: V3_COLORS.shadowMd,
                    borderRadius: 16,
                    padding: '10px 20px',
                    fontSize: 24,
                    fontWeight: 700,
                    color: V3_COLORS.inkSoft,
                  }}
                >
                  只想改个字 / 换颜色
                </div>
                <div
                  style={{
                    ...failPop,
                    background: '#FEF2F2',
                    border: '1.5px solid rgba(220, 38, 38, 0.25)',
                    borderRadius: 16,
                    padding: '10px 20px',
                    fontSize: 24,
                    fontWeight: 800,
                    color: V3_COLORS.red,
                  }}
                >
                  一重画 · 人脸背景全变
                </div>
              </div>
            </div>

            {/* From 6.35s: Restraint Apple Keynote giant title "Nano Banana 3" */}
            <div
              style={{
                ...nb3Pop,
                width: '100%',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                gap: 12,
              }}
            >
              <div
                style={{
                  fontSize: 80,
                  fontWeight: 900,
                  color: V3_COLORS.ink,
                  letterSpacing: '-0.03em',
                  lineHeight: 1.05,
                }}
              >
                Nano Banana <span style={{color: V3_COLORS.blue}}>3</span>
              </div>
              <div style={{fontSize: 28, fontWeight: 600, color: V3_COLORS.inkSoft}}>
                谷歌最新图像模型 · 冲着局部精准改图而来
              </div>
            </div>
          </div>

          {/* Center hero showcase: 16:9 Google 4K fashion comparison cleanly framed */}
          <div
            style={{
              background: '#FFFFFF',
              borderRadius: 28,
              padding: 14,
              border: '1.5px solid rgba(15, 23, 42, 0.08)',
              boxShadow: V3_COLORS.shadowLg,
            }}
          >
            <div
              style={{
                position: 'relative',
                width: '100%',
                height: 472,
                borderRadius: 18,
                overflow: 'hidden',
                background: '#ECE9E2',
              }}
            >
              {!isSummaryPart ? (
                <Sequence from={0} durationInFrames={lockCutFrame}>
                  <NonLoopVideo
                    src={media.precisionFashionVideo}
                    videoFrames={media.precisionFashionFrames}
                    durationInFrames={lockCutFrame}
                    startFromFrame={0}
                    objectFit="cover"
                  />
                </Sequence>
              ) : (
                <Img
                  src={staticFile(media.fashionEndStill)}
                  style={{width: '100%', height: '100%', objectFit: 'cover'}}
                />
              )}

              {/* Subtle highlight ring on right half (NB3) when revealed */}
              {t >= timing.tNb3Reveal ? (
                <div
                  style={{
                    position: 'absolute',
                    top: 8,
                    right: 8,
                    bottom: 8,
                    width: '48.8%',
                    borderRadius: 14,
                    border: '3px solid #0071E3',
                    boxShadow: '0 0 0 2px rgba(255,255,255,0.65) inset',
                    pointerEvents: 'none',
                  }}
                />
              ) : null}
            </div>

            <div
              style={{
                marginTop: 12,
                padding: '0 8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <SourceNote />
              <div style={{fontSize: 19, fontWeight: 700, color: t >= timing.tNb3Reveal ? V3_COLORS.blue : V3_COLORS.muted}}>
                {t >= timing.tNb3Reveal ? '右侧：Nano Banana 3 局部精准锁定' : '左：旧版对比 · 右：Nano Banana 3'}
              </div>
            </div>
          </div>

          {/* Bottom confirmation pills on 8.59s summary */}
          <div style={{height: 64, display: 'flex', alignItems: 'center', gap: 14}}>
            {isSummaryPart ? (
              <div style={{...lockPop, display: 'flex', alignItems: 'center', gap: 14}}>
                {['人脸不动', '构图锁定', '只改指定区域'].map((label) => (
                  <div
                    key={label}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      background: V3_COLORS.greenSoft,
                      border: '1.5px solid rgba(22, 163, 74, 0.25)',
                      borderRadius: 999,
                      padding: '10px 20px',
                      fontSize: 23,
                      fontWeight: 700,
                      color: V3_COLORS.green,
                    }}
                  >
                    <MicroIcon kind="check" color={V3_COLORS.green} size={20} />
                    <span>{label}</span>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      ) : (
        /* 16:9 Landscape layout — Exact 16:9 Uncropped Video Showcase (Right) + Editorial Column (Left) */
        <div
          style={{
            position: 'absolute',
            left: 72,
            right: 72,
            top: 64,
            bottom: 132,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 44,
          }}
        >
          {/* Left Editorial Column */}
          <div
            style={{
              width: 492,
              height: 724,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              position: 'relative',
            }}
          >
            {/* Before 6.35s: Pain point cards */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                gap: 24,
                opacity: painDim,
              }}
            >
              <div style={{fontSize: 56, fontWeight: 900, color: V3_COLORS.ink, letterSpacing: '-0.025em', lineHeight: 1.16}}>
                AI 改图<br />最烦的事
              </div>
              <div
                style={{
                  ...editPop,
                  background: '#FFFFFF',
                  border: '1.5px solid rgba(15, 23, 42, 0.08)',
                  boxShadow: V3_COLORS.shadowMd,
                  borderRadius: 20,
                  padding: '18px 24px',
                  fontSize: 26,
                  fontWeight: 700,
                  color: V3_COLORS.inkSoft,
                }}
              >
                只想改个字 · 或换个颜色
              </div>
              <div
                style={{
                  ...failPop,
                  background: '#FEF2F2',
                  border: '2px solid rgba(220, 38, 38, 0.28)',
                  borderRadius: 20,
                  padding: '18px 24px',
                  fontSize: 26,
                  fontWeight: 800,
                  color: V3_COLORS.red,
                }}
              >
                一重画，人脸和背景全变了
              </div>
            </div>

            {/* From 6.35s: Restrained Apple Keynote giant title */}
            <div
              style={{
                ...nb3Pop,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                gap: 20,
              }}
            >
              <div style={{fontSize: 78, fontWeight: 900, color: V3_COLORS.ink, letterSpacing: '-0.03em', lineHeight: 1.05}}>
                Nano<br />Banana <span style={{color: V3_COLORS.blue}}>3</span>
              </div>
              <div style={{fontSize: 27, fontWeight: 600, color: V3_COLORS.inkSoft, lineHeight: 1.45}}>
                谷歌最新图像模型<br />冲着局部精准改图而来
              </div>
              {isSummaryPart ? (
                <div style={{...lockPop, display: 'flex', flexDirection: 'column', gap: 12, marginTop: 8}}>
                  {['人脸与神态锁定', '背景构图不动', '只改指定区域'].map((label) => (
                    <div
                      key={label}
                      style={{
                        display: 'inline-flex',
                        alignSelf: 'flex-start',
                        alignItems: 'center',
                        gap: 10,
                        background: V3_COLORS.greenSoft,
                        border: '1.5px solid rgba(22, 163, 74, 0.25)',
                        borderRadius: 999,
                        padding: '10px 22px',
                        fontSize: 22,
                        fontWeight: 800,
                        color: V3_COLORS.green,
                      }}
                    >
                      <MicroIcon kind="check" color={V3_COLORS.green} size={19} />
                      <span>{label}</span>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          {/* Right Exact 16:9 Official 4K Video Showcase (1216 x 684 = exact 16:9, ZERO cropping!) */}
          <div
            style={{
              width: 1240,
              background: '#FFFFFF',
              borderRadius: 28,
              padding: 12,
              border: '1.5px solid rgba(15, 23, 42, 0.08)',
              boxShadow: V3_COLORS.shadowLg,
            }}
          >
            <div style={{position: 'relative', width: 1216, height: 684, borderRadius: 18, overflow: 'hidden', background: '#FFFFFF'}}>
              {!isSummaryPart ? (
                <Sequence from={0} durationInFrames={lockCutFrame}>
                  <NonLoopVideo
                    src={media.precisionFashionVideo}
                    videoFrames={media.precisionFashionFrames}
                    durationInFrames={lockCutFrame}
                    startFromFrame={0}
                    objectFit="contain"
                  />
                </Sequence>
              ) : (
                <Img
                  src={staticFile(media.fashionEndStill)}
                  style={{width: '100%', height: '100%', objectFit: 'contain'}}
                />
              )}
              {t >= timing.tNb3Reveal ? (
                <div
                  style={{
                    position: 'absolute',
                    top: 6,
                    right: 6,
                    bottom: 6,
                    width: '49.2%',
                    borderRadius: 14,
                    border: '3.5px solid #0071E3',
                    pointerEvents: 'none',
                  }}
                />
              ) : null}
            </div>
            <div style={{marginTop: 10, padding: '0 8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
              <SourceNote />
              <div style={{fontSize: 19, fontWeight: 700, color: t >= timing.tNb3Reveal ? V3_COLORS.blue : V3_COLORS.muted}}>
                {t >= timing.tNb3Reveal ? '右侧 Nano Banana 3：换背景与道具，人物保持稳定' : '左：旧版对比 · 右：Nano Banana 3'}
              </div>
            </div>
          </div>
        </div>
      )}

      <SubtitleBarNB3 cues={cues} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   SCENE 02 — 同对象原地连续变形（拆图层 → 遮挡自动补齐 → 单点）+ 官方色号/字体实图
   ============================================================================ */
const Scene02Layers: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: NB3Media;
  timing: NB3Timing['p2'];
  cues: V3SubtitleCue[];
}> = ({portrait, media, timing, cues}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const isRealProofPhase = t >= timing.tBrandCut;

  // Phase 1: Same-object in-place morphing (0.00s -> 9.45s)
  const splitP = spring({
    frame: Math.max(0, frame - Math.round(timing.tSplit * fps)),
    fps,
    config: {damping: 20, stiffness: 120, mass: 0.9},
  });
  const splitAmt = t >= timing.tSplit ? splitP : 0;

  // Object slide-out to expose hidden background behind it
  const slideOutP = interpolate(t, [timing.tRevealHole, timing.tRevealHole + 0.85], [0, 1], {
    easing: Easing.inOut(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  // Auto inpaint sweep across the exposed hole
  const inpaintP = interpolate(t, [timing.tAutoFill, timing.tAutoFill + 0.72], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  // Single-click selection phase
  const clickP = spring({
    frame: Math.max(0, frame - Math.round(timing.tSingleClick * fps)),
    fps,
    config: {damping: 18, stiffness: 180, mass: 0.8},
  });
  const isSingleClick = t >= timing.tSingleClick;

  // Focus dimming across the 3 layers following exact spoken nouns!
  const focusBg = t >= timing.tBgLayer && t < timing.tObjLayer;
  const focusObj = (t >= timing.tObjLayer && t < timing.tTextLayer) || isSingleClick;
  const focusTxt = t >= timing.tTextLayer && t < timing.tTextLayer + 0.58;
  const focusHole = t >= timing.tRevealHole && t < timing.tSingleClick;

  const bgOpacity = focusObj || focusTxt ? 0.42 : 1;
  const objOpacity = focusBg || focusTxt ? 0.42 : 1;
  const txtOpacity = focusBg || focusObj || focusHole ? 0.38 : 1;

  // Phase 2: BrandControl (#EC6831) + TextRendering (改字体)
  const hexPop = useSpringPop(frame, fps, timing.tHexColor, 14);
  const fontPop = useSpringPop(frame, fps, timing.tFontChange, 14);
  const stillPop = useSpringPop(frame, fps, timing.tOthersStill, 14);
  const showFontCard = t >= timing.tFontChange;

  const cardW = portrait ? 540 : 540;
  const cardH = portrait ? 228 : 216;
  const layerGap = portrait ? 256 : 242;

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS}}>
      <EditorialPaperBg />

      {!isRealProofPhase ? (
        /* PHASE 1: PERSISTENT 3-LAYER IN-PLACE MORPH */
        <div
          style={
            portrait
              ? {
                  position: 'absolute',
                  left: 64,
                  width: 868,
                  top: 206,
                  bottom: 530,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }
              : {
                  position: 'absolute',
                  left: 110,
                  right: 110,
                  top: 66,
                  bottom: 132,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 64,
                }
          }
        >
          {/* Left / Top clean explanatory heading & semantic legend */}
          <div
            style={{
              width: portrait ? '100%' : 560,
              display: 'flex',
              flexDirection: 'column',
              gap: portrait ? 18 : 26,
            }}
          >
            <div style={{fontSize: portrait ? 54 : 58, fontWeight: 900, color: V3_COLORS.ink, letterSpacing: '-0.025em', lineHeight: 1.15}}>
              {t < timing.tSplit
                ? '原本是一整张平面图'
                : t < timing.tRevealHole
                ? '一键拆成独立图层'
                : t < timing.tSingleClick
                ? '遮挡背景自动补齐'
                : '想动哪层，单点哪层'}
            </div>

            <div style={{display: 'flex', flexDirection: portrait ? 'row' : 'column', gap: 12, flexWrap: 'wrap'}}>
              {[
                {id: 'bg', label: '背景层', color: '#0071E3', soft: '#EBF4FF', active: focusBg || focusHole, locked: isSingleClick},
                {id: 'obj', label: '物体层', color: '#EA580C', soft: '#FFF4EB', active: focusObj, locked: false},
                {id: 'txt', label: '文字层', color: '#7C3AED', soft: '#F3EEFF', active: focusTxt, locked: isSingleClick},
              ].map((row) => (
                <div
                  key={row.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: portrait ? '11px 20px' : '15px 24px',
                    borderRadius: 18,
                    background: row.active ? row.soft : '#FFFFFF',
                    border: `2px solid ${row.active ? row.color : 'rgba(15, 23, 42, 0.08)'}`,
                    boxShadow: row.active ? V3_COLORS.shadowMd : '0 4px 12px rgba(15, 23, 42, 0.04)',
                    opacity: splitAmt > 0.05 ? 1 : 0.4,
                    flex: portrait ? 1 : undefined,
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
                    <div style={{width: 14, height: 14, borderRadius: 999, background: row.color}} />
                    <span style={{fontSize: portrait ? 24 : 26, fontWeight: 800, color: row.active ? row.color : V3_COLORS.ink}}>
                      {row.label}
                    </span>
                  </div>
                  {row.locked ? (
                    <div style={{display: 'flex', alignItems: 'center', gap: 4, fontSize: 18, fontWeight: 700, color: V3_COLORS.muted}}>
                      <MicroIcon kind="lock" color={V3_COLORS.muted} size={16} />
                      {!portrait ? <span>已锁定</span> : null}
                    </div>
                  ) : row.active && isSingleClick ? (
                    <span style={{fontSize: 18, fontWeight: 800, color: row.color}}>单独选中</span>
                  ) : null}
                </div>
              ))}
            </div>

            {t >= timing.tAutoFill && !isSingleClick ? (
              <div
                style={{
                  display: 'inline-flex',
                  alignSelf: 'flex-start',
                  alignItems: 'center',
                  gap: 10,
                  padding: '11px 22px',
                  borderRadius: 999,
                  background: V3_COLORS.greenSoft,
                  border: '1.5px solid rgba(22, 163, 74, 0.28)',
                  fontSize: 23,
                  fontWeight: 800,
                  color: V3_COLORS.green,
                }}
              >
                <MicroIcon kind="check" color={V3_COLORS.green} size={20} />
                <span>物体后面原本挡住的背景已自动补齐</span>
              </div>
            ) : null}
          </div>

          {/* Right / Center Interactive 3-Layer Stack Canvas */}
          <div
            style={{
              position: 'relative',
              width: portrait ? 820 : 920,
              height: portrait ? 820 : 760,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {/* LAYER 1: BACKGROUND LAYER (Bottom) */}
            <div
              style={{
                position: 'absolute',
                width: cardW,
                height: cardH,
                borderRadius: 24,
                background: 'linear-gradient(135deg, #DCEEFF 0%, #F4EFE6 55%, #E7DDD0 100%)',
                border: focusBg || focusHole ? '3.5px solid #0071E3' : '2px solid rgba(15, 23, 42, 0.14)',
                boxShadow: '0 22px 46px rgba(15, 23, 42, 0.14)',
                opacity: bgOpacity,
                transform: `translateY(${(splitAmt * layerGap).toFixed(1)}px) scale(${(1 - splitAmt * 0.02).toFixed(3)})`,
                overflow: 'hidden',
              }}
            >
              {/* Clean sunlit geometric studio horizon + soft arch */}
              <svg width="100%" height="100%" viewBox="0 0 540 280" style={{position: 'absolute', inset: 0}}>
                <rect width="540" height="175" fill="#DCEEFF" />
                <circle cx="430" cy="68" r="44" fill="#FFF7DF" />
                <path d="M0 175 L540 175 L540 280 L0 280 Z" fill="#E8DCCB" />
                <path d="M40 175 Q170 112 310 175" fill="#C4DCF5" opacity="0.7" />
                <path d="M230 175 Q375 118 510 175" fill="#B5D1F0" opacity="0.6" />
              </svg>

              {/* Dashed hidden-behind cutout that fills seamlessly when tAutoFill triggers! */}
              {slideOutP > 0.05 ? (
                <div
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: '52%',
                    width: 112,
                    height: 158,
                    marginLeft: -56,
                    marginTop: -79,
                    borderRadius: 26,
                    border: inpaintP > 0.92 ? '2.5px solid #16A34A' : '2.5px dashed #0071E3',
                    background: `rgba(255, 255, 255, ${(0.88 * (1 - inpaintP)).toFixed(3)})`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                  }}
                >
                  {/* Sweeping scan line during auto-fill */}
                  {inpaintP > 0.01 && inpaintP < 0.96 ? (
                    <div
                      style={{
                        position: 'absolute',
                        left: 0,
                        right: 0,
                        top: `${(inpaintP * 100).toFixed(1)}%`,
                        height: 6,
                        background: '#0071E3',
                        boxShadow: '0 0 16px rgba(0, 113, 227, 0.8)',
                      }}
                    />
                  ) : null}
                  {inpaintP < 0.45 ? (
                    <span style={{fontSize: 18, fontWeight: 800, color: '#0071E3'}}>原遮挡区</span>
                  ) : null}
                  {inpaintP >= 0.85 ? (
                    <div
                      style={{
                        background: '#16A34A',
                        color: '#FFFFFF',
                        borderRadius: 999,
                        padding: '4px 12px',
                        fontSize: 16,
                        fontWeight: 800,
                      }}
                    >
                      已补齐
                    </div>
                  ) : null}
                </div>
              ) : null}

              {splitAmt > 0.25 ? (
                <div
                  style={{
                    position: 'absolute',
                    left: 16,
                    top: 14,
                    background: 'rgba(255,255,255,0.92)',
                    color: '#0071E3',
                    borderRadius: 999,
                    padding: '5px 14px',
                    fontSize: 18,
                    fontWeight: 800,
                  }}
                >
                  01 背景层
                </div>
              ) : null}
            </div>

            {/* LAYER 2: OBJECT LAYER (Middle — slides right when revealing hole, selected on single-click!) */}
            <div
              style={{
                position: 'absolute',
                width: cardW,
                height: cardH,
                borderRadius: 24,
                background: splitAmt > 0.05 ? 'rgba(255, 255, 255, 0.72)' : 'transparent',
                border:
                  focusObj
                    ? '3.5px solid #EA580C'
                    : splitAmt > 0.05
                    ? '2px dashed rgba(234, 88, 12, 0.45)'
                    : 'none',
                boxShadow: splitAmt > 0.05 ? '0 18px 40px rgba(15, 23, 42, 0.12)' : 'none',
                opacity: objOpacity,
                transform: `translateX(${(slideOutP * (portrait ? 118 : 165)).toFixed(1)}px) scale(${(1 + (isSingleClick ? clickP * 0.05 : 0)).toFixed(3)})`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {/* Crisp orange ceramic vessel / object illustration */}
              <div style={{position: 'relative', width: 112, height: 158}}>
                <svg width="112" height="158" viewBox="0 0 112 158">
                  <defs>
                    <linearGradient id="nb3-can" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor={isSingleClick ? '#0071E3' : '#EA580C'} />
                      <stop offset="55%" stopColor={isSingleClick ? '#38BDF8' : '#FB923C'} />
                      <stop offset="100%" stopColor={isSingleClick ? '#0369A1' : '#C2410C'} />
                    </linearGradient>
                  </defs>
                  <rect x="14" y="16" width="84" height="132" rx="22" fill="url(#nb3-can)" />
                  <ellipse cx="56" cy="18" rx="34" ry="8" fill="#F8FAFC" opacity="0.9" />
                  <rect x="28" y="42" width="10" height="82" rx="5" fill="#FFFFFF" opacity="0.28" />
                </svg>

                {/* Single-click bounding handles */}
                {isSingleClick ? (
                  <div
                    style={{
                      position: 'absolute',
                      inset: -8,
                      border: '2.5px solid #0071E3',
                      borderRadius: 16,
                    }}
                  >
                    {[
                      {left: -6, top: -6},
                      {right: -6, top: -6},
                      {left: -6, bottom: -6},
                      {right: -6, bottom: -6},
                    ].map((pos, i) => (
                      <div
                        key={i}
                        style={{
                          position: 'absolute',
                          ...pos,
                          width: 12,
                          height: 12,
                          borderRadius: 3,
                          background: '#FFFFFF',
                          border: '2.5px solid #0071E3',
                        }}
                      />
                    ))}
                    <div style={{position: 'absolute', right: -16, bottom: -18}}>
                      <MicroIcon kind="cursor" size={32} />
                    </div>
                  </div>
                ) : null}
              </div>

              {splitAmt > 0.25 ? (
                <div
                  style={{
                    position: 'absolute',
                    left: 16,
                    top: 14,
                    background: 'rgba(255,255,255,0.94)',
                    color: '#EA580C',
                    borderRadius: 999,
                    padding: '5px 14px',
                    fontSize: 18,
                    fontWeight: 800,
                  }}
                >
                  02 物体层
                </div>
              ) : null}
            </div>

            {/* LAYER 3: TEXT LAYER (Top) */}
            <div
              style={{
                position: 'absolute',
                width: cardW,
                height: cardH,
                borderRadius: 24,
                background: splitAmt > 0.05 ? 'rgba(255, 255, 255, 0.78)' : 'transparent',
                border:
                  focusTxt
                    ? '3.5px solid #7C3AED'
                    : splitAmt > 0.05
                    ? '2px dashed rgba(124, 58, 237, 0.45)'
                    : 'none',
                boxShadow: splitAmt > 0.05 ? '0 16px 36px rgba(15, 23, 42, 0.11)' : 'none',
                opacity: txtOpacity,
                transform: `translateY(${(-splitAmt * layerGap).toFixed(1)}px)`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <div
                style={{
                  fontSize: 54,
                  fontWeight: 900,
                  letterSpacing: '0.06em',
                  color: '#141619',
                  padding: '8px 24px',
                  borderRadius: 14,
                  background: splitAmt > 0.05 ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.78)',
                }}
              >
                SUMMER
              </div>
              {splitAmt > 0.25 ? (
                <div
                  style={{
                    position: 'absolute',
                    left: 16,
                    top: 14,
                    background: 'rgba(255,255,255,0.94)',
                    color: '#7C3AED',
                    borderRadius: 999,
                    padding: '5px 14px',
                    fontSize: 18,
                    fontWeight: 800,
                  }}
                >
                  03 文字层
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : (
        /* PHASE 2: REAL OFFICIAL HEX COLOR CONTROL + TYPOGRAPHY FONT RE-STYLING */
        <div
          style={
            portrait
              ? {
                  position: 'absolute',
                  left: 64,
                  width: 868,
                  top: 205,
                  bottom: 530,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  gap: 24,
                }
              : {
                  position: 'absolute',
                  left: 88,
                  right: 88,
                  top: 58,
                  bottom: 126,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }
          }
        >
          {/* Header chips synced to Hex Color + Font Change + Others Untouched */}
          <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14}}>
            <div style={{display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap'}}>
              <div
                style={{
                  ...hexPop,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  background: '#FFFFFF',
                  border: `2px solid ${!showFontCard ? '#EC6831' : 'rgba(15,23,42,0.08)'}`,
                  boxShadow: V3_COLORS.shadowMd,
                  borderRadius: 18,
                  padding: '12px 22px',
                }}
              >
                <div style={{width: 24, height: 24, borderRadius: 7, background: '#EC6831'}} />
                <span style={{fontSize: 25, fontWeight: 800, color: V3_COLORS.ink}}>指定色号 #EC6831</span>
              </div>

              <div
                style={{
                  ...fontPop,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  background: '#FFFFFF',
                  border: `2px solid ${showFontCard ? V3_COLORS.blue : 'rgba(15,23,42,0.08)'}`,
                  boxShadow: V3_COLORS.shadowMd,
                  borderRadius: 18,
                  padding: '12px 22px',
                }}
              >
                <span style={{fontSize: 25, fontWeight: 900, color: V3_COLORS.blue}}>Aa</span>
                <span style={{fontSize: 25, fontWeight: 800, color: V3_COLORS.ink}}>指定字体改字</span>
              </div>
            </div>

            <div
              style={{
                ...stillPop,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                background: V3_COLORS.greenSoft,
                border: '1.5px solid rgba(22, 163, 74, 0.28)',
                borderRadius: 999,
                padding: '10px 22px',
                fontSize: 23,
                fontWeight: 800,
                color: V3_COLORS.green,
              }}
            >
              <MicroIcon kind="lock" color={V3_COLORS.green} size={18} />
              <span>旁边画面不跟着重画</span>
            </div>
          </div>

          {/* Official Google BrandControl / TextRendering Dual Showcase */}
          {portrait ? (
            <div style={{display: 'flex', flexDirection: 'column', gap: 20}}>
              <div
                style={{
                  background: '#FFFFFF',
                  borderRadius: 24,
                  padding: 12,
                  border: `2px solid ${!showFontCard ? '#EC6831' : 'rgba(15,23,42,0.08)'}`,
                  boxShadow: V3_COLORS.shadowMd,
                  opacity: showFontCard ? 0.55 : 1,
                }}
              >
                <div style={{height: 350, borderRadius: 16, overflow: 'hidden', background: '#FFFFFF'}}>
                  <Img src={staticFile(media.brandControlImg)} style={{width: '100%', height: '100%', objectFit: 'contain'}} />
                </div>
                <div style={{marginTop: 8, padding: '0 6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                  <SourceNote />
                  <span style={{fontSize: 18, fontWeight: 700, color: '#EC6831'}}>精确十六进制品牌色控制</span>
                </div>
              </div>

              {showFontCard ? (
                <div
                  style={{
                    ...fontPop,
                    background: '#FFFFFF',
                    borderRadius: 24,
                    padding: 12,
                    border: '2px solid #0071E3',
                    boxShadow: V3_COLORS.shadowLg,
                  }}
                >
                  <div style={{height: 325, borderRadius: 16, overflow: 'hidden', background: '#F8F9FA'}}>
                    <Img src={staticFile(media.textRenderingImg)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
                  </div>
                  <div style={{marginTop: 8, padding: '0 6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                    <SourceNote />
                    <span style={{fontSize: 18, fontWeight: 700, color: V3_COLORS.blue}}>字体风格与排版锐利渲染</span>
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            <div style={{display: 'flex', gap: 28, height: 730}}>
              <div
                style={{
                  flex: 1,
                  background: '#FFFFFF',
                  borderRadius: 26,
                  padding: 14,
                  border: `2.5px solid ${!showFontCard ? '#EC6831' : 'rgba(15,23,42,0.08)'}`,
                  boxShadow: V3_COLORS.shadowLg,
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <div style={{flex: 1, borderRadius: 16, overflow: 'hidden', background: '#FFFFFF'}}>
                  <Img src={staticFile(media.brandControlImg)} style={{width: '100%', height: '100%', objectFit: 'contain'}} />
                </div>
                <div style={{marginTop: 10, padding: '0 8px', display: 'flex', justifyContent: 'space-between'}}>
                  <SourceNote />
                  <span style={{fontSize: 19, fontWeight: 700, color: '#EC6831'}}>精确色号 #EC6831 跨材质复现</span>
                </div>
              </div>

              <div
                style={{
                  ...fontPop,
                  flex: 1,
                  background: '#FFFFFF',
                  borderRadius: 26,
                  padding: 14,
                  border: '2.5px solid #0071E3',
                  boxShadow: V3_COLORS.shadowLg,
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <div style={{flex: 1, borderRadius: 16, overflow: 'hidden', background: '#F8F9FA'}}>
                  <Img src={staticFile(media.textRenderingImg)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
                </div>
                <div style={{marginTop: 10, padding: '0 8px', display: 'flex', justifyContent: 'space-between'}}>
                  <SourceNote />
                  <span style={{fontSize: 19, fontWeight: 700, color: V3_COLORS.blue}}>指定字体排版与海报文字渲染</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <SubtitleBarNB3 cues={cues} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   SCENE 03 — 透明底贴纸 → Flow 矢量图 → 4K 汽水罐曲面改字 → 影子/反光自适应
   ============================================================================ */
const Scene03VectorAndLight: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: NB3Media;
  timing: NB3Timing['p3'];
  cues: V3SubtitleCue[];
}> = ({portrait, durationInFrames, media, timing, cues}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const fStickers = Math.round(timing.tStickersCut * fps);
  const fFlowSvg = Math.round(timing.tFlowSvgCut * fps);
  const fSoda = Math.round(timing.tSodaCut * fps);
  const fShadow = Math.round(timing.tShadowCut * fps);
  const fReflect = Math.round(timing.tReflectCut * fps);

  const stageTitle =
    frame < fFlowSvg
      ? '透明底 PNG 直接出'
      : frame < fSoda
      ? portrait
        ? 'Google Flow 导出可编辑矢量图'
        : 'Google Flow\n导出可编辑矢量图'
      : frame < fShadow
      ? portrait
        ? '金属汽水罐 · 曲面文字实时改'
        : '金属汽水罐\n曲面文字实时改'
      : frame < fReflect
      ? portrait
        ? '拖动物体 · 影子实时跟着变'
        : '拖动物体\n影子实时跟着变'
      : portrait
      ? '穿透玻璃 · 反光折射同步变'
      : '穿透玻璃\n反光折射同步变';

  const stageSub =
    frame < fStickers
      ? '自带透明通道，免去第三方抠图'
      : frame < fFlowSvg
      ? '生成贴纸与图标直接拖用'
      : frame < fSoda
      ? 'SVG 图层文字可直接拖动排版'
      : frame < fShadow
      ? '文字贴合弧面弯曲，改字不重画金属质感'
      : frame < fReflect
      ? '场景光照感知，阴影角度自动重算'
      : '文字与光影实时互动，无须手动修图';

  const pillColor =
    frame < fFlowSvg
      ? '#16A34A'
      : frame < fSoda
      ? '#7C3AED'
      : frame < fShadow
      ? '#0071E3'
      : '#EA580C';

  const zoomStickers = interpolate(t, [0, timing.tStickersCut], [1.0, 1.05], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const renderMediaViewport = () => (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: portrait ? 472 : 684,
        borderRadius: 18,
        overflow: 'hidden',
        background: frame >= fReflect ? '#000000' : '#FFFFFF',
      }}
    >
      {/* 1. Transparent stickers PNG (0.00 -> 1.75s) */}
      <Sequence from={0} durationInFrames={fStickers}>
        <AbsoluteFill style={{backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', padding: 20}}>
          <Img
            src={staticFile(media.transparentStickersImg)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              transform: `scale(${zoomStickers.toFixed(3)})`,
            }}
          />
        </AbsoluteFill>
      </Sequence>

      {/* 2. Official stickers video (1.75 -> 4.50s, starts at 18.5s bright studio canvas!) */}
      <Sequence from={fStickers} durationInFrames={fFlowSvg - fStickers}>
        <NonLoopVideo
          src={media.stickersVideo}
          videoFrames={media.stickersFrames}
          durationInFrames={fFlowSvg - fStickers}
          startFromFrame={555}
          objectFit="contain"
        />
      </Sequence>

      {/* 3. Official SVG wrapping video (4.50 -> 7.45s, starts at 0.4s) */}
      <Sequence from={fFlowSvg} durationInFrames={fSoda - fFlowSvg}>
        <NonLoopVideo
          src={media.svgWrappingVideo}
          videoFrames={media.svgWrappingFrames}
          durationInFrames={fSoda - fFlowSvg}
          startFromFrame={12}
          objectFit="contain"
        />
      </Sequence>

      {/* 4. Official 4K Silver Soda Can live curved text editing (7.45 -> 12.60s, starts at 1.15s: SOAP -> SODA!) */}
      <Sequence from={fSoda} durationInFrames={fShadow - fSoda}>
        <NonLoopVideo
          src={media.sodaCanVideo}
          videoFrames={media.sodaCanFrames}
          durationInFrames={fShadow - fSoda}
          startFromFrame={35}
          objectFit="contain"
        />
      </Sequence>

      {/* 5. Official SVG Shadow follow demo (12.60 -> 14.55s, starts at 2.0s) */}
      <Sequence from={fShadow} durationInFrames={fReflect - fShadow}>
        <NonLoopVideo
          src={media.svgShadowVideo}
          videoFrames={media.svgShadowFrames}
          durationInFrames={fReflect - fShadow}
          startFromFrame={60}
          objectFit="contain"
        />
      </Sequence>

      {/* 6. Official SVG Glass Reflection demo (14.55 -> end, starts at 8.0s: full KNIGHT glass refraction) */}
      <Sequence from={fReflect} durationInFrames={Math.max(1, durationInFrames - fReflect)}>
        <NonLoopVideo
          src={media.svgReflectionVideo}
          videoFrames={media.svgReflectionFrames}
          durationInFrames={Math.max(1, durationInFrames - fReflect)}
          startFromFrame={240}
          objectFit="contain"
        />
      </Sequence>
    </div>
  );

  // Subtle step progress indicator bar (4 clean capability dots, NOT an AI report label!)
  const activeStep = frame < fFlowSvg ? 0 : frame < fSoda ? 1 : frame < fShadow ? 2 : 3;
  const stepNames = ['透明底直出', '可改字矢量图', '曲面实时编辑', '影子与反光跟随'];

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS}}>
      <EditorialPaperBg />

      {portrait ? (
        <div
          style={{
            position: 'absolute',
            left: 64,
            width: 868,
            top: 210,
            bottom: 530,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 24,
          }}
        >
          <div style={{display: 'flex', flexDirection: 'column', gap: 10}}>
            <div style={{fontSize: 52, fontWeight: 900, color: V3_COLORS.ink, letterSpacing: '-0.025em', lineHeight: 1.15}}>
              {stageTitle}
            </div>
            <div style={{fontSize: 25, fontWeight: 600, color: pillColor}}>{stageSub}</div>
          </div>

          <div
            style={{
              background: '#FFFFFF',
              borderRadius: 28,
              padding: 14,
              border: '1.5px solid rgba(15, 23, 42, 0.08)',
              boxShadow: V3_COLORS.shadowLg,
            }}
          >
            {renderMediaViewport()}
            <div style={{marginTop: 12, padding: '0 8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
              <SourceNote />
              <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
                {stepNames.map((name, idx) => (
                  <div
                    key={name}
                    style={{
                      padding: '5px 11px',
                      borderRadius: 999,
                      background: idx === activeStep ? V3_COLORS.blueSoft : '#F3F4F6',
                      color: idx === activeStep ? V3_COLORS.blue : '#9CA3AF',
                      fontSize: 16,
                      fontWeight: idx === activeStep ? 800 : 600,
                    }}
                  >
                    {name}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* 16:9 Landscape — Left Editorial Step Rail + Right Exact 1216x684 (16:9) Uncropped Google Demo */
        <div
          style={{
            position: 'absolute',
            left: 72,
            right: 72,
            top: 64,
            bottom: 132,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 44,
          }}
        >
          <div style={{width: 492, display: 'flex', flexDirection: 'column', gap: 24}}>
            <div style={{fontSize: 52, fontWeight: 900, color: V3_COLORS.ink, letterSpacing: '-0.025em', lineHeight: 1.2, whiteSpace: 'pre-line'}}>
              {stageTitle}
            </div>
            <div style={{fontSize: 25, fontWeight: 700, color: pillColor, lineHeight: 1.4}}>{stageSub}</div>

            <div style={{display: 'flex', flexDirection: 'column', gap: 12, marginTop: 12}}>
              {stepNames.map((name, idx) => (
                <div
                  key={name}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 14,
                    padding: '14px 20px',
                    borderRadius: 18,
                    background: idx === activeStep ? '#FFFFFF' : 'rgba(255,255,255,0.55)',
                    border: `2px solid ${idx === activeStep ? pillColor : 'rgba(15,23,42,0.06)'}`,
                    boxShadow: idx === activeStep ? V3_COLORS.shadowMd : 'none',
                    opacity: idx === activeStep ? 1 : 0.55,
                  }}
                >
                  <div
                    style={{
                      width: 12,
                      height: 12,
                      borderRadius: 999,
                      background: idx === activeStep ? pillColor : '#CBD5E1',
                    }}
                  />
                  <span style={{fontSize: 23, fontWeight: idx === activeStep ? 800 : 600, color: idx === activeStep ? V3_COLORS.ink : V3_COLORS.muted}}>
                    {name}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div
            style={{
              width: 1240,
              background: '#FFFFFF',
              borderRadius: 28,
              padding: 12,
              border: '1.5px solid rgba(15, 23, 42, 0.08)',
              boxShadow: V3_COLORS.shadowLg,
            }}
          >
            {renderMediaViewport()}
            <div style={{marginTop: 10, padding: '0 8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
              <SourceNote />
              <span style={{fontSize: 19, fontWeight: 700, color: pillColor}}>{stepNames[activeStep]}</span>
            </div>
          </div>
        </div>
      )}

      <SubtitleBarNB3 cues={cues} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   SCENE 04 — 1K/2K→8K 高清放大 · 14 张参考图定画风 · 网页修图器批量改 5 张
   ============================================================================ */
const Scene04Specs: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: NB3Media;
  timing: NB3Timing['p4'];
  cues: V3SubtitleCue[];
}> = ({portrait, media, timing, cues}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const isPhase1 = t < timing.tConsistencyCut;
  const isPhase2 = t >= timing.tConsistencyCut && t < timing.tBatchCut;
  const isPhase3 = t >= timing.tBatchCut;

  const pop1k = useSpringPop(frame, fps, timing.t1k2k, 14);
  const pop8k = useSpringPop(frame, fps, timing.t8k, 16);
  const pop14 = useSpringPop(frame, fps, timing.t14Ref, 16);
  const popBatch = useSpringPop(frame, fps, timing.tBatch5, 16);

  const loupeScale = spring({
    frame: Math.max(0, frame - Math.round(timing.t8k * fps)),
    fps,
    config: {damping: 18, stiffness: 150, mass: 0.85},
  });

  const batchProgress = interpolate(t, [timing.tBatch5, timing.tBatch5 + 1.15], [0, 5], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const batchThumbs = [
    {src: media.brandControlImg, tag: '图 1 · 品牌色'},
    {src: media.sodaCanStill, tag: '图 2 · 曲面字'},
    {src: media.visualQualityImg, tag: '图 3 · 8K 画质'},
    {src: media.textRenderingImg, tag: '图 4 · 排版字体'},
    {src: media.consistencyImg, tag: '图 5 · 角色一致'},
  ];

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS}}>
      <EditorialPaperBg />

      <div
        style={
          portrait
            ? {
                position: 'absolute',
                left: 64,
                width: 868,
                top: 210,
                bottom: 530,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                gap: 24,
              }
            : {
                position: 'absolute',
                left: 88,
                right: 88,
                top: 56,
                bottom: 128,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }
        }
      >
        {/* PHASE 1: 1K / 2K -> 8K */}
        {isPhase1 ? (
          <>
            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16}}>
              <div style={{display: 'flex', alignItems: 'baseline', gap: 18}}>
                <div
                  style={{
                    ...pop1k,
                    background: '#FFFFFF',
                    border: '1.5px solid rgba(15,23,42,0.08)',
                    boxShadow: V3_COLORS.shadowMd,
                    borderRadius: 20,
                    padding: '12px 24px',
                    fontSize: portrait ? 32 : 34,
                    fontWeight: 800,
                    color: V3_COLORS.inkSoft,
                  }}
                >
                  原生 1K / 2K
                </div>
                <div
                  style={{
                    ...pop8k,
                    background: V3_COLORS.blueSoft,
                    border: '2px solid #0071E3',
                    boxShadow: V3_COLORS.shadowMd,
                    borderRadius: 20,
                    padding: '12px 28px',
                    fontSize: portrait ? 44 : 48,
                    fontWeight: 900,
                    color: V3_COLORS.blue,
                  }}
                >
                  最高 8K 放大
                </div>
              </div>
              {!portrait ? <div style={{fontSize: 24, fontWeight: 600, color: V3_COLORS.muted}}>细节纹理清晰放大</div> : null}
            </div>

            <div
              style={{
                background: '#FFFFFF',
                borderRadius: 28,
                padding: 14,
                border: '1.5px solid rgba(15, 23, 42, 0.08)',
                boxShadow: V3_COLORS.shadowLg,
              }}
            >
              <div style={{position: 'relative', width: '100%', height: portrait ? 560 : 685, borderRadius: 18, overflow: 'hidden'}}>
                <Img
                  src={staticFile(media.visualQualityImg)}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    transform: `scale(${(1 + interpolate(t, [0, timing.tConsistencyCut], [0, 0.06], {extrapolateRight: 'clamp'})).toFixed(3)})`,
                  }}
                />

                {/* Crisp optical 8K detail loupe circle appearing on "8K" */}
                {t >= timing.t8k ? (
                  <div
                    style={{
                      position: 'absolute',
                      right: portrait ? 34 : 74,
                      top: portrait ? 34 : 52,
                      width: portrait ? 240 : 280,
                      height: portrait ? 240 : 280,
                      borderRadius: 999,
                      border: '5px solid #FFFFFF',
                      boxShadow: '0 20px 44px rgba(15, 23, 42, 0.35), 0 0 0 3px #0071E3',
                      overflow: 'hidden',
                      transform: `scale(${loupeScale.toFixed(3)})`,
                    }}
                  >
                    <Img
                      src={staticFile(media.visualQualityImg)}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        objectPosition: '50% 42%',
                        transform: 'scale(2.35)',
                      }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        bottom: 14,
                        left: '50%',
                        transform: 'translateX(-50%)',
                        background: '#0071E3',
                        color: '#FFFFFF',
                        borderRadius: 999,
                        padding: '4px 16px',
                        fontSize: 20,
                        fontWeight: 900,
                      }}
                    >
                      8K 细节
                    </div>
                  </div>
                ) : null}
              </div>
              <div style={{marginTop: 10, padding: '0 8px', display: 'flex', justifyContent: 'space-between'}}>
                <SourceNote />
                <span style={{fontSize: 18, fontWeight: 700, color: V3_COLORS.blue}}>原生 1K/2K · 支持超分至 4K / 8K</span>
              </div>
            </div>
          </>
        ) : null}

        {/* PHASE 2: 14 REFERENCE IMAGES CONSISTENCY */}
        {isPhase2 ? (
          <>
            <div style={{display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14}}>
              <div style={{...pop14, display: 'flex', alignItems: 'baseline', gap: 16}}>
                <span style={{fontSize: portrait ? 78 : 82, fontWeight: 900, color: V3_COLORS.blue, letterSpacing: '-0.03em', lineHeight: 1}}>
                  14 张
                </span>
                <span style={{fontSize: portrait ? 42 : 46, fontWeight: 800, color: V3_COLORS.ink}}>
                  参考图定住人物与画风
                </span>
              </div>
              {t >= timing.tLockStyle ? (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    background: V3_COLORS.greenSoft,
                    border: '1.5px solid rgba(22, 163, 74, 0.25)',
                    borderRadius: 999,
                    padding: '10px 20px',
                    fontSize: 22,
                    fontWeight: 800,
                    color: V3_COLORS.green,
                  }}
                >
                  <MicroIcon kind="lock" color={V3_COLORS.green} size={18} />
                  <span>跨场景主体一致</span>
                </div>
              ) : null}
            </div>

            <div
              style={{
                background: '#FFFFFF',
                borderRadius: 28,
                padding: 14,
                border: '1.5px solid rgba(15, 23, 42, 0.08)',
                boxShadow: V3_COLORS.shadowLg,
              }}
            >
              <div style={{position: 'relative', width: '100%', height: portrait ? 520 : 665, borderRadius: 18, overflow: 'hidden', background: '#FFFFFF'}}>
                <Img
                  src={staticFile(media.consistencyImg)}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                  }}
                />
              </div>
              <div style={{marginTop: 10, padding: '0 8px', display: 'flex', justifyContent: 'space-between'}}>
                <SourceNote />
                <span style={{fontSize: 18, fontWeight: 700, color: V3_COLORS.inkSoft}}>左：输入参考物 · 右：多场景高一致性输出</span>
              </div>
            </div>
          </>
        ) : null}

        {/* PHASE 3: NEW WEB EDITOR BATCH 5 IMAGES */}
        {isPhase3 ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              gap: portrait ? 28 : 34,
              height: '100%',
            }}
          >
            <div style={{display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16}}>
              <div style={{...popBatch, display: 'flex', alignItems: 'baseline', gap: 16}}>
                <span style={{fontSize: portrait ? 80 : 86, fontWeight: 900, color: V3_COLORS.blue, letterSpacing: '-0.03em', lineHeight: 1}}>
                  5 张
                </span>
                <span style={{fontSize: portrait ? 42 : 48, fontWeight: 800, color: V3_COLORS.ink}}>
                  网页修图器一次批量改图
                </span>
              </div>
              <div style={{fontSize: 23, fontWeight: 600, color: V3_COLORS.muted}}>
                同套指令同步应用，告别单张重复返工
              </div>
            </div>

            {/* Crisp 5-card batch artboard workbench */}
            <div
              style={{
                background: '#FFFFFF',
                borderRadius: 28,
                padding: portrait ? 24 : 32,
                border: '1.5px solid rgba(15, 23, 42, 0.08)',
                boxShadow: V3_COLORS.shadowLg,
                display: 'flex',
                flexDirection: 'column',
                gap: 22,
              }}
            >
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: portrait ? 'repeat(2, 1fr)' : 'repeat(5, 1fr)',
                  gap: portrait ? 16 : 20,
                }}
              >
                {batchThumbs.map((item, idx) => {
                  const done = batchProgress >= idx + 0.7;
                  const cardPop = useSpringPop(frame, fps, timing.tBatchCut + idx * 0.14, 16);
                  return (
                    <div
                      key={item.tag}
                      style={{
                        ...cardPop,
                        gridColumn: portrait && idx === 4 ? '1 / span 2' : undefined,
                        background: '#F9F8F5',
                        borderRadius: 20,
                        padding: 10,
                        border: `2px solid ${done ? '#16A34A' : 'rgba(15, 23, 42, 0.08)'}`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                      }}
                    >
                      <div style={{position: 'relative', height: portrait ? (idx === 4 ? 142 : 158) : 290, borderRadius: 12, overflow: 'hidden'}}>
                        <Img src={staticFile(item.src)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
                        {done ? (
                          <div
                            style={{
                              position: 'absolute',
                              right: 10,
                              top: 10,
                              width: 34,
                              height: 34,
                              borderRadius: 999,
                              background: '#16A34A',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              boxShadow: '0 4px 12px rgba(22, 163, 74, 0.35)',
                            }}
                          >
                            <MicroIcon kind="check" color="#FFFFFF" size={18} />
                          </div>
                        ) : null}
                      </div>
                      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 4px'}}>
                        <span style={{fontSize: 19, fontWeight: 700, color: V3_COLORS.inkSoft}}>{item.tag}</span>
                        <span style={{fontSize: 17, fontWeight: 800, color: done ? V3_COLORS.green : V3_COLORS.muted}}>
                          {done ? '已同步' : '队列中'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 4px'}}>
                <SourceNote text="示意素材来源：Google 官方演示" />
                <span style={{fontSize: 20, fontWeight: 800, color: V3_COLORS.blue}}>
                  {Math.min(5, Math.floor(batchProgress + 0.3))} / 5 张批量处理
                </span>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <SubtitleBarNB3 cues={cues} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   SCENE 05 — 开放入口（Gemini / Flow / Adobe / Figma）→ 阳光实景桌面 + 四条门槛提示
   ============================================================================ */
const Scene05LaunchAndCaveats: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: NB3Media;
  timing: NB3Timing['p5'];
  cues: V3SubtitleCue[];
}> = ({portrait, durationInFrames, media, timing, cues}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const caveatCutFrame = Math.min(durationInFrames - 30, Math.round(timing.tCaveatCut * fps));
  const isCaveatPhase = frame >= caveatCutFrame;

  const pGemini = useSpringPop(frame, fps, timing.tGemini, 16);
  const pFlow = useSpringPop(frame, fps, timing.tFlow, 16);
  const pAdobe = useSpringPop(frame, fps, timing.tAdobe, 16);
  const pFigma = useSpringPop(frame, fps, timing.tFigma, 16);

  const caveatItems: Array<{
    key: string;
    startSec: number;
    endSec: number;
    icon: 'desktop' | 'star' | 'code' | 'shield';
    title: string;
    detail: string;
    accent: string;
  }> = [
    {
      key: 'web',
      startSec: timing.tCaveatCut + 0.35,
      endSec: timing.tProUltra,
      icon: 'desktop',
      title: '网页修图器仅限电脑端',
      detail: '新版交互修图器与 Flow 工具目前仅支持桌面网页',
      accent: '#0071E3',
    },
    {
      key: 'pro',
      startSec: timing.tProUltra - 0.15,
      endSec: timing.tApiPaid,
      icon: 'star',
      title: '高阶功能需开会员',
      detail: '需订阅 Google AI Pro 或 Ultra 方案',
      accent: '#EA580C',
    },
    {
      key: 'api',
      startSec: timing.tApiPaid - 0.1,
      endSec: timing.tWatermark,
      icon: 'code',
      title: '开发者接口仅付费档',
      detail: 'Gemini API 与 AI Studio 需使用付费 API Key',
      accent: '#7C3AED',
    },
    {
      key: 'watermark',
      startSec: timing.tWatermark - 0.15,
      endSec: 99,
      icon: 'shield',
      title: '自带谷歌隐形 AI 水印',
      detail: '每张生成与修改的图均内置 SynthID 与 C2PA 内容凭证',
      accent: '#16A34A',
    },
  ];

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS}}>
      {!isCaveatPhase ? (
        /* PHASE 1 (0.00 -> 4.25s): Ecosystem Rollout on Pure Warm-White Paper */
        <>
          <EditorialPaperBg />
          <div
            style={
              portrait
                ? {
                    position: 'absolute',
                    left: 64,
                    width: 868,
                    top: 230,
                    bottom: 530,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    gap: 36,
                  }
                : {
                    position: 'absolute',
                    left: 110,
                    right: 110,
                    top: 76,
                    bottom: 138,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    gap: 44,
                  }
            }
          >
            <div style={{fontSize: portrait ? 56 : 62, fontWeight: 900, color: V3_COLORS.ink, letterSpacing: '-0.025em'}}>
              今天起陆续上线
            </div>

            {/* Row 1: Gemini & Google Flow */}
            <div style={{display: 'flex', flexDirection: 'column', gap: 16}}>
              <div style={{display: 'flex', alignItems: 'center', gap: 10, fontSize: 24, fontWeight: 800, color: V3_COLORS.green}}>
                <div style={{width: 12, height: 12, borderRadius: 999, background: V3_COLORS.green}} />
                <span>现已陆续推开</span>
              </div>
              <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 22}}>
                <div
                  style={{
                    ...pGemini,
                    background: '#FFFFFF',
                    borderRadius: 24,
                    padding: portrait ? '32px 28px' : '38px 36px',
                    border: '2px solid rgba(0, 113, 227, 0.28)',
                    boxShadow: V3_COLORS.shadowLg,
                  }}
                >
                  <div style={{fontSize: portrait ? 44 : 52, fontWeight: 900, color: V3_COLORS.ink}}>Gemini</div>
                  <div style={{marginTop: 8, fontSize: 22, fontWeight: 600, color: V3_COLORS.muted}}>App 与网页端陆续开放</div>
                </div>

                <div
                  style={{
                    ...pFlow,
                    background: '#FFFFFF',
                    borderRadius: 24,
                    padding: portrait ? '32px 28px' : '38px 36px',
                    border: '2px solid rgba(0, 113, 227, 0.28)',
                    boxShadow: V3_COLORS.shadowLg,
                  }}
                >
                  <div style={{fontSize: portrait ? 44 : 52, fontWeight: 900, color: V3_COLORS.blue}}>Google Flow</div>
                  <div style={{marginTop: 8, fontSize: 22, fontWeight: 600, color: V3_COLORS.muted}}>矢量图导出与 14 图参考</div>
                </div>
              </div>
            </div>

            {/* Row 2: Adobe & Figma */}
            <div style={{display: 'flex', flexDirection: 'column', gap: 16}}>
              <div style={{display: 'flex', alignItems: 'center', gap: 10, fontSize: 24, fontWeight: 800, color: V3_COLORS.blue}}>
                <div style={{width: 12, height: 12, borderRadius: 999, background: V3_COLORS.blue}} />
                <span>设计工具生态接入中</span>
              </div>
              <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 22}}>
                <div
                  style={{
                    ...pAdobe,
                    background: '#FFFFFF',
                    borderRadius: 24,
                    padding: portrait ? '30px 28px' : '34px 36px',
                    border: '1.5px solid rgba(15, 23, 42, 0.08)',
                    boxShadow: V3_COLORS.shadowMd,
                  }}
                >
                  <div style={{fontSize: portrait ? 42 : 48, fontWeight: 900, color: '#DC2626'}}>Adobe</div>
                  <div style={{marginTop: 6, fontSize: 21, fontWeight: 600, color: V3_COLORS.muted}}>创意工作流接入中</div>
                </div>

                <div
                  style={{
                    ...pFigma,
                    background: '#FFFFFF',
                    borderRadius: 24,
                    padding: portrait ? '30px 28px' : '34px 36px',
                    border: '1.5px solid rgba(15, 23, 42, 0.08)',
                    boxShadow: V3_COLORS.shadowMd,
                  }}
                >
                  <div style={{fontSize: portrait ? 42 : 48, fontWeight: 900, color: '#7C3AED'}}>Figma</div>
                  <div style={{marginTop: 6, fontSize: 21, fontWeight: 600, color: V3_COLORS.muted}}>Figma Weave 接入中</div>
                </div>
              </div>
            </div>
          </div>
        </>
      ) : (
        /* PHASE 2 (4.25 -> end, 12.29s <= 15.04s ZERO LOOP!): Sunlit 1080p Flow Studio Desk + 4 Thresholds */
        <>
          <Sequence from={caveatCutFrame} durationInFrames={Math.max(1, durationInFrames - caveatCutFrame)}>
            <NonLoopVideo
              src={media.p5DeskVideo}
              videoFrames={media.p5DeskFrames}
              durationInFrames={Math.max(1, durationInFrames - caveatCutFrame)}
              startFromFrame={0}
              objectFit="cover"
            />
          </Sequence>
          <WarmSoftVeil mode={portrait ? 'top' : 'left'} />

          <div
            style={
              portrait
                ? {
                    position: 'absolute',
                    left: 64,
                    width: 868,
                    top: 212,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 20,
                  }
                : {
                    position: 'absolute',
                    left: 88,
                    top: 84,
                    width: 960,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 24,
                  }
            }
          >
            {/* Clean compact launch summary strip */}
            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, padding: '0 6px'}}>
              <div style={{fontSize: portrait ? 48 : 52, fontWeight: 900, color: V3_COLORS.ink, letterSpacing: '-0.025em'}}>
                上手前先看 4 条门槛
              </div>
              <div style={{display: 'flex', gap: 8}}>
                {['Gemini', 'Flow', 'Adobe', 'Figma'].map((b) => (
                  <span
                    key={b}
                    style={{
                      padding: '6px 14px',
                      borderRadius: 999,
                      background: 'rgba(255, 255, 255, 0.94)',
                      border: '1px solid rgba(15, 23, 42, 0.08)',
                      fontSize: 18,
                      fontWeight: 700,
                      color: V3_COLORS.inkSoft,
                    }}
                  >
                    {b}
                  </span>
                ))}
              </div>
            </div>

            {/* Clean translucent warm-white checklist card (zero backdropFilter) */}
            <div
              style={{
                background: 'rgba(255, 255, 255, 0.95)',
                borderRadius: 28,
                padding: portrait ? '24px 26px' : '28px 32px',
                border: '1.5px solid rgba(15, 23, 42, 0.08)',
                boxShadow: V3_COLORS.shadowLg,
                display: 'flex',
                flexDirection: 'column',
                gap: portrait ? 16 : 18,
              }}
            >
              {caveatItems.map((item) => {
                const rowPop = useSpringPop(frame, fps, item.startSec, 14);
                const isActive = t >= item.startSec && t < item.endSec;
                const isPast = t >= item.endSec;
                return (
                  <div
                    key={item.key}
                    style={{
                      ...rowPop,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 18,
                      padding: portrait ? '16px 20px' : '18px 22px',
                      borderRadius: 20,
                      background: isActive ? '#F8FAFC' : '#FFFFFF',
                      border: `2px solid ${isActive ? item.accent : 'rgba(15, 23, 42, 0.06)'}`,
                      opacity: isPast ? 0.68 : rowPop.opacity,
                    }}
                  >
                    <div
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: 14,
                        background: `${item.accent}18`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <MicroIcon kind={item.icon} color={item.accent} size={24} />
                    </div>
                    <div style={{display: 'flex', flexDirection: 'column', gap: 4}}>
                      <div style={{fontSize: portrait ? 27 : 28, fontWeight: 800, color: V3_COLORS.ink}}>
                        {item.title}
                      </div>
                      <div style={{fontSize: portrait ? 20 : 21, fontWeight: 600, color: V3_COLORS.muted}}>
                        {item.detail}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      <SubtitleBarNB3 cues={cues} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   MAIN COMPOSITION — NANO BANANA 3 (9:16 XHS/Douyin/Shorts & 16:9 B站/YouTube/X)
   ============================================================================ */
export const NanoBanana3Video: React.FC<NanoBanana3VideoProps> = ({
  platform,
  fps,
  audioUrl,
  durations,
  timing,
  media,
  subtitles,
}) => {
  const portrait = platform === 'xiaohongshu';
  const f1 = Math.max(1, Math.round(durations.p1 * fps));
  const f2 = Math.max(1, Math.round(durations.p2 * fps));
  const f3 = Math.max(1, Math.round(durations.p3 * fps));
  const f4 = Math.max(1, Math.round(durations.p4 * fps));
  const totalSec = durations.p1 + durations.p2 + durations.p3 + durations.p4 + durations.p5;
  const totalFrames = Math.max(1, Math.ceil(totalSec * fps - 0.000001));
  const f5 = Math.max(1, totalFrames - (f1 + f2 + f3 + f4));

  const s1 = 0;
  const s2 = f1;
  const s3 = s2 + f2;
  const s4 = s3 + f3;
  const s5 = s4 + f4;

  return (
    <AbsoluteFill style={{backgroundColor: V3_COLORS.paper, fontFamily: FONT_SANS}}>
      {audioUrl ? <Audio src={staticFile(audioUrl)} /> : null}

      <Sequence from={s1} durationInFrames={f1}>
        <Scene01Hook portrait={portrait} durationInFrames={f1} media={media} timing={timing.p1} cues={subtitles.p1} />
      </Sequence>

      <Sequence from={s2} durationInFrames={f2}>
        <Scene02Layers portrait={portrait} durationInFrames={f2} media={media} timing={timing.p2} cues={subtitles.p2} />
      </Sequence>

      <Sequence from={s3} durationInFrames={f3}>
        <Scene03VectorAndLight portrait={portrait} durationInFrames={f3} media={media} timing={timing.p3} cues={subtitles.p3} />
      </Sequence>

      <Sequence from={s4} durationInFrames={f4}>
        <Scene04Specs portrait={portrait} durationInFrames={f4} media={media} timing={timing.p4} cues={subtitles.p4} />
      </Sequence>

      <Sequence from={s5} durationInFrames={f5}>
        <Scene05LaunchAndCaveats portrait={portrait} durationInFrames={f5} media={media} timing={timing.p5} cues={subtitles.p5} />
      </Sequence>
    </AbsoluteFill>
  );
};
