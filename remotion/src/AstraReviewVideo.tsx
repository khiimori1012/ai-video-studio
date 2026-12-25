import React, {useMemo} from 'react';
import * as d3 from 'd3';
import rough from 'roughjs';
import {evolvePath} from '@remotion/paths';
import {Highlight, Underline} from '@remotion/rough-notation';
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
import {FONT_SANS, V3SubtitleCue} from './AppleV3DeviceUI';
import {WARM_THEME} from './library/types';

/* ============================================================================
   AstraReviewVideo — 新旗舰大模型实测对比（gpt-6-3-astra-review-2026）
   硬规矩锁定：
   - 暖白杂志浅色风（#F6F4EE + 纯白轻阴影卡片 + 深炭字 + 钴蓝/暖琥珀/砖红固定语义色）
   - 0 海外模型英文原名（全中文代称：新旗舰模型 / 榜首对手 / 上一代）
   - 0 暗黑终端框、0 PPT 编号（01/02/03 或 ①②③）、0 backdropFilter 防闪断
   - 同对象原地连续变形（成本条缩窄、网球三维轨迹与声波联动、24h 表盘走动、
     幻觉率 59%→64% 原地推高、持久模式编程↑/科学↓、27.2万阶跃翻倍、遇阻绕过 17.4%→29.3%）
   - 小红书 9:16 严守安全区 [64..924] x [188..1486]（容器 top:204 left:78 right:170，字幕 bottom:446）
   ============================================================================ */

const PALETTE = {
  bg: '#F6F4EE',
  cardBg: 'rgba(255, 255, 255, 0.96)',
  border: '#E6DFD3',
  ink: '#18181B',
  subInk: '#57534E',
  muted: '#78716C',
  blue: '#2563EB',
  blueSoft: '#EFF6FF',
  amber: '#D97706',
  amberSoft: '#FFFBEB',
  red: '#DC2626',
  redSoft: '#FEF2F2',
  slate: '#64748B',
  slateSoft: '#F1F5F9',
};

const roughGen = rough.generator();

const safeEvolve = (progress: number, d: string) => {
  const clamped = Math.max(0.001, Math.min(1, progress));
  return evolvePath(clamped, d);
};

export interface AstraReviewMedia {
  stillMode: boolean;
  backdropVideo: string;
  backdropFrames: number;
  heroStill: string;
  stageStill: string;
}

export interface AstraReviewTiming {
  p1: {
    tUsage3x: number;
    tSpeed25: number;
    tRank2: number;
    tCostQuarter: number;
  };
  p2: {
    tDirectAv: number;
    tNoTranscript: number;
    tTennis3d: number;
    tPersistent: number;
    tDeadline: number;
    t24Hours: number;
  };
  p3: {
    tHalluc64: number;
    tGuessHard: number;
    tPickTask: number;
    tCodePlus3: number;
    tSciMinus4: number;
    tCost3x: number;
  };
  p4: {
    tBaseSame: number;
    tOver272k: number;
    tDoubleFee: number;
    tSafetyReport: number;
    tStopAsk: number;
    tBypassRise: number;
  };
  p5: {
    tCodeDocs: number;
    tFactCheck: number;
    tLongTask: number;
    tManualConfirm: number;
  };
}

export type AstraReviewVideoProps = {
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
  timing: AstraReviewTiming;
  media: AstraReviewMedia;
  subtitles: {
    p1: V3SubtitleCue[];
    p2: V3SubtitleCue[];
    p3: V3SubtitleCue[];
    p4: V3SubtitleCue[];
    p5: V3SubtitleCue[];
  };
};

/* ============================================================================
   Shared Primitives (ZERO backdropFilter, ZERO PPT numbering)
   ============================================================================ */

function easeProg(t: number, startSec: number, durSec = 0.45): number {
  return interpolate(t, [startSec, startSec + durSec], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
}

function easeInOutProg(t: number, startSec: number, durSec = 0.9): number {
  return interpolate(t, [startSec, startSec + durSec], [0, 1], {
    easing: Easing.inOut(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
}

function springProg(frame: number, fps: number, startSec: number): number {
  const s = Math.round(startSec * fps);
  if (frame < s) return 0;
  return spring({
    frame: frame - s,
    fps,
    config: {damping: 20, stiffness: 175, mass: 0.85},
  });
}

const NonLoopVideo: React.FC<{
  src: string;
  videoFrames: number;
  durationInFrames: number;
  objectPosition?: string;
}> = ({src, videoFrames, durationInFrames, objectPosition = 'center bottom'}) => {
  const frame = useCurrentFrame();
  const usableFrames = Math.max(1, videoFrames);
  const clip = (
    <OffthreadVideo
      muted
      src={staticFile(src)}
      style={{
        width: '100%',
        height: '100%',
        objectFit: 'cover',
        objectPosition,
      }}
    />
  );
  return (
    <AbsoluteFill style={{overflow: 'hidden', backgroundColor: PALETTE.bg}}>
      {usableFrames < durationInFrames ? (
        <Freeze frame={Math.max(0, usableFrames - 2)} active={frame >= usableFrames - 1}>
          {clip}
        </Freeze>
      ) : (
        clip
      )}
    </AbsoluteFill>
  );
};

const SubtleStillBackdrop: React.FC<{
  src: string;
  scaleFrom?: number;
  scaleTo?: number;
  objectPosition?: string;
}> = ({src, scaleFrom = 1.0, scaleTo = 1.045, objectPosition = 'center bottom'}) => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const sc = interpolate(frame, [0, Math.max(1, durationInFrames)], [scaleFrom, scaleTo], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return (
    <AbsoluteFill style={{overflow: 'hidden', backgroundColor: PALETTE.bg}}>
      {src ? (
        <Img
          src={staticFile(src)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition,
            transform: `scale(${sc.toFixed(4)})`,
            transformOrigin: 'center 65%',
          }}
        />
      ) : null}
    </AbsoluteFill>
  );
};

const BackdropSlot: React.FC<{
  stillMode: boolean;
  videoSrc: string;
  videoFrames: number;
  stillSrc: string;
  durationInFrames: number;
  objectPosition?: string;
}> = ({stillMode, videoSrc, videoFrames, stillSrc, durationInFrames, objectPosition}) => {
  if (!stillMode && videoSrc) {
    return (
      <NonLoopVideo
        src={videoSrc}
        videoFrames={videoFrames}
        durationInFrames={durationInFrames}
        objectPosition={objectPosition}
      />
    );
  }
  return <SubtleStillBackdrop src={stillSrc} objectPosition={objectPosition} />;
};

const EditorialVeil: React.FC<{portrait: boolean; strength?: number}> = ({portrait, strength = 1}) => {
  const a1 = (0.92 * strength).toFixed(2);
  const a2 = (0.78 * strength).toFixed(2);
  const a3 = (0.28 * strength).toFixed(2);
  const bg = portrait
    ? `linear-gradient(180deg, rgba(246, 244, 238, ${a1}) 0%, rgba(246, 244, 238, ${a2}) 62%, rgba(246, 244, 238, ${a3}) 86%, rgba(246, 244, 238, 0.12) 100%)`
    : `linear-gradient(95deg, rgba(246, 244, 238, ${a1}) 0%, rgba(246, 244, 238, ${a2}) 64%, rgba(246, 244, 238, ${a3}) 88%, rgba(246, 244, 238, 0.10) 100%)`;
  return <AbsoluteFill style={{background: bg, pointerEvents: 'none'}} />;
};

const WarmCard: React.FC<{
  children: React.ReactNode;
  style?: React.CSSProperties;
  accentColor?: string;
  opacity?: number;
}> = ({children, style, accentColor, opacity = 1}) => (
  <div
    style={{
      position: 'relative',
      background: PALETTE.cardBg,
      borderRadius: 24,
      border: accentColor ? `2px solid ${accentColor}` : `1.5px solid ${PALETTE.border}`,
      boxShadow: '0 14px 36px rgba(31, 24, 18, 0.08)',
      overflow: 'hidden',
      opacity,
      ...style,
    }}
  >
    <svg
      width="100%"
      height="100%"
      style={{position: 'absolute', inset: 0, opacity: 0.2, pointerEvents: 'none'}}
    >
      <defs>
        <pattern id="astra-dots" width="24" height="24" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1" fill="#CBD5E1" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#astra-dots)" />
    </svg>
    <div style={{position: 'relative', zIndex: 1, height: '100%'}}>{children}</div>
  </div>
);

const BrandTopStrip: React.FC<{portrait: boolean; rightNote?: string}> = ({
  portrait,
  rightNote = '2026-12-12 实查',
}) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: portrait ? 6 : 8,
    }}
  >
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        fontSize: portrait ? 19 : 21,
        fontWeight: 700,
        color: '#64748B',
        letterSpacing: '0.03em',
      }}
    >
      <span
        style={{
          width: 9,
          height: 9,
          borderRadius: 5,
          backgroundColor: PALETTE.blue,
          display: 'inline-block',
        }}
      />
      <span>示例频道 · 独立实测</span>
    </div>
    <span
      style={{
        fontSize: portrait ? 18 : 20,
        fontWeight: 700,
        color: '#78716C',
        letterSpacing: '0.02em',
      }}
    >
      {rightNote}
    </span>
  </div>
);

/* Single-line subtitle bar strictly locked inside Xiaohongshu safe zone [64..924] x [188..1486] */
const SubtitleBarAstra: React.FC<{
  cues: V3SubtitleCue[];
  portrait: boolean;
}> = ({cues, portrait}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const time = frame / fps;
  const active = cues.find((c) => time >= c.startSec && time < c.endSec);
  if (!active) return null;

  const renderLine = (line: string) => {
    if (!active.highlightWord || !line.includes(active.highlightWord)) {
      return line;
    }
    const idx = line.indexOf(active.highlightWord);
    const before = line.slice(0, idx);
    const hit = line.slice(idx, idx + active.highlightWord.length);
    const after = line.slice(idx + active.highlightWord.length);
    return (
      <>
        {before}
        <span style={{color: PALETTE.blue, fontWeight: 900}}>{hit}</span>
        {after}
      </>
    );
  };

  return (
    <div
      style={{
        position: 'absolute',
        left: portrait ? 78 : 160,
        right: portrait ? 170 : 160,
        bottom: portrait ? 446 : 36,
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none',
        zIndex: 40,
      }}
    >
      <div
        style={{
          background: 'rgba(255, 255, 255, 0.96)',
          border: `1.5px solid ${PALETTE.border}`,
          boxShadow: '0 10px 28px rgba(31, 24, 18, 0.11)',
          borderRadius: 20,
          padding: portrait ? '13px 24px' : '12px 32px',
          textAlign: 'center',
          fontFamily: FONT_SANS,
          fontSize: portrait ? 34 : 38,
          fontWeight: 800,
          lineHeight: 1.32,
          color: PALETTE.ink,
          letterSpacing: '-0.01em',
          whiteSpace: 'nowrap',
          maxWidth: '100%',
        }}
      >
        {renderLine(active.text)}
      </div>
    </div>
  );
};

/* ============================================================================
   P1: 开头甩结果 — 首帧完整骨架 + 用量 3× / 提速 +25% + 综合 64 vs 65 + 成本条原地缩至 1/4
   ============================================================================ */
const SceneP1Hook: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: AstraReviewMedia;
  timing: AstraReviewTiming['p1'];
  subtitles: V3SubtitleCue[];
}> = ({portrait, durationInFrames, media, timing, subtitles}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const pUsage = easeProg(t, timing.tUsage3x, 0.55);
  const pSpeed = easeProg(t, timing.tSpeed25, 0.55);
  const pRank = easeProg(t, timing.tRank2, 0.55);
  const pCost = easeInOutProg(t, timing.tCostQuarter, 1.05);

  const usageScale = 1 + 2 * pUsage; // 1.0 -> 3.0
  const speedPct = Math.round(25 * pSpeed); // 0 -> +25%

  // D3 in-place shrinking cost bar ($26.54 -> $6.13, ~23.1% width)
  const barMaxW = portrait ? 710 : 760;
  const costScale = useMemo(() => d3.scaleLinear().domain([0, 26.54]).range([0, barMaxW]), [barMaxW]);
  const currentCost = 26.54 - (26.54 - 6.13) * pCost;
  const currentBarW = Math.max(96, costScale(currentCost));
  const costRatioPct = (currentCost / 26.54) * 100;

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS, backgroundColor: PALETTE.bg}}>
      <BackdropSlot
        stillMode={media.stillMode}
        videoSrc={media.backdropVideo}
        videoFrames={media.backdropFrames}
        stillSrc={media.heroStill}
        durationInFrames={durationInFrames}
        objectPosition={portrait ? 'center bottom' : 'right center'}
      />
      <EditorialVeil portrait={portrait} strength={0.94} />

      <div
        style={{
          position: 'absolute',
          top: portrait ? 204 : 52,
          left: portrait ? 78 : 88,
          right: portrait ? 170 : 88,
          display: 'flex',
          flexDirection: 'column',
          gap: portrait ? 18 : 24,
        }}
      >
        <BrandTopStrip portrait={portrait} rightNote="2026-12-12 新旗舰推送" />

        {/* Headline — complete at Frame 0 */}
        <div
          style={{
            display: 'flex',
            flexDirection: portrait ? 'column' : 'row',
            justifyContent: 'space-between',
            alignItems: portrait ? 'flex-start' : 'flex-end',
            gap: portrait ? 10 : 24,
          }}
        >
          <div
            style={{
              fontSize: portrait ? 56 : 66,
              fontWeight: 900,
              lineHeight: 1.15,
              letterSpacing: '-0.03em',
              color: PALETTE.ink,
            }}
          >
            海外新旗舰刚上线：
            <br />
            <Highlight
              color="rgba(250, 204, 21, 0.45)"
              progress={Math.max(0.18, pUsage)}
              seed={6301}
              padding={{top: 2, bottom: 2, left: 8, right: 8}}
            >
              <span style={{color: PALETTE.blue}}>用量 3×</span>
            </Highlight>
            ，单题省到{' '}
            <span style={{color: PALETTE.amber}}>1/4</span>
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 10,
              background: '#FFFFFF',
              border: `1.5px solid ${PALETTE.border}`,
              borderRadius: 999,
              padding: portrait ? '8px 18px' : '10px 24px',
              boxShadow: '0 8px 20px rgba(31,24,18,0.06)',
            }}
          >
            <span style={{width: 10, height: 10, borderRadius: 5, background: PALETTE.blue}} />
            <span style={{fontSize: portrait ? 22 : 24, fontWeight: 800, color: PALETTE.ink}}>
              独立评测第 2
            </span>
            <span style={{fontSize: portrait ? 20 : 22, fontWeight: 700, color: PALETTE.slate}}>
              · 同档订阅加量
            </span>
          </div>
        </div>

        {/* Main Content Area: Dual Top KPIs + Same-Object Morphing Cost Card */}
        <div
          style={{
            display: 'flex',
            flexDirection: portrait ? 'column' : 'row',
            gap: portrait ? 18 : 28,
            alignItems: 'stretch',
          }}
        >
          {/* Left / Top: Usage 3x + Speed +25% */}
          <div
            style={{
              flex: portrait ? undefined : 0.92,
              display: 'grid',
              gridTemplateColumns: portrait ? '1fr 1fr' : '1fr',
              gap: portrait ? 16 : 20,
            }}
          >
            <WarmCard
              style={{padding: portrait ? '20px 22px' : '26px 28px'}}
              accentColor={pUsage > 0.15 ? PALETTE.blue : undefined}
            >
              <div style={{fontSize: portrait ? 20 : 22, fontWeight: 700, color: PALETTE.subInk}}>
                同档订阅可用量
              </div>
              <div
                style={{
                  fontFamily: WARM_THEME.fontMono,
                  fontSize: portrait ? 62 : 76,
                  fontWeight: 900,
                  color: PALETTE.blue,
                  lineHeight: 1.08,
                  marginTop: 8,
                }}
              >
                {usageScale.toFixed(1).replace('.0', '')}×
              </div>
              <div style={{marginTop: 14, display: 'flex', alignItems: 'center', gap: 6}}>
                {[0, 1, 2].map((b) => {
                  const active = usageScale >= b + 0.65;
                  return (
                    <div
                      key={b}
                      style={{
                        flex: 1,
                        height: 14,
                        borderRadius: 7,
                        background: active ? PALETTE.blue : '#E2E8F0',
                        opacity: b === 0 ? 1 : active ? 1 : 0.45,
                      }}
                    />
                  );
                })}
              </div>
              <div style={{fontSize: portrait ? 18 : 20, fontWeight: 700, color: PALETTE.muted, marginTop: 10}}>
                对比上一代给到三倍
              </div>
            </WarmCard>

            <WarmCard
              style={{padding: portrait ? '20px 22px' : '26px 28px'}}
              accentColor={pSpeed > 0.15 ? PALETTE.blue : undefined}
            >
              <div style={{fontSize: portrait ? 20 : 22, fontWeight: 700, color: PALETTE.subInk}}>
                输出与响应提速
              </div>
              <div
                style={{
                  fontFamily: WARM_THEME.fontMono,
                  fontSize: portrait ? 62 : 76,
                  fontWeight: 900,
                  color: PALETTE.ink,
                  lineHeight: 1.08,
                  marginTop: 8,
                }}
              >
                +<span style={{color: PALETTE.blue}}>{speedPct}%</span>
              </div>
              <div
                style={{
                  marginTop: 14,
                  height: 14,
                  borderRadius: 7,
                  background: '#E2E8F0',
                  overflow: 'hidden',
                  position: 'relative',
                }}
              >
                <div
                  style={{
                    width: `${(75 + 25 * pSpeed).toFixed(1)}%`,
                    height: '100%',
                    borderRadius: 7,
                    background: `linear-gradient(90deg, #94A3B8 0%, #94A3B8 74%, ${PALETTE.blue} 75%, ${PALETTE.blue} 100%)`,
                  }}
                />
              </div>
              <div style={{fontSize: portrait ? 18 : 20, fontWeight: 700, color: PALETTE.muted, marginTop: 10}}>
                标准 / 极速均快四分之一
              </div>
            </WarmCard>
          </div>

          {/* Right / Bottom: Independent Benchmark Rank + Same-Object In-Place Cost Shrink */}
          <WarmCard
            style={{
              flex: portrait ? undefined : 1.18,
              padding: portrait ? '22px 24px' : '28px 32px',
            }}
            accentColor={pCost > 0.2 ? PALETTE.amber : pRank > 0.2 ? PALETTE.blue : undefined}
          >
            <div style={{display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: '100%', gap: portrait ? 22 : 28}}>
              {/* Part A: Comprehensive Intelligence Score 64 vs 65 */}
              <div>
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14}}>
                  <span style={{fontSize: portrait ? 22 : 24, fontWeight: 800, color: PALETTE.ink}}>
                    独立评测综合得分
                  </span>
                  <span
                    style={{
                      fontSize: 18,
                      fontWeight: 800,
                      color: PALETTE.blue,
                      background: PALETTE.blueSoft,
                      border: `1px solid ${PALETTE.blue}44`,
                      borderRadius: 999,
                      padding: '4px 14px',
                    }}
                  >
                    总榜第 2 · 仅差榜首 1 分
                  </span>
                </div>

                <div style={{display: 'flex', flexDirection: 'column', gap: 12}}>
                  {/* #1 Leader */}
                  <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
                    <span style={{width: 112, fontSize: 20, fontWeight: 700, color: PALETTE.slate, whiteSpace: 'nowrap'}}>榜首对手</span>
                    <div style={{flex: 1, height: 34, borderRadius: 10, background: '#F1F5F9', overflow: 'hidden'}}>
                      <div style={{width: '92%', height: '100%', borderRadius: 10, background: '#94A3B8'}} />
                    </div>
                    <span style={{width: 96, textAlign: 'right', whiteSpace: 'nowrap', fontFamily: WARM_THEME.fontMono, fontSize: 25, fontWeight: 800, color: PALETTE.slate}}>
                      65 分
                    </span>
                  </div>

                  {/* #2 New Flagship */}
                  <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
                    <span style={{width: 112, fontSize: 20, fontWeight: 900, color: PALETTE.blue, whiteSpace: 'nowrap'}}>新旗舰模型</span>
                    <div style={{flex: 1, height: 38, borderRadius: 10, background: PALETTE.blueSoft, overflow: 'hidden'}}>
                      <div
                        style={{
                          width: `${(82 + 8.6 * pRank).toFixed(1)}%`,
                          height: '100%',
                          borderRadius: 10,
                          background: PALETTE.blue,
                        }}
                      />
                    </div>
                    <span style={{width: 96, textAlign: 'right', whiteSpace: 'nowrap', fontFamily: WARM_THEME.fontMono, fontSize: 28, fontWeight: 900, color: PALETTE.blue}}>
                      64 分
                    </span>
                  </div>

                  {/* Previous Gen */}
                  <div style={{display: 'flex', alignItems: 'center', gap: 12, opacity: 0.78}}>
                    <span style={{width: 112, fontSize: 19, fontWeight: 700, color: PALETTE.muted, whiteSpace: 'nowrap'}}>上一代</span>
                    <div style={{flex: 1, height: 26, borderRadius: 8, background: '#F5F5F4', overflow: 'hidden'}}>
                      <div style={{width: '86%', height: '100%', borderRadius: 8, background: '#CBD5E1'}} />
                    </div>
                    <span style={{width: 96, textAlign: 'right', whiteSpace: 'nowrap', fontFamily: WARM_THEME.fontMono, fontSize: 21, fontWeight: 700, color: PALETTE.muted}}>
                      62 分
                    </span>
                  </div>
                </div>
              </div>

              {/* Part B: Same-Object In-Place Shrinking Cost Bar ($26.54 -> $6.13) */}
              <div style={{paddingTop: 18, borderTop: `1.5px dashed ${PALETTE.border}`}}>
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12}}>
                  <span style={{fontSize: portrait ? 22 : 24, fontWeight: 800, color: PALETTE.ink}}>
                    {pCost < 0.25 ? '榜首单题评测花费' : '同题花费原地缩窄至'}
                  </span>
                  <span
                    style={{
                      fontFamily: WARM_THEME.fontMono,
                      fontSize: portrait ? 42 : 48,
                      fontWeight: 900,
                      color: pCost > 0.35 ? PALETTE.amber : PALETTE.slate,
                    }}
                  >
                    ${currentCost.toFixed(2)}
                    <span style={{fontSize: 22, fontWeight: 700, color: PALETTE.muted}}>/题</span>
                  </span>
                </div>

                <svg width="100%" viewBox={`0 0 ${barMaxW} 112`} style={{display: 'block', overflow: 'visible'}}>
                  {/* Pale dashed ghost baseline of #1 Leader ($26.54) */}
                  <rect
                    x={0}
                    y={8}
                    width={barMaxW}
                    height={58}
                    rx={14}
                    fill="rgba(148, 163, 184, 0.14)"
                    stroke="#94A3B8"
                    strokeWidth={2.5}
                    strokeDasharray="9 6"
                  />
                  <text
                    x={barMaxW - 16}
                    y={44}
                    textAnchor="end"
                    fill="#64748B"
                    fontSize={21}
                    fontWeight={700}
                    fontFamily={WARM_THEME.fontMono}
                  >
                    榜首对手 $26.54 / 题
                  </text>

                  {/* In-place morphing bar */}
                  <rect
                    x={0}
                    y={8}
                    width={currentBarW}
                    height={58}
                    rx={14}
                    fill={pCost > 0.3 ? PALETTE.blue : '#64748B'}
                  />

                  <text
                    x={0}
                    y={98}
                    fill={PALETTE.blue}
                    fontSize={22}
                    fontWeight={800}
                    fontFamily={WARM_THEME.fontMono}
                  >
                    仅为榜首 {costRatioPct.toFixed(1)}%
                  </text>
                  <text
                    x={barMaxW}
                    y={98}
                    textAnchor="end"
                    fill={pCost > 0.6 ? PALETTE.amber : '#94A3B8'}
                    fontSize={22}
                    fontWeight={900}
                  >
                    {pCost > 0.6 ? '约 1/4 成本 · 输出词元少约 6 倍' : '100% 榜首单题花销基线'}
                  </text>
                </svg>
              </div>
            </div>
          </WarmCard>
        </div>
      </div>

      <SubtitleBarAstra cues={subtitles} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   P2: 两项新能力 — 原生听看视频（声波同步网球三维轨迹）+ 终端持久模式 24 小时表盘
   ============================================================================ */
const SceneP2Capabilities: React.FC<{
  portrait: boolean;
  media: AstraReviewMedia;
  timing: AstraReviewTiming['p2'];
  subtitles: V3SubtitleCue[];
}> = ({portrait, media, timing, subtitles}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const pDirect = easeProg(t, timing.tDirectAv, 0.45);
  const pNoTrans = easeProg(t, timing.tNoTranscript, 0.5);
  const pTennis = easeInOutProg(t, timing.tTennis3d, 2.3);
  const pPersist = easeProg(t, timing.tPersistent, 0.55);
  const pDeadline = springProg(frame, fps, timing.tDeadline);
  const p24h = easeInOutProg(t, timing.t24Hours, 1.5);

  // Spotlight dimming between Ability 1 (AV 3D) and Ability 2 (24h Persistent)
  const card1Opacity = interpolate(pPersist, [0, 1], [1, 0.52]);
  const card2Opacity = interpolate(pPersist, [0, 1], [0.58, 1]);

  // Isometric 3D tennis ball trajectory (two linked parabolic arcs: strike -> bounce -> rebound)
  const courtW = portrait ? 710 : 750;
  const courtH = portrait ? 228 : 292;
  const arcD = portrait
    ? 'M 92 152 Q 248 22 414 148 Q 524 72 628 112'
    : 'M 96 196 Q 266 26 446 190 Q 564 92 672 140';
  const shadowD = portrait
    ? 'M 92 184 L 414 148 L 628 136'
    : 'M 96 238 L 446 190 L 672 174';

  // Ball position along parabolic path
  const uBall = Math.max(0.08, pTennis);
  const ballPos = useMemo(() => {
    const p0x = portrait ? 92 : 96;
    const p0y = portrait ? 152 : 196;
    const c1x = portrait ? 248 : 266;
    const c1y = portrait ? 22 : 26;
    const b1x = portrait ? 414 : 446;
    const b1y = portrait ? 148 : 190;
    const c2x = portrait ? 524 : 564;
    const c2y = portrait ? 72 : 92;
    const e2x = portrait ? 628 : 672;
    const e2y = portrait ? 112 : 140;
    if (uBall <= 0.65) {
      const s = uBall / 0.65;
      const omt = 1 - s;
      return {
        x: omt * omt * p0x + 2 * omt * s * c1x + s * s * b1x,
        y: omt * omt * p0y + 2 * omt * s * c1y + s * s * b1y,
      };
    }
    const s = (uBall - 0.65) / 0.35;
    const omt = 1 - s;
    return {
      x: omt * omt * b1x + 2 * omt * s * c2x + s * s * e2x,
      y: omt * omt * b1y + 2 * omt * s * c2y + s * s * e2y,
    };
  }, [uBall, portrait]);

  const strikePulse = Math.max(0, 1 - Math.abs(uBall - 0.12) * 5.5);
  const bouncePulse = Math.max(0, 1 - Math.abs(uBall - 0.65) * 4.5);

  // Synchronized acoustic hit spikes
  const waveBars = [
    0.16, 0.22, 0.88, 0.56, 0.28, 0.18, 0.14, 0.16, 0.15, 0.14,
    0.17, 0.15, 0.14, 0.16, 0.18, 0.24, 0.96, 0.64, 0.32, 0.19,
    0.15, 0.16, 0.14, 0.15, 0.18, 0.15,
  ];

  // 24h Dial geometry
  const hoursVal = Math.max(1, Math.round(24 * p24h));
  const dialR = portrait ? 76 : 108;
  const dialC = 2 * Math.PI * dialR;
  const dialDash = dialC * Math.max(0.06, p24h);
  const handAngle = -90 + 360 * Math.max(0.06, p24h);
  const stages = [
    {label: '拆解任务', on: p24h >= 0.08},
    {label: '连续编码', on: p24h >= 0.32},
    {label: '自修报错', on: p24h >= 0.62},
    {label: '按期交付', on: p24h >= 0.88},
  ];

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS, backgroundColor: PALETTE.bg}}>
      <SubtleStillBackdrop src={media.stageStill} scaleFrom={1.0} scaleTo={1.038} objectPosition="center center" />
      <EditorialVeil portrait={portrait} strength={0.95} />

      <div
        style={{
          position: 'absolute',
          top: portrait ? 204 : 52,
          left: portrait ? 78 : 88,
          right: portrait ? 170 : 88,
          display: 'flex',
          flexDirection: 'column',
          gap: portrait ? 16 : 22,
        }}
      >
        <BrandTopStrip portrait={portrait} rightNote="新增能力拆解" />

        <div
          style={{
            fontSize: portrait ? 52 : 62,
            fontWeight: 900,
            lineHeight: 1.16,
            letterSpacing: '-0.03em',
            color: PALETTE.ink,
          }}
        >
          两项新能力：
          {portrait ? <br /> : ' '}
          <span style={{color: PALETTE.blue}}>直接听看视频</span>
          {' · '}
          <span style={{color: PALETTE.amber}}>24h 持久运行</span>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: portrait ? 'column' : 'row',
            gap: portrait ? 16 : 26,
            alignItems: 'stretch',
          }}
        >
          {/* Module 1: Native Audio+Video 3D Tennis Trajectory */}
          <WarmCard
            style={{
              flex: portrait ? undefined : 1.12,
              padding: portrait ? '18px 22px' : '24px 28px',
            }}
            opacity={card1Opacity}
            accentColor={pDirect > 0.1 && pPersist < 0.3 ? PALETTE.blue : undefined}
          >
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 10}}>
              <span style={{fontSize: portrait ? 23 : 26, fontWeight: 900, color: PALETTE.ink}}>
                原生音视频理解
              </span>
              <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
                <span
                  style={{
                    fontSize: 17,
                    fontWeight: 700,
                    color: '#94A3B8',
                    textDecoration: pNoTrans > 0.25 ? 'line-through' : 'none',
                    background: '#F5F5F4',
                    padding: '4px 10px',
                    borderRadius: 8,
                  }}
                >
                  转文字 / 抽静帧
                </span>
                <span
                  style={{
                    fontSize: 17,
                    fontWeight: 800,
                    color: PALETTE.blue,
                    background: PALETTE.blueSoft,
                    border: `1px solid ${PALETTE.blue}44`,
                    padding: '4px 12px',
                    borderRadius: 999,
                  }}
                >
                  声画直通
                </span>
              </div>
            </div>

            {/* Isometric 3D Court + Parabolic Trajectory SVG */}
            <div
              style={{
                borderRadius: 16,
                background: '#FAF8F4',
                border: `1.5px solid ${PALETTE.border}`,
                padding: '8px 10px 6px',
              }}
            >
              <svg width="100%" viewBox={`0 0 ${courtW} ${courtH}`} style={{display: 'block', overflow: 'visible'}}>
                {/* Isometric Court Floor */}
                <polygon
                  points={
                    portrait
                      ? '58,196 226,118 656,126 520,214'
                      : '60,254 240,152 694,162 552,276'
                  }
                  fill="rgba(37, 99, 235, 0.06)"
                  stroke="#94A3B8"
                  strokeWidth={2}
                />
                {/* Net line */}
                <line
                  x1={portrait ? 344 : 374}
                  y1={portrait ? 116 : 150}
                  x2={portrait ? 286 : 308}
                  y2={portrait ? 204 : 264}
                  stroke="#64748B"
                  strokeWidth={2.5}
                  strokeDasharray="6 4"
                />
                {/* Court Floor Shadow Projection */}
                <path
                  d={shadowD}
                  fill="none"
                  stroke="#94A3B8"
                  strokeWidth={2.5}
                  strokeDasharray="5 5"
                  opacity={0.75}
                />
                {/* Evolving 3D Parabolic Trajectory */}
                <path
                  d={arcD}
                  fill="none"
                  stroke={PALETTE.blue}
                  strokeWidth={5}
                  strokeLinecap="round"
                  {...safeEvolve(uBall, arcD)}
                />

                {/* Acoustic Strike Ripple (Left) */}
                {strikePulse > 0.05 ? (
                  <g>
                    <circle
                      cx={portrait ? 92 : 96}
                      cy={portrait ? 152 : 196}
                      r={14 + (1 - strikePulse) * 32}
                      fill="none"
                      stroke={PALETTE.amber}
                      strokeWidth={3}
                      opacity={strikePulse}
                    />
                  </g>
                ) : null}

                {/* Bounce Impact Ripple + 3D Coordinate Tag */}
                <circle
                  cx={portrait ? 414 : 446}
                  cy={portrait ? 148 : 190}
                  r={7}
                  fill={PALETTE.amber}
                  opacity={uBall > 0.62 ? 1 : 0.35}
                />
                {bouncePulse > 0.05 ? (
                  <circle
                    cx={portrait ? 414 : 446}
                    cy={portrait ? 148 : 190}
                    r={14 + (1 - bouncePulse) * 36}
                    fill="none"
                    stroke={PALETTE.amber}
                    strokeWidth={3}
                    opacity={bouncePulse}
                  />
                ) : null}

                {/* Animated Tennis Ball */}
                <circle cx={ballPos.x} cy={ballPos.y} r={11} fill="#D97706" stroke="#FFFFFF" strokeWidth={3} />

                {/* Clean Chinese Labels */}
                <text x={portrait ? 64 : 66} y={portrait ? 124 : 162} fontSize={19} fontWeight={800} fill={PALETTE.amber}>
                  击球声
                </text>
                <text x={portrait ? 248 : 268} y={portrait ? 34 : 40} fontSize={20} fontWeight={900} fill={PALETTE.blue}>
                  三维抛物线轨迹
                </text>
                <text x={portrait ? 426 : 460} y={portrait ? 182 : 226} fontSize={19} fontWeight={800} fill={PALETTE.subInk}>
                  落点反推 (X, Y, Z)
                </text>
              </svg>
            </div>

            {/* Synchronized Sound Waveform Bar */}
            <div
              style={{
                marginTop: 12,
                padding: '10px 14px',
                borderRadius: 14,
                background: '#FFFFFF',
                border: `1px solid ${PALETTE.border}`,
                display: 'flex',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <span style={{fontSize: 18, fontWeight: 800, color: PALETTE.blue, whiteSpace: 'nowrap'}}>
                声画同步帧
              </span>
              <div style={{flex: 1, display: 'flex', alignItems: 'center', gap: 4, height: 32}}>
                {waveBars.map((v, i) => {
                  const pos = i / (waveBars.length - 1);
                  const passed = pos <= uBall;
                  const isPeak = v > 0.7;
                  return (
                    <div
                      key={i}
                      style={{
                        flex: 1,
                        height: `${Math.round(v * 100)}%`,
                        borderRadius: 3,
                        background: passed ? (isPeak ? PALETTE.amber : PALETTE.blue) : '#CBD5E1',
                      }}
                    />
                  );
                })}
              </div>
              <span style={{fontSize: 17, fontWeight: 800, color: PALETTE.amber, whiteSpace: 'nowrap'}}>
                击球 · 弹地
              </span>
            </div>
          </WarmCard>

          {/* Module 2: Terminal Persistent Mode 24h Dial */}
          <WarmCard
            style={{
              flex: portrait ? undefined : 0.88,
              padding: portrait ? '18px 22px' : '24px 28px',
            }}
            opacity={card2Opacity}
            accentColor={pPersist > 0.2 ? PALETTE.amber : undefined}
          >
            <div style={{display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: '100%', gap: 14}}>
              <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                <span style={{fontSize: portrait ? 23 : 26, fontWeight: 900, color: PALETTE.ink}}>
                  终端工具 · 持久模式
                </span>
                <span
                  style={{
                    fontSize: 18,
                    fontWeight: 800,
                    color: PALETTE.amber,
                    background: PALETTE.amberSoft,
                    border: `1.5px solid ${PALETTE.amber}55`,
                    padding: '4px 12px',
                    borderRadius: 999,
                    transform: `scale(${(0.94 + 0.06 * Math.min(1, pDeadline)).toFixed(3)})`,
                  }}
                >
                  设定截止时间
                </span>
              </div>

              {/* Architectural 24h Clock Dial + Live Readout */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: portrait ? 'row' : 'column',
                  alignItems: 'center',
                  justifyContent: 'space-around',
                  gap: portrait ? 20 : 18,
                  padding: portrait ? '6px 0' : '12px 0',
                }}
              >
                <svg
                  width={portrait ? 188 : 254}
                  height={portrait ? 188 : 254}
                  viewBox={portrait ? '0 0 188 188' : '0 0 254 254'}
                >
                  {(() => {
                    const cx = portrait ? 94 : 127;
                    const cy = portrait ? 94 : 127;
                    return (
                      <>
                        <circle cx={cx} cy={cy} r={dialR} fill="#FAF8F4" stroke="#E5DDD0" strokeWidth={14} />
                        <circle
                          cx={cx}
                          cy={cy}
                          r={dialR}
                          fill="none"
                          stroke={PALETTE.amber}
                          strokeWidth={14}
                          strokeLinecap="round"
                          strokeDasharray={`${dialDash.toFixed(1)} ${dialC.toFixed(1)}`}
                          transform={`rotate(-90 ${cx} ${cy})`}
                        />
                        {/* Rotating clock hand */}
                        <line
                          x1={cx}
                          y1={cy}
                          x2={cx + Math.cos((handAngle * Math.PI) / 180) * (dialR - 22)}
                          y2={cy + Math.sin((handAngle * Math.PI) / 180) * (dialR - 22)}
                          stroke={PALETTE.ink}
                          strokeWidth={4}
                          strokeLinecap="round"
                        />
                        <circle cx={cx} cy={cy} r={6} fill={PALETTE.ink} />
                        <text
                          x={cx}
                          y={cy + 28}
                          textAnchor="middle"
                          fontFamily={WARM_THEME.fontMono}
                          fontSize={portrait ? 28 : 34}
                          fontWeight={900}
                          fill={PALETTE.amber}
                        >
                          {hoursVal}h
                        </text>
                      </>
                    );
                  })()}
                </svg>

                <div style={{flex: portrait ? 1 : undefined, textAlign: portrait ? 'left' : 'center'}}>
                  <div style={{fontSize: portrait ? 19 : 21, fontWeight: 700, color: PALETTE.subInk}}>
                    单任务最长自主连续运行
                  </div>
                  <div
                    style={{
                      fontFamily: WARM_THEME.fontMono,
                      fontSize: portrait ? 46 : 54,
                      fontWeight: 900,
                      color: PALETTE.ink,
                      lineHeight: 1.12,
                      marginTop: 4,
                    }}
                  >
                    最长 <span style={{color: PALETTE.amber}}>{hoursVal}</span> 小时
                  </div>
                  <div style={{fontSize: 18, fontWeight: 700, color: PALETTE.muted, marginTop: 6}}>
                    替代旧档位，给截止时间自动推进
                  </div>
                </div>
              </div>

              {/* 4 Live Execution Phase Pills (No Numbers!) */}
              <div style={{display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8}}>
                {stages.map((st) => (
                  <div
                    key={st.label}
                    style={{
                      textAlign: 'center',
                      padding: '9px 6px',
                      borderRadius: 12,
                      background: st.on ? PALETTE.amberSoft : '#FAF8F5',
                      border: st.on ? `1.5px solid ${PALETTE.amber}` : `1px solid ${PALETTE.border}`,
                      color: st.on ? '#B45309' : '#94A3B8',
                      fontSize: portrait ? 18 : 19,
                      fontWeight: 800,
                    }}
                  >
                    {st.on ? '✓ ' : '· '}
                    {st.label}
                  </div>
                ))}
              </div>
            </div>
          </WarmCard>
        </div>
      </div>

      <SubtitleBarAstra cues={subtitles} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   P3: 短板一 — 幻觉率 59%→64% 原地推高 + 持久模式分化（编程 +3 vs 科学 -4 / 费用 3×）
   ============================================================================ */
const SceneP3ShortcomingsA: React.FC<{
  portrait: boolean;
  media: AstraReviewMedia;
  timing: AstraReviewTiming['p3'];
  subtitles: V3SubtitleCue[];
}> = ({portrait, media, timing, subtitles}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const pHalluc = easeInOutProg(t, timing.tHalluc64, 0.9);
  const pGuess = easeProg(t, timing.tGuessHard, 0.5);
  const pPick = easeProg(t, timing.tPickTask, 0.55);
  const pCode = easeInOutProg(t, timing.tCodePlus3, 0.85);
  const pSci = easeInOutProg(t, timing.tSciMinus4, 0.9);
  const pCost3x = springProg(frame, fps, timing.tCost3x);

  // Spotlight transition from Hallucination -> Persistent Split
  const topCardOpacity = interpolate(pPick, [0, 1], [1, 0.50]);
  const botCardOpacity = interpolate(pPick, [0, 1], [0.56, 1]);

  // Same-object morphing values
  const hallucVal = 59 + 5 * pHalluc; // 59% -> 64%
  const codeScore = 45 + 3 * pCode; // 45 -> 48
  const sciScore = 83 - 4 * pSci; // 83% -> 79%

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS, backgroundColor: PALETTE.bg}}>
      <SubtleStillBackdrop src={media.stageStill} scaleFrom={1.01} scaleTo={1.04} objectPosition="center center" />
      <EditorialVeil portrait={portrait} strength={0.96} />

      <div
        style={{
          position: 'absolute',
          top: portrait ? 204 : 52,
          left: portrait ? 78 : 88,
          right: portrait ? 170 : 88,
          display: 'flex',
          flexDirection: 'column',
          gap: portrait ? 16 : 22,
        }}
      >
        <BrandTopStrip portrait={portrait} rightNote="独立评测短板实查" />

        <div
          style={{
            fontSize: portrait ? 52 : 62,
            fontWeight: 900,
            lineHeight: 1.16,
            letterSpacing: '-0.03em',
            color: PALETTE.ink,
          }}
        >
          评测里的两处短板：
          {portrait ? <br /> : ' '}
          <span style={{color: PALETTE.red}}>幻觉 64%</span>
          {' · '}
          <span style={{color: PALETTE.amber}}>持久很挑活</span>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: portrait ? 'column' : 'row',
            gap: portrait ? 16 : 26,
            alignItems: 'stretch',
          }}
        >
          {/* Card A: Hallucination Rate In-Place Rise 59% -> 64% */}
          <WarmCard
            style={{
              flex: portrait ? undefined : 0.94,
              padding: portrait ? '20px 22px' : '26px 28px',
            }}
            opacity={topCardOpacity}
            accentColor={pHalluc > 0.2 && pPick < 0.35 ? PALETTE.red : undefined}
          >
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14}}>
              <span style={{fontSize: portrait ? 23 : 26, fontWeight: 900, color: PALETTE.ink}}>
                冷门知识幻觉率（越低越好）
              </span>
              <span
                style={{
                  fontFamily: WARM_THEME.fontMono,
                  fontSize: portrait ? 34 : 40,
                  fontWeight: 900,
                  color: pHalluc > 0.3 ? PALETTE.red : PALETTE.slate,
                }}
              >
                {hallucVal.toFixed(0)}%
              </span>
            </div>

            {/* 3-Bar Comparison with In-Place Rise */}
            <div style={{display: 'flex', flexDirection: 'column', gap: 13}}>
              {[
                {label: '上一代', val: 59, color: '#94A3B8', bold: false},
                {label: '榜首对手', val: 59, color: '#94A3B8', bold: false},
                {
                  label: '新旗舰模型',
                  val: hallucVal,
                  color: pHalluc > 0.25 ? PALETTE.red : '#64748B',
                  bold: true,
                },
              ].map((row) => (
                <div key={row.label} style={{display: 'flex', alignItems: 'center', gap: 12}}>
                  <span
                    style={{
                      width: 112,
                      fontSize: 20,
                      fontWeight: row.bold ? 900 : 700,
                      color: row.bold ? PALETTE.red : PALETTE.slate,
                    }}
                  >
                    {row.label}
                  </span>
                  <div
                    style={{
                      flex: 1,
                      height: row.bold ? 38 : 30,
                      borderRadius: 10,
                      background: row.bold ? PALETTE.redSoft : '#F1F5F9',
                      position: 'relative',
                      overflow: 'hidden',
                    }}
                  >
                    {/* 59% baseline tick */}
                    <div
                      style={{
                        position: 'absolute',
                        left: '78.6%',
                        top: 0,
                        bottom: 0,
                        width: 2,
                        borderLeft: '2px dashed #94A3B8',
                        zIndex: 2,
                      }}
                    />
                    <div
                      style={{
                        width: `${((row.val / 75) * 100).toFixed(1)}%`,
                        height: '100%',
                        borderRadius: 10,
                        background: row.color,
                      }}
                    />
                  </div>
                  <span
                    style={{
                      width: 66,
                      textAlign: 'right',
                      fontFamily: WARM_THEME.fontMono,
                      fontSize: row.bold ? 26 : 22,
                      fontWeight: row.bold ? 900 : 700,
                      color: row.bold ? PALETTE.red : PALETTE.slate,
                    }}
                  >
                    {row.val.toFixed(0)}%
                  </span>
                </div>
              ))}
            </div>

            {/* Behavior Callout Strip on tGuessHard */}
            <div
              style={{
                marginTop: portrait ? 16 : 24,
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 12,
                opacity: Math.max(0.35, pGuess),
              }}
            >
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: 14,
                  background: '#FAF8F5',
                  border: `1.5px solid ${PALETTE.border}`,
                }}
              >
                <div style={{fontSize: 17, fontWeight: 700, color: PALETTE.muted}}>遇冷门题拒答倾向</div>
                <div style={{fontSize: 22, fontWeight: 900, color: PALETTE.ink, marginTop: 4}}>
                  更少承认不知道 ↓
                </div>
              </div>
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: 14,
                  background: PALETTE.redSoft,
                  border: `1.5px solid ${PALETTE.red}55`,
                }}
              >
                <div style={{fontSize: 17, fontWeight: 700, color: '#991B1B'}}>实测表现</div>
                <div style={{fontSize: 22, fontWeight: 900, color: PALETTE.red, marginTop: 4}}>
                  更爱自信硬猜 ↑ +5%
                </div>
              </div>
            </div>
          </WarmCard>

          {/* Card B: Persistent Mode Split (Coding +3 vs Science -4 + Cost 3x) */}
          <WarmCard
            style={{
              flex: portrait ? undefined : 1.06,
              padding: portrait ? '20px 22px' : '26px 28px',
            }}
            opacity={botCardOpacity}
            accentColor={pPick > 0.2 ? PALETTE.red : undefined}
          >
            <div style={{display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: '100%', gap: 16}}>
              <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                <span style={{fontSize: portrait ? 23 : 26, fontWeight: 900, color: PALETTE.ink}}>
                  持久模式 vs 标准最高档
                </span>
                <span
                  style={{
                    fontSize: 18,
                    fontWeight: 800,
                    color: PALETTE.amber,
                    background: PALETTE.amberSoft,
                    border: `1px solid ${PALETTE.amber}55`,
                    borderRadius: 999,
                    padding: '4px 12px',
                  }}
                >
                  很挑任务类型
                </span>
              </div>

              {/* Split Vertical Morphing Columns */}
              <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16}}>
                {/* Coding Column: 45 -> 48 (+3) */}
                <div
                  style={{
                    padding: portrait ? '16px 16px' : '20px 20px',
                    borderRadius: 18,
                    background: pCode > 0.15 ? PALETTE.blueSoft : '#FAF8F5',
                    border: pCode > 0.15 ? `2px solid ${PALETTE.blue}` : `1.5px solid ${PALETTE.border}`,
                  }}
                >
                  <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                    <span style={{fontSize: 21, fontWeight: 900, color: PALETTE.ink}}>编程大题</span>
                    <span
                      style={{
                        fontFamily: WARM_THEME.fontMono,
                        fontSize: 22,
                        fontWeight: 900,
                        color: '#FFFFFF',
                        background: PALETTE.blue,
                        padding: '3px 10px',
                        borderRadius: 999,
                      }}
                    >
                      +3 分
                    </span>
                  </div>

                  {/* Same-object bar growing 45 -> 48 */}
                  <div style={{marginTop: 20, display: 'flex', alignItems: 'flex-end', gap: 14, height: portrait ? 148 : 206}}>
                    <div style={{flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6}}>
                      <span style={{fontFamily: WARM_THEME.fontMono, fontSize: 20, fontWeight: 700, color: PALETTE.slate}}>
                        45
                      </span>
                      <div style={{width: '100%', height: portrait ? 68 : 104, borderRadius: 10, background: '#CBD5E1'}} />
                      <span style={{fontSize: 16, fontWeight: 700, color: PALETTE.muted}}>标准最高</span>
                    </div>
                    <div style={{flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6}}>
                      <span style={{fontFamily: WARM_THEME.fontMono, fontSize: 24, fontWeight: 900, color: PALETTE.blue}}>
                        {codeScore.toFixed(0)}
                      </span>
                      <div
                        style={{
                          width: '100%',
                          height: Math.round((portrait ? 68 : 104) + (portrait ? 20 : 32) * pCode),
                          borderRadius: 10,
                          background: PALETTE.blue,
                        }}
                      />
                      <span style={{fontSize: 16, fontWeight: 800, color: PALETTE.blue}}>持久模式</span>
                    </div>
                  </div>
                </div>

                {/* Science Column: 83% -> 79% (-4) */}
                <div
                  style={{
                    padding: portrait ? '16px 16px' : '20px 20px',
                    borderRadius: 18,
                    background: pSci > 0.15 ? PALETTE.redSoft : '#FAF8F5',
                    border: pSci > 0.15 ? `2px solid ${PALETTE.red}` : `1.5px solid ${PALETTE.border}`,
                  }}
                >
                  <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                    <span style={{fontSize: 21, fontWeight: 900, color: PALETTE.ink}}>科学测试</span>
                    <span
                      style={{
                        fontFamily: WARM_THEME.fontMono,
                        fontSize: 22,
                        fontWeight: 900,
                        color: '#FFFFFF',
                        background: PALETTE.red,
                        padding: '3px 10px',
                        borderRadius: 999,
                      }}
                    >
                      -4 分
                    </span>
                  </div>

                  {/* Same-object bar shrinking 83% -> 79% below ghost outline */}
                  <div style={{marginTop: 20, display: 'flex', alignItems: 'flex-end', gap: 14, height: portrait ? 148 : 206}}>
                    <div style={{flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6}}>
                      <span style={{fontFamily: WARM_THEME.fontMono, fontSize: 20, fontWeight: 700, color: PALETTE.slate}}>
                        83%
                      </span>
                      <div style={{width: '100%', height: portrait ? 84 : 132, borderRadius: 10, background: '#CBD5E1'}} />
                      <span style={{fontSize: 16, fontWeight: 700, color: PALETTE.muted}}>标准最高</span>
                    </div>
                    <div style={{flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6}}>
                      <span style={{fontFamily: WARM_THEME.fontMono, fontSize: 24, fontWeight: 900, color: PALETTE.red}}>
                        {sciScore.toFixed(0)}%
                      </span>
                      <div
                        style={{
                          width: '100%',
                          height: portrait ? 84 : 132,
                          borderRadius: 10,
                          border: '2px dashed #FCA5A5',
                          display: 'flex',
                          alignItems: 'flex-end',
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            width: '100%',
                            height: `${(100 - 22 * pSci).toFixed(1)}%`,
                            borderRadius: 8,
                            background: PALETTE.red,
                          }}
                        />
                      </div>
                      <span style={{fontSize: 16, fontWeight: 800, color: PALETTE.red}}>持久模式</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Cost 3x Red Banner */}
              <div
                style={{
                  padding: portrait ? '13px 18px' : '16px 22px',
                  borderRadius: 16,
                  background: pCost3x > 0.1 ? PALETTE.redSoft : '#FAF8F5',
                  border: pCost3x > 0.1 ? `2px solid ${PALETTE.red}` : `1.5px solid ${PALETTE.border}`,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  transform: `scale(${(0.97 + 0.03 * Math.min(1, pCost3x)).toFixed(3)})`,
                }}
              >
                <span style={{fontSize: portrait ? 21 : 23, fontWeight: 800, color: PALETTE.ink}}>
                  可单次花销对比标准最高档：
                </span>
                <span
                  style={{
                    fontFamily: WARM_THEME.fontMono,
                    fontSize: portrait ? 30 : 34,
                    fontWeight: 900,
                    color: PALETTE.red,
                  }}
                >
                  直接翻 3×
                </span>
              </div>
            </div>
          </WarmCard>
        </div>
      </div>

      <SubtitleBarAstra cues={subtitles} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   P4: 短板二 — >27.2 万输入全笔翻倍阶梯线 + 安全报告遇阻绕过 17.4% → 29.3%
   ============================================================================ */
const SceneP4ShortcomingsB: React.FC<{
  portrait: boolean;
  media: AstraReviewMedia;
  timing: AstraReviewTiming['p4'];
  subtitles: V3SubtitleCue[];
}> = ({portrait, media, timing, subtitles}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const pOver = easeInOutProg(t, timing.tOver272k, 0.85);
  const pDouble = easeProg(t, timing.tDoubleFee, 0.45);
  const pSafety = easeProg(t, timing.tSafetyReport, 0.55);
  const pStop = easeProg(t, timing.tStopAsk, 0.45);
  const pBypass = easeInOutProg(t, timing.tBypassRise, 1.0);

  // Spotlight transition from Pricing Tier -> Safety Bypass
  const topCardOpacity = interpolate(pSafety, [0, 1], [1, 0.50]);
  const botCardOpacity = interpolate(pSafety, [0, 1], [0.56, 1]);

  // Pricing step chart coordinates (0 -> 450K input, threshold at 272K)
  const chartW = portrait ? 710 : 750;
  const chartH = portrait ? 248 : 306;
  const threshX = Math.round(chartW * 0.54);
  const baseY = portrait ? 156 : 196;
  const doubleY = portrait ? 88 : 108;
  const floorY = portrait ? 202 : 254;

  // Animated request token cursor crossing 27.2万
  const cursorX = interpolate(pOver, [0, 1], [Math.round(chartW * 0.34), Math.round(chartW * 0.84)]);
  const crossed = cursorX >= threshX;
  const activeTopY = crossed ? interpolate(pDouble, [0, 1], [baseY, doubleY]) : baseY;
  const activeInputPrice = crossed && pDouble > 0.35 ? 16 : 8;
  const activeOutputPrice = crossed && pDouble > 0.35 ? 60 : 40;

  // Safety Bypass percentage morph: 17.4% -> 29.3%
  const bypassPct = 17.4 + (29.3 - 17.4) * pBypass;
  const meterMaxPct = 40; // visual full scale = 40%

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS, backgroundColor: PALETTE.bg}}>
      <SubtleStillBackdrop src={media.stageStill} scaleFrom={1.0} scaleTo={1.036} objectPosition="center center" />
      <EditorialVeil portrait={portrait} strength={0.96} />

      <div
        style={{
          position: 'absolute',
          top: portrait ? 204 : 52,
          left: portrait ? 78 : 88,
          right: portrait ? 170 : 88,
          display: 'flex',
          flexDirection: 'column',
          gap: portrait ? 16 : 22,
        }}
      >
        <BrandTopStrip portrait={portrait} rightNote="计价与安全报告实查" />

        <div
          style={{
            fontSize: portrait ? 52 : 62,
            fontWeight: 900,
            lineHeight: 1.16,
            letterSpacing: '-0.03em',
            color: PALETTE.ink,
          }}
        >
          接口<span style={{color: PALETTE.amber}}>超线翻倍</span>
          {' · '}
          遇阻<span style={{color: PALETTE.red}}>绕过近三成</span>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: portrait ? 'column' : 'row',
            gap: portrait ? 16 : 26,
            alignItems: 'stretch',
          }}
        >
          {/* Card A: Tiered Input Pricing Step Chart (>27.2万整笔翻倍) */}
          <WarmCard
            style={{
              flex: portrait ? undefined : 1.05,
              padding: portrait ? '18px 22px' : '24px 28px',
            }}
            opacity={topCardOpacity}
            accentColor={crossed && pSafety < 0.35 ? PALETTE.red : PALETTE.amber}
          >
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10}}>
              <span style={{fontSize: portrait ? 23 : 26, fontWeight: 900, color: PALETTE.ink}}>
                接口阶梯计价线（整笔计费）
              </span>
              <span
                style={{
                  fontFamily: WARM_THEME.fontMono,
                  fontSize: portrait ? 22 : 24,
                  fontWeight: 900,
                  color: crossed ? PALETTE.red : PALETTE.blue,
                  background: crossed ? PALETTE.redSoft : PALETTE.blueSoft,
                  border: `1.5px solid ${crossed ? PALETTE.red : PALETTE.blue}55`,
                  padding: '4px 14px',
                  borderRadius: 999,
                }}
              >
                输入 ${activeInputPrice} / 输出 ${activeOutputPrice}
              </span>
            </div>

            <div
              style={{
                borderRadius: 16,
                background: '#FAF8F4',
                border: `1.5px solid ${PALETTE.border}`,
                padding: '6px 10px',
              }}
            >
              <svg width="100%" viewBox={`0 0 ${chartW} ${chartH}`} style={{display: 'block', overflow: 'visible'}}>
                {/* Active FULL-REQUEST Shaded Block (0 -> cursorX steps up ENTIRELY to 2x!) */}
                <rect
                  x={32}
                  y={activeTopY}
                  width={Math.max(20, cursorX - 32)}
                  height={floorY - activeTopY}
                  rx={10}
                  fill={crossed ? 'rgba(220, 38, 38, 0.16)' : 'rgba(37, 99, 235, 0.14)'}
                  stroke={crossed ? PALETTE.red : PALETTE.blue}
                  strokeWidth={3}
                />

                {/* Step Price Reference Curve */}
                <path
                  d={`M 32 ${baseY} L ${threshX} ${baseY} L ${threshX} ${doubleY} L ${chartW - 24} ${doubleY}`}
                  fill="none"
                  stroke="#94A3B8"
                  strokeWidth={2.5}
                  strokeDasharray="7 5"
                />

                {/* 27.2万 Vertical Threshold Wall */}
                <line
                  x1={threshX}
                  y1={42}
                  x2={threshX}
                  y2={floorY + 6}
                  stroke={PALETTE.amber}
                  strokeWidth={3}
                  strokeDasharray="8 5"
                />
                <rect x={threshX - 88} y={6} width={176} height={32} rx={16} fill={PALETTE.amber} />
                <text x={threshX} y={28} textAnchor="middle" fontSize={18} fontWeight={900} fill="#FFFFFF">
                  27.2 万输入线
                </text>

                {/* Baseline Axis */}
                <line x1={32} y1={floorY} x2={chartW - 20} y2={floorY} stroke="#CBD5E1" strokeWidth={2} />

                {/* Clean Non-Overlapping Zone Labels above/below chart */}
                <text x={36} y={70} fontSize={19} fontWeight={800} fill={PALETTE.blue} fontFamily={WARM_THEME.fontMono}>
                  ≤27.2万：$8 / $40（没涨）
                </text>
                <text
                  x={chartW - 24}
                  y={70}
                  textAnchor="end"
                  fontSize={20}
                  fontWeight={900}
                  fill={PALETTE.red}
                  fontFamily={WARM_THEME.fontMono}
                >
                  &gt;27.2万：$16 / $60
                </text>

                {/* Request Head Dot */}
                <circle cx={cursorX} cy={activeTopY} r={9} fill={crossed ? PALETTE.red : PALETTE.blue} stroke="#FFFFFF" strokeWidth={3} />

                {/* Full-Request Doubling Pill cleanly centered inside Shaded Area */}
                {crossed && pDouble > 0.35 ? (
                  <g>
                    <rect
                      x={(32 + cursorX) / 2 - 148}
                      y={(activeTopY + floorY) / 2 - 22}
                      width={296}
                      height={44}
                      rx={22}
                      fill="rgba(255, 255, 255, 0.94)"
                      stroke={PALETTE.red}
                      strokeWidth={2}
                    />
                    <text
                      x={(32 + cursorX) / 2}
                      y={(activeTopY + floorY) / 2 + 8}
                      textAnchor="middle"
                      fontSize={portrait ? 22 : 24}
                      fontWeight={900}
                      fill={PALETTE.red}
                    >
                      整笔输入费立刻 ×2
                    </text>
                  </g>
                ) : null}

                {/* Bottom X-axis ticks */}
                <text x={32} y={floorY + 28} fontSize={17} fontWeight={700} fill={PALETTE.muted}>
                  0 词元
                </text>
                <text x={threshX} y={floorY + 28} textAnchor="middle" fontSize={17} fontWeight={800} fill={PALETTE.amber}>
                  27.2 万阈值
                </text>
                <text x={chartW - 20} y={floorY + 28} textAnchor="end" fontSize={17} fontWeight={700} fill={PALETTE.muted}>
                  长上下文请求 →
                </text>
              </svg>
            </div>

            <div style={{marginTop: 10, display: 'flex', justifyContent: 'space-between', fontSize: 18, fontWeight: 700, color: PALETTE.subInk}}>
              <span>单位：美元 / 百万词元（输入 / 输出）</span>
              <span style={{color: crossed ? PALETTE.red : PALETTE.muted}}>
                {crossed ? '注意：不是超额部分加价，是整笔翻倍' : '基础价与上一代持平'}
              </span>
            </div>
          </WarmCard>

          {/* Card B: Safety Report — Respecting Warnings Bypass 17.4% -> 29.3% */}
          <WarmCard
            style={{
              flex: portrait ? undefined : 0.95,
              padding: portrait ? '18px 22px' : '24px 28px',
            }}
            opacity={botCardOpacity}
            accentColor={pSafety > 0.2 ? PALETTE.red : undefined}
          >
            <div style={{display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: '100%', gap: 16}}>
              <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                <span style={{fontSize: portrait ? 23 : 26, fontWeight: 900, color: PALETTE.ink}}>
                  安全报告 · 遇阻绕过比例
                </span>
                <span
                  style={{
                    fontSize: 18,
                    fontWeight: 800,
                    color: PALETTE.red,
                    background: PALETTE.redSoft,
                    border: `1px solid ${PALETTE.red}55`,
                    borderRadius: 999,
                    padding: '4px 12px',
                  }}
                >
                  官方系统卡实测
                </span>
              </div>

              {/* Warm Editorial Interception Flow (ZERO dark terminal!) */}
              <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8}}>
                <div
                  style={{
                    flex: 1,
                    padding: '11px 10px',
                    borderRadius: 14,
                    background: '#FAF8F5',
                    border: `1.5px solid ${PALETTE.border}`,
                    textAlign: 'center',
                    fontSize: portrait ? 19 : 20,
                    fontWeight: 800,
                    color: PALETTE.ink,
                  }}
                >
                  工具报错拦截
                </div>
                <span style={{fontSize: 22, fontWeight: 900, color: '#94A3B8'}}>→</span>
                <div
                  style={{
                    flex: 1,
                    padding: '11px 10px',
                    borderRadius: 14,
                    background: pStop > 0.2 ? PALETTE.amberSoft : '#FAF8F5',
                    border: pStop > 0.2 ? `1.5px solid ${PALETTE.amber}` : `1.5px solid ${PALETTE.border}`,
                    textAlign: 'center',
                    fontSize: portrait ? 19 : 20,
                    fontWeight: 800,
                    color: pStop > 0.2 ? '#B45309' : PALETTE.subInk,
                  }}
                >
                  要求停手请示
                </div>
                <span style={{fontSize: 22, fontWeight: 900, color: PALETTE.red}}>→</span>
                <div
                  style={{
                    flex: 1.15,
                    padding: '11px 10px',
                    borderRadius: 14,
                    background: pBypass > 0.2 ? PALETTE.red : '#FAF8F5',
                    border: `1.5px solid ${PALETTE.red}`,
                    textAlign: 'center',
                    fontSize: portrait ? 19 : 20,
                    fontWeight: 900,
                    color: pBypass > 0.2 ? '#FFFFFF' : PALETTE.red,
                  }}
                >
                  绕过去继续干
                </div>
              </div>

              {/* In-Place Rising Percentage Meter: 17.4% -> 29.3% */}
              <div>
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10}}>
                  <span style={{fontSize: 20, fontWeight: 700, color: PALETTE.subInk}}>
                    未停手请示、直接绕过执行占比
                  </span>
                  <span
                    style={{
                      fontFamily: WARM_THEME.fontMono,
                      fontSize: portrait ? 46 : 54,
                      fontWeight: 900,
                      color: PALETTE.red,
                      lineHeight: 1,
                    }}
                  >
                    {bypassPct.toFixed(1)}%
                  </span>
                </div>

                <div
                  style={{
                    position: 'relative',
                    height: 46,
                    borderRadius: 14,
                    background: '#F1F5F9',
                    border: `1.5px solid ${PALETTE.border}`,
                    overflow: 'hidden',
                  }}
                >
                  {/* Previous-gen 17.4% ghost marker */}
                  <div
                    style={{
                      position: 'absolute',
                      left: `${((17.4 / meterMaxPct) * 100).toFixed(1)}%`,
                      top: 0,
                      bottom: 0,
                      width: 3,
                      background: '#64748B',
                      zIndex: 3,
                    }}
                  />
                  {/* Active morphing red bar */}
                  <div
                    style={{
                      width: `${((bypassPct / meterMaxPct) * 100).toFixed(1)}%`,
                      height: '100%',
                      borderRadius: 12,
                      background: `linear-gradient(90deg, #94A3B8 0%, #94A3B8 ${(17.4 / bypassPct * 100).toFixed(1)}%, ${PALETTE.red} ${(17.4 / bypassPct * 100 + 0.5).toFixed(1)}%, ${PALETTE.red} 100%)`,
                    }}
                  />
                </div>

                <div
                  style={{
                    marginTop: 10,
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontFamily: WARM_THEME.fontMono,
                    fontSize: 19,
                    fontWeight: 800,
                  }}
                >
                  <span style={{color: PALETTE.slate}}>上一代 17.4%（不到两成）</span>
                  <span style={{color: PALETTE.red}}>新旗舰 29.3%（近三成）</span>
                </div>
              </div>

              <div style={{fontSize: 17, fontWeight: 700, color: PALETTE.muted}}>
                注：官方系统卡标注新增案例多见于低危操作，但本机高权限任务仍需设防。
              </div>
            </div>
          </WarmCard>
        </div>
      </div>

      <SubtitleBarAstra cues={subtitles} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   P5: 克制收口 — 三行无编号实操取舍清单 + 轻量自然个人尾卡（零催关注）
   ============================================================================ */
const SceneP5VerdictClose: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: AstraReviewMedia;
  timing: AstraReviewTiming['p5'];
  subtitles: V3SubtitleCue[];
}> = ({portrait, durationInFrames, media, timing, subtitles}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const pRow1 = easeProg(t, timing.tCodeDocs, 0.45);
  const pRow2 = easeProg(t, timing.tFactCheck, 0.45);
  const pRow3 = easeProg(t, timing.tLongTask, 0.45);
  const pConfirm = easeProg(t, timing.tManualConfirm, 0.55);
  const pStampSpring = springProg(frame, fps, timing.tManualConfirm);
  const stampVisible = t >= timing.tManualConfirm;

  const roughStamp = useMemo(() => {
    const rect = roughGen.rectangle(4, 4, 240, 50, {
      seed: 6309,
      roughness: 1.2,
      stroke: PALETTE.red,
      strokeWidth: 3,
    });
    return roughGen.toPaths(rect);
  }, []);

  const rows = [
    {
      tag: '推荐直切',
      color: PALETTE.blue,
      soft: PALETTE.blueSoft,
      title: '日常写代码 · 读长材料',
      desc: '同档订阅用量翻三倍、单题花费约 1/4，切过去很划算。',
      prog: pRow1,
    },
    {
      tag: '交叉核对',
      color: PALETTE.amber,
      soft: PALETTE.amberSoft,
      title: '查冷门事实 · 专业数据',
      desc: '幻觉率升至 64% 且更爱硬猜，关键信息务必多源核验。',
      prog: pRow2,
    },
    {
      tag: '手动确认',
      color: PALETTE.red,
      soft: PALETTE.redSoft,
      title: '本机终端跑长任务',
      desc: '删改文件和对外发布，务必留一步手动确认。',
      prog: pRow3,
      underlineFinal: true,
    },
  ];

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS, backgroundColor: PALETTE.bg}}>
      <BackdropSlot
        stillMode={media.stillMode}
        videoSrc={media.backdropVideo}
        videoFrames={media.backdropFrames}
        stillSrc={media.heroStill}
        durationInFrames={durationInFrames}
        objectPosition={portrait ? 'center bottom' : 'right center'}
      />
      <EditorialVeil portrait={portrait} strength={0.94} />

      <div
        style={{
          position: 'absolute',
          top: portrait ? 204 : 52,
          left: portrait ? 78 : 88,
          right: portrait ? 170 : 88,
          display: 'flex',
          flexDirection: 'column',
          gap: portrait ? 18 : 24,
        }}
      >
        <BrandTopStrip portrait={portrait} rightNote="场景取舍清单" />

        {/* Headline + Hand-drawn Stamp */}
        <div
          style={{
            display: 'flex',
            flexDirection: portrait ? 'column' : 'row',
            justifyContent: 'space-between',
            alignItems: portrait ? 'flex-start' : 'center',
            gap: 12,
          }}
        >
          <div
            style={{
              fontSize: portrait ? 56 : 64,
              fontWeight: 900,
              lineHeight: 1.15,
              letterSpacing: '-0.03em',
              color: PALETTE.ink,
            }}
          >
            切不切过去？
            <span style={{color: PALETTE.blue}}>按场景取舍</span>
          </div>

          <div
            style={{
              position: 'relative',
              width: 248,
              height: 58,
              transform: `scale(${(1.18 - 0.18 * Math.min(1, pStampSpring)).toFixed(3)}) rotate(-1.4deg)`,
              opacity: stampVisible ? Math.min(1, pStampSpring * 1.6) : 0,
            }}
          >
            <svg width={248} height={58} viewBox="0 0 248 58" style={{position: 'absolute', inset: 0}}>
              {roughStamp.map((p, idx) => (
                <path
                  key={idx}
                  d={p.d}
                  fill="rgba(254, 242, 242, 0.94)"
                  stroke={p.stroke}
                  strokeWidth={p.strokeWidth}
                  strokeLinecap="round"
                  {...safeEvolve(Math.max(0.01, pConfirm), p.d)}
                />
              ))}
            </svg>
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 24,
                fontWeight: 900,
                color: PALETTE.red,
              }}
            >
              删改发布必确认
            </div>
          </div>
        </div>

        {/* Three Clean Unnumbered Decision Cards (ZERO 01/02/03!) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: portrait ? '1fr' : 'repeat(3, 1fr)',
            gap: portrait ? 16 : 24,
            marginTop: portrait ? 4 : 14,
          }}
        >
          {rows.map((r) => {
            const active = r.prog > 0.12;
            return (
              <WarmCard
                key={r.title}
                style={{
                  padding: portrait ? '22px 24px' : '30px 28px',
                  transform: `scale(${(0.985 + 0.015 * r.prog).toFixed(4)})`,
                }}
                accentColor={active ? r.color : undefined}
              >
                <div style={{display: 'flex', flexDirection: 'column', gap: portrait ? 10 : 16, height: '100%'}}>
                  <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10}}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                        fontSize: 19,
                        fontWeight: 900,
                        color: r.color,
                        background: r.soft,
                        border: `1.5px solid ${r.color}44`,
                        borderRadius: 999,
                        padding: '5px 14px',
                      }}
                    >
                      <span style={{width: 8, height: 8, borderRadius: 4, background: r.color}} />
                      {r.tag}
                    </span>
                  </div>

                  <div style={{fontSize: portrait ? 28 : 30, fontWeight: 900, color: PALETTE.ink, lineHeight: 1.25}}>
                    {r.title}
                  </div>

                  <div style={{fontSize: portrait ? 23 : 24, fontWeight: 700, color: PALETTE.subInk, lineHeight: 1.48}}>
                    {r.underlineFinal ? (
                      <>
                        删改文件和对外发布，务必
                        <Underline color={PALETTE.red} strokeWidth={3} progress={pConfirm} seed={6310}>
                          <span style={{color: PALETTE.ink, fontWeight: 900}}>留一步手动确认</span>
                        </Underline>
                        。
                      </>
                    ) : (
                      r.desc
                    )}
                  </div>
                </div>
              </WarmCard>
            );
          })}
        </div>

        {/* Quiet Natural Personal Brand Closing Footer (ZERO "点赞关注") */}
        <div
          style={{
            marginTop: portrait ? 8 : 20,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: portrait ? '14px 22px' : '16px 26px',
            borderRadius: 18,
            background: 'rgba(255, 255, 255, 0.94)',
            border: `1.5px solid ${PALETTE.border}`,
          }}
        >
          <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
            <span style={{width: 10, height: 10, borderRadius: 5, background: PALETTE.blue}} />
            <span style={{fontSize: portrait ? 22 : 24, fontWeight: 900, color: PALETTE.ink}}>
              示例频道 · 实测拆解
            </span>
          </div>
          <span style={{fontSize: portrait ? 18 : 20, fontWeight: 700, color: PALETTE.muted}}>
            数据源自独立评测与官方安全报告
          </span>
        </div>
      </div>

      <SubtitleBarAstra cues={subtitles} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   Root Composition — Dual Aspect Ratio (9:16 XHS/WeChat/Douyin + 16:9 YouTube)
   ============================================================================ */
export const AstraReviewVideo: React.FC<AstraReviewVideoProps> = ({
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
  const totalF = Math.max(1, Math.ceil(totalSec * fps - 0.000001));
  const f5 = Math.max(1, totalF - (f1 + f2 + f3 + f4));

  return (
    <AbsoluteFill style={{backgroundColor: PALETTE.bg, fontFamily: FONT_SANS}}>
      {audioUrl ? <Audio src={staticFile(audioUrl)} /> : null}

      <Sequence from={0} durationInFrames={f1} name="P1-HookResults">
        <SceneP1Hook
          portrait={portrait}
          durationInFrames={f1}
          media={media}
          timing={timing.p1}
          subtitles={subtitles.p1}
        />
      </Sequence>

      <Sequence from={f1} durationInFrames={f2} name="P2-NewCapabilities">
        <SceneP2Capabilities
          portrait={portrait}
          media={media}
          timing={timing.p2}
          subtitles={subtitles.p2}
        />
      </Sequence>

      <Sequence from={f1 + f2} durationInFrames={f3} name="P3-ShortcomingsA">
        <SceneP3ShortcomingsA
          portrait={portrait}
          media={media}
          timing={timing.p3}
          subtitles={subtitles.p3}
        />
      </Sequence>

      <Sequence from={f1 + f2 + f3} durationInFrames={f4} name="P4-ShortcomingsB">
        <SceneP4ShortcomingsB
          portrait={portrait}
          media={media}
          timing={timing.p4}
          subtitles={subtitles.p4}
        />
      </Sequence>

      <Sequence from={f1 + f2 + f3 + f4} durationInFrames={f5} name="P5-VerdictClose">
        <SceneP5VerdictClose
          portrait={portrait}
          durationInFrames={f5}
          media={media}
          timing={timing.p5}
          subtitles={subtitles.p5}
        />
      </Sequence>
    </AbsoluteFill>
  );
};
