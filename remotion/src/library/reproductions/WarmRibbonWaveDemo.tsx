import React, {useMemo} from 'react';
import {evolvePath} from '@remotion/paths';
import {AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {getSafeStagePadding, MotionComponentMeta, WARM_THEME} from '../types';

export interface WarmRibbonWaveDemoProps extends Record<string, unknown> {
  title: string;
  subtitle: string;
  accentColor: string;
}

export const defaultProps: WarmRibbonWaveDemoProps = {
  title: '暖白丝带波纹复刻样片',
  subtitle: '仅复刻动效规律与视觉节奏 · 100% 原创暖白重写',
  accentColor: WARM_THEME.accentBlue,
};

export const meta: MotionComponentMeta = {
  id: 'warm-ribbon-wave-demo',
  name: '暖白丝带波纹复刻演示',
  category: 'transition',
  engine: ['remotion'],
  aspectRatios: ['9:16', '16:9'],
  width: 1080,
  height: 1920,
  fps: 30,
  durationInFrames: 120,
  description: '原创非侵权复刻演示组件：暖白丝带路径演化 + 节奏波纹卡点，供板块三「原片 vs 复刻」左右对比与一键入库验证。',
  sourcePath: 'remotion/src/library/reproductions/WarmRibbonWaveDemo.tsx',
  warmThemeCompliant: true,
};

export const WarmRibbonWaveDemo: React.FC<WarmRibbonWaveDemoProps> = (rawProps) => {
  const props = {...defaultProps, ...rawProps};
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const layout = getSafeStagePadding(width, height);

  const ribbonProgress = interpolate(frame, [6, 68], [0.001, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

  const wavePhase = (frame / fps) * Math.PI * 1.4;

  const ribbonPaths = useMemo(() => {
    const buildWave = (offsetY: number, amp: number, shift: number) => {
      const pts: string[] = [];
      for (let i = 0; i <= 16; i++) {
        const x = i * 52;
        const y = offsetY + Math.sin(i * 0.55 + shift) * amp;
        pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
      }
      return pts.join(' ');
    };
    return [
      {d: buildWave(140, 44, wavePhase), color: props.accentColor, width: 10, opacity: 0.9},
      {d: buildWave(172, 36, wavePhase + 0.9), color: WARM_THEME.accentOrange, width: 7, opacity: 0.8},
      {d: buildWave(204, 28, wavePhase + 1.8), color: '#CBD5E1', width: 5, opacity: 0.9},
    ];
  }, [wavePhase, props.accentColor]);

  const cardPop = spring({
    frame: Math.max(0, frame - 18),
    fps,
    config: {damping: 15, stiffness: 135},
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: WARM_THEME.bgPaper,
        fontFamily: WARM_THEME.fontSans,
        color: WARM_THEME.inkPrimary,
        paddingTop: layout.paddingTop,
        paddingRight: layout.paddingRight,
        paddingBottom: layout.paddingBottom,
        paddingLeft: layout.paddingLeft,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: layout.isPortrait ? 840 : 1220,
          backgroundColor: WARM_THEME.bgSurface,
          borderRadius: 30,
          border: `1.5px solid ${WARM_THEME.borderWarm}`,
          boxShadow: WARM_THEME.shadowCard,
          padding: layout.isPortrait ? '46px 40px' : '48px 56px',
          transform: `scale(${interpolate(cardPop, [0, 1], [0.94, 1])})`,
          display: 'flex',
          flexDirection: 'column',
          gap: 28,
        }}
      >
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <span
            style={{
              padding: '7px 16px',
              borderRadius: 999,
              backgroundColor: WARM_THEME.accentOrangeSoft,
              color: WARM_THEME.accentOrange,
              fontSize: 19,
              fontWeight: 700,
            }}
          >
            REPRODUCTION · 原创暖白复刻样片
          </span>
          <span style={{fontFamily: WARM_THEME.fontMono, fontSize: 19, color: WARM_THEME.inkMuted}}>
            {Math.round(ribbonProgress * 100)}%
          </span>
        </div>

        <div style={{fontSize: layout.isPortrait ? 44 : 50, fontWeight: 900, letterSpacing: '-0.02em'}}>
          {props.title}
        </div>

        <svg width="100%" viewBox="0 0 832 280" style={{overflow: 'visible'}}>
          {ribbonPaths.map((rp, idx) => (
            <path
              key={idx}
              d={rp.d}
              fill="none"
              stroke={rp.color}
              strokeWidth={rp.width}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={rp.opacity}
              {...evolvePath(ribbonProgress, rp.d)}
            />
          ))}
        </svg>

        <div style={{fontSize: 23, color: WARM_THEME.inkSecondary, fontWeight: 500}}>
          {props.subtitle}
        </div>
      </div>
    </AbsoluteFill>
  );
};
