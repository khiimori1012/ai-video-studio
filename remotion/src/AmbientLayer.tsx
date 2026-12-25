import React from 'react';
import {AbsoluteFill, Img, OffthreadVideo, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';

const resolveMedia = (src?: string): string => {
  if (!src) return '';
  return src.startsWith('http://') || src.startsWith('https://') ? src : staticFile(src);
};

interface AmbientLayerProps {
  videoUrl?: string;
  bgImageUrl?: string;
  accentColor?: string;
}

/**
 * 永不静止的多层动态电影感背景：
 * 1) 优先播放 Google Ultra (Gemini Omni / Flow) 真实 AI 动态视频
 * 2) 其次铺 Nano Banana 商业级 3D 科技插画并做丝滑视差微漂移
 * 3) 叠加随帧数连续呼吸流动的极光光斑与微光粒子层
 */
export const AmbientLayer: React.FC<AmbientLayerProps> = ({
  videoUrl,
  bgImageUrl,
  accentColor = '#38e0ff',
}) => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();

  // 柔和连续的呼吸偏移（绝无切镜跳变）
  const driftX = Math.sin(frame / 75) * 28;
  const driftY = Math.cos(frame / 90) * 22;
  const glowPulse = 0.22 + 0.08 * Math.sin(frame / 30);

  const particles = React.useMemo(() => {
    return Array.from({length: 18}, (_, i) => ({
      id: i,
      baseX: ((i * 197 + 43) % 100) / 100,
      baseY: ((i * 313 + 17) % 100) / 100,
      size: 3 + (i % 5) * 1.8,
      speed: 0.35 + (i % 4) * 0.22,
      amber: i % 3 === 0,
    }));
  }, []);

  return (
    <AbsoluteFill style={{backgroundColor: '#070b18', overflow: 'hidden'}}>
      {/* 基底：真实 AI 动态视频 或 Nano Banana 3D 科技底图 */}
      {videoUrl ? (
        <AbsoluteFill style={{opacity: 0.62}}>
          <OffthreadVideo
            src={resolveMedia(videoUrl)}
            muted
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transform: 'scale(1.03)',
            }}
          />
        </AbsoluteFill>
      ) : bgImageUrl ? (
        <AbsoluteFill style={{opacity: 0.46}}>
          <Img
            src={resolveMedia(bgImageUrl)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transform: `scale(1.08) translate(${driftX * 0.4}px, ${driftY * 0.4}px)`,
            }}
          />
        </AbsoluteFill>
      ) : null}

      {/* 深空电影暗角渐变遮罩，保证前景中文字体极高对比清晰度 */}
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(circle at 25% 18%, rgba(16, 44, 84, 0.58) 0%, rgba(7, 11, 24, 0.84) 55%, rgba(5, 8, 18, 0.94) 100%)',
        }}
      />

      {/* 流动极光光晕球 1 & 2（纯径向渐变实现柔和辉光，渲染提速 5 倍） */}
      <div
        style={{
          position: 'absolute',
          left: width * 0.04 + driftX * 2.2,
          top: height * 0.02 + driftY * 1.8,
          width: Math.min(width, height) * 0.78,
          height: Math.min(width, height) * 0.78,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${accentColor} 0%, rgba(56,224,255,0.16) 35%, rgba(56,224,255,0) 70%)`,
          opacity: glowPulse * 1.15,
        }}
      />
      <div
        style={{
          position: 'absolute',
          right: width * 0.01 - driftX * 1.8,
          bottom: height * 0.08 - driftY * 1.6,
          width: Math.min(width, height) * 0.72,
          height: Math.min(width, height) * 0.72,
          borderRadius: '50%',
          background: 'radial-gradient(circle, #ffd140 0%, rgba(255,209,64,0.14) 36%, rgba(255,209,64,0) 70%)',
          opacity: glowPulse * 0.85,
        }}
      />

      {/* 极细微科技网格（轻微流动） */}
      <AbsoluteFill
        style={{
          backgroundImage:
            'linear-gradient(rgba(82, 130, 210, 0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(82, 130, 210, 0.08) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          backgroundPosition: `${(frame * 0.35) % 64}px ${(frame * 0.2) % 64}px`,
        }}
      />

      {/* 缓慢上浮的科技微光粒子 */}
      <AbsoluteFill>
        {particles.map((p) => {
          const yPx = ((p.baseY * height - frame * p.speed * 1.4) % height + height) % height;
          const xPx = p.baseX * width + Math.sin((frame + p.id * 19) / 40) * 18;
          const alpha = interpolate(Math.sin((frame + p.id * 23) / 28), [-1, 1], [0.14, 0.62]);
          return (
            <div
              key={p.id}
              style={{
                position: 'absolute',
                left: xPx,
                top: yPx,
                width: p.size,
                height: p.size,
                borderRadius: '50%',
                backgroundColor: p.amber ? '#ffd140' : '#38e0ff',
                opacity: alpha,
                boxShadow: `0 0 ${p.size * 3}px ${p.amber ? '#ffd140' : '#38e0ff'}`,
              }}
            />
          );
        })}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
