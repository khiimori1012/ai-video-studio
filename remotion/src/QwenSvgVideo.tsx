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
import {FONT_SANS, V3_COLORS, V3SubtitleCue} from './AppleV3DeviceUI';
import {WARM_THEME} from './library/types';

/* ============================================================================
   Real Audio Envelopes Extracted from Official Qwen-SVG Samples
   - 01doreamen.mp4 (4.4s tea-scene voice decoded from 01doreameng.svg, 45.8 KB)
   - shinchan.mp3 (7.5s children's greeting + BGM from shinchan.svg, 33.5 KB)
   ============================================================================ */
const DOREAMEN_WAVE: number[] = [
  0.13, 0.14, 0.12, 0.1, 0.08, 0.06, 0.04, 0.02, 0.01, 0.01, 0.05, 0.39, 0.49, 0.3, 0.1, 0.01,
  0.04, 0.14, 0.47, 0.73, 0.32, 0.47, 0.37, 0.41, 0.69, 0.16, 0.2, 0.27, 0.64, 0.43, 0.16, 0.33,
  0.82, 0.46, 0.54, 0.12, 0.01, 0.01, 0.01, 0.05, 0.24, 0.41, 0.14, 1.0, 0.54, 0.24, 0.26, 0.13,
  0.17, 0.16, 0.55, 0.32, 0.12, 0.28, 0.23, 0.13, 0.23, 0.3, 0.37, 0.32,
];

const SHINCHAN_WAVE: number[] = [
  0.05, 0.2, 0.48, 0.26, 0.18, 0.21, 0.1, 0.51, 0.43, 0.84, 0.54, 0.37, 0.62, 0.76, 0.28, 0.73,
  0.31, 0.56, 0.46, 0.69, 0.43, 0.14, 0.06, 0.42, 0.44, 0.35, 0.56, 0.79, 0.51, 0.14, 0.42, 0.81,
  0.21, 0.4, 0.59, 0.1, 0.39, 0.53, 0.11, 0.52, 0.49, 0.55, 0.3, 0.73, 0.65, 0.74, 0.11, 0.84,
  0.29, 0.44, 0.55, 0.43, 0.48, 0.55, 0.47, 0.75, 0.6, 0.42, 1.0, 0.46,
];

const roughGen = rough.generator();

const safeEvolve = (progress: number, d: string) => {
  const clamped = Math.max(0.001, Math.min(1, progress));
  return evolvePath(clamped, d);
};

export interface QwenSvgMedia {
  stillMode: boolean;
  // Optional 4K atmospheric backdrops (used when stillMode === false)
  p1HookVideo: string;
  p1HookFrames: number;
  p5OutroVideo: string;
  p5OutroFrames: number;
  // Zero-credit Nano Banana 3 stills
  p1HookStill: string;
  p5OutroStill: string;
  stageWarmImg: string;
  // Official QwenLM/Qwen-SVG dynamic proofs (30fps bf=0 seamless prepped MP4s)
  doreamenVideo: string;
  doreamenFrames: number;
  teaSceneVideo: string;
  teaSceneFrames: number;
  cosineCardVideo: string;
  cosineCardFrames: number;
  codeAudio3dVideo: string;
  codeAudio3dFrames: number;
  // Clean GitHub repo proof screenshot (zero address bar, zero avatar)
  githubShot9x16: string;
  githubShot16x9: string;
}

export interface QwenSvgTiming {
  p1: {
    tQwenSvg: number;
    tNotepad: number;
    tModVision: number;
    tModMotion: number;
    tModSub: number;
    tModAudio: number;
    tOneCode: number;
  };
  p2: {
    tFile45k: number;
    tZeroAudio: number;
    tTeaActs: number;
    tLessThanTenth: number;
  };
  p3: {
    tAudioFocus: number;
    tSplitCoeff: number;
    tDecodeWave: number;
    tShinchan33k: number;
  };
  p4: {
    tRedrawAll: number;
    tPureCode: number;
    tFixText: number;
    tFixMotion: number;
    tFixAudio: number;
  };
  p5: {
    tRepoOnly: number;
    tNotOpen: number;
    tNoPhotoreal: number;
    tCartoonOnly: number;
    tExplorePath: number;
  };
}

export type QwenSvgVideoProps = {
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
  timing: QwenSvgTiming;
  media: QwenSvgMedia;
  subtitles: {
    p1: V3SubtitleCue[];
    p2: V3SubtitleCue[];
    p3: V3SubtitleCue[];
    p4: V3SubtitleCue[];
    p5: V3SubtitleCue[];
  };
};

/* ============================================================================
   Shared Warm Alabaster Primitives (ZERO backdropFilter, ZERO PPT numbering)
   ============================================================================ */

const NonLoopVideo: React.FC<{
  src: string;
  videoFrames: number;
  durationInFrames: number;
  startFromFrame?: number;
  objectPosition?: string;
  objectFit?: 'cover' | 'contain';
}> = ({
  src,
  videoFrames,
  durationInFrames,
  startFromFrame = 0,
  objectPosition = 'center center',
  objectFit = 'cover',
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
    <AbsoluteFill style={{overflow: 'hidden', backgroundColor: '#FAF5EE'}}>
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
}> = ({src, scaleFrom = 1.0, scaleTo = 1.045, objectPosition = 'center bottom'}) => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const sc = interpolate(frame, [0, Math.max(1, durationInFrames)], [scaleFrom, scaleTo], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return (
    <AbsoluteFill style={{overflow: 'hidden', backgroundColor: '#FAF5EE'}}>
      {src ? (
        <Img
          src={staticFile(src)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition,
            transform: `scale(${sc.toFixed(4)})`,
            transformOrigin: 'center 70%',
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
  const topA = (0.90 * strength).toFixed(2);
  const midA = (0.72 * strength).toFixed(2);
  const bg = portrait
    ? `linear-gradient(180deg, rgba(250, 245, 238, ${topA}) 0%, rgba(250, 245, 238, ${midA}) 58%, rgba(250, 245, 238, 0.24) 82%, rgba(250, 245, 238, 0.08) 100%)`
    : `linear-gradient(95deg, rgba(250, 245, 238, ${topA}) 0%, rgba(250, 245, 238, ${midA}) 60%, rgba(250, 245, 238, 0.22) 84%, rgba(250, 245, 238, 0.06) 100%)`;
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
      background: 'rgba(255, 255, 255, 0.96)',
      borderRadius: 24,
      border: accentColor ? `2px solid ${accentColor}` : '1.5px solid #E7DDD0',
      boxShadow: '0 14px 36px rgba(31, 24, 18, 0.08)',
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
        <pattern id="qsvg-dots" width="24" height="24" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1" fill="#CBD5E1" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#qsvg-dots)" />
    </svg>
    <div style={{position: 'relative', zIndex: 1}}>{children}</div>
  </div>
);

const MediaWindowFrame: React.FC<{
  caption: string;
  badgeText?: string;
  badgeColor?: string;
  height: number;
  bgColor?: string;
  highlightBorder?: string;
  children: React.ReactNode;
}> = ({
  caption,
  badgeText,
  badgeColor = '#0D9488',
  height,
  bgColor = '#FFFFFF',
  highlightBorder,
  children,
}) => (
  <div
    style={{
      background: '#FFFFFF',
      borderRadius: 22,
      border: highlightBorder ? `2px solid ${highlightBorder}` : '1.5px solid #E5DBCE',
      boxShadow: '0 14px 34px rgba(31, 24, 18, 0.09)',
      padding: 10,
      overflow: 'hidden',
    }}
  >
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '2px 10px 8px',
        gap: 10,
      }}
    >
      <div style={{display: 'flex', alignItems: 'center', gap: 6}}>
        <div style={{width: 9, height: 9, borderRadius: 5, background: '#FCA5A5'}} />
        <div style={{width: 9, height: 9, borderRadius: 5, background: '#FCD34D'}} />
        <div style={{width: 9, height: 9, borderRadius: 5, background: '#6EE7B7'}} />
        <span
          style={{
            marginLeft: 6,
            fontSize: 19,
            fontWeight: 700,
            color: '#57534E',
            fontFamily: WARM_THEME.fontMono,
          }}
        >
          {caption}
        </span>
      </div>
      {badgeText ? (
        <div
          style={{
            fontSize: 17,
            fontWeight: 800,
            color: badgeColor,
            background: `${badgeColor}14`,
            border: `1px solid ${badgeColor}38`,
            borderRadius: 999,
            padding: '3px 12px',
            whiteSpace: 'nowrap',
          }}
        >
          {badgeText}
        </div>
      ) : null}
    </div>
    <div
      style={{
        position: 'relative',
        width: '100%',
        height,
        borderRadius: 14,
        overflow: 'hidden',
        background: bgColor,
        border: '1px solid rgba(15, 23, 42, 0.07)',
      }}
    >
      {children}
    </div>
  </div>
);

const BrandTopStrip: React.FC<{portrait: boolean; topicTag?: string}> = ({
  portrait,
  topicTag = '示例频道 · 开源拆解',
}) => (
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
          backgroundColor: '#0D9488',
          display: 'inline-block',
        }}
      />
      <span>{topicTag}</span>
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
    config: {damping: 20, stiffness: 175, mass: 0.85},
  });
}

/* Subtitle Bar — strictly single-line & inside Xiaohongshu safe zone [64..924] x [188..1486] */
const SubtitleBarQwenSvg: React.FC<{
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
        <span style={{color: '#2563EB', fontWeight: 900}}>{hit}</span>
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
          border: '1.5px solid #E5DBCE',
          boxShadow: '0 10px 28px rgba(31, 24, 18, 0.11)',
          borderRadius: 20,
          padding: portrait ? '13px 24px' : '12px 32px',
          textAlign: 'center',
          fontFamily: FONT_SANS,
          fontSize: portrait ? 34 : 38,
          fontWeight: 800,
          lineHeight: 1.32,
          color: '#18181B',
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
   P1: 黄金开场反差 — 首帧双栏完整骨架：真 SVG 代码 + 官方喝茶动画 + 四模态合写一码
   ============================================================================ */
const SceneP1Hook: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: QwenSvgMedia;
  timing: QwenSvgTiming['p1'];
  subtitles: V3SubtitleCue[];
}> = ({portrait, durationInFrames, media, timing, subtitles}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const hlProg = easeProg(t, timing.tQwenSvg, 0.55);
  const pNotepad = easeProg(t, timing.tNotepad, 0.45);
  const pVis = springProg(frame, fps, timing.tModVision);
  const pMot = springProg(frame, fps, timing.tModMotion);
  const pSub = springProg(frame, fps, timing.tModSub);
  const pAud = springProg(frame, fps, timing.tModAudio);
  const pOne = springProg(frame, fps, timing.tOneCode);

  const codeRows = [
    {
      ln: '04',
      tag: '画面',
      color: '#2563EB',
      soft: '#EFF6FF',
      active: pVis > 0.08,
      code: '<path id="tea-cup" fill="url(#grad)"/>',
    },
    {
      ln: '18',
      tag: '动画',
      color: '#7C3AED',
      soft: '#F5F3FF',
      active: pMot > 0.08,
      code: '<animateTransform keyTimes="0;0.5;1"/>',
    },
    {
      ln: '24',
      tag: '字幕',
      color: '#EA580C',
      soft: '#FFF7ED',
      active: pSub > 0.08,
      code: '<text y="274">咦 茶里有柠檬味</text>',
    },
    {
      ln: '96',
      tag: '配音',
      color: '#0D9488',
      soft: '#F0FDFA',
      active: pAud > 0.08,
      code: '<cosine at="1.12s" bins="22:-8,-5"/>',
    },
  ];

  const mods = [
    {label: '画面', color: '#2563EB', p: pVis},
    {label: '动画', color: '#7C3AED', p: pMot},
    {label: '字幕', color: '#EA580C', p: pSub},
    {label: '配音', color: '#0D9488', p: pAud},
  ];

  // Live scrolling waveform cursor synced to 4.4s loop
  const waveCursor = (t % 4.4) / 4.4;

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS, backgroundColor: '#FAF5EE'}}>
      <BackdropSlot
        stillMode={media.stillMode}
        videoSrc={media.p1HookVideo}
        videoFrames={media.p1HookFrames}
        stillSrc={media.p1HookStill}
        durationInFrames={durationInFrames}
        objectPosition={portrait ? 'center bottom' : 'right center'}
      />
      <EditorialVeil portrait={portrait} strength={0.95} />

      <div
        style={{
          position: 'absolute',
          top: portrait ? 204 : 52,
          left: portrait ? 78 : 88,
          right: portrait ? 170 : 88,
          display: 'flex',
          flexDirection: 'column',
          gap: portrait ? 18 : 22,
        }}
      >
        <BrandTopStrip portrait={portrait} />

        {/* Headline Row — complete from Frame 0 */}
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
              fontSize: portrait ? 58 : 66,
              fontWeight: 900,
              lineHeight: 1.15,
              letterSpacing: '-0.03em',
              color: '#18181B',
            }}
          >
            一份纯文本网页文件
            <br />
            跑出{' '}
            <Highlight
              color="rgba(250, 204, 21, 0.50)"
              progress={hlProg}
              seed={20261}
              padding={{top: 2, bottom: 2, left: 8, right: 8}}
            >
              <span style={{color: '#2563EB'}}>有声动画</span>
            </Highlight>
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 10,
              background: '#FFFFFF',
              border: '1.5px solid #E5DBCE',
              borderRadius: 999,
              padding: portrait ? '8px 20px' : '10px 24px',
              boxShadow: '0 8px 20px rgba(31,24,18,0.06)',
              transform: `scale(${(0.95 + 0.05 * Math.min(1, hlProg)).toFixed(3)})`,
            }}
          >
            <span style={{width: 10, height: 10, borderRadius: 5, background: '#0D9488'}} />
            <span style={{fontSize: portrait ? 23 : 25, fontWeight: 800, color: '#18181B'}}>
              千问 Qwen-SVG
            </span>
            <span style={{fontSize: portrait ? 20 : 22, fontWeight: 700, color: '#64748B'}}>
              · 记事本可打开
            </span>
          </div>
        </div>

        {/* Dual-Column / Stacked Main Proof Stage */}
        <div
          style={{
            display: 'flex',
            flexDirection: portrait ? 'column' : 'row',
            gap: portrait ? 18 : 28,
            alignItems: 'stretch',
          }}
        >
          {/* Code Editor Panel */}
          <WarmCard
            style={{
              flex: portrait ? undefined : 1.05,
              padding: portrait ? '18px 20px' : '22px 26px',
            }}
            accentColor={pOne > 0.2 ? '#2563EB' : undefined}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 14,
              }}
            >
              <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
                <span
                  style={{
                    fontFamily: WARM_THEME.fontMono,
                    fontSize: portrait ? 21 : 23,
                    fontWeight: 800,
                    color: '#18181B',
                  }}
                >
                  01doreameng.svg
                </span>
                <span
                  style={{
                    fontSize: 17,
                    fontWeight: 700,
                    color: pNotepad > 0.2 ? '#2563EB' : '#78716C',
                    background: pNotepad > 0.2 ? '#EFF6FF' : '#F5F5F4',
                    padding: '3px 10px',
                    borderRadius: 8,
                  }}
                >
                  纯文本源码
                </span>
              </div>
              <span
                style={{
                  fontFamily: WARM_THEME.fontMono,
                  fontSize: 18,
                  fontWeight: 700,
                  color: '#78716C',
                }}
              >
                45.8 KB · 298 行
              </span>
            </div>

            <div style={{display: 'flex', flexDirection: 'column', gap: portrait ? 10 : 12}}>
              {codeRows.map((row) => (
                <div
                  key={row.ln}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: portrait ? '10px 14px' : '13px 16px',
                    borderRadius: 14,
                    background: row.active ? row.soft : '#FAF8F5',
                    border: row.active ? `1.5px solid ${row.color}` : '1.5px solid transparent',
                  }}
                >
                  <span
                    style={{
                      fontFamily: WARM_THEME.fontMono,
                      fontSize: 17,
                      fontWeight: 700,
                      color: '#94A3B8',
                      width: 26,
                    }}
                  >
                    {row.ln}
                  </span>
                  <span
                    style={{
                      fontSize: 17,
                      fontWeight: 800,
                      color: row.active ? '#FFFFFF' : row.color,
                      background: row.active ? row.color : `${row.color}18`,
                      padding: '3px 10px',
                      borderRadius: 8,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {row.tag}
                  </span>
                  <code
                    style={{
                      fontFamily: WARM_THEME.fontMono,
                      fontSize: portrait ? 18 : 21,
                      fontWeight: row.active ? 700 : 500,
                      color: '#1E293B',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {row.code}
                  </code>
                </div>
              ))}
            </div>

            {/* Equation Strip: 画 + 动 + 字 + 音 = 1 份代码 */}
            <div
              style={{
                marginTop: portrait ? 14 : 18,
                paddingTop: 14,
                borderTop: '1.5px dashed #E7DDD0',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <div style={{display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap'}}>
                {mods.map((m, idx) => {
                  const on = m.p > 0.08;
                  return (
                    <React.Fragment key={m.label}>
                      <span
                        style={{
                          padding: portrait ? '5px 12px' : '6px 14px',
                          borderRadius: 10,
                          fontSize: portrait ? 21 : 22,
                          fontWeight: 800,
                          background: on ? `${m.color}16` : '#F5F5F4',
                          color: on ? m.color : '#A8A29E',
                          border: on ? `1.5px solid ${m.color}55` : '1.5px solid transparent',
                          transform: `scale(${(0.95 + 0.05 * Math.min(1, m.p)).toFixed(3)})`,
                        }}
                      >
                        {m.label}
                      </span>
                      {idx < 3 ? (
                        <span style={{fontSize: 20, fontWeight: 800, color: '#A8A29E'}}>+</span>
                      ) : null}
                    </React.Fragment>
                  );
                })}
              </div>

              <div
                style={{
                  padding: portrait ? '6px 16px' : '8px 20px',
                  borderRadius: 12,
                  background: pOne > 0.08 ? '#2563EB' : '#E2E8F0',
                  color: pOne > 0.08 ? '#FFFFFF' : '#64748B',
                  fontSize: portrait ? 22 : 24,
                  fontWeight: 900,
                  transform: `scale(${(0.95 + 0.05 * Math.min(1, pOne)).toFixed(3)})`,
                }}
              >
                = 1 份 SVG 代码
              </div>
            </div>
          </WarmCard>

          {/* Official Live Tea-Scene Window + Unobstructed Real Audio Waveform Strip Below */}
          <div style={{flex: portrait ? undefined : 1.0, display: 'flex', flexDirection: 'column', gap: 10}}>
            <MediaWindowFrame
              caption="浏览器直开效果 · 官方喝茶示例"
              badgeText="含原声 · 4.4s"
              badgeColor="#0D9488"
              height={portrait ? 364 : 382}
              bgColor="#FAF5EE"
              highlightBorder={pOne > 0.2 ? '#0D9488' : undefined}
            >
              {media.doreamenVideo ? (
                <NonLoopVideo
                  src={media.doreamenVideo}
                  videoFrames={media.doreamenFrames}
                  durationInFrames={durationInFrames}
                  objectFit="contain"
                  objectPosition="center center"
                />
              ) : null}
            </MediaWindowFrame>

            {/* Unobstructed synchronized speech waveform bar placed cleanly beneath the video */}
            <div
              style={{
                height: 48,
                borderRadius: 16,
                background: 'rgba(255, 255, 255, 0.96)',
                border: '1.5px solid #E5DBCE',
                boxShadow: '0 8px 20px rgba(31,24,18,0.06)',
                padding: '0 16px',
                display: 'flex',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <span
                style={{
                  fontSize: 18,
                  fontWeight: 800,
                  color: '#0D9488',
                  whiteSpace: 'nowrap',
                }}
              >
                JS 现场算声波
              </span>
              <div style={{flex: 1, display: 'flex', alignItems: 'center', gap: 3, height: 28}}>
                {DOREAMEN_WAVE.slice(0, 48).map((v, i) => {
                  const pos = i / 48;
                  const played = pos <= waveCursor;
                  return (
                    <div
                      key={i}
                      style={{
                        flex: 1,
                        height: `${Math.max(18, Math.round(v * 100))}%`,
                        borderRadius: 3,
                        background: played ? '#0D9488' : '#CBD5E1',
                      }}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      <SubtitleBarQwenSvg cues={subtitles} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   P2: 实测体积反差 — 同对象原地连续收缩对比（615 KB MP4 → 45.8 KB SVG）+ 官方总览动图
   ============================================================================ */
const SceneP2VolumeProof: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: QwenSvgMedia;
  timing: QwenSvgTiming['p2'];
  subtitles: V3SubtitleCue[];
}> = ({portrait, durationInFrames, media, timing, subtitles}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const p45k = easeProg(t, timing.tFile45k, 0.55);
  const pZero = easeProg(t, timing.tZeroAudio, 0.55);
  const pAct1 = springProg(frame, fps, timing.tTeaActs);
  const pAct2 = springProg(frame, fps, timing.tTeaActs + 0.65);
  const pAct3 = springProg(frame, fps, timing.tTeaActs + 1.35);
  const pShrink = interpolate(t, [timing.tLessThanTenth, timing.tLessThanTenth + 1.15], [0, 1], {
    easing: Easing.inOut(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Pure D3 scale math for in-place morphing bar (exact measured 614.977 KB -> 45.849 KB = 7.5%)
  const barMaxW = portrait ? 710 : 690;
  const xScale = useMemo(() => d3.scaleLinear().domain([0, 614.977]).range([0, barMaxW]), [barMaxW]);
  const currentKb = 614.977 - (614.977 - 45.849) * pShrink;
  const currentBarW = Math.max(46, xScale(currentKb));
  const pct = (currentKb / 614.977) * 100;

  const acts = [
    {label: '举杯动作', on: pAct1 > 0.1},
    {label: '弹中文字幕', on: pAct2 > 0.1},
    {label: '开口说话', on: pAct3 > 0.1},
  ];

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS, backgroundColor: '#FAF5EE'}}>
      <SubtleStillBackdrop src={media.stageWarmImg} scaleFrom={1.0} scaleTo={1.035} />
      <EditorialVeil portrait={portrait} strength={0.96} />

      <div
        style={{
          position: 'absolute',
          top: portrait ? 204 : 52,
          left: portrait ? 78 : 88,
          right: portrait ? 170 : 88,
          display: 'flex',
          flexDirection: 'column',
          gap: portrait ? 18 : 22,
        }}
      >
        <BrandTopStrip portrait={portrait} />

        {/* Headline */}
        <div
          style={{
            fontSize: portrait ? 52 : 62,
            fontWeight: 900,
            lineHeight: 1.18,
            letterSpacing: '-0.03em',
            color: '#18181B',
          }}
        >
          实查官方喝茶示例：
          {portrait ? <br /> : null}
          <span style={{color: '#EA580C'}}>45.8 KB</span> 不到视频{' '}
          <span style={{color: '#2563EB'}}>1/10</span>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: portrait ? 'column' : 'row',
            gap: portrait ? 18 : 28,
            alignItems: 'stretch',
          }}
        >
          {/* Official Tea-Scene Overview Animation (Code -> Vision/Language/Audio) */}
          <div style={{flex: portrait ? undefined : 1.05, display: 'flex', flexDirection: 'column', gap: 14}}>
            <MediaWindowFrame
              caption="官方源码实测 · 01doreameng.svg"
              badgeText="4.4 秒场景"
              badgeColor="#2563EB"
              height={portrait ? 315 : 430}
              bgColor="#F8FAFC"
            >
              {media.teaSceneVideo ? (
                <NonLoopVideo
                  src={media.teaSceneVideo}
                  videoFrames={media.teaSceneFrames}
                  durationInFrames={durationInFrames}
                  objectFit="contain"
                />
              ) : null}
            </MediaWindowFrame>

            {/* 3 Verified Live Actions */}
            <div style={{display: 'flex', gap: 10, justifyContent: 'space-between'}}>
              {acts.map((a) => (
                <div
                  key={a.label}
                  style={{
                    flex: 1,
                    textAlign: 'center',
                    padding: portrait ? '11px 8px' : '13px 12px',
                    borderRadius: 16,
                    background: a.on ? '#F0FDFA' : '#FFFFFF',
                    border: a.on ? '1.5px solid #0D9488' : '1.5px solid #E5DBCE',
                    color: a.on ? '#0F766E' : '#78716C',
                    fontSize: portrait ? 23 : 25,
                    fontWeight: 800,
                    boxShadow: '0 6px 16px rgba(31,24,18,0.05)',
                  }}
                >
                  {a.on ? '✓ ' : '· '}
                  {a.label}
                </div>
              ))}
            </div>
          </div>

          {/* Right / Bottom: Same-Object In-Place Morphing Size Comparison Card */}
          <WarmCard
            style={{
              flex: portrait ? undefined : 1.0,
              padding: portrait ? '22px 24px' : '28px 32px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
            accentColor={pShrink > 0.35 ? '#EA580C' : undefined}
          >
            {/* 3 Verified File Audit KPIs */}
            <div>
              <div style={{fontSize: 20, fontWeight: 700, color: '#78716C', marginBottom: 14}}>
                下载源码逐行核验（01doreameng.svg）
              </div>
              <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12}}>
                <div
                  style={{
                    padding: '14px 12px',
                    borderRadius: 16,
                    background: p45k > 0.1 ? '#FFF7ED' : '#FAF8F5',
                    border: p45k > 0.1 ? '1.5px solid #EA580C' : '1.5px solid #E7DDD0',
                    textAlign: 'center',
                  }}
                >
                  <div
                    style={{
                      fontFamily: WARM_THEME.fontMono,
                      fontSize: portrait ? 34 : 38,
                      fontWeight: 900,
                      color: '#EA580C',
                    }}
                  >
                    45.8 KB
                  </div>
                  <div style={{fontSize: 18, fontWeight: 700, color: '#57534E', marginTop: 4}}>
                    整份文件大小
                  </div>
                </div>

                <div
                  style={{
                    padding: '14px 12px',
                    borderRadius: 16,
                    background: p45k > 0.1 ? '#EFF6FF' : '#FAF8F5',
                    border: p45k > 0.1 ? '1.5px solid #2563EB' : '1.5px solid #E7DDD0',
                    textAlign: 'center',
                  }}
                >
                  <div
                    style={{
                      fontFamily: WARM_THEME.fontMono,
                      fontSize: portrait ? 34 : 38,
                      fontWeight: 900,
                      color: '#2563EB',
                    }}
                  >
                    298 行
                  </div>
                  <div style={{fontSize: 18, fontWeight: 700, color: '#57534E', marginTop: 4}}>
                    纯文本源码
                  </div>
                </div>

                <div
                  style={{
                    padding: '14px 12px',
                    borderRadius: 16,
                    background: pZero > 0.1 ? '#F0FDFA' : '#FAF8F5',
                    border: pZero > 0.1 ? '1.5px solid #0D9488' : '1.5px solid #E7DDD0',
                    textAlign: 'center',
                  }}
                >
                  <Highlight
                    color="rgba(13, 148, 136, 0.24)"
                    progress={pZero}
                    seed={20262}
                    padding={{top: 1, bottom: 1, left: 6, right: 6}}
                  >
                    <span
                      style={{
                        fontFamily: WARM_THEME.fontMono,
                        fontSize: portrait ? 34 : 38,
                        fontWeight: 900,
                        color: '#0D9488',
                      }}
                    >
                      0 嵌入
                    </span>
                  </Highlight>
                  <div style={{fontSize: 18, fontWeight: 700, color: '#57534E', marginTop: 8}}>
                    base64 音频
                  </div>
                </div>
              </div>
            </div>

            {/* In-Place Continuous Shrinking Volume Bar (D3 Scale + Pale Gray Ghost Baseline) */}
            <div style={{marginTop: portrait ? 24 : 32}}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  marginBottom: 14,
                }}
              >
                <span style={{fontSize: 23, fontWeight: 800, color: '#18181B'}}>
                  {pShrink < 0.25 ? '同场景普通 MP4 体积' : '原地收缩为纯代码 SVG'}
                </span>
                <span
                  style={{
                    fontFamily: WARM_THEME.fontMono,
                    fontSize: portrait ? 38 : 44,
                    fontWeight: 900,
                    color: pShrink > 0.4 ? '#EA580C' : '#64748B',
                  }}
                >
                  {currentKb.toFixed(1)} KB
                </span>
              </div>

              <svg width="100%" viewBox={`0 0 ${barMaxW} 118`} style={{overflow: 'visible', display: 'block'}}>
                {/* Pale gray dashed ghost outline of 615 KB MP4 */}
                <rect
                  x={0}
                  y={10}
                  width={barMaxW}
                  height={62}
                  rx={16}
                  fill="rgba(148, 163, 184, 0.14)"
                  stroke="#94A3B8"
                  strokeWidth={2.5}
                  strokeDasharray="9 6"
                />
                <text
                  x={barMaxW - 14}
                  y={48}
                  textAnchor="end"
                  fill="#64748B"
                  fontSize={21}
                  fontWeight={700}
                  fontFamily={WARM_THEME.fontMono}
                >
                  MP4 原片 615 KB
                </text>

                {/* In-place morphing bar */}
                <rect
                  x={0}
                  y={10}
                  width={currentBarW}
                  height={62}
                  rx={16}
                  fill={pShrink > 0.3 ? '#2563EB' : '#64748B'}
                />

                {/* Bottom scale labels */}
                <text
                  x={0}
                  y={104}
                  fill="#2563EB"
                  fontSize={22}
                  fontWeight={800}
                  fontFamily={WARM_THEME.fontMono}
                >
                  占比 {pct.toFixed(1)}%
                </text>
                <text
                  x={barMaxW}
                  y={104}
                  textAnchor="end"
                  fill={pShrink > 0.65 ? '#EA580C' : '#94A3B8'}
                  fontSize={23}
                  fontWeight={900}
                >
                  {pShrink > 0.65 ? '仅 7.5% · 不到普通视频 1/10' : '100% 像素视频体积'}
                </text>
              </svg>
            </div>
          </WarmCard>
        </div>
      </div>

      <SubtitleBarQwenSvg cues={subtitles} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   P3: 声波原理 — 同对象原地连续变形（余弦系数叠加 → 浏览器现场算波 → 33.5 KB 童声祝福）
   ============================================================================ */
const SceneP3AudioMath: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: QwenSvgMedia;
  timing: QwenSvgTiming['p3'];
  subtitles: V3SubtitleCue[];
}> = ({portrait, durationInFrames, media, timing, subtitles}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const pAudioFocus = easeProg(t, timing.tAudioFocus, 0.5);
  const pSplit = easeProg(t, timing.tSplitCoeff, 0.75);
  const pDecode = easeProg(t, timing.tDecodeWave, 0.85);
  const pShinchan = easeProg(t, timing.tShinchan33k, 0.75);

  // Smooth cross-fade between official cosine card and 3D spectrum reconstruction
  const show3dBlend = interpolate(t, [timing.tDecodeWave - 0.15, timing.tDecodeWave + 0.55], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Same-object continuous SVG waveform morphing (D3 line math, 100% deterministic)
  const waveW = portrait ? 710 : 740;
  const waveH = portrait ? 190 : 210;
  const midY = waveH / 2;

  const {harmonicPaths, mergedWavePath} = useMemo(() => {
    const nPts = 120;
    const xS = d3.scaleLinear().domain([0, nPts - 1]).range([12, waveW - 12]);
    const lineGen = d3
      .line<[number, number]>()
      .x((d) => d[0])
      .y((d) => d[1])
      .curve(d3.curveMonotoneX);

    const phase = t * 4.2;
    const freqs = [
      {k: 2.2, amp: 28, color: '#2563EB', label: 'φ₂₂ × -8'},
      {k: 4.5, amp: 22, color: '#0D9488', label: 'φ₃₇ × -5'},
      {k: 7.4, amp: 15, color: '#EA580C', label: 'φ₅₇ × +7'},
    ];

    const harmonics = freqs.map((f, idx) => {
      const yOffset = (idx - 1) * 44 * (1 - pDecode) * pSplit;
      const pts: [number, number][] = [];
      for (let i = 0; i < nPts; i++) {
        const u = i / (nPts - 1);
        const env = Math.sin(u * Math.PI);
        const y = midY + yOffset + Math.cos(u * Math.PI * 2 * f.k + phase) * f.amp * env;
        pts.push([xS(i), y]);
      }
      return {d: lineGen(pts) ?? '', color: f.color, label: f.label};
    });

    // Real speech envelope smoothly morphing from Doreamen -> Shinchan at tShinchan33k
    const mergedPts: [number, number][] = [];
    for (let i = 0; i < nPts; i++) {
      const u = i / (nPts - 1);
      const envIdx = Math.min(DOREAMEN_WAVE.length - 1, Math.floor(u * DOREAMEN_WAVE.length));
      const dAmp = DOREAMEN_WAVE[envIdx];
      const sAmp = SHINCHAN_WAVE[envIdx];
      const realAmp = dAmp * (1 - pShinchan) + sAmp * pShinchan;
      const carrier = Math.cos(u * Math.PI * 38 + phase * 1.4);
      const y = midY + carrier * realAmp * (waveH * 0.43);
      mergedPts.push([xS(i), y]);
    }
    return {harmonicPaths: harmonics, mergedWavePath: lineGen(mergedPts) ?? ''};
  }, [t, pSplit, pDecode, pShinchan, waveW, waveH, midY]);

  const activeColor = pShinchan > 0.35 ? '#EA580C' : '#0D9488';

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS, backgroundColor: '#FAF5EE'}}>
      <SubtleStillBackdrop src={media.stageWarmImg} scaleFrom={1.01} scaleTo={1.04} />
      <EditorialVeil portrait={portrait} strength={0.96} />

      <div
        style={{
          position: 'absolute',
          top: portrait ? 204 : 52,
          left: portrait ? 78 : 88,
          right: portrait ? 170 : 88,
          display: 'flex',
          flexDirection: 'column',
          gap: portrait ? 18 : 22,
        }}
      >
        <BrandTopStrip portrait={portrait} />

        {/* Headline */}
        <div
          style={{
            fontSize: portrait ? 52 : 62,
            fontWeight: 900,
            lineHeight: 1.18,
            letterSpacing: '-0.03em',
            color: '#18181B',
          }}
        >
          声音不存音频文件，
          {portrait ? <br /> : null}
          <span style={{color: '#0D9488'}}>现场用数学算出来</span>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: portrait ? 'column' : 'row',
            gap: portrait ? 18 : 28,
            alignItems: 'stretch',
          }}
        >
          {/* Official Animated Cosine / 3D Spectrum Window */}
          <div style={{flex: portrait ? undefined : 1.04}}>
            <MediaWindowFrame
              caption={show3dBlend > 0.5 ? '官方解码演示 · 107 行 → 73,168 采样点' : '官方原理演示 · 余弦系数合成声波'}
              badgeText={show3dBlend > 0.5 ? 'JS 重叠相加' : 'MDCT 16kHz'}
              badgeColor="#0D9488"
              height={portrait ? 385 : 475}
              bgColor="#F5F8FC"
              highlightBorder={pAudioFocus > 0.1 ? '#0D9488' : undefined}
            >
              {/* Layer 1: Official Cosine Card */}
              <AbsoluteFill style={{opacity: 1 - show3dBlend}}>
                {media.cosineCardVideo ? (
                  <NonLoopVideo
                    src={media.cosineCardVideo}
                    videoFrames={media.cosineCardFrames}
                    durationInFrames={durationInFrames}
                    objectFit="contain"
                  />
                ) : null}
              </AbsoluteFill>
              {/* Layer 2: Official 3D Spectrum Reconstruction */}
              <AbsoluteFill style={{opacity: show3dBlend}}>
                {media.codeAudio3dVideo ? (
                  <NonLoopVideo
                    src={media.codeAudio3dVideo}
                    videoFrames={media.codeAudio3dFrames}
                    durationInFrames={durationInFrames}
                    objectFit="contain"
                  />
                ) : null}
              </AbsoluteFill>
            </MediaWindowFrame>
          </div>

          {/* Right / Bottom: Same-Object Continuous Morphing Wave Canvas */}
          <WarmCard
            style={{
              flex: portrait ? undefined : 1.0,
              padding: portrait ? '20px 22px' : '26px 28px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
            accentColor={activeColor}
          >
            {/* Live <cosine> Code Header */}
            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 10,
                }}
              >
                <span style={{fontSize: 21, fontWeight: 800, color: activeColor}}>
                  {pShinchan > 0.35
                    ? '带伴奏童声祝福示例（实测）'
                    : pDecode > 0.35
                      ? '浏览器 JS 解码器实时合成'
                      : '人声与配乐拆成量化余弦系数'}
                </span>
                <span
                  style={{
                    fontFamily: WARM_THEME.fontMono,
                    fontSize: 18,
                    fontWeight: 800,
                    color: '#64748B',
                  }}
                >
                  {pShinchan > 0.35 ? '312 行 · 117 条' : '64ms 短窗 · 107 条'}
                </span>
              </div>

              <div
                style={{
                  padding: '12px 16px',
                  borderRadius: 14,
                  background: '#FAF8F5',
                  border: `1.5px solid ${activeColor}44`,
                  fontFamily: WARM_THEME.fontMono,
                  fontSize: portrait ? 18 : 20,
                  fontWeight: 700,
                  color: '#1E293B',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                <span style={{color: '#0D9488'}}>&lt;cosine</span> at=&quot;1.12s&quot; gain=&quot;
                <span style={{color: '#EA580C'}}>+6dB</span>&quot; bins=&quot;
                <span style={{color: '#2563EB'}}>22:-8,-5 37:7</span>&quot;/&gt;
              </div>
            </div>

            {/* Single Same-Object Morphing SVG Stage */}
            <div style={{margin: '14px 0'}}>
              <svg width="100%" viewBox={`0 0 ${waveW} ${waveH}`} style={{display: 'block', overflow: 'visible'}}>
                <line
                  x1={10}
                  x2={waveW - 10}
                  y1={midY}
                  y2={midY}
                  stroke="#E2E8F0"
                  strokeWidth={1.5}
                  strokeDasharray="6 6"
                />
                {/* Stage 1: Individual harmonic cosines converging into Stage 2 */}
                {harmonicPaths.map((h, i) => (
                  <path
                    key={i}
                    d={h.d}
                    fill="none"
                    stroke={h.color}
                    strokeWidth={3}
                    opacity={Math.max(0.12, (1 - pDecode * 0.85) * 0.9)}
                  />
                ))}
                {/* Stage 2 -> 3: Merged real speech waveform morphing from Tea-Scene -> Children's Greeting */}
                <path
                  d={mergedWavePath}
                  fill="none"
                  stroke={activeColor}
                  strokeWidth={3.5}
                  strokeLinecap="round"
                  opacity={Math.max(0.15, pDecode)}
                />
              </svg>
            </div>

            {/* Bottom Key Numbers with Spotlight Focus Dimming */}
            <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14}}>
              <div
                style={{
                  padding: '14px 16px',
                  borderRadius: 16,
                  background: pShinchan < 0.35 ? '#F0FDFA' : '#FAF8F5',
                  border: pShinchan < 0.35 ? '1.5px solid #0D9488' : '1.5px solid #E7DDD0',
                  opacity: pShinchan > 0.35 ? 0.56 : 1,
                }}
              >
                <div style={{fontSize: 18, fontWeight: 700, color: '#57534E'}}>
                  官方样例重建规模
                </div>
                <div
                  style={{
                    fontFamily: WARM_THEME.fontMono,
                    fontSize: portrait ? 26 : 29,
                    fontWeight: 900,
                    color: '#0D9488',
                    marginTop: 4,
                  }}
                >
                  107 行 → 73,168 点
                </div>
              </div>

              <div
                style={{
                  padding: '14px 16px',
                  borderRadius: 16,
                  background: pShinchan >= 0.35 ? '#FFF7ED' : '#FAF8F5',
                  border: pShinchan >= 0.35 ? '2px solid #EA580C' : '1.5px solid #E7DDD0',
                  opacity: pShinchan >= 0.35 ? 1 : 0.62,
                  transform: `scale(${(0.97 + 0.03 * pShinchan).toFixed(3)})`,
                }}
              >
                <div style={{fontSize: 18, fontWeight: 700, color: '#57534E'}}>
                  带伴奏童声祝福文件
                </div>
                <div
                  style={{
                    fontFamily: WARM_THEME.fontMono,
                    fontSize: portrait ? 30 : 34,
                    fontWeight: 900,
                    color: '#EA580C',
                    marginTop: 4,
                  }}
                >
                  仅 33.5 KB
                </div>
              </div>
            </div>
          </WarmCard>
        </div>
      </div>

      <SubtitleBarQwenSvg cues={subtitles} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   P4: 价值对比 — 像素整段重来 vs 纯代码 MockCursor 实时改字/调数字/改声波参数
   ============================================================================ */
const SceneP4PixelVsCode: React.FC<{
  portrait: boolean;
  media: QwenSvgMedia;
  timing: QwenSvgTiming['p4'];
  subtitles: V3SubtitleCue[];
}> = ({portrait, media, timing, subtitles}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const pRedraw = easeProg(t, timing.tRedrawAll, 0.7);
  const pCodeMode = easeProg(t, timing.tPureCode, 0.5);
  const pText = easeProg(t, timing.tFixText, 0.45);
  const pMotion = easeProg(t, timing.tFixMotion, 0.45);
  const pAudio = easeProg(t, timing.tFixAudio, 0.45);

  // Spotlight dimming on Left Pixel card once narrator pivots to pure code
  const pixelCardOpacity = interpolate(pCodeMode, [0, 1], [1, 0.46]);

  // Deterministic cursor position across the 3 editable code lines
  const cursorStep = pAudio > 0.05 ? 2 : pMotion > 0.05 ? 1 : 0;
  const targetY = cursorStep === 0 ? 104 : cursorStep === 1 ? 186 : 268;
  const cursorY = interpolate(
    pMotion + pAudio,
    [0, 1, 2],
    [104, 186, 268],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );
  const cursorX = portrait ? 545 : 620;

  // Scan-wipe bar sweeping over Pixel Grid
  const wipePct = ((t * 0.75) % 1) * 100;

  // Live preview cup lift angle speeding up after tFixMotion
  const cupSpeed = pMotion > 0.5 ? 4.4 : 1.8;
  const cupLift = Math.sin(t * cupSpeed) * 10;

  // Live audio bar amplitude boosting after tFixAudio
  const audioBoost = 1 + 0.55 * pAudio;

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS, backgroundColor: '#FAF5EE'}}>
      <SubtleStillBackdrop src={media.stageWarmImg} scaleFrom={1.0} scaleTo={1.035} />
      <EditorialVeil portrait={portrait} strength={0.96} />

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
        <BrandTopStrip portrait={portrait} />

        <div
          style={{
            fontSize: portrait ? 52 : 62,
            fontWeight: 900,
            lineHeight: 1.18,
            letterSpacing: '-0.03em',
            color: '#18181B',
          }}
        >
          像素视频<span style={{color: '#94A3B8'}}>整段重抽</span>
          {portrait ? <br /> : ' '}vs 纯代码
          <span style={{color: '#2563EB'}}>精准改一行</span>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: portrait ? 'column' : 'row',
            gap: portrait ? 18 : 28,
            alignItems: 'stretch',
          }}
        >
          {/* Left / Top: Pixel Video Card (dims once pure code takes spotlight) */}
          <WarmCard
            style={{
              flex: portrait ? undefined : 0.78,
              padding: portrait ? '20px 22px' : '26px 28px',
            }}
            opacity={pixelCardOpacity}
            accentColor={pRedraw > 0.1 && pCodeMode < 0.3 ? '#EA580C' : undefined}
          >
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14}}>
              <span style={{fontSize: 25, fontWeight: 900, color: '#57534E'}}>
                传统像素视频
              </span>
              <span
                style={{
                  fontSize: 18,
                  fontWeight: 800,
                  color: '#EA580C',
                  background: '#FFF7ED',
                  border: '1px solid #FDBA74',
                  borderRadius: 999,
                  padding: '4px 12px',
                }}
              >
                黑盒像素块
              </span>
            </div>

            {/* Stylized Pixel Grid with full-frame redraw sweep */}
            <div
              style={{
                position: 'relative',
                height: portrait ? 165 : 310,
                borderRadius: 16,
                background: '#F5F0E8',
                border: '1.5px solid #E5DBCE',
                overflow: 'hidden',
                display: 'grid',
                gridTemplateColumns: 'repeat(12, 1fr)',
                gridTemplateRows: portrait ? 'repeat(5, 1fr)' : 'repeat(8, 1fr)',
                gap: 3,
                padding: 8,
              }}
            >
              {Array.from({length: portrait ? 60 : 96}).map((_, i) => {
                const hue = ((i * 37 + Math.floor(t * 4) * 19) % 5);
                const cols = ['#CBD5E1', '#E2E8F0', '#BFDBFE', '#FED7AA', '#D6D3D1'];
                return (
                  <div
                    key={i}
                    style={{
                      borderRadius: 4,
                      background: cols[hue],
                      opacity: 0.85,
                    }}
                  />
                );
              })}

              {/* Full-frame redraw scan bar */}
              {pRedraw > 0.05 ? (
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    left: `${wipePct}%`,
                    width: 6,
                    background: '#EA580C',
                    boxShadow: '0 0 18px rgba(234,88,12,0.55)',
                  }}
                />
              ) : null}

              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <div
                  style={{
                    background: 'rgba(255,255,255,0.95)',
                    border: '2px solid #EA580C',
                    borderRadius: 16,
                    padding: '12px 22px',
                    fontSize: portrait ? 24 : 26,
                    fontWeight: 900,
                    color: '#C2410C',
                    boxShadow: '0 10px 24px rgba(31,24,18,0.12)',
                  }}
                >
                  改 1 个细节 → 整段重来 ↻
                </div>
              </div>
            </div>
          </WarmCard>

          {/* Right / Bottom: Pure Code Editable Card with Deterministic Precision Cursor */}
          <WarmCard
            style={{
              flex: portrait ? undefined : 1.25,
              padding: portrait ? '20px 22px' : '26px 28px',
            }}
            accentColor={pCodeMode > 0.15 ? '#2563EB' : undefined}
          >
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16}}>
              <span style={{fontSize: 25, fontWeight: 900, color: '#2563EB'}}>
                纯代码 SVG · 局部直接改
              </span>
              <span
                style={{
                  fontSize: 18,
                  fontWeight: 800,
                  color: '#0D9488',
                  background: '#F0FDFA',
                  border: '1px solid #99F6E4',
                  borderRadius: 999,
                  padding: '4px 12px',
                }}
              >
                所改即所得
              </span>
            </div>

            <div style={{position: 'relative', display: 'flex', flexDirection: 'column', gap: 14}}>
              {/* Row 1: Fix Text */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: '14px 18px',
                  borderRadius: 16,
                  background: pText > 0.1 ? '#EFF6FF' : '#FAF8F5',
                  border: pText > 0.1 ? '2px solid #2563EB' : '1.5px solid #E7DDD0',
                }}
              >
                <div style={{minWidth: 0}}>
                  <div style={{fontSize: 21, fontWeight: 900, color: '#2563EB'}}>字错直接改字</div>
                  <code
                    style={{
                      fontFamily: WARM_THEME.fontMono,
                      fontSize: portrait ? 18 : 21,
                      fontWeight: 700,
                      color: '#1E293B',
                    }}
                  >
                    &lt;text&gt;茶里有
                    {pText > 0.45 ? (
                      <span style={{color: '#16A34A', background: '#DCFCE7', padding: '1px 6px', borderRadius: 6}}>
                        柠檬味
                      </span>
                    ) : (
                      <span style={{color: '#DC2626', textDecoration: 'line-through'}}>柠萌味</span>
                    )}
                    &lt;/text&gt;
                  </code>
                </div>
                <div
                  style={{
                    padding: '8px 14px',
                    borderRadius: 12,
                    background: '#FFFFFF',
                    border: '1px solid #CBD5E1',
                    fontSize: 20,
                    fontWeight: 800,
                    color: pText > 0.45 ? '#15803D' : '#94A3B8',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {pText > 0.45 ? '✓ 已更正' : '待修改'}
                </div>
              </div>

              {/* Row 2: Fix Motion Speed */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: '14px 18px',
                  borderRadius: 16,
                  background: pMotion > 0.1 ? '#FFF7ED' : '#FAF8F5',
                  border: pMotion > 0.1 ? '2px solid #EA580C' : '1.5px solid #E7DDD0',
                }}
              >
                <div style={{minWidth: 0}}>
                  <div style={{fontSize: 21, fontWeight: 900, color: '#EA580C'}}>动作慢直接调数字</div>
                  <code
                    style={{
                      fontFamily: WARM_THEME.fontMono,
                      fontSize: portrait ? 18 : 21,
                      fontWeight: 700,
                      color: '#1E293B',
                    }}
                  >
                    kf_hand_cup{' '}
                    <span style={{color: '#EA580C', background: '#FFEDD5', padding: '1px 6px', borderRadius: 6}}>
                      {pMotion > 0.45 ? '2.8s' : '4.4s'}
                    </span>{' '}
                    ease-out
                  </code>
                </div>
                {/* Live mini cup motion indicator */}
                <div
                  style={{
                    width: 96,
                    height: 46,
                    borderRadius: 12,
                    background: '#FFFFFF',
                    border: '1px solid #FED7AA',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                  }}
                >
                  <div
                    style={{
                      width: 18,
                      height: 18,
                      borderRadius: 9,
                      background: '#EA580C',
                      transform: `translateY(${cupLift.toFixed(1)}px)`,
                    }}
                  />
                  <span style={{fontSize: 17, fontWeight: 800, color: '#EA580C'}}>
                    {pMotion > 0.45 ? '1.6x' : '1.0x'}
                  </span>
                </div>
              </div>

              {/* Row 3: Fix Audio Parameter */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: '14px 18px',
                  borderRadius: 16,
                  background: pAudio > 0.1 ? '#F0FDFA' : '#FAF8F5',
                  border: pAudio > 0.1 ? '2px solid #0D9488' : '1.5px solid #E7DDD0',
                }}
              >
                <div style={{minWidth: 0}}>
                  <div style={{fontSize: 21, fontWeight: 900, color: '#0D9488'}}>连声音也对着参数改</div>
                  <code
                    style={{
                      fontFamily: WARM_THEME.fontMono,
                      fontSize: portrait ? 18 : 21,
                      fontWeight: 700,
                      color: '#1E293B',
                    }}
                  >
                    &lt;cosine gainOffsetDb=&quot;
                    <span style={{color: '#0D9488', background: '#CCFBF1', padding: '1px 6px', borderRadius: 6}}>
                      {pAudio > 0.45 ? '+6' : '+3'}
                    </span>
                    &quot;/&gt;
                  </code>
                </div>
                {/* Live responding mini waveform */}
                <div
                  style={{
                    width: 96,
                    height: 46,
                    borderRadius: 12,
                    background: '#FFFFFF',
                    border: '1px solid #99F6E4',
                    padding: '0 8px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  {[0.35, 0.72, 0.55, 0.9, 0.62, 0.8, 0.45].map((h, i) => (
                    <div
                      key={i}
                      style={{
                        flex: 1,
                        height: `${Math.min(92, Math.round(h * 52 * audioBoost))}%`,
                        borderRadius: 3,
                        background: '#0D9488',
                      }}
                    />
                  ))}
                </div>
              </div>

              {/* Deterministic Simulated macOS Cursor */}
              {pCodeMode > 0.15 ? (
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    transform: `translate(${cursorX}px, ${cursorY - 56}px)`,
                    pointerEvents: 'none',
                    zIndex: 25,
                    filter: 'drop-shadow(0 6px 10px rgba(31,24,18,0.22))',
                  }}
                >
                  <svg width={38} height={38} viewBox="0 0 44 44">
                    <path
                      d="M7 5 L7 36 L15.5 28.5 L21.5 39 L26.5 36.2 L20.5 25.5 L31 25.5 Z"
                      fill="#18181B"
                      stroke="#FFFFFF"
                      strokeWidth={3}
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              ) : null}
            </div>
          </WarmCard>
        </div>
      </div>

      <SubtitleBarQwenSvg cues={subtitles} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   P5: 边界泼冷水收口 — 实查 GitHub 仓库截图 + 2 条硬实情 + 轻量自然尾卡（零催关注）
   ============================================================================ */
const SceneP5RealityClose: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: QwenSvgMedia;
  timing: QwenSvgTiming['p5'];
  subtitles: V3SubtitleCue[];
}> = ({portrait, durationInFrames, media, timing, subtitles}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const pRepo = easeProg(t, timing.tRepoOnly, 0.5);
  const pStamp = springProg(frame, fps, timing.tNotOpen);
  const pCartoon = easeProg(t, timing.tCartoonOnly, 0.55);
  const pClose = easeProg(t, timing.tExplorePath, 0.55);
  const ulProg = easeProg(t, timing.tNoPhotoreal, 0.65);

  const roughBox = useMemo(() => {
    const rect = roughGen.rectangle(4, 4, 248, 52, {
      seed: 20269,
      roughness: 1.25,
      stroke: '#EA580C',
      strokeWidth: 3,
    });
    return roughGen.toPaths(rect);
  }, []);

  const ghImg = portrait ? media.githubShot9x16 : media.githubShot16x9;

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS, backgroundColor: '#FAF5EE'}}>
      <BackdropSlot
        stillMode={media.stillMode}
        videoSrc={media.p5OutroVideo}
        videoFrames={media.p5OutroFrames}
        stillSrc={media.p5OutroStill}
        durationInFrames={durationInFrames}
        objectPosition={portrait ? 'center bottom' : 'right bottom'}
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
          gap: portrait ? 18 : 22,
        }}
      >
        <BrandTopStrip portrait={portrait} />

        {/* Headline */}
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
              fontSize: portrait ? 54 : 62,
              fontWeight: 900,
              lineHeight: 1.15,
              letterSpacing: '-0.03em',
              color: '#18181B',
            }}
          >
            先别急着找安装：
            <span style={{color: '#EA580C'}}>两点实情</span>先看清
          </div>

          {/* Hand-drawn Stamp Badge drops on "模型还没开源" */}
          <div
            style={{
              position: 'relative',
              width: 256,
              height: 60,
              transform: `scale(${(0.88 + 0.12 * Math.min(1, pStamp)).toFixed(3)}) rotate(-1.5deg)`,
              opacity: Math.max(0.25, pStamp),
            }}
          >
            <svg width={256} height={60} viewBox="0 0 256 60" style={{position: 'absolute', inset: 0}}>
              {roughBox.map((p, idx) => (
                <path
                  key={idx}
                  d={p.d}
                  fill="rgba(255, 247, 237, 0.92)"
                  stroke={p.stroke}
                  strokeWidth={p.strokeWidth}
                  strokeLinecap="round"
                  {...safeEvolve(Math.max(0.2, pStamp), p.d)}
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
                fontSize: 25,
                fontWeight: 900,
                color: '#C2410C',
                letterSpacing: '0.02em',
              }}
            >
              暂未开源权重
            </div>
          </div>
        </div>

        {/* Clean Real GitHub Repo Proof Screenshot */}
        <MediaWindowFrame
          caption="GitHub 实查 · QwenLM/Qwen-SVG（2,132+ Stars）"
          badgeText="仅论文 + 示例"
          badgeColor="#EA580C"
          height={portrait ? 310 : 350}
          bgColor="#FFFFFF"
          highlightBorder={pRepo > 0.1 ? '#EA580C' : undefined}
        >
          {ghImg ? (
            <Img
              src={staticFile(ghImg)}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'contain',
                objectPosition: 'center center',
              }}
            />
          ) : null}
        </MediaWindowFrame>

        {/* Two Clean Unnumbered Honest Reality Cards (ZERO 01/02 PPT numbers) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: portrait ? '1fr' : '1fr 1fr',
            gap: portrait ? 14 : 24,
          }}
        >
          <WarmCard
            style={{padding: portrait ? '18px 22px' : '22px 26px'}}
            accentColor={pStamp > 0.2 ? '#EA580C' : undefined}
          >
            <div style={{fontSize: 22, fontWeight: 900, color: '#C2410C', marginBottom: 6}}>
              开源现状 · 现在还跑不了
            </div>
            <div style={{fontSize: portrait ? 24 : 26, fontWeight: 700, color: '#18181B', lineHeight: 1.42}}>
              仓库只公开技术报告与可直接打开的示例，无模型权重与推理代码。
            </div>
          </WarmCard>

          <WarmCard
            style={{padding: portrait ? '18px 22px' : '22px 26px'}}
            accentColor={pCartoon > 0.2 ? '#2563EB' : undefined}
          >
            <div style={{fontSize: 22, fontWeight: 900, color: '#2563EB', marginBottom: 6}}>
              能力边界 · 官方明确说明
            </div>
            <div style={{fontSize: portrait ? 24 : 26, fontWeight: 700, color: '#18181B', lineHeight: 1.42}}>
              <Underline color="#EA580C" strokeWidth={3} progress={ulProg} seed={20270}>
                <span>画不出电影写实画面</span>
              </Underline>
              ，目前偏卡通、排版与轻动画。
            </div>
          </WarmCard>
        </div>

        {/* Quiet Natural Personal Brand Closing Footer (ZERO "点个关注") */}
        <div
          style={{
            marginTop: portrait ? 4 : 6,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: portrait ? '12px 20px' : '14px 24px',
            borderRadius: 16,
            background: 'rgba(255,255,255,0.92)',
            border: '1.5px solid #E5DBCE',
            opacity: Math.max(0.7, pClose),
          }}
        >
          <span style={{fontSize: portrait ? 21 : 23, fontWeight: 800, color: '#18181B'}}>
            示例频道 · 开源拆解
          </span>
          <span
            style={{
              fontFamily: WARM_THEME.fontMono,
              fontSize: portrait ? 19 : 21,
              fontWeight: 700,
              color: '#64748B',
            }}
          >
            QwenLM/Qwen-SVG · arXiv:2612.15631
          </span>
        </div>
      </div>

      <SubtitleBarQwenSvg cues={subtitles} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   Root Composition — Dual Aspect Ratio (9:16 XHS/WeChat/Douyin + 16:9 YT/X)
   ============================================================================ */
export const QwenSvgVideo: React.FC<QwenSvgVideoProps> = ({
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
    <AbsoluteFill style={{backgroundColor: '#FAF5EE', fontFamily: FONT_SANS}}>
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

      <Sequence from={f1} durationInFrames={f2} name="P2-VolumeProof">
        <SceneP2VolumeProof
          portrait={portrait}
          durationInFrames={f2}
          media={media}
          timing={timing.p2}
          subtitles={subtitles.p2}
        />
      </Sequence>

      <Sequence from={f1 + f2} durationInFrames={f3} name="P3-AudioMath">
        <SceneP3AudioMath
          portrait={portrait}
          durationInFrames={f3}
          media={media}
          timing={timing.p3}
          subtitles={subtitles.p3}
        />
      </Sequence>

      <Sequence from={f1 + f2 + f3} durationInFrames={f4} name="P4-PixelVsCode">
        <SceneP4PixelVsCode
          portrait={portrait}
          media={media}
          timing={timing.p4}
          subtitles={subtitles.p4}
        />
      </Sequence>

      <Sequence from={f1 + f2 + f3 + f4} durationInFrames={f5} name="P5-RealityClose">
        <SceneP5RealityClose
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
