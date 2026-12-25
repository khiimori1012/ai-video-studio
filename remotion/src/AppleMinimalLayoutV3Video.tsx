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
  EditorialPaperBg,
  FONT_SANS,
  IOSAppIcon,
  IOSFolderMini,
  IPhone16ProFrame,
  SubtitleBarV3,
  V3_COLORS,
  V3GlyphKind,
  V3GlyphSvg,
  V3SubtitleCue,
  useSpringPop,
} from './AppleV3DeviceUI';

export interface AppleV3Media {
  c01aVideo: string;
  c01aFrames: number;
  p1bSwipeVideo: string;
  p1bSwipeFrames: number;
  searchVideo: string;
  searchFrames: number;
  c05aVideo: string;
  c05aFrames: number;
  p2bPromptVideo: string;
  p2bPromptFrames: number;
  c03aVideo: string;
  c03aFrames: number;
  c04aVideo: string;
  c04aFrames: number;
  lefthandVideo: string;
  lefthandFrames: number;
}

export interface V3TimingAnchors {
  p1: {
    tCommonApps: number;
    tSwipeCut: number;
    tRareApps: number;
    tFlipPages: number;
    tSearchCut: number;
  };
  p2: {
    tMirror: number;
    tPromptCut: number;
    tPromptCard: number;
    tFreePlay: number;
    tWeirdCut: number;
    tBebird: number;
    tShokz: number;
  };
  p3: {
    tDurationBar: number;
    tFirstPickup: number;
    tDataBridgeCut: number;
    tReadIn: number;
    tPhoneDemoCut: number;
    tDock4: number;
    tBottom8: number;
    tTopStack: number;
    tStackFlip: number;
    tFolders: number;
    tLeftHand: number;
    tFolderPages: number;
    tFolderSwipe: number;
  };
  p4: {
    tNoPlugin: number;
    tMacAi: number;
    tOutroCut: number;
  };
}

export type AppleMinimalV3Props = {
  platform: 'xiaohongshu' | 'x';
  fps: number;
  audioUrl: string;
  durations: {
    p1: number;
    p2: number;
    p3: number;
    p4: number;
  };
  timing: V3TimingAnchors;
  media: AppleV3Media;
  subtitles: {
    p1: V3SubtitleCue[];
    p2: V3SubtitleCue[];
    p3: V3SubtitleCue[];
    p4: V3SubtitleCue[];
  };
};

/* Full-bleed live-action 1080p clip player (STRICTLY NO LOOP — plays once cleanly; at most tiny tail freeze if needed) */
const LiveBgVideo: React.FC<{
  src: string;
  videoFrames: number;
  durationInFrames: number;
  startFromFrame?: number;
}> = ({src, videoFrames, durationInFrames, startFromFrame = 0}) => {
  const frame = useCurrentFrame();
  const safeStart = Math.max(0, Math.min(startFromFrame, Math.max(0, videoFrames - 10)));
  const usableFrames = Math.max(1, videoFrames - safeStart);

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

/* Directional soft veil for readability over live-action video (zero backdropFilter) */
const SoftVeil: React.FC<{mode: 'top' | 'left' | 'bottom-subtle'}> = ({mode}) => {
  const bg =
    mode === 'top'
      ? 'linear-gradient(180deg, rgba(250, 248, 244, 0.78) 0%, rgba(250, 248, 244, 0.36) 34%, rgba(250, 248, 244, 0.04) 56%, rgba(255,255,255,0) 72%)'
      : mode === 'left'
      ? 'linear-gradient(90deg, rgba(250, 248, 244, 0.84) 0%, rgba(250, 248, 244, 0.56) 38%, rgba(250, 248, 244, 0.08) 58%, rgba(255,255,255,0) 74%)'
      : 'linear-gradient(180deg, rgba(255,255,255,0) 65%, rgba(250, 248, 244, 0.42) 100%)';
  return <AbsoluteFill style={{background: bg, pointerEvents: 'none'}} />;
};

/* ============================================================================
   SEGMENT 01 — 困扰开场：实拍翻好几页 → 切实拍下拉搜索框（零黑屏、零 Mac、零双机叠罗汉、零 AI 小标签）
   ============================================================================ */
const Scene01Pain: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: AppleV3Media;
  timing: V3TimingAnchors['p1'];
  cues: V3SubtitleCue[];
}> = ({portrait, durationInFrames, media, timing, cues}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const swipeCutFrame = Math.min(
    durationInFrames - 60,
    Math.max(30, Math.round(timing.tSwipeCut * fps)),
  );
  const searchCutFrame = Math.min(
    durationInFrames - 15,
    Math.max(swipeCutFrame + 30, Math.round(timing.tSearchCut * fps)),
  );
  const isSearchPart = frame >= searchCutFrame;

  // Lightweight floating status card (NEVER a fake phone! Stays cleanly in top safe area / left open space)
  const commonPop = useSpringPop(frame, fps, timing.tCommonApps, 14);
  const rarePop = useSpringPop(frame, fps, timing.tRareApps, 14);

  const activePageDot =
    t >= timing.tFlipPages
      ? Math.min(5, Math.floor(interpolate(t, [timing.tFlipPages, timing.tSearchCut], [0, 5.4], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})))
      : 0;

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS}}>
      {!isSearchPart ? (
        <>
          <Sequence from={0} durationInFrames={swipeCutFrame}>
            <LiveBgVideo
              src={media.c01aVideo}
              videoFrames={media.c01aFrames}
              durationInFrames={swipeCutFrame}
            />
          </Sequence>
          <Sequence from={swipeCutFrame} durationInFrames={searchCutFrame - swipeCutFrame}>
            <LiveBgVideo
              src={media.p1bSwipeVideo}
              videoFrames={media.p1bSwipeFrames}
              durationInFrames={searchCutFrame - swipeCutFrame}
            />
          </Sequence>
          <SoftVeil mode={portrait ? 'top' : 'left'} />

          {/* 极简轻盈浮卡：只呈现口播提到的“常用顺手 vs 银行/工具翻页”，严禁画假手机压真手机 */}
          <div
            style={
              portrait
                ? {
                    position: 'absolute',
                    left: 64,
                    width: 868,
                    top: 196,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 14,
                  }
                : {
                    position: 'absolute',
                    left: 84,
                    top: 150,
                    width: 560,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 20,
                  }
            }
          >
            {/* 常用顺手小条 */}
            <div
              style={{
                ...commonPop,
                background: 'rgba(255, 255, 255, 0.94)',
                border: '1.5px solid rgba(15, 23, 42, 0.08)',
                boxShadow: V3_COLORS.shadowMd,
                borderRadius: 22,
                padding: portrait ? '16px 22px' : '18px 24px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                opacity: t >= timing.tRareApps ? 0.42 : commonPop.opacity,
              }}
            >
              <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
                <IOSAppIcon kind="chat" bg="#22C55E" size={44} />
                <IOSAppIcon kind="message" bg="#0EA5E9" size={44} />
                <IOSAppIcon kind="xhs" bg="#EF4444" size={44} />
                <div style={{marginLeft: 4}}>
                  <div style={{fontSize: portrait ? 24 : 22, fontWeight: 800, color: V3_COLORS.ink}}>
                    微信 · QQ · 小红书
                  </div>
                  <div style={{fontSize: portrait ? 18 : 17, fontWeight: 600, color: V3_COLORS.green}}>
                    常用顺手就能找着
                  </div>
                </div>
              </div>
              <span
                style={{
                  padding: '6px 14px',
                  borderRadius: 999,
                  background: V3_COLORS.greenSoft,
                  color: V3_COLORS.green,
                  fontSize: 18,
                  fontWeight: 800,
                }}
              >
                第 1 页
              </span>
            </div>

            {/* 不太常用：银行 App、工具软件翻好几页 */}
            <div
              style={{
                ...rarePop,
                background: 'rgba(255, 255, 255, 0.96)',
                border: `1.8px solid ${V3_COLORS.orangeBorder}`,
                boxShadow: V3_COLORS.shadowMd,
                borderRadius: 22,
                padding: portrait ? '16px 22px' : '18px 24px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
                <IOSAppIcon kind="bank" bg="#0284C7" size={44} />
                <IOSAppIcon kind="wrench" bg="#64748B" size={44} />
                <div style={{marginLeft: 4}}>
                  <div style={{fontSize: portrait ? 24 : 22, fontWeight: 800, color: V3_COLORS.ink}}>
                    银行 App · 工具软件
                  </div>
                  <div style={{fontSize: portrait ? 18 : 17, fontWeight: 700, color: V3_COLORS.orange}}>
                    得翻好几页，不好找
                  </div>
                </div>
              </div>
              <div style={{display: 'flex', alignItems: 'center', gap: 7}}>
                {[0, 1, 2, 3, 4, 5].map((d) => (
                  <span
                    key={d}
                    style={{
                      width: d === activePageDot ? 18 : 8,
                      height: 8,
                      borderRadius: 999,
                      background: d === activePageDot ? V3_COLORS.orange : '#CBD5E1',
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        </>
      ) : (
        <Sequence from={searchCutFrame} durationInFrames={durationInFrames - searchCutFrame}>
          {/* 纯净实拍：真人拇指下拉 Spotlight 搜索框，画面零多余卡片遮挡，零循环 */}
          <LiveBgVideo
            src={media.searchVideo}
            videoFrames={media.searchFrames}
            durationInFrames={durationInFrames - searchCutFrame}
            startFromFrame={24}
          />
          <SoftVeil mode="bottom-subtle" />
        </Sequence>
      )}

      <SubtitleBarV3 cues={cues} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   SEGMENT 02 — 电脑操控 + iPhone 镜像实拍 → 干净暖白纸底：运动(bebird) & 家居(韶音) 聚光错放演示
   ============================================================================ */
const SPORT_ITEMS: {kind: V3GlyphKind; bg: string; label: string; odd?: boolean}[] = [
  {kind: 'run', bg: '#22C55E', label: '跑步'},
  {kind: 'heart', bg: '#EF4444', label: '心率'},
  {kind: 'steps', bg: '#10B981', label: '步数'},
  {kind: 'bike', bg: '#0EA5E9', label: '骑行'},
  {kind: 'bebird', bg: '#EA580C', label: 'bebird', odd: true},
  {kind: 'yoga', bg: '#8B5CF6', label: '训练'},
  {kind: 'scale', bg: '#3B82F6', label: '体脂'},
  {kind: 'water', bg: '#06B6D4', label: '饮水'},
  {kind: 'sleep', bg: '#6366F1', label: '睡眠'},
];

const HOME_ITEMS: {kind: V3GlyphKind; bg: string; label: string; odd?: boolean}[] = [
  {kind: 'lamp', bg: '#F59E0B', label: '灯光'},
  {kind: 'ac', bg: '#0EA5E9', label: '空调'},
  {kind: 'lock', bg: '#475569', label: '门锁'},
  {kind: 'vacuum', bg: '#14B8A6', label: '扫地机'},
  {kind: 'shokz', bg: '#EA580C', label: '韶音', odd: true},
  {kind: 'curtain', bg: '#6366F1', label: '窗帘'},
  {kind: 'plug', bg: '#10B981', label: '插座'},
  {kind: 'cam_home', bg: '#3B82F6', label: '看护'},
  {kind: 'thermo', bg: '#F97316', label: '温湿度'},
];

const MisplacedFolderCard: React.FC<{
  title: string;
  items: {kind: V3GlyphKind; bg: string; label: string; odd?: boolean}[];
  callout: string;
  active: boolean;
  dimmed: boolean;
  highlightProgress: number;
  compact: boolean;
}> = ({title, items, callout, active, dimmed, highlightProgress, compact}) => {
  const iconSize = compact ? 68 : 78;
  const ringScale = interpolate(highlightProgress, [0, 1], [1.22, 1], {
    easing: Easing.out(Easing.back(1.6)),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return (
    <div
      style={{
        width: compact ? 412 : 520,
        background: 'rgba(255, 255, 255, 0.96)',
        borderRadius: 34,
        padding: compact ? '26px 26px 24px' : '30px 34px 28px',
        boxSizing: 'border-box',
        border: active
          ? `2.5px solid ${V3_COLORS.orangeBorder}`
          : '1.5px solid rgba(15, 23, 42, 0.08)',
        boxShadow: active ? V3_COLORS.shadowLg : V3_COLORS.shadowMd,
        opacity: dimmed ? 0.30 : 1,
        transform: active ? 'scale(1.02)' : 'scale(0.97)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: compact ? 18 : 22,
      }}
    >
      {/* iOS Folder Title */}
      <div
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <span style={{fontSize: compact ? 32 : 34, fontWeight: 800, color: V3_COLORS.ink}}>
          「{title}」文件夹
        </span>
        {highlightProgress > 0.05 ? (
          <span
            style={{
              padding: '6px 14px',
              borderRadius: 999,
              background: V3_COLORS.orangeSoft,
              border: `1.5px solid ${V3_COLORS.orangeBorder}`,
              color: V3_COLORS.orange,
              fontSize: compact ? 20 : 21,
              fontWeight: 800,
              opacity: highlightProgress,
            }}
          >
            {callout}
          </span>
        ) : null}
      </div>

      {/* 3x3 iOS Folder Grid */}
      <div
        style={{
          width: '100%',
          borderRadius: 26,
          background: '#F4F6FA',
          border: '1px solid rgba(15, 23, 42, 0.06)',
          padding: compact ? '22px 18px' : '26px 24px',
          boxSizing: 'border-box',
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          rowGap: compact ? 18 : 22,
          columnGap: compact ? 12 : 16,
          justifyItems: 'center',
        }}
      >
        {items.map((it) => {
          const isOdd = Boolean(it.odd && highlightProgress > 0.05);
          return (
            <div
              key={it.label}
              style={{
                position: 'relative',
                transform: isOdd ? `scale(${ringScale.toFixed(3)})` : undefined,
              }}
            >
              <IOSAppIcon
                kind={it.kind}
                bg={it.bg}
                label={it.label}
                size={iconSize}
                labelSize={compact ? 18 : 19}
                highlight={isOdd ? 'orange' : 'none'}
                dimmed={Boolean(!it.odd && highlightProgress > 0.4)}
                badgeText={isOdd ? '？' : undefined}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
};

const Scene02MirrorAndFail: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: AppleV3Media;
  timing: V3TimingAnchors['p2'];
  cues: V3SubtitleCue[];
}> = ({portrait, durationInFrames, media, timing, cues}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const promptCutFrame = Math.min(
    durationInFrames - 60,
    Math.max(30, Math.round(timing.tPromptCut * fps)),
  );
  const weirdCutFrame = Math.min(
    durationInFrames - 30,
    Math.max(promptCutFrame + 30, Math.round(timing.tWeirdCut * fps)),
  );
  const isPromptPart = frame >= promptCutFrame && frame < weirdCutFrame;
  const isWeirdPart = frame >= weirdCutFrame;

  const mirrorPop = useSpringPop(frame, fps, timing.tMirror, 14);
  const promptCardPop = useSpringPop(frame, fps, timing.tPromptCard, 14);
  const freePlayProg = interpolate(t, [timing.tFreePlay, timing.tFreePlay + 0.45], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const pulseDotIdx = Math.floor(t * 3) % 3;

  const bebirdHl = interpolate(t, [timing.tBebird - 0.15, timing.tBebird + 0.35], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const shokzHl = interpolate(t, [timing.tShokz - 0.15, timing.tShokz + 0.35], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const shokzFocused = t >= timing.tShokz - 0.12;
  const bebirdFocused = t >= timing.tBebird - 0.15 && !shokzFocused;

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS}}>
      {!isWeirdPart && !isPromptPart ? (
        <>
          {/* P2a (0.00–6.00s): 实拍亮屏 MacBook 展示苹果自带 iPhone 镜像，恰好满播 1 次零循环 */}
          <Sequence from={0} durationInFrames={promptCutFrame}>
            <LiveBgVideo
              src={media.c05aVideo}
              videoFrames={media.c05aFrames}
              durationInFrames={promptCutFrame}
            />
          </Sequence>
          <SoftVeil mode={portrait ? 'top' : 'left'} />

          {/* 轻盈极简概念连接浮条（绝不遮挡 Mac 屏幕、绝无左上角 AI 汇报小标签） */}
          <div
            style={
              portrait
                ? {
                    position: 'absolute',
                    left: 64,
                    width: 868,
                    top: 204,
                    display: 'flex',
                    justifyContent: 'center',
                  }
                : {
                    position: 'absolute',
                    left: 84,
                    top: 150,
                  }
            }
          >
            <div
              style={{
                ...mirrorPop,
                background: 'rgba(255, 255, 255, 0.95)',
                border: `1.8px solid ${V3_COLORS.blueBorder}`,
                boxShadow: V3_COLORS.shadowMd,
                borderRadius: 24,
                padding: portrait ? '18px 28px' : '18px 30px',
                display: 'flex',
                alignItems: 'center',
                gap: 18,
              }}
            >
              <span
                style={{
                  padding: '8px 18px',
                  borderRadius: 14,
                  background: V3_COLORS.blueSoft,
                  color: V3_COLORS.blue,
                  fontSize: portrait ? 26 : 24,
                  fontWeight: 800,
                }}
              >
                AI 电脑操控
              </span>
              <span style={{fontSize: 28, fontWeight: 800, color: V3_COLORS.muted}}>×</span>
              <span
                style={{
                  padding: '8px 18px',
                  borderRadius: 14,
                  background: '#F3F4F6',
                  color: V3_COLORS.ink,
                  fontSize: portrait ? 26 : 24,
                  fontWeight: 800,
                }}
              >
                iPhone 镜像
              </span>
            </div>
          </div>
        </>
      ) : isPromptPart ? (
        <>
          {/* P2b (6.00–13.52s): 新机位 8s MacBook 键盘输入随口指令 + 镜像图标重排实拍，零循环 */}
          <Sequence from={promptCutFrame} durationInFrames={weirdCutFrame - promptCutFrame}>
            <LiveBgVideo
              src={media.p2bPromptVideo}
              videoFrames={media.p2bPromptFrames}
              durationInFrames={weirdCutFrame - promptCutFrame}
            />
          </Sequence>
          <SoftVeil mode={portrait ? 'top' : 'left'} />

          {/* 极简轻盈口语指令小浮卡（严禁左上角 AI 汇报小标签），随口播推进，横屏严控宽度在笔记本左侧不压屏 */}
          <div
            style={
              portrait
                ? {
                    position: 'absolute',
                    left: 64,
                    width: 868,
                    top: 204,
                    display: 'flex',
                    justifyContent: 'center',
                  }
                : {
                    position: 'absolute',
                    left: 48,
                    top: 136,
                    width: 404,
                  }
            }
          >
            <div
              style={{
                ...promptCardPop,
                width: portrait ? 780 : 404,
                background: 'rgba(255, 255, 255, 0.96)',
                border: '1.5px solid rgba(15, 23, 42, 0.08)',
                boxShadow: V3_COLORS.shadowMd,
                borderRadius: 24,
                padding: portrait ? '20px 26px' : '20px 22px',
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
              }}
            >
              <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
                <span
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 13,
                    background: V3_COLORS.blueSoft,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <V3GlyphSvg kind="message" size={21} color={V3_COLORS.blue} />
                </span>
                <div style={{fontSize: portrait ? 26 : 22, fontWeight: 800, color: V3_COLORS.ink, lineHeight: 1.38}}>
                  {portrait ? (
                    '“帮我把手机里的 App 重新归归类”'
                  ) : (
                    <>
                      “帮我把手机里的 App
                      <br />
                      重新归归类”
                    </>
                  )}
                </div>
              </div>

              {freePlayProg > 0.02 ? (
                <div
                  style={{
                    opacity: freePlayProg,
                    transform: `translateY(${((1 - freePlayProg) * 10).toFixed(1)}px)`,
                    borderTop: '1px solid rgba(15, 23, 42, 0.07)',
                    paddingTop: 12,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <span style={{fontSize: portrait ? 21 : 19, fontWeight: 700, color: V3_COLORS.blue}}>
                    {portrait ? '没写死规则 · 让它自由发挥试试' : '没写死规则 · 自由发挥试试'}
                  </span>
                  <div style={{display: 'flex', alignItems: 'center', gap: 6}}>
                    {[0, 1, 2].map((d) => (
                      <span
                        key={d}
                        style={{
                          width: 9,
                          height: 9,
                          borderRadius: 999,
                          background: d === pulseDotIdx ? V3_COLORS.blue : '#CBD5E1',
                        }}
                      />
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </>
      ) : (
        /* 干净暖白纸底：聚焦呈现两个离谱错放细节（无双机重叠、聚光灯淡化非焦点） */
        <AbsoluteFill>
          <EditorialPaperBg />
          {portrait ? (
            /* 竖屏：安全区内依次呈现聚焦大文件夹卡片（先「运动·bebird」，后无缝切换/上移聚光「家居·韶音」） */
            <div
              style={{
                position: 'absolute',
                left: 64,
                width: 868,
                top: 200,
                bottom: 580,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 24,
              }}
            >
              <div
                style={{
                  width: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 26,
                }}
              >
                {!shokzFocused ? (
                  <MisplacedFolderCard
                    title="运动"
                    items={SPORT_ITEMS}
                    callout="掏耳朵 → 运动？"
                    active={bebirdFocused || !shokzFocused}
                    dimmed={false}
                    highlightProgress={bebirdHl}
                    compact={false}
                  />
                ) : (
                  <>
                    {/* 顶部精简前一条错放对比提示，主视觉聚光「家居·韶音」 */}
                    <div
                      style={{
                        width: 520,
                        background: 'rgba(255, 255, 255, 0.86)',
                        border: '1.5px solid rgba(15, 23, 42, 0.08)',
                        borderRadius: 20,
                        padding: '14px 24px',
                        boxSizing: 'border-box',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        opacity: 0.52,
                      }}
                    >
                      <span style={{fontSize: 23, fontWeight: 700, color: V3_COLORS.ink}}>
                        「运动」文件夹
                      </span>
                      <span style={{fontSize: 21, fontWeight: 800, color: V3_COLORS.orange}}>
                        bebird（掏耳朵）？
                      </span>
                    </div>
                    <MisplacedFolderCard
                      title="家居"
                      items={HOME_ITEMS}
                      callout="耳机软件 → 家居？"
                      active
                      dimmed={false}
                      highlightProgress={shokzHl}
                      compact={false}
                    />
                  </>
                )}
              </div>
            </div>
          ) : (
            /* 横屏 16:9：左右并排两张精致文件夹卡片 + 焦点聚光灯切换 */
            <div
              style={{
                position: 'absolute',
                left: 110,
                right: 110,
                top: 90,
                bottom: 140,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 64,
              }}
            >
              <MisplacedFolderCard
                title="运动"
                items={SPORT_ITEMS}
                callout="掏耳朵 → 运动？"
                active={bebirdFocused}
                dimmed={shokzFocused}
                highlightProgress={bebirdHl}
                compact={false}
              />
              <MisplacedFolderCard
                title="家居"
                items={HOME_ITEMS}
                callout="耳机软件 → 家居？"
                active={shokzFocused}
                dimmed={bebirdFocused && !shokzFocused}
                highlightProgress={shokzHl}
                compact={false}
              />
            </div>
          )}
        </AbsoluteFill>
      )}

      <SubtitleBarV3 cues={cues} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   SEGMENT 03 — 屏幕使用时间实拍+浮卡 → 干净暖白纸底：真机 1:2.17 修长单页演示 + 左撇子热区 + 文件夹内外页
   ============================================================================ */
const FOLDERS_8: {label: string; colors: string[]}[] = [
  {label: '金融', colors: ['#0284C7', '#10B981', '#2563EB', '#F59E0B', '#0EA5E9', '#16A34A', '#3B82F6', '#6366F1', '#0891B2']},
  {label: '工具', colors: ['#64748B', '#475569', '#0EA5E9', '#334155', '#6366F1', '#14B8A6', '#0284C7', '#94A3B8', '#3B82F6']},
  {label: '办公', colors: ['#2563EB', '#3B82F6', '#0EA5E9', '#6366F1', '#0284C7', '#1D4ED8', '#14B8A6', '#475569', '#0369A1']},
  {label: '影音', colors: ['#EC4899', '#EF4444', '#8B5CF6', '#F43F5E', '#A855F7', '#F97316', '#E11D48', '#6366F1', '#FB7185']},
  {label: '出行', colors: ['#10B981', '#0EA5E9', '#3B82F6', '#22C55E', '#06B6D4', '#0284C7', '#14B8A6', '#2563EB', '#34D399']},
  {label: '购物', colors: ['#F97316', '#EF4444', '#FB923C', '#F43F5E', '#EA580C', '#EC4899', '#F59E0B', '#E11D48', '#FB7185']},
  {label: '阅读', colors: ['#F59E0B', '#EA580C', '#D97706', '#0EA5E9', '#6366F1', '#F97316', '#3B82F6', '#64748B', '#10B981']},
  {label: '生活', colors: ['#22C55E', '#14B8A6', '#06B6D4', '#F59E0B', '#10B981', '#0EA5E9', '#84CC16', '#3B82F6', '#34D399']},
];

// Bottom 2 rows (8 everyday apps) — Left-handed ergonomics: most frequent clustered bottom-left!
const BOTTOM_8_APPS: {kind: V3GlyphKind; bg: string; label: string; leftHot?: boolean}[] = [
  {kind: 'xhs', bg: '#EF4444', label: '小红书', leftHot: true},
  {kind: 'map', bg: '#3B82F6', label: '地图', leftHot: true},
  {kind: 'camera', bg: '#64748B', label: '相机'},
  {kind: 'mail', bg: '#0EA5E9', label: '邮件'},
  {kind: 'wallet', bg: '#0284C7', label: '支付', leftHot: true},
  {kind: 'calendar', bg: '#F43F5E', label: '日历', leftHot: true},
  {kind: 'music', bg: '#EC4899', label: '音乐', leftHot: true},
  {kind: 'note', bg: '#F59E0B', label: '笔记'},
];

const DOCK_4_APPS: {kind: V3GlyphKind; bg: string; label: string; leftHot?: boolean}[] = [
  {kind: 'phone', bg: '#22C55E', label: '电话', leftHot: true},
  {kind: 'chat', bg: '#16A34A', label: '微信', leftHot: true},
  {kind: 'safari', bg: '#0EA5E9', label: 'Safari', leftHot: true},
  {kind: 'message', bg: '#34C759', label: '信息'},
];

/* Sleek Stacked Top Widget (Weather <-> Notes smooth slide flip) */
const IOSStackedWidget: React.FC<{
  flipProgress: number; // 0 = Weather, 1 = Notes
  highlight: boolean;
  dimmed: boolean;
  compact: boolean;
}> = ({flipProgress, highlight, dimmed, compact}) => {
  const h = compact ? 116 : 124;
  return (
    <div
      style={{
        width: '100%',
        height: h,
        borderRadius: 22,
        position: 'relative',
        overflow: 'hidden',
        opacity: dimmed ? 0.25 : 1,
        border: highlight ? `2.5px solid ${V3_COLORS.blue}` : '1px solid rgba(255,255,255,0.65)',
        boxShadow: highlight
          ? '0 0 0 6px rgba(0, 113, 227, 0.18), 0 10px 24px rgba(15, 23, 42, 0.14)'
          : '0 8px 20px rgba(15, 23, 42, 0.10)',
      }}
    >
      {/* Card 1: Weather */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'linear-gradient(140deg, #3898F8 0%, #63B3FF 58%, #9BD2FF 100%)',
          padding: '14px 18px',
          boxSizing: 'border-box',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          color: '#FFFFFF',
          transform: `translateY(${(-flipProgress * h).toFixed(1)}px)`,
          opacity: 1 - flipProgress * 0.4,
        }}
      >
        <div>
          <div style={{fontSize: 13, fontWeight: 700, opacity: 0.92}}>天气 · 晴</div>
          <div style={{fontSize: 38, fontWeight: 700, lineHeight: 1.05, marginTop: 2}}>22°</div>
          <div style={{fontSize: 12, fontWeight: 600, opacity: 0.9, marginTop: 2}}>空气优 · 微风</div>
        </div>
        <div
          style={{
            width: 52,
            height: 52,
            borderRadius: 999,
            background: 'radial-gradient(circle, #FFF3B0 0%, #FACC15 62%, #F59E0B 100%)',
            boxShadow: '0 0 22px rgba(250, 204, 21, 0.7)',
            marginRight: 16,
          }}
        />
      </div>

      {/* Card 2: Apple Notes */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: '#FFFFFF',
          display: 'flex',
          flexDirection: 'column',
          transform: `translateY(${((1 - flipProgress) * h).toFixed(1)}px)`,
        }}
      >
        <div
          style={{
            height: 30,
            background: 'linear-gradient(90deg, #FBBF24 0%, #F59E0B 100%)',
            padding: '0 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            color: '#FFFFFF',
            fontSize: 13,
            fontWeight: 800,
          }}
        >
          <span>备忘录</span>
          <span style={{opacity: 0.9}}>今日清单</span>
        </div>
        <div
          style={{
            flex: 1,
            padding: '10px 16px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 7,
          }}
        >
          <div style={{display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, fontWeight: 700, color: V3_COLORS.ink}}>
            <span style={{width: 8, height: 8, borderRadius: 999, background: '#22C55E'}} />
            <span>按屏幕时间重排桌面</span>
          </div>
          <div style={{display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, fontWeight: 700, color: V3_COLORS.inkSoft}}>
            <span style={{width: 8, height: 8, borderRadius: 999, background: '#0071E3'}} />
            <span>常用全放左下方</span>
          </div>
        </div>
      </div>

      {/* Right-edge Smart Stack Indicator Dots */}
      <div
        style={{
          position: 'absolute',
          right: 8,
          top: '50%',
          transform: 'translateY(-50%)',
          display: 'flex',
          flexDirection: 'column',
          gap: 5,
          zIndex: 4,
        }}
      >
        <span
          style={{
            width: 5,
            height: 5,
            borderRadius: 999,
            background: flipProgress < 0.5 ? '#FFFFFF' : 'rgba(15,23,42,0.22)',
          }}
        />
        <span
          style={{
            width: 5,
            height: 5,
            borderRadius: 999,
            background: flipProgress >= 0.5 ? '#F59E0B' : 'rgba(255,255,255,0.52)',
          }}
        />
      </div>
    </div>
  );
};

/* Folder Page 1 (常用) vs Page 2 (不常用) crisp visual card */
const FolderInnerPagesView: React.FC<{
  swipeProgress: number; // 0 = Page 1, 1 = Page 2
  portrait: boolean;
}> = ({swipeProgress, portrait}) => {
  const page1Icons: {kind: V3GlyphKind; bg: string; label: string}[] = [
    {kind: 'bank', bg: '#0284C7', label: '常用银行'},
    {kind: 'wallet', bg: '#10B981', label: '记账'},
    {kind: 'calc', bg: '#475569', label: '计算器'},
    {kind: 'wrench', bg: '#3B82F6', label: '扫描'},
    {kind: 'cloud', bg: '#0EA5E9', label: '网盘'},
    {kind: 'clock', bg: '#6366F1', label: '番茄钟'},
    {kind: 'book', bg: '#F59E0B', label: '词典'},
    {kind: 'search', bg: '#14B8A6', label: '快递'},
    {kind: 'bag', bg: '#EC4899', label: '会员卡'},
  ];
  const page2Icons: {kind: V3GlyphKind; bg: string; label: string}[] = [
    {kind: 'gear', bg: '#94A3B8', label: '低频工具'},
    {kind: 'bank', bg: '#94A3B8', label: '备用卡'},
    {kind: 'cloud', bg: '#94A3B8', label: '旧备份'},
    {kind: 'wrench', bg: '#94A3B8', label: '测速'},
    {kind: 'book', bg: '#94A3B8', label: '说明书'},
    {kind: 'calendar', bg: '#94A3B8', label: '年历'},
  ];

  const renderPage = (
    title: string,
    tag: string,
    tagColor: string,
    tagBg: string,
    items: {kind: V3GlyphKind; bg: string; label: string}[],
    active: boolean,
    mutedIcons: boolean,
  ) => (
    <div
      style={{
        width: portrait ? 490 : 480,
        background: 'rgba(255, 255, 255, 0.96)',
        borderRadius: 32,
        padding: '26px 28px',
        boxSizing: 'border-box',
        border: active ? `2.5px solid ${tagColor}` : '1.5px solid rgba(15, 23, 42, 0.08)',
        boxShadow: active ? V3_COLORS.shadowLg : V3_COLORS.shadowMd,
        opacity: active ? 1 : 0.36,
        transform: active ? 'scale(1.02)' : 'scale(0.96)',
        display: 'flex',
        flexDirection: 'column',
        gap: 18,
      }}
    >
      <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
        <span style={{fontSize: 30, fontWeight: 800, color: V3_COLORS.ink}}>{title}</span>
        <span
          style={{
            padding: '6px 15px',
            borderRadius: 999,
            background: tagBg,
            color: tagColor,
            fontSize: 20,
            fontWeight: 800,
          }}
        >
          {tag}
        </span>
      </div>
      <div
        style={{
          borderRadius: 24,
          background: '#F4F6FA',
          padding: '20px 18px',
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          rowGap: 18,
          columnGap: 12,
          justifyItems: 'center',
          minHeight: 332,
          alignContent: 'start',
        }}
      >
        {items.map((it) => (
          <IOSAppIcon
            key={it.label}
            kind={it.kind}
            bg={it.bg}
            label={it.label}
            size={66}
            labelSize={17}
            dimmed={mutedIcons}
          />
        ))}
      </div>
      <div style={{display: 'flex', justifyContent: 'center', gap: 10}}>
        <span
          style={{
            width: title.includes('第 1 页') ? 22 : 9,
            height: 9,
            borderRadius: 999,
            background: title.includes('第 1 页') ? V3_COLORS.blue : '#CBD5E1',
          }}
        />
        <span
          style={{
            width: title.includes('第 2 页') ? 22 : 9,
            height: 9,
            borderRadius: 999,
            background: title.includes('第 2 页') ? V3_COLORS.muted : '#CBD5E1',
          }}
        />
      </div>
    </div>
  );

  const onPage2 = swipeProgress > 0.45;
  if (portrait) {
    // 竖屏单张清晰放大文件夹滑页演示（不拥挤、手机端超大字号）
    return (
      <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22}}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            background: 'rgba(255,255,255,0.95)',
            border: '1.5px solid rgba(15,23,42,0.08)',
            boxShadow: V3_COLORS.shadowMd,
            borderRadius: 999,
            padding: '10px 22px',
          }}
        >
          <span
            style={{
              padding: '6px 16px',
              borderRadius: 999,
              background: !onPage2 ? V3_COLORS.blue : 'transparent',
              color: !onPage2 ? '#FFFFFF' : V3_COLORS.muted,
              fontSize: 22,
              fontWeight: 800,
            }}
          >
            第 1 页 · 常用
          </span>
          <span style={{color: '#CBD5E1', fontWeight: 800}}>→</span>
          <span
            style={{
              padding: '6px 16px',
              borderRadius: 999,
              background: onPage2 ? '#4B5563' : 'transparent',
              color: onPage2 ? '#FFFFFF' : V3_COLORS.muted,
              fontSize: 22,
              fontWeight: 800,
            }}
          >
            后面 · 不常用
          </span>
        </div>
        {!onPage2
          ? renderPage('文件夹 · 第 1 页', '高频常用', V3_COLORS.blue, V3_COLORS.blueSoft, page1Icons, true, false)
          : renderPage('文件夹 · 第 2 页', '低频后置', '#4B5563', '#F3F4F6', page2Icons, true, true)}
      </div>
    );
  }

  return (
    <div style={{display: 'flex', alignItems: 'center', gap: 52}}>
      {renderPage('文件夹 · 第 1 页', '高频常用', V3_COLORS.blue, V3_COLORS.blueSoft, page1Icons, !onPage2, false)}
      <div style={{fontSize: 42, fontWeight: 800, color: '#94A3B8'}}>→</div>
      {renderPage('文件夹 · 第 2 页', '低频后置', '#4B5563', '#F3F4F6', page2Icons, onPage2, false)}
    </div>
  );
};

const Scene03ScreenTimeAndLayout: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: AppleV3Media;
  timing: V3TimingAnchors['p3'];
  cues: V3SubtitleCue[];
}> = ({portrait, durationInFrames, media, timing, cues}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const dataBridgeCutFrame = Math.min(
    durationInFrames - 90,
    Math.max(30, Math.round(timing.tDataBridgeCut * fps)),
  );
  const phoneCutFrame = Math.min(
    durationInFrames - 60,
    Math.max(dataBridgeCutFrame + 20, Math.round(timing.tPhoneDemoCut * fps)),
  );
  const folderPagesFrame = Math.min(durationInFrames - 20, Math.max(phoneCutFrame + 30, Math.round(timing.tFolderPages * fps)));

  const isScreenTimePart = frame < dataBridgeCutFrame;
  const isDataBridgePart = frame >= dataBridgeCutFrame && frame < phoneCutFrame;
  const isPhoneDemoPart = frame >= phoneCutFrame && frame < folderPagesFrame;
  const isFolderPagesPart = frame >= folderPagesFrame;

  // Screen Time animations
  const barProg = interpolate(t, [timing.tDurationBar, timing.tDurationBar + 0.85], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const pickupProg = interpolate(t, [timing.tFirstPickup, timing.tFirstPickup + 0.65], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const bridgeEnterProg = interpolate(t, [timing.tDataBridgeCut, timing.tDataBridgeCut + 0.32], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const readInProg = interpolate(t, [timing.tReadIn, timing.tPhoneDemoCut - 0.15], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Single 1:2.17 iPhone state machine (strictly synchronized to spoken zones!)
  type FocusZone = 'dock' | 'bottom8' | 'topStack' | 'folders' | 'leftHand';
  let zone: FocusZone = 'dock';
  if (t >= timing.tLeftHand - 0.12) {
    zone = 'leftHand';
  } else if (t >= timing.tFolders - 0.12) {
    zone = 'folders';
  } else if (t >= timing.tTopStack - 0.12) {
    zone = 'topStack';
  } else if (t >= timing.tBottom8 - 0.12) {
    zone = 'bottom8';
  } else {
    zone = 'dock';
  }

  const stackFlip = interpolate(t, [timing.tStackFlip - 0.1, timing.tStackFlip + 0.55], [0, 1], {
    easing: Easing.inOut(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const leftArcProg = interpolate(t, [timing.tLeftHand - 0.1, timing.tLeftHand + 0.75], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const folderSwipeProg = interpolate(t, [timing.tFolderSwipe - 0.15, timing.tFolderSwipe + 0.45], [0, 1], {
    easing: Easing.inOut(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // True 1:2.17 slim iPhone width (auto height = Math.round(width * 2.17))
  // Portrait: 382 x 829 (W/H = 0.4608) fits cleanly inside XHS safe zone with huge air!
  // Landscape: 382 x 829 (W/H = 0.4608) sits cleanly beside step callouts!
  const phoneW = portrait ? 382 : 382;
  const phoneH = Math.round(phoneW * 2.17);

  const stepMeta: Record<FocusZone, {title: string; desc: string; accent: string}> = {
    dock: {title: '最底栏 4 格', desc: '电话、微信等最高频', accent: V3_COLORS.blue},
    bottom8: {title: '最下面两行 8 格', desc: '平时常用的 8 个 App', accent: V3_COLORS.blue},
    topStack: {title: '顶部叠放小组件', desc: '天气 / 备忘录滑动切换', accent: '#0284C7'},
    folders: {title: '其余按分类装文件夹', desc: '全部收进单页不翻页', accent: V3_COLORS.blue},
    leftHand: {title: '左撇子专属热区', desc: '常用全靠左下方，左手拇指一按就到', accent: V3_COLORS.orange},
  };

  const renderIPhoneScreenContent = () => {
    const iconSz = 56;
    const dockSz = 56;
    const isLH = zone === 'leftHand';

    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          padding: '10px 18px 12px',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          position: 'relative',
        }}
      >
        {/* 1. Top Stacked Widget (Weather <-> Notes) */}
        <IOSStackedWidget
          flipProgress={zone === 'topStack' ? stackFlip : 0}
          highlight={zone === 'topStack'}
          dimmed={zone !== 'topStack' && !isLH ? true : isLH}
          compact
        />

        {/* 2. Middle 2 rows of 8 Frosted Folders */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            rowGap: 14,
            columnGap: 10,
            justifyItems: 'center',
            padding: '6px 0',
          }}
        >
          {FOLDERS_8.map((f) => (
            <IOSFolderMini
              key={f.label}
              label={f.label}
              colors={f.colors}
              size={iconSz}
              labelSize={11.5}
              highlight={zone === 'folders'}
              dimmed={zone !== 'folders'}
            />
          ))}
        </div>

        {/* 3. Lower 2 rows: 8 Everyday Apps */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            rowGap: 14,
            columnGap: 10,
            justifyItems: 'center',
            padding: '4px 0',
            position: 'relative',
            zIndex: 4,
          }}
        >
          {BOTTOM_8_APPS.map((app) => {
            const hotLeft = isLH && Boolean(app.leftHot);
            return (
              <IOSAppIcon
                key={app.label}
                kind={app.kind}
                bg={app.bg}
                label={app.label}
                size={iconSz}
                labelSize={11.5}
                highlight={hotLeft ? 'orange' : zone === 'bottom8' ? 'blue' : 'none'}
                dimmed={isLH ? !app.leftHot : zone !== 'bottom8'}
              />
            );
          })}
        </div>

        {/* 4. Bottom Frosted Dock (4 Most Frequent) */}
        <div
          style={{
            borderRadius: 24,
            background:
              zone === 'dock'
                ? 'rgba(255, 255, 255, 0.90)'
                : 'rgba(255, 255, 255, 0.72)',
            border:
              zone === 'dock'
                ? `2px solid ${V3_COLORS.blue}`
                : '1px solid rgba(255, 255, 255, 0.90)',
            boxShadow:
              zone === 'dock'
                ? '0 0 0 6px rgba(0, 113, 227, 0.16), 0 8px 20px rgba(15, 23, 42, 0.10)'
                : '0 6px 16px rgba(15, 23, 42, 0.08)',
            padding: '10px 12px',
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            justifyItems: 'center',
            position: 'relative',
            zIndex: 4,
          }}
        >
          {DOCK_4_APPS.map((app) => {
            const hotLeft = isLH && Boolean(app.leftHot);
            return (
              <IOSAppIcon
                key={app.label}
                kind={app.kind}
                bg={app.bg}
                size={dockSz}
                highlight={hotLeft ? 'orange' : zone === 'dock' ? 'blue' : 'none'}
                dimmed={isLH ? !app.leftHot : zone !== 'dock'}
              />
            );
          })}
        </div>

        {/* Left-Handed Bottom-Left Ergonomic Thumb Reach Arc (SVG inside screen!) */}
        {isLH && leftArcProg > 0.01 ? (
          <svg
            width="100%"
            height="100%"
            viewBox="0 0 360 720"
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              zIndex: 3,
              opacity: leftArcProg,
            }}
          >
            <defs>
              <radialGradient id="lh-heat" cx="0%" cy="100%" r="92%">
                <stop offset="0%" stopColor="#EA580C" stopOpacity="0.32" />
                <stop offset="62%" stopColor="#F97316" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#F97316" stopOpacity="0" />
              </radialGradient>
            </defs>
            {/* Warm ergonomic left-thumb sweep arc originating from bottom-left */}
            <path
              d="M 0 720 L 0 400 A 305 305 0 0 1 305 720 Z"
              fill="url(#lh-heat)"
            />
            <path
              d="M 0 405 A 300 300 0 0 1 298 720"
              fill="none"
              stroke="#EA580C"
              strokeWidth="3.5"
              strokeDasharray="10 7"
              strokeOpacity="0.88"
            />
          </svg>
        ) : null}
      </div>
    );
  };

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS}}>
      {isScreenTimePart ? (
        /* 3A (0.00–4.93s): 实拍阳光桌面冰拿铁 + 苹果屏幕使用时间轻盈浮卡（满播 1 次零循环） */
        <>
          <LiveBgVideo
            src={media.c03aVideo}
            videoFrames={media.c03aFrames}
            durationInFrames={dataBridgeCutFrame}
          />
          <SoftVeil mode={portrait ? 'top' : 'left'} />

          <div
            style={
              portrait
                ? {
                    position: 'absolute',
                    left: 64,
                    width: 868,
                    top: 204,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 18,
                  }
                : {
                    position: 'absolute',
                    left: 88,
                    top: 136,
                    width: 680,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 22,
                  }
            }
          >
            <div
              style={{
                background: 'rgba(255, 255, 255, 0.96)',
                border: '1.5px solid rgba(15, 23, 42, 0.08)',
                boxShadow: V3_COLORS.shadowLg,
                borderRadius: 28,
                padding: portrait ? '26px 28px' : '28px 32px',
                display: 'flex',
                flexDirection: 'column',
                gap: 20,
              }}
            >
              <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
                  <div
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: 12,
                      background: 'linear-gradient(145deg, #5856D6 0%, #0071E3 100%)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <V3GlyphSvg kind="clock" size={24} color="#FFFFFF" />
                  </div>
                  <span style={{fontSize: portrait ? 30 : 28, fontWeight: 800, color: V3_COLORS.ink}}>
                    屏幕使用时间
                  </span>
                </div>
                <span style={{fontSize: 20, fontWeight: 700, color: V3_COLORS.muted}}>iOS 原生数据</span>
              </div>

              {/* Metric 1: 每个软件用多久 */}
              <div style={{display: 'flex', flexDirection: 'column', gap: 10, opacity: 0.35 + 0.65 * barProg}}>
                <div style={{fontSize: 21, fontWeight: 800, color: V3_COLORS.blue}}>
                  1. 每个软件用多久
                </div>
                {[
                  {name: '微信', pct: 86, col: '#22C55E'},
                  {name: '小红书', pct: 64, col: '#EF4444'},
                  {name: 'Safari / 办公', pct: 46, col: '#0071E3'},
                ].map((row) => (
                  <div key={row.name} style={{display: 'flex', alignItems: 'center', gap: 14}}>
                    <span style={{width: 132, fontSize: 20, fontWeight: 700, color: V3_COLORS.ink}}>
                      {row.name}
                    </span>
                    <div
                      style={{
                        flex: 1,
                        height: 15,
                        borderRadius: 999,
                        background: '#EEF2F7',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: `${(row.pct * barProg).toFixed(1)}%`,
                          height: '100%',
                          borderRadius: 999,
                          background: row.col,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Metric 2: 解锁后最先点开谁 */}
              <div
                style={{
                  borderTop: '1px solid rgba(15, 23, 42, 0.08)',
                  paddingTop: 16,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                  opacity: pickupProg,
                  transform: `translateY(${((1 - pickupProg) * 14).toFixed(1)}px)`,
                }}
              >
                <div style={{fontSize: 21, fontWeight: 800, color: V3_COLORS.orange}}>
                  2. 解锁后最先点开谁
                </div>
                <div style={{display: 'flex', gap: 14, flexWrap: 'wrap'}}>
                  {[
                    {n: '电话', k: 'phone' as V3GlyphKind, bg: '#22C55E'},
                    {n: '微信', k: 'chat' as V3GlyphKind, bg: '#16A34A'},
                    {n: '小红书', k: 'xhs' as V3GlyphKind, bg: '#EF4444'},
                    {n: '支付', k: 'wallet' as V3GlyphKind, bg: '#0284C7'},
                  ].map((x, idx) => (
                    <div
                      key={x.n}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 9,
                        padding: '8px 14px',
                        borderRadius: 14,
                        background: '#F8FAFC',
                        border: '1px solid rgba(15, 23, 42, 0.07)',
                      }}
                    >
                      <span style={{fontSize: 17, fontWeight: 800, color: V3_COLORS.orange}}>#{idx + 1}</span>
                      <IOSAppIcon kind={x.k} bg={x.bg} size={30} />
                      <span style={{fontSize: 20, fontWeight: 700, color: V3_COLORS.ink}}>{x.n}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </>
      ) : isDataBridgePart ? (
        /* 3A-Bridge (4.93–7.52s): 暖白影棚背景「读入屏幕使用时间数据 → 准备重排」过渡动效，无缝衔接 7.52s 真机演示 */
        <AbsoluteFill>
          <EditorialPaperBg />
          <div
            style={
              portrait
                ? {
                    position: 'absolute',
                    left: 64,
                    width: 868,
                    top: 210,
                    bottom: 580,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 28,
                    opacity: bridgeEnterProg,
                    transform: `translateY(${((1 - bridgeEnterProg) * 16).toFixed(1)}px)`,
                  }
                : {
                    position: 'absolute',
                    left: 120,
                    right: 120,
                    top: 90,
                    bottom: 140,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 44,
                    opacity: bridgeEnterProg,
                    transform: `translateY(${((1 - bridgeEnterProg) * 14).toFixed(1)}px)`,
                  }
            }
          >
            {/* 来源卡：屏幕使用时间真实两项指标 */}
            <div
              style={{
                width: portrait ? 760 : 560,
                background: 'rgba(255, 255, 255, 0.96)',
                border: '1.5px solid rgba(15, 23, 42, 0.08)',
                boxShadow: V3_COLORS.shadowMd,
                borderRadius: 28,
                padding: portrait ? '26px 28px' : '30px 32px',
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                gap: 18,
              }}
            >
              <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 12,
                    background: 'linear-gradient(145deg, #5856D6 0%, #0071E3 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <V3GlyphSvg kind="clock" size={22} color="#FFFFFF" />
                </div>
                <span style={{fontSize: portrait ? 28 : 26, fontWeight: 800, color: V3_COLORS.ink}}>
                  屏幕使用时间数据
                </span>
              </div>

              <div style={{display: 'flex', flexDirection: 'column', gap: 10}}>
                <div style={{fontSize: 19, fontWeight: 800, color: V3_COLORS.blue}}>每个软件用多久</div>
                {[
                  {name: '微信', pct: 86, col: '#22C55E'},
                  {name: '小红书', pct: 64, col: '#EF4444'},
                  {name: 'Safari', pct: 46, col: '#0071E3'},
                ].map((row) => (
                  <div key={row.name} style={{display: 'flex', alignItems: 'center', gap: 12}}>
                    <span style={{width: 78, fontSize: 19, fontWeight: 700, color: V3_COLORS.ink}}>{row.name}</span>
                    <div style={{flex: 1, height: 13, borderRadius: 999, background: '#EEF2F7', overflow: 'hidden'}}>
                      <div style={{width: `${row.pct}%`, height: '100%', borderRadius: 999, background: row.col}} />
                    </div>
                  </div>
                ))}
              </div>

              <div
                style={{
                  borderTop: '1px solid rgba(15, 23, 42, 0.08)',
                  paddingTop: 14,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{fontSize: 19, fontWeight: 800, color: V3_COLORS.orange}}>解锁后最先点开谁</div>
                <div style={{display: 'flex', gap: 10, flexWrap: 'wrap'}}>
                  {[
                    {n: '电话', k: 'phone' as V3GlyphKind, bg: '#22C55E'},
                    {n: '微信', k: 'chat' as V3GlyphKind, bg: '#16A34A'},
                    {n: '小红书', k: 'xhs' as V3GlyphKind, bg: '#EF4444'},
                    {n: '支付', k: 'wallet' as V3GlyphKind, bg: '#0284C7'},
                  ].map((x, idx) => (
                    <div
                      key={x.n}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '7px 12px',
                        borderRadius: 12,
                        background: '#F8FAFC',
                        border: '1px solid rgba(15, 23, 42, 0.07)',
                      }}
                    >
                      <span style={{fontSize: 16, fontWeight: 800, color: V3_COLORS.orange}}>#{idx + 1}</span>
                      <IOSAppIcon kind={x.k} bg={x.bg} size={26} />
                      <span style={{fontSize: 18, fontWeight: 700, color: V3_COLORS.ink}}>{x.n}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 数据流向动画连接符 */}
            <div
              style={{
                display: 'flex',
                flexDirection: portrait ? 'column' : 'row',
                alignItems: 'center',
                gap: 10,
              }}
            >
              {[0, 1, 2].map((idx) => {
                const active = readInProg >= idx * 0.25 + 0.05;
                return (
                  <span
                    key={idx}
                    style={{
                      width: 14,
                      height: 14,
                      borderRadius: 999,
                      background: active ? V3_COLORS.blue : '#CBD5E1',
                      transform: active ? 'scale(1.15)' : 'scale(0.88)',
                    }}
                  />
                );
              })}
              <span
                style={{
                  fontSize: portrait ? 34 : 38,
                  fontWeight: 900,
                  color: readInProg > 0.1 ? V3_COLORS.blue : '#94A3B8',
                  lineHeight: 1,
                }}
              >
                {portrait ? '↓' : '→'}
              </span>
            </div>

            {/* 目标卡：AI 读入数据 → 准备重排单页 */}
            <div
              style={{
                width: portrait ? 760 : 560,
                background: 'rgba(255, 255, 255, 0.98)',
                border: `2px solid ${readInProg > 0.05 ? V3_COLORS.blueBorder : 'rgba(15, 23, 42, 0.08)'}`,
                boxShadow: readInProg > 0.05 ? V3_COLORS.shadowLg : V3_COLORS.shadowMd,
                borderRadius: 28,
                padding: portrait ? '26px 28px' : '30px 32px',
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                gap: 18,
              }}
            >
              <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                <span style={{fontSize: portrait ? 28 : 26, fontWeight: 800, color: V3_COLORS.blue}}>
                  AI 读入数据 · 重新排布
                </span>
                <span
                  style={{
                    fontSize: 22,
                    fontWeight: 900,
                    color: V3_COLORS.blue,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {Math.round(readInProg * 100)}%
                </span>
              </div>

              <div style={{width: '100%', height: 14, borderRadius: 999, background: '#EBF4FF', overflow: 'hidden'}}>
                <div
                  style={{
                    width: `${Math.max(6, readInProg * 100).toFixed(1)}%`,
                    height: '100%',
                    borderRadius: 999,
                    background: 'linear-gradient(90deg, #0071E3 0%, #38BDF8 100%)',
                  }}
                />
              </div>

              <div style={{display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12}}>
                {[
                  {label: '最底栏 4 格', sub: '最高频入口', th: 0.12},
                  {label: '底部两行 8 格', sub: '平时常用', th: 0.34},
                  {label: '顶部叠放组件', sub: '天气 / 备忘录', th: 0.56},
                  {label: '分类文件夹', sub: '左撇子顺手摆位', th: 0.78},
                ].map((item) => {
                  const lit = readInProg >= item.th;
                  return (
                    <div
                      key={item.label}
                      style={{
                        padding: '12px 16px',
                        borderRadius: 16,
                        background: lit ? V3_COLORS.blueSoft : '#F8FAFC',
                        border: lit
                          ? `1.5px solid ${V3_COLORS.blueBorder}`
                          : '1px solid rgba(15, 23, 42, 0.06)',
                        opacity: lit ? 1 : 0.42,
                      }}
                    >
                      <div style={{fontSize: 20, fontWeight: 800, color: lit ? V3_COLORS.blue : V3_COLORS.ink}}>
                        {item.label}
                      </div>
                      <div style={{fontSize: 16, fontWeight: 600, color: V3_COLORS.inkSoft, marginTop: 2}}>
                        {item.sub}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </AbsoluteFill>
      ) : isPhoneDemoPart ? (
        /* 3B: 干净暖白纸底 · 精致真机 1:2.17 修长单机演示（零双机重叠、随口播逐区聚光+左撇子左下热区） */
        <AbsoluteFill>
          <EditorialPaperBg />
          {portrait ? (
            <div
              style={{
                position: 'absolute',
                left: 64,
                width: 868,
                top: 192,
                bottom: 580,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 24,
              }}
            >
              {/* 顶部极简当前焦点说明条（非 AI 汇报胶囊，纯大白话视觉引导） */}
              <div
                style={{
                  background: 'rgba(255, 255, 255, 0.96)',
                  border: `1.8px solid ${zone === 'leftHand' ? V3_COLORS.orangeBorder : V3_COLORS.blueBorder}`,
                  boxShadow: V3_COLORS.shadowMd,
                  borderRadius: 22,
                  padding: '14px 28px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 16,
                }}
              >
                <span
                  style={{
                    fontSize: 26,
                    fontWeight: 800,
                    color: stepMeta[zone].accent,
                  }}
                >
                  {stepMeta[zone].title}
                </span>
                <span style={{color: '#CBD5E1', fontSize: 22}}>|</span>
                <span style={{fontSize: 23, fontWeight: 700, color: V3_COLORS.inkSoft}}>
                  {stepMeta[zone].desc}
                </span>
              </div>

              {/* 单台真机 1:2.17 修长 iPhone 16 Pro (382 × 829) */}
              <IPhone16ProFrame width={phoneW}>{renderIPhoneScreenContent()}</IPhone16ProFrame>
            </div>
          ) : (
            /* 横屏 16:9：左侧真机 1:2.17 修长单机 + 右侧清爽 5 步同步高亮清单 */
            <div
              style={{
                position: 'absolute',
                left: 140,
                right: 140,
                top: 46,
                bottom: 120,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 96,
              }}
            >
              <IPhone16ProFrame width={phoneW}>{renderIPhoneScreenContent()}</IPhone16ProFrame>

              <div
                style={{
                  width: 680,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 18,
                }}
              >
                {(['dock', 'bottom8', 'topStack', 'folders', 'leftHand'] as FocusZone[]).map((z, idx) => {
                  const active = zone === z;
                  const meta = stepMeta[z];
                  return (
                    <div
                      key={z}
                      style={{
                        background: active ? '#FFFFFF' : 'rgba(255, 255, 255, 0.65)',
                        border: active
                          ? `2.5px solid ${z === 'leftHand' ? V3_COLORS.orange : V3_COLORS.blue}`
                          : '1.5px solid rgba(15, 23, 42, 0.07)',
                        boxShadow: active ? V3_COLORS.shadowMd : 'none',
                        borderRadius: 24,
                        padding: '20px 26px',
                        opacity: active ? 1 : 0.36,
                        transform: active ? 'translateX(8px)' : 'none',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 18,
                      }}
                    >
                      <div
                        style={{
                          width: 42,
                          height: 42,
                          borderRadius: 14,
                          background: active ? meta.accent : '#E5E7EB',
                          color: active ? '#FFFFFF' : '#6B7280',
                          fontSize: 22,
                          fontWeight: 800,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {idx + 1}
                      </div>
                      <div>
                        <div style={{fontSize: 28, fontWeight: 800, color: V3_COLORS.ink}}>
                          {meta.title}
                        </div>
                        <div style={{fontSize: 21, fontWeight: 600, color: V3_COLORS.inkSoft, marginTop: 3}}>
                          {meta.desc}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </AbsoluteFill>
      ) : (
        /* 3C: 文件夹里第 1 页放常用，后面放不常用（干净暖白纸底，放大局部双页对比） */
        <AbsoluteFill>
          <EditorialPaperBg />
          <div
            style={
              portrait
                ? {
                    position: 'absolute',
                    left: 64,
                    width: 868,
                    top: 200,
                    bottom: 580,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }
                : {
                    position: 'absolute',
                    inset: 0,
                    paddingBottom: 90,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }
            }
          >
            <FolderInnerPagesView swipeProgress={folderSwipeProg} portrait={portrait} />
          </div>
        </AbsoluteFill>
      )}

      <SubtitleBarV3 cues={cues} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   SEGMENT 04 — 不用越狱不装插件 (Mac 实拍) → 阳光下左手手持真灵动岛清爽单页 iPhone 平和收尾
   ============================================================================ */
const Scene04CleanOutro: React.FC<{
  portrait: boolean;
  durationInFrames: number;
  media: AppleV3Media;
  timing: V3TimingAnchors['p4'];
  cues: V3SubtitleCue[];
}> = ({portrait, durationInFrames, media, timing, cues}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const outroCutFrame = Math.min(durationInFrames - 30, Math.max(20, Math.round(timing.tOutroCut * fps)));
  const isOutro = frame >= outroCutFrame;

  const p1 = useSpringPop(frame, fps, 0.15, 14);
  const p2 = useSpringPop(frame, fps, timing.tNoPlugin, 14);
  const p3 = useSpringPop(frame, fps, timing.tMacAi, 14);

  return (
    <AbsoluteFill style={{fontFamily: FONT_SANS}}>
      {!isOutro ? (
        <>
          <LiveBgVideo
            src={media.c04aVideo}
            videoFrames={media.c04aFrames}
            durationInFrames={outroCutFrame}
          />
          <SoftVeil mode={portrait ? 'top' : 'left'} />

          {/* 3 条极简白底轻盈要点条，严禁左上角 AI 汇报小标签，不遮挡 Mac 与 iPhone */}
          <div
            style={
              portrait
                ? {
                    position: 'absolute',
                    left: 64,
                    width: 868,
                    top: 204,
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'center',
                    gap: 14,
                  }
                : {
                    position: 'absolute',
                    left: 84,
                    top: 150,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 18,
                  }
            }
          >
            {[
              {text: '不用越狱', style: p1},
              {text: '不装第三方插件', style: p2},
              {text: '苹果自带功能 + AI', style: p3},
            ].map((item) => (
              <div
                key={item.text}
                style={{
                  ...item.style,
                  background: 'rgba(255, 255, 255, 0.95)',
                  border: '1.5px solid rgba(15, 23, 42, 0.08)',
                  boxShadow: V3_COLORS.shadowMd,
                  borderRadius: 20,
                  padding: portrait ? '14px 24px' : '16px 26px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 12,
                  width: 'fit-content',
                }}
              >
                <span
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: 999,
                    background: V3_COLORS.greenSoft,
                    color: V3_COLORS.green,
                    fontSize: 17,
                    fontWeight: 900,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  ✓
                </span>
                <span style={{fontSize: portrait ? 26 : 25, fontWeight: 800, color: V3_COLORS.ink}}>
                  {item.text}
                </span>
              </div>
            ))}
          </div>
        </>
      ) : (
        <Sequence from={outroCutFrame} durationInFrames={durationInFrames - outroCutFrame}>
          {/* 阳光下左手手持真灵动岛清爽单页 iPhone（严格单页、零多页圆点、零安卓、零遮挡卡片） */}
          <LiveBgVideo
            src={media.lefthandVideo}
            videoFrames={media.lefthandFrames}
            durationInFrames={durationInFrames - outroCutFrame}
          />
          <SoftVeil mode="bottom-subtle" />
        </Sequence>
      )}

      <SubtitleBarV3 cues={cues} portrait={portrait} />
    </AbsoluteFill>
  );
};

/* ============================================================================
   MAIN V3 COMPOSITION
   ============================================================================ */
export const AppleMinimalLayoutV3Video: React.FC<AppleMinimalV3Props> = ({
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
  const totalFrames = Math.max(
    1,
    Math.ceil((durations.p1 + durations.p2 + durations.p3 + durations.p4) * fps - 0.000001),
  );
  const f4 = Math.max(1, totalFrames - (f1 + f2 + f3));

  return (
    <AbsoluteFill style={{backgroundColor: '#F6F4EF'}}>
      {audioUrl ? <Audio src={staticFile(audioUrl)} /> : null}

      <Sequence from={0} durationInFrames={f1}>
        <Scene01Pain
          portrait={portrait}
          durationInFrames={f1}
          media={media}
          timing={timing.p1}
          cues={subtitles.p1}
        />
      </Sequence>

      <Sequence from={f1} durationInFrames={f2}>
        <Scene02MirrorAndFail
          portrait={portrait}
          durationInFrames={f2}
          media={media}
          timing={timing.p2}
          cues={subtitles.p2}
        />
      </Sequence>

      <Sequence from={f1 + f2} durationInFrames={f3}>
        <Scene03ScreenTimeAndLayout
          portrait={portrait}
          durationInFrames={f3}
          media={media}
          timing={timing.p3}
          cues={subtitles.p3}
        />
      </Sequence>

      <Sequence from={f1 + f2 + f3} durationInFrames={f4}>
        <Scene04CleanOutro
          portrait={portrait}
          durationInFrames={f4}
          media={media}
          timing={timing.p4}
          cues={subtitles.p4}
        />
      </Sequence>
    </AbsoluteFill>
  );
};
