import React from 'react';
import {Img, OffthreadVideo, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {SceneProp} from './types';

const resolveMedia = (src?: string): string => {
  if (!src) return '';
  return src.startsWith('http://') || src.startsWith('https://') ? src : staticFile(src);
};

/** 电影级 AI 动态视频展示窗（100% 原画质无遮挡呈现 Google Flow / Veo 3.1 动态镜头） */
const CinemaVideoFrame: React.FC<{videoUrl: string; accent?: 'cyan' | 'gold'}> = ({
  videoUrl,
  accent = 'cyan',
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const enter = spring({frame: Math.max(0, frame - 4), fps, config: {damping: 16, stiffness: 130}});
  const borderColor = accent === 'gold' ? 'rgba(255, 209, 64, 0.72)' : 'rgba(56, 224, 255, 0.68)';
  const shadowColor = accent === 'gold' ? 'rgba(255, 209, 64, 0.24)' : 'rgba(56, 224, 255, 0.24)';

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        aspectRatio: '16 / 9',
        borderRadius: 20,
        overflow: 'hidden',
        border: `2px solid ${borderColor}`,
        boxShadow: `0 18px 44px rgba(0, 0, 0, 0.6), 0 0 28px ${shadowColor}`,
        backgroundColor: '#050814',
        opacity: enter,
        transform: `scale(${interpolate(enter, [0, 1], [0.96, 1])})`,
      }}
    >
      <OffthreadVideo
        src={resolveMedia(videoUrl)}
        muted
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'linear-gradient(180deg, rgba(6,10,22,0) 68%, rgba(6,10,22,0.52) 100%)',
          pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'absolute',
          right: 14,
          bottom: 12,
          backgroundColor: 'rgba(8, 14, 28, 0.78)',
          border: `1px solid ${borderColor}`,
          color: accent === 'gold' ? '#ffd140' : '#38e0ff',
          fontFamily: FONT_STACK,
          fontSize: 17,
          fontWeight: 700,
          padding: '4px 12px',
          borderRadius: 999,
          letterSpacing: '0.02em',
        }}
      >
        ✦ AI 动态实景 · Veo 3.1
      </div>
    </div>
  );
};

interface SceneViewProps {
  scene: SceneProp;
  topic: string;
  sourceUrl: string;
  portrait: boolean;
}

const FONT_STACK = '"PingFang SC", "Hiragino Sans GB", "STHeiti", -apple-system, BlinkMacSystemFont, sans-serif';

const cardGlass: React.CSSProperties = {
  background: 'linear-gradient(155deg, rgba(18, 29, 56, 0.88) 0%, rgba(10, 16, 32, 0.93) 100%)',
  border: '1.5px solid rgba(90, 150, 240, 0.36)',
  borderRadius: 28,
  boxShadow: '0 24px 56px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.09)',
};

/** 统一主标题动效：平滑弹性上浮入场，绝不跳框 */
const AnimatedHeadline: React.FC<{text: string; amberFirst?: boolean; portrait: boolean}> = ({
  text,
  amberFirst = false,
  portrait,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const enter = spring({frame, fps, config: {damping: 16, stiffness: 150, mass: 0.7}});
  const ty = interpolate(enter, [0, 1], [28, 0]);
  return (
    <div
      style={{
        fontFamily: FONT_STACK,
        fontSize: portrait ? 50 : 48,
        fontWeight: 800,
        lineHeight: 1.24,
        letterSpacing: '-0.01em',
        color: amberFirst ? '#ffd140' : '#f4f8ff',
        textShadow: '0 8px 28px rgba(0,0,0,0.45)',
        opacity: enter,
        transform: `translateY(${ty}px)`,
        marginBottom: portrait ? 24 : 18,
      }}
    >
      {text}
    </div>
  );
};

/** 1. 开场视觉钩子：强调大标题 + 电影级 Flow 动态视频展示窗（如有）+ 依次弹性滑入的卖点胶囊 */
export const HookSceneView: React.FC<SceneViewProps> = ({scene, topic, portrait}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const cardIn = spring({frame: Math.max(0, frame - 4), fps, config: {damping: 15, stiffness: 130}});
  const glowBarW = interpolate(frame, [0, 26], [0, 100], {extrapolateRight: 'clamp'});
  const hasVideo = Boolean(scene.videoAssetUrl);

  const infoColumn = (
    <div style={{display: 'flex', flexDirection: 'column', justifyContent: 'space-between', flex: 1, minHeight: 0}}>
      <div>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10,
            backgroundColor: '#ffd140',
            color: '#0e121e',
            fontFamily: FONT_STACK,
            fontWeight: 800,
            fontSize: portrait ? 23 : 21,
            padding: '7px 18px',
            borderRadius: 999,
            marginBottom: hasVideo && portrait ? 14 : 20,
          }}
        >
          <span>⚡ 本期深度实测</span>
        </div>
        <div
          style={{
            fontFamily: FONT_STACK,
            fontSize: hasVideo ? (portrait ? 34 : 34) : portrait ? 40 : 38,
            fontWeight: 700,
            lineHeight: 1.28,
            color: '#ffffff',
            marginBottom: hasVideo && portrait ? 14 : 20,
          }}
        >
          {topic}
        </div>
        {/* 动态能量光条 */}
        <div style={{height: 4, width: '100%', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 4, overflow: 'hidden'}}>
          <div
            style={{
              height: '100%',
              width: `${glowBarW}%`,
              background: 'linear-gradient(90deg, #38e0ff, #ffd140)',
              boxShadow: '0 0 18px rgba(56,224,255,0.8)',
            }}
          />
        </div>
      </div>

      {hasVideo && portrait && scene.videoAssetUrl ? (
        <div style={{margin: '18px 0'}}>
          <CinemaVideoFrame videoUrl={scene.videoAssetUrl} accent="cyan" />
        </div>
      ) : null}

      <div style={{display: 'flex', flexDirection: 'column', gap: hasVideo && portrait ? 12 : 14, marginTop: hasVideo && portrait ? 4 : 22}}>
        {scene.subpoints.slice(0, 3).map((pt, idx) => {
          const p = spring({frame: Math.max(0, frame - 14 - idx * 10), fps, config: {damping: 14, stiffness: 150}});
          return (
            <div
              key={idx}
              style={{
                backgroundColor: 'rgba(9, 15, 30, 0.85)',
                border: '1.5px solid rgba(56, 224, 255, 0.35)',
                borderRadius: 16,
                padding: portrait ? (hasVideo ? '14px 20px' : '18px 22px') : '15px 22px',
                fontFamily: FONT_STACK,
                fontSize: portrait ? (hasVideo ? 26 : 28) : 26,
                fontWeight: 600,
                color: '#38e0ff',
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                opacity: p,
                transform: `translateX(${interpolate(p, [0, 1], [-36, 0])}px)`,
              }}
            >
              <span style={{color: '#ffd140', fontSize: 22}}>▶</span>
              <span>{pt}</span>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div style={{display: 'flex', flexDirection: 'column', height: '100%'}}>
      <AnimatedHeadline text={scene.headline} amberFirst portrait={portrait} />
      <div
        style={{
          ...cardGlass,
          flex: 1,
          padding: portrait ? (hasVideo ? '24px 26px' : '34px 32px') : '28px 34px',
          display: 'flex',
          flexDirection: !portrait && hasVideo ? 'row' : 'column',
          alignItems: !portrait && hasVideo ? 'center' : 'stretch',
          gap: !portrait && hasVideo ? 32 : 0,
          borderColor: 'rgba(56, 224, 255, 0.45)',
          opacity: cardIn,
          transform: `translateY(${interpolate(cardIn, [0, 1], [34, 0])}px) scale(${interpolate(cardIn, [0, 1], [0.97, 1])})`,
        }}
      >
        {infoColumn}
        {!portrait && hasVideo && scene.videoAssetUrl ? (
          <div style={{flex: 1.12, display: 'flex', alignItems: 'center'}}>
            <CinemaVideoFrame videoUrl={scene.videoAssetUrl} accent="cyan" />
          </div>
        ) : null}
      </div>
    </div>
  );
};

/** 2. 全屏大字金句冲击卡：支持叠加电影级 Flow 动态视频展示窗 + 竖向激光条 + 大字回弹 */
export const QuoteSceneView: React.FC<SceneViewProps> = ({scene, portrait}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const barP = spring({frame, fps, config: {damping: 14, stiffness: 120}});
  const textP = spring({frame: Math.max(0, frame - 6), fps, config: {damping: 15, stiffness: 140}});
  const subP = spring({frame: Math.max(0, frame - 16), fps, config: {damping: 16, stiffness: 130}});
  const hasVideo = Boolean(scene.videoAssetUrl);

  const quoteBlock = (
    <div style={{flex: 1, display: 'flex', alignItems: 'center', gap: portrait ? 24 : 34}}>
      <div
        style={{
          width: 10,
          height: hasVideo && portrait ? 240 : `${interpolate(barP, [0, 1], [0, 72])}%`,
          borderRadius: 999,
          background: 'linear-gradient(180deg, #ffd140 0%, #38e0ff 100%)',
          boxShadow: '0 0 24px rgba(255, 209, 64, 0.65)',
          flexShrink: 0,
        }}
      />
      <div style={{flex: 1, display: 'flex', flexDirection: 'column', gap: hasVideo ? 18 : 26}}>
        <div
          style={{
            fontFamily: FONT_STACK,
            fontSize: hasVideo ? (portrait ? 50 : 48) : portrait ? 58 : 56,
            fontWeight: 800,
            lineHeight: 1.26,
            color: '#ffd140',
            textShadow: '0 10px 30px rgba(0,0,0,0.45)',
            opacity: textP,
            transform: `translateY(${interpolate(textP, [0, 1], [32, 0])}px)`,
          }}
        >
          {scene.headline}
        </div>
        {scene.subpoints.slice(0, 2).map((pt, idx) => (
          <div
            key={idx}
            style={{
              fontFamily: FONT_STACK,
              fontSize: portrait ? (hasVideo ? 28 : 30) : 27,
              fontWeight: 600,
              color: '#a8e8ff',
              lineHeight: 1.38,
              opacity: subP,
              transform: `translateY(${interpolate(subP, [0, 1], [18, 0])}px)`,
            }}
          >
            ▶  {pt}
          </div>
        ))}
      </div>
    </div>
  );

  if (hasVideo && scene.videoAssetUrl) {
    return (
      <div
        style={{
          ...cardGlass,
          height: '100%',
          padding: portrait ? '28px 28px' : '34px 44px',
          display: 'flex',
          flexDirection: portrait ? 'column' : 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: portrait ? 28 : 38,
          borderColor: 'rgba(255, 209, 64, 0.58)',
        }}
      >
        {portrait ? (
          <>
            <CinemaVideoFrame videoUrl={scene.videoAssetUrl} accent="gold" />
            {quoteBlock}
          </>
        ) : (
          <>
            {quoteBlock}
            <div style={{flex: 1.08, display: 'flex', alignItems: 'center'}}>
              <CinemaVideoFrame videoUrl={scene.videoAssetUrl} accent="gold" />
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div
      style={{
        ...cardGlass,
        height: '100%',
        padding: portrait ? '44px 36px' : '44px 56px',
        display: 'flex',
        alignItems: 'center',
        gap: portrait ? 28 : 40,
        borderColor: 'rgba(255, 209, 64, 0.55)',
      }}
    >
      {quoteBlock}
    </div>
  );
};

/** 3. 3D 透视真实产品截图窗口 + 科技光束扫描动效 */
export const ScreenshotSceneView: React.FC<SceneViewProps> = ({scene, sourceUrl, portrait}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const winP = spring({frame: Math.max(0, frame - 3), fps, config: {damping: 16, stiffness: 120}});
  const rotY = interpolate(winP, [0, 1], [portrait ? 8 : 12, 0]);
  const scanY = ((frame * 5.5) % 120) - 10;

  return (
    <div style={{display: 'flex', flexDirection: 'column', height: '100%'}}>
      <AnimatedHeadline text={scene.headline} portrait={portrait} />
      <div
        style={{
          ...cardGlass,
          flex: 1,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          opacity: winP,
          transform: `perspective(1200px) rotateY(${rotY}deg) translateY(${interpolate(winP, [0, 1], [28, 0])}px)`,
        }}
      >
        {/* macOS 浏览器顶栏 */}
        <div
          style={{
            height: 48,
            backgroundColor: 'rgba(25, 34, 58, 0.96)',
            display: 'flex',
            alignItems: 'center',
            padding: '0 20px',
            gap: 10,
            borderBottom: '1px solid rgba(255,255,255,0.08)',
          }}
        >
          <span style={{width: 12, height: 12, borderRadius: '50%', backgroundColor: '#ff5f56'}} />
          <span style={{width: 12, height: 12, borderRadius: '50%', backgroundColor: '#ffbd2e'}} />
          <span style={{width: 12, height: 12, borderRadius: '50%', backgroundColor: '#27c93f'}} />
          <div
            style={{
              marginLeft: 12,
              flex: 1,
              backgroundColor: 'rgba(9, 14, 28, 0.85)',
              color: '#9db3d8',
              fontFamily: 'ui-monospace, Menlo, monospace',
              fontSize: 18,
              padding: '5px 14px',
              borderRadius: 8,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {sourceUrl || 'https://github.com/ai-video-studio'}
          </div>
        </div>

        {/* 主画面区：优先贴真实网页截图，其次使用本期 3D 视觉图 + 扫描光束，绝不出现无关硬编码文字 */}
        <div style={{position: 'relative', flex: 1, padding: 18, display: 'flex', flexDirection: 'column', gap: 14, overflow: 'hidden'}}>
          {scene.screenshotUrl || scene.bgImageUrl ? (
            <div style={{position: 'relative', flex: 1, borderRadius: 14, overflow: 'hidden', border: '1px solid rgba(56,224,255,0.35)', backgroundColor: '#060a16'}}>
              <Img
                src={resolveMedia(scene.screenshotUrl || scene.bgImageUrl)}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  objectPosition: scene.screenshotUrl ? 'top center' : 'center center',
                  transform: `scale(${interpolate(frame, [0, 180], [1.0, 1.05], {extrapolateRight: 'clamp'})})`,
                }}
              />
              {/* 顶部关键指标浮标（当以 3D 概念图展示实测亮点时叠加核心参数） */}
              {!scene.screenshotUrl && scene.metricHighlight ? (
                <div
                  style={{
                    position: 'absolute',
                    left: 20,
                    top: 20,
                    backgroundColor: 'rgba(8, 14, 28, 0.86)',
                    border: '1.5px solid rgba(56, 224, 255, 0.72)',
                    borderRadius: 14,
                    padding: '10px 20px',
                    fontFamily: FONT_STACK,
                    fontSize: portrait ? 26 : 24,
                    fontWeight: 800,
                    color: '#38e0ff',
                    boxShadow: '0 10px 28px rgba(0,0,0,0.5)',
                  }}
                >
                  ✦ {scene.metricHighlight}
                </div>
              ) : null}
              {/* 动态科技扫描光束 */}
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: `${scanY}%`,
                  height: 36,
                  background: 'linear-gradient(180deg, rgba(56,224,255,0) 0%, rgba(56,224,255,0.24) 50%, rgba(56,224,255,0) 100%)',
                }}
              />
            </div>
          ) : (
            <div
              style={{
                flex: 1,
                borderRadius: 14,
                backgroundColor: 'rgba(7, 11, 22, 0.92)',
                border: '1px solid rgba(56,224,255,0.35)',
                padding: 26,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                gap: 14,
                fontFamily: FONT_STACK,
                color: '#dbeafe',
              }}
            >
              <div style={{color: '#38e0ff', fontSize: portrait ? 30 : 28, fontWeight: 800}}>{scene.headline}</div>
              {scene.metricHighlight ? (
                <div style={{color: '#ffd140', fontSize: portrait ? 26 : 24, fontWeight: 700}}>✦ {scene.metricHighlight}</div>
              ) : null}
            </div>
          )}

          {/* 底部弹入的荧光要点条 */}
          {scene.subpoints.length > 0 && (
            <div
              style={{
                backgroundColor: 'rgba(54, 43, 18, 0.92)',
                border: '1.5px solid #ffd140',
                borderRadius: 14,
                padding: '14px 18px',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              {scene.subpoints.slice(0, 2).map((pt, idx) => {
                const p = spring({frame: Math.max(0, frame - 14 - idx * 8), fps, config: {damping: 16}});
                return (
                  <div
                    key={idx}
                    style={{
                      fontFamily: FONT_STACK,
                      fontSize: portrait ? 23 : 22,
                      fontWeight: 700,
                      color: '#ffd140',
                      opacity: p,
                      transform: `translateX(${interpolate(p, [0, 1], [-22, 0])}px)`,
                    }}
                  >
                    ★ {pt}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/** 4. 动态对比卡片 + 实时飙升进度条 + 结论脉冲胶囊 */
export const ComparisonSceneView: React.FC<SceneViewProps> = ({scene, portrait}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const leftP = spring({frame: Math.max(0, frame - 4), fps, config: {damping: 15, stiffness: 135}});
  const rightP = spring({frame: Math.max(0, frame - 14), fps, config: {damping: 15, stiffness: 135}});
  const barOld = interpolate(frame, [10, 42], [0, 92], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const barNew = interpolate(frame, [18, 50], [0, 14], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const metricP = spring({frame: Math.max(0, frame - 26), fps, config: {damping: 12, stiffness: 160}});

  return (
    <div style={{display: 'flex', flexDirection: 'column', height: '100%'}}>
      <AnimatedHeadline text={scene.headline} portrait={portrait} />
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: portrait ? 'column' : 'row',
          gap: 18,
        }}
      >
        {/* 旧方案 */}
        <div
          style={{
            flex: 1,
            background: 'linear-gradient(155deg, rgba(52, 24, 34, 0.88) 0%, rgba(28, 14, 22, 0.92) 100%)',
            border: '2px solid rgba(248, 113, 113, 0.65)',
            borderRadius: 24,
            padding: portrait ? '22px 26px' : '26px 28px',
            opacity: leftP,
            transform: `translateX(${interpolate(leftP, [0, 1], [-40, 0])}px)`,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <div style={{display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14}}>
              <span style={{backgroundColor: '#ef4444', color: '#fff', fontFamily: FONT_STACK, fontSize: 20, fontWeight: 800, padding: '4px 14px', borderRadius: 999}}>
                旧方案
              </span>
              <span style={{fontFamily: FONT_STACK, fontSize: portrait ? 30 : 28, fontWeight: 800, color: '#fca5a5'}}>
                {scene.comparisonLeftTitle || '传统手工'}
              </span>
            </div>
            {(scene.comparisonLeftItems || []).slice(0, 3).map((it, idx) => (
              <div key={idx} style={{fontFamily: FONT_STACK, fontSize: portrait ? 24 : 23, color: '#f3f4f6', lineHeight: 1.55, marginBottom: 6}}>
                • {it}
              </div>
            ))}
          </div>
          <div>
            <div style={{fontFamily: FONT_STACK, fontSize: 18, color: '#fca5a5', marginBottom: 6}}>痛点 / 风险指数</div>
            <div style={{height: 10, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.1)', overflow: 'hidden'}}>
              <div style={{height: '100%', width: `${barOld}%`, backgroundColor: '#ef4444', borderRadius: 8}} />
            </div>
          </div>
        </div>

        {/* 新方案 */}
        <div
          style={{
            flex: 1,
            background: 'linear-gradient(155deg, rgba(16, 48, 58, 0.88) 0%, rgba(10, 28, 38, 0.92) 100%)',
            border: '2px solid rgba(74, 222, 128, 0.72)',
            borderRadius: 24,
            padding: portrait ? '22px 26px' : '26px 28px',
            opacity: rightP,
            transform: `translateX(${interpolate(rightP, [0, 1], [40, 0])}px)`,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <div style={{display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14}}>
              <span style={{backgroundColor: '#4ade80', color: '#0a1220', fontFamily: FONT_STACK, fontSize: 20, fontWeight: 800, padding: '4px 14px', borderRadius: 999}}>
                新方案
              </span>
              <span style={{fontFamily: FONT_STACK, fontSize: portrait ? 30 : 28, fontWeight: 800, color: '#86efac'}}>
                {scene.comparisonRightTitle || '自动化新方案'}
              </span>
            </div>
            {(scene.comparisonRightItems || []).slice(0, 3).map((it, idx) => (
              <div key={idx} style={{fontFamily: FONT_STACK, fontSize: portrait ? 24 : 23, color: '#f3f4f6', lineHeight: 1.55, marginBottom: 6}}>
                • {it}
              </div>
            ))}
          </div>
          <div>
            <div style={{fontFamily: FONT_STACK, fontSize: 18, color: '#86efac', marginBottom: 6}}>实测推荐指数</div>
            <div style={{height: 10, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.1)', overflow: 'hidden'}}>
              <div style={{height: '100%', width: `${interpolate(frame, [18, 50], [0, 88], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}%`, backgroundColor: '#4ade80', borderRadius: 8, boxShadow: '0 0 12px #4ade80'}} />
            </div>
          </div>
        </div>
      </div>

      {scene.metricHighlight && (
        <div
          style={{
            marginTop: 16,
            backgroundColor: 'rgba(54, 43, 18, 0.94)',
            border: '2px solid #ffd140',
            borderRadius: 18,
            padding: '16px 24px',
            textAlign: 'center',
            fontFamily: FONT_STACK,
            fontSize: portrait ? 30 : 28,
            fontWeight: 800,
            color: '#ffd140',
            boxShadow: '0 10px 28px rgba(255,209,64,0.18)',
            opacity: metricP,
            transform: `scale(${interpolate(metricP, [0, 1], [0.9, 1])})`,
          }}
        >
          🔥 {scene.metricHighlight}
        </div>
      )}
    </div>
  );
};

/** 5. 分步弹入的铁律总结卡片 */
export const TakeawaySceneView: React.FC<SceneViewProps> = ({scene, portrait}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  return (
    <div style={{display: 'flex', flexDirection: 'column', height: '100%'}}>
      <AnimatedHeadline text={scene.headline} portrait={portrait} />
      <div style={{flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 18}}>
        {scene.subpoints.slice(0, 3).map((pt, idx) => {
          const p = spring({frame: Math.max(0, frame - 6 - idx * 12), fps, config: {damping: 14, stiffness: 140}});
          const isLast = idx === Math.min(scene.subpoints.length, 3) - 1;
          return (
            <div
              key={idx}
              style={{
                ...cardGlass,
                padding: portrait ? '26px 28px' : '22px 32px',
                borderColor: isLast ? 'rgba(255, 209, 64, 0.72)' : 'rgba(56, 224, 255, 0.45)',
                fontFamily: FONT_STACK,
                fontSize: portrait ? 28 : 27,
                fontWeight: 700,
                lineHeight: 1.45,
                color: isLast ? '#ffd140' : '#f4f8ff',
                opacity: p,
                transform: `translateY(${interpolate(p, [0, 1], [36, 0])}px)`,
              }}
            >
              {pt}
            </div>
          );
        })}
      </div>
    </div>
  );
};
