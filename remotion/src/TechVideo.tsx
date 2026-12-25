import React from 'react';
import {AbsoluteFill, Audio, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {AmbientLayer} from './AmbientLayer';
import {
  ComparisonSceneView,
  HookSceneView,
  QuoteSceneView,
  ScreenshotSceneView,
  TakeawaySceneView,
} from './SceneViews';
import {SceneProp, SubtitleCueProp, VideoCompositionProps} from './types';

const FONT_STACK = '"PingFang SC", "Hiragino Sans GB", "STHeiti", -apple-system, BlinkMacSystemFont, sans-serif';

/** 实时科技声波律动条：跟着口播能量在角落跳动，消除画面静止感 */
const AudioWaveBars: React.FC<{speaking: boolean}> = ({speaking}) => {
  const frame = useCurrentFrame();
  return (
    <div style={{display: 'flex', alignItems: 'flex-end', gap: 4, height: 24}}>
      {Array.from({length: 10}, (_, i) => {
        const wave = speaking
          ? 6 + Math.abs(Math.sin(frame * 0.38 + i * 0.9)) * 18
          : 4 + Math.abs(Math.sin(frame * 0.1 + i)) * 3;
        return (
          <div
            key={i}
            style={{
              width: 4,
              height: wave,
              borderRadius: 3,
              background: i % 3 === 0 ? '#ffd140' : '#38e0ff',
              opacity: speaking ? 0.95 : 0.38,
            }}
          />
        );
      })}
    </div>
  );
};

/** 弹跳高亮字幕条：死锁在安全区内部，绝不遮挡小红书底部正文和右侧按钮 */
const SubtitleBar: React.FC<{
  cues: SubtitleCueProp[];
  sceneLocalSec: number;
  fps: number;
  portrait: boolean;
}> = ({cues, sceneLocalSec, fps, portrait}) => {
  const active = cues.find((c) => sceneLocalSec >= c.startSec && sceneLocalSec <= c.endSec);
  if (!active) {
    return null;
  }
  const cueFrame = Math.max(0, Math.round((sceneLocalSec - active.startSec) * fps));
  const pop = spring({frame: cueFrame, fps, config: {damping: 16, stiffness: 220, mass: 0.55}});

  const renderText = () => {
    if (active.highlightWord && active.text.includes(active.highlightWord)) {
      const [before, ...rest] = active.text.split(active.highlightWord);
      const after = rest.join(active.highlightWord);
      return (
        <>
          <span>{before}</span>
          <span
            style={{
              color: '#ffd140',
              textShadow: '0 0 18px rgba(255, 209, 64, 0.55)',
            }}
          >
            {active.highlightWord}
          </span>
          <span>{after}</span>
        </>
      );
    }
    return <span>{active.text}</span>;
  };

  return (
    <div
      style={{
        display: 'inline-block',
        maxWidth: '100%',
        backgroundColor: 'rgba(6, 10, 22, 0.88)',
        border: '1.5px solid rgba(56, 224, 255, 0.58)',
        borderRadius: 18,
        padding: portrait ? '14px 26px' : '12px 28px',
        boxShadow: '0 14px 36px rgba(0, 0, 0, 0.55)',
        fontFamily: FONT_STACK,
        fontSize: portrait ? 40 : 38,
        fontWeight: 800,
        lineHeight: 1.32,
        color: '#f8fbff',
        textAlign: 'center',
        transform: `scale(${interpolate(pop, [0, 1], [0.92, 1])}) translateY(${interpolate(pop, [0, 1], [10, 0])}px)`,
        opacity: pop,
      }}
    >
      {renderText()}
    </div>
  );
};

const SceneBodySwitch: React.FC<{
  scene: SceneProp;
  topic: string;
  sourceUrl: string;
  portrait: boolean;
}> = (props) => {
  switch (props.scene.kind) {
    case 'hook_video':
      return <HookSceneView {...props} />;
    case 'quote_card':
      return <QuoteSceneView {...props} />;
    case 'screenshot_demo':
      return <ScreenshotSceneView {...props} />;
    case 'comparison_card':
      return <ComparisonSceneView {...props} />;
    default:
      return <TakeawaySceneView {...props} />;
  }
};

/** 单镜转场包装：外框坐标完全一致，内部采用平滑淡入滑出（彻底消灭跳框！） */
const SceneSlideWrapper: React.FC<{
  scene: SceneProp;
  durationInFrames: number;
  topic: string;
  sourceUrl: string;
  portrait: boolean;
}> = ({scene, durationInFrames, topic, sourceUrl, portrait}) => {
  const frame = useCurrentFrame();
  const fadeIn = interpolate(frame, [0, 10], [0, 1], {extrapolateRight: 'clamp'});
  const fadeOut = interpolate(frame, [Math.max(0, durationInFrames - 8), durationInFrames], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const slideIn = interpolate(frame, [0, 12], [20, 0], {extrapolateRight: 'clamp'});

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        opacity: Math.min(fadeIn, fadeOut),
        transform: `translateY(${slideIn}px)`,
      }}
    >
      <SceneBodySwitch scene={scene} topic={topic} sourceUrl={sourceUrl} portrait={portrait} />
    </div>
  );
};

export const TechVideoComposition: React.FC<VideoCompositionProps> = ({
  topic,
  sourceUrl,
  channelBrand,
  platform,
  fps,
  totalDurationSec,
  audioUrl,
  globalBgImageUrl,
  safeZone,
  scenes,
}) => {
  const frame = useCurrentFrame();
  const {width, height, durationInFrames} = useVideoConfig();
  const portrait = platform === 'xiaohongshu' || height > width;
  const currentSec = frame / fps;

  // 计算每镜帧偏移量与当前激活分镜
  let cursorFrame = 0;
  const layout = scenes.map((sc) => {
    const startFrame = cursorFrame;
    const lenFrames = Math.max(15, Math.round(sc.durationSec * fps));
    cursorFrame += lenFrames;
    return {scene: sc, startFrame, lenFrames};
  });

  const activeItem =
    layout.find((it) => frame >= it.startFrame && frame < it.startFrame + it.lenFrames) ||
    layout[layout.length - 1];
  const activeScene = activeItem?.scene;
  const activeLocalSec = activeItem ? (frame - activeItem.startFrame) / fps : 0;
  const isSpeaking = Boolean(
    activeScene?.subtitleCues.some((c) => activeLocalSec >= c.startSec && activeLocalSec <= c.endSec),
  );

  // 严格锁定不变的外框安全区边界（绝不随切镜放大缩小跳动！）
  const stageLeft = portrait ? safeZone.left + 10 : 88;
  const stageRight = portrait ? safeZone.right + 12 : 88;
  const stageTop = portrait ? safeZone.top + 18 : 48;
  const stageBottom = portrait ? safeZone.bottom + 18 : 48;

  const progressPct = Math.min(100, (frame / Math.max(1, durationInFrames - 1)) * 100);

  return (
    <AbsoluteFill>
      {/* 1. 全屏动态背景：Nano Banana 3D 电影底图 + 极光微粒子（AI 动态视频在分镜内部 Sequence 原画质无遮挡呈现） */}
      <AmbientLayer
        bgImageUrl={activeScene?.bgImageUrl || globalBgImageUrl}
      />

      {/* 2. 音频总轨（Gemini 播客自然人声 + 人声闪避配乐 + 切镜轻音效） */}
      {audioUrl ? <Audio src={audioUrl.startsWith('http') ? audioUrl : staticFile(audioUrl)} /> : null}

      {/* 3. 永不跳动的固定主舞台安全区 */}
      <div
        style={{
          position: 'absolute',
          left: stageLeft,
          right: stageRight,
          top: stageTop,
          bottom: stageBottom,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* 固定顶栏：镜号胶囊 + 频道品牌 + 声波律动条 + 全片实时进度条 */}
        <div style={{marginBottom: portrait ? 20 : 14}}>
          <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12}}>
            <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
              <span
                style={{
                  backgroundColor: 'rgba(20, 56, 98, 0.92)',
                  border: '1px solid rgba(56, 224, 255, 0.55)',
                  color: '#38e0ff',
                  fontFamily: FONT_STACK,
                  fontSize: portrait ? 23 : 21,
                  fontWeight: 700,
                  padding: '6px 18px',
                  borderRadius: 999,
                }}
              >
                {activeScene?.badge || 'AI 实测'}
              </span>
              <span
                style={{
                  backgroundColor: 'rgba(28, 38, 66, 0.85)',
                  color: '#cbd5e1',
                  fontFamily: FONT_STACK,
                  fontSize: portrait ? 22 : 20,
                  fontWeight: 600,
                  padding: '6px 16px',
                  borderRadius: 999,
                }}
              >
                {channelBrand}
              </span>
            </div>
            <AudioWaveBars speaking={isSpeaking} />
          </div>
          {/* 全片时间进度细条 */}
          <div style={{height: 4, width: '100%', backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 4, overflow: 'hidden'}}>
            <div
              style={{
                height: '100%',
                width: `${progressPct}%`,
                background: 'linear-gradient(90deg, #38e0ff 0%, #ffd140 100%)',
                boxShadow: '0 0 12px rgba(56,224,255,0.7)',
              }}
            />
          </div>
        </div>

        {/* 固定中部内容舞台：切换分镜只动内容，外框尺寸 100% 锁死 */}
        <div style={{position: 'relative', flex: 1, minHeight: 0}}>
          {layout.map(({scene, startFrame, lenFrames}) => (
            <Sequence key={scene.sceneId} from={startFrame} durationInFrames={lenFrames} layout="none">
              <SceneSlideWrapper
                scene={scene}
                durationInFrames={lenFrames}
                topic={topic}
                sourceUrl={sourceUrl}
                portrait={portrait}
              />
            </Sequence>
          ))}
        </div>

        {/* 固定底部字幕安全槽（绝不蹭小红书底部红线） */}
        <div
          style={{
            height: portrait ? 148 : 112,
            marginTop: 14,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {activeScene ? (
            <SubtitleBar
              cues={activeScene.subtitleCues}
              sceneLocalSec={activeLocalSec}
              fps={fps}
              portrait={portrait}
            />
          ) : null}
        </div>
      </div>
    </AbsoluteFill>
  );
};
