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

export interface AppleSubtitleCue {
  index: number;
  startSec: number;
  endSec: number;
  text: string;
  highlightWord?: string;
}

export interface AppleSegmentMedia {
  seg01Video: string;
  seg01VideoFrames: number;
  seg02Image: string;
  seg03Image: string;
  seg04aImage: string;
  seg04bVideo: string;
  seg04bVideoFrames: number;
  seg05aImage: string;
  seg05bVideo: string;
  seg05bVideoFrames: number;
}

export type AppleMinimalVideoProps = {
  platform: 'xiaohongshu' | 'x';
  fps: number;
  audioUrl: string;
  durations: {
    seg01: number;
    seg02: number;
    seg03: number;
    seg04: number;
    seg05: number;
  };
  media: AppleSegmentMedia;
  subtitles: {
    seg01: AppleSubtitleCue[];
    seg02: AppleSubtitleCue[];
    seg03: AppleSubtitleCue[];
    seg04: AppleSubtitleCue[];
    seg05: AppleSubtitleCue[];
  };
};

const FONT_SANS =
  '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "SF Pro Display", "Helvetica Neue", sans-serif';

const COLORS = {
  ink: '#141619',
  muted: '#4B5563',
  softMuted: '#64748B',
  blue: '#0071E3',
  blueSoft: 'rgba(0, 113, 227, 0.11)',
  blueBorder: 'rgba(0, 113, 227, 0.30)',
  amber: '#B45309',
  amberStrong: '#C2410C',
  amberSoft: 'rgba(217, 119, 6, 0.12)',
  amberBorder: 'rgba(217, 119, 6, 0.30)',
  green: '#157F47',
  greenSoft: 'rgba(21, 127, 71, 0.12)',
  greenBorder: 'rgba(21, 127, 71, 0.30)',
  glassBg: 'rgba(255, 255, 255, 0.90)',
  glassBgStrong: 'rgba(255, 255, 255, 0.94)',
  glassBorder: 'rgba(255, 255, 255, 0.96)',
  glassShadow:
    '0 18px 42px rgba(15, 23, 42, 0.08), 0 2px 8px rgba(15, 23, 42, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.98)',
};

const glassCardStyle = (extra: React.CSSProperties = {}): React.CSSProperties => ({
  background: COLORS.glassBg,
  border: `1.5px solid ${COLORS.glassBorder}`,
  boxShadow: COLORS.glassShadow,
  borderRadius: 26,
  ...extra,
});

function useSpringReveal(frame: number, fps: number, delaySec: number, yOffset = 22): React.CSSProperties {
  const start = Math.round(delaySec * fps);
  if (frame < start) {
    return {opacity: 0, visibility: 'hidden'};
  }
  if (frame >= start + 30) {
    return {opacity: 1};
  }
  const progress = spring({
    frame: frame - start,
    fps,
    config: {damping: 20, stiffness: 155, mass: 0.9},
  });
  const opacity = interpolate(frame, [start, start + 9], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const translateY = interpolate(progress, [0, 1], [yOffset, 0]);
  const scale = interpolate(progress, [0, 1], [0.975, 1]);
  return {
    opacity,
    transform: `translateY(${translateY.toFixed(2)}px) scale(${scale.toFixed(4)})`,
  };
}

const KenBurnsPhoto: React.FC<{
  src: string;
  durationInFrames: number;
  zoomFrom?: number;
  zoomTo?: number;
  panX?: number;
  panY?: number;
}> = ({src, durationInFrames, zoomFrom = 1.0, zoomTo = 1.065, panX = 0, panY = -10}) => {
  const frame = useCurrentFrame();
  const t = interpolate(frame, [0, Math.max(1, durationInFrames)], [0, 1], {
    easing: Easing.inOut(Easing.sin),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const scale = zoomFrom + (zoomTo - zoomFrom) * t;
  const tx = panX * t;
  const ty = panY * t;
  return (
    <AbsoluteFill style={{overflow: 'hidden', backgroundColor: '#EEF2F6'}}>
      <Img
        src={staticFile(src)}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`,
          transformOrigin: 'center center',
        }}
      />
    </AbsoluteFill>
  );
};

const FullBleedVeo: React.FC<{
  src: string;
  videoFrames: number;
  durationInFrames: number;
}> = ({src, videoFrames, durationInFrames}) => {
  const frame = useCurrentFrame();
  const clip = (
    <OffthreadVideo
      muted
      src={staticFile(src)}
      style={{
        width: '100%',
        height: '100%',
        objectFit: 'cover',
        transform: 'scale(1.03)',
        transformOrigin: 'center center',
      }}
    />
  );
  return (
    <AbsoluteFill style={{overflow: 'hidden', backgroundColor: '#EEF2F6'}}>
      {videoFrames > 0 && videoFrames < durationInFrames ? (
        <Freeze frame={Math.max(0, videoFrames - 2)} active={frame >= videoFrames - 1}>
          {clip}
        </Freeze>
      ) : (
        clip
      )}
    </AbsoluteFill>
  );
};

const Scrim: React.FC<{portrait: boolean; strength?: 'light' | 'medium'}> = ({
  portrait,
  strength = 'medium',
}) => {
  const topA = strength === 'light' ? 0.56 : 0.68;
  const midA = strength === 'light' ? 0.28 : 0.38;
  const bg = portrait
    ? `linear-gradient(180deg, rgba(246, 248, 252, ${topA}) 0%, rgba(246, 248, 252, ${midA}) 36%, rgba(246, 248, 252, 0.06) 56%, rgba(255,255,255,0) 68%)`
    : `linear-gradient(90deg, rgba(246, 248, 252, ${topA + 0.05}) 0%, rgba(246, 248, 252, ${midA + 0.04}) 44%, rgba(246, 248, 252, 0.06) 60%, rgba(255,255,255,0) 72%)`;
  return <AbsoluteFill style={{background: bg, pointerEvents: 'none'}} />;
};

const EyebrowPill: React.FC<{
  label: string;
  accent?: string;
  portrait: boolean;
}> = ({label, accent = COLORS.blue, portrait}) => (
  <div
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 10,
      padding: portrait ? '10px 20px' : '9px 18px',
      borderRadius: 999,
      background: 'rgba(255, 255, 255, 0.92)',
      border: '1.5px solid rgba(255, 255, 255, 0.98)',
      boxShadow: '0 8px 22px rgba(15, 23, 42, 0.07), inset 0 1px 0 rgba(255, 255, 255, 1)',
      width: 'fit-content',
    }}
  >
    <span
      style={{
        width: 9,
        height: 9,
        borderRadius: 999,
        backgroundColor: accent,
        display: 'inline-block',
      }}
    />
    <span
      style={{
        fontSize: portrait ? 25 : 23,
        fontWeight: 700,
        color: COLORS.muted,
        letterSpacing: '0.02em',
      }}
    >
      {label}
    </span>
  </div>
);

const SubtitleBar: React.FC<{
  cues: AppleSubtitleCue[];
  portrait: boolean;
}> = ({cues, portrait}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const time = frame / fps;
  const active = cues.find((c) => time >= c.startSec && time < c.endSec);
  if (!active) return null;

  const renderText = () => {
    const hl = active.highlightWord?.trim();
    if (!hl || !active.text.includes(hl)) {
      return <span>{active.text}</span>;
    }
    const idx = active.text.indexOf(hl);
    const before = active.text.slice(0, idx);
    const after = active.text.slice(idx + hl.length);
    return (
      <>
        {before ? <span>{before}</span> : null}
        <span style={{color: COLORS.blue}}>{hl}</span>
        {after ? <span>{after}</span> : null}
      </>
    );
  };

  // 小红书安全区：left>=64, right>=148 (width=868), bottom>=420 -> 胶囊底边停在 y=1474 (bottom: 446px)
  const containerStyle: React.CSSProperties = portrait
    ? {
        position: 'absolute',
        left: 64,
        width: 868,
        bottom: 446,
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none',
      }
    : {
        position: 'absolute',
        left: 120,
        right: 120,
        bottom: 44,
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none',
      };

  return (
    <div style={containerStyle}>
      <div
        key={active.index}
        style={{
          background: 'rgba(255, 255, 255, 0.93)',
          border: '1.5px solid rgba(255, 255, 255, 0.98)',
          boxShadow: '0 12px 32px rgba(15, 23, 42, 0.11), 0 2px 6px rgba(15, 23, 42, 0.05)',
          borderRadius: 22,
          padding: portrait ? '15px 28px' : '14px 32px',
          maxWidth: portrait ? 840 : 1440,
          textAlign: 'center',
          fontSize: portrait ? 40 : 38,
          fontWeight: 700,
          lineHeight: 1.34,
          letterSpacing: '-0.01em',
          color: COLORS.ink,
          fontFamily: FONT_SANS,
        }}
      >
        {renderText()}
      </div>
    </div>
  );
};

// 安全区内容容器：9:16 严格在 left=68, width=856, top=196；16:9 左侧杂志列 left=88, width=870, top=84
const StageContainer: React.FC<{
  portrait: boolean;
  children: React.ReactNode;
  extraStyle?: React.CSSProperties;
}> = ({portrait, children, extraStyle = {}}) => (
  <div
    style={{
      position: 'absolute',
      left: portrait ? 68 : 88,
      top: portrait ? 196 : 84,
      width: portrait ? 856 : 868,
      display: 'flex',
      flexDirection: 'column',
      gap: portrait ? 20 : 18,
      fontFamily: FONT_SANS,
      ...extraStyle,
    }}
  >
    {children}
  </div>
);

/* ==================== SCENE 01: HOOK (Veo 3.1 + 175个App磨砂条) ==================== */
const Scene01Hook: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: AppleSegmentMedia;
  cues: AppleSubtitleCue[];
}> = ({portrait, durationInFrames, media, cues}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const eyebrowAnim = useSpringReveal(frame, fps, 0.05, 14);
  const heroAnim = useSpringReveal(frame, fps, 0.86, 26); // 卡 "175 个 App"
  const subAnim = useSpringReveal(frame, fps, 3.44, 16); // 卡 "长按一个个拖"
  const ctaAnim = useSpringReveal(frame, fps, 5.92, 20); // 卡 "拿数据线插到 Mac 上"

  return (
    <AbsoluteFill>
      <FullBleedVeo
        src={media.seg01Video}
        videoFrames={media.seg01VideoFrames}
        durationInFrames={durationInFrames}
      />
      <Scrim portrait={portrait} strength="light" />
      <StageContainer portrait={portrait}>
        <div style={eyebrowAnim}>
          <EyebrowPill label="实测记录 · iPhone 桌面整理" portrait={portrait} />
        </div>

        <div
          style={{
            ...heroAnim,
            ...glassCardStyle({
              padding: portrait ? '34px 36px' : '34px 38px',
            }),
          }}
        >
          <div
            style={{
              fontSize: portrait ? 62 : 60,
              fontWeight: 800,
              lineHeight: 1.2,
              letterSpacing: '-0.025em',
              color: COLORS.ink,
            }}
          >
            <span style={{color: COLORS.blue}}>175 个 App</span> 摊六页
          </div>
          <div
            style={{
              ...subAnim,
              marginTop: 14,
              fontSize: portrait ? 32 : 30,
              fontWeight: 600,
              color: COLORS.muted,
              lineHeight: 1.4,
            }}
          >
            长按手拖两下就烦，干脆插到 Mac 上让 AI 理
          </div>
        </div>

        <div
          style={{
            ...ctaAnim,
            ...glassCardStyle({
              padding: portrait ? '20px 28px' : '18px 26px',
              borderRadius: 20,
              background: 'rgba(255, 255, 255, 0.86)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              width: 'fit-content',
              gap: 18,
            }),
          }}
        >
          <span
            style={{
              padding: '6px 14px',
              borderRadius: 999,
              background: COLORS.blueSoft,
              color: COLORS.blue,
              fontSize: portrait ? 24 : 22,
              fontWeight: 800,
            }}
          >
            USB-C 连 Mac
          </span>
          <span
            style={{
              fontSize: portrait ? 30 : 28,
              fontWeight: 700,
              color: COLORS.ink,
            }}
          >
            让 AI 帮我把六页理成一页
          </span>
        </div>
      </StageContainer>
      <SubtitleBar cues={cues} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ==================== SCENE 02: AI MISCLASSIFICATION (nano-pro + 3张磨砂错位卡) ==================== */
const Scene02AiFail: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: AppleSegmentMedia;
  cues: AppleSubtitleCue[];
}> = ({portrait, durationInFrames, media, cues}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const headAnim = useSpringReveal(frame, fps, 0.05, 16);
  const card1Anim = useSpringReveal(frame, fps, 2.14, 24); // 卡 "掏耳朵"
  const card2Anim = useSpringReveal(frame, fps, 4.88, 24); // 卡 "耳机软件"
  const shiftAnim = useSpringReveal(frame, fps, 7.48, 16); // 卡 "按使用时间排"
  const card3Anim = useSpringReveal(frame, fps, 10.22, 24); // 卡 "挂后台"
  const hrsGlow = interpolate(frame, [Math.round(11.95 * fps), Math.round(12.35 * fps)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const renderRow = (
    anim: React.CSSProperties,
    badge: string,
    left: string,
    right: string,
    highlight = false,
  ) => (
    <div
      style={{
        ...anim,
        ...glassCardStyle({
          padding: portrait ? '24px 28px' : '22px 26px',
          borderRadius: 22,
          border: highlight
            ? `2px solid rgba(217, 119, 6, ${(0.22 + 0.45 * hrsGlow).toFixed(2)})`
            : `1.5px solid ${COLORS.glassBorder}`,
          background: highlight ? 'rgba(255, 252, 247, 0.88)' : COLORS.glassBg,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
        }),
      }}
    >
      <div style={{display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap'}}>
        <span
          style={{
            padding: '6px 14px',
            borderRadius: 12,
            background: COLORS.amberSoft,
            color: COLORS.amberStrong,
            fontSize: portrait ? 23 : 21,
            fontWeight: 800,
            flexShrink: 0,
          }}
        >
          {badge}
        </span>
        <span
          style={{
            fontSize: portrait ? 34 : 31,
            fontWeight: 800,
            color: COLORS.ink,
          }}
        >
          {left}
        </span>
        <span style={{fontSize: portrait ? 30 : 28, fontWeight: 800, color: COLORS.amber}}>→</span>
        <span
          style={{
            fontSize: portrait ? 34 : 31,
            fontWeight: 800,
            color: highlight ? COLORS.amberStrong : COLORS.amber,
          }}
        >
          {right}
        </span>
      </div>
    </div>
  );

  return (
    <AbsoluteFill>
      <KenBurnsPhoto
        src={media.seg02Image}
        durationInFrames={durationInFrames}
        zoomFrom={1.0}
        zoomTo={1.068}
        panX={portrait ? 0 : -14}
        panY={-8}
      />
      <Scrim portrait={portrait} strength="medium" />
      <StageContainer portrait={portrait} extraStyle={{gap: portrait ? 18 : 16}}>
        <div style={headAnim}>
          <EyebrowPill label="01 · 先让 AI 自己分类的结果" accent={COLORS.amberStrong} portrait={portrait} />
          <div
            style={{
              marginTop: 14,
              fontSize: portrait ? 50 : 46,
              fontWeight: 800,
              color: COLORS.ink,
              letterSpacing: '-0.02em',
              lineHeight: 1.24,
            }}
          >
            让它自由发挥，结果翻了三次车
          </div>
        </div>

        {renderRow(card1Anim, '错分', '掏耳朵软件', '运动健康？')}
        {renderRow(card2Anim, '错分', '耳机软件', '家居？')}

        <div
          style={{
            ...shiftAnim,
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            marginTop: 4,
            paddingLeft: 6,
          }}
        >
          <span
            style={{
              width: 28,
              height: 3,
              borderRadius: 99,
              backgroundColor: COLORS.amberStrong,
              display: 'inline-block',
            }}
          />
          <span style={{fontSize: portrait ? 26 : 24, fontWeight: 700, color: COLORS.muted}}>
            改按「使用时间」排，结果更离谱
          </span>
        </div>

        <div
          style={{
            ...card3Anim,
            ...glassCardStyle({
              padding: portrait ? '26px 28px' : '24px 26px',
              borderRadius: 24,
              border: `2px solid rgba(194, 65, 12, ${(0.22 + 0.50 * hrsGlow).toFixed(2)})`,
              background: 'rgba(255, 253, 249, 0.90)',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }),
          }}
        >
          <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14}}>
            <span style={{fontSize: portrait ? 32 : 29, fontWeight: 800, color: COLORS.ink}}>
              挂后台的语音输入法
            </span>
            <span
              style={{
                padding: '7px 16px',
                borderRadius: 999,
                background: COLORS.amberSoft,
                color: COLORS.amberStrong,
                fontSize: portrait ? 30 : 27,
                fontWeight: 900,
                transform: `scale(${(1 + 0.05 * hrsGlow).toFixed(3)})`,
              }}
            >
              166 小时
            </span>
          </div>
          <div style={{fontSize: portrait ? 29 : 26, fontWeight: 700, color: COLORS.amberStrong}}>
            → 差点被摆到首页第一格
          </div>
        </div>
      </StageContainer>
      <SubtitleBar cues={cues} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ==================== SCENE 03: SCREEN TIME + DESENSITIZED ONE-PAGE GRID ==================== */
const FOLDERS_12 = [
  '生活', '办公', '出行', '影像',
  '工具', '阅读', '影音', '效率',
  '社交', '购物', '记录', '系统',
];

const Scene03ScreenTime: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: AppleSegmentMedia;
  cues: AppleSubtitleCue[];
}> = ({portrait, durationInFrames, media, cues}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const switchFrame = Math.round(10.30 * fps); // 卡 "最常用的放最下面两行"
  // 顺序淡出再淡入，避免 Phase A / Phase B 同时半透明叠层导致重影或软件合成瓦片异常
  const phaseAOpacity = interpolate(frame, [switchFrame - 6, switchFrame], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const phaseBOpacity = interpolate(frame, [switchFrame + 1, switchFrame + 9], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const phaseBSpring = spring({
    frame: Math.max(0, frame - (switchFrame + 1)),
    fps,
    config: {damping: 20, stiffness: 150, mass: 0.9},
  });

  const headAnim = useSpringReveal(frame, fps, 0.05, 16);
  const kpi1Anim = useSpringReveal(frame, fps, 2.46, 24); // 卡 "321 小时"
  const kpi2Anim = useSpringReveal(frame, fps, 5.14, 24); // 卡 "3,401 次"
  const ruleAnim = useSpringReveal(frame, fps, 7.40, 18); // 卡 "最先点开谁"

  // 单页网格内部高亮卡点
  const thumbGlow = interpolate(frame, [Math.round(11.35 * fps), Math.round(11.90 * fps)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const folderGlow = interpolate(frame, [Math.round(14.50 * fps), Math.round(15.00 * fps)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const renderFolderTile = (name: string) => (
    <div
      key={name}
      style={{
        background:
          folderGlow > 0.1
            ? `rgba(255, 255, 255, ${(0.76 + 0.18 * folderGlow).toFixed(2)})`
            : 'rgba(255, 255, 255, 0.72)',
        border: `1.5px solid ${
          folderGlow > 0.25 ? 'rgba(0, 113, 227, 0.34)' : 'rgba(15, 23, 42, 0.08)'
        }`,
        borderRadius: 16,
        padding: portrait ? '10px 8px' : '9px 6px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        boxShadow: folderGlow > 0.25 ? '0 6px 16px rgba(0, 113, 227, 0.10)' : 'none',
      }}
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 4,
          padding: 5,
          borderRadius: 9,
          background: 'rgba(15, 23, 42, 0.05)',
        }}
      >
        {[0, 1, 2, 3].map((d) => (
          <span
            key={d}
            style={{
              width: portrait ? 10 : 9,
              height: portrait ? 10 : 9,
              borderRadius: 3,
              background:
                folderGlow > 0.3 && d === 0
                  ? 'rgba(0, 113, 227, 0.45)'
                  : 'rgba(71, 85, 105, 0.24)',
              display: 'block',
            }}
          />
        ))}
      </div>
      <span
        style={{
          fontSize: portrait ? 21 : 19,
          fontWeight: 700,
          color: COLORS.ink,
          lineHeight: 1.1,
        }}
      >
        {name}
      </span>
    </div>
  );

  return (
    <AbsoluteFill>
      <KenBurnsPhoto
        src={media.seg03Image}
        durationInFrames={durationInFrames}
        zoomFrom={1.0}
        zoomTo={1.07}
        panX={portrait ? 0 : -12}
        panY={-10}
      />
      <Scrim portrait={portrait} strength="medium" />

      {/* Phase A: 30 天屏幕时间双大数字卡 */}
      {phaseAOpacity > 0.01 ? (
        <StageContainer portrait={portrait} extraStyle={{opacity: phaseAOpacity}}>
          <div style={headAnim}>
            <EyebrowPill label="02 · 导出近 30 天屏幕时间" portrait={portrait} />
            <div
              style={{
                marginTop: 14,
                fontSize: portrait ? 50 : 46,
                fontWeight: 800,
                color: COLORS.ink,
                letterSpacing: '-0.02em',
                lineHeight: 1.24,
              }}
            >
              看真实数据，不看后台挂机
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 18,
            }}
          >
            <div
              style={{
                ...kpi1Anim,
                ...glassCardStyle({padding: portrait ? '32px 28px' : '28px 26px'}),
              }}
            >
              <div style={{fontSize: portrait ? 25 : 23, fontWeight: 700, color: COLORS.muted}}>
                30 天累计看屏
              </div>
              <div
                style={{
                  marginTop: 12,
                  fontSize: portrait ? 62 : 58,
                  fontWeight: 900,
                  color: COLORS.blue,
                  letterSpacing: '-0.03em',
                  lineHeight: 1.1,
                }}
              >
                321<span style={{fontSize: portrait ? 32 : 28, marginLeft: 6}}>小时</span>
              </div>
            </div>

            <div
              style={{
                ...kpi2Anim,
                ...glassCardStyle({padding: portrait ? '32px 28px' : '28px 26px'}),
              }}
            >
              <div style={{fontSize: portrait ? 25 : 23, fontWeight: 700, color: COLORS.muted}}>
                30 天累计拿起
              </div>
              <div
                style={{
                  marginTop: 12,
                  fontSize: portrait ? 62 : 58,
                  fontWeight: 900,
                  color: COLORS.blue,
                  letterSpacing: '-0.03em',
                  lineHeight: 1.1,
                }}
              >
                3,401<span style={{fontSize: portrait ? 32 : 28, marginLeft: 6}}>次</span>
              </div>
            </div>
          </div>

          <div
            style={{
              ...ruleAnim,
              ...glassCardStyle({
                padding: portrait ? '22px 28px' : '20px 26px',
                borderRadius: 20,
                background: 'rgba(255, 255, 255, 0.86)',
                display: 'flex',
                alignItems: 'center',
                gap: 14,
              }),
            }}
          >
            <span
              style={{
                padding: '6px 14px',
                borderRadius: 999,
                background: COLORS.blueSoft,
                color: COLORS.blue,
                fontSize: portrait ? 23 : 21,
                fontWeight: 800,
                flexShrink: 0,
              }}
            >
              排序标准
            </span>
            <span style={{fontSize: portrait ? 30 : 27, fontWeight: 700, color: COLORS.ink}}>
              直接看拿起手机后，最先点开谁
            </span>
          </div>
        </StageContainer>
      ) : null}

      {/* Phase B: 脱敏单页极简示意网格（零私人 App 名） */}
      {phaseBOpacity > 0.01 ? (
        <StageContainer
          portrait={portrait}
          extraStyle={{
            top: portrait ? 190 : 62,
            opacity: phaseBOpacity,
            ...(frame < switchFrame + 30
              ? {transform: `translateY(${interpolate(phaseBSpring, [0, 1], [24, 0]).toFixed(1)}px)`}
              : {}),
            gap: portrait ? 14 : 12,
          }}
        >
          {/* 顶部压缩数据汇总条 */}
          <div
            style={{
              ...glassCardStyle({
                padding: portrait ? '14px 24px' : '12px 22px',
                borderRadius: 18,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }),
            }}
          >
            <span style={{fontSize: portrait ? 25 : 22, fontWeight: 800, color: COLORS.ink}}>
              30 天 <span style={{color: COLORS.blue}}>321 小时</span> · 拿起{' '}
              <span style={{color: COLORS.blue}}>3,401 次</span>
            </span>
            <span
              style={{
                padding: '5px 12px',
                borderRadius: 999,
                background: folderGlow > 0.2 ? COLORS.blueSoft : 'rgba(15, 23, 42, 0.06)',
                color: folderGlow > 0.2 ? COLORS.blue : COLORS.muted,
                fontSize: portrait ? 22 : 20,
                fontWeight: 800,
              }}
            >
              12 个文件夹 · 压成一页
            </span>
          </div>

          {/* 单页脱敏极简 iOS 磨砂布局卡片 */}
          <div
            style={{
              ...glassCardStyle({
                padding: portrait ? '22px 24px 20px' : '18px 22px 16px',
                borderRadius: 30,
                background: 'rgba(255, 255, 255, 0.84)',
                display: 'flex',
                flexDirection: 'column',
                gap: portrait ? 14 : 11,
              }),
            }}
          >
            {/* 顶部 2 行：左侧 4 个文件夹 + 右侧 2x2 小组件占位 */}
            <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: portrait ? 12 : 10}}>
              <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: portrait ? 10 : 8}}>
                {FOLDERS_12.slice(0, 4).map(renderFolderTile)}
              </div>
              <div
                style={{
                  borderRadius: 22,
                  background: 'rgba(241, 245, 249, 0.85)',
                  border: '1.5px solid rgba(15, 23, 42, 0.08)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  padding: 14,
                }}
              >
                <span
                  style={{
                    padding: '5px 12px',
                    borderRadius: 999,
                    background: 'rgba(255, 255, 255, 0.9)',
                    fontSize: portrait ? 20 : 18,
                    fontWeight: 700,
                    color: COLORS.muted,
                  }}
                >
                  2×2 叠放小组件
                </span>
                <span style={{fontSize: portrait ? 24 : 21, fontWeight: 800, color: COLORS.ink}}>
                  右上角固定占位
                </span>
              </div>
            </div>

            {/* 中间 2 行：剩余 8 个通用分类文件夹（共 12 个） */}
            <div style={{display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: portrait ? 10 : 8}}>
              {FOLDERS_12.slice(4, 12).map(renderFolderTile)}
            </div>

            {/* 底部两行：单手大拇指热区（8 个高频直达格淡蓝高亮） */}
            <div
              style={{
                borderRadius: 22,
                padding: portrait ? '14px 14px 12px' : '11px 12px 10px',
                background: `rgba(0, 113, 227, ${(0.07 + 0.09 * thumbGlow).toFixed(2)})`,
                border: `2px solid rgba(0, 113, 227, ${(0.28 + 0.42 * thumbGlow).toFixed(2)})`,
                display: 'flex',
                flexDirection: 'column',
                gap: portrait ? 10 : 8,
              }}
            >
              <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 4px'}}>
                <span style={{fontSize: portrait ? 23 : 20, fontWeight: 800, color: COLORS.blue}}>
                  最下面两行 · 单手大拇指热区
                </span>
                <span style={{fontSize: portrait ? 21 : 19, fontWeight: 700, color: COLORS.blue}}>
                  高频直达 8 格
                </span>
              </div>
              <div style={{display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: portrait ? 10 : 8}}>
                {['高频 1', '高频 2', '高频 3', '高频 4', '高频 5', '高频 6', '高频 7', '高频 8'].map((slot) => (
                  <div
                    key={slot}
                    style={{
                      height: portrait ? 56 : 46,
                      borderRadius: 14,
                      background: 'rgba(255, 255, 255, 0.90)',
                      border: '1.5px solid rgba(0, 113, 227, 0.30)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: portrait ? 21 : 19,
                      fontWeight: 700,
                      color: COLORS.blue,
                    }}
                  >
                    {slot}
                  </div>
                ))}
              </div>
            </div>

            {/* 底部 4 格 Dock */}
            <div
              style={{
                borderRadius: 22,
                padding: portrait ? '10px 14px' : '8px 12px',
                background: 'rgba(226, 232, 240, 0.65)',
                border: '1.5px solid rgba(255, 255, 255, 0.9)',
                display: 'grid',
                gridTemplateColumns: 'repeat(4, 1fr)',
                gap: portrait ? 12 : 10,
              }}
            >
              {['底栏 1', '底栏 2', '底栏 3', '底栏 4'].map((d) => (
                <div
                  key={d}
                  style={{
                    height: portrait ? 44 : 38,
                    borderRadius: 12,
                    background: 'rgba(255, 255, 255, 0.85)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: portrait ? 20 : 18,
                    fontWeight: 700,
                    color: COLORS.muted,
                  }}
                >
                  {d}
                </div>
              ))}
            </div>
          </div>
        </StageContainer>
      ) : null}

      <SubtitleBar cues={cues} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ==================== SCENE 04: USB-C MACRO STEPS -> VEO 3.1 39 OLD ICONS ==================== */
const Scene04Springboard: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: AppleSegmentMedia;
  cues: AppleSubtitleCue[];
}> = ({portrait, durationInFrames, media, cues}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const cutSec = 11.26; // 精确卡在 "多出来两页" 出口！
  const cutFrame = Math.round(cutSec * fps);
  const partBFrames = Math.max(1, durationInFrames - cutFrame);
  const crossFade = interpolate(frame, [cutFrame - 4, cutFrame + 6], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Part 04a 步进高亮
  const headAAnim = useSpringReveal(frame, fps, 0.05, 16);
  const s1Active = frame >= Math.round(2.50 * fps); // "调苹果自带的桌面接口"
  const s2Active = frame >= Math.round(4.50 * fps); // "先备份原六页"
  const s3Active = frame >= Math.round(6.38 * fps); // "再把新顺序写进去"
  const s3Done = frame >= Math.round(8.90 * fps); // "首页齐了"

  // Part 04b 磨砂对照卡
  const headBAnim = useSpringReveal(frame, fps, cutSec + 0.04, 16);
  const bugCardAnim = useSpringReveal(frame, fps, cutSec + 0.12, 24); // "多出来两页 / 39 个"
  const fixCardAnim = useSpringReveal(frame, fps, 15.40, 26); // "赶紧拿备份退回去"

  const renderStep = (num: string, title: string, detail: string, active: boolean, done = false) => (
    <div
      style={{
        ...glassCardStyle({
          padding: portrait ? '22px 26px' : '20px 24px',
          borderRadius: 22,
          background: active ? 'rgba(255, 255, 255, 0.90)' : 'rgba(255, 255, 255, 0.62)',
          border: active
            ? `2px solid ${done ? COLORS.greenBorder : COLORS.blueBorder}`
            : `1.5px solid ${COLORS.glassBorder}`,
          display: 'flex',
          alignItems: 'center',
          gap: 18,
          opacity: active ? 1 : 0.62,
        }),
      }}
    >
      <div
        style={{
          width: portrait ? 48 : 44,
          height: portrait ? 48 : 44,
          borderRadius: 999,
          background: done ? COLORS.green : active ? COLORS.blue : 'rgba(100, 116, 139, 0.22)',
          color: '#FFFFFF',
          fontSize: portrait ? 24 : 22,
          fontWeight: 800,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        {done ? '✓' : num}
      </div>
      <div>
        <div style={{fontSize: portrait ? 32 : 29, fontWeight: 800, color: COLORS.ink, lineHeight: 1.25}}>
          {title}
        </div>
        <div style={{fontSize: portrait ? 24 : 22, fontWeight: 600, color: COLORS.muted, marginTop: 4}}>
          {detail}
        </div>
      </div>
    </div>
  );

  return (
    <AbsoluteFill>
      {/* Part 04a 背景：nano-pro USB-C 编织线微距 */}
      {frame < cutFrame + 10 ? (
        <KenBurnsPhoto
          src={media.seg04aImage}
          durationInFrames={cutFrame + 10}
          zoomFrom={1.0}
          zoomTo={1.07}
          panX={portrait ? 0 : -14}
          panY={-8}
        />
      ) : null}

      {/* Part 04b 背景：Veo 3.1 透明玻璃方块 + 散落块收拢隐去 */}
      {frame >= cutFrame - 4 ? (
        <AbsoluteFill style={{opacity: crossFade}}>
          <Sequence from={Math.max(0, cutFrame - 4)} durationInFrames={partBFrames + 4}>
            <FullBleedVeo
              src={media.seg04bVideo}
              videoFrames={media.seg04bVideoFrames}
              durationInFrames={partBFrames + 4}
            />
          </Sequence>
        </AbsoluteFill>
      ) : null}

      <Scrim portrait={portrait} strength="medium" />

      {/* Part 04a 磨砂步骤条 */}
      {crossFade < 0.99 ? (
        <StageContainer portrait={portrait} extraStyle={{opacity: 1 - crossFade, gap: portrait ? 16 : 14}}>
          <div style={headAAnim}>
            <EyebrowPill label="03 · 没越狱 · 手机不装任何软件" portrait={portrait} />
            <div
              style={{
                marginTop: 14,
                fontSize: portrait ? 48 : 44,
                fontWeight: 800,
                color: COLORS.ink,
                letterSpacing: '-0.02em',
              }}
            >
              全靠 Mac 调系统自带桌面接口
            </div>
          </div>

          {renderStep('01', '调苹果自带桌面接口', '手机不装第三方软件，直接走官方接口', s1Active)}
          {renderStep('02', '先完整备份原六页', '留好原始布局，随时能一键退回', s2Active)}
          {renderStep('03', '写入单页新顺序', s3Done ? '第一次写完，首页齐了…' : '把新排好的位置写进手机', s3Active, s3Done)}
        </StageContainer>
      ) : null}

      {/* Part 04b 磨砂对照卡：39 个旧图标 -> 退回屏蔽重写 */}
      {crossFade > 0.01 ? (
        <StageContainer portrait={portrait} extraStyle={{opacity: crossFade, gap: portrait ? 18 : 16}}>
          <div style={headBAnim}>
            <EyebrowPill label="插曲 · 往左一划翻车与修复" accent={COLORS.amberStrong} portrait={portrait} />
          </div>

          <div
            style={{
              ...bugCardAnim,
              ...glassCardStyle({
                padding: portrait ? '28px 30px' : '26px 28px',
                borderRadius: 24,
                background: 'rgba(255, 252, 247, 0.88)',
                border: `2px solid ${COLORS.amberBorder}`,
              }),
            }}
          >
            <div style={{display: 'flex', alignItems: 'center', gap: 14, marginBottom: 10}}>
              <span
                style={{
                  padding: '6px 14px',
                  borderRadius: 999,
                  background: COLORS.amberSoft,
                  color: COLORS.amberStrong,
                  fontSize: portrait ? 23 : 21,
                  fontWeight: 800,
                }}
              >
                多出两页
              </span>
              <span style={{fontSize: portrait ? 26 : 24, fontWeight: 700, color: COLORS.muted}}>
                第一次写入后往左一划
              </span>
            </div>
            <div style={{fontSize: portrait ? 44 : 40, fontWeight: 800, color: COLORS.ink, lineHeight: 1.25}}>
              摆着 <span style={{color: COLORS.amberStrong}}>39 个旧图标</span>
            </div>
            <div style={{marginTop: 8, fontSize: portrait ? 26 : 24, fontWeight: 600, color: COLORS.muted}}>
              早就不在手机里的历史残留，被系统又顶了出来
            </div>
          </div>

          <div
            style={{
              ...fixCardAnim,
              ...glassCardStyle({
                padding: portrait ? '28px 30px' : '26px 28px',
                borderRadius: 24,
                background: 'rgba(247, 254, 250, 0.90)',
                border: `2px solid ${COLORS.greenBorder}`,
              }),
            }}
          >
            <div style={{display: 'flex', alignItems: 'center', gap: 14, marginBottom: 10}}>
              <span
                style={{
                  padding: '6px 14px',
                  borderRadius: 999,
                  background: COLORS.greenSoft,
                  color: COLORS.green,
                  fontSize: portrait ? 23 : 21,
                  fontWeight: 800,
                }}
              >
                ✓ 退回重写
              </span>
              <span style={{fontSize: portrait ? 26 : 24, fontWeight: 700, color: COLORS.muted}}>
                先还原六页备份
              </span>
            </div>
            <div style={{fontSize: portrait ? 42 : 38, fontWeight: 800, color: COLORS.ink, lineHeight: 1.25}}>
              <span style={{color: COLORS.green}}>全屏蔽 39 个</span> · 重写一遍消停
            </div>
          </div>
        </StageContainer>
      ) : null}

      <SubtitleBar cues={cues} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ==================== SCENE 05: 27 SCREENSHOTS MIRROR -> VEO 3.1 SERENE PULL-BACK ==================== */
const Scene05VerifyOutro: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: AppleSegmentMedia;
  cues: AppleSubtitleCue[];
}> = ({portrait, durationInFrames, media, cues}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const cutSec = 10.70; // 精确切入 Veo 3.1 柔光慢拉收尾镜（剩余 8.0s 严丝合缝匹配 7.92s 视频！）
  const cutFrame = Math.round(cutSec * fps);
  const partBFrames = Math.max(1, durationInFrames - cutFrame);
  const crossFade = interpolate(frame, [cutFrame - 6, cutFrame + 8], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Part 05a
  const headAAnim = useSpringReveal(frame, fps, 0.05, 16);
  const mirrorCardAnim = useSpringReveal(frame, fps, 2.08, 22); // "iPhone 镜像"
  const countCardAnim = useSpringReveal(frame, fps, 5.22, 22); // "27 张图"
  const timeStripAnim = useSpringReveal(frame, fps, 7.72, 20); // "前后大概十五分钟"

  // Part 05b
  const toggleAnim = useSpringReveal(frame, fps, cutSec + 0.20, 18); // "右上角小组件的智能轮换也关了"
  const finalCardAnim = useSpringReveal(frame, fps, 14.25, 24); // "现在解锁就这一页"

  return (
    <AbsoluteFill>
      {/* Part 05a: nano-pro 侧逆光 MacBook + iPhone 并排实拍 */}
      {frame < cutFrame + 12 ? (
        <KenBurnsPhoto
          src={media.seg05aImage}
          durationInFrames={cutFrame + 12}
          zoomFrom={1.0}
          zoomTo={1.06}
          panX={portrait ? 0 : -12}
          panY={-8}
        />
      ) : null}

      {/* Part 05b: Veo 3.1 柔光慢拉收尾镜 */}
      {frame >= cutFrame - 6 ? (
        <AbsoluteFill style={{opacity: crossFade}}>
          <Sequence from={Math.max(0, cutFrame - 6)} durationInFrames={partBFrames + 6}>
            <FullBleedVeo
              src={media.seg05bVideo}
              videoFrames={media.seg05bVideoFrames}
              durationInFrames={partBFrames + 6}
            />
          </Sequence>
        </AbsoluteFill>
      ) : null}

      <Scrim portrait={portrait} strength={crossFade > 0.5 ? 'light' : 'medium'} />

      {/* Part 05a 核对卡片 */}
      {crossFade < 0.99 ? (
        <StageContainer portrait={portrait} extraStyle={{opacity: 1 - crossFade, gap: portrait ? 18 : 16}}>
          <div style={headAAnim}>
            <EyebrowPill label="04 · 写完逐页核对" accent={COLORS.green} portrait={portrait} />
            <div
              style={{
                marginTop: 14,
                fontSize: portrait ? 48 : 44,
                fontWeight: 800,
                color: COLORS.ink,
                letterSpacing: '-0.02em',
              }}
            >
              开 Mac 的 iPhone 镜像验一遍
            </div>
          </div>

          <div
            style={{
              ...mirrorCardAnim,
              ...glassCardStyle({
                padding: portrait ? '26px 30px' : '24px 28px',
                borderRadius: 24,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 16,
              }),
            }}
          >
            <div>
              <div style={{fontSize: portrait ? 34 : 31, fontWeight: 800, color: COLORS.ink}}>
                iPhone 镜像逐个点开文件夹
              </div>
              <div style={{marginTop: 6, fontSize: portrait ? 25 : 23, fontWeight: 600, color: COLORS.muted}}>
                12 个文件夹 · 25 个内页逐一核对顺序
              </div>
            </div>
            <div
              style={{
                ...countCardAnim,
                padding: portrait ? '14px 22px' : '12px 20px',
                borderRadius: 18,
                background: COLORS.greenSoft,
                border: `1.5px solid ${COLORS.greenBorder}`,
                textAlign: 'center',
                flexShrink: 0,
              }}
            >
              <div style={{fontSize: portrait ? 38 : 34, fontWeight: 900, color: COLORS.green, lineHeight: 1.1}}>
                27 张图
              </div>
              <div style={{fontSize: portrait ? 20 : 18, fontWeight: 700, color: COLORS.green, marginTop: 4}}>
                零漏项
              </div>
            </div>
          </div>

          <div
            style={{
              ...timeStripAnim,
              ...glassCardStyle({
                padding: portrait ? '22px 28px' : '20px 26px',
                borderRadius: 22,
                background: 'rgba(255, 255, 255, 0.88)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }),
            }}
          >
            <span style={{fontSize: portrait ? 32 : 29, fontWeight: 800, color: COLORS.ink}}>
              前后大概 <span style={{color: COLORS.blue}}>15 分钟</span>
            </span>
            <span
              style={{
                padding: '7px 16px',
                borderRadius: 999,
                background: COLORS.blueSoft,
                color: COLORS.blue,
                fontSize: portrait ? 25 : 23,
                fontWeight: 800,
              }}
            >
              六页变一页
            </span>
          </div>
        </StageContainer>
      ) : null}

      {/* Part 05b 柔光慢拉克制磨砂尾卡 */}
      {crossFade > 0.01 ? (
        <StageContainer portrait={portrait} extraStyle={{opacity: crossFade, gap: portrait ? 20 : 18}}>
          {/* 小组件智能轮换关闭条 */}
          <div
            style={{
              ...toggleAnim,
              ...glassCardStyle({
                padding: portrait ? '18px 26px' : '16px 24px',
                borderRadius: 20,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 16,
                width: portrait ? '100%' : 'fit-content',
              }),
            }}
          >
            <span style={{fontSize: portrait ? 28 : 25, fontWeight: 700, color: COLORS.ink}}>
              右上角小组件 · 智能轮换已关闭
            </span>
            <div
              style={{
                width: 62,
                height: 36,
                borderRadius: 999,
                background: 'rgba(148, 163, 184, 0.45)',
                padding: 4,
                display: 'flex',
                alignItems: 'center',
                flexShrink: 0,
              }}
            >
              <div
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 999,
                  background: '#FFFFFF',
                  boxShadow: '0 2px 6px rgba(15, 23, 42, 0.18)',
                }}
              />
            </div>
          </div>

          {/* 终幕呼吸尾卡 */}
          <div
            style={{
              ...finalCardAnim,
              ...glassCardStyle({
                padding: portrait ? '34px 36px' : '32px 36px',
                borderRadius: 28,
                background: 'rgba(255, 255, 255, 0.84)',
              }),
            }}
          >
            <div style={{fontSize: portrait ? 25 : 23, fontWeight: 700, color: COLORS.blue, letterSpacing: '0.03em'}}>
              六页 → 一页 · 实测收尾
            </div>
            <div
              style={{
                marginTop: 12,
                fontSize: portrait ? 54 : 50,
                fontWeight: 800,
                color: COLORS.ink,
                letterSpacing: '-0.025em',
                lineHeight: 1.22,
              }}
            >
              约 15 分钟 · 六页变一页
            </div>
            <div
              style={{
                marginTop: 14,
                fontSize: portrait ? 30 : 27,
                fontWeight: 600,
                color: COLORS.muted,
                lineHeight: 1.4,
              }}
            >
              关掉智能轮换 · 现在解锁就这一页，看着确实清爽
            </div>
          </div>
        </StageContainer>
      ) : null}

      <SubtitleBar cues={cues} portrait={portrait} />
    </AbsoluteFill>
  );
};

export const AppleMinimalLayoutVideo: React.FC<AppleMinimalVideoProps> = ({
  platform,
  fps,
  audioUrl,
  durations,
  media,
  subtitles,
}) => {
  const portrait = platform === 'xiaohongshu';
  const segList = [
    {key: 'seg01', dur: durations.seg01},
    {key: 'seg02', dur: durations.seg02},
    {key: 'seg03', dur: durations.seg03},
    {key: 'seg04', dur: durations.seg04},
    {key: 'seg05', dur: durations.seg05},
  ] as const;

  let elapsed = 0;
  const spans = segList.map((item, idx) => {
    const from = Math.round(elapsed * fps);
    elapsed += item.dur;
    const until =
      idx === segList.length - 1
        ? Math.ceil(elapsed * fps - 0.000001)
        : Math.round(elapsed * fps);
    return {key: item.key, from, durationInFrames: Math.max(1, until - from)};
  });

  return (
    <AbsoluteFill style={{backgroundColor: '#EEF2F6', fontFamily: FONT_SANS}}>
      {audioUrl ? <Audio src={staticFile(audioUrl)} /> : null}

      <Sequence from={spans[0].from} durationInFrames={spans[0].durationInFrames}>
        <Scene01Hook
          portrait={portrait}
          durationInFrames={spans[0].durationInFrames}
          media={media}
          cues={subtitles.seg01}
        />
      </Sequence>

      <Sequence from={spans[1].from} durationInFrames={spans[1].durationInFrames}>
        <Scene02AiFail
          portrait={portrait}
          durationInFrames={spans[1].durationInFrames}
          media={media}
          cues={subtitles.seg02}
        />
      </Sequence>

      <Sequence from={spans[2].from} durationInFrames={spans[2].durationInFrames}>
        <Scene03ScreenTime
          portrait={portrait}
          durationInFrames={spans[2].durationInFrames}
          media={media}
          cues={subtitles.seg03}
        />
      </Sequence>

      <Sequence from={spans[3].from} durationInFrames={spans[3].durationInFrames}>
        <Scene04Springboard
          portrait={portrait}
          durationInFrames={spans[3].durationInFrames}
          media={media}
          cues={subtitles.seg04}
        />
      </Sequence>

      <Sequence from={spans[4].from} durationInFrames={spans[4].durationInFrames}>
        <Scene05VerifyOutro
          portrait={portrait}
          durationInFrames={spans[4].durationInFrames}
          media={media}
          cues={subtitles.seg05}
        />
      </Sequence>
    </AbsoluteFill>
  );
};
