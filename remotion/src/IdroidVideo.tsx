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
import {FONT_SANS, V3_COLORS, V3SubtitleCue} from './AppleV3DeviceUI';

export interface IdroidMedia {
  stillMode: boolean;
  // Dynamic videos (used when stillMode === false)
  p1HookVideo: string;
  p1HookFrames: number;
  p3DeskVideo: string;
  p3DeskFrames: number;
  p5OutroVideo: string;
  p5OutroFrames: number;
  // Zero-credit Nano Banana 3 stills (used in still-animatic mode AND P2/P4 stages)
  p1HookStill: string;
  p3DeskStill: string;
  p5OutroStill: string;
  stageWarmImg: string;
  // Official clean screenshots (framed inside warm-white magazine bezels)
  shotHomeImg: string;
  shotKernelImg: string;
  shotReqImg: string;
  shotGithubImg: string;
}

export interface IdroidTiming {
  p1: {
    tStars: number;
    tOpenApp: number;
    tIosDesktop: number;
    tNoFlash: number;
    tUninstall: number;
  };
  p2: {
    tNotEmu: number;
    tSameChip: number;
    tRewriteKernel: number;
    tNativeRun: number;
  };
  p3: {
    tUnpack2m: number;
    tBoot1m: number;
    tSnapdragonGpu: number;
    tFps120: number;
    tFeatures: number;
    tApk16: number;
    tDownload11g: number;
  };
  p4: {
    tReq50g: number;
    tNonSnapdragon: number;
    tAppStoreLock: number;
    tSafariIpa: number;
  };
  p5: {
    tEarlyDev: number;
    tSparePhone: number;
  };
}

export type IdroidVideoProps = {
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
  timing: IdroidTiming;
  media: IdroidMedia;
  subtitles: {
    p1: V3SubtitleCue[];
    p2: V3SubtitleCue[];
    p3: V3SubtitleCue[];
    p4: V3SubtitleCue[];
    p5: V3SubtitleCue[];
  };
};

/* ============================================================================
   Shared Visual Primitives — Warm Alabaster Personal Brand Kit (ZERO backdropFilter)
   ============================================================================ */

const NonLoopVideo: React.FC<{
  src: string;
  videoFrames: number;
  durationInFrames: number;
  startFromFrame?: number;
  objectPosition?: string;
}> = ({src, videoFrames, durationInFrames, startFromFrame = 0, objectPosition = 'center bottom'}) => {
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
    <AbsoluteFill style={{overflow: 'hidden', backgroundColor: '#F6F3EE'}}>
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
    <AbsoluteFill style={{overflow: 'hidden', backgroundColor: '#F6F3EE'}}>
      {src ? (
        <Img
          src={staticFile(src)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition,
            transform: `scale(${sc.toFixed(4)})`,
            transformOrigin: 'center 72%',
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
}> = ({stillMode, videoSrc, videoFrames, stillSrc, durationInFrames, objectPosition = 'center bottom'}) => {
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
  const topA = (0.88 * strength).toFixed(2);
  const midA = (0.64 * strength).toFixed(2);
  const bg = portrait
    ? `linear-gradient(180deg, rgba(246, 243, 238, ${topA}) 0%, rgba(246, 243, 238, ${midA}) 56%, rgba(246, 243, 238, 0.16) 78%, rgba(255,255,255,0) 92%)`
    : `linear-gradient(95deg, rgba(246, 243, 238, ${topA}) 0%, rgba(246, 243, 238, ${midA}) 58%, rgba(246, 243, 238, 0.18) 78%, rgba(255,255,255,0) 92%)`;
  return <AbsoluteFill style={{background: bg, pointerEvents: 'none'}} />;
};

const SwissCard: React.FC<{
  children: React.ReactNode;
  style?: React.CSSProperties;
  accentColor?: string;
  opacity?: number;
}> = ({children, style, accentColor, opacity = 1}) => (
  <div
    style={{
      position: 'relative',
      background: 'rgba(255, 255, 255, 0.95)',
      borderRadius: 24,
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
      style={{position: 'absolute', inset: 0, opacity: 0.22, pointerEvents: 'none'}}
    >
      <defs>
        <pattern id="idroid-swiss-dots" width="24" height="24" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1" fill="#CBD5E1" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#idroid-swiss-dots)" />
    </svg>
    <div style={{position: 'relative', zIndex: 1}}>{children}</div>
  </div>
);

/* Official Screenshot Framed in Clean Warm-White Editorial Bezel (isolates dark webpage cleanly) */
const EditorialScreenshotFrame: React.FC<{
  src: string;
  caption: string;
  height: number;
  objectPosition?: string;
  objectFit?: 'cover' | 'contain';
  bgColor?: string;
  scale?: number;
  highlightBorder?: string;
}> = ({
  src,
  caption,
  height,
  objectPosition = 'center center',
  objectFit = 'contain',
  bgColor = '#050605',
  scale = 1.0,
  highlightBorder,
}) => (
  <div
    style={{
      background: '#FFFFFF',
      borderRadius: 20,
      border: highlightBorder ? `2px solid ${highlightBorder}` : '1.5px solid rgba(15, 23, 42, 0.11)',
      boxShadow: V3_COLORS.shadowMd,
      padding: 10,
      overflow: 'hidden',
    }}
  >
    {/* Minimal window chrome strip */}
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '2px 8px 8px',
      }}
    >
      <div style={{display: 'flex', alignItems: 'center', gap: 6}}>
        <div style={{width: 9, height: 9, borderRadius: 5, background: '#E2E8F0'}} />
        <div style={{width: 9, height: 9, borderRadius: 5, background: '#E2E8F0'}} />
        <div style={{width: 9, height: 9, borderRadius: 5, background: '#E2E8F0'}} />
      </div>
      <div style={{fontSize: 19, fontWeight: 700, color: '#64748B', letterSpacing: '0.01em'}}>
        {caption}
      </div>
    </div>
    <div
      style={{
        width: '100%',
        height,
        borderRadius: 13,
        overflow: 'hidden',
        background: bgColor,
        border: '1px solid rgba(15, 23, 42, 0.08)',
      }}
    >
      {src ? (
        <Img
          src={staticFile(src)}
          style={{
            width: '100%',
            height: '100%',
            objectFit,
            objectPosition,
            transform: `scale(${scale.toFixed(4)})`,
            transformOrigin: 'center center',
          }}
        />
      ) : null}
    </div>
  </div>
);

/* Personal Brand Header Line — ZERO PPT section numbering, quiet right-aligned signature */
const BrandTopStrip: React.FC<{portrait: boolean}> = ({portrait}) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'flex-end',
      marginBottom: portrait ? 10 : 12,
    }}
  >
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        fontSize: portrait ? 20 : 21,
        fontWeight: 700,
        color: '#64748B',
        letterSpacing: '0.04em',
      }}
    >
      <span
        style={{
          width: 8,
          height: 8,
          borderRadius: 4,
          backgroundColor: '#0071E3',
          display: 'inline-block',
        }}
      />
      <span>示例频道 · 开源拆解</span>
    </div>
  </div>
);

function easeProg(t: number, startSec: number, durSec = 0.42): number {
  return interpolate(t, [startSec, startSec + durSec], [0, 1], {
    easing: Easing.out(Easing.cubic),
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
    config: {damping: 22, stiffness: 170, mass: 0.85},
  });
}

/* Subtitle Bar — strictly inside Xiaohongshu Safe Zone [64..924] x [188..1486] */
const SubtitleBarIdroid: React.FC<{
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
    for (const sep of ['，', '；', '。', '、']) {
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
          background: 'rgba(255, 255, 255, 0.95)',
          border: '1.5px solid rgba(15, 23, 42, 0.09)',
          boxShadow: '0 10px 28px rgba(15, 23, 42, 0.11)',
          borderRadius: 20,
          padding: portrait ? '13px 24px' : '12px 30px',
          textAlign: 'center',
          fontFamily: FONT_SANS,
          fontSize: portrait ? 35 : 38,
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
   P1: 钩子开场 — 首帧自带完整骨架 + 3,500+ Stars 计数 + 官网亮屏实拍 + 三不承诺胶囊
   ============================================================================ */
const SceneP1Hook: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: IdroidMedia;
  timing: IdroidTiming['p1'];
  subtitles: V3SubtitleCue[];
}> = ({portrait, durationInFrames, media, timing, subtitles}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const pStars = easeProg(t, timing.tStars, 0.55);
  const pOpen = easeProg(t, timing.tOpenApp, 0.48);
  const pDesk = easeProg(t, timing.tIosDesktop, 0.45);
  const pNo1 = springProg(frame, fps, timing.tNoFlash);
  const pNo2 = springProg(frame, fps, timing.tNoFlash + 0.55);
  const pNo3 = springProg(frame, fps, timing.tNoFlash + 1.15);
  const pUninst = springProg(frame, fps, timing.tUninstall);

  const starNum = Math.round(3500 * pStars).toLocaleString('en-US');
  // Keep 1.0x unclipped frame so "打开 App, 就是 iOS." never clips off the left edge
  const shotZoom = 1.0;

  const badges = [
    {label: '不刷机', p: pNo1},
    {label: '不解锁', p: pNo2},
    {label: '不动原数据', p: pNo3},
    {label: '卸载即清空', p: pUninst},
  ];

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS, backgroundColor: '#F6F3EE'}}>
      <BackdropSlot
        stillMode={media.stillMode}
        videoSrc={media.p1HookVideo}
        videoFrames={media.p1HookFrames}
        stillSrc={media.p1HookStill}
        durationInFrames={durationInFrames}
        objectPosition={portrait ? 'center bottom' : 'right center'}
      />
      <EditorialVeil portrait={portrait} strength={0.94} />

      {/* Main Editorial Stage — Frame 0 already shows complete headline & card skeleton */}
      <div
        style={{
          position: 'absolute',
          top: portrait ? 204 : 58,
          left: portrait ? 78 : 88,
          right: portrait ? 170 : 88,
          display: 'flex',
          flexDirection: portrait ? 'column' : 'row',
          gap: portrait ? 18 : 38,
          alignItems: portrait ? 'stretch' : 'flex-start',
        }}
      >
        {/* Left / Top Editorial Column */}
        <div style={{flex: portrait ? undefined : 1.05, minWidth: 0}}>
          <BrandTopStrip portrait={portrait} />

          <div
            style={{
              fontSize: portrait ? 62 : 70,
              fontWeight: 900,
              lineHeight: 1.14,
              letterSpacing: '-0.032em',
              color: '#111317',
            }}
          >
            安卓装普通软件
            <br />
            直进<span style={{color: '#0071E3'}}>原版苹果桌面</span>
          </div>

          {/* Star Metric Card (present on frame 0 as clean skeleton, ticks live at tStars) */}
          <SwissCard style={{marginTop: portrait ? 18 : 26, padding: portrait ? '18px 24px' : '22px 28px'}}>
            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12}}>
              <div>
                <div style={{fontSize: portrait ? 21 : 23, fontWeight: 700, color: '#64748B'}}>
                  GitHub 开源项目 · iDroid
                </div>
                <div style={{marginTop: 6, display: 'flex', alignItems: 'baseline', gap: 10}}>
                  <span
                    style={{
                      fontSize: portrait ? 52 : 60,
                      fontWeight: 900,
                      color: pStars > 0.05 ? '#0071E3' : '#94A3B8',
                      letterSpacing: '-0.03em',
                    }}
                  >
                    {pStars > 0.05 ? `${starNum}+` : '1 天爆火'}
                  </span>
                  <span style={{fontSize: portrait ? 24 : 26, fontWeight: 800, color: '#334155'}}>
                    Stars
                  </span>
                </div>
              </div>
              <div
                style={{
                  background: pOpen > 0.1 ? '#ECFDF3' : '#F1F5F9',
                  border: pOpen > 0.1 ? '1.5px solid rgba(22,163,74,0.34)' : '1.5px solid rgba(15,23,42,0.08)',
                  color: pOpen > 0.1 ? '#15803D' : '#64748B',
                  borderRadius: 16,
                  padding: portrait ? '10px 16px' : '12px 20px',
                  fontSize: portrait ? 22 : 24,
                  fontWeight: 800,
                  whiteSpace: 'nowrap',
                }}
              >
                普通 APK 直开
              </div>
            </div>

            {/* Four Promise Pills — skeleton visible from Frame 0, illuminate sequentially */}
            <div
              style={{
                marginTop: 18,
                display: 'flex',
                flexWrap: 'wrap',
                gap: 10,
              }}
            >
              {badges.map((b) => {
                const active = b.p > 0.05;
                return (
                  <div
                    key={b.label}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: portrait ? '9px 16px' : '10px 18px',
                      borderRadius: 14,
                      background: active ? '#ECFDF3' : '#F8FAFC',
                      border: active
                        ? '1.5px solid rgba(22, 163, 74, 0.36)'
                        : '1.5px solid rgba(15, 23, 42, 0.07)',
                      color: active ? '#15803D' : '#94A3B8',
                      fontSize: portrait ? 23 : 24,
                      fontWeight: 800,
                      transform: `scale(${(0.96 + 0.04 * Math.min(1, b.p)).toFixed(3)})`,
                    }}
                  >
                    <span>{active ? '✓' : '·'}</span>
                    <span>{b.label}</span>
                  </div>
                );
              })}
            </div>
          </SwissCard>
        </div>

        {/* Right / Bottom Official Screenshot Card (framed cleanly on warm white) */}
        <div
          style={{
            flex: portrait ? undefined : 0.95,
            minWidth: 0,
            marginTop: portrait ? 0 : 12,
          }}
        >
          <EditorialScreenshotFrame
            src={media.shotHomeImg}
            caption="官方演示页 · idroid.run"
            height={portrait ? 485 : 680}
            objectFit="contain"
            bgColor="#050605"
            objectPosition="center center"
            scale={shotZoom}
            highlightBorder={pDesk > 0.2 ? 'rgba(0, 113, 227, 0.55)' : undefined}
          />
        </div>
      </div>

      <SubtitleBarIdroid cues={subtitles} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   P2: 原理反转 — 同对象原地连续变形（左栏划掉卡顿模拟器 + 右栏 arm64 不动、XNU 退场换 ikernel）
   ============================================================================ */
const SceneP2Kernel: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: IdroidMedia;
  timing: IdroidTiming['p2'];
  subtitles: V3SubtitleCue[];
}> = ({portrait, media, timing, subtitles}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const pNotEmu = easeProg(t, timing.tNotEmu, 0.42);
  const pSameChip = easeProg(t, timing.tSameChip, 0.45);
  const pSwap = easeProg(t, timing.tRewriteKernel, 0.52);
  const pNative = easeProg(t, timing.tNativeRun, 0.48);

  const emuDim = interpolate(pNotEmu, [0, 1], [1, 0.42]);
  const xnuSlide = interpolate(pSwap, [0, 1], [0, -110]);
  const xnuOpacity = interpolate(pSwap, [0, 0.55], [1, 0], {extrapolateRight: 'clamp'});
  const ikernelSlide = interpolate(pSwap, [0.18, 1], [110, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const ikernelOpacity = interpolate(pSwap, [0.18, 0.72], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS, backgroundColor: '#F6F3EE'}}>
      <SubtleStillBackdrop src={media.stageWarmImg} scaleFrom={1.0} scaleTo={1.04} objectPosition="center center" />
      <EditorialVeil portrait={portrait} strength={0.78} />

      <div
        style={{
          position: 'absolute',
          top: portrait ? 204 : 40,
          left: portrait ? 78 : 88,
          right: portrait ? 170 : 88,
          display: 'flex',
          flexDirection: 'column',
          gap: portrait ? 16 : 16,
        }}
      >
        <div>
          <BrandTopStrip portrait={portrait} />
          <div
            style={{
              fontSize: portrait ? 56 : 58,
              fontWeight: 900,
              lineHeight: 1.14,
              letterSpacing: '-0.03em',
              color: '#111317',
            }}
          >
            不是卡顿模拟器 · <span style={{color: '#16A34A'}}>只换底层内核</span>
          </div>
        </div>

        {/* Main Architecture Morphing Board (complete skeleton visible from Frame 0) */}
        <div
          style={{
            display: 'flex',
            flexDirection: portrait ? 'column' : 'row',
            gap: portrait ? 16 : 24,
            alignItems: 'stretch',
          }}
        >
          {/* Left / Top: Traditional Emulator Card (gets red slash + spotlight dim at tNotEmu) */}
          <SwissCard
            style={{
              flex: portrait ? undefined : 0.78,
              padding: portrait ? '18px 22px' : '20px 24px',
              position: 'relative',
            }}
            opacity={emuDim}
            accentColor={pNotEmu > 0.15 ? 'rgba(220, 38, 38, 0.35)' : undefined}
          >
            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
              <div style={{fontSize: portrait ? 26 : 28, fontWeight: 900, color: '#475569'}}>
                传统模拟器 / 虚拟机
              </div>
              <div
                style={{
                  background: pNotEmu > 0.15 ? '#FEF2F2' : '#FFF7ED',
                  color: pNotEmu > 0.15 ? '#DC2626' : '#C2410C',
                  borderRadius: 12,
                  padding: '6px 14px',
                  fontSize: 21,
                  fontWeight: 800,
                }}
              >
                {pNotEmu > 0.15 ? '✕ 不是这种' : '指令翻译'}
              </div>
            </div>

            <div
              style={{
                marginTop: 14,
                display: 'flex',
                flexDirection: portrait ? 'row' : 'column',
                gap: 10,
              }}
            >
              <div
                style={{
                  flex: 1,
                  background: '#F8FAFC',
                  borderRadius: 14,
                  padding: '12px 16px',
                  border: '1px solid rgba(15,23,42,0.08)',
                  fontSize: 22,
                  fontWeight: 700,
                  color: '#64748B',
                  textAlign: 'center',
                }}
              >
                软件模拟整套 CPU
              </div>
              <div
                style={{
                  flex: 1,
                  background: '#FFF7ED',
                  borderRadius: 14,
                  padding: '12px 16px',
                  border: '1px solid rgba(234,88,12,0.22)',
                  fontSize: 22,
                  fontWeight: 800,
                  color: '#C2410C',
                  textAlign: 'center',
                }}
              >
                层层转译 · 卡成幻灯片
              </div>
            </div>

            {/* Animated Red Strike-through Slash */}
            {pNotEmu > 0.02 ? (
              <svg
                width="100%"
                height="100%"
                viewBox="0 0 400 180"
                preserveAspectRatio="none"
                style={{position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 5}}
              >
                <line
                  x1="24"
                  y1="156"
                  x2={24 + 352 * pNotEmu}
                  y2={156 - 132 * pNotEmu}
                  stroke="#DC2626"
                  strokeWidth="8"
                  strokeLinecap="round"
                  opacity="0.86"
                />
              </svg>
            ) : null}
          </SwissCard>

          {/* Right / Main: iDroid Same-Object In-Place Kernel Morph Stack */}
          <SwissCard
            style={{
              flex: portrait ? undefined : 1.22,
              padding: portrait ? '20px 24px' : '20px 26px',
            }}
            accentColor={pSwap > 0.2 ? 'rgba(22, 163, 74, 0.42)' : 'rgba(0, 113, 227, 0.28)'}
          >
            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: portrait ? 14 : 10}}>
              <div style={{fontSize: portrait ? 27 : 28, fontWeight: 900, color: '#111317'}}>
                iDroid 原生运行架构
              </div>
              <div
                style={{
                  background: pNative > 0.2 ? '#ECFDF3' : '#EBF4FF',
                  color: pNative > 0.2 ? '#15803D' : '#0071E3',
                  borderRadius: 12,
                  padding: '6px 14px',
                  fontSize: 21,
                  fontWeight: 800,
                }}
              >
                {pNative > 0.2 ? '✓ 原版代码直通芯片' : '同构原生'}
              </div>
            </div>

            {/* 3-Layer Stack: Top iOS Code -> Middle Kernel Morph Slot -> Bottom Shared arm64 Chip */}
            <div style={{display: 'flex', flexDirection: 'column', gap: portrait ? 12 : 9}}>
              {/* Layer 1: Unmodified iOS User Space */}
              <div
                style={{
                  borderRadius: 16,
                  padding: portrait ? '14px 20px' : '11px 20px',
                  background: pNative > 0.2 ? '#EBF4FF' : '#F8FAFC',
                  border: pNative > 0.2 ? '2px solid rgba(0,113,227,0.45)' : '1.5px solid rgba(15,23,42,0.09)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <div style={{fontSize: portrait ? 25 : 26, fontWeight: 900, color: '#0F172A'}}>
                    原版 iOS 系统与应用代码
                  </div>
                  <div style={{fontSize: 19, fontWeight: 600, color: '#475569', marginTop: 2}}>
                    SpringBoard · 系统框架未修改
                  </div>
                </div>
                <div style={{fontSize: 22, fontWeight: 900, color: '#0071E3'}}>
                  {pNative > 0.2 ? '↓ 直接原生跑' : 'arm64 二进制'}
                </div>
              </div>

              {/* Layer 2: IN-PLACE KERNEL SWAP SLOT (XNU slides out -> ikernel snaps in!) */}
              <div
                style={{
                  position: 'relative',
                  height: portrait ? 78 : 74,
                  borderRadius: 16,
                  background: '#F1F5F9',
                  overflow: 'hidden',
                  border: pSwap > 0.35 ? '2px solid #16A34A' : '1.5px dashed rgba(15,23,42,0.22)',
                }}
              >
                {/* Old XNU Kernel sliding out */}
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    padding: '0 22px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    background: '#F8FAFC',
                    opacity: xnuOpacity,
                    transform: `translateX(${xnuSlide.toFixed(1)}px)`,
                  }}
                >
                  <span style={{fontSize: portrait ? 25 : 27, fontWeight: 800, color: '#64748B'}}>
                    Apple XNU 内核
                  </span>
                  <span style={{fontSize: 21, fontWeight: 700, color: '#94A3B8'}}>仅 iPhone 原生拥有</span>
                </div>

                {/* New ikernel snapping into the exact same slot */}
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    padding: '0 22px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    background: '#ECFDF3',
                    opacity: ikernelOpacity,
                    transform: `translateX(${ikernelSlide.toFixed(1)}px)`,
                  }}
                >
                  <div>
                    <div style={{fontSize: portrait ? 26 : 29, fontWeight: 900, color: '#15803D'}}>
                      ikernel · 重写底层管家
                    </div>
                    <div style={{fontSize: 19, fontWeight: 700, color: '#166534'}}>
                      在安卓 App 内直接应答 iOS 系统调用
                    </div>
                  </div>
                  <div
                    style={{
                      background: '#16A34A',
                      color: '#FFFFFF',
                      borderRadius: 10,
                      padding: '6px 14px',
                      fontSize: 21,
                      fontWeight: 900,
                    }}
                  >
                    已顶替 XNU
                  </div>
                </div>
              </div>

              {/* Layer 3: Shared arm64 Processor Foundation (stays rock solid) */}
              <div
                style={{
                  borderRadius: 16,
                  padding: portrait ? '14px 20px' : '11px 20px',
                  background: pSameChip > 0.15 ? '#EFF6FF' : '#F8FAFC',
                  border: pSameChip > 0.15 ? '2px solid #0071E3' : '1.5px solid rgba(15,23,42,0.1)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <div style={{fontSize: portrait ? 25 : 26, fontWeight: 900, color: '#0F172A'}}>
                    安卓手机处理器（arm64）
                  </div>
                  <div style={{fontSize: 19, fontWeight: 600, color: '#475569', marginTop: 2}}>
                    与苹果芯片同构底子 · 零 CPU 模拟开销
                  </div>
                </div>
                <div
                  style={{
                    background: '#0071E3',
                    color: '#FFFFFF',
                    borderRadius: 10,
                    padding: '6px 14px',
                    fontSize: 20,
                    fontWeight: 800,
                  }}
                >
                  同款架构
                </div>
              </div>
            </div>
          </SwissCard>
        </div>

        {/* Official Architecture Proof Inset */}
        <div
          style={{
            width: '100%',
            maxWidth: portrait ? undefined : 920,
            alignSelf: portrait ? undefined : 'center',
          }}
        >
          <EditorialScreenshotFrame
            src={media.shotKernelImg}
            caption="官方原理对比 · idroid.run（只换掉了内核）"
            height={portrait ? 345 : 275}
            objectFit="contain"
            bgColor="#050605"
            objectPosition="center center"
            highlightBorder={pSwap > 0.35 ? 'rgba(22, 163, 74, 0.45)' : undefined}
          />
        </div>
      </div>

      <SubtitleBarIdroid cues={subtitles} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   P3: 速度与机制 — 作者测试机速度条 + 120 FPS 硬件加速 + 16.2MB 安装包直下 11GB 固件
   ============================================================================ */
const SceneP3Speed: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: IdroidMedia;
  timing: IdroidTiming['p3'];
  subtitles: V3SubtitleCue[];
}> = ({portrait, durationInFrames, media, timing, subtitles}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const pUnpack = easeProg(t, timing.tUnpack2m, 0.55);
  const pBoot = easeProg(t, timing.tBoot1m, 0.55);
  const pGpu = easeProg(t, timing.tSnapdragonGpu, 0.45);
  const pFps = easeProg(t, timing.tFps120, 0.65);
  const pFeat1 = springProg(frame, fps, timing.tFeatures);
  const pFeat2 = springProg(frame, fps, timing.tFeatures + 0.45);
  const pFeat3 = springProg(frame, fps, timing.tFeatures + 0.90);

  // Smooth phase shift at tApk16 (from speed metrics -> APK/firmware flow + GitHub repo evidence)
  const pPhaseB = easeProg(t, timing.tApk16, 0.42);
  const pDl11g = easeProg(t, timing.tDownload11g, 0.65);

  const curFps = Math.round(30 + 90 * pFps);

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS, backgroundColor: '#F6F3EE'}}>
      <BackdropSlot
        stillMode={media.stillMode}
        videoSrc={media.p3DeskVideo}
        videoFrames={media.p3DeskFrames}
        stillSrc={media.p3DeskStill}
        durationInFrames={durationInFrames}
        objectPosition={portrait ? 'center bottom' : 'right bottom'}
      />
      <EditorialVeil portrait={portrait} strength={0.92} />

      <div
        style={{
          position: 'absolute',
          top: portrait ? 204 : 56,
          left: portrait ? 78 : 88,
          right: portrait ? 170 : 88,
          display: 'flex',
          flexDirection: 'column',
          gap: portrait ? 16 : 24,
        }}
      >
        <div>
          <BrandTopStrip portrait={portrait} />
          <div
            style={{
              fontSize: portrait ? 56 : 64,
              fontWeight: 900,
              lineHeight: 1.14,
              letterSpacing: '-0.03em',
              color: '#111317',
            }}
          >
            {pPhaseB < 0.5 ? (
              <>
                开机不到 1 分钟 · 最高 <span style={{color: '#16A34A'}}>120 帧</span>
              </>
            ) : (
              <>
                <span style={{color: '#0071E3'}}>16.2 MB</span> 软件 · 官网直下 11 GB
              </>
            )}
          </div>
        </div>

        {/* Shared Crossfade Stage for Phase 3A (Speed) & Phase 3B (APK/Firmware) — ZERO layout jump */}
        <div style={{position: 'relative', width: '100%'}}>
          {/* Phase 3A: Speed & 120 FPS Card (visible from Frame 0, cleanly fades as Phase 3B takes over) */}
          <div
            style={{
              opacity: 1 - pPhaseB,
              pointerEvents: 'none',
            }}
          >
            <SwissCard style={{padding: portrait ? '24px 26px' : '28px 34px'}}>
              <div style={{fontSize: 22, fontWeight: 700, color: '#64748B', marginBottom: 16}}>
                作者测试机数据（高通 Adreno 840）
              </div>

              {/* Row 1: Unpack ~2 min */}
              <div style={{marginBottom: 18}}>
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8}}>
                  <span style={{fontSize: portrait ? 26 : 28, fontWeight: 800, color: '#1E293B'}}>
                    首次解压固件
                  </span>
                  <span style={{fontSize: portrait ? 28 : 32, fontWeight: 900, color: '#0071E3'}}>
                    约 2 分钟
                  </span>
                </div>
                <div style={{height: 22, borderRadius: 11, background: '#F1F5F9', overflow: 'hidden'}}>
                  <div
                    style={{
                      width: `${Math.max(8, 72 * pUnpack).toFixed(1)}%`,
                      height: '100%',
                      borderRadius: 11,
                      background: '#0071E3',
                    }}
                  />
                </div>
              </div>

              {/* Row 2: Later boots <1 min */}
              <div style={{marginBottom: 22}}>
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8}}>
                  <span style={{fontSize: portrait ? 26 : 28, fontWeight: 800, color: '#1E293B'}}>
                    后续每次开机进桌面
                  </span>
                  <span style={{fontSize: portrait ? 30 : 34, fontWeight: 900, color: '#16A34A'}}>
                    &lt; 1 分钟
                  </span>
                </div>
                <div style={{height: 22, borderRadius: 11, background: '#F1F5F9', overflow: 'hidden'}}>
                  <div
                    style={{
                      width: `${Math.max(8, 36 * pBoot).toFixed(1)}%`,
                      height: '100%',
                      borderRadius: 11,
                      background: '#16A34A',
                    }}
                  />
                </div>
              </div>

              {/* Row 3: Snapdragon 120 FPS Highlight Strip */}
              <div
                style={{
                  borderRadius: 18,
                  padding: portrait ? '20px 22px' : '22px 26px',
                  background: pGpu > 0.15 ? '#ECFDF3' : '#F8FAFC',
                  border: pGpu > 0.15 ? '2px solid rgba(22,163,74,0.38)' : '1.5px solid rgba(15,23,42,0.08)',
                  display: 'flex',
                  flexDirection: portrait ? 'column' : 'row',
                  alignItems: portrait ? 'stretch' : 'center',
                  justifyContent: 'space-between',
                  gap: 16,
                }}
              >
                <div>
                  <div style={{fontSize: 22, fontWeight: 700, color: '#166534'}}>
                    多数骁龙机型 · Vulkan 显卡硬件加速
                  </div>
                  <div style={{marginTop: 6, display: 'flex', alignItems: 'baseline', gap: 10}}>
                    <span style={{fontSize: portrait ? 64 : 74, fontWeight: 900, color: '#16A34A', letterSpacing: '-0.03em'}}>
                      {pFps > 0.05 ? curFps : 120}
                    </span>
                    <span style={{fontSize: portrait ? 30 : 34, fontWeight: 900, color: '#15803D'}}>
                      FPS
                    </span>
                  </div>
                </div>

                {/* 3 Functional Chips */}
                <div style={{display: 'flex', gap: 10, flexWrap: 'wrap'}}>
                  {[
                    {label: '手势正常', p: pFeat1},
                    {label: '声音正常', p: pFeat2},
                    {label: '联网正常', p: pFeat3},
                  ].map((item) => {
                    const on = item.p > 0.05;
                    return (
                      <div
                        key={item.label}
                        style={{
                          padding: '10px 18px',
                          borderRadius: 14,
                          background: on ? '#FFFFFF' : 'rgba(255,255,255,0.6)',
                          border: on ? '1.5px solid #16A34A' : '1px solid rgba(15,23,42,0.1)',
                          color: on ? '#15803D' : '#94A3B8',
                          fontSize: 23,
                          fontWeight: 800,
                        }}
                      >
                        {on ? '✓ ' : '· '}
                        {item.label}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Portrait-only factual GPU acceleration vs software render comparison bar (eliminates empty phone notch slice) */}
              {portrait ? (
                <div
                  style={{
                    marginTop: 18,
                    paddingTop: 18,
                    borderTop: '1px solid rgba(15, 23, 42, 0.08)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                  }}
                >
                  <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                    <span style={{fontSize: 21, fontWeight: 800, color: '#334155'}}>
                      高通 Adreno · Vulkan 硬件渲染
                    </span>
                    <span style={{fontSize: 22, fontWeight: 900, color: '#16A34A'}}>最高 120 FPS</span>
                  </div>
                  <div style={{height: 16, borderRadius: 8, background: '#E2E8F0', overflow: 'hidden'}}>
                    <div
                      style={{
                        width: `${Math.max(18, 100 * Math.max(pGpu, pFps)).toFixed(1)}%`,
                        height: '100%',
                        borderRadius: 8,
                        background: 'linear-gradient(90deg, #0071E3 0%, #16A34A 100%)',
                      }}
                    />
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontSize: 19,
                      fontWeight: 700,
                      color: '#64748B',
                    }}
                  >
                    <span>触控边缘手势 · 音量键 · 手机网络直通</span>
                    <span>已测于 Adreno 840</span>
                  </div>
                </div>
              ) : null}
            </SwissCard>
          </div>

          {/* Phase 3B: 16.2 MB APK -> Apple Official 11 GB Firmware + GitHub Repo Proof */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              opacity: pPhaseB,
              display: 'flex',
              flexDirection: portrait ? 'column' : 'row',
              gap: portrait ? 14 : 28,
              alignItems: 'stretch',
            }}
          >
            {/* Left / Top: Package & Firmware Flow */}
            <SwissCard
              style={{
                flex: portrait ? undefined : 0.96,
                padding: portrait ? '18px 22px' : '28px 30px',
              }}
              accentColor="rgba(0, 113, 227, 0.30)"
            >
              <div style={{fontSize: 21, fontWeight: 700, color: '#64748B', marginBottom: 10}}>
                轻量外壳 + 官方原版固件机制
              </div>

              <div style={{display: 'flex', flexDirection: 'column', gap: portrait ? 10 : 14}}>
                <div
                  style={{
                    borderRadius: 16,
                    padding: portrait ? '12px 18px' : '16px 20px',
                    background: '#EBF4FF',
                    border: '1.5px solid rgba(0,113,227,0.34)',
                  }}
                >
                  <div style={{fontSize: 20, fontWeight: 700, color: '#0369A1'}}>iDroid v0.3 安装包</div>
                  <div style={{fontSize: portrait ? 42 : 52, fontWeight: 900, color: '#0071E3', marginTop: 2}}>
                    16.2 MB
                  </div>
                  <div style={{fontSize: 20, fontWeight: 700, color: '#334155', marginTop: 2}}>
                    纯净外壳 · 不含任何苹果代码
                  </div>
                </div>

                <div style={{textAlign: 'center', fontSize: 22, fontWeight: 900, color: '#64748B'}}>
                  ↓ 首次引导自动联网下载
                </div>

                <div
                  style={{
                    borderRadius: 16,
                    padding: portrait ? '12px 18px' : '16px 20px',
                    background: pDl11g > 0.15 ? '#ECFDF3' : '#F8FAFC',
                    border: pDl11g > 0.15 ? '1.5px solid rgba(22,163,74,0.36)' : '1.5px solid rgba(15,23,42,0.09)',
                  }}
                >
                  <div style={{fontSize: 20, fontWeight: 700, color: '#166534'}}>苹果官方服务器直下</div>
                  <div style={{fontSize: portrait ? 42 : 52, fontWeight: 900, color: '#16A34A', marginTop: 2}}>
                    约 11 GB
                  </div>
                  <div style={{fontSize: 20, fontWeight: 700, color: '#334155', marginTop: 2}}>
                    iPhone 14 原版系统（iOS 27.2.1）
                  </div>
                  <div style={{marginTop: 8, height: 12, borderRadius: 6, background: '#E2E8F0', overflow: 'hidden'}}>
                    <div
                      style={{
                        width: `${Math.max(10, 100 * pDl11g).toFixed(1)}%`,
                        height: '100%',
                        borderRadius: 6,
                        background: '#16A34A',
                      }}
                    />
                  </div>
                </div>
              </div>
            </SwissCard>

            {/* Right / Bottom: Clean Official GitHub Repo Screenshot (tight R1 mobile crop, 0 sidebars) */}
            <div style={{flex: portrait ? undefined : 1.04, minWidth: 0}}>
              <EditorialScreenshotFrame
                src={media.shotGithubImg}
                caption="GitHub 仓库实拍 · tiann/iDroid（3.6k Stars · v0.3）"
                height={portrait ? 495 : 540}
                objectFit="contain"
                bgColor="#FFFFFF"
                objectPosition="center top"
                highlightBorder="rgba(0, 113, 227, 0.30)"
              />
            </div>
          </div>
        </div>
      </div>

      <SubtitleBarIdroid cues={subtitles} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   P4: 现实泼冷水 — 硬件门槛 + 非骁龙偏卡 + App Store 加密红叉卡 + 官方设备要求实拍
   ============================================================================ */
const SceneP4Limits: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: IdroidMedia;
  timing: IdroidTiming['p4'];
  subtitles: V3SubtitleCue[];
}> = ({portrait, media, timing, subtitles}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const pReq = easeProg(t, timing.tReq50g, 0.45);
  const pNonSnap = easeProg(t, timing.tNonSnapdragon, 0.45);
  const pLock = easeProg(t, timing.tAppStoreLock, 0.45);
  const pSafari = easeProg(t, timing.tSafariIpa, 0.45);

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS, backgroundColor: '#F6F3EE'}}>
      <SubtleStillBackdrop src={media.stageWarmImg} scaleFrom={1.0} scaleTo={1.04} objectPosition="center center" />
      <EditorialVeil portrait={portrait} strength={0.78} />

      <div
        style={{
          position: 'absolute',
          top: portrait ? 204 : 56,
          left: portrait ? 78 : 88,
          right: portrait ? 170 : 88,
          display: 'flex',
          flexDirection: 'column',
          gap: portrait ? 14 : 24,
        }}
      >
        <div>
          <BrandTopStrip portrait={portrait} />
          <div
            style={{
              fontSize: portrait ? 54 : 64,
              fontWeight: 900,
              lineHeight: 1.14,
              letterSpacing: '-0.03em',
              color: '#111317',
            }}
          >
            别当主力机 · <span style={{color: '#DC2626'}}>三个真实限制</span>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: portrait ? 'column' : 'row',
            gap: portrait ? 14 : 28,
            alignItems: 'stretch',
          }}
        >
          {/* Structured 3-Limit Reality Card (ZERO numbered PPT labels) */}
          <SwissCard style={{flex: portrait ? undefined : 1.06, padding: portrait ? '16px 20px' : '26px 28px'}}>
            <div style={{display: 'flex', flexDirection: 'column', gap: portrait ? 10 : 14}}>
              {/* Limit 1: 50 GB storage + 8 GB RAM */}
              <div
                style={{
                  borderRadius: 16,
                  padding: portrait ? '12px 16px' : '15px 18px',
                  background: pReq > 0.1 ? '#FFF7ED' : '#F8FAFC',
                  border: pReq > 0.1 ? '2px solid rgba(234,88,12,0.42)' : '1.5px solid rgba(15,23,42,0.08)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div>
                  <div style={{fontSize: 19, fontWeight: 700, color: '#9A3412'}}>硬件最低门槛</div>
                  <div style={{fontSize: portrait ? 26 : 30, fontWeight: 900, color: '#111317', marginTop: 2}}>
                    留足 <span style={{color: '#EA580C'}}>50 GB</span> 空间 + <span style={{color: '#EA580C'}}>8 GB</span> 内存
                  </div>
                </div>
                <div style={{fontSize: 21, fontWeight: 800, color: '#EA580C', whiteSpace: 'nowrap'}}>高占用</div>
              </div>

              {/* Limit 2: Non-Snapdragon GPU slower */}
              <div
                style={{
                  borderRadius: 16,
                  padding: portrait ? '12px 16px' : '15px 18px',
                  background: pNonSnap > 0.1 ? '#FFF7ED' : '#F8FAFC',
                  border: pNonSnap > 0.1 ? '2px solid rgba(234,88,12,0.42)' : '1.5px solid rgba(15,23,42,0.08)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div>
                  <div style={{fontSize: 19, fontWeight: 700, color: '#9A3412'}}>显卡兼容性</div>
                  <div style={{fontSize: portrait ? 25 : 28, fontWeight: 900, color: '#111317', marginTop: 2}}>
                    非骁龙显卡（Mali / PowerVR）<span style={{color: '#EA580C'}}>偏卡</span>
                  </div>
                </div>
                <div style={{fontSize: 21, fontWeight: 800, color: '#EA580C', whiteSpace: 'nowrap'}}>走软绘</div>
              </div>

              {/* Limit 3: App Store Encrypted Apps Blocked (Headline Coral Red Block) */}
              <div
                style={{
                  borderRadius: 16,
                  padding: portrait ? '13px 16px' : '16px 18px',
                  background: pLock > 0.1 ? '#FEF2F2' : '#F8FAFC',
                  border: pLock > 0.1 ? '2.5px solid #DC2626' : '1.5px solid rgba(15,23,42,0.08)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <div>
                  <div style={{fontSize: 19, fontWeight: 800, color: '#DC2626'}}>最关键硬伤</div>
                  <div style={{fontSize: portrait ? 26 : 30, fontWeight: 900, color: '#991B1B', marginTop: 2}}>
                    苹果商店软件带加密 · 跑不了
                  </div>
                </div>
                <div
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 21,
                    background: pLock > 0.1 ? '#DC2626' : '#CBD5E1',
                    color: '#FFFFFF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 24,
                    fontWeight: 900,
                    flexShrink: 0,
                  }}
                >
                  ✕
                </div>
              </div>

              {/* Current Usable Workaround Strip */}
              <div
                style={{
                  borderRadius: 14,
                  padding: portrait ? '11px 16px' : '13px 18px',
                  background: pSafari > 0.1 ? '#ECFDF3' : '#F8FAFC',
                  border: pSafari > 0.1 ? '1.5px solid rgba(22,163,74,0.36)' : '1.5px solid rgba(15,23,42,0.08)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span style={{fontSize: 21, fontWeight: 800, color: pSafari > 0.1 ? '#15803D' : '#64748B'}}>
                  现阶段可用：自带浏览器 / 手动装未加密 .ipa
                </span>
                <span style={{fontSize: 21, fontWeight: 900, color: '#16A34A'}}>✓</span>
              </div>
            </div>
          </SwissCard>

          {/* Official Requirements & Capabilities Proof Frame (tall 515px mobile frame for full-width crisp readability) */}
          <div style={{flex: portrait ? undefined : 0.94, minWidth: 0}}>
            <EditorialScreenshotFrame
              src={media.shotReqImg}
              caption="官方设备要求 · idroid.run"
              height={portrait ? 515 : 540}
              objectFit="contain"
              bgColor="#050605"
              objectPosition="center center"
              highlightBorder={pReq > 0.15 ? 'rgba(234, 88, 12, 0.38)' : undefined}
            />
          </div>
        </div>
      </div>

      <SubtitleBarIdroid cues={subtitles} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   P5: 干脆收口 — 暖阳桌面实景 + 早期开发尝鲜定调 + 个人品牌统一收尾卡
   ============================================================================ */
const SceneP5Outro: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: IdroidMedia;
  timing: IdroidTiming['p5'];
  subtitles: V3SubtitleCue[];
}> = ({portrait, durationInFrames, media, timing, subtitles}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const pEarly = easeProg(t, timing.tEarlyDev, 0.42);
  const pSpare = easeProg(t, timing.tSparePhone, 0.45);

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS, backgroundColor: '#F6F3EE'}}>
      <BackdropSlot
        stillMode={media.stillMode}
        videoSrc={media.p5OutroVideo}
        videoFrames={media.p5OutroFrames}
        stillSrc={media.p5OutroStill}
        durationInFrames={durationInFrames}
        objectPosition={portrait ? 'center bottom' : 'right bottom'}
      />
      <EditorialVeil portrait={portrait} strength={0.90} />

      <div
        style={{
          position: 'absolute',
          top: portrait ? 228 : 112,
          left: portrait ? 78 : 96,
          right: portrait ? 170 : 620,
          display: 'flex',
          flexDirection: 'column',
          gap: 24,
        }}
      >
        <BrandTopStrip portrait={portrait} />

        <div
          style={{
            fontSize: portrait ? 64 : 74,
            fontWeight: 900,
            lineHeight: 1.15,
            letterSpacing: '-0.035em',
            color: '#111317',
          }}
        >
          早期开发尝鲜版
          <br />
          <span style={{color: '#0071E3'}}>闲置骁龙机</span>可试
        </div>

        <SwissCard
          style={{padding: portrait ? '24px 28px' : '28px 32px'}}
          accentColor={pSpare > 0.2 ? 'rgba(0, 113, 227, 0.34)' : undefined}
        >
          <div style={{display: 'flex', flexDirection: 'column', gap: 16}}>
            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
              <span style={{fontSize: 24, fontWeight: 800, color: '#334155'}}>当前开发阶段</span>
              <span
                style={{
                  background: pEarly > 0.1 ? '#FFF7ED' : '#F1F5F9',
                  color: '#C2410C',
                  borderRadius: 12,
                  padding: '6px 16px',
                  fontSize: 22,
                  fontWeight: 800,
                }}
              >
                v0.3 早期开发
              </span>
            </div>
            <div style={{height: 1, background: 'rgba(15, 23, 42, 0.08)'}} />
            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
              <span style={{fontSize: 24, fontWeight: 800, color: '#334155'}}>推荐尝鲜设备</span>
              <span
                style={{
                  background: pSpare > 0.1 ? '#ECFDF3' : '#F1F5F9',
                  color: '#15803D',
                  borderRadius: 12,
                  padding: '6px 16px',
                  fontSize: 22,
                  fontWeight: 800,
                }}
              >
                闲置骁龙安卓机（≥8G/50G）
              </span>
            </div>
            <div style={{height: 1, background: 'rgba(15, 23, 42, 0.08)'}} />
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: 22,
                fontWeight: 700,
                color: '#64748B',
              }}
            >
              <span>开源仓库：tiann/iDroid</span>
              <span>官网：idroid.run</span>
            </div>
            <div
              style={{
                marginTop: 2,
                borderRadius: 14,
                padding: '10px 16px',
                background: '#F8FAFC',
                border: '1px solid rgba(15, 23, 42, 0.08)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: 20,
                fontWeight: 700,
                color: '#475569',
              }}
            >
              <span>● 示例频道 · 开源拆解</span>
              <span>原版固件直下 · 卸载即清</span>
            </div>
          </div>
        </SwissCard>
      </div>

      <SubtitleBarIdroid cues={subtitles} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   Main Master Composition — Dual Aspect (9:16 XHS/Channels/Douyin & 16:9 YouTube)
   ============================================================================ */
export const IdroidVideo: React.FC<IdroidVideoProps> = ({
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

  return (
    <AbsoluteFill style={{backgroundColor: '#F6F3EE'}}>
      {audioUrl ? <Audio src={staticFile(audioUrl)} /> : null}

      <Sequence from={0} durationInFrames={f1} name="P1-Hook">
        <SceneP1Hook
          portrait={portrait}
          durationInFrames={f1}
          media={media}
          timing={timing.p1}
          subtitles={subtitles.p1}
        />
      </Sequence>

      <Sequence from={f1} durationInFrames={f2} name="P2-Kernel">
        <SceneP2Kernel
          portrait={portrait}
          durationInFrames={f2}
          media={media}
          timing={timing.p2}
          subtitles={subtitles.p2}
        />
      </Sequence>

      <Sequence from={f1 + f2} durationInFrames={f3} name="P3-Speed">
        <SceneP3Speed
          portrait={portrait}
          durationInFrames={f3}
          media={media}
          timing={timing.p3}
          subtitles={subtitles.p3}
        />
      </Sequence>

      <Sequence from={f1 + f2 + f3} durationInFrames={f4} name="P4-Limits">
        <SceneP4Limits
          portrait={portrait}
          durationInFrames={f4}
          media={media}
          timing={timing.p4}
          subtitles={subtitles.p4}
        />
      </Sequence>

      <Sequence from={f1 + f2 + f3 + f4} durationInFrames={f5} name="P5-Outro">
        <SceneP5Outro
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
