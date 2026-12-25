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
import {FONT_SANS, V3_COLORS, V3SubtitleCue, useSmoothFade} from './AppleV3DeviceUI';

export interface MacQwen4Media {
  p1OpenVideo: string;
  p1OpenFrames: number;
  p2aOpenVideo: string;
  p2aOpenFrames: number;
  p2LitImg: string;
  p3bBrightVideo: string;
  p3bBrightFrames: number;
  p4StudioImg: string;
  p5CloseVideo: string;
  p5CloseFrames: number;
}

export interface MacQwen4Timing {
  p1: {
    tTasks: number;
    tSpeed33: number;
    tSevenMin: number;
    tMemoryTight: number;
    tWindowLag: number;
  };
  p2: {
    tUpgrade48: number;
    tOffloadSsd: number;
    tDrop29: number;
    tLighter5: number;
    tBrowserOpen: number;
    tSpeed114: number;
    tTwoMin: number;
  };
  p3: {
    tBgSchedule: number;
    tHalved: number;
    tTimeout59: number;
    tFoundCause: number;
    tDiskThrottle: number;
    tInteractiveSwitch: number;
    tSurge127: number;
    tZeroError: number;
  };
  p4: {
    tTest128: number;
    tJsonFixed: number;
    tJsonSlower: number;
    tBatchSummary: number;
    tBatch4Way: number;
  };
  p5: {
    tNoGlobalPen: number;
    tKill4Way: number;
    tSingleReq: number;
    tIdle5Min: number;
    tOfficeSmooth: number;
  };
}

export type MacQwen4VideoProps = {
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
  timing: MacQwen4Timing;
  media: MacQwen4Media;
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
  objectPosition?: string;
}> = ({src, videoFrames, durationInFrames, startFromFrame = 0, objectPosition = 'center center'}) => {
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
        objectFit: 'cover',
        objectPosition,
      }}
    />
  );

  return (
    <AbsoluteFill style={{overflow: 'hidden', backgroundColor: '#F5F3EE'}}>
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

/* Subtle Ken Burns still backdrop for Nano Banana Pro editorial photography */
const SubtleStillBackdrop: React.FC<{
  src: string;
  scaleFrom?: number;
  scaleTo?: number;
  objectPosition?: string;
}> = ({src, scaleFrom = 1.0, scaleTo = 1.055, objectPosition = 'center bottom'}) => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const sc = interpolate(frame, [0, Math.max(1, durationInFrames)], [scaleFrom, scaleTo], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return (
    <AbsoluteFill style={{overflow: 'hidden', backgroundColor: '#F5F3EE'}}>
      {src ? (
        <Img
          src={staticFile(src)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition,
            transform: `scale(${sc.toFixed(4)})`,
            transformOrigin: 'center 75%',
          }}
        />
      ) : null}
    </AbsoluteFill>
  );
};

/* Soft directional light veil over photography/video (strictly ZERO backdropFilter) */
const EditorialVeil: React.FC<{portrait: boolean; strength?: number}> = ({portrait, strength = 1}) => {
  const topA = (0.86 * strength).toFixed(2);
  const midA = (0.58 * strength).toFixed(2);
  const bg = portrait
    ? `linear-gradient(180deg, rgba(247, 245, 240, ${topA}) 0%, rgba(247, 245, 240, ${midA}) 52%, rgba(247, 245, 240, 0.14) 74%, rgba(255,255,255,0) 88%)`
    : `linear-gradient(95deg, rgba(247, 245, 240, ${topA}) 0%, rgba(247, 245, 240, ${midA}) 56%, rgba(247, 245, 240, 0.16) 76%, rgba(255,255,255,0) 90%)`;
  return <AbsoluteFill style={{background: bg, pointerEvents: 'none'}} />;
};

/* Frosted Swiss-Grid Card Shell (translucent light paper + micro architectural grid, ZERO backdropFilter) */
const SwissCard: React.FC<{
  children: React.ReactNode;
  style?: React.CSSProperties;
  accentColor?: string;
  opacity?: number;
}> = ({children, style, accentColor, opacity = 1}) => (
  <div
    style={{
      position: 'relative',
      background: 'rgba(255, 255, 255, 0.93)',
      borderRadius: 26,
      border: accentColor ? `2px solid ${accentColor}` : '1.5px solid rgba(15, 23, 42, 0.09)',
      boxShadow: V3_COLORS.shadowLg,
      overflow: 'hidden',
      opacity,
      ...style,
    }}
  >
    <svg
      width="100%"
      height="100%"
      style={{position: 'absolute', inset: 0, opacity: 0.24, pointerEvents: 'none'}}
    >
      <defs>
        <pattern id="mq4-swiss-dots" width="24" height="24" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1" fill="#CBD5E1" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#mq4-swiss-dots)" />
    </svg>
    <div style={{position: 'relative', zIndex: 1}}>{children}</div>
  </div>
);

/* Smooth clamped progress helper */
function easeProg(t: number, startSec: number, durSec = 0.42): number {
  return interpolate(t, [startSec, startSec + durSec], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
}

/* Smooth spring progress helper */
function springProg(frame: number, fps: number, startSec: number): number {
  const s = Math.round(startSec * fps);
  if (frame < s) return 0;
  return spring({
    frame: frame - s,
    fps,
    config: {damping: 22, stiffness: 165, mass: 0.85},
  });
}

/* Balanced Subtitle Pill — strictly inside Xiaohongshu Safe Zone (bottom: 434px, left: 64px, right: 156px) */
const SubtitleBarMQ4: React.FC<{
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
      n += ch.charCodeAt(0) <= 0x00ff ? 0.56 : 1.0;
    }
    return n;
  };

  const splitPortraitLines = (text: string): string[] => {
    if (!portrait || visualLen(text) <= 17.5) {
      return [text];
    }
    for (const sep of ['，', '；', '。']) {
      const idx = text.indexOf(sep);
      if (idx > 0 && idx < text.length - 1) {
        const l1 = text.slice(0, idx + 1);
        const l2 = text.slice(idx + 1);
        if (visualLen(l1) >= 4.0 && visualLen(l2) >= 4.0 && visualLen(l1) <= 17.5 && visualLen(l2) <= 17.5) {
          return [l1, l2];
        }
      }
    }
    const mid = Math.ceil(text.length / 2);
    return [text.slice(0, mid), text.slice(mid)];
  };

  const lines = splitPortraitLines(active.text);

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
        <span style={{color: '#0071E3', fontWeight: 900}}>{hit}</span>
        {after}
      </>
    );
  };

  return (
    <div
      style={{
        position: 'absolute',
        left: portrait ? 64 : 160,
        right: portrait ? 156 : 160,
        bottom: portrait ? 434 : 38,
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none',
        zIndex: 40,
      }}
    >
      <div
        style={{
          background: 'rgba(255, 255, 255, 0.94)',
          border: '1.5px solid rgba(15, 23, 42, 0.09)',
          boxShadow: '0 10px 28px rgba(15, 23, 42, 0.11)',
          borderRadius: 20,
          padding: portrait ? '13px 24px' : '12px 30px',
          textAlign: 'center',
          fontFamily: FONT_SANS,
          fontSize: portrait ? 36 : 38,
          fontWeight: 800,
          lineHeight: 1.34,
          color: '#141619',
          letterSpacing: '-0.01em',
          maxWidth: '100%',
        }}
      >
        {lines.map((ln, idx) => (
          <div key={idx}>{renderLine(ln)}</div>
        ))}
      </div>
    </div>
  );
};

/* ============================================================================
   P1: 旧版痛点开场（Flow 实景慢推 + 磨砂瑞士网格基线卡随口播逐项展开）
   ============================================================================ */
const SceneP1Opening: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: MacQwen4Media;
  timing: MacQwen4Timing['p1'];
  subtitles: V3SubtitleCue[];
}> = ({portrait, durationInFrames, media, timing, subtitles}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const pTasks = springProg(frame, fps, timing.tTasks);
  const pCard = springProg(frame, fps, timing.tSpeed33 - 0.12);
  const pSpeed = easeProg(t, timing.tSpeed33, 0.55);
  const pSeven = easeProg(t, timing.tSevenMin, 0.55);
  const pMem = easeProg(t, timing.tMemoryTight, 0.55);
  const pSwap = easeProg(t, timing.tWindowLag, 0.5);

  const curTps = (33.8 * pSpeed).toFixed(1);
  const curSec = Math.round(415 * pSeven);
  const curGb = (34.5 * pMem).toFixed(1);
  const curSwaps = Math.round(69372 * pSwap).toLocaleString('en-US');

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS, backgroundColor: '#F5F3EE'}}>
      <NonLoopVideo
        src={media.p1OpenVideo}
        videoFrames={media.p1OpenFrames}
        durationInFrames={durationInFrames}
        objectPosition={portrait ? 'center bottom' : 'right bottom'}
      />
      <EditorialVeil portrait={portrait} strength={0.92} />

      {/* Safe-Zone Anchored Frosted Swiss Baseline Card */}
      <div
        style={{
          position: 'absolute',
          top: portrait ? 196 : 74,
          left: portrait ? 64 : 76,
          right: portrait ? 156 : undefined,
          width: portrait ? undefined : 920,
          zIndex: 10,
        }}
      >
        {/* Clean Editorial Scene Title */}
        <div
          style={{
            opacity: useSmoothFade(t, 0.12, 0.35),
            marginBottom: portrait ? 18 : 20,
          }}
        >
          <div
            style={{
              fontSize: portrait ? 56 : 62,
              fontWeight: 900,
              lineHeight: 1.18,
              color: '#141619',
              letterSpacing: '-0.03em',
            }}
          >
            苹果本跑本地千问
            <span style={{color: '#64748B'}}> · 升级前</span>
          </div>
          <div style={{marginTop: 8, fontSize: portrait ? 27 : 29, fontWeight: 700, color: '#475569'}}>
            64G 统一内存 · 旧版 Qwen3.6-8bit 实测基线
          </div>
        </div>

        {/* Early Dual Background-Task Capsules (appear on "帮后台整理网页和做摘要" so opening is immediately alive!) */}
        {pTasks > 0.01 ? (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 14,
              marginBottom: portrait ? 18 : 20,
              opacity: Math.min(1, pTasks * 1.4),
              transform: `translateY(${interpolate(pTasks, [0, 1], [16, 0]).toFixed(1)}px)`,
            }}
          >
            {[
              {title: '后台任务 01', desc: '自动整理抓取网页', dot: '#0071E3'},
              {title: '后台任务 02', desc: '外文信息批量摘要', dot: '#0EA5E9'},
            ].map((item) => (
              <div
                key={item.title}
                style={{
                  background: 'rgba(255, 255, 255, 0.92)',
                  border: '1.5px solid rgba(15, 23, 42, 0.09)',
                  boxShadow: '0 8px 22px rgba(15, 23, 42, 0.07)',
                  borderRadius: 18,
                  padding: portrait ? '11px 18px' : '12px 20px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <span
                  style={{
                    width: 11,
                    height: 11,
                    borderRadius: 6,
                    background: item.dot,
                    flexShrink: 0,
                  }}
                />
                <span style={{fontSize: portrait ? 22 : 24, fontWeight: 800, color: '#1E293B'}}>
                  {item.desc}
                </span>
              </div>
            ))}
          </div>
        ) : null}

        {/* Expanding Frosted Swiss Baseline Card */}
        {pCard > 0.01 ? (
          <SwissCard
            style={{
              padding: portrait ? '28px 30px' : '30px 36px',
              opacity: Math.min(1, pCard * 1.4),
              transform: `translateY(${interpolate(pCard, [0, 1], [24, 0]).toFixed(1)}px)`,
            }}
          >
            {/* Row 1: Speed 33.8 TPS */}
            <div style={{display: 'flex', alignItems: 'baseline', justifyContent: 'space-between'}}>
              <div style={{fontSize: portrait ? 27 : 29, fontWeight: 800, color: '#334155'}}>
                旧版 Qwen3.6 生成速度
              </div>
              <div style={{display: 'flex', alignItems: 'baseline', gap: 8}}>
                <span style={{fontSize: portrait ? 54 : 58, fontWeight: 900, color: '#475569', letterSpacing: '-0.03em'}}>
                  {curTps}
                </span>
                <span style={{fontSize: portrait ? 24 : 26, fontWeight: 800, color: '#64748B'}}>TPS</span>
              </div>
            </div>

            {/* Sluggish Progress Track (out of 130 TPS scale) */}
            <div
              style={{
                marginTop: 14,
                height: 22,
                borderRadius: 11,
                background: '#F1F5F9',
                border: '1px solid #E2E8F0',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${(26.5 * pSpeed).toFixed(2)}%`,
                  height: '100%',
                  borderRadius: 11,
                  background: '#94A3B8',
                }}
              />
            </div>

            {/* Row 2: 18 tasks ~7 min (415s) — organically expands in place (zero empty white void!) */}
            {pSeven > 0.01 ? (
              <div
                style={{
                  marginTop: Math.round(22 * pSeven),
                  paddingTop: Math.round(20 * pSeven),
                  borderTop: '1px solid rgba(15, 23, 42, 0.08)',
                  opacity: pSeven,
                  maxHeight: `${Math.round(92 * pSeven)}px`,
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{fontSize: portrait ? 26 : 28, fontWeight: 700, color: '#334155'}}>
                  18 条后台任务总耗时
                </div>
                <div
                  style={{
                    background: '#F8FAFC',
                    border: '1.5px solid #CBD5E1',
                    borderRadius: 14,
                    padding: '8px 18px',
                    fontSize: portrait ? 28 : 30,
                    fontWeight: 900,
                    color: '#334155',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {curSec} 秒 <span style={{fontSize: 22, fontWeight: 700, color: '#64748B'}}>（近 7 分钟）</span>
                </div>
              </div>
            ) : null}

            {/* Row 3: Memory tight 34.5 GB + Swapouts 69,372 — organically expands in place */}
            {pMem > 0.01 ? (
              <div
                style={{
                  marginTop: Math.round(22 * pMem),
                  paddingTop: Math.round(20 * pMem),
                  borderTop: '1px solid rgba(15, 23, 42, 0.08)',
                  opacity: pMem,
                  maxHeight: `${Math.round(210 * pMem)}px`,
                  overflow: 'hidden',
                }}
              >
                <div style={{display: 'flex', alignItems: 'baseline', justifyContent: 'space-between'}}>
                  <div style={{fontSize: portrait ? 26 : 28, fontWeight: 800, color: '#B45309'}}>
                    系统锁定内存吃紧
                  </div>
                  <div style={{fontSize: portrait ? 34 : 36, fontWeight: 900, color: '#EA580C'}}>
                    占 {curGb} GB
                  </div>
                </div>
                <div
                  style={{
                    marginTop: 12,
                    height: 20,
                    borderRadius: 10,
                    background: '#FEF3C7',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${(76 * pMem).toFixed(1)}%`,
                      height: '100%',
                      borderRadius: 10,
                      background: 'linear-gradient(90deg, #F59E0B 0%, #EA580C 100%)',
                    }}
                  />
                </div>

                {/* Swapout Spike Pill */}
                {pSwap > 0.01 ? (
                  <div
                    style={{
                      marginTop: 16,
                      opacity: pSwap,
                      background: '#FFF4EB',
                      border: '1.5px solid rgba(234, 88, 12, 0.35)',
                      borderRadius: 16,
                      padding: '12px 20px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <span style={{fontSize: portrait ? 24 : 26, fontWeight: 800, color: '#9A3412'}}>
                      硬盘换页激增 · 切窗口发卡
                    </span>
                    <span style={{fontSize: portrait ? 28 : 30, fontWeight: 900, color: '#DC2626'}}>
                      {curSwaps} 次
                    </span>
                  </div>
                ) : null}
              </div>
            ) : null}
          </SwissCard>
        ) : null}
      </div>

      <SubtitleBarMQ4 cues={subtitles} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   P2: 47.6 GB (磁盘 48.7 GB) → 29.2 GB 原地连续变形 + 33.8 → 114.2 TPS 提速条
   底片：前半段开盖亮屏实景动态 p2aOpenVideo（0 循环），后半段切 nano3 亮屏多标签浏览器实景
   ============================================================================ */
const SceneP2MemorySpeed: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: MacQwen4Media;
  timing: MacQwen4Timing['p2'];
  subtitles: V3SubtitleCue[];
}> = ({portrait, durationInFrames, media, timing, subtitles}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const cutBrowserFrame = Math.min(durationInFrames - 1, Math.max(1, Math.round(timing.tBrowserOpen * fps)));
  const p2bDurFrames = Math.max(1, durationInFrames - cutBrowserFrame);

  const p48 = easeProg(t, timing.tUpgrade48, 0.55);
  const pOffload = easeProg(t, timing.tOffloadSsd, 0.65);
  const pDrop29 = easeProg(t, timing.tDrop29, 0.6);
  const pLighter5 = easeProg(t, timing.tLighter5, 0.45);
  const pBrowser = easeProg(t, timing.tBrowserOpen, 0.45);
  const pSpeed114 = easeProg(t, timing.tSpeed114, 0.72);
  const pTwoMin = easeProg(t, timing.tTwoMin, 0.65);

  // Mathematically airtight memory baseline from blog-zhihu.md:
  // Full weights in RAM: 47.64 GB (disk 48.72 GB), PLE SSD offload: -18.47 GB -> Resident: 29.17 GB (47.6 - 18.5 = 29.1/29.2 GB)
  const fullRamPct = 74.4; // 47.64 / 64.0
  const residentRamPct = 45.6; // 29.17 / 64.0
  const targetRamPct = interpolate(pDrop29, [0, 1], [fullRamPct, residentRamPct]);
  const barWidthPct = targetRamPct * p48;
  const activeRamGb = p48 <= 0.01 ? 0 : interpolate(pDrop29, [0, 1], [47.6 * p48, 29.2]);
  // Only reveal white label inside blue bar once bar is wide enough (>= 30% track) -> ZERO overflow on light track!
  const innerLabelOpacity = interpolate(p48, [0.42, 0.74], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const idleHintOpacity = interpolate(p48, [0.0, 0.25], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Focus Spotlight: top memory diagram gently dims to 0.38 when bottom speed surge dominates
  const topCardOpacity = interpolate(pSpeed114, [0, 1], [1.0, 0.38]);

  // In-place speed morph: 33.8 -> 114.2 TPS
  const curTps = interpolate(pSpeed114, [0, 1], [33.8, 114.2]);
  const curTpsPct = interpolate(pSpeed114, [0, 1], [26.5, 89.5]);
  const curTaskSec = Math.round(interpolate(pTwoMin, [0, 1], [415, 122]));
  const curTaskPct = interpolate(pTwoMin, [0, 1], [100, 29.5]);

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS, backgroundColor: '#F5F3EE'}}>
      {/* First Half (0 .. tBrowserOpen): Live-action Open-Lid Lit-Screen MacBook Video (0-loop!) */}
      <Sequence from={0} durationInFrames={cutBrowserFrame}>
        <NonLoopVideo
          src={media.p2aOpenVideo}
          videoFrames={media.p2aOpenFrames}
          durationInFrames={cutBrowserFrame}
          objectPosition={portrait ? 'center bottom' : 'right bottom'}
        />
        <EditorialVeil portrait={portrait} strength={0.92} />
      </Sequence>

      {/* Second Half (tBrowserOpen .. end): Nano Banana 3 (nano3) Sunlit Open-Lid Browser Desktop */}
      <Sequence from={cutBrowserFrame} durationInFrames={p2bDurFrames}>
        <SubtleStillBackdrop
          src={media.p2LitImg}
          scaleFrom={1.0}
          scaleTo={1.045}
          objectPosition={portrait ? 'center bottom' : 'right bottom'}
        />
        <EditorialVeil portrait={portrait} strength={0.92} />
      </Sequence>

      <div
        style={{
          position: 'absolute',
          top: portrait ? 196 : 56,
          left: portrait ? 64 : 72,
          right: portrait ? 156 : undefined,
          width: portrait ? undefined : 1140,
          display: 'flex',
          flexDirection: 'column',
          gap: portrait ? 22 : 20,
          zIndex: 10,
        }}
      >
        {/* Scene Header */}
        <div style={{opacity: useSmoothFade(t, 0.08, 0.3)}}>
          <div
            style={{
              fontSize: portrait ? 52 : 56,
              fontWeight: 900,
              lineHeight: 1.18,
              color: '#141619',
              letterSpacing: '-0.03em',
            }}
          >
            升级新版引擎 + <span style={{color: '#0071E3'}}>千问 4（Q6）</span>
          </div>
          <div style={{marginTop: 6, fontSize: portrait ? 24 : 26, fontWeight: 700, color: '#475569'}}>
            磁盘体积 48.7 GB · 完整模型权重 47.6 GB（64G 统一内存实测）
          </div>
        </div>

        {/* CARD 1: In-Place Continuous Morphing Unified Memory Pipeline */}
        <SwissCard
          opacity={topCardOpacity}
          style={{padding: portrait ? '24px 26px' : '24px 32px'}}
        >
          <div style={{display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 14}}>
            <div style={{fontSize: portrait ? 26 : 28, fontWeight: 800, color: '#1E293B'}}>
              64 GB 统一内存实时占用
            </div>
            <div style={{display: 'flex', alignItems: 'baseline', gap: 10}}>
              {pDrop29 > 0.25 ? (
                <span
                  style={{
                    fontSize: portrait ? 24 : 26,
                    fontWeight: 700,
                    color: '#94A3B8',
                    textDecoration: 'line-through',
                  }}
                >
                  47.6 GB
                </span>
              ) : null}
              <span
                style={{
                  fontSize: portrait ? 42 : 46,
                  fontWeight: 900,
                  color: p48 <= 0.05 ? '#64748B' : pDrop29 > 0.35 ? '#16A34A' : '#0071E3',
                  letterSpacing: '-0.03em',
                }}
              >
                {p48 <= 0.05 ? '引擎就绪' : `${activeRamGb.toFixed(1)} GB`}
              </span>
            </div>
          </div>

          {/* 64 GB Unified Memory Track with Dashed Ghost Outline & In-Place Contraction */}
          <div
            style={{
              position: 'relative',
              height: portrait ? 68 : 64,
              borderRadius: 16,
              background: '#F1F5F9',
              border: '1.5px solid #E2E8F0',
              overflow: 'hidden',
            }}
          >
            {/* Clean Idle Hint BEFORE tUpgrade48 (dark slate on light track, fades out smoothly before blue bar expands!) */}
            {idleHintOpacity > 0.01 ? (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0 22px',
                  fontSize: portrait ? 22 : 24,
                  fontWeight: 700,
                  color: '#64748B',
                  opacity: idleHintOpacity,
                  zIndex: 1,
                }}
              >
                <span>oMLX 新版推理引擎已切换</span>
                <span>待载入 Qwen4 权重</span>
              </div>
            ) : null}

            {/* Dashed Ghost Outline of Original 47.6 GB (visible once offloaded) */}
            {pOffload > 0.05 ? (
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: `${fullRamPct}%`,
                  borderRight: '2.5px dashed #94A3B8',
                  background: 'rgba(226, 232, 240, 0.35)',
                  opacity: pOffload,
                }}
              />
            ) : null}

            {/* Old Qwen3.6 34.5 GB Reference Tick */}
            {pLighter5 > 0.05 ? (
              <div
                style={{
                  position: 'absolute',
                  left: '53.9%',
                  top: 0,
                  bottom: 0,
                  width: 3,
                  background: '#F97316',
                  opacity: pLighter5,
                  zIndex: 4,
                }}
              />
            ) : null}

            {/* Active Resident Model Block (STRICT overflow: hidden + innerLabelOpacity fade -> ZERO white-text leak!) */}
            {barWidthPct > 0.5 ? (
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: `${barWidthPct.toFixed(2)}%`,
                  background:
                    pDrop29 > 0.35
                      ? 'linear-gradient(90deg, #0071E3 0%, #16A34A 100%)'
                      : 'linear-gradient(90deg, #0071E3 0%, #3B82F6 100%)',
                  borderRadius: 14,
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  paddingLeft: 18,
                  color: '#FFFFFF',
                  fontSize: portrait ? 23 : 24,
                  fontWeight: 800,
                  whiteSpace: 'nowrap',
                  zIndex: 3,
                }}
              >
                <span style={{opacity: innerLabelOpacity}}>
                  {pDrop29 > 0.4 ? '常驻 29.2 GB' : 'Qwen4 权重 47.6 GB'}
                </span>
              </div>
            ) : null}

            {/* Freed Headroom Zone for Chrome + Daily Apps (cleanly right of 34.5GB orange reference line!) */}
            {pBrowser > 0.05 ? (
              <div
                style={{
                  position: 'absolute',
                  left: '55.8%',
                  right: 10,
                  top: 8,
                  bottom: 8,
                  borderRadius: 10,
                  background: 'rgba(236, 253, 243, 0.94)',
                  border: '1.5px solid rgba(22, 163, 74, 0.32)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: portrait ? 19 : 22,
                  fontWeight: 800,
                  color: '#15803D',
                  opacity: pBrowser,
                  zIndex: 2,
                  whiteSpace: 'nowrap',
                }}
              >
                浏览器 + 办公照常开
              </div>
            ) : null}
          </div>

          {/* Detached SSD Offload Chamber (47.6 - 18.5 = 29.1/29.2 GB, arithmetic 100% exact!) */}
          <div
            style={{
              marginTop: 16,
              display: 'flex',
              flexDirection: portrait ? 'column' : 'row',
              alignItems: portrait ? 'stretch' : 'center',
              justifyContent: 'space-between',
              gap: portrait ? 10 : 14,
              opacity: pOffload,
              transform: `translateY(${interpolate(pOffload, [0, 1], [-12, 0]).toFixed(1)}px)`,
            }}
          >
            <div
              style={{
                flex: 1,
                background: '#EBF4FF',
                border: '1.5px solid rgba(0, 113, 227, 0.28)',
                borderRadius: 16,
                padding: '11px 18px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <span style={{fontSize: portrait ? 22 : 23, fontWeight: 800, color: '#0369A1', whiteSpace: 'nowrap'}}>
                ↓ PLE 词表放硬盘（SSD mmap 按需读）
              </span>
              <span style={{fontSize: portrait ? 24 : 25, fontWeight: 900, color: '#0071E3', whiteSpace: 'nowrap'}}>
                -18.5 GB
              </span>
            </div>

            {pLighter5 > 0.05 ? (
              <div
                style={{
                  background: '#ECFDF3',
                  border: '1.5px solid rgba(22, 163, 74, 0.32)',
                  borderRadius: 16,
                  padding: '11px 18px',
                  fontSize: portrait ? 22 : 23,
                  fontWeight: 900,
                  color: '#15803D',
                  whiteSpace: 'nowrap',
                  textAlign: 'center',
                  opacity: pLighter5,
                }}
              >
                比旧版轻 5.3 GB · 全程 0 换页
              </div>
            ) : null}
          </div>
        </SwissCard>

        {/* CARD 2: Dynamic Throughput Surge (33.8 -> 114.2 TPS) + Duration Shrink (415s -> 122s) */}
        {pSpeed114 > 0.02 ? (
          <SwissCard
            accentColor="rgba(0, 113, 227, 0.36)"
            style={{
              padding: portrait ? '26px 28px' : '26px 34px',
              opacity: Math.min(1, pSpeed114 * 2.2),
              transform: `translateY(${interpolate(pSpeed114, [0, 1], [22, 0]).toFixed(1)}px)`,
            }}
          >
            <div style={{display: 'flex', alignItems: 'baseline', justifyContent: 'space-between'}}>
              <div style={{fontSize: portrait ? 27 : 29, fontWeight: 800, color: '#1E293B'}}>
                前台实测生成速度
              </div>
              <div style={{display: 'flex', alignItems: 'baseline', gap: 12}}>
                <span style={{fontSize: portrait ? 26 : 28, fontWeight: 700, color: '#94A3B8', textDecoration: 'line-through'}}>
                  33.8
                </span>
                <span style={{fontSize: portrait ? 24 : 26, fontWeight: 800, color: '#94A3B8'}}>→</span>
                <span style={{fontSize: portrait ? 56 : 58, fontWeight: 900, color: '#0071E3', letterSpacing: '-0.03em'}}>
                  {curTps.toFixed(1)} TPS
                </span>
              </div>
            </div>

            <div
              style={{
                marginTop: 14,
                height: 28,
                borderRadius: 14,
                background: '#F1F5F9',
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              {/* Ghost marker for old 33.8 TPS */}
              <div
                style={{
                  position: 'absolute',
                  left: '26.5%',
                  top: 0,
                  bottom: 0,
                  width: 2.5,
                  background: '#94A3B8',
                  zIndex: 3,
                }}
              />
              <div
                style={{
                  width: `${curTpsPct.toFixed(2)}%`,
                  height: '100%',
                  borderRadius: 14,
                  background: 'linear-gradient(90deg, #3B82F6 0%, #0071E3 100%)',
                }}
              />
            </div>

            {/* Duration Shrink Bar: 415s -> 122s */}
            {pTwoMin > 0.02 ? (
              <div
                style={{
                  marginTop: 22,
                  paddingTop: 18,
                  borderTop: '1px solid rgba(15, 23, 42, 0.08)',
                  opacity: Math.min(1, pTwoMin * 2.0),
                }}
              >
                <div style={{display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 10}}>
                  <div style={{fontSize: portrait ? 25 : 27, fontWeight: 800, color: '#334155'}}>
                    18 条任务总耗时
                  </div>
                  <div style={{display: 'flex', alignItems: 'baseline', gap: 10}}>
                    <span style={{fontSize: 24, fontWeight: 700, color: '#94A3B8', textDecoration: 'line-through'}}>
                      415s
                    </span>
                    <span style={{fontSize: 22, fontWeight: 800, color: '#94A3B8'}}>→</span>
                    <span style={{fontSize: portrait ? 38 : 40, fontWeight: 900, color: '#16A34A'}}>
                      {curTaskSec} 秒
                    </span>
                    <span style={{fontSize: 22, fontWeight: 800, color: '#15803D'}}>（快 3.39×）</span>
                  </div>
                </div>
                <div style={{position: 'relative', height: 18, borderRadius: 9, background: '#F1F5F9', overflow: 'hidden'}}>
                  <div
                    style={{
                      width: `${curTaskPct.toFixed(1)}%`,
                      height: '100%',
                      borderRadius: 9,
                      background: '#16A34A',
                    }}
                  />
                </div>
              </div>
            ) : null}
          </SwissCard>
        ) : null}
      </div>

      <SubtitleBarMQ4 cues={subtitles} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   P3: 后台限速排查（前半段暖白高留白 + 脱敏浅色 macOS 日志/plist UI 界面 → 后半段切日光亮屏 MacBook 真动态 3B）
   ============================================================================ */
const SceneP3LaunchdBreakthrough: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: MacQwen4Media;
  timing: MacQwen4Timing['p3'];
  subtitles: V3SubtitleCue[];
}> = ({portrait, durationInFrames, media, timing, subtitles}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const cutBrightFrame = Math.min(durationInFrames - 1, Math.max(1, Math.round(timing.tInteractiveSwitch * fps)));
  const brightDurFrames = Math.max(1, durationInFrames - cutBrightFrame);

  const pBg = easeProg(t, timing.tBgSchedule, 0.45);
  const pHalved = easeProg(t, timing.tHalved, 0.55);
  const pTimeout = easeProg(t, timing.tTimeout59, 0.5);
  const pCause = easeProg(t, timing.tFoundCause, 0.45);
  const pDisk = easeProg(t, timing.tDiskThrottle, 0.45);
  const pSwitch = easeProg(t, timing.tInteractiveSwitch, 0.48);
  const pSurge = easeProg(t, timing.tSurge127, 0.65);
  const pZero = easeProg(t, timing.tZeroError, 0.45);

  const inDiagnosis = t >= timing.tFoundCause && t < timing.tInteractiveSwitch;
  const inRecovered = t >= timing.tInteractiveSwitch;

  const timeoutNum = Math.round(59 * pTimeout);
  const surgeTps = interpolate(pSurge, [0, 1], [77.0, 127.4]);
  const surgePct = interpolate(pSurge, [0, 1], [60.0, 100.0]);
  const ioBarPct = inRecovered
    ? interpolate(pSwitch, [0, 1], [26, 100])
    : interpolate(pDisk, [0, 1], [82, 26]);

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS, backgroundColor: '#F4F5F7'}}>
      {/* First & Middle Segment (0 .. tInteractiveSwitch): Clean Nano Banana 3 Warm Architectural Daylight Stage (ZERO closed laptop!) */}
      <Sequence from={0} durationInFrames={cutBrightFrame}>
        <SubtleStillBackdrop
          src={media.p4StudioImg}
          scaleFrom={1.0}
          scaleTo={1.045}
          objectPosition={portrait ? 'center bottom' : 'right bottom'}
        />
        <EditorialVeil portrait={portrait} strength={0.86} />
      </Sequence>

      {/* Recovered Segment (tInteractiveSwitch .. end): Sunlit Open-Lid Lit-Screen MacBook Live Video (0-loop!) */}
      <Sequence from={cutBrightFrame} durationInFrames={brightDurFrames}>
        <NonLoopVideo
          src={media.p3bBrightVideo}
          videoFrames={media.p3bBrightFrames}
          durationInFrames={brightDurFrames}
          objectPosition={portrait ? 'center bottom' : 'right bottom'}
        />
        <EditorialVeil portrait={portrait} strength={0.88} />
      </Sequence>

      {/* Foreground Dynamic Swiss Chart + Authentic Apple Light-Mode Console Log & Plist Switch */}
      <div
        style={{
          position: 'absolute',
          top: portrait ? 192 : 52,
          left: portrait ? 64 : 72,
          right: portrait ? 156 : undefined,
          width: portrait ? undefined : 1140,
          display: 'flex',
          flexDirection: 'column',
          gap: portrait ? 18 : 16,
          zIndex: 10,
        }}
      >
        {/* Dynamic Title responding to State */}
        <div>
          <div
            style={{
              fontSize: portrait ? 50 : 54,
              fontWeight: 900,
              lineHeight: 1.18,
              color: '#141619',
              letterSpacing: '-0.03em',
            }}
          >
            {inRecovered ? (
              <>
                改交互模式重载 · <span style={{color: '#16A34A'}}>冲到 127.4 TPS</span>
              </>
            ) : inDiagnosis ? (
              <>
                元凶定位 · <span style={{color: '#EA580C'}}>后台优先级被压到最低</span>
              </>
            ) : (
              <>
                挂进系统后台 · <span style={{color: '#EA580C'}}>速度突然腰斩</span>
              </>
            )}
          </div>
        </div>

        {/* MAIN 3-BAR THROUGHPUT COMPARISON CARD (Persists across entire P3, mutating in place!) */}
        <SwissCard
          opacity={inDiagnosis ? 0.44 : 1}
          accentColor={inRecovered && pSurge > 0.3 ? 'rgba(22, 163, 74, 0.42)' : undefined}
          style={{padding: portrait ? '22px 26px' : '22px 30px'}}
        >
          <div style={{display: 'flex', flexDirection: 'column', gap: portrait ? 16 : 14}}>
            {/* Bar 1 (Dark Orange): Background PRI=4 */}
            <div style={{opacity: Math.max(0.25, pHalved)}}>
              <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 7}}>
                <span style={{fontSize: portrait ? 24 : 26, fontWeight: 800, color: '#9A3412'}}>
                  后台 Background（PRI=4）
                </span>
                <span style={{fontSize: portrait ? 28 : 30, fontWeight: 900, color: '#EA580C'}}>
                  {pHalved > 0.1 ? '45~77 TPS' : '检测中...'}
                </span>
              </div>
              <div style={{height: 22, borderRadius: 11, background: '#FFF7ED', overflow: 'hidden'}}>
                <div
                  style={{
                    width: `${(52 * pHalved).toFixed(1)}%`,
                    height: '100%',
                    borderRadius: 11,
                    background: 'linear-gradient(90deg, #F97316 0%, #C2410C 100%)',
                  }}
                />
              </div>
              {pTimeout > 0.05 ? (
                <div
                  style={{
                    marginTop: 7,
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: portrait ? 21 : 22,
                    fontWeight: 800,
                    color: '#DC2626',
                    opacity: pTimeout,
                  }}
                >
                  <span>PLE 读盘超时（单次飙至 13.9 ms）</span>
                  <span>{timeoutNum} 次 / 小时</span>
                </div>
              ) : null}
            </div>

            {/* Bar 2 (Light Blue): Foreground 114.2 TPS */}
            <div style={{opacity: Math.max(0.3, pBg)}}>
              <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 7}}>
                <span style={{fontSize: portrait ? 24 : 26, fontWeight: 800, color: '#1E3A8A'}}>
                  前台终端直跑基线
                </span>
                <span style={{fontSize: portrait ? 28 : 30, fontWeight: 900, color: '#0071E3'}}>
                  114.2 TPS
                </span>
              </div>
              <div style={{height: 22, borderRadius: 11, background: '#EFF6FF', overflow: 'hidden'}}>
                <div
                  style={{
                    width: `${(89.6 * Math.max(0.25, pBg)).toFixed(1)}%`,
                    height: '100%',
                    borderRadius: 11,
                    background: 'linear-gradient(90deg, #60A5FA 0%, #0071E3 100%)',
                  }}
                />
              </div>
            </div>

            {/* Bar 3 (Fresh Emerald Green): Interactive PRI=31 -> 127.4 TPS */}
            {inRecovered ? (
              <div
                style={{
                  paddingTop: 12,
                  borderTop: '1.5px solid rgba(22, 163, 74, 0.22)',
                  opacity: Math.min(1, pSwitch * 2.0),
                }}
              >
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 7}}>
                  <span style={{fontSize: portrait ? 25 : 27, fontWeight: 900, color: '#14532D'}}>
                    改 Interactive（PRI=31）
                  </span>
                  <span style={{fontSize: portrait ? 38 : 40, fontWeight: 900, color: '#16A34A', letterSpacing: '-0.02em'}}>
                    {pSurge > 0.05 ? `${surgeTps.toFixed(1)} TPS` : '重载中...'}
                  </span>
                </div>
                <div style={{height: 26, borderRadius: 13, background: '#ECFDF3', overflow: 'hidden'}}>
                  <div
                    style={{
                      width: `${(pSurge > 0.02 ? surgePct : 35 * pSwitch).toFixed(1)}%`,
                      height: '100%',
                      borderRadius: 13,
                      background: 'linear-gradient(90deg, #22C55E 0%, #16A34A 100%)',
                    }}
                  />
                </div>
                <div
                  style={{
                    marginTop: 9,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 10,
                  }}
                >
                  <span style={{fontSize: portrait ? 21 : 22, fontWeight: 800, color: '#15803D'}}>
                    bootout + bootstrap 完整重载
                  </span>
                  {pZero > 0.05 ? (
                    <span
                      style={{
                        background: '#16A34A',
                        color: '#FFFFFF',
                        borderRadius: 12,
                        padding: '5px 15px',
                        fontSize: portrait ? 22 : 24,
                        fontWeight: 900,
                        opacity: pZero,
                      }}
                    >
                      59 次超时 → 0 超时
                    </span>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>
        </SwissCard>

        {/* AUTHENTIC APPLE LIGHT-MODE CONSOLE LOG WINDOW (tTimeout59 .. tFoundCause — ZERO dark terminal!) */}
        {t >= timing.tTimeout59 - 0.1 && t < timing.tFoundCause ? (
          <SwissCard
            accentColor="rgba(234, 88, 12, 0.36)"
            style={{
              padding: portrait ? '18px 22px' : '18px 26px',
              opacity: Math.min(1, pTimeout * 1.8),
              transform: `translateY(${interpolate(pTimeout, [0, 1], [16, 0]).toFixed(1)}px)`,
            }}
          >
            {/* Subtle macOS Light Window Chrome */}
            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12}}>
              <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
                <span style={{width: 11, height: 11, borderRadius: 6, background: '#FCA5A5'}} />
                <span style={{width: 11, height: 11, borderRadius: 6, background: '#FCD34D'}} />
                <span style={{width: 11, height: 11, borderRadius: 6, background: '#86EFAC'}} />
                <span style={{marginLeft: 6, fontSize: portrait ? 20 : 22, fontWeight: 800, color: '#475569'}}>
                  系统日志 · oMLX 后台读盘告警（脱敏）
                </span>
              </div>
              <span style={{fontSize: portrait ? 20 : 21, fontWeight: 900, color: '#DC2626'}}>
                {timeoutNum} 次超时
              </span>
            </div>

            <div style={{display: 'flex', flexDirection: 'column', gap: 8, fontFamily: 'Menlo, ui-monospace, SFMono-Regular, monospace'}}>
              {[
                {ts: '10:14:02', ms: '13.9 ms', note: 'PLE: warm gather timeout'},
                {ts: '10:15:18', ms: '11.4 ms', note: 'PLE: warm gather timeout'},
                {ts: '10:17:41', ms: '10.8 ms', note: 'SSD mmap I/O throttled'},
              ].map((row, idx) => (
                <div
                  key={row.ts}
                  style={{
                    background: idx === 0 ? '#FEF2F2' : '#FFF7ED',
                    border: '1px solid rgba(234, 88, 12, 0.20)',
                    borderRadius: 10,
                    padding: portrait ? '8px 14px' : '8px 16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: portrait ? 18 : 20,
                    fontWeight: 700,
                    color: '#9A3412',
                  }}
                >
                  <span>
                    [{row.ts}] WARN · {row.note}
                  </span>
                  <span style={{color: '#DC2626', fontWeight: 900}}>{row.ms}</span>
                </div>
              ))}
            </div>
          </SwissCard>
        ) : null}

        {/* AUTHENTIC APPLE LIGHT-MODE PLIST CONFIG INSPECTOR (tFoundCause .. end — morphs orange -> green in place!) */}
        {t >= timing.tFoundCause ? (
          <SwissCard
            accentColor={inRecovered ? 'rgba(22, 163, 74, 0.40)' : 'rgba(234, 88, 12, 0.42)'}
            style={{
              padding: portrait ? '20px 24px' : '20px 28px',
              opacity: Math.min(1, pCause * 1.8),
              transform: `translateY(${interpolate(pCause, [0, 1], [16, 0]).toFixed(1)}px)`,
            }}
          >
            {/* Subtle macOS Light Property List Header */}
            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12}}>
              <div style={{display: 'flex', alignItems: 'center', gap: 9}}>
                <span style={{width: 11, height: 11, borderRadius: 6, background: '#FCA5A5'}} />
                <span style={{width: 11, height: 11, borderRadius: 6, background: '#FCD34D'}} />
                <span style={{width: 11, height: 11, borderRadius: 6, background: '#86EFAC'}} />
                <span style={{marginLeft: 6, fontSize: portrait ? 21 : 23, fontWeight: 800, color: '#334155'}}>
                  com.demo.local-llm.plist
                </span>
              </div>
              <div
                style={{
                  background: inRecovered ? '#ECFDF3' : '#FFF4EB',
                  border: `1.5px solid ${inRecovered ? 'rgba(22,163,74,0.38)' : 'rgba(234,88,12,0.42)'}`,
                  color: inRecovered ? '#15803D' : '#C2410C',
                  borderRadius: 12,
                  padding: '5px 14px',
                  fontSize: portrait ? 21 : 22,
                  fontWeight: 900,
                }}
              >
                {inRecovered ? 'Interactive · PRI=31' : 'Background · PRI=4'}
              </div>
            </div>

            {/* Plist Key-Value Light Inspector Row */}
            <div
              style={{
                background: inRecovered ? '#F0FDF4' : '#FFF7ED',
                border: `1px solid ${inRecovered ? 'rgba(22,163,74,0.22)' : 'rgba(234,88,12,0.22)'}`,
                borderRadius: 12,
                padding: '10px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontFamily: 'Menlo, ui-monospace, SFMono-Regular, monospace',
                fontSize: portrait ? 19 : 21,
                fontWeight: 800,
              }}
            >
              <span style={{color: '#475569'}}>&lt;key&gt;ProcessType&lt;/key&gt;</span>
              <span style={{color: inRecovered ? '#15803D' : '#C2410C'}}>
                {inRecovered ? 'Interactive' : 'Background'}
              </span>
            </div>

            {pDisk > 0.05 ? (
              <div
                style={{
                  marginTop: 12,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  opacity: pDisk,
                }}
              >
                <div
                  style={{
                    flex: 1,
                    height: 16,
                    borderRadius: 8,
                    background: '#F1F5F9',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${ioBarPct.toFixed(1)}%`,
                      height: '100%',
                      borderRadius: 8,
                      background: inRecovered ? '#16A34A' : '#EA580C',
                    }}
                  />
                </div>
                <span
                  style={{
                    fontSize: portrait ? 21 : 23,
                    fontWeight: 800,
                    color: inRecovered ? '#15803D' : '#C2410C',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {inRecovered ? 'SSD mmap 读盘全速恢复' : 'CPU 与读盘 I/O 被限速'}
                </span>
              </div>
            ) : null}
          </SwissCard>
        ) : null}
      </div>

      <SubtitleBarMQ4 cues={subtitles} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   P4: 128 次多并发对照（Nano Banana 3 暖白高留白建筑光影舞台 + 双栏镜像对照）
   ============================================================================ */
const SceneP4Concurrency128: React.FC<{
  portrait: boolean;
  media: MacQwen4Media;
  timing: MacQwen4Timing['p4'];
  subtitles: V3SubtitleCue[];
}> = ({portrait, media, timing, subtitles}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const pHead = easeProg(t, timing.tTest128, 0.45);
  const pJson = easeProg(t, timing.tJsonFixed, 0.5);
  const pSlower = easeProg(t, timing.tJsonSlower, 0.65);
  const pBatch = easeProg(t, timing.tBatchSummary, 0.5);
  const p4Way = easeProg(t, timing.tBatch4Way, 0.65);

  // @henryz Focus Spotlight Dimming between Lane A (JSON) and Lane B (4-way Summary)
  const laneAOpacity =
    t < timing.tJsonFixed
      ? 0.92
      : t < timing.tBatchSummary
      ? 1.0
      : interpolate(pBatch, [0, 1], [1.0, 0.36]);

  const laneBOpacity =
    t < timing.tJsonFixed
      ? 0.92
      : t < timing.tBatchSummary
      ? interpolate(pJson, [0, 1], [0.92, 0.30])
      : interpolate(pBatch, [0, 1], [0.30, 1.0]);

  // Lane A bar stretches LONGER (65.0s -> 78.9s | 74% -> 94%)
  const json2Sec = interpolate(pSlower, [0, 1], [65.0, 78.9]);
  const json2Pct = interpolate(pSlower, [0, 1], [74, 94]);

  // Lane B 4 parallel lanes start strictly aligned to 1-way 32.8s (86%) BEFORE tBatch4Way,
  // then compress cleanly in-place to 22.3s (58.5%) -> exact mathematical mirror of Lane A!
  const batch4Sec = interpolate(p4Way, [0, 1], [32.8, 22.3]);

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS, backgroundColor: '#F5F3EE'}}>
      <SubtleStillBackdrop
        src={media.p4StudioImg}
        scaleFrom={1.0}
        scaleTo={1.04}
        objectPosition={portrait ? 'center bottom' : 'right bottom'}
      />
      <EditorialVeil portrait={portrait} strength={0.86} />

      <div
        style={{
          position: 'absolute',
          top: portrait ? 196 : 64,
          left: portrait ? 64 : 72,
          right: portrait ? 156 : 72,
          zIndex: 10,
          display: 'flex',
          flexDirection: 'column',
          gap: portrait ? 22 : 24,
        }}
      >
        {/* Scene Title */}
        <div style={{opacity: Math.max(0.2, pHead)}}>
          <div
            style={{
              fontSize: portrait ? 52 : 58,
              fontWeight: 900,
              lineHeight: 1.18,
              color: '#141619',
              letterSpacing: '-0.03em',
            }}
          >
            128 次多并发实测 · <span style={{color: '#0071E3'}}>反直觉对照</span>
          </div>
          <div style={{marginTop: 8, fontSize: portrait ? 26 : 28, fontWeight: 700, color: '#475569'}}>
            16 档真机对照 · 100% 校验通过 · 全程 0 换页
          </div>
        </div>

        {/* Dual-Lane Comparison Cards (Vertical Stack on 9:16, Side-by-Side on 16:9) */}
        <div
          style={{
            display: 'flex',
            flexDirection: portrait ? 'column' : 'row',
            gap: portrait ? 20 : 28,
            alignItems: 'stretch',
          }}
        >
          {/* LANE A (Warm Orange Warning): json_object 2-way slower by 21.4% */}
          <SwissCard
            opacity={laneAOpacity}
            accentColor={pSlower > 0.2 ? 'rgba(234, 88, 12, 0.45)' : undefined}
            style={{flex: 1, padding: portrait ? '24px 26px' : '28px 32px'}}
          >
            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16}}>
              <div style={{fontSize: portrait ? 28 : 30, fontWeight: 900, color: '#9A3412'}}>
                带 json_object 格式约束
              </div>
              {pSlower > 0.15 ? (
                <div
                  style={{
                    background: '#FFF4EB',
                    border: '1.5px solid rgba(234, 88, 12, 0.38)',
                    color: '#DC2626',
                    borderRadius: 12,
                    padding: '6px 14px',
                    fontSize: portrait ? 23 : 24,
                    fontWeight: 900,
                    opacity: pSlower,
                  }}
                >
                  反慢 21.4%
                </div>
              ) : null}
            </div>

            {/* 1-way baseline bar */}
            <div style={{marginBottom: 14}}>
              <div style={{display: 'flex', justifyContent: 'space-between', fontSize: 22, fontWeight: 700, color: '#475569', marginBottom: 6}}>
                <span>1 并发（满血单路加速）</span>
                <span style={{fontWeight: 900, color: '#334155'}}>65.0s</span>
              </div>
              <div style={{height: 22, borderRadius: 11, background: '#F1F5F9', overflow: 'hidden'}}>
                <div style={{width: '74%', height: '100%', borderRadius: 11, background: '#64748B'}} />
              </div>
            </div>

            {/* 2-way stretched slower bar */}
            <div>
              <div style={{display: 'flex', justifyContent: 'space-between', fontSize: 23, fontWeight: 800, color: '#C2410C', marginBottom: 6}}>
                <span>2 并发（触发单路回退）</span>
                <span style={{fontSize: 27, fontWeight: 900}}>{json2Sec.toFixed(1)}s</span>
              </div>
              <div style={{height: 26, borderRadius: 13, background: '#FFF7ED', overflow: 'hidden'}}>
                <div
                  style={{
                    width: `${json2Pct.toFixed(1)}%`,
                    height: '100%',
                    borderRadius: 13,
                    background: 'linear-gradient(90deg, #FB923C 0%, #DC2626 100%)',
                  }}
                />
              </div>
            </div>

            <div style={{marginTop: 14, fontSize: 21, fontWeight: 700, color: '#64748B'}}>
              结构化抓取独占 1 槽最快，不混跑多并发
            </div>
          </SwissCard>

          {/* LANE B (Fresh Emerald Green): Unconstrained Batch Summary 4-way compresses 86% (32.8s) -> 58.5% (22.3s) */}
          <SwissCard
            opacity={laneBOpacity}
            accentColor={p4Way > 0.2 ? 'rgba(22, 163, 74, 0.45)' : undefined}
            style={{flex: 1, padding: portrait ? '24px 26px' : '28px 32px'}}
          >
            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16}}>
              <div style={{fontSize: portrait ? 28 : 30, fontWeight: 900, color: '#14532D'}}>
                无约束批量中文摘要
              </div>
              {p4Way > 0.15 ? (
                <div
                  style={{
                    background: '#ECFDF3',
                    border: '1.5px solid rgba(22, 163, 74, 0.38)',
                    color: '#15803D',
                    borderRadius: 12,
                    padding: '6px 14px',
                    fontSize: portrait ? 23 : 24,
                    fontWeight: 900,
                    opacity: p4Way,
                  }}
                >
                  省时 32.1%
                </div>
              ) : null}
            </div>

            {/* 1-way baseline bar */}
            <div style={{marginBottom: 14}}>
              <div style={{display: 'flex', justifyContent: 'space-between', fontSize: 22, fontWeight: 700, color: '#475569', marginBottom: 6}}>
                <span>1 并发（40 条摘要串行）</span>
                <span style={{fontWeight: 900, color: '#334155'}}>32.8s</span>
              </div>
              <div style={{height: 22, borderRadius: 11, background: '#F1F5F9', overflow: 'hidden'}}>
                <div style={{width: '86%', height: '100%', borderRadius: 11, background: '#64748B'}} />
              </div>
            </div>

            {/* 4-way parallel green lanes: start aligned at 86% (32.8s) and compress smoothly to 58.5% (22.3s)! */}
            <div>
              <div style={{display: 'flex', justifyContent: 'space-between', fontSize: 23, fontWeight: 800, color: '#15803D', marginBottom: 6}}>
                <span>4 并发（激活多路批处理）</span>
                <span style={{fontSize: 27, fontWeight: 900}}>{batch4Sec.toFixed(1)}s</span>
              </div>
              <div style={{display: 'flex', flexDirection: 'column', gap: 5}}>
                {[0, 1, 2, 3].map((laneIdx) => {
                  const laneCompress = easeProg(t, timing.tBatch4Way + laneIdx * 0.05, 0.58);
                  const laneW = interpolate(laneCompress, [0, 1], [86.0, 58.5]);
                  return (
                    <div
                      key={laneIdx}
                      style={{
                        height: 8,
                        borderRadius: 4,
                        background: '#ECFDF3',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: `${laneW.toFixed(1)}%`,
                          height: '100%',
                          borderRadius: 4,
                          background: laneCompress > 0.05 ? '#16A34A' : '#86EFAC',
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            <div style={{marginTop: 14, fontSize: 21, fontWeight: 700, color: '#15803D'}}>
              聚合 101.8 TPS · 折合约 6,470 条 / 小时
            </div>
          </SwissCard>
        </div>
      </div>

      <SubtitleBarMQ4 cues={subtitles} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   P5: 稳态收尾（Flow 柔和日光书桌慢拉 + 克制磨砂双要点卡）
   ============================================================================ */
const SceneP5SteadyClose: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: MacQwen4Media;
  timing: MacQwen4Timing['p5'];
  subtitles: V3SubtitleCue[];
}> = ({portrait, durationInFrames, media, timing, subtitles}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const pCard1 = springProg(frame, fps, timing.tNoGlobalPen);
  const pKill = easeProg(t, timing.tKill4Way, 0.45);
  const pSingle = easeProg(t, timing.tSingleReq, 0.45);
  const pCard2 = springProg(frame, fps, timing.tIdle5Min);
  const pUnload = easeProg(t, timing.tIdle5Min + 0.35, 1.3);
  const pOffice = easeProg(t, timing.tOfficeSmooth, 0.45);

  const memLeftGb = interpolate(pUnload, [0, 1], [29.2, 0.0]);
  const card1Dim = t >= timing.tIdle5Min ? interpolate(pCard2, [0, 1], [1.0, 0.56]) : 1.0;

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS, backgroundColor: '#F6F3EC'}}>
      <NonLoopVideo
        src={media.p5CloseVideo}
        videoFrames={media.p5CloseFrames}
        durationInFrames={durationInFrames}
        objectPosition={portrait ? 'center bottom' : 'right bottom'}
      />
      <EditorialVeil portrait={portrait} strength={0.92} />

      <div
        style={{
          position: 'absolute',
          top: portrait ? 202 : 76,
          left: portrait ? 64 : 76,
          right: portrait ? 156 : undefined,
          width: portrait ? undefined : 960,
          display: 'flex',
          flexDirection: 'column',
          gap: portrait ? 22 : 22,
          zIndex: 10,
        }}
      >
        <div style={{opacity: useSmoothFade(t, 0.08, 0.3)}}>
          <div
            style={{
              fontSize: portrait ? 52 : 58,
              fontWeight: 900,
              lineHeight: 1.18,
              color: '#141619',
              letterSpacing: '-0.03em',
            }}
          >
            长期后台运行的<span style={{color: '#16A34A'}}>两条稳态要点</span>
          </div>
        </div>

        {/* Steady Point 1: Anti-repetition only on single request */}
        {pCard1 > 0.01 ? (
          <SwissCard
            opacity={Math.min(1, pCard1 * 1.4) * card1Dim}
            style={{
              padding: portrait ? '24px 28px' : '26px 32px',
              transform: `translateY(${interpolate(pCard1, [0, 1], [22, 0]).toFixed(1)}px)`,
            }}
          >
            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12}}>
              <div style={{fontSize: portrait ? 28 : 30, fontWeight: 900, color: '#141619'}}>
                01 · 防复读惩罚只加单路
              </div>
              <div
                style={{
                  background: '#FFF4EB',
                  border: '1.5px solid rgba(234, 88, 12, 0.35)',
                  color: '#C2410C',
                  borderRadius: 12,
                  padding: '6px 14px',
                  fontSize: portrait ? 21 : 22,
                  fontWeight: 800,
                }}
              >
                全局保持零惩罚
              </div>
            </div>

            <div
              style={{
                marginTop: 14,
                fontSize: portrait ? 23 : 25,
                fontWeight: 700,
                color: '#475569',
                lineHeight: 1.45,
                opacity: Math.max(0.35, pKill),
              }}
            >
              写进全局配置会直接关掉 4 并发加速
            </div>

            {pSingle > 0.05 ? (
              <div
                style={{
                  marginTop: 14,
                  background: '#ECFDF3',
                  border: '1.5px solid rgba(22, 163, 74, 0.32)',
                  borderRadius: 14,
                  padding: '11px 18px',
                  fontSize: portrait ? 23 : 24,
                  fontWeight: 800,
                  color: '#15803D',
                  opacity: pSingle,
                }}
              >
                ✓ 单条请求按需加 1.05 · 完整保住 4 并发提速
              </div>
            ) : null}
          </SwissCard>
        ) : null}

        {/* Steady Point 2: 300s Idle Auto-Unload Returning ~29 GB */}
        {pCard2 > 0.01 ? (
          <SwissCard
            accentColor="rgba(22, 163, 74, 0.38)"
            opacity={Math.min(1, pCard2 * 1.4)}
            style={{
              padding: portrait ? '24px 28px' : '26px 32px',
              transform: `translateY(${interpolate(pCard2, [0, 1], [22, 0]).toFixed(1)}px)`,
            }}
          >
            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12}}>
              <div style={{fontSize: portrait ? 28 : 30, fontWeight: 900, color: '#141619'}}>
                02 · 闲置 300 秒自动卸载
              </div>
              <div
                style={{
                  background: '#ECFDF3',
                  border: '1.5px solid rgba(22, 163, 74, 0.35)',
                  color: '#15803D',
                  borderRadius: 12,
                  padding: '6px 14px',
                  fontSize: portrait ? 22 : 23,
                  fontWeight: 900,
                }}
              >
                归还约 29 GB
              </div>
            </div>

            {/* Animated RAM Drain Bar: 29.2 GB -> 0.0 GB */}
            <div style={{marginTop: 16}}>
              <div style={{display: 'flex', justifyContent: 'space-between', fontSize: 22, fontWeight: 800, color: '#334155', marginBottom: 8}}>
                <span>模型常驻内存自动释放</span>
                <span style={{color: memLeftGb < 2 ? '#16A34A' : '#0071E3'}}>
                  {memLeftGb < 0.8 ? '已归还系统（余量回弹至 86%）' : `${memLeftGb.toFixed(1)} GB`}
                </span>
              </div>
              <div style={{height: 20, borderRadius: 10, background: '#ECFDF3', border: '1px solid rgba(22,163,74,0.22)', overflow: 'hidden'}}>
                <div
                  style={{
                    width: `${((memLeftGb / 29.2) * 100).toFixed(1)}%`,
                    height: '100%',
                    borderRadius: 10,
                    background: '#0071E3',
                  }}
                />
              </div>
            </div>

            {pOffice > 0.05 ? (
              <div
                style={{
                  marginTop: 14,
                  fontSize: portrait ? 23 : 25,
                  fontWeight: 800,
                  color: '#15803D',
                  opacity: pOffice,
                }}
              >
                ✓ 白天开着浏览器正常办公，完全不挡事
              </div>
            ) : null}
          </SwissCard>
        ) : null}
      </div>

      <SubtitleBarMQ4 cues={subtitles} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   MAIN COMPOSITION — MacQwen4Video (9:16 & 16:9 Unified Composition)
   ============================================================================ */
export const MacQwen4Video: React.FC<MacQwen4VideoProps> = ({
  platform,
  fps,
  audioUrl,
  durations,
  timing,
  media,
  subtitles,
}) => {
  const portrait = platform === 'xiaohongshu';
  const f1 = Math.round(durations.p1 * fps);
  const f2 = Math.round(durations.p2 * fps);
  const f3 = Math.round(durations.p3 * fps);
  const f4 = Math.round(durations.p4 * fps);
  const totalSec = durations.p1 + durations.p2 + durations.p3 + durations.p4 + durations.p5;
  const totalF = Math.max(1, Math.ceil(totalSec * fps - 0.000001));
  const f5 = Math.max(1, totalF - (f1 + f2 + f3 + f4));

  return (
    <AbsoluteFill style={{backgroundColor: '#F5F3EE'}}>
      {audioUrl ? <Audio src={staticFile(audioUrl)} /> : null}

      <Sequence from={0} durationInFrames={f1}>
        <SceneP1Opening
          portrait={portrait}
          durationInFrames={f1}
          media={media}
          timing={timing.p1}
          subtitles={subtitles.p1}
        />
      </Sequence>

      <Sequence from={f1} durationInFrames={f2}>
        <SceneP2MemorySpeed
          portrait={portrait}
          durationInFrames={f2}
          media={media}
          timing={timing.p2}
          subtitles={subtitles.p2}
        />
      </Sequence>

      <Sequence from={f1 + f2} durationInFrames={f3}>
        <SceneP3LaunchdBreakthrough
          portrait={portrait}
          durationInFrames={f3}
          media={media}
          timing={timing.p3}
          subtitles={subtitles.p3}
        />
      </Sequence>

      <Sequence from={f1 + f2 + f3} durationInFrames={f4}>
        <SceneP4Concurrency128
          portrait={portrait}
          media={media}
          timing={timing.p4}
          subtitles={subtitles.p4}
        />
      </Sequence>

      <Sequence from={f1 + f2 + f3 + f4} durationInFrames={f5}>
        <SceneP5SteadyClose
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
