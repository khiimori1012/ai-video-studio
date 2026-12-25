import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  Freeze,
  OffthreadVideo,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {
  AppIconTile,
  EyebrowBadge,
  FONT_SANS,
  GlyphKind,
  GlyphSvg,
  IPhoneFrame,
  MacPointerSvg,
  MacWindow,
  SubtitleBarV2,
  TouchFingerRing,
  V2_COLORS,
  V2SubtitleCue,
  useCleanReveal,
} from './AppleV2DeviceUI';

export interface AppleV2Media {
  c01aVideo: string;
  c01aFrames: number;
  c01bVideo: string;
  c01bFrames: number;
  c02Video: string;
  c02Frames: number;
  c03aVideo: string;
  c03aFrames: number;
  c03bVideo: string;
  c03bFrames: number;
  c04aVideo: string;
  c04aFrames: number;
  c04bVideo: string;
  c04bFrames: number;
  c05aVideo: string;
  c05aFrames: number;
  c05cVideo: string;
  c05cFrames: number;
}

export type AppleMinimalV2Props = {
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
  media: AppleV2Media;
  subtitles: {
    seg01: V2SubtitleCue[];
    seg02: V2SubtitleCue[];
    seg03: V2SubtitleCue[];
    seg04: V2SubtitleCue[];
    seg05: V2SubtitleCue[];
  };
};

/* ---------- Full-bleed live-action Omni 1.2 + Colab 60fps clip player ---------- */
const LiveBgVideo: React.FC<{
  src: string;
  videoFrames: number;
  durationInFrames: number;
  startFromFrame?: number;
  loop?: boolean;
}> = ({src, videoFrames, durationInFrames, startFromFrame = 0, loop = false}) => {
  const frame = useCurrentFrame();
  const safeStart = Math.max(0, Math.min(startFromFrame, Math.max(0, videoFrames - 10)));
  const usableFrames = Math.max(1, videoFrames - safeStart);

  if (loop && durationInFrames > usableFrames && usableFrames > 15) {
    // Seamless ping-pong-free chunked loop via Sequence slices so longer segments never freeze awkwardly
    const repeats = Math.ceil(durationInFrames / usableFrames);
    return (
      <AbsoluteFill style={{overflow: 'hidden', backgroundColor: '#F3EFE8'}}>
        {Array.from({length: repeats}).map((_, idx) => (
          <Sequence
            key={idx}
            from={idx * usableFrames}
            durationInFrames={Math.min(usableFrames, durationInFrames - idx * usableFrames)}
          >
            <OffthreadVideo
              muted
              src={staticFile(src)}
              startFrom={safeStart}
              style={{width: '100%', height: '100%', objectFit: 'cover'}}
            />
          </Sequence>
        ))}
      </AbsoluteFill>
    );
  }

  const clip = (
    <OffthreadVideo
      muted
      src={staticFile(src)}
      startFrom={safeStart}
      style={{width: '100%', height: '100%', objectFit: 'cover'}}
    />
  );

  return (
    <AbsoluteFill style={{overflow: 'hidden', backgroundColor: '#F3EFE8'}}>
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

/* Subtle warm-white directional veil so foreground crisp UI pops while live-action hand/device shines */
const LightVeil: React.FC<{portrait: boolean; mode?: 'top' | 'left' | 'soft'}> = ({
  portrait,
  mode = portrait ? 'top' : 'left',
}) => {
  let bg =
    'linear-gradient(180deg, rgba(250, 248, 244, 0.72) 0%, rgba(250, 248, 244, 0.34) 44%, rgba(250, 248, 244, 0.04) 68%, rgba(255,255,255,0) 100%)';
  if (mode === 'left') {
    bg =
      'linear-gradient(90deg, rgba(250, 248, 244, 0.80) 0%, rgba(250, 248, 244, 0.56) 44%, rgba(250, 248, 244, 0.08) 62%, rgba(255,255,255,0) 76%)';
  } else if (mode === 'soft') {
    bg = 'rgba(250, 248, 244, 0.42)';
  }
  return <AbsoluteFill style={{background: bg, pointerEvents: 'none'}} />;
};

const FOLDERS_12 = [
  '生活', '办公', '出行', '影像',
  '工具', '阅读', '影音', '效率',
  '社交', '购物', '记录', '系统',
];

const FREQUENT_8: {kind: GlyphKind; bg: string; label: string}[] = [
  {kind: 'chat', bg: '#22C55E', label: '通讯'},
  {kind: 'note', bg: '#F59E0B', label: '笔记'},
  {kind: 'map', bg: '#3B82F6', label: '地图'},
  {kind: 'camera', bg: '#64748B', label: '相机'},
  {kind: 'wallet', bg: '#0EA5E9', label: '支付'},
  {kind: 'calendar', bg: '#EF4444', label: '日程'},
  {kind: 'music', bg: '#EC4899', label: '影音'},
  {kind: 'search', bg: '#6366F1', label: '效率'},
];

const CROWDED_ICONS: {kind: GlyphKind; bg: string}[] = [
  {kind: 'chat', bg: '#22C55E'}, {kind: 'photo', bg: '#F97316'}, {kind: 'map', bg: '#3B82F6'}, {kind: 'mail', bg: '#0EA5E9'},
  {kind: 'calendar', bg: '#EF4444'}, {kind: 'music', bg: '#EC4899'}, {kind: 'note', bg: '#F59E0B'}, {kind: 'browser', bg: '#0284C7'},
  {kind: 'bag', bg: '#E11D48'}, {kind: 'book', bg: '#EA580C'}, {kind: 'clock', bg: '#334155'}, {kind: 'cloud', bg: '#38BDF8'},
  {kind: 'camera', bg: '#475569'}, {kind: 'wallet', bg: '#10B981'}, {kind: 'gear', bg: '#64748B'}, {kind: 'search', bg: '#6366F1'},
];

/* ============================================================================
   SEGMENT 01 (00:00.00 - 00:07.94)
   01A (0.00 - 5.52): NO MacBook! Hand picks up lit iPhone, 6 pages swipe, jiggle drag twice
   01B (5.52 - 7.94): HARD CUT at 5.52s -> Plugging USB-C cable into lit iPhone & lit MacBook
   ============================================================================ */
const Scene01HookV2: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: AppleV2Media;
  cues: V2SubtitleCue[];
}> = ({portrait, durationInFrames, media, cues}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const cutSec = 5.52;
  const cutFrame = Math.round(cutSec * fps);
  const isPartB = frame >= cutFrame;

  // 01A animations
  const appCount = Math.round(
    interpolate(t, [0.15, 1.45], [12, 175], {
      easing: Easing.out(Easing.cubic),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }),
  );

  // Page index swiping rapidly across 6 pages during 2.04s -> 3.46s
  const swipePageFloat = interpolate(t, [1.85, 3.45], [0, 5], {
    easing: Easing.inOut(Easing.quad),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const activePageIdx = Math.min(5, Math.round(swipePageFloat));

  // Jiggle & drag frustration during 3.46s -> 5.52s
  const isJiggling = t >= 3.46 && t < cutSec;
  const jiggleWave = isJiggling ? Math.sin(t * 26) * 2.6 : 0;
  // Two frustrated drag loops between 3.65..4.45 and 4.45..5.25
  const dragX = isJiggling
    ? t < 4.45
      ? interpolate(t, [3.65, 4.10, 4.45], [0, 74, 8], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})
      : interpolate(t, [4.45, 4.90, 5.25], [8, -62, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})
    : 0;
  const dragY = isJiggling
    ? t < 4.45
      ? interpolate(t, [3.65, 4.10, 4.45], [0, -28, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})
      : interpolate(t, [4.45, 4.90, 5.25], [0, 26, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})
    : 0;
  const fingerX = isJiggling ? 112 + dragX : t >= 1.9 && t < 3.46 ? interpolate((t * 2.5) % 1, [0, 1], [195, 58]) : 160;
  const fingerY = isJiggling ? 182 + dragY : 240;
  const showFinger = t >= 1.9 && t < 5.35;

  // 01B pulse
  const bLocal = Math.max(0, t - cutSec);
  const pulsePos = (bLocal * 1.45) % 1;

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS}}>
      {/* 01A Live Video: Sunlit living room hand picking up & swiping lit iPhone (ZERO MacBook!) */}
      {!isPartB ? (
        <LiveBgVideo src={media.c01aVideo} videoFrames={media.c01aFrames} durationInFrames={cutFrame} />
      ) : (
        <Sequence from={cutFrame} durationInFrames={Math.max(1, durationInFrames - cutFrame)}>
          <LiveBgVideo
            src={media.c01bVideo}
            videoFrames={media.c01bFrames}
            durationInFrames={Math.max(1, durationInFrames - cutFrame)}
          />
        </Sequence>
      )}

      <LightVeil portrait={portrait} mode={isPartB ? 'top' : portrait ? 'top' : 'left'} />

      {/* 01A UI: Lit iPhone 6-Page Jiggle/Drag Demo + Counter (strictly NO MacBook mention yet!) */}
      {!isPartB ? (
        <div
          style={{
            position: 'absolute',
            left: portrait ? 68 : 68,
            top: portrait ? 190 : 72,
            width: portrait ? 858 : 780,
            display: 'flex',
            flexDirection: 'column',
            gap: portrait ? 18 : 20,
          }}
        >
          <EyebrowBadge label="真实桌面实测 · 175 个 App 整理前" portrait={portrait} />

          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              gap: portrait ? 22 : 22,
            }}
          >
            {/* Compact crisp lit iPhone showing 6 crowded pages swiping -> jiggle mode dragging */}
            <IPhoneFrame width={portrait ? 292 : 306} height={portrait ? 484 : 540}>
              <div style={{padding: '10px 12px', height: '100%', boxSizing: 'border-box', position: 'relative'}}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 10,
                    padding: '4px 8px',
                    borderRadius: 10,
                    background: 'rgba(255, 255, 255, 0.88)',
                  }}
                >
                  <span style={{fontSize: 13, fontWeight: 800, color: V2_COLORS.ink}}>
                    第 {activePageIdx + 1} / 6 页
                  </span>
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 800,
                      color: isJiggling ? V2_COLORS.orange : V2_COLORS.blue,
                    }}
                  >
                    {isJiggling ? '编辑主屏幕…' : '175 个 App'}
                  </span>
                </div>

                {/* 4x4 crowded app grid sliding with page swipe */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, 1fr)',
                    gap: portrait ? 10 : 12,
                    transform:
                      t >= 1.85 && t < 3.46
                        ? `translateX(${(-((swipePageFloat % 1) * 26)).toFixed(1)}px)`
                        : undefined,
                  }}
                >
                  {CROWDED_ICONS.map((ic, idx) => {
                    const shifted = CROWDED_ICONS[(idx + activePageIdx * 3) % CROWDED_ICONS.length];
                    const isDragged = isJiggling && idx === 5;
                    return (
                      <div
                        key={idx}
                        style={{
                          transform: isDragged
                            ? `translate(${dragX.toFixed(1)}px, ${dragY.toFixed(1)}px) scale(1.12)`
                            : undefined,
                          zIndex: isDragged ? 30 : 1,
                        }}
                      >
                        <AppIconTile
                          kind={shifted.kind}
                          bg={shifted.bg}
                          size={portrait ? 46 : 54}
                          jiggleDeg={isJiggling ? (idx % 2 === 0 ? jiggleWave : -jiggleWave) : 0}
                          showMinus={isJiggling}
                          highlight={isDragged ? 'orange' : 'none'}
                        />
                      </div>
                    );
                  })}
                </div>

                {/* 6 Page Dots clearly visible */}
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    bottom: portrait ? 68 : 78,
                    display: 'flex',
                    justifyContent: 'center',
                    gap: 8,
                    padding: '5px 12px',
                  }}
                >
                  {[0, 1, 2, 3, 4, 5].map((dot) => (
                    <span
                      key={dot}
                      style={{
                        width: dot === activePageIdx ? 18 : 8,
                        height: 8,
                        borderRadius: 999,
                        background: dot === activePageIdx ? V2_COLORS.blue : 'rgba(15, 23, 42, 0.25)',
                        display: 'inline-block',
                      }}
                    />
                  ))}
                </div>

                {/* Dock */}
                <div
                  style={{
                    position: 'absolute',
                    left: 10,
                    right: 10,
                    bottom: 8,
                    height: portrait ? 52 : 58,
                    borderRadius: 18,
                    background: 'rgba(255, 255, 255, 0.85)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-around',
                    padding: '0 8px',
                  }}
                >
                  {FREQUENT_8.slice(0, 4).map((d, i) => (
                    <AppIconTile key={i} kind={d.kind} bg={d.bg} size={portrait ? 38 : 44} />
                  ))}
                </div>

                {showFinger ? (
                  <TouchFingerRing x={fingerX} y={fingerY} pressed={isJiggling} opacity={0.92} />
                ) : null}
              </div>
            </IPhoneFrame>

            {/* Right crisp stats card synchronized to 01A beats */}
            <div style={{flex: 1, display: 'flex', flexDirection: 'column', gap: 16}}>
              <div
                style={{
                  background: V2_COLORS.cardBg,
                  border: `1.5px solid ${V2_COLORS.cardBorder}`,
                  boxShadow: V2_COLORS.shadowMd,
                  borderRadius: 26,
                  padding: portrait ? '26px 28px' : '30px 32px',
                }}
              >
                <div style={{fontSize: portrait ? 24 : 23, fontWeight: 700, color: V2_COLORS.muted}}>
                  手机里一共装了
                </div>
                <div
                  style={{
                    marginTop: 6,
                    fontSize: portrait ? 70 : 74,
                    fontWeight: 900,
                    color: V2_COLORS.blue,
                    letterSpacing: '-0.03em',
                    lineHeight: 1.05,
                  }}
                >
                  {appCount}
                  <span style={{fontSize: portrait ? 32 : 34, marginLeft: 8, color: V2_COLORS.ink}}>
                    个 App
                  </span>
                </div>
                <div
                  style={{
                    marginTop: 14,
                    paddingTop: 14,
                    borderTop: '1px solid rgba(15, 23, 42, 0.08)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <span style={{fontSize: portrait ? 28 : 27, fontWeight: 800, color: V2_COLORS.ink}}>
                    桌面整整摊了 <span style={{color: V2_COLORS.orange}}>6 页</span>
                  </span>
                </div>
              </div>

              {/* Frustration card pops right at 3.46s ("长按一个个拖，拖两下就烦了") */}
              <div
                style={{
                  ...useCleanReveal(frame, fps, 3.42, 16),
                  background: '#FFF8F3',
                  border: `2px solid ${V2_COLORS.orangeBorder}`,
                  boxShadow: V2_COLORS.shadowMd,
                  borderRadius: 22,
                  padding: portrait ? '20px 24px' : '22px 26px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <div>
                  <div style={{fontSize: portrait ? 28 : 26, fontWeight: 800, color: V2_COLORS.orange}}>
                    长按一个个手拖
                  </div>
                  <div style={{fontSize: portrait ? 23 : 22, fontWeight: 600, color: V2_COLORS.muted, marginTop: 4}}>
                    跨页拖两下就烦了
                  </div>
                </div>
                <span
                  style={{
                    padding: '8px 14px',
                    borderRadius: 14,
                    background: V2_COLORS.orangeLight,
                    color: V2_COLORS.orange,
                    fontSize: 24,
                    fontWeight: 900,
                  }}
                >
                  太累 ✕
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* 01B UI (5.52 - 7.94s): Minimal top USB-C -> Mac connection HUD leaving 78% clear for plugging live action */
        <div
          style={{
            position: 'absolute',
            left: portrait ? 68 : 68,
            top: portrait ? 192 : 64,
            width: portrait ? 858 : 740,
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          <EyebrowBadge label="换个思路 · 数据线直连 Mac" accent={V2_COLORS.blue} portrait={portrait} />
          <div
            style={{
              background: V2_COLORS.cardBg,
              border: `1.5px solid ${V2_COLORS.blueBorder}`,
              boxShadow: V2_COLORS.shadowMd,
              borderRadius: 24,
              padding: portrait ? '20px 26px' : '20px 28px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 16,
            }}
          >
            <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
              <span
                style={{
                  padding: '8px 14px',
                  borderRadius: 12,
                  background: '#EFF6FF',
                  color: V2_COLORS.blue,
                  fontSize: portrait ? 24 : 22,
                  fontWeight: 800,
                }}
              >
                iPhone
              </span>
              {/* Animated USB-C data track */}
              <div
                style={{
                  width: portrait ? 140 : 120,
                  height: 6,
                  borderRadius: 999,
                  background: '#DBEAFE',
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    left: `${(pulsePos * 100 - 25).toFixed(1)}%`,
                    top: 0,
                    width: '35%',
                    height: '100%',
                    borderRadius: 999,
                    background: V2_COLORS.blue,
                  }}
                />
              </div>
              <span
                style={{
                  padding: '8px 14px',
                  borderRadius: 12,
                  background: '#111827',
                  color: '#FFFFFF',
                  fontSize: portrait ? 24 : 22,
                  fontWeight: 800,
                }}
              >
                Mac + AI
              </span>
            </div>
            <span style={{fontSize: portrait ? 26 : 24, fontWeight: 800, color: V2_COLORS.ink}}>
              让 AI 帮我理
            </span>
          </div>
        </div>
      )}

      <SubtitleBarV2 cues={cues} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   SEGMENT 02 (00:07.94 - 00:23.80, dur 15.86s)
   02A (0.00 - 4.90): Tap open 「运动健康」 folder -> 「掏耳朵」 circled orange ?
   02B (4.90 - 7.15): Tap open 「家居」 folder -> 「耳机软件」 circled orange ?
   02C (7.15 - 15.86): iOS 设置→屏幕使用时间 leaderboard (#1 语音输入法 166h40m) -> 21.39s block Slot #1!
   ============================================================================ */
const Scene02AiFailV2: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: AppleV2Media;
  cues: V2SubtitleCue[];
}> = ({portrait, durationInFrames, media, cues}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  // Sub-shot phases: 02A (0..4.90), 02B (4.90..7.15), 02C (7.15..15.86)
  const phase: '02A' | '02B' | '02C' = t < 4.9 ? '02A' : t < 7.15 ? '02B' : '02C';

  const phoneW = portrait ? 560 : 490;
  const phoneH = portrait ? 960 : 845;

  // 02A folder open progress (taps at 0.85s, zooms open by 1.35s, orange alert at 2.15s)
  const folderAOpen = t >= 1.15;
  const earAlert = interpolate(t, [2.05, 2.55], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

  // 02B folder open immediately at 4.90s, orange alert at 5.35s
  const hpAlert = interpolate(t, [5.15, 5.65], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

  // 02C Screen Time bar growth starting at 7.35s; Slot #1 warning block at 13.45s (global 21.39s)
  const barGrow = interpolate(t, [7.35, 11.6], [0.08, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const showSlot1Try = t >= 13.35;
  const slot1Blocked = t >= 14.05;
  const slideIntoSlot = interpolate(t, [13.4, 14.0], [110, 0], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const fitnessApps: {kind: GlyphKind; bg: string; label: string; weird?: boolean}[] = [
    {kind: 'run', bg: '#22C55E', label: '跑步记录'},
    {kind: 'heart', bg: '#EF4444', label: '心率监测'},
    {kind: 'clock', bg: '#0EA5E9', label: '睡眠分析'},
    {kind: 'calendar', bg: '#10B981', label: '每日步数'},
    {kind: 'ear', bg: '#F97316', label: '掏耳朵', weird: true},
    {kind: 'cloud', bg: '#38BDF8', label: '饮水提醒'},
    {kind: 'note', bg: '#14B8A6', label: '体脂记录'},
    {kind: 'music', bg: '#84CC16', label: '拉伸训练'},
    {kind: 'map', bg: '#059669', label: '骑行路线'},
  ];

  const homeApps: {kind: GlyphKind; bg: string; label: string; weird?: boolean}[] = [
    {kind: 'lamp', bg: '#F59E0B', label: '智能台灯'},
    {kind: 'ac', bg: '#0EA5E9', label: '客厅空调'},
    {kind: 'lock', bg: '#475569', label: '智能门锁'},
    {kind: 'clock', bg: '#06B6D4', label: '定时窗帘'},
    {kind: 'headphones', bg: '#EA580C', label: '耳机软件', weird: true},
    {kind: 'gear', bg: '#64748B', label: '温控面板'},
    {kind: 'cloud', bg: '#3B82F6', label: '空气净化'},
    {kind: 'wallet', bg: '#10B981', label: '用电统计'},
    {kind: 'search', bg: '#6366F1', label: '网关管理'},
  ];

  const renderFolderView = (
    folderName: string,
    items: {kind: GlyphKind; bg: string; label: string; weird?: boolean}[],
    alertAmt: number,
    calloutText: string,
  ) => (
    <div
      style={{
        height: '100%',
        padding: portrait ? '26px 26px 20px' : '20px 22px 16px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        boxSizing: 'border-box',
      }}
    >
      <div style={{textAlign: 'center'}}>
        <div style={{fontSize: portrait ? 38 : 34, fontWeight: 800, color: V2_COLORS.ink}}>{folderName}</div>
        <div style={{fontSize: portrait ? 20 : 18, fontWeight: 600, color: V2_COLORS.softMuted, marginTop: 4}}>
          AI 自动分类文件夹 · 点开核对
        </div>
      </div>

      {/* Authentic frosted-white iOS folder square container */}
      <div
        style={{
          width: '100%',
          background: 'rgba(255, 255, 255, 0.90)',
          border: '1.5px solid rgba(15, 23, 42, 0.08)',
          borderRadius: 34,
          padding: portrait ? '26px 20px' : '22px 18px',
          boxShadow: '0 14px 36px rgba(15, 23, 42, 0.10)',
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          rowGap: portrait ? 24 : 18,
          columnGap: 14,
          boxSizing: 'border-box',
        }}
      >
        {items.map((item, idx) => (
          <div key={idx} style={{position: 'relative', display: 'flex', justifyContent: 'center'}}>
            <AppIconTile
              kind={item.kind}
              bg={item.bg}
              label={item.label}
              size={portrait ? 84 : 74}
              labelSize={portrait ? 20 : 18}
              highlight={item.weird && alertAmt > 0.1 ? 'orange' : 'none'}
            />
            {item.weird && alertAmt > 0.1 ? (
              <span
                style={{
                  position: 'absolute',
                  top: -12,
                  right: portrait ? 10 : 6,
                  width: 38,
                  height: 38,
                  borderRadius: 999,
                  background: V2_COLORS.orange,
                  color: '#FFFFFF',
                  fontSize: 25,
                  fontWeight: 900,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 6px 16px rgba(234, 88, 12, 0.42)',
                  opacity: alertAmt,
                }}
              >
                ?
              </span>
            ) : null}
          </div>
        ))}
      </div>

      {/* Bottom warning banner inside phone */}
      <div
        style={{
          width: '100%',
          opacity: alertAmt,
          background: '#FFF7ED',
          border: `2px solid ${V2_COLORS.orangeBorder}`,
          borderRadius: 20,
          padding: portrait ? '16px 20px' : '14px 18px',
          textAlign: 'center',
          fontSize: portrait ? 26 : 23,
          fontWeight: 800,
          color: V2_COLORS.orange,
          boxSizing: 'border-box',
        }}
      >
        {calloutText}
      </div>
    </div>
  );

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS}}>
      <LiveBgVideo src={media.c02Video} videoFrames={media.c02Frames} durationInFrames={durationInFrames} loop />
      <LightVeil portrait={portrait} mode={portrait ? 'soft' : 'left'} />

      <div
        style={{
          position: 'absolute',
          left: portrait ? 68 : 68,
          top: portrait ? 190 : 52,
          width: portrait ? 858 : 880,
          display: 'flex',
          flexDirection: 'column',
          alignItems: portrait ? 'center' : 'flex-start',
          gap: portrait ? 18 : 16,
        }}
      >
        <div style={{width: '100%', display: 'flex', justifyContent: portrait ? 'space-between' : 'flex-start', gap: 16}}>
          <EyebrowBadge
            label={
              phase === '02A'
                ? '翻车 01 · 点开「运动健康」文件夹'
                : phase === '02B'
                ? '翻车 02 · 点开「家居」文件夹'
                : '翻车 03 · 改按屏幕使用时间排'
            }
            accent={V2_COLORS.orange}
            portrait={portrait}
          />
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: portrait ? 'column' : 'row',
            alignItems: 'center',
            gap: 24,
            width: '100%',
            justifyContent: portrait ? 'center' : 'flex-start',
          }}
        >
          <IPhoneFrame
            width={phoneW}
            height={phoneH}
            wallpaper={
              phase === '02C'
                ? '#F2F4F8'
                : 'linear-gradient(160deg, #EAF2FF 0%, #F5F7FB 52%, #FFF3E8 100%)'
            }
          >
            {/* 02A: Tap folder -> Open 「运动健康」 */}
            {phase === '02A' ? (
              !folderAOpen ? (
                <div style={{padding: 26, height: '100%', boxSizing: 'border-box', position: 'relative'}}>
                  <div style={{fontSize: 24, fontWeight: 800, color: V2_COLORS.ink, marginBottom: 18}}>
                    AI 自动分类结果（预览）
                  </div>
                  <div style={{display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 18}}>
                    {['社交', '运动健康', '家居', '工具', '办公', '影像', '影音', '阅读', '出行'].map((fn) => {
                      const isTarget = fn === '运动健康';
                      return (
                        <div
                          key={fn}
                          style={{
                            borderRadius: 24,
                            padding: '16px 10px',
                            background: isTarget ? '#FFF7ED' : 'rgba(255,255,255,0.88)',
                            border: isTarget ? `2.5px solid ${V2_COLORS.orange}` : '1.5px solid rgba(15,23,42,0.08)',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: 10,
                          }}
                        >
                          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5}}>
                            {[0, 1, 2, 3].map((k) => (
                              <span
                                key={k}
                                style={{
                                  width: 24,
                                  height: 24,
                                  borderRadius: 7,
                                  background: isTarget && k === 3 ? V2_COLORS.orange : '#CBD5E1',
                                  display: 'block',
                                }}
                              />
                            ))}
                          </div>
                          <span style={{fontSize: 20, fontWeight: 800, color: V2_COLORS.ink}}>{fn}</span>
                        </div>
                      );
                    })}
                  </div>
                  <TouchFingerRing
                    x={phoneW / 2 - 14}
                    y={175}
                    pressed={t >= 0.72}
                    opacity={interpolate(t, [0.35, 0.7], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}
                  />
                </div>
              ) : (
                renderFolderView('运动健康', fitnessApps, earAlert, '掏耳朵软件 → 被分进「运动健康」？')
              )
            ) : null}

            {/* 02B: Tap open 「家居」 */}
            {phase === '02B'
              ? renderFolderView('家居', homeApps, hpAlert, '耳机软件 → 被分进「家居」？')
              : null}

            {/* 02C: iOS Settings -> Screen Time Leaderboard + Slot #1 Warning Intercept */}
            {phase === '02C' ? (
              <div
                style={{
                  height: '100%',
                  padding: portrait ? '16px 22px 18px' : '14px 20px 14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: portrait ? 14 : 11,
                  boxSizing: 'border-box',
                }}
              >
                {/* iOS Settings Nav Bar */}
                <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                  <span style={{fontSize: 22, fontWeight: 700, color: V2_COLORS.blue}}>‹ 设置</span>
                  <span style={{fontSize: 24, fontWeight: 800, color: V2_COLORS.ink}}>屏幕使用时间</span>
                  <span style={{fontSize: 18, fontWeight: 700, color: V2_COLORS.softMuted}}>近30天</span>
                </div>

                {/* Section Header */}
                <div
                  style={{
                    background: '#FFFFFF',
                    borderRadius: 22,
                    padding: portrait ? '18px 18px' : '14px 16px',
                    border: '1px solid rgba(15, 23, 42, 0.07)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: portrait ? 15 : 12,
                  }}
                >
                  <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                    <span style={{fontSize: 20, fontWeight: 800, color: V2_COLORS.ink}}>最常使用排行（按累计时长）</span>
                    <span style={{fontSize: 16, fontWeight: 700, color: V2_COLORS.orange}}>含后台挂机</span>
                  </div>

                  {/* #1 Voice Input Method 166h 40m */}
                  <div
                    style={{
                      padding: portrait ? '14px 14px' : '11px 12px',
                      borderRadius: 16,
                      background: '#FFF7ED',
                      border: `2px solid ${V2_COLORS.orange}`,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10}}>
                      <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
                        <AppIconTile kind="mic" bg={V2_COLORS.orange} size={portrait ? 44 : 38} />
                        <div>
                          <div style={{fontSize: portrait ? 23 : 20, fontWeight: 900, color: V2_COLORS.ink, whiteSpace: 'nowrap'}}>
                            语音输入法
                          </div>
                          <div style={{fontSize: portrait ? 15 : 14, fontWeight: 700, color: V2_COLORS.orange, whiteSpace: 'nowrap'}}>
                            #1 · 长期挂后台计时
                          </div>
                        </div>
                      </div>
                      <span style={{fontSize: portrait ? 24 : 20, fontWeight: 900, color: V2_COLORS.orange, whiteSpace: 'nowrap'}}>
                        166 小时 40 分
                      </span>
                    </div>
                    <div style={{height: 12, borderRadius: 999, background: '#FED7AA', overflow: 'hidden'}}>
                      <div
                        style={{
                          width: `${(barGrow * 100).toFixed(1)}%`,
                          height: '100%',
                          borderRadius: 999,
                          background: 'linear-gradient(90deg, #F97316 0%, #DC2626 100%)',
                        }}
                      />
                    </div>
                  </div>

                  {/* Normal #2-#4 apps for stark contrast */}
                  {[
                    {kind: 'chat' as GlyphKind, bg: '#22C55E', name: '社交通讯', hrs: '38 小时 12 分', pct: 23},
                    {kind: 'browser' as GlyphKind, bg: '#0284C7', name: '日常浏览器', hrs: '24 小时 05 分', pct: 15},
                    {kind: 'book' as GlyphKind, bg: '#6366F1', name: '阅读资讯', hrs: '19 小时 18 分', pct: 12},
                  ].map((row, idx) => (
                    <div key={idx} style={{display: 'flex', flexDirection: 'column', gap: 6}}>
                      <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                        <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
                          <AppIconTile kind={row.kind} bg={row.bg} size={34} />
                          <span style={{fontSize: 20, fontWeight: 700, color: V2_COLORS.ink}}>{row.name}</span>
                        </div>
                        <span style={{fontSize: 18, fontWeight: 700, color: V2_COLORS.muted}}>{row.hrs}</span>
                      </div>
                      <div style={{height: 8, borderRadius: 999, background: '#E2E8F0', overflow: 'hidden'}}>
                        <div
                          style={{
                            width: `${(barGrow * row.pct).toFixed(1)}%`,
                            height: '100%',
                            borderRadius: 999,
                            background: V2_COLORS.blue,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Slot #1 Placement Warning Intercept (pops right at 21.39s global / 13.45s local!) */}
                <div
                  style={{
                    flex: 1,
                    background: slot1Blocked ? '#FEF2F2' : '#FFFFFF',
                    border: `2px solid ${slot1Blocked ? V2_COLORS.red : 'rgba(15, 23, 42, 0.10)'}`,
                    borderRadius: 22,
                    padding: portrait ? '16px 18px' : '12px 16px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    gap: 10,
                    opacity: showSlot1Try ? 1 : 0.22,
                  }}
                >
                  <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                    <span style={{fontSize: 20, fontWeight: 800, color: V2_COLORS.ink}}>
                      AI 拟定首页第 1 格
                    </span>
                    {slot1Blocked ? (
                      <span
                        style={{
                          padding: '5px 12px',
                          borderRadius: 999,
                          background: V2_COLORS.red,
                          color: '#FFFFFF',
                          fontSize: 18,
                          fontWeight: 900,
                        }}
                      >
                        ✕ 拦截 · 后台误判
                      </span>
                    ) : null}
                  </div>
                  <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
                    <div
                      style={{
                        width: 74,
                        height: 74,
                        borderRadius: 20,
                        border: `2.5px dashed ${slot1Blocked ? V2_COLORS.red : V2_COLORS.blue}`,
                        background: '#FFFFFF',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        position: 'relative',
                      }}
                    >
                      <div style={{transform: showSlot1Try ? `translateX(${slideIntoSlot.toFixed(1)}px)` : undefined}}>
                        <AppIconTile
                          kind="mic"
                          bg={V2_COLORS.orange}
                          size={56}
                          highlight={slot1Blocked ? 'red' : 'none'}
                        />
                      </div>
                    </div>
                    <div style={{flex: 1}}>
                      <div
                        style={{
                          fontSize: portrait ? 21 : 18,
                          fontWeight: 800,
                          color: slot1Blocked ? V2_COLORS.red : V2_COLORS.ink,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        差点把语音输入法摆首页第一格
                      </div>
                      <div style={{fontSize: portrait ? 18 : 16, fontWeight: 600, color: V2_COLORS.muted, marginTop: 4}}>
                        后台挂机 166 小时 ≠ 真的高频打开
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}
          </IPhoneFrame>
        </div>
      </div>

      <SubtitleBarV2 cues={cues} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   SEGMENT 03 (00:23.80 - 00:40.54, dur 16.74s)
   03A (0.00 - 9.95): iOS 30-day Screen Time Dashboard (321h + 3,401 pickups + First Used After Pickup)
   03B (9.95 - 16.74): HARD CUT at 9.95s -> One-hand lit iPhone collapsing 6 pages into 1 + thumb arc
   ============================================================================ */
const BARS_30 = [
  58, 72, 64, 86, 78, 92, 68, 74, 81, 66,
  95, 88, 71, 62, 79, 84, 90, 76, 68, 83,
  91, 77, 65, 85, 96, 82, 73, 88, 79, 86,
];

const Scene03ScreenTimeV2: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: AppleV2Media;
  cues: V2SubtitleCue[];
}> = ({portrait, durationInFrames, media, cues}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const cutSec = 9.95; // global 33.75s ("最常用的放最下面两行")
  const cutFrame = Math.round(cutSec * fps);
  const isPartB = frame >= cutFrame;

  // 03A progressive data reveal
  const barsProgress = interpolate(t, [0.3, 2.5], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const kpi1Hot = t >= 2.25;
  const kpi2Hot = t >= 4.96;
  const pickupRankHot = t >= 7.05;

  // 03B progressive collapse & thumb zone
  const bLocal = Math.max(0, t - cutSec);
  const thumbGlow = interpolate(bLocal, [2.0, 2.7], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const foldersPop = interpolate(bLocal, [3.65, 4.35], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const pageCollapse = interpolate(bLocal, [4.2, 5.1], [6, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS}}>
      {!isPartB ? (
        <LiveBgVideo src={media.c03aVideo} videoFrames={media.c03aFrames} durationInFrames={cutFrame} loop />
      ) : (
        <Sequence from={cutFrame} durationInFrames={Math.max(1, durationInFrames - cutFrame)}>
          <LiveBgVideo
            src={media.c03bVideo}
            videoFrames={media.c03bFrames}
            durationInFrames={Math.max(1, durationInFrames - cutFrame)}
          />
        </Sequence>
      )}

      <LightVeil portrait={portrait} mode={portrait ? 'soft' : 'left'} />

      {!isPartB ? (
        /* 03A: Crisp iOS 30-Day Screen Time Overview Panel */
        <div
          style={{
            position: 'absolute',
            left: portrait ? 68 : 68,
            top: portrait ? 192 : 62,
            width: portrait ? 858 : 880,
            display: 'flex',
            flexDirection: 'column',
            gap: portrait ? 18 : 16,
          }}
        >
          <EyebrowBadge label="改用真实数据 · 导出近 30 天屏幕使用时间" portrait={portrait} />

          <div
            style={{
              background: V2_COLORS.cardBg,
              border: `1.5px solid ${V2_COLORS.cardBorder}`,
              boxShadow: V2_COLORS.shadowLg,
              borderRadius: 30,
              padding: portrait ? '26px 28px' : '24px 28px',
              display: 'flex',
              flexDirection: 'column',
              gap: portrait ? 20 : 16,
            }}
          >
            {/* Header */}
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
              <div>
                <div style={{fontSize: portrait ? 30 : 27, fontWeight: 900, color: V2_COLORS.ink}}>
                  近 30 天屏幕使用时间总览
                </div>
                <div style={{fontSize: portrait ? 20 : 18, fontWeight: 600, color: V2_COLORS.softMuted, marginTop: 2}}>
                  iOS 系统屏幕时间导出 · 30 日真实分布
                </div>
              </div>
              <span
                style={{
                  padding: '6px 14px',
                  borderRadius: 999,
                  background: V2_COLORS.blueLight,
                  color: V2_COLORS.blue,
                  fontSize: 20,
                  fontWeight: 800,
                }}
              >
                日均 10.7h
              </span>
            </div>

            {/* 30-Day Bar Chart */}
            <div
              style={{
                height: portrait ? 168 : 136,
                background: '#F8FAFC',
                borderRadius: 20,
                padding: '16px 16px 12px',
                border: '1px solid rgba(15, 23, 42, 0.06)',
                display: 'flex',
                alignItems: 'flex-end',
                gap: 6,
                boxSizing: 'border-box',
              }}
            >
              {BARS_30.map((h, i) => {
                const factor = interpolate(barsProgress * 30, [i * 0.7, i * 0.7 + 4], [0.05, 1], {
                  extrapolateLeft: 'clamp',
                  extrapolateRight: 'clamp',
                });
                const isPeak = h >= 90;
                return (
                  <div
                    key={i}
                    style={{
                      flex: 1,
                      height: `${Math.round(h * factor)}%`,
                      borderRadius: '6px 6px 2px 2px',
                      background: isPeak ? V2_COLORS.blue : '#93C5FD',
                    }}
                  />
                );
              })}
            </div>

            {/* Dual KPI Strip: 321小时 + 3,401次 */}
            <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16}}>
              <div
                style={{
                  borderRadius: 22,
                  padding: portrait ? '22px 24px' : '18px 22px',
                  background: kpi1Hot ? '#EFF6FF' : '#F8FAFC',
                  border: `2px solid ${kpi1Hot ? V2_COLORS.blue : 'rgba(15, 23, 42, 0.07)'}`,
                }}
              >
                <div style={{fontSize: portrait ? 22 : 20, fontWeight: 700, color: V2_COLORS.muted}}>
                  30 天累计看屏
                </div>
                <div
                  style={{
                    marginTop: 6,
                    fontSize: portrait ? 58 : 52,
                    fontWeight: 900,
                    color: V2_COLORS.blue,
                    letterSpacing: '-0.03em',
                    lineHeight: 1.05,
                  }}
                >
                  321<span style={{fontSize: portrait ? 28 : 25, marginLeft: 6}}>小时</span>
                </div>
              </div>

              <div
                style={{
                  borderRadius: 22,
                  padding: portrait ? '22px 24px' : '18px 22px',
                  background: kpi2Hot ? '#EFF6FF' : '#F8FAFC',
                  border: `2px solid ${kpi2Hot ? V2_COLORS.blue : 'rgba(15, 23, 42, 0.07)'}`,
                }}
              >
                <div style={{fontSize: portrait ? 22 : 20, fontWeight: 700, color: V2_COLORS.muted}}>
                  30 天累计拿起手机
                </div>
                <div
                  style={{
                    marginTop: 6,
                    fontSize: portrait ? 58 : 52,
                    fontWeight: 900,
                    color: V2_COLORS.blue,
                    letterSpacing: '-0.03em',
                    lineHeight: 1.05,
                  }}
                >
                  3,401<span style={{fontSize: portrait ? 28 : 25, marginLeft: 6}}>次</span>
                </div>
              </div>
            </div>

            {/* First Used After Pickup Leaderboard (highlights at 7.05s) */}
            <div
              style={{
                borderRadius: 22,
                padding: portrait ? '20px 22px' : '16px 20px',
                background: pickupRankHot ? '#F0F9FF' : '#F8FAFC',
                border: `2px solid ${pickupRankHot ? V2_COLORS.blue : 'rgba(15, 23, 42, 0.07)'}`,
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                <span style={{fontSize: portrait ? 25 : 22, fontWeight: 900, color: V2_COLORS.blue}}>
                  新排序标准：拿起手机后最先点开谁
                </span>
                <span style={{fontSize: 19, fontWeight: 700, color: V2_COLORS.muted}}>脱敏高频榜</span>
              </div>
              <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12}}>
                {[
                  {kind: 'chat' as GlyphKind, bg: '#22C55E', name: '1. 社交通讯', stat: '拿起首选 TOP 1'},
                  {kind: 'note' as GlyphKind, bg: '#F59E0B', name: '2. 效率记录', stat: '拿起首选 TOP 2'},
                  {kind: 'wallet' as GlyphKind, bg: '#0EA5E9', name: '3. 移动支付', stat: '拿起首选 TOP 3'},
                  {kind: 'map' as GlyphKind, bg: '#3B82F6', name: '4. 出行导航', stat: '拿起首选 TOP 4'},
                ].map((r, i) => (
                  <div
                    key={i}
                    style={{
                      background: '#FFFFFF',
                      borderRadius: 16,
                      padding: '10px 14px',
                      border: '1px solid rgba(15, 23, 42, 0.07)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                    }}
                  >
                    <AppIconTile kind={r.kind} bg={r.bg} size={40} />
                    <div>
                      <div style={{fontSize: 20, fontWeight: 800, color: V2_COLORS.ink}}>{r.name}</div>
                      <div style={{fontSize: 16, fontWeight: 600, color: V2_COLORS.blue}}>{r.stat}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* 03B: One-Hand Lit iPhone Collapsing 6 Pages -> 1 Clean Page + Thumb Reach Zone */
        <div
          style={{
            position: 'absolute',
            left: portrait ? 68 : 68,
            top: portrait ? 190 : 52,
            width: portrait ? 858 : 880,
            display: 'flex',
            flexDirection: 'column',
            alignItems: portrait ? 'center' : 'flex-start',
            gap: portrait ? 16 : 14,
          }}
        >
          <div style={{width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <EyebrowBadge label="单手落地 · 六页压成一页" accent={V2_COLORS.blue} portrait={portrait} />
            <span
              style={{
                padding: '9px 18px',
                borderRadius: 999,
                background: '#FFFFFF',
                border: `2px solid ${V2_COLORS.blue}`,
                color: V2_COLORS.blue,
                fontSize: portrait ? 24 : 21,
                fontWeight: 900,
                boxShadow: '0 8px 20px rgba(0, 113, 227, 0.14)',
                whiteSpace: 'nowrap',
              }}
            >
              原 6 页 → 压成 1 页
            </span>
          </div>

          <IPhoneFrame width={portrait ? 550 : 490} height={portrait ? 965 : 855}>
            <div
              style={{
                height: '100%',
                padding: portrait ? '16px 20px 12px' : '12px 16px 10px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                boxSizing: 'border-box',
              }}
            >
              {/* Top 2 rows: Left 4 generic folders + Right 2x2 Widget Stack */}
              <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12}}>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: 10,
                    opacity: 0.4 + 0.6 * foldersPop,
                  }}
                >
                  {FOLDERS_12.slice(0, 4).map((f) => (
                    <div
                      key={f}
                      style={{
                        borderRadius: 18,
                        background: 'rgba(255,255,255,0.88)',
                        border:
                          foldersPop > 0.3
                            ? `1.5px solid ${V2_COLORS.blueBorder}`
                            : '1px solid rgba(15,23,42,0.08)',
                        padding: portrait ? '10px 6px' : '8px 6px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 5,
                      }}
                    >
                      <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 3}}>
                        {[0, 1, 2, 3].map((d) => (
                          <span
                            key={d}
                            style={{
                              width: 14,
                              height: 14,
                              borderRadius: 4,
                              background: d === 0 ? '#60A5FA' : d === 1 ? '#34D399' : '#CBD5E1',
                              display: 'block',
                            }}
                          />
                        ))}
                      </div>
                      <span style={{fontSize: 16, fontWeight: 800, color: V2_COLORS.ink}}>{f}</span>
                    </div>
                  ))}
                </div>

                {/* Top-right 2x2 Widget Stack */}
                <div
                  style={{
                    borderRadius: 24,
                    background: 'linear-gradient(155deg, #38BDF8 0%, #2563EB 100%)',
                    color: '#FFFFFF',
                    padding: 16,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    boxShadow: '0 8px 22px rgba(37, 99, 235, 0.25)',
                  }}
                >
                  <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                    <span style={{fontSize: 16, fontWeight: 700, opacity: 0.92}}>2×2 叠放小组件</span>
                    <span style={{fontSize: 14, fontWeight: 700, opacity: 0.85}}>4 个</span>
                  </div>
                  <div>
                    <div style={{fontSize: portrait ? 42 : 36, fontWeight: 800, lineHeight: 1}}>22°</div>
                    <div style={{fontSize: 16, fontWeight: 600, opacity: 0.92, marginTop: 4}}>晴朗 · 日程待办</div>
                  </div>
                </div>
              </div>

              {/* Middle 2 rows: Remaining 8 generic folders (12 folders total) */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, 1fr)',
                  gap: 10,
                  opacity: 0.4 + 0.6 * foldersPop,
                }}
              >
                {FOLDERS_12.slice(4, 12).map((f) => (
                  <div
                    key={f}
                    style={{
                      borderRadius: 18,
                      background: 'rgba(255,255,255,0.88)',
                      border:
                        foldersPop > 0.3
                          ? `1.5px solid ${V2_COLORS.blueBorder}`
                          : '1px solid rgba(15,23,42,0.08)',
                      padding: portrait ? '10px 6px' : '8px 6px',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 5,
                    }}
                  >
                    <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 3}}>
                      {[0, 1, 2, 3].map((d) => (
                        <span
                          key={d}
                          style={{
                            width: 14,
                            height: 14,
                            borderRadius: 4,
                            background: d === 0 ? '#818CF8' : d === 2 ? '#FB923C' : '#CBD5E1',
                            display: 'block',
                          }}
                        />
                      ))}
                    </div>
                    <span style={{fontSize: 16, fontWeight: 800, color: V2_COLORS.ink}}>{f}</span>
                  </div>
                ))}
              </div>

              {/* Bottom 2 rows: Soft blue Single-Hand Thumb Reach Zone */}
              <div
                style={{
                  borderRadius: 24,
                  padding: portrait ? '12px 12px 10px' : '10px 10px 8px',
                  background: `rgba(0, 113, 227, ${(0.08 + 0.10 * thumbGlow).toFixed(2)})`,
                  border: `2.5px solid rgba(0, 113, 227, ${(0.35 + 0.55 * thumbGlow).toFixed(2)})`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 4px'}}>
                  <span style={{fontSize: portrait ? 19 : 17, fontWeight: 900, color: V2_COLORS.blue}}>
                    最下面两行 · 单手大拇指够得着
                  </span>
                  <span style={{fontSize: 16, fontWeight: 800, color: V2_COLORS.blue}}>高频 8 格</span>
                </div>
                <div style={{display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', rowGap: 10, columnGap: 8}}>
                  {FREQUENT_8.map((app, i) => (
                    <AppIconTile
                      key={i}
                      kind={app.kind}
                      bg={app.bg}
                      label={app.label}
                      size={portrait ? 60 : 52}
                      labelSize={15}
                    />
                  ))}
                </div>
              </div>

              {/* Single page dot + 4-slot Dock */}
              <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8}}>
                <div style={{display: 'flex', gap: 6, alignItems: 'center'}}>
                  <span style={{width: 22, height: 8, borderRadius: 999, background: V2_COLORS.blue, display: 'block'}} />
                  {pageCollapse > 1.3 ? (
                    <span style={{fontSize: 14, fontWeight: 700, color: V2_COLORS.softMuted}}>
                      正合并剩余 {Math.round(pageCollapse) - 1} 页…
                    </span>
                  ) : (
                    <span style={{fontSize: 15, fontWeight: 800, color: V2_COLORS.blue}}>仅 1 页</span>
                  )}
                </div>
                <div
                  style={{
                    width: '100%',
                    borderRadius: 22,
                    padding: '10px 14px',
                    background: 'rgba(255, 255, 255, 0.88)',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, 1fr)',
                    justifyItems: 'center',
                    boxSizing: 'border-box',
                  }}
                >
                  {[
                    {kind: 'chat' as GlyphKind, bg: '#22C55E'},
                    {kind: 'browser' as GlyphKind, bg: '#0284C7'},
                    {kind: 'mail' as GlyphKind, bg: '#3B82F6'},
                    {kind: 'music' as GlyphKind, bg: '#EC4899'},
                  ].map((d, i) => (
                    <AppIconTile key={i} kind={d.kind} bg={d.bg} size={portrait ? 54 : 46} />
                  ))}
                </div>
              </div>
            </div>
          </IPhoneFrame>
        </div>
      )}

      <SubtitleBarV2 cues={cues} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   SEGMENT 04 (00:40.54 - 00:59.92, dur 19.38s)
   04A (0.00 - 10.28): Lit Mac desktop utility (Zero 3rd-party app -> Backup 6 pages -> Write -> Page 1 ok)
   04B (10.28 - 15.15): HARD CUT at 10.28s -> Finger swipes left on lit iPhone -> Page 2 & 3 with 39 ghost icons!
   04C (15.15 - 19.38): HARD CUT at 15.15s -> Back to lit Mac utility -> Restore backup -> Block 39 -> Rewrite clean 1 page!
   ============================================================================ */
const Scene04SpringboardV2: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: AppleV2Media;
  cues: V2SubtitleCue[];
}> = ({portrait, durationInFrames, media, cues}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const cutB = 10.28; // global 50.82s ("往左一划多出来两页")
  const cutC = 15.15; // global 55.69s ("赶紧拿备份退回去")
  const cutBFrame = Math.round(cutB * fps);
  const cutCFrame = Math.round(cutC * fps);
  const phase: '04A' | '04B' | '04C' = frame < cutBFrame ? '04A' : frame < cutCFrame ? '04B' : '04C';

  // 04A step states
  const stepApi = t >= 1.5;
  const stepBackupDone = t >= 4.4;
  const writePct = Math.round(
    interpolate(t, [6.15, 8.2], [0, 100], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
  );
  const firstWriteDone = t >= 8.2;

  // 04B swipe left animation revealing Page 2 & Page 3 (39 grayed-out ghost icons!)
  const bLocal = Math.max(0, t - cutB);
  const swipeShift = interpolate(bLocal, [0.15, 1.25], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const secondSwipe = interpolate(bLocal, [2.1, 2.8], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const activeGhostPage = secondSwipe > 0.5 ? 2 : swipeShift > 0.45 ? 1 : 0;

  // 04C rollback -> block 39 -> rewrite -> extra pages disappear!
  const cLocal = Math.max(0, t - cutC);
  const restored = cLocal >= 0.65;
  const blocked39 = cLocal >= 1.75;
  const rewriteDone = cLocal >= 2.95;

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS}}>
      {phase === '04A' ? (
        <LiveBgVideo src={media.c04aVideo} videoFrames={media.c04aFrames} durationInFrames={cutBFrame} loop />
      ) : phase === '04B' ? (
        <Sequence from={cutBFrame} durationInFrames={Math.max(1, cutCFrame - cutBFrame)}>
          <LiveBgVideo
            src={media.c04bVideo}
            videoFrames={media.c04bFrames}
            durationInFrames={Math.max(1, cutCFrame - cutBFrame)}
          />
        </Sequence>
      ) : (
        <Sequence from={cutCFrame} durationInFrames={Math.max(1, durationInFrames - cutCFrame)}>
          <LiveBgVideo
            src={media.c04aVideo}
            videoFrames={media.c04aFrames}
            durationInFrames={Math.max(1, durationInFrames - cutCFrame)}
            startFromFrame={Math.round(2.0 * fps)}
          />
        </Sequence>
      )}

      <LightVeil portrait={portrait} mode={portrait ? (phase === '04B' ? 'soft' : 'top') : 'left'} />

      {/* 04A: Lit macOS Sequoia Desktop Utility */}
      {phase === '04A' ? (
        <div
          style={{
            position: 'absolute',
            left: portrait ? 68 : 68,
            top: portrait ? 192 : 76,
            width: portrait ? 858 : 940,
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
          }}
        >
          <EyebrowBadge label="Mac 端操作 · 手机不装任何第三方软件" portrait={portrait} />

          <MacWindow
            title="Mac 桌面布局写入台"
            subtitle="USB-C 直连"
            width={portrait ? 858 : 940}
            rightPill={
              <span
                style={{
                  padding: '5px 14px',
                  borderRadius: 999,
                  background: V2_COLORS.greenLight,
                  color: V2_COLORS.green,
                  fontSize: 17,
                  fontWeight: 800,
                }}
              >
                ● iPhone 已连接 · 零第三方 App
              </span>
            }
          >
            <div
              style={{
                padding: portrait ? '24px 24px 26px' : '26px 28px',
                display: 'flex',
                flexDirection: 'column',
                gap: 16,
              }}
            >
              {/* Step 1: Apple native SpringBoard API */}
              <div
                style={{
                  borderRadius: 18,
                  padding: '16px 20px',
                  background: stepApi ? '#EFF6FF' : '#F8FAFC',
                  border: `1.5px solid ${stepApi ? V2_COLORS.blueBorder : 'rgba(15,23,42,0.08)'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
                  <span
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 999,
                      background: stepApi ? V2_COLORS.blue : '#CBD5E1',
                      color: '#FFFFFF',
                      fontSize: 18,
                      fontWeight: 900,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    ✓
                  </span>
                  <div>
                    <div style={{fontSize: portrait ? 25 : 24, fontWeight: 800, color: V2_COLORS.ink}}>
                      调用苹果自带桌面接口（SpringBoard）
                    </div>
                    <div style={{fontSize: 18, fontWeight: 600, color: V2_COLORS.muted}}>
                      未越狱 · 手机端零安装 · 仅读取与写入桌面图标序
                    </div>
                  </div>
                </div>
              </div>

              {/* Step 2: Backup original 6 pages */}
              <div
                style={{
                  borderRadius: 18,
                  padding: '16px 20px',
                  background: stepBackupDone ? V2_COLORS.greenLight : '#F8FAFC',
                  border: `1.5px solid ${stepBackupDone ? V2_COLORS.greenBorder : 'rgba(15,23,42,0.08)'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
                  <span
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 999,
                      background: stepBackupDone ? V2_COLORS.green : '#CBD5E1',
                      color: '#FFFFFF',
                      fontSize: 18,
                      fontWeight: 900,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {stepBackupDone ? '✓' : '2'}
                  </span>
                  <div>
                    <div style={{fontSize: portrait ? 25 : 24, fontWeight: 800, color: V2_COLORS.ink}}>
                      先完整备份原六页布局
                    </div>
                    <div style={{fontSize: 18, fontWeight: 600, color: V2_COLORS.muted}}>
                      已保存原始 6 页快照 · 随时可一键回退
                    </div>
                  </div>
                </div>
                {stepBackupDone ? (
                  <span style={{fontSize: 19, fontWeight: 900, color: V2_COLORS.green}}>已备份 ✓</span>
                ) : null}
              </div>

              {/* Step 3: Write new 1-page order */}
              <div
                style={{
                  borderRadius: 18,
                  padding: '16px 20px',
                  background: firstWriteDone ? V2_COLORS.greenLight : '#F8FAFC',
                  border: `1.5px solid ${firstWriteDone ? V2_COLORS.greenBorder : V2_COLORS.blueBorder}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                  <div style={{fontSize: portrait ? 25 : 24, fontWeight: 800, color: V2_COLORS.ink}}>
                    {firstWriteDone ? '首次写入完成 · 首页齐了！' : '正在把新单页顺序写入手机…'}
                  </div>
                  <span
                    style={{
                      fontSize: 22,
                      fontWeight: 900,
                      color: firstWriteDone ? V2_COLORS.green : V2_COLORS.blue,
                    }}
                  >
                    {writePct}%
                  </span>
                </div>
                <div style={{height: 12, borderRadius: 999, background: '#E2E8F0', overflow: 'hidden'}}>
                  <div
                    style={{
                      width: `${writePct}%`,
                      height: '100%',
                      borderRadius: 999,
                      background: firstWriteDone ? V2_COLORS.green : V2_COLORS.blue,
                    }}
                  />
                </div>
              </div>
            </div>
          </MacWindow>
        </div>
      ) : null}

      {/* 04B: Finger swipes left on lit iPhone -> Reveals extra Page 2 & Page 3 with 39 ghost icons */}
      {phase === '04B' ? (
        <div
          style={{
            position: 'absolute',
            left: portrait ? 68 : 68,
            top: portrait ? 190 : 54,
            width: portrait ? 858 : 880,
            display: 'flex',
            flexDirection: 'column',
            alignItems: portrait ? 'center' : 'flex-start',
            gap: 16,
          }}
        >
          <EyebrowBadge label="意外插曲 · 往左一划多出两页" accent={V2_COLORS.orange} portrait={portrait} />

          <IPhoneFrame width={portrait ? 545 : 485} height={portrait ? 950 : 845}>
            <div style={{height: '100%', padding: '18px 20px 16px', boxSizing: 'border-box', position: 'relative'}}>
              {/* Top alert strip inside phone */}
              <div
                style={{
                  borderRadius: 16,
                  padding: '12px 16px',
                  background: activeGhostPage > 0 ? '#FFF7ED' : '#ECFDF3',
                  border: `2px solid ${activeGhostPage > 0 ? V2_COLORS.orange : V2_COLORS.green}`,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 16,
                }}
              >
                <span
                  style={{
                    fontSize: 21,
                    fontWeight: 900,
                    color: activeGhostPage > 0 ? V2_COLORS.orange : V2_COLORS.green,
                  }}
                >
                  {activeGhostPage === 0
                    ? '第 1 页 · 首页已对齐'
                    : activeGhostPage === 1
                    ? '多出第 2 页 · 灰显旧图标'
                    : '多出第 3 页 · 共 39 个旧图标'}
                </span>
                <span style={{fontSize: 18, fontWeight: 800, color: V2_COLORS.muted}}>
                  {activeGhostPage + 1} / 3 页
                </span>
              </div>

              {/* 4x5 Grid: Page 1 normal -> Page 2 (1..20) & Page 3 (21..39 exact!) grayed-out dashed ghost old icons */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, 1fr)',
                  rowGap: portrait ? 16 : 12,
                  columnGap: 12,
                  transform: `translateX(${(-(swipeShift * 14)).toFixed(1)}px)`,
                }}
              >
                {Array.from({length: activeGhostPage === 2 ? 19 : 20}).map((_, i) => (
                  <AppIconTile
                    key={i}
                    kind={activeGhostPage > 0 ? 'ghost' : CROWDED_ICONS[i % CROWDED_ICONS.length].kind}
                    bg={activeGhostPage > 0 ? '#CBD5E1' : CROWDED_ICONS[i % CROWDED_ICONS.length].bg}
                    label={activeGhostPage > 0 ? `旧图标 ${activeGhostPage === 1 ? i + 1 : i + 21}` : '已整理'}
                    size={portrait ? 66 : 56}
                    labelSize={14}
                    ghost={activeGhostPage > 0}
                  />
                ))}
              </div>

              {/* Bottom 3 page dots proving extra 2 pages appeared */}
              <div
                style={{
                  position: 'absolute',
                  left: 20,
                  right: 20,
                  bottom: 92,
                  display: 'flex',
                  justifyContent: 'center',
                  gap: 10,
                }}
              >
                {[0, 1, 2].map((d) => (
                  <span
                    key={d}
                    style={{
                      width: d === activeGhostPage ? 22 : 10,
                      height: 10,
                      borderRadius: 999,
                      background:
                        d === activeGhostPage
                          ? d === 0
                            ? V2_COLORS.blue
                            : V2_COLORS.orange
                          : 'rgba(15,23,42,0.22)',
                    }}
                  />
                ))}
              </div>

              {/* Orange warning banner inside phone (single crisp line, zero orphan wrap) */}
              <div
                style={{
                  position: 'absolute',
                  left: 18,
                  right: 18,
                  bottom: 14,
                  borderRadius: 18,
                  padding: '13px 14px',
                  background: '#FFF7ED',
                  border: `2px solid ${V2_COLORS.orange}`,
                  textAlign: 'center',
                  fontSize: portrait ? 22 : 19,
                  fontWeight: 900,
                  color: V2_COLORS.orange,
                  whiteSpace: 'nowrap',
                }}
              >
                多出 2 页 · 39 个早不在手机里的旧图标
              </div>

              {/* Left-swiping finger animation */}
              <TouchFingerRing
                x={interpolate(bLocal, [0.1, 1.15], [400, 110], {
                  extrapolateLeft: 'clamp',
                  extrapolateRight: 'clamp',
                })}
                y={portrait ? 480 : 420}
                pressed={bLocal >= 0.1 && bLocal <= 1.2}
                opacity={bLocal <= 1.5 ? 0.92 : 0}
              />
            </div>
          </IPhoneFrame>
        </div>
      ) : null}

      {/* 04C: Back to lit Mac Utility -> Rollback -> Block 39 -> Rewrite clean 1 page! */}
      {phase === '04C' ? (
        <div
          style={{
            position: 'absolute',
            left: portrait ? 68 : 68,
            top: portrait ? 192 : 74,
            width: portrait ? 858 : 940,
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
          }}
        >
          <EyebrowBadge label="回退排障 · 屏蔽 39 个旧图标并重写" accent={V2_COLORS.green} portrait={portrait} />

          <MacWindow
            title="Mac 桌面布局排障修复"
            subtitle="备份还原与过滤重写"
            width={portrait ? 858 : 940}
            rightPill={
              <span
                style={{
                  padding: '6px 14px',
                  borderRadius: 999,
                  background: rewriteDone ? V2_COLORS.greenLight : V2_COLORS.blueLight,
                  color: rewriteDone ? V2_COLORS.green : V2_COLORS.blue,
                  fontSize: 18,
                  fontWeight: 900,
                }}
              >
                {rewriteDone ? '✓ 仅剩干净 1 页' : '修复执行中…'}
              </span>
            }
          >
            <div style={{padding: '24px 26px', display: 'flex', flexDirection: 'column', gap: 16, position: 'relative'}}>
              {/* Action 1: Restore backup */}
              <div
                style={{
                  borderRadius: 18,
                  padding: '16px 20px',
                  background: restored ? '#EFF6FF' : '#F8FAFC',
                  border: `2px solid ${restored ? V2_COLORS.blue : 'rgba(15,23,42,0.08)'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span style={{fontSize: portrait ? 25 : 24, fontWeight: 800, color: V2_COLORS.ink}}>
                  ↩ 拿原六页备份退回去
                </span>
                <span style={{fontSize: 20, fontWeight: 900, color: V2_COLORS.blue}}>
                  {restored ? '已安全还原 ✓' : '点击还原'}
                </span>
              </div>

              {/* Action 2: Check-all block 39 ghost icons */}
              <div
                style={{
                  borderRadius: 18,
                  padding: '16px 20px',
                  background: blocked39 ? '#FFF7ED' : '#F8FAFC',
                  border: `2px solid ${blocked39 ? V2_COLORS.orange : 'rgba(15,23,42,0.08)'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
                  <span
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 8,
                      background: blocked39 ? V2_COLORS.orange : '#FFFFFF',
                      border: `2px solid ${V2_COLORS.orange}`,
                      color: '#FFFFFF',
                      fontSize: 20,
                      fontWeight: 900,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {blocked39 ? '✓' : ''}
                  </span>
                  <span style={{fontSize: portrait ? 25 : 24, fontWeight: 800, color: V2_COLORS.ink}}>
                    一键勾选屏蔽全部 39 个无效旧图标
                  </span>
                </div>
                <span style={{fontSize: 20, fontWeight: 900, color: V2_COLORS.orange}}>
                  {blocked39 ? '39/39 已屏蔽' : '待屏蔽'}
                </span>
              </div>

              {/* Action 3: Rewrite -> Page 2 & 3 vanish! */}
              <div
                style={{
                  borderRadius: 20,
                  padding: '20px 22px',
                  background: rewriteDone ? V2_COLORS.greenLight : '#F8FAFC',
                  border: `2px solid ${rewriteDone ? V2_COLORS.green : 'rgba(15,23,42,0.08)'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 16,
                }}
              >
                <div>
                  <div style={{fontSize: portrait ? 27 : 25, fontWeight: 900, color: rewriteDone ? V2_COLORS.green : V2_COLORS.ink}}>
                    {rewriteDone ? '✓ 重写一遍消停了 · 多余两页彻底消失' : '重新写入干净单页布局…'}
                  </div>
                  <div style={{fontSize: 19, fontWeight: 600, color: V2_COLORS.muted, marginTop: 4}}>
                    页面数量：3 页（含 2 页残留） → 干净 1 页
                  </div>
                </div>
                <div style={{display: 'flex', gap: 8, alignItems: 'center'}}>
                  <div
                    style={{
                      width: 44,
                      height: 70,
                      borderRadius: 10,
                      background: V2_COLORS.green,
                      color: '#FFFFFF',
                      fontSize: 20,
                      fontWeight: 900,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    1
                  </div>
                  {!rewriteDone ? (
                    <>
                      <div
                        style={{
                          width: 44,
                          height: 70,
                          borderRadius: 10,
                          background: '#FED7AA',
                          color: V2_COLORS.orange,
                          fontSize: 18,
                          fontWeight: 900,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          border: `2px dashed ${V2_COLORS.orange}`,
                        }}
                      >
                        2✕
                      </div>
                      <div
                        style={{
                          width: 44,
                          height: 70,
                          borderRadius: 10,
                          background: '#FED7AA',
                          color: V2_COLORS.orange,
                          fontSize: 18,
                          fontWeight: 900,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          border: `2px dashed ${V2_COLORS.orange}`,
                        }}
                      >
                        3✕
                      </div>
                    </>
                  ) : null}
                </div>
              </div>

              <MacPointerSvg
                x={cLocal < 1.5 ? 690 : cLocal < 2.6 ? 690 : 720}
                y={cLocal < 1.5 ? 50 : cLocal < 2.6 ? 132 : 228}
                opacity={cLocal < 3.4 ? 1 : 0}
              />
            </div>
          </MacWindow>
        </div>
      ) : null}

      <SubtitleBarV2 cues={cues} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   SEGMENT 05 (00:59.92 - 01:18.62, dur 18.70s)
   05A (0.00 - 10.65): Lit Mac running iPhone Mirroring clicking folders + 27 green-check thumbnails + 15min summary
   05B (10.65 - 14.33): HARD CUT at 10.65s -> Zoomed top-right 2x2 Widget Edit Sheet toggling 智能轮换 Green -> Gray OFF
   05C (14.33 - 18.70): HARD CUT at 14.33s -> Golden sunlit hand unlocking bright lit 1-page iPhone finale (ZERO black screen!)
   ============================================================================ */
const Scene05VerifyOutroV2: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: AppleV2Media;
  cues: V2SubtitleCue[];
}> = ({portrait, durationInFrames, media, cues}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const cutB = 10.65; // global 70.57s ("右上角小组件的智能轮换也关了")
  const cutC = 14.33; // global 74.25s ("现在解锁就这一页")
  const cutBFrame = Math.round(cutB * fps);
  const cutCFrame = Math.round(cutC * fps);
  const phase: '05A' | '05B' | '05C' = frame < cutBFrame ? '05A' : frame < cutCFrame ? '05B' : '05C';

  // 05A: Active folder cursor cycling + 27 screenshots checking off rapidly
  const activeFolderIdx = Math.min(11, Math.floor(Math.max(0, t - 1.6) * 2.1));
  const checkedCount = Math.round(
    interpolate(t, [3.2, 7.2], [0, 27], {
      easing: Easing.out(Easing.quad),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }),
  );
  const show15Min = t >= 7.3;

  // 05B: Smart Rotate toggle flips from Green ON -> Gray OFF right at local 11.55s (0.90s into 05B!)
  const bLocal = Math.max(0, t - cutB);
  const toggleSlide = interpolate(bLocal, [0.85, 1.25], [1, 0], {
    easing: Easing.inOut(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const isTurnedOff = toggleSlide < 0.35;

  // 05C: Face ID unlock transition -> spotless 1-page home screen
  const cLocal = Math.max(0, t - cutC);
  const unlocked = cLocal >= 0.72;

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS}}>
      {phase === '05A' ? (
        <LiveBgVideo src={media.c05aVideo} videoFrames={media.c05aFrames} durationInFrames={cutBFrame} loop />
      ) : phase === '05B' ? (
        <Sequence from={cutBFrame} durationInFrames={Math.max(1, cutCFrame - cutBFrame)}>
          <LiveBgVideo
            src={media.c05cVideo}
            videoFrames={media.c05cFrames}
            durationInFrames={Math.max(1, cutCFrame - cutBFrame)}
            startFromFrame={0}
          />
        </Sequence>
      ) : (
        <Sequence from={cutCFrame} durationInFrames={Math.max(1, durationInFrames - cutCFrame)}>
          <LiveBgVideo
            src={media.c05cVideo}
            videoFrames={media.c05cFrames}
            durationInFrames={Math.max(1, durationInFrames - cutCFrame)}
            startFromFrame={0}
          />
        </Sequence>
      )}

      <LightVeil portrait={portrait} mode={phase === '05B' ? 'soft' : portrait ? 'top' : 'left'} />

      {/* 05A: Lit Mac Screen running iPhone Mirroring + 27 Checkmarked Audit Grid */}
      {phase === '05A' ? (
        <div
          style={{
            position: 'absolute',
            left: portrait ? 68 : 68,
            top: portrait ? 190 : 62,
            width: portrait ? 858 : 896,
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
          }}
        >
          <EyebrowBadge label="Mac 端验收 · 打开 iPhone 镜像逐页核对" accent={V2_COLORS.green} portrait={portrait} />

          <MacWindow
            title="iPhone 镜像 · 27 图全量核对"
            subtitle="12 个文件夹 · 25 个内页"
            width={portrait ? 858 : 896}
            rightPill={
              <span
                style={{
                  padding: '6px 14px',
                  borderRadius: 999,
                  background: V2_COLORS.greenLight,
                  color: V2_COLORS.green,
                  fontSize: 18,
                  fontWeight: 900,
                }}
              >
                ✓ 已核对 {checkedCount} / 27 张
              </span>
            }
          >
            <div style={{padding: portrait ? '20px 20px' : '22px 24px', display: 'flex', flexDirection: 'column', gap: 16}}>
              <div style={{display: 'flex', gap: 20, alignItems: 'stretch'}}>
                {/* Left: Live iPhone Mirroring window inside Mac */}
                <div
                  style={{
                    width: portrait ? 248 : 268,
                    flexShrink: 0,
                    borderRadius: 26,
                    background: 'linear-gradient(160deg, #E8F3FF 0%, #F8FAFC 100%)',
                    border: '3px solid #1E293B',
                    padding: '12px 12px 14px',
                    position: 'relative',
                    boxSizing: 'border-box',
                  }}
                >
                  <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: 10}}>
                    <span style={{fontSize: 14, fontWeight: 800, color: V2_COLORS.ink}}>iPhone 镜像</span>
                    <span style={{fontSize: 13, fontWeight: 800, color: V2_COLORS.blue}}>
                      正在点开：{FOLDERS_12[activeFolderIdx]}
                    </span>
                  </div>
                  <div style={{display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8}}>
                    {FOLDERS_12.map((f, idx) => {
                      const isOpen = idx === activeFolderIdx;
                      const isDone = idx < activeFolderIdx || checkedCount >= 27;
                      return (
                        <div
                          key={f}
                          style={{
                            borderRadius: 12,
                            padding: '8px 4px',
                            background: isOpen ? '#EFF6FF' : '#FFFFFF',
                            border: isOpen
                              ? `2px solid ${V2_COLORS.blue}`
                              : isDone
                              ? `1.5px solid ${V2_COLORS.greenBorder}`
                              : '1px solid rgba(15,23,42,0.08)',
                            textAlign: 'center',
                            position: 'relative',
                          }}
                        >
                          <div style={{fontSize: 14, fontWeight: 800, color: V2_COLORS.ink}}>{f}</div>
                          {isDone ? (
                            <span
                              style={{
                                position: 'absolute',
                                top: -5,
                                right: -4,
                                width: 16,
                                height: 16,
                                borderRadius: 999,
                                background: V2_COLORS.green,
                                color: '#FFFFFF',
                                fontSize: 11,
                                fontWeight: 900,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              ✓
                            </span>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                  <MacPointerSvg
                    x={36 + (activeFolderIdx % 3) * 72}
                    y={58 + Math.floor(activeFolderIdx / 3) * 44}
                  />
                </div>

                {/* Right: 27 Desensitized Audit Screenshot Thumbnails (9 cols x 3 rows) */}
                <div style={{flex: 1, display: 'flex', flexDirection: 'column', gap: 10}}>
                  <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                    <span style={{fontSize: portrait ? 21 : 22, fontWeight: 800, color: V2_COLORS.ink}}>
                      27 张脱敏核对截图（逐页验完）
                    </span>
                    <span style={{fontSize: 18, fontWeight: 800, color: V2_COLORS.green}}>漏项 0 · 重复 0</span>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(9, 1fr)',
                      gap: portrait ? 7 : 9,
                    }}
                  >
                    {Array.from({length: 27}).map((_, idx) => {
                      const done = idx < checkedCount;
                      return (
                        <div
                          key={idx}
                          style={{
                            height: portrait ? 78 : 88,
                            borderRadius: 10,
                            background: done ? '#ECFDF3' : '#F1F5F9',
                            border: done ? `2px solid ${V2_COLORS.green}` : '1px solid rgba(15,23,42,0.08)',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '6px 3px',
                            boxSizing: 'border-box',
                          }}
                        >
                          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 3, marginTop: 2}}>
                            {[0, 1, 2, 3].map((k) => (
                              <span
                                key={k}
                                style={{
                                  width: 8,
                                  height: 8,
                                  borderRadius: 2,
                                  background: done ? '#86EFAC' : '#CBD5E1',
                                  display: 'block',
                                }}
                              />
                            ))}
                          </div>
                          <span
                            style={{
                              fontSize: 13,
                              fontWeight: 900,
                              color: done ? V2_COLORS.green : '#94A3B8',
                            }}
                          >
                            {done ? '✓' : idx + 1}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 15-min summary strip pops right at 7.3s ("前后大概十五分钟，六页变一页") */}
              <div
                style={{
                  borderRadius: 18,
                  padding: '16px 22px',
                  background: show15Min ? '#EFF6FF' : '#F8FAFC',
                  border: `2px solid ${show15Min ? V2_COLORS.blue : 'rgba(15,23,42,0.08)'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  opacity: show15Min ? 1 : 0.35,
                }}
              >
                <span style={{fontSize: portrait ? 29 : 28, fontWeight: 900, color: V2_COLORS.ink}}>
                  前后大概 <span style={{color: V2_COLORS.blue}}>15 分钟</span> · 27 图全对完
                </span>
                <span
                  style={{
                    padding: '7px 18px',
                    borderRadius: 999,
                    background: V2_COLORS.blue,
                    color: '#FFFFFF',
                    fontSize: portrait ? 23 : 22,
                    fontWeight: 900,
                  }}
                >
                  六页变一页
                </span>
              </div>
            </div>
          </MacWindow>
        </div>
      ) : null}

      {/* 05B: Zoomed Top-Right 2x2 Widget Edit Sheet -> Hand toggles 智能轮换 Green -> Gray OFF! */}
      {phase === '05B' ? (
        <div
          style={{
            position: 'absolute',
            left: portrait ? 68 : 68,
            top: portrait ? 205 : 74,
            width: portrait ? 858 : 880,
            display: 'flex',
            flexDirection: 'column',
            alignItems: portrait ? 'center' : 'flex-start',
            gap: 20,
          }}
        >
          <EyebrowBadge label="细节收尾 · 关闭右上角小组件智能轮换" accent={V2_COLORS.blue} portrait={portrait} />

          <IPhoneFrame width={portrait ? 600 : 540} height={portrait ? 860 : 770}>
            <div
              style={{
                height: '100%',
                padding: '24px 26px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                boxSizing: 'border-box',
                position: 'relative',
              }}
            >
              {/* Top-Right 2x2 Widget Stack Zoom Preview */}
              <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16}}>
                <div>
                  <div style={{fontSize: 28, fontWeight: 900, color: V2_COLORS.ink}}>编辑叠放</div>
                  <div style={{fontSize: 19, fontWeight: 600, color: V2_COLORS.muted, marginTop: 4}}>
                    右上角 2×2 小组件（共 4 组）
                  </div>
                </div>
                <div
                  style={{
                    width: 170,
                    height: 170,
                    borderRadius: 28,
                    background: 'linear-gradient(150deg, #38BDF8 0%, #2563EB 100%)',
                    color: '#FFFFFF',
                    padding: 18,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    boxShadow: '0 14px 30px rgba(37, 99, 235, 0.28)',
                    boxSizing: 'border-box',
                  }}
                >
                  <span style={{fontSize: 16, fontWeight: 700, opacity: 0.9}}>天气 · 固定</span>
                  <div style={{fontSize: 48, fontWeight: 800, lineHeight: 1}}>22°</div>
                  <span style={{fontSize: 16, fontWeight: 700, opacity: 0.92}}>
                    {isTurnedOff ? '已锁定显示' : '自动轮换中'}
                  </span>
                </div>
              </div>

              {/* Authentic iOS Grouped Settings Card for Smart Rotate Toggle */}
              <div
                style={{
                  background: '#FFFFFF',
                  borderRadius: 26,
                  border: '1.5px solid rgba(15,23,42,0.08)',
                  boxShadow: V2_COLORS.shadowMd,
                  overflow: 'hidden',
                }}
              >
                {/* Row 1: 智能轮换 Toggle (Green ON -> Gray OFF) */}
                <div
                  style={{
                    padding: '28px 26px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    borderBottom: '1px solid rgba(15,23,42,0.08)',
                    background: isTurnedOff ? '#F8FAFC' : '#FFFFFF',
                  }}
                >
                  <div>
                    <div style={{fontSize: 32, fontWeight: 900, color: V2_COLORS.ink}}>智能轮换</div>
                    <div style={{fontSize: 20, fontWeight: 600, color: V2_COLORS.muted, marginTop: 4}}>
                      {isTurnedOff ? '已关闭 · 不会自己乱翻' : '开启时系统会自动切换小组件'}
                    </div>
                  </div>
                  {/* Animated iOS Switch */}
                  <div
                    style={{
                      width: 94,
                      height: 54,
                      borderRadius: 999,
                      background: toggleSlide > 0.5 ? V2_COLORS.greenIos : '#D1D5DB',
                      padding: 4,
                      boxSizing: 'border-box',
                      position: 'relative',
                      flexShrink: 0,
                    }}
                  >
                    <div
                      style={{
                        width: 46,
                        height: 46,
                        borderRadius: 999,
                        background: '#FFFFFF',
                        boxShadow: '0 3px 10px rgba(15, 23, 42, 0.22)',
                        transform: `translateX(${(toggleSlide * 40).toFixed(1)}px)`,
                      }}
                    />
                  </div>
                </div>

                {/* Row 2: 小组件建议 OFF */}
                <div
                  style={{
                    padding: '22px 26px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <div style={{fontSize: 26, fontWeight: 800, color: V2_COLORS.ink}}>小组件建议</div>
                    <div style={{fontSize: 18, fontWeight: 600, color: V2_COLORS.softMuted, marginTop: 2}}>
                      同步保持关闭
                    </div>
                  </div>
                  <div
                    style={{
                      width: 82,
                      height: 48,
                      borderRadius: 999,
                      background: '#D1D5DB',
                      padding: 4,
                      boxSizing: 'border-box',
                    }}
                  >
                    <div
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 999,
                        background: '#FFFFFF',
                        boxShadow: '0 2px 6px rgba(15, 23, 42, 0.18)',
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Bottom Status Pill */}
              <div
                style={{
                  borderRadius: 20,
                  padding: '18px 22px',
                  background: isTurnedOff ? V2_COLORS.greenLight : '#F8FAFC',
                  border: `2px solid ${isTurnedOff ? V2_COLORS.green : 'rgba(15,23,42,0.08)'}`,
                  textAlign: 'center',
                  fontSize: 26,
                  fontWeight: 900,
                  color: isTurnedOff ? V2_COLORS.green : V2_COLORS.muted,
                }}
              >
                {isTurnedOff ? '✓ 智能轮换已关闭 · 省得它自己乱翻' : '正在关闭智能轮换…'}
              </div>

              {/* Finger tap landing directly on the switch at 0.75s..1.35s */}
              <TouchFingerRing
                x={portrait ? 485 : 435}
                y={portrait ? 415 : 375}
                pressed={bLocal >= 0.78 && bLocal <= 1.25}
                opacity={bLocal >= 0.45 && bLocal <= 1.55 ? 0.92 : 0}
              />
            </div>
          </IPhoneFrame>
        </div>
      ) : null}

      {/* 05C: HERO FINALE — Golden Sunlit Hand Unlocking Bright Lit 1-Page iPhone (ZERO black screen!) */}
      {phase === '05C' ? (
        <div
          style={{
            position: 'absolute',
            left: portrait ? 68 : 68,
            top: portrait ? 192 : 76,
            width: portrait ? 858 : 880,
            display: 'flex',
            flexDirection: 'column',
            gap: 18,
          }}
        >
          <EyebrowBadge label="最终效果 · 解锁就这一页" accent={V2_COLORS.green} portrait={portrait} />

          <div style={{display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 22}}>
            {/* Mini lit unlocking titanium iPhone */}
            <IPhoneFrame width={portrait ? 276 : 316} height={portrait ? 470 : 540}>
              {!unlocked ? (
                <div
                  style={{
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 12,
                    background: 'linear-gradient(160deg, #DBEAFE 0%, #F8FAFC 55%, #FEF3C7 100%)',
                  }}
                >
                  <div
                    style={{
                      width: 54,
                      height: 54,
                      borderRadius: 999,
                      background: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: '0 8px 20px rgba(0,113,227,0.18)',
                    }}
                  >
                    <GlyphSvg kind="lock" size={28} color={V2_COLORS.blue} />
                  </div>
                  <div style={{fontSize: 54, fontWeight: 800, color: V2_COLORS.ink, lineHeight: 1}}>09:41</div>
                  <div style={{fontSize: 16, fontWeight: 700, color: V2_COLORS.blue}}>Face ID 解锁中…</div>
                </div>
              ) : (
                <div
                  style={{
                    height: '100%',
                    padding: '10px 12px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    boxSizing: 'border-box',
                  }}
                >
                  {/* Top folders + 2x2 widget */}
                  <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7}}>
                    <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5}}>
                      {FOLDERS_12.slice(0, 4).map((f) => (
                        <div
                          key={f}
                          style={{
                            borderRadius: 10,
                            background: 'rgba(255,255,255,0.9)',
                            padding: '6px 2px',
                            textAlign: 'center',
                            fontSize: 11,
                            fontWeight: 800,
                            color: V2_COLORS.ink,
                          }}
                        >
                          {f}
                        </div>
                      ))}
                    </div>
                    <div
                      style={{
                        borderRadius: 14,
                        background: 'linear-gradient(150deg, #38BDF8 0%, #2563EB 100%)',
                        color: '#FFFFFF',
                        padding: 8,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                      }}
                    >
                      <span style={{fontSize: 10, fontWeight: 700}}>小组件</span>
                      <span style={{fontSize: 22, fontWeight: 800}}>22°</span>
                    </div>
                  </div>
                  {/* 8 folders */}
                  <div style={{display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 5}}>
                    {FOLDERS_12.slice(4, 12).map((f) => (
                      <div
                        key={f}
                        style={{
                          borderRadius: 9,
                          background: 'rgba(255,255,255,0.9)',
                          padding: '6px 2px',
                          textAlign: 'center',
                          fontSize: 11,
                          fontWeight: 800,
                          color: V2_COLORS.ink,
                        }}
                      >
                        {f}
                      </div>
                    ))}
                  </div>
                  {/* Bottom 2 rows */}
                  <div style={{display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6}}>
                    {FREQUENT_8.map((a, i) => (
                      <AppIconTile key={i} kind={a.kind} bg={a.bg} size={portrait ? 38 : 44} />
                    ))}
                  </div>
                  {/* Single page dot + Dock */}
                  <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5}}>
                    <span style={{width: 14, height: 5, borderRadius: 999, background: V2_COLORS.blue}} />
                    <div
                      style={{
                        width: '100%',
                        borderRadius: 14,
                        background: 'rgba(255,255,255,0.88)',
                        padding: '6px 8px',
                        display: 'flex',
                        justifyContent: 'space-around',
                        boxSizing: 'border-box',
                      }}
                    >
                      {FREQUENT_8.slice(0, 4).map((a, i) => (
                        <AppIconTile key={i} kind={a.kind} bg={a.bg} size={portrait ? 32 : 38} />
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </IPhoneFrame>

            {/* Clean Apple Keynote Closing Card */}
            <div
              style={{
                flex: 1,
                background: V2_COLORS.cardBg,
                border: `1.5px solid ${V2_COLORS.cardBorder}`,
                boxShadow: V2_COLORS.shadowLg,
                borderRadius: 28,
                padding: portrait ? '28px 30px' : '32px 34px',
                display: 'flex',
                flexDirection: 'column',
                gap: 16,
              }}
            >
              <div style={{fontSize: portrait ? 23 : 22, fontWeight: 800, color: V2_COLORS.blue}}>
                175 个 App · 约 15 分钟
              </div>
              <div
                style={{
                  fontSize: portrait ? 52 : 54,
                  fontWeight: 900,
                  color: V2_COLORS.ink,
                  letterSpacing: '-0.025em',
                  lineHeight: 1.18,
                }}
              >
                六页变一页
              </div>
              <div style={{fontSize: portrait ? 27 : 26, fontWeight: 700, color: V2_COLORS.muted, lineHeight: 1.4}}>
                现在解锁就这一页，看着确实清爽
              </div>
              <div style={{display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 4}}>
                {['未越狱', '零第三方 App', '27 图核对完'].map((tag) => (
                  <span
                    key={tag}
                    style={{
                      padding: '6px 14px',
                      borderRadius: 999,
                      background: V2_COLORS.greenLight,
                      color: V2_COLORS.green,
                      fontSize: 19,
                      fontWeight: 800,
                    }}
                  >
                    ✓ {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <SubtitleBarV2 cues={cues} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   MAIN V2 COMPOSITION (5 Segments, 11 Distinct Storybeats, 100% Lit Screens)
   ============================================================================ */
export const AppleMinimalLayoutV2Video: React.FC<AppleMinimalV2Props> = ({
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
    <AbsoluteFill style={{backgroundColor: '#F3EFE8', fontFamily: FONT_SANS}}>
      {audioUrl ? <Audio src={staticFile(audioUrl)} /> : null}

      <Sequence from={spans[0].from} durationInFrames={spans[0].durationInFrames}>
        <Scene01HookV2
          portrait={portrait}
          durationInFrames={spans[0].durationInFrames}
          media={media}
          cues={subtitles.seg01}
        />
      </Sequence>

      <Sequence from={spans[1].from} durationInFrames={spans[1].durationInFrames}>
        <Scene02AiFailV2
          portrait={portrait}
          durationInFrames={spans[1].durationInFrames}
          media={media}
          cues={subtitles.seg02}
        />
      </Sequence>

      <Sequence from={spans[2].from} durationInFrames={spans[2].durationInFrames}>
        <Scene03ScreenTimeV2
          portrait={portrait}
          durationInFrames={spans[2].durationInFrames}
          media={media}
          cues={subtitles.seg03}
        />
      </Sequence>

      <Sequence from={spans[3].from} durationInFrames={spans[3].durationInFrames}>
        <Scene04SpringboardV2
          portrait={portrait}
          durationInFrames={spans[3].durationInFrames}
          media={media}
          cues={subtitles.seg04}
        />
      </Sequence>

      <Sequence from={spans[4].from} durationInFrames={spans[4].durationInFrames}>
        <Scene05VerifyOutroV2
          portrait={portrait}
          durationInFrames={spans[4].durationInFrames}
          media={media}
          cues={subtitles.seg05}
        />
      </Sequence>
    </AbsoluteFill>
  );
};
