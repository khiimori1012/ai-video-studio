import React from 'react';
import * as d3 from 'd3';
import {evolvePath} from '@remotion/paths';
import {
  AbsoluteFill,
  Audio,
  Easing,
  Freeze,
  Img,
  OffthreadVideo,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {FONT_SANS, V3SubtitleCue} from './AppleV3DeviceUI';

/* ============================================================================
   RiemannMitVideo — 冷淡风北欧数学档案室（ai-riemann-mit-2026）
   本模板使用冷色风格：
   - 画布底色: 冷雾灰白 / 浅石膏 #F2F4F6
   - 档案卡片: 纯白 #FFFFFF + 1px 极细冷灰线 #D8DEE4
   - 主文字: 石墨炭 #1F2429，次级文字: #5C6773
   - 主强调色: 克制石板蓝 #3B5B78
   - 通过状态色: 低饱和苔绿 #3A6B52
   - 边界提示色: 克制暗琥珀 #8A5A2B
   - 严禁暗黑终端风、夸张弹跳花字、荧光高亮、01/02/03 或 ①②③ 装饰序号、感叹号
   - 零 backdropFilter 防 Chrome 软件渲染单帧闪烁
   - 核心核验段（P2+P3）：单画布同对象原地连续变形状态机
   - 小红书 9:16 严守安全区 [64..924] x [188..1486]（左 76 / 右 164 / 顶 196 / 底 444）
   ============================================================================ */

const NORDIC = {
  bg: '#F2F4F6',
  card: '#FFFFFF',
  cardSoft: '#F8FAFB',
  border: '#D8DEE4',
  borderLight: '#E6EBF0',
  ink: '#1F2429',
  subInk: '#5C6773',
  muted: '#86929E',
  slate: '#3B5B78',
  slateSoft: '#ECF1F6',
  slateLine: 'rgba(59, 91, 120, 0.28)',
  moss: '#3A6B52',
  mossSoft: '#ECF4F0',
  mossLine: 'rgba(58, 107, 82, 0.30)',
  amber: '#8A5A2B',
  amberSoft: '#F6EFE7',
  amberLine: 'rgba(138, 90, 43, 0.32)',
  shadow: '0 8px 24px rgba(31, 36, 41, 0.05), 0 1px 3px rgba(31, 36, 41, 0.04)',
};

const FONT_MONO = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

const safeEvolve = (progress: number, d: string) => {
  const clamped = Math.max(0.001, Math.min(1, progress));
  return evolvePath(clamped, d);
};

export interface RiemannMitMedia {
  stillMode: boolean;
  backdropVideo: string;
  backdropFrames: number;
  heroStill: string;
  shotGithubHistory: string;
  shotMitTop: string;
  shotMitTable: string;
  shotGithubReadme: string;
}

export interface RiemannMitTiming {
  p1: {
    tTwelve: number;
    tConjectures: number;
    tVerifyCode: number;
  };
  p2: {
    t192Cores: number;
    t200kLines: number;
    tSandbox: number;
  };
  p3: {
    tBuild210s: number;
    tZeroErrors: number;
    tByteIdentical: number;
    tThreeAxioms: number;
    tKernelsPass: number;
  };
  p4: {
    tPageTop: number;
    tChallengeOnly: number;
    tLogicOk: number;
    tSeparateQuestion: number;
    tNotSettled: number;
  };
  p5: {
    tRawData: number;
    tNotPaper: number;
    tPublicNow: number;
    tPeerReview: number;
  };
}

export type RiemannMitVideoProps = {
  platform: 'xiaohongshu' | 'youtube';
  fps: number;
  audioUrl: string;
  durations: {
    p1: number;
    p2: number;
    p3: number;
    p4: number;
    p5: number;
  };
  timing: RiemannMitTiming;
  media: RiemannMitMedia;
  subtitles: {
    p1: V3SubtitleCue[];
    p2: V3SubtitleCue[];
    p3: V3SubtitleCue[];
    p4: V3SubtitleCue[];
    p5: V3SubtitleCue[];
  };
};

/* ============================================================================
   Restrained Motion Helpers (Smooth architectural ease — ZERO bouncy overshoot)
   ============================================================================ */

function easeCalm(t: number, startSec: number, durSec = 0.52): number {
  return interpolate(t, [startSec, startSec + durSec], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
}

function easeGlide(t: number, startSec: number, durSec = 0.85): number {
  return interpolate(t, [startSec, startSec + durSec], [0, 1], {
    easing: Easing.inOut(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
}

const NonLoopBackdropVideo: React.FC<{
  src: string;
  videoFrames: number;
  durationInFrames: number;
  objectPosition?: string;
}> = ({src, videoFrames, durationInFrames, objectPosition = 'center bottom'}) => {
  const frame = useCurrentFrame();
  const usable = Math.max(1, videoFrames);
  const clip = (
    <OffthreadVideo
      muted
      src={staticFile(src)}
      style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition}}
    />
  );
  return (
    <AbsoluteFill style={{overflow: 'hidden', backgroundColor: NORDIC.bg}}>
      {usable < durationInFrames ? (
        <Freeze frame={Math.max(0, usable - 2)} active={frame >= usable - 1}>
          {clip}
        </Freeze>
      ) : (
        clip
      )}
    </AbsoluteFill>
  );
};

const CalmStillBackdrop: React.FC<{
  src: string;
  objectPosition?: string;
}> = ({src, objectPosition = 'center bottom'}) => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const sc = interpolate(frame, [0, Math.max(1, durationInFrames)], [1.0, 1.032], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return (
    <AbsoluteFill style={{overflow: 'hidden', backgroundColor: NORDIC.bg}}>
      {src ? (
        <Img
          src={staticFile(src)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition,
            transform: `scale(${sc.toFixed(4)})`,
            transformOrigin: 'center 68%',
          }}
        />
      ) : null}
    </AbsoluteFill>
  );
};

const ArchiveBackdrop: React.FC<{
  stillMode: boolean;
  videoSrc: string;
  videoFrames: number;
  stillSrc: string;
  durationInFrames: number;
  veilOpacity?: number;
  objectPosition?: string;
}> = ({stillMode, videoSrc, videoFrames, stillSrc, durationInFrames, veilOpacity = 0.86, objectPosition}) => (
  <AbsoluteFill style={{backgroundColor: NORDIC.bg}}>
    {!stillMode && videoSrc ? (
      <NonLoopBackdropVideo
        src={videoSrc}
        videoFrames={videoFrames}
        durationInFrames={durationInFrames}
        objectPosition={objectPosition}
      />
    ) : (
      <CalmStillBackdrop src={stillSrc} objectPosition={objectPosition} />
    )}
    <AbsoluteFill
      style={{
        background: `rgba(242, 244, 246, ${veilOpacity})`,
      }}
    />
    <ArchivalGridOverlay />
  </AbsoluteFill>
);

const ArchivalGridOverlay: React.FC = () => (
  <svg
    width="100%"
    height="100%"
    style={{position: 'absolute', inset: 0, opacity: 0.28, pointerEvents: 'none'}}
  >
    <defs>
      <pattern id="nordic-archive-grid" width="56" height="56" patternUnits="userSpaceOnUse">
        <path d="M 56 0 L 0 0 0 56" fill="none" stroke="#CBD4DE" strokeWidth="1" />
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill="url(#nordic-archive-grid)" />
  </svg>
);

const NordicSurfaceBg: React.FC = () => (
  <AbsoluteFill style={{backgroundColor: NORDIC.bg}}>
    <ArchivalGridOverlay />
  </AbsoluteFill>
);

/* Safe-Zone Editorial Header Pill (Zero numbering, calm cool hairline) */
const SceneEyebrow: React.FC<{
  label: string;
  rightMeta?: string;
  accent?: string;
  isPortrait: boolean;
}> = ({label, rightMeta, accent = NORDIC.slate, isPortrait}) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      width: '100%',
      paddingBottom: isPortrait ? 14 : 12,
      borderBottom: `1px solid ${NORDIC.border}`,
      marginBottom: isPortrait ? 18 : 16,
      boxSizing: 'border-box',
    }}
  >
    <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
      <span
        style={{
          width: 8,
          height: 8,
          borderRadius: 4,
          backgroundColor: accent,
          display: 'inline-block',
          flexShrink: 0,
        }}
      />
      <span
        style={{
          fontSize: isPortrait ? 24 : 22,
          fontWeight: 600,
          color: NORDIC.subInk,
          letterSpacing: '0.04em',
        }}
      >
        {label}
      </span>
    </div>
    {rightMeta ? (
      <span
        style={{
          fontSize: isPortrait ? 21 : 20,
          fontFamily: FONT_MONO,
          color: NORDIC.muted,
          letterSpacing: '0.02em',
        }}
      >
        {rightMeta}
      </span>
    ) : null}
  </div>
);

/* Clean Single-Line Subtitle Bar strictly inside Xiaohongshu green safe zone */
const NordicSubtitles: React.FC<{
  cues: V3SubtitleCue[];
  isPortrait: boolean;
  highlightTone?: 'slate' | 'moss' | 'amber';
}> = ({cues, isPortrait, highlightTone = 'slate'}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const active = cues.find((c) => t >= c.startSec && t < c.endSec);
  if (!active) return null;

  const fadeIn = interpolate(t, [active.startSec, active.startSec + 0.12], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const fadeOut = interpolate(t, [active.endSec - 0.1, active.endSec], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const op = Math.min(fadeIn, fadeOut);
  const accentColor =
    highlightTone === 'moss'
      ? NORDIC.moss
      : highlightTone === 'amber'
        ? NORDIC.amber
        : NORDIC.slate;

  const renderHighlighted = (text: string, hl?: string) => {
    if (!hl || !text.includes(hl)) {
      return <span>{text}</span>;
    }
    const idx = text.indexOf(hl);
    return (
      <>
        <span>{text.slice(0, idx)}</span>
        <span style={{color: accentColor, fontWeight: 700}}>{hl}</span>
        <span>{text.slice(idx + hl.length)}</span>
      </>
    );
  };

  return (
    <div
      style={{
        position: 'absolute',
        left: isPortrait ? 76 : 120,
        right: isPortrait ? 164 : 120,
        bottom: isPortrait ? 450 : 42,
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none',
        zIndex: 40,
        opacity: op,
      }}
    >
      <div
        style={{
          backgroundColor: 'rgba(255, 255, 255, 0.96)',
          border: `1px solid ${NORDIC.border}`,
          boxShadow: NORDIC.shadow,
          borderRadius: 8,
          padding: isPortrait ? '13px 24px' : '12px 28px',
          maxWidth: '100%',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          fontSize: isPortrait ? 34 : 36,
          fontWeight: 600,
          lineHeight: 1.25,
          letterSpacing: '0.01em',
          color: NORDIC.ink,
        }}
      >
        {renderHighlighted(active.text, active.highlightWord)}
      </div>
    </div>
  );
};

/* Safe Stage Wrapper */
const StageContainer: React.FC<{isPortrait: boolean; children: React.ReactNode}> = ({
  isPortrait,
  children,
}) => (
  <div
    style={{
      position: 'absolute',
      left: isPortrait ? 76 : 96,
      right: isPortrait ? 164 : 96,
      top: isPortrait ? 196 : 54,
      bottom: isPortrait ? 542 : 128,
      display: 'flex',
      flexDirection: 'column',
      boxSizing: 'border-box',
      zIndex: 10,
    }}
  >
    {children}
  </div>
);

/* ============================================================================
   P1: 公开仓库新增 12 篇手稿 + GitHub history.md 真实原图平滑推进聚焦
   首帧即具备完整冷淡档案骨架，严禁空白开场
   ============================================================================ */
const SceneP1: React.FC<{
  isPortrait: boolean;
  timing: RiemannMitTiming['p1'];
  media: RiemannMitMedia;
  subtitles: V3SubtitleCue[];
  durationInFrames: number;
}> = ({isPortrait, timing, media, subtitles, durationInFrames}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  // Opening 0.0–3.2s unmistakable Nordic kinetic progression (frame-0 skeleton intact, zero misleading "1" count)
  const pRule = easeGlide(t, 0.04, 2.55);
  const pChip1 = easeCalm(t, 0.35, 0.55);
  const pChip2 = easeCalm(t, 1.15, 0.55);
  const pChip3 = easeCalm(t, 1.95, 0.55);
  const pDateSweep = easeGlide(t, 0.55, 0.90);
  const pTwelveSweep = easeGlide(t, 1.35, 1.35);
  const pEarlyGlide = easeGlide(t, 0.15, 3.15);

  const pConj = easeGlide(t, timing.tConjectures, 0.95);
  const pCode = easeCalm(t, timing.tVerifyCode, 0.55);

  const cardLiftY = interpolate(easeCalm(t, 0.0, 1.05), [0, 1], [22, 0]);

  // Continuous gentle scroll: keep "December 12, 2026" & "twelve new manuscripts" 100% unclipped during 0–3.2s,
  // paired with subtle optical push-in (1.0 -> 1.028) + top slate rule + progressive pills + left-to-right text sweeps
  const earlyShift = interpolate(pEarlyGlide, [0, 1], [0, isPortrait ? -1.8 : -1.5]);
  const earlyZoom = interpolate(pEarlyGlide, [0, 1], [1.0, 1.026]) * interpolate(pConj, [0, 0.3], [1.0, 1 / 1.026], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const conjShift = interpolate(pConj, [0, 1], [0, isPortrait ? -35.0 : -29.5]);
  const imgShiftPct = earlyShift + conjShift;

  const dateRightClip = (1 - pDateSweep) * 100;
  const twelveRightClip = (1 - pTwelveSweep) * 100;
  const earlyHighlightsFade = interpolate(pConj, [0, 0.35], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS, color: NORDIC.ink}}>
      <ArchiveBackdrop
        stillMode={media.stillMode}
        videoSrc={media.backdropVideo}
        videoFrames={media.backdropFrames}
        stillSrc={media.heroStill}
        durationInFrames={durationInFrames}
        veilOpacity={interpolate(pEarlyGlide, [0, 1], [0.76, 0.88])}
        objectPosition={isPortrait ? 'center bottom' : 'right center'}
      />

      <StageContainer isPortrait={isPortrait}>
        <SceneEyebrow
          label="公开数学仓库更新"
          rightMeta="2026.12.12 · history.md"
          accent={NORDIC.slate}
          isPortrait={isPortrait}
        />

        {isPortrait ? (
          <div style={{display: 'flex', flexDirection: 'column', gap: 18, flex: 1, minHeight: 0}}>
            {/* Top summary header card present from frame 0 with 0–2.6s slate registration rule & progressive archival chips */}
            <div
              style={{
                backgroundColor: NORDIC.card,
                border: `1px solid ${pDateSweep > 0.3 ? NORDIC.slateLine : NORDIC.border}`,
                boxShadow: NORDIC.shadow,
                borderRadius: 8,
                padding: '20px 26px',
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              {/* Animated slate top progress rule across opening 0.04–2.6s */}
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  height: 5,
                  width: `${(pRule * 100).toFixed(1)}%`,
                  backgroundColor: NORDIC.slate,
                }}
              />
              <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12}}>
                <div style={{fontSize: 44, fontWeight: 800, lineHeight: 1.2, letterSpacing: '-0.02em', color: NORDIC.ink}}>
                  新增<span style={{color: NORDIC.slate}}>十二篇</span>数学手稿
                </div>
                <span
                  style={{
                    fontSize: 19,
                    fontWeight: 600,
                    fontFamily: FONT_MONO,
                    color: pDateSweep > 0.25 ? NORDIC.slate : NORDIC.muted,
                    backgroundColor: pDateSweep > 0.25 ? NORDIC.slateSoft : NORDIC.cardSoft,
                    border: `1px solid ${pDateSweep > 0.25 ? NORDIC.slateLine : NORDIC.border}`,
                    borderRadius: 4,
                    padding: '4px 10px',
                    flexShrink: 0,
                  }}
                >
                  2026-12-12
                </span>
              </div>
              {/* Opening 0.35–2.5s progressive Nordic summary strip */}
              <div
                style={{
                  marginTop: 14,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  flexWrap: 'wrap',
                }}
              >
                <span
                  style={{
                    fontSize: 21,
                    fontWeight: 600,
                    color: pConj > 0.2 || pChip1 > 0.4 ? NORDIC.slate : NORDIC.subInk,
                    backgroundColor: pConj > 0.2 ? NORDIC.slateSoft : NORDIC.cardSoft,
                    border: `1px solid ${pConj > 0.2 || pChip1 > 0.4 ? NORDIC.slateLine : NORDIC.border}`,
                    borderRadius: 4,
                    padding: '5px 12px',
                    opacity: interpolate(pChip1, [0, 1], [0.35, 1]),
                  }}
                >
                  广义黎曼猜想 · family 384
                </span>
                <span
                  style={{
                    fontSize: 21,
                    fontWeight: 600,
                    color: pConj > 0.45 || pChip2 > 0.4 ? NORDIC.slate : NORDIC.subInk,
                    backgroundColor: pConj > 0.45 ? NORDIC.slateSoft : NORDIC.cardSoft,
                    border: `1px solid ${pConj > 0.45 || pChip2 > 0.4 ? NORDIC.slateLine : NORDIC.border}`,
                    borderRadius: 4,
                    padding: '5px 12px',
                    opacity: interpolate(pChip2, [0, 1], [0.25, 1]),
                  }}
                >
                  abc 猜想 · family 383
                </span>
                <span
                  style={{
                    fontSize: 21,
                    fontWeight: 600,
                    color: pChip3 > 0.4 ? NORDIC.moss : NORDIC.muted,
                    backgroundColor: pChip3 > 0.4 ? NORDIC.mossSoft : NORDIC.cardSoft,
                    border: `1px solid ${pChip3 > 0.4 ? NORDIC.mossLine : NORDIC.border}`,
                    borderRadius: 4,
                    padding: '5px 12px',
                    opacity: interpolate(pChip3, [0, 1], [0.15, 1]),
                  }}
                >
                  MIT 实测 20 万行
                </span>
              </div>
            </div>

            {/* Authentic GitHub history.md Evidence Card (cleanly cropped before N.B. paragraph) */}
            <div
              style={{
                position: 'relative',
                flex: 1,
                minHeight: 0,
                backgroundColor: NORDIC.card,
                border: `1px solid ${NORDIC.border}`,
                boxShadow: NORDIC.shadow,
                borderRadius: 8,
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                transform: `translateY(${cardLiftY.toFixed(1)}px)`,
              }}
            >
              <div
                style={{
                  padding: '10px 18px',
                  borderBottom: `1px solid ${NORDIC.borderLight}`,
                  backgroundColor: NORDIC.cardSoft,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexShrink: 0,
                }}
              >
                <span style={{fontSize: 19, fontWeight: 600, color: NORDIC.subInk}}>
                  公开仓库更新日志实录
                </span>
                <span
                  style={{
                    fontSize: 18,
                    fontWeight: 600,
                    color: pTwelveSweep > 0.2 ? NORDIC.slate : NORDIC.muted,
                    fontFamily: FONT_MONO,
                  }}
                >
                  {pTwelveSweep > 0.2 ? '12 new manuscripts' : 'history.md'}
                </span>
              </div>

              <div style={{position: 'relative', flex: 1, overflow: 'hidden', backgroundColor: '#FFFFFF', padding: '10px 14px'}}>
                {media.shotGithubHistory ? (
                  <div
                    style={{
                      position: 'relative',
                      width: '100%',
                      transform: `translateY(${imgShiftPct.toFixed(2)}%) scale(${earlyZoom.toFixed(4)})`,
                      transformOrigin: 'left top',
                    }}
                  >
                    <Img
                      src={staticFile(media.shotGithubHistory)}
                      style={{
                        width: '100%',
                        height: 'auto',
                        display: 'block',
                      }}
                    />
                    {/* 0.55–1.45s left-to-right slate sweep over "December 12, 2026" */}
                    <div
                      style={{
                        position: 'absolute',
                        left: 0,
                        width: '44%',
                        top: '1.6%',
                        height: '4.6%',
                        backgroundColor: 'rgba(59, 91, 120, 0.20)',
                        borderLeft: `4px solid ${NORDIC.slate}`,
                        clipPath: `inset(0 ${dateRightClip.toFixed(1)}% 0 0)`,
                        opacity: earlyHighlightsFade,
                        pointerEvents: 'none',
                      }}
                    />
                    {/* 1.35–2.70s left-to-right slate sweep over "We have added a total of twelve new manuscripts." */}
                    <div
                      style={{
                        position: 'absolute',
                        left: 0,
                        width: '62%',
                        top: '13.6%',
                        height: '4.2%',
                        backgroundColor: 'rgba(59, 91, 120, 0.22)',
                        borderLeft: `4px solid ${NORDIC.slate}`,
                        clipPath: `inset(0 ${twelveRightClip.toFixed(1)}% 0 0)`,
                        opacity: earlyHighlightsFade,
                        pointerEvents: 'none',
                      }}
                    />
                    {/* family 383 "The abc conjecture" */}
                    <div
                      style={{
                        position: 'absolute',
                        left: 0,
                        right: 0,
                        top: '77.0%',
                        height: '4.2%',
                        backgroundColor: 'rgba(59, 91, 120, 0.14)',
                        borderLeft: `4px solid ${NORDIC.slate}`,
                        opacity: interpolate(pConj, [0.55, 1], [0, 1], {
                          extrapolateLeft: 'clamp',
                          extrapolateRight: 'clamp',
                        }),
                        pointerEvents: 'none',
                      }}
                    />
                    {/* family 384 "The extended Riemann hypothesis for Dedekind zeta functions" */}
                    <div
                      style={{
                        position: 'absolute',
                        left: 0,
                        right: 0,
                        top: '89.2%',
                        height: '9.8%',
                        backgroundColor: 'rgba(59, 91, 120, 0.16)',
                        borderLeft: `4px solid ${NORDIC.slate}`,
                        opacity: interpolate(pConj, [0.45, 1], [0, 1], {
                          extrapolateLeft: 'clamp',
                          extrapolateRight: 'clamp',
                        }),
                        pointerEvents: 'none',
                      }}
                    />
                  </div>
                ) : null}
              </div>
            </div>

            {/* Bottom verification-code archival status bar */}
            <div
              style={{
                backgroundColor: pCode > 0.2 ? NORDIC.slateSoft : NORDIC.card,
                border: `1px solid ${pCode > 0.2 ? NORDIC.slateLine : NORDIC.border}`,
                borderRadius: 8,
                padding: '16px 22px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                opacity: interpolate(pCode, [0, 1], [0.45, 1]),
              }}
            >
              <span style={{fontSize: 25, fontWeight: 700, color: pCode > 0.2 ? NORDIC.slate : NORDIC.subInk}}>
                部分手稿附带配套验证代码
              </span>
              <span style={{fontSize: 21, fontFamily: FONT_MONO, color: NORDIC.subInk}}>
                Lean v4
              </span>
            </div>
          </div>
        ) : (
          /* 16:9 Landscape Editorial Layout with synchronized 0–3.2s kinetic progression */
          <div style={{display: 'flex', gap: 36, flex: 1, minHeight: 0}}>
            <div style={{width: '39%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between'}}>
              <div
                style={{
                  backgroundColor: NORDIC.card,
                  border: `1px solid ${pDateSweep > 0.3 ? NORDIC.slateLine : NORDIC.border}`,
                  boxShadow: NORDIC.shadow,
                  borderRadius: 8,
                  padding: '32px 32px',
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    height: 5,
                    width: `${(pRule * 100).toFixed(1)}%`,
                    backgroundColor: NORDIC.slate,
                  }}
                />
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                  <span style={{fontSize: 21, fontWeight: 600, color: NORDIC.subInk, letterSpacing: '0.04em'}}>
                    海外大模型实验室公开仓库
                  </span>
                  <span
                    style={{
                      fontSize: 18,
                      fontWeight: 600,
                      fontFamily: FONT_MONO,
                      color: pDateSweep > 0.25 ? NORDIC.slate : NORDIC.muted,
                    }}
                  >
                    2026-12-12
                  </span>
                </div>
                <div style={{marginTop: 14, fontSize: 54, fontWeight: 800, lineHeight: 1.18, color: NORDIC.ink}}>
                  新增<span style={{color: NORDIC.slate}}>十二篇</span>
                  <br />
                  数学手稿
                </div>
                <div
                  style={{
                    width: `${Math.max(14, pRule * 100).toFixed(1)}%`,
                    height: 2,
                    backgroundColor: NORDIC.slate,
                    marginTop: 24,
                    marginBottom: 24,
                  }}
                />

                <div style={{display: 'flex', flexDirection: 'column', gap: 14}}>
                  <div
                    style={{
                      padding: '14px 18px',
                      borderRadius: 6,
                      backgroundColor: pConj > 0.2 ? NORDIC.slateSoft : NORDIC.cardSoft,
                      border: `1px solid ${pConj > 0.2 || pChip1 > 0.4 ? NORDIC.slateLine : NORDIC.border}`,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      opacity: interpolate(pChip1, [0, 1], [0.35, 1]),
                    }}
                  >
                    <span style={{fontSize: 26, fontWeight: 700, color: NORDIC.ink}}>广义黎曼猜想</span>
                    <span style={{fontSize: 20, fontFamily: FONT_MONO, color: NORDIC.slate}}>family 384</span>
                  </div>
                  <div
                    style={{
                      padding: '14px 18px',
                      borderRadius: 6,
                      backgroundColor: pConj > 0.45 ? NORDIC.slateSoft : NORDIC.cardSoft,
                      border: `1px solid ${pConj > 0.45 || pChip2 > 0.4 ? NORDIC.slateLine : NORDIC.border}`,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      opacity: interpolate(pChip2, [0, 1], [0.25, 1]),
                    }}
                  >
                    <span style={{fontSize: 26, fontWeight: 700, color: NORDIC.ink}}>abc 猜想</span>
                    <span style={{fontSize: 20, fontFamily: FONT_MONO, color: NORDIC.slate}}>family 383</span>
                  </div>
                  <div
                    style={{
                      padding: '12px 18px',
                      borderRadius: 6,
                      backgroundColor: pChip3 > 0.4 ? NORDIC.mossSoft : NORDIC.cardSoft,
                      border: `1px solid ${pChip3 > 0.4 ? NORDIC.mossLine : NORDIC.border}`,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      opacity: interpolate(pChip3, [0, 1], [0.15, 1]),
                    }}
                  >
                    <span style={{fontSize: 23, fontWeight: 700, color: NORDIC.moss}}>麻省理工独立复核</span>
                    <span style={{fontSize: 19, fontFamily: FONT_MONO, color: NORDIC.moss}}>199,784 lines</span>
                  </div>
                </div>
              </div>

              <div
                style={{
                  backgroundColor: pCode > 0.2 ? NORDIC.slateSoft : NORDIC.card,
                  border: `1px solid ${pCode > 0.2 ? NORDIC.slateLine : NORDIC.border}`,
                  borderRadius: 8,
                  padding: '20px 26px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  opacity: interpolate(pCode, [0, 1], [0.45, 1]),
                }}
              >
                <span style={{fontSize: 25, fontWeight: 700, color: pCode > 0.2 ? NORDIC.slate : NORDIC.subInk}}>
                  部分附带配套验证代码
                </span>
                <span style={{fontSize: 21, fontFamily: FONT_MONO, color: NORDIC.subInk}}>Lean v4</span>
              </div>
            </div>

            <div
              style={{
                flex: 1,
                backgroundColor: NORDIC.card,
                border: `1px solid ${NORDIC.border}`,
                boxShadow: NORDIC.shadow,
                borderRadius: 8,
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                transform: `translateY(${cardLiftY.toFixed(1)}px)`,
              }}
            >
              <div
                style={{
                  padding: '12px 22px',
                  borderBottom: `1px solid ${NORDIC.borderLight}`,
                  backgroundColor: NORDIC.cardSoft,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span style={{fontSize: 20, fontWeight: 600, color: NORDIC.subInk}}>公开仓库更新日志原页</span>
                <span
                  style={{
                    fontSize: 19,
                    fontWeight: 600,
                    fontFamily: FONT_MONO,
                    color: pTwelveSweep > 0.2 ? NORDIC.slate : NORDIC.muted,
                  }}
                >
                  {pTwelveSweep > 0.2 ? '12 new manuscripts' : 'history.md · 2026-12-12'}
                </span>
              </div>
              <div style={{position: 'relative', flex: 1, overflow: 'hidden', backgroundColor: '#FFFFFF', padding: '12px 18px'}}>
                {media.shotGithubHistory ? (
                  <div
                    style={{
                      position: 'relative',
                      width: '100%',
                      transform: `translateY(${imgShiftPct.toFixed(2)}%) scale(${earlyZoom.toFixed(4)})`,
                      transformOrigin: 'left top',
                    }}
                  >
                    <Img
                      src={staticFile(media.shotGithubHistory)}
                      style={{
                        width: '100%',
                        height: 'auto',
                        display: 'block',
                      }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        left: 0,
                        width: '44%',
                        top: '1.6%',
                        height: '4.6%',
                        backgroundColor: 'rgba(59, 91, 120, 0.20)',
                        borderLeft: `4px solid ${NORDIC.slate}`,
                        clipPath: `inset(0 ${dateRightClip.toFixed(1)}% 0 0)`,
                        opacity: earlyHighlightsFade,
                        pointerEvents: 'none',
                      }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        left: 0,
                        width: '62%',
                        top: '13.6%',
                        height: '4.2%',
                        backgroundColor: 'rgba(59, 91, 120, 0.22)',
                        borderLeft: `4px solid ${NORDIC.slate}`,
                        clipPath: `inset(0 ${twelveRightClip.toFixed(1)}% 0 0)`,
                        opacity: earlyHighlightsFade,
                        pointerEvents: 'none',
                      }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        left: 0,
                        right: 0,
                        top: '77.0%',
                        height: '4.2%',
                        backgroundColor: 'rgba(59, 91, 120, 0.14)',
                        borderLeft: `4px solid ${NORDIC.slate}`,
                        opacity: interpolate(pConj, [0.55, 1], [0, 1], {
                          extrapolateLeft: 'clamp',
                          extrapolateRight: 'clamp',
                        }),
                        pointerEvents: 'none',
                      }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        left: 0,
                        right: 0,
                        top: '89.2%',
                        height: '9.8%',
                        backgroundColor: 'rgba(59, 91, 120, 0.16)',
                        borderLeft: `4px solid ${NORDIC.slate}`,
                        opacity: interpolate(pConj, [0.45, 1], [0, 1], {
                          extrapolateLeft: 'clamp',
                          extrapolateRight: 'clamp',
                        }),
                        pointerEvents: 'none',
                      }}
                    />
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        )}
      </StageContainer>

      <NordicSubtitles cues={subtitles} isPortrait={isPortrait} highlightTone="slate" />
    </AbsoluteFill>
  );
};

/* ============================================================================
   P2 + P3 SHARED WORKBENCH — 单画布「同对象原地连续变形」数学核验状态机
   整个 23 秒核验流程在同一个纯白 1px 细线麻省理工核验工作台内原地演进：
   Phase 1 (P2): 192核云主机矩阵 -> 1,081模块 / 199,784行 Lean 代码进入 -> 断网沙盒闭合隔离
   Phase 2 (P3): 编译进度条 0->210s (零报错) -> 公共数学库 8 SAME 逐字节比对 ->
                 5条核心定理汇聚3条标准公理 -> 6套独立内核全绿 PASS
   ============================================================================ */
const VerificationWorkbench: React.FC<{
  isPortrait: boolean;
  stageMode: 'p2' | 'p3';
  p192: number;
  p200k: number;
  pSandbox: number;
  pBuild: number;
  pZero: number;
  pBytes: number;
  pAxioms: number;
  pKernels: number;
}> = ({
  isPortrait,
  stageMode,
  p192,
  p200k,
  pSandbox,
  pBuild,
  pZero,
  pBytes,
  pAxioms,
  pKernels,
}) => {
  // Determine which step has active spotlight (dim non-focused bands cleanly)
  const inP3 = stageMode === 'p3';
  const focusStep = !inP3
    ? pSandbox > 0.25
      ? 'sandbox'
      : p200k > 0.25
        ? 'scale'
        : 'cores'
    : pKernels > 0.2
      ? 'kernels'
      : pAxioms > 0.2
        ? 'axioms'
        : pBytes > 0.2
          ? 'bytes'
          : 'build';

  // D3 linear scale for 199,784 lines & 210s compilation progress
  const scaleLines = d3.scaleLinear().domain([0, 199784]).range([0, 100]);
  const animLines = Math.round(interpolate(inP3 ? 1 : p200k, [0, 1], [0, 199784]));
  const animMods = Math.round(interpolate(inP3 ? 1 : p200k, [0, 1], [0, 1081]));
  const animSec = Math.round(interpolate(pBuild, [0, 1], [0, 210]));
  const buildPct = interpolate(pBuild, [0, 1], [0, 100]);

  // 192-core grid (16 x 12) smoothly morphing into compact header strip once code loads
  const coreCompact = inP3 ? 1 : p200k;
  const activeCores = Math.round(interpolate(inP3 ? 1 : p192, [0, 1], [24, 192]));

  const coreCells = Array.from({length: 192}, (_, i) => i);
  const pkgDirs = [
    'mathlib',
    'batteries',
    'aesop',
    'Qq',
    'ProofWidgets',
    'importGraph',
    'LeanSearchClient',
    'plausible',
  ];
  const theorems = ['RH', 'GRH', 'ERH', 'Hecke', 'Artin'];
  const axioms = ['propext', 'Classical.choice', 'Quot.sound'];
  const kernels = [
    {name: 'leanchecker', sub: '默认内核'},
    {name: 'lean4lean', sub: '独立内核'},
    {name: 'con-leche', sub: '跨版本复核'},
    {name: 'con-ron', sub: '外部内核'},
    {name: 'nanoda', sub: '强制启用'},
    {name: 'paranoid', sub: '严格内核'},
  ];

  // Outer sandbox border morphs cleanly into place when pSandbox rises
  const sandboxActive = inP3 ? 1 : pSandbox;

  return (
    <div
      style={{
        flex: 1,
        minHeight: 0,
        backgroundColor: NORDIC.card,
        border: sandboxActive > 0.15
          ? `2px solid ${pZero > 0.4 && inP3 ? NORDIC.moss : NORDIC.slate}`
          : `1px solid ${NORDIC.border}`,
        boxShadow: NORDIC.shadow,
        borderRadius: 10,
        padding: isPortrait ? '22px 24px' : '22px 28px',
        display: 'flex',
        flexDirection: 'column',
        gap: isPortrait ? 18 : 16,
        boxSizing: 'border-box',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Persistent Top Workbench Spec Bar (never hard-cuts across P2 -> P3) */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingBottom: 14,
          borderBottom: `1px solid ${NORDIC.borderLight}`,
          flexShrink: 0,
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
          <span style={{fontSize: isPortrait ? 26 : 25, fontWeight: 700, color: NORDIC.ink}}>
            麻省理工独立核验沙盒
          </span>
          <span
            style={{
              fontSize: isPortrait ? 19 : 18,
              fontFamily: FONT_MONO,
              color: NORDIC.slate,
              backgroundColor: NORDIC.slateSoft,
              border: `1px solid ${NORDIC.slateLine}`,
              borderRadius: 4,
              padding: '3px 10px',
            }}
          >
            192-core EPYC 9R45
          </span>
        </div>

        {/* Network Offline Sandbox Badge morphing in at tSandbox */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '5px 12px',
            borderRadius: 4,
            backgroundColor: sandboxActive > 0.2 ? NORDIC.slateSoft : NORDIC.cardSoft,
            border: `1px solid ${sandboxActive > 0.2 ? NORDIC.slateLine : NORDIC.border}`,
            opacity: interpolate(sandboxActive, [0, 1], [0.35, 1]),
          }}
        >
          <svg width="16" height="16" viewBox="0 0 16 16">
            <circle cx="8" cy="8" r="5.5" fill="none" stroke={NORDIC.slate} strokeWidth="1.4" />
            {sandboxActive > 0.35 ? (
              <line x1="3" y1="13" x2="13" y2="3" stroke={NORDIC.amber} strokeWidth="1.8" />
            ) : null}
          </svg>
          <span
            style={{
              fontSize: isPortrait ? 19 : 18,
              fontWeight: 600,
              color: sandboxActive > 0.2 ? NORDIC.slate : NORDIC.muted,
            }}
          >
            {sandboxActive > 0.35 ? '断网沙盒隔离' : '沙盒准备中'}
          </span>
        </div>
      </div>

      {/* ====================================================================
          PHASE P2 INTERIOR: 192-core Matrix -> Code Scale Bar -> Sandbox Lock
         ==================================================================== */}
      {!inP3 ? (
        <div style={{flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 18, minHeight: 0}}>
          {/* 192-Core Matrix (Full focus in Step 1, compacts smoothly in Step 2-3) */}
          <div
            style={{
              backgroundColor: NORDIC.cardSoft,
              border: `1px solid ${focusStep === 'cores' ? NORDIC.slateLine : NORDIC.borderLight}`,
              borderRadius: 8,
              padding: isPortrait ? '18px 20px' : '16px 22px',
              opacity: focusStep === 'cores' ? 1 : 0.62,
            }}
          >
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 14}}>
              <div>
                <span style={{fontSize: isPortrait ? 44 : 42, fontWeight: 800, fontFamily: FONT_MONO, color: NORDIC.slate}}>
                  {activeCores}
                </span>
                <span style={{fontSize: isPortrait ? 24 : 23, fontWeight: 700, color: NORDIC.ink, marginLeft: 8}}>
                  核云主机并行计算
                </span>
              </div>
              <span style={{fontSize: 19, fontFamily: FONT_MONO, color: NORDIC.subInk}}>
                AMD EPYC 9R45 · AWS
              </span>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(24, 1fr)',
                gap: isPortrait ? 5 : 4,
              }}
            >
              {coreCells.map((idx) => {
                const lit = idx < activeCores;
                return (
                  <div
                    key={idx}
                    style={{
                      height: interpolate(coreCompact, [0, 1], [isPortrait ? 22 : 16, isPortrait ? 13 : 10]),
                      borderRadius: 2,
                      backgroundColor: lit ? NORDIC.slate : '#E2E8EE',
                      opacity: lit ? 0.84 : 0.55,
                    }}
                  />
                );
              })}
            </div>
          </div>

          {/* Code Volume Stream (Morphs in smoothly at t200kLines) */}
          <div
            style={{
              backgroundColor: p200k > 0.15 ? NORDIC.card : NORDIC.cardSoft,
              border: `1px solid ${focusStep === 'scale' ? NORDIC.slate : NORDIC.border}`,
              borderRadius: 8,
              padding: isPortrait ? '22px 24px' : '18px 24px',
              opacity: interpolate(p200k, [0, 1], [0.22, focusStep === 'sandbox' ? 0.78 : 1]),
            }}
          >
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline'}}>
              <span style={{fontSize: isPortrait ? 23 : 22, fontWeight: 600, color: NORDIC.subInk}}>
                广义黎曼猜想形式化代码规模
              </span>
              <span style={{fontSize: 19, fontFamily: FONT_MONO, color: NORDIC.muted}}>
                Lean v4.34.1 · family 384
              </span>
            </div>

            <div style={{marginTop: 14, display: 'flex', alignItems: 'baseline', gap: 28, flexWrap: 'wrap'}}>
              <div>
                <span style={{fontSize: isPortrait ? 54 : 50, fontWeight: 800, fontFamily: FONT_MONO, color: NORDIC.ink}}>
                  {animLines.toLocaleString()}
                </span>
                <span style={{fontSize: 23, fontWeight: 600, color: NORDIC.subInk, marginLeft: 8}}>行 Lean 代码</span>
              </div>
              <div>
                <span style={{fontSize: isPortrait ? 40 : 38, fontWeight: 800, fontFamily: FONT_MONO, color: NORDIC.slate}}>
                  {animMods.toLocaleString()}
                </span>
                <span style={{fontSize: 22, fontWeight: 600, color: NORDIC.subInk, marginLeft: 8}}>个模块</span>
              </div>
            </div>

            {/* D3 Scaled Bar */}
            <div
              style={{
                marginTop: 16,
                height: 14,
                width: '100%',
                backgroundColor: NORDIC.bg,
                borderRadius: 3,
                overflow: 'hidden',
                border: `1px solid ${NORDIC.borderLight}`,
              }}
            >
              <div
                style={{
                  width: `${scaleLines(animLines).toFixed(1)}%`,
                  height: '100%',
                  backgroundColor: NORDIC.slate,
                }}
              />
            </div>
          </div>

          {/* Sandbox Cold-Start Execution Strip (Focus at tSandbox) */}
          <div
            style={{
              backgroundColor: sandboxActive > 0.25 ? NORDIC.slateSoft : NORDIC.cardSoft,
              border: `1.5px dashed ${sandboxActive > 0.25 ? NORDIC.slate : NORDIC.border}`,
              borderRadius: 8,
              padding: isPortrait ? '20px 24px' : '16px 24px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              opacity: interpolate(sandboxActive, [0, 1], [0.25, 1]),
            }}
          >
            <div>
              <div style={{fontSize: isPortrait ? 28 : 26, fontWeight: 700, color: NORDIC.ink}}>
                断网沙盒从头完整重跑
              </div>
              <div style={{marginTop: 6, fontSize: 21, color: NORDIC.subInk}}>
                源码树零外网访问 · 不信任任何预编译缓存
              </div>
            </div>
            <div
              style={{
                fontSize: 21,
                fontWeight: 700,
                fontFamily: FONT_MONO,
                color: NORDIC.slate,
                backgroundColor: NORDIC.card,
                border: `1px solid ${NORDIC.slateLine}`,
                borderRadius: 4,
                padding: '8px 16px',
                flexShrink: 0,
              }}
            >
              NO NETWORK
            </div>
          </div>
        </div>
      ) : (
        /* ==================================================================
           PHASE P3 INTERIOR: Seamless in-place morph inside SAME Workbench
           1) 210s Build & 0 errors  2) 8 SAME Mathlib byte check
           3) 5 Theorems -> 3 Axioms 4) 6 Independent Kernels PASS
           ================================================================== */
        <div style={{flex: 1, display: 'flex', flexDirection: 'column', gap: isPortrait ? 16 : 14, minHeight: 0}}>
          {/* Top Band: Same Code Bar morphs into 210s Compilation Meter */}
          <div
            style={{
              backgroundColor: focusStep === 'build' ? NORDIC.card : NORDIC.cardSoft,
              border: `1px solid ${focusStep === 'build' ? (pZero > 0.35 ? NORDIC.moss : NORDIC.slate) : NORDIC.borderLight}`,
              borderRadius: 8,
              padding: isPortrait ? '16px 20px' : '12px 20px',
              opacity: focusStep === 'build' ? 1 : 0.56,
              flexShrink: 0,
            }}
          >
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
              <div style={{display: 'flex', alignItems: 'baseline', gap: 14}}>
                <span style={{fontSize: isPortrait ? 24 : 22, fontWeight: 700, color: NORDIC.ink}}>
                  1,081 模块全量编译
                </span>
                <span
                  style={{
                    fontSize: isPortrait ? 32 : 28,
                    fontWeight: 800,
                    fontFamily: FONT_MONO,
                    color: pZero > 0.35 ? NORDIC.moss : NORDIC.slate,
                  }}
                >
                  {animSec} s
                </span>
                <span style={{fontSize: 19, color: NORDIC.subInk}}>3分半</span>
              </div>
              <span
                style={{
                  fontSize: 21,
                  fontWeight: 700,
                  fontFamily: FONT_MONO,
                  color: pZero > 0.35 ? NORDIC.moss : NORDIC.muted,
                  backgroundColor: pZero > 0.35 ? NORDIC.mossSoft : NORDIC.bg,
                  border: `1px solid ${pZero > 0.35 ? NORDIC.mossLine : NORDIC.border}`,
                  borderRadius: 4,
                  padding: '4px 12px',
                }}
              >
                {pZero > 0.35 ? '0 errors · 0 panics' : 'BUILDING'}
              </span>
            </div>

            <div
              style={{
                marginTop: 10,
                height: 10,
                width: '100%',
                backgroundColor: NORDIC.bg,
                borderRadius: 3,
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${buildPct.toFixed(1)}%`,
                  height: '100%',
                  backgroundColor: pZero > 0.35 ? NORDIC.moss : NORDIC.slate,
                }}
              />
            </div>
          </div>

          {/* Center Dynamic Stage: Morphs cleanly across Byte Check -> 3 Axioms -> 6 Kernels */}
          {isPortrait ? (
            <div style={{flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 18, minHeight: 0}}>
              {/* Band 2: Byte-Identical Mathlib (8 SAME) */}
              <div
                style={{
                  backgroundColor: focusStep === 'bytes' ? NORDIC.card : NORDIC.cardSoft,
                  border: `1px solid ${focusStep === 'bytes' ? NORDIC.moss : NORDIC.borderLight}`,
                  borderRadius: 8,
                  padding: '20px 20px',
                  opacity: interpolate(pBytes, [0, 1], [0.18, focusStep === 'bytes' ? 1 : 0.56]),
                  flexShrink: 0,
                }}
              >
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14}}>
                  <span style={{fontSize: 24, fontWeight: 700, color: NORDIC.ink}}>
                    公共数学库逐字节核对
                  </span>
                  <span style={{fontSize: 20, fontWeight: 700, fontFamily: FONT_MONO, color: NORDIC.moss}}>
                    {pBytes > 0.45 ? '8 SAME · 逐字节一致' : 'Mathlib d13f23b7'}
                  </span>
                </div>
                <div style={{display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10}}>
                  {pkgDirs.map((dir, i) => {
                    const checked = pBytes > 0.18 + i * 0.08;
                    return (
                      <div
                        key={dir}
                        style={{
                          padding: '9px 10px',
                          borderRadius: 4,
                          backgroundColor: checked ? NORDIC.mossSoft : NORDIC.bg,
                          border: `1px solid ${checked ? NORDIC.mossLine : NORDIC.borderLight}`,
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          fontSize: 16,
                          fontFamily: FONT_MONO,
                          color: checked ? NORDIC.moss : NORDIC.muted,
                        }}
                      >
                        <span style={{overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'}}>{dir}</span>
                        <span style={{fontWeight: 700}}>{checked ? '=' : '·'}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Band 3: 5 Theorems -> 3 Standard Axioms (SVG converge paths with evolvePath) */}
              <div
                style={{
                  backgroundColor: focusStep === 'axioms' ? NORDIC.card : NORDIC.cardSoft,
                  border: `1px solid ${focusStep === 'axioms' ? NORDIC.slate : NORDIC.borderLight}`,
                  borderRadius: 8,
                  padding: '20px 20px',
                  opacity: interpolate(pAxioms, [0, 1], [0.16, focusStep === 'axioms' ? 1 : 0.56]),
                  flexShrink: 0,
                }}
              >
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14}}>
                  <span style={{fontSize: 24, fontWeight: 700, color: NORDIC.ink}}>
                    五条核心定理公理溯源
                  </span>
                  <span style={{fontSize: 20, fontWeight: 700, color: NORDIC.slate}}>
                    仅依赖 3 条基础公理
                  </span>
                </div>

                {/* 5 theorem pills */}
                <div style={{display: 'flex', justifyContent: 'space-between', gap: 10}}>
                  {theorems.map((th) => (
                    <div
                      key={th}
                      style={{
                        flex: 1,
                        textAlign: 'center',
                        padding: '9px 4px',
                        borderRadius: 4,
                        backgroundColor: NORDIC.slateSoft,
                        border: `1px solid ${NORDIC.slateLine}`,
                        fontSize: 19,
                        fontWeight: 700,
                        fontFamily: FONT_MONO,
                        color: NORDIC.slate,
                      }}
                    >
                      {th}
                    </div>
                  ))}
                </div>

                {/* Converging Bezier lines */}
                <svg width="100%" height="78" viewBox="0 0 750 78" style={{display: 'block', margin: '6px 0'}}>
                  {[75, 225, 375, 525, 675].map((sx, idx) => {
                    const tx = idx < 2 ? 130 : idx === 2 ? 375 : 620;
                    const d = `M ${sx} 2 C ${sx} 40, ${tx} 38, ${tx} 76`;
                    const ev = safeEvolve(pAxioms, d);
                    return (
                      <path
                        key={sx}
                        d={d}
                        fill="none"
                        stroke={NORDIC.slate}
                        strokeWidth="2.2"
                        strokeDasharray={ev.strokeDasharray}
                        strokeDashoffset={ev.strokeDashoffset}
                        opacity={0.78}
                      />
                    );
                  })}
                </svg>

                {/* 3 Standard Axioms */}
                <div style={{display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10}}>
                  {axioms.map((ax) => (
                    <div
                      key={ax}
                      style={{
                        textAlign: 'center',
                        padding: '10px 6px',
                        borderRadius: 4,
                        backgroundColor: pAxioms > 0.45 ? NORDIC.mossSoft : NORDIC.bg,
                        border: `1px solid ${pAxioms > 0.45 ? NORDIC.mossLine : NORDIC.border}`,
                        fontSize: 19,
                        fontWeight: 700,
                        fontFamily: FONT_MONO,
                        color: pAxioms > 0.45 ? NORDIC.moss : NORDIC.subInk,
                      }}
                    >
                      {ax}
                    </div>
                  ))}
                </div>
              </div>

              {/* Band 4: 6 Independent Kernels All PASS — Compact tight vertical rhythm (ZERO empty white void) */}
              <div
                style={{
                  backgroundColor: focusStep === 'kernels' ? NORDIC.card : NORDIC.cardSoft,
                  border: `1px solid ${focusStep === 'kernels' ? NORDIC.moss : NORDIC.borderLight}`,
                  borderRadius: 8,
                  padding: '20px 20px',
                  opacity: interpolate(pKernels, [0, 1], [0.16, 1]),
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'flex-start',
                  gap: 14,
                  flexShrink: 0,
                }}
              >
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                  <span style={{fontSize: 24, fontWeight: 700, color: NORDIC.ink}}>
                    多套独立内核交叉复核
                  </span>
                  <span
                    style={{
                      fontSize: 20,
                      fontWeight: 700,
                      fontFamily: FONT_MONO,
                      color: NORDIC.moss,
                      backgroundColor: NORDIC.mossSoft,
                      border: `1px solid ${NORDIC.mossLine}`,
                      borderRadius: 4,
                      padding: '4px 12px',
                    }}
                  >
                    all pass
                  </span>
                </div>

                <div style={{display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12}}>
                  {kernels.map((k, idx) => {
                    const ok = pKernels > 0.12 + idx * 0.11;
                    return (
                      <div
                        key={k.name}
                        style={{
                          padding: '16px 14px',
                          borderRadius: 6,
                          backgroundColor: ok ? NORDIC.mossSoft : NORDIC.bg,
                          border: `1px solid ${ok ? NORDIC.mossLine : NORDIC.borderLight}`,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 8,
                        }}
                      >
                        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                          <span style={{fontSize: 19, fontWeight: 700, fontFamily: FONT_MONO, color: NORDIC.ink}}>
                            {k.name}
                          </span>
                          <span style={{fontSize: 17, fontWeight: 800, fontFamily: FONT_MONO, color: ok ? NORDIC.moss : NORDIC.muted}}>
                            {ok ? 'PASS' : '...'}
                          </span>
                        </div>
                        <span style={{fontSize: 17, color: NORDIC.subInk}}>{k.sub}</span>
                      </div>
                    );
                  })}
                </div>

                {/* Tight verified comparator summary line grounded in MIT source page */}
                <div
                  style={{
                    padding: '12px 16px',
                    borderRadius: 6,
                    backgroundColor: pKernels > 0.72 ? NORDIC.mossSoft : NORDIC.bg,
                    border: `1px solid ${pKernels > 0.72 ? NORDIC.mossLine : NORDIC.borderLight}`,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span style={{fontSize: 19, fontWeight: 600, color: NORDIC.ink}}>
                    全量模块复核 · 2,008 / 2,008 accepted
                  </span>
                  <span style={{fontSize: 18, fontWeight: 700, fontFamily: FONT_MONO, color: NORDIC.moss}}>
                    Your solution is okay!
                  </span>
                </div>
              </div>
            </div>
          ) : (
            /* 16:9 Landscape Grid for P3 inside the SAME Workbench */
            <div style={{flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18, minHeight: 0}}>
              <div style={{display: 'flex', flexDirection: 'column', gap: 16, minHeight: 0}}>
                {/* Byte Check */}
                <div
                  style={{
                    flex: 1,
                    backgroundColor: focusStep === 'bytes' ? NORDIC.card : NORDIC.cardSoft,
                    border: `1px solid ${focusStep === 'bytes' ? NORDIC.moss : NORDIC.borderLight}`,
                    borderRadius: 8,
                    padding: '16px 20px',
                    opacity: interpolate(pBytes, [0, 1], [0.18, focusStep === 'bytes' ? 1 : 0.56]),
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                    <span style={{fontSize: 24, fontWeight: 700, color: NORDIC.ink}}>公共数学库逐字节核对</span>
                    <span style={{fontSize: 20, fontWeight: 700, fontFamily: FONT_MONO, color: NORDIC.moss}}>
                      8 SAME
                    </span>
                  </div>
                  <div style={{display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginTop: 10}}>
                    {pkgDirs.map((dir, i) => {
                      const checked = pBytes > 0.18 + i * 0.08;
                      return (
                        <div
                          key={dir}
                          style={{
                            padding: '8px 8px',
                            borderRadius: 4,
                            backgroundColor: checked ? NORDIC.mossSoft : NORDIC.bg,
                            border: `1px solid ${checked ? NORDIC.mossLine : NORDIC.borderLight}`,
                            fontSize: 16,
                            fontFamily: FONT_MONO,
                            color: checked ? NORDIC.moss : NORDIC.muted,
                            textAlign: 'center',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {dir}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 5 Theorems -> 3 Axioms */}
                <div
                  style={{
                    flex: 1.15,
                    backgroundColor: focusStep === 'axioms' ? NORDIC.card : NORDIC.cardSoft,
                    border: `1px solid ${focusStep === 'axioms' ? NORDIC.slate : NORDIC.borderLight}`,
                    borderRadius: 8,
                    padding: '16px 20px',
                    opacity: interpolate(pAxioms, [0, 1], [0.16, focusStep === 'axioms' ? 1 : 0.56]),
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                    <span style={{fontSize: 24, fontWeight: 700, color: NORDIC.ink}}>五条核心定理公理溯源</span>
                    <span style={{fontSize: 20, fontWeight: 700, color: NORDIC.slate}}>仅 3 条基础公理</span>
                  </div>
                  <div style={{display: 'flex', gap: 8}}>
                    {theorems.map((th) => (
                      <div
                        key={th}
                        style={{
                          flex: 1,
                          textAlign: 'center',
                          padding: '6px 4px',
                          borderRadius: 4,
                          backgroundColor: NORDIC.slateSoft,
                          border: `1px solid ${NORDIC.slateLine}`,
                          fontSize: 18,
                          fontWeight: 700,
                          fontFamily: FONT_MONO,
                          color: NORDIC.slate,
                        }}
                      >
                        {th}
                      </div>
                    ))}
                  </div>
                  <svg width="100%" height="52" viewBox="0 0 750 52" style={{display: 'block'}}>
                    {[75, 225, 375, 525, 675].map((sx, idx) => {
                      const tx = idx < 2 ? 130 : idx === 2 ? 375 : 620;
                      const d = `M ${sx} 2 C ${sx} 26, ${tx} 26, ${tx} 50`;
                      const ev = safeEvolve(pAxioms, d);
                      return (
                        <path
                          key={sx}
                          d={d}
                          fill="none"
                          stroke={NORDIC.slate}
                          strokeWidth="2"
                          strokeDasharray={ev.strokeDasharray}
                          strokeDashoffset={ev.strokeDashoffset}
                          opacity={0.75}
                        />
                      );
                    })}
                  </svg>
                  <div style={{display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10}}>
                    {axioms.map((ax) => (
                      <div
                        key={ax}
                        style={{
                          textAlign: 'center',
                          padding: '8px 6px',
                          borderRadius: 4,
                          backgroundColor: pAxioms > 0.45 ? NORDIC.mossSoft : NORDIC.bg,
                          border: `1px solid ${pAxioms > 0.45 ? NORDIC.mossLine : NORDIC.border}`,
                          fontSize: 18,
                          fontWeight: 700,
                          fontFamily: FONT_MONO,
                          color: pAxioms > 0.45 ? NORDIC.moss : NORDIC.subInk,
                        }}
                      >
                        {ax}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Column: 6 Independent Kernels */}
              <div
                style={{
                  backgroundColor: focusStep === 'kernels' ? NORDIC.card : NORDIC.cardSoft,
                  border: `1px solid ${focusStep === 'kernels' ? NORDIC.moss : NORDIC.borderLight}`,
                  borderRadius: 8,
                  padding: '18px 22px',
                  opacity: interpolate(pKernels, [0, 1], [0.16, 1]),
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                  <span style={{fontSize: 25, fontWeight: 700, color: NORDIC.ink}}>多套独立内核交叉复核</span>
                  <span
                    style={{
                      fontSize: 21,
                      fontWeight: 700,
                      fontFamily: FONT_MONO,
                      color: NORDIC.moss,
                      backgroundColor: NORDIC.mossSoft,
                      border: `1px solid ${NORDIC.mossLine}`,
                      borderRadius: 4,
                      padding: '4px 12px',
                    }}
                  >
                    Current state: all pass
                  </span>
                </div>

                <div style={{display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 14, flex: 1, marginTop: 16}}>
                  {kernels.map((k, idx) => {
                    const ok = pKernels > 0.12 + idx * 0.11;
                    return (
                      <div
                        key={k.name}
                        style={{
                          padding: '16px 18px',
                          borderRadius: 6,
                          backgroundColor: ok ? NORDIC.mossSoft : NORDIC.bg,
                          border: `1px solid ${ok ? NORDIC.mossLine : NORDIC.borderLight}`,
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                        }}
                      >
                        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                          <span style={{fontSize: 21, fontWeight: 700, fontFamily: FONT_MONO, color: NORDIC.ink}}>
                            {k.name}
                          </span>
                          <span style={{fontSize: 19, fontWeight: 800, fontFamily: FONT_MONO, color: ok ? NORDIC.moss : NORDIC.muted}}>
                            {ok ? 'PASS' : '...'}
                          </span>
                        </div>
                        <span style={{fontSize: 18, color: NORDIC.subInk}}>{k.sub}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const SceneP2: React.FC<{
  isPortrait: boolean;
  timing: RiemannMitTiming['p2'];
  subtitles: V3SubtitleCue[];
}> = ({isPortrait, timing, subtitles}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS, color: NORDIC.ink}}>
      <NordicSurfaceBg />
      <StageContainer isPortrait={isPortrait}>
        <SceneEyebrow
          label="独立复现 · 环境与规模"
          rightMeta="Andrew Sutherland · MIT"
          accent={NORDIC.slate}
          isPortrait={isPortrait}
        />
        <VerificationWorkbench
          isPortrait={isPortrait}
          stageMode="p2"
          p192={easeCalm(t, timing.t192Cores, 0.9)}
          p200k={easeGlide(t, timing.t200kLines, 0.95)}
          pSandbox={easeCalm(t, timing.tSandbox, 0.6)}
          pBuild={0}
          pZero={0}
          pBytes={0}
          pAxioms={0}
          pKernels={0}
        />
      </StageContainer>
      <NordicSubtitles cues={subtitles} isPortrait={isPortrait} highlightTone="slate" />
    </AbsoluteFill>
  );
};

const SceneP3: React.FC<{
  isPortrait: boolean;
  timing: RiemannMitTiming['p3'];
  subtitles: V3SubtitleCue[];
}> = ({isPortrait, timing, subtitles}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS, color: NORDIC.ink}}>
      <NordicSurfaceBg />
      <StageContainer isPortrait={isPortrait}>
        <SceneEyebrow
          label="独立复现 · 校验结果"
          rightMeta="math.mit.edu/~drew/erh/"
          accent={NORDIC.moss}
          isPortrait={isPortrait}
        />
        <VerificationWorkbench
          isPortrait={isPortrait}
          stageMode="p3"
          p192={1}
          p200k={1}
          pSandbox={1}
          pBuild={easeGlide(t, timing.tBuild210s, 1.35)}
          pZero={easeCalm(t, timing.tZeroErrors, 0.45)}
          pBytes={easeCalm(t, timing.tByteIdentical, 0.9)}
          pAxioms={easeGlide(t, timing.tThreeAxioms, 1.0)}
          pKernels={easeCalm(t, timing.tKernelsPass, 1.0)}
        />
      </StageContainer>
      <NordicSubtitles cues={subtitles} isPortrait={isPortrait} highlightTone="moss" />
    </AbsoluteFill>
  );
};

/* ============================================================================
   P4: 边界说明段 — MIT 原网页实拍截图推进高亮页首声明 + 冷静双栏边界对照
   左侧：代码内逻辑推理（苔绿通过） ｜ 右侧：原版猜想定义与手稿（暗琥珀另算）
   ============================================================================ */
const SceneP4: React.FC<{
  isPortrait: boolean;
  timing: RiemannMitTiming['p4'];
  media: RiemannMitMedia;
  subtitles: V3SubtitleCue[];
}> = ({isPortrait, timing, media, subtitles}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const pChallenge = easeCalm(t, timing.tChallengeOnly, 0.6);
  const pLogic = easeGlide(t, timing.tLogicOk, 0.7);
  const pSep = easeGlide(t, timing.tSeparateQuestion, 0.75);
  const pNot = easeCalm(t, timing.tNotSettled, 0.5);

  // OCR-safe viewport pan: naturally starts below the top "Claude Code" line (-22.6%) and glides calmly to -26.5%
  const shotPanPct = interpolate(pChallenge, [0, 1], [-22.6, isPortrait ? -26.8 : -25.0]);
  const hlRightClip1 = (1 - easeGlide(t, timing.tChallengeOnly, 0.55)) * 100;
  const hlRightClip2 = (1 - easeGlide(t, timing.tChallengeOnly + 0.35, 0.75)) * 100;

  const leftOpacity = pSep > 0.35 ? interpolate(pSep, [0.35, 1], [1, 0.52]) : interpolate(pLogic, [0, 1], [0.22, 1]);
  const rightOpacity = interpolate(pSep, [0, 1], [0.24, 1]);

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS, color: NORDIC.ink}}>
      <NordicSurfaceBg />
      <StageContainer isPortrait={isPortrait}>
        <SceneEyebrow
          label="核验边界声明"
          rightMeta="MIT 核验页页首原文"
          accent={NORDIC.amber}
          isPortrait={isPortrait}
        />

        {isPortrait ? (
          <div style={{flex: 1, display: 'flex', flexDirection: 'column', gap: 18, minHeight: 0}}>
            {/* Top: Real MIT Page Screenshot focusing strictly on the core boundary clause (OCR-clean viewport) */}
            <div
              style={{
                flex: interpolate(pLogic, [0, 1], [1.45, 0.96]),
                minHeight: 400,
                backgroundColor: NORDIC.card,
                border: `1px solid ${pChallenge > 0.25 && pSep < 0.4 ? NORDIC.amber : NORDIC.border}`,
                boxShadow: NORDIC.shadow,
                borderRadius: 8,
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div
                style={{
                  padding: '10px 18px',
                  borderBottom: `1px solid ${NORDIC.borderLight}`,
                  backgroundColor: NORDIC.cardSoft,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexShrink: 0,
                }}
              >
                <span style={{fontSize: 19, fontWeight: 600, color: NORDIC.subInk}}>MIT 核验页原页实录</span>
                <span style={{fontSize: 18, fontFamily: FONT_MONO, color: NORDIC.amber}}>boundary note</span>
              </div>

              <div style={{position: 'relative', flex: 1, overflow: 'hidden', backgroundColor: '#F7F9FB', padding: '8px 12px'}}>
                {media.shotMitTop ? (
                  <div
                    style={{
                      position: 'relative',
                      width: '100%',
                      transform: `translateY(${shotPanPct.toFixed(2)}%)`,
                    }}
                  >
                    <Img
                      src={staticFile(media.shotMitTop)}
                      style={{
                        width: '100%',
                        height: 'auto',
                        display: 'block',
                        opacity: interpolate(pSep, [0, 1], [1, 0.90]),
                      }}
                    />
                    {/* Precise split highlight over ONLY: "whether they say what the / papers claim is a separate question, not settled by these checks." */}
                    <div
                      style={{
                        position: 'absolute',
                        left: '68.6%',
                        right: '1.5%',
                        top: '36.8%',
                        height: '3.5%',
                        backgroundColor: 'rgba(138, 90, 43, 0.20)',
                        borderLeft: `3px solid ${NORDIC.amber}`,
                        clipPath: `inset(0 ${hlRightClip1.toFixed(1)}% 0 0)`,
                        pointerEvents: 'none',
                      }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        left: '1.2%',
                        width: '57.2%',
                        top: '40.4%',
                        height: '3.8%',
                        backgroundColor: 'rgba(138, 90, 43, 0.20)',
                        borderLeft: `3px solid ${NORDIC.amber}`,
                        clipPath: `inset(0 ${hlRightClip2.toFixed(1)}% 0 0)`,
                        pointerEvents: 'none',
                      }}
                    />
                  </div>
                ) : null}
              </div>
            </div>

            {/* Bottom: Restrained Two-Column Boundary Split */}
            <div style={{flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, minHeight: 0}}>
              {/* Left Column: Formal Code Logic Verified */}
              <div
                style={{
                  backgroundColor: NORDIC.card,
                  border: `1px solid ${pLogic > 0.25 && pSep < 0.4 ? NORDIC.moss : NORDIC.border}`,
                  borderTop: `4px solid ${NORDIC.moss}`,
                  boxShadow: NORDIC.shadow,
                  borderRadius: 8,
                  padding: '22px 22px',
                  opacity: leftOpacity,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <div style={{fontSize: 19, fontWeight: 600, color: NORDIC.moss, letterSpacing: '0.03em'}}>
                    机器已覆盖范围
                  </div>
                  <div style={{marginTop: 12, fontSize: 32, fontWeight: 800, lineHeight: 1.25, color: NORDIC.ink}}>
                    代码内逻辑推理
                  </div>
                  <div style={{marginTop: 14, fontSize: 22, lineHeight: 1.55, color: NORDIC.subInk}}>
                    针对实验室提交的题目文件，确认代码里的每一步推导无误
                  </div>
                </div>
                <div
                  style={{
                    padding: '10px 14px',
                    borderRadius: 6,
                    backgroundColor: NORDIC.mossSoft,
                    border: `1px solid ${NORDIC.mossLine}`,
                    fontSize: 22,
                    fontWeight: 700,
                    color: NORDIC.moss,
                    textAlign: 'center',
                  }}
                >
                  机器核验通过
                </div>
              </div>

              {/* Right Column: Mathematical Statement & Paper Equivalence Unsettled */}
              <div
                style={{
                  backgroundColor: NORDIC.card,
                  border: `1px solid ${pSep > 0.35 ? NORDIC.amber : NORDIC.border}`,
                  borderTop: `4px solid ${NORDIC.amber}`,
                  boxShadow: NORDIC.shadow,
                  borderRadius: 8,
                  padding: '22px 22px',
                  opacity: rightOpacity,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <div style={{fontSize: 19, fontWeight: 600, color: NORDIC.amber, letterSpacing: '0.03em'}}>
                    核验管不到范围
                  </div>
                  <div style={{marginTop: 12, fontSize: 32, fontWeight: 800, lineHeight: 1.25, color: NORDIC.ink}}>
                    猜想定义与手稿
                  </div>
                  <div style={{marginTop: 14, fontSize: 22, lineHeight: 1.55, color: NORDIC.subInk}}>
                    代码里的定义与手稿声称的数学猜想是不是一回事
                  </div>
                </div>
                <div
                  style={{
                    padding: '10px 14px',
                    borderRadius: 6,
                    backgroundColor: pNot > 0.25 ? NORDIC.amberSoft : NORDIC.cardSoft,
                    border: `1px solid ${pNot > 0.25 ? NORDIC.amberLine : NORDIC.border}`,
                    fontSize: 22,
                    fontWeight: 700,
                    color: NORDIC.amber,
                    textAlign: 'center',
                  }}
                >
                  机器管不到 · 需另算
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* 16:9 Landscape: Left MIT Real Page / Right Two-Tier Boundary Contrast */
          <div style={{flex: 1, display: 'flex', gap: 32, minHeight: 0}}>
            <div
              style={{
                width: '54%',
                backgroundColor: NORDIC.card,
                border: `1px solid ${pChallenge > 0.25 && pSep < 0.4 ? NORDIC.amber : NORDIC.border}`,
                boxShadow: NORDIC.shadow,
                borderRadius: 8,
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div
                style={{
                  padding: '12px 20px',
                  borderBottom: `1px solid ${NORDIC.borderLight}`,
                  backgroundColor: NORDIC.cardSoft,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span style={{fontSize: 20, fontWeight: 600, color: NORDIC.subInk}}>MIT 核验页页首原页实录</span>
                <span style={{fontSize: 19, fontFamily: FONT_MONO, color: NORDIC.amber}}>separate question</span>
              </div>
              <div style={{position: 'relative', flex: 1, overflow: 'hidden', backgroundColor: '#F7F9FB', padding: '10px 16px'}}>
                {media.shotMitTop ? (
                  <div
                    style={{
                      position: 'relative',
                      width: '100%',
                      transform: `translateY(${shotPanPct.toFixed(2)}%)`,
                    }}
                  >
                    <Img
                      src={staticFile(media.shotMitTop)}
                      style={{
                        width: '100%',
                        height: 'auto',
                        display: 'block',
                      }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        left: '68.6%',
                        right: '1.5%',
                        top: '36.8%',
                        height: '3.5%',
                        backgroundColor: 'rgba(138, 90, 43, 0.20)',
                        borderLeft: `3px solid ${NORDIC.amber}`,
                        clipPath: `inset(0 ${hlRightClip1.toFixed(1)}% 0 0)`,
                        pointerEvents: 'none',
                      }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        left: '1.2%',
                        width: '57.2%',
                        top: '40.4%',
                        height: '3.8%',
                        backgroundColor: 'rgba(138, 90, 43, 0.20)',
                        borderLeft: `3px solid ${NORDIC.amber}`,
                        clipPath: `inset(0 ${hlRightClip2.toFixed(1)}% 0 0)`,
                        pointerEvents: 'none',
                      }}
                    />
                  </div>
                ) : null}
              </div>
            </div>

            <div style={{flex: 1, display: 'flex', flexDirection: 'column', gap: 22, minHeight: 0}}>
              <div
                style={{
                  flex: 1,
                  backgroundColor: NORDIC.card,
                  border: `1px solid ${pLogic > 0.25 && pSep < 0.4 ? NORDIC.moss : NORDIC.border}`,
                  borderLeft: `5px solid ${NORDIC.moss}`,
                  boxShadow: NORDIC.shadow,
                  borderRadius: 8,
                  padding: '26px 30px',
                  opacity: leftOpacity,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                    <span style={{fontSize: 20, fontWeight: 600, color: NORDIC.moss}}>机器已覆盖范围</span>
                    <span
                      style={{
                        padding: '5px 14px',
                        borderRadius: 4,
                        backgroundColor: NORDIC.mossSoft,
                        border: `1px solid ${NORDIC.mossLine}`,
                        fontSize: 20,
                        fontWeight: 700,
                        color: NORDIC.moss,
                      }}
                    >
                      机器核验通过
                    </span>
                  </div>
                  <div style={{marginTop: 14, fontSize: 36, fontWeight: 800, color: NORDIC.ink}}>
                    代码内逻辑推理
                  </div>
                  <div style={{marginTop: 10, fontSize: 23, lineHeight: 1.5, color: NORDIC.subInk}}>
                    针对提交的题目文件，确认形式化逻辑步骤无误、无额外公理
                  </div>
                </div>
              </div>

              <div
                style={{
                  flex: 1,
                  backgroundColor: NORDIC.card,
                  border: `1px solid ${pSep > 0.35 ? NORDIC.amber : NORDIC.border}`,
                  borderLeft: `5px solid ${NORDIC.amber}`,
                  boxShadow: NORDIC.shadow,
                  borderRadius: 8,
                  padding: '26px 30px',
                  opacity: rightOpacity,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                    <span style={{fontSize: 20, fontWeight: 600, color: NORDIC.amber}}>核验管不到范围</span>
                    <span
                      style={{
                        padding: '5px 14px',
                        borderRadius: 4,
                        backgroundColor: pNot > 0.25 ? NORDIC.amberSoft : NORDIC.cardSoft,
                        border: `1px solid ${pNot > 0.25 ? NORDIC.amberLine : NORDIC.border}`,
                        fontSize: 20,
                        fontWeight: 700,
                        color: NORDIC.amber,
                      }}
                    >
                      机器管不到 · 需另算
                    </span>
                  </div>
                  <div style={{marginTop: 14, fontSize: 36, fontWeight: 800, color: NORDIC.ink}}>
                    原版猜想定义与手稿
                  </div>
                  <div style={{marginTop: 10, fontSize: 23, lineHeight: 1.5, color: NORDIC.subInk}}>
                    代码定义与手稿声称的数学猜想是不是一回事，仍需数学界另行判定
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </StageContainer>
      <NordicSubtitles cues={subtitles} isPortrait={isPortrait} highlightTone="amber" />
    </AbsoluteFill>
  );
};

/* ============================================================================
   P5: 仓库 README "raw research data" 实拍截图 + 克制收束与个人品牌尾卡
   ============================================================================ */
const SceneP5: React.FC<{
  isPortrait: boolean;
  timing: RiemannMitTiming['p5'];
  media: RiemannMitMedia;
  subtitles: V3SubtitleCue[];
  durationInFrames: number;
}> = ({isPortrait, timing, media, subtitles, durationInFrames}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const pRaw = easeCalm(t, timing.tRawData, 0.55);
  const pNotPaper = easeCalm(t, timing.tNotPaper, 0.45);
  const pPublic = easeGlide(t, timing.tPublicNow, 0.75);
  const pPeer = easeCalm(t, timing.tPeerReview, 0.6);

  // Smoothly cross-dissolve from README screenshot focus into the serene archive closing card at tPublicNow
  const readmeOpacity = interpolate(pPublic, [0, 0.75], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const closeOpacity = interpolate(pPublic, [0.25, 1], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS, color: NORDIC.ink}}>
      <ArchiveBackdrop
        stillMode={media.stillMode}
        videoSrc={media.backdropVideo}
        videoFrames={media.backdropFrames}
        stillSrc={media.heroStill}
        durationInFrames={durationInFrames}
        veilOpacity={interpolate(pPublic, [0, 1], [0.90, 0.80])}
        objectPosition={isPortrait ? 'center bottom' : 'right center'}
      />

      <StageContainer isPortrait={isPortrait}>
        <SceneEyebrow
          label={pPublic > 0.5 ? '当前进展状态' : '仓库定性说明'}
          rightMeta={pPublic > 0.5 ? '2026.12.13' : 'README.md'}
          accent={pPublic > 0.5 ? NORDIC.slate : NORDIC.amber}
          isPortrait={isPortrait}
        />

        <div style={{position: 'relative', flex: 1, minHeight: 0}}>
          {/* Layer A: GitHub README real screenshot + raw research data contrast */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              opacity: readmeOpacity,
              display: 'flex',
              flexDirection: isPortrait ? 'column' : 'row',
              gap: isPortrait ? 18 : 32,
            }}
          >
            <div
              style={{
                flex: isPortrait ? 1.25 : 1.25,
                backgroundColor: NORDIC.card,
                border: `1px solid ${NORDIC.border}`,
                boxShadow: NORDIC.shadow,
                borderRadius: 8,
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div
                style={{
                  padding: '10px 18px',
                  borderBottom: `1px solid ${NORDIC.borderLight}`,
                  backgroundColor: NORDIC.cardSoft,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span style={{fontSize: 19, fontWeight: 600, color: NORDIC.subInk}}>公开仓库 README 原页</span>
                <span style={{fontSize: 18, fontFamily: FONT_MONO, color: NORDIC.muted}}>raw research data</span>
              </div>
              <div style={{position: 'relative', flex: 1, overflow: 'hidden', backgroundColor: '#FFFFFF', padding: '12px 16px'}}>
                {media.shotGithubReadme ? (
                  <div
                    style={{
                      position: 'relative',
                      width: '100%',
                      transform: isPortrait ? 'translateY(-30%)' : 'translateY(-26%)',
                    }}
                  >
                    <Img
                      src={staticFile(media.shotGithubReadme)}
                      style={{
                        width: '100%',
                        height: 'auto',
                        display: 'block',
                      }}
                    />
                    {/* Exact percentage lock over "In our view, these manuscripts are best understood as a form of raw research data, rather than polished academic papers..." */}
                    <div
                      style={{
                        position: 'absolute',
                        left: 0,
                        right: 0,
                        top: '56.2%',
                        height: '10.6%',
                        backgroundColor: 'rgba(138, 90, 43, 0.16)',
                        borderLeft: `4px solid ${NORDIC.amber}`,
                        opacity: pRaw,
                        pointerEvents: 'none',
                      }}
                    />
                  </div>
                ) : null}
              </div>
            </div>

            <div
              style={{
                flex: isPortrait ? 0.55 : 0.85,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                gap: 16,
              }}
            >
              <div
                style={{
                  backgroundColor: NORDIC.card,
                  border: `1px solid ${NORDIC.slateLine}`,
                  borderLeft: `4px solid ${NORDIC.slate}`,
                  boxShadow: NORDIC.shadow,
                  borderRadius: 8,
                  padding: isPortrait ? '22px 26px' : '28px 30px',
                }}
              >
                <div style={{fontSize: 20, color: NORDIC.subInk, fontWeight: 600}}>仓库说明定性</div>
                <div style={{marginTop: 8, fontSize: isPortrait ? 38 : 42, fontWeight: 800, color: NORDIC.slate}}>
                  原始研究数据
                </div>
                <div style={{marginTop: 6, fontSize: 19, fontFamily: FONT_MONO, color: NORDIC.muted}}>
                  raw research data
                </div>
              </div>

              <div
                style={{
                  backgroundColor: NORDIC.cardSoft,
                  border: `1px solid ${NORDIC.border}`,
                  borderRadius: 8,
                  padding: isPortrait ? '18px 26px' : '24px 30px',
                  opacity: interpolate(pNotPaper, [0, 1], [0.3, 1]),
                }}
              >
                <div
                  style={{
                    fontSize: isPortrait ? 30 : 32,
                    fontWeight: 700,
                    color: NORDIC.muted,
                    textDecoration: 'line-through',
                  }}
                >
                  正式学术论文
                </div>
                <div style={{marginTop: 6, fontSize: 19, color: NORDIC.subInk}}>
                  并非经过完整同行评审的成稿论文
                </div>
              </div>
            </div>
          </div>

          {/* Layer B: Serene Archival Closing Card + Personal Brand Sign-off (Zero preaching / zero exclamation) */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              opacity: closeOpacity,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              alignItems: 'center',
              gap: isPortrait ? 28 : 26,
            }}
          >
            <div
              style={{
                width: isPortrait ? '100%' : 1040,
                backgroundColor: 'rgba(255, 255, 255, 0.96)',
                border: `1px solid ${NORDIC.border}`,
                boxShadow: NORDIC.shadow,
                borderRadius: 10,
                padding: isPortrait ? '36px 34px' : '44px 52px',
                display: 'flex',
                flexDirection: 'column',
                gap: 28,
                boxSizing: 'border-box',
              }}
            >
              {/* Row 1: Code verification public */}
              <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 18}}>
                <div style={{display: 'flex', alignItems: 'center', gap: 16}}>
                  <span
                    style={{
                      width: 12,
                      height: 12,
                      borderRadius: 6,
                      backgroundColor: NORDIC.moss,
                      display: 'inline-block',
                      flexShrink: 0,
                    }}
                  />
                  <div>
                    <div style={{fontSize: isPortrait ? 34 : 38, fontWeight: 800, color: NORDIC.ink}}>
                      代码核验已经公开
                    </div>
                    <div style={{marginTop: 6, fontSize: 21, color: NORDIC.subInk}}>
                      编译日志、哈希对照与多内核结果均可独立复查
                    </div>
                  </div>
                </div>
                <span
                  style={{
                    fontSize: 20,
                    fontWeight: 700,
                    fontFamily: FONT_MONO,
                    color: NORDIC.moss,
                    backgroundColor: NORDIC.mossSoft,
                    border: `1px solid ${NORDIC.mossLine}`,
                    borderRadius: 4,
                    padding: '6px 14px',
                    flexShrink: 0,
                  }}
                >
                  PUBLIC
                </span>
              </div>

              <div style={{height: 1, backgroundColor: NORDIC.borderLight}} />

              {/* Row 2: Manuscripts awaiting mathematician peer review */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 18,
                  opacity: interpolate(pPeer, [0, 1], [0.35, 1]),
                }}
              >
                <div style={{display: 'flex', alignItems: 'center', gap: 16}}>
                  <span
                    style={{
                      width: 12,
                      height: 12,
                      borderRadius: 6,
                      backgroundColor: NORDIC.amber,
                      display: 'inline-block',
                      flexShrink: 0,
                    }}
                  />
                  <div>
                    <div style={{fontSize: isPortrait ? 34 : 38, fontWeight: 800, color: NORDIC.ink}}>
                      手稿等待数学界同行复查
                    </div>
                    <div style={{marginTop: 6, fontSize: 21, color: NORDIC.subInk}}>
                      代码定义与猜想原题的等价性尚无最终结论
                    </div>
                  </div>
                </div>
                <span
                  style={{
                    fontSize: 20,
                    fontWeight: 700,
                    fontFamily: FONT_MONO,
                    color: NORDIC.amber,
                    backgroundColor: NORDIC.amberSoft,
                    border: `1px solid ${NORDIC.amberLine}`,
                    borderRadius: 4,
                    padding: '6px 14px',
                    flexShrink: 0,
                  }}
                >
                  PENDING
                </span>
              </div>
            </div>

            {/* Quiet Personal Brand Archival Sign-off */}
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 14,
                padding: '10px 26px',
                backgroundColor: 'rgba(255, 255, 255, 0.92)',
                border: `1px solid ${NORDIC.border}`,
                borderRadius: 999,
                opacity: pPeer,
              }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: NORDIC.slate,
                  display: 'inline-block',
                }}
              />
              <span style={{fontSize: 23, fontWeight: 600, color: NORDIC.subInk, letterSpacing: '0.06em'}}>
                示例频道 · 科技观察
              </span>
            </div>
          </div>
        </div>
      </StageContainer>

      <NordicSubtitles cues={subtitles} isPortrait={isPortrait} highlightTone={pPublic > 0.5 ? 'slate' : 'amber'} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   MAIN COMPOSITION — 5 Continuous Acts
   ============================================================================ */
export const RiemannMitVideo: React.FC<RiemannMitVideoProps> = ({
  platform,
  fps,
  audioUrl,
  durations,
  timing,
  media,
  subtitles,
}) => {
  const isPortrait = platform === 'xiaohongshu';
  const f1 = Math.max(1, Math.round(durations.p1 * fps));
  const f2 = Math.max(1, Math.round(durations.p2 * fps));
  const f3 = Math.max(1, Math.round(durations.p3 * fps));
  const f4 = Math.max(1, Math.round(durations.p4 * fps));
  const f5 = Math.max(1, Math.round(durations.p5 * fps));

  const s1 = 0;
  const s2 = s1 + f1;
  const s3 = s2 + f2;
  const s4 = s3 + f3;
  const s5 = s4 + f4;

  return (
    <AbsoluteFill style={{backgroundColor: NORDIC.bg}}>
      {audioUrl ? <Audio src={staticFile(audioUrl)} /> : null}

      <Sequence from={s1} durationInFrames={f1} name="P1-RepoUpdate">
        <SceneP1
          isPortrait={isPortrait}
          timing={timing.p1}
          media={media}
          subtitles={subtitles.p1}
          durationInFrames={f1}
        />
      </Sequence>

      <Sequence from={s2} durationInFrames={f2} name="P2-MitSandbox">
        <SceneP2 isPortrait={isPortrait} timing={timing.p2} subtitles={subtitles.p2} />
      </Sequence>

      <Sequence from={s3} durationInFrames={f3} name="P3-MitVerifyPass">
        <SceneP3 isPortrait={isPortrait} timing={timing.p3} subtitles={subtitles.p3} />
      </Sequence>

      <Sequence from={s4} durationInFrames={f4} name="P4-BoundaryNote">
        <SceneP4 isPortrait={isPortrait} timing={timing.p4} media={media} subtitles={subtitles.p4} />
      </Sequence>

      <Sequence from={s5} durationInFrames={f5} name="P5-RawDataClose">
        <SceneP5
          isPortrait={isPortrait}
          timing={timing.p5}
          media={media}
          subtitles={subtitles.p5}
          durationInFrames={f5}
        />
      </Sequence>
    </AbsoluteFill>
  );
};
