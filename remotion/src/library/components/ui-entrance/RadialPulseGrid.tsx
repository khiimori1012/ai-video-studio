import React from 'react';
import type {MotionComponentMeta} from '../../types';
import {type MotionThemeId, useMotionStage, fit, clamp, progress, smooth} from '../../themes';

export const meta: MotionComponentMeta = {
  id: 'radial-pulse-grid',
  name: '点阵波纹扩散上电',
  category: 'ui-entrance',
  engine: ['remotion'],
  aspectRatios: ['9:16', '16:9'],
  width: 1080, height: 1920, fps: 30, durationInFrames: 120, posterFrame: 64,
  description: '节点从一处向外亮起，再从边缘汇回中心。',
  sourcePath: 'remotion/src/library/components/ui-entrance/RadialPulseGrid.tsx',
  warmThemeCompliant: true,
  themes: ['warm-editorial', 'cool-minimal', 'obsidian-tech'],
  narrativeRelations: ['系统上电', '覆盖扩散', '节点传播', '章节转场'],
  upstreamAttribution: {
    repo: 'Vincentwei1021/video-shotcraft',
    license: 'Apache-2.0',
    recipe: 'ui-entrance/radial-wave',
    url: 'https://github.com/Vincentwei1021/video-shotcraft/blob/16e66b021d9d33096c06a45afcfe5615e581dc72/references/shots/ui-entrance/radial-wave.md',
  },
};

type Props = {
  theme?: MotionThemeId; title: string; subtitle: string; badge: string;
  origin: {x?: number; y?: number}; cols?: number; rows?: number;
};

export const defaultProps: Props = {
  theme: 'warm-editorial', title: '全屋联网', subtitle: '走到卧室，视频也没断',
  badge: '漫游测试  ·  无缝切换', origin: {x: 0.5, y: 0.5},
};

export const RadialPulseGrid: React.FC<Partial<Props>> = (input) => {
  const {theme, title, subtitle, badge, rows, cols} = {...defaultProps, ...input};
  const origin = {x: clamp(input.origin?.x ?? 0.5, 0, 1), y: clamp(input.origin?.y ?? 0.5, 0, 1)};
  const {c, t, portrait, canvas, stage, headline, pill} = useMotionStage(theme);
  const nx = clamp(Math.round(cols ?? (portrait ? 11 : 17)), 5, 25);
  const ny = clamp(Math.round(rows ?? (portrait ? 13 : 9)), 5, 21);
  const max = Math.hypot(Math.max(origin.x, 1 - origin.x), Math.max(origin.y, 1 - origin.y));
  const appear = smooth(progress(t, 0.43, 0.82));
  const width = portrait ? 790 : 1580;
  const height = portrait ? 1130 : 848;
  const radius = Math.min(17, width / nx * 0.21, height / ny * 0.21);
  return <div style={canvas}><div style={stage}>
    <svg width={width} height={height} style={{position: 'absolute', overflow: 'visible'}}>
      {Array.from({length: nx * ny}, (_, i) => {
        const x = (i % nx) / (nx - 1);
        const y = Math.floor(i / nx) / (ny - 1);
        const d = Math.hypot(x - origin.x, y - origin.y) / max;
        const w1 = progress(t, 0.06 + d * 1.15, 0.5);
        const scale = w1 * (1 + 0.5 * Math.sin(w1 * Math.PI));
        const pulse = Math.sin(Math.PI * progress(t, 1.93 + (1 - d) * 1.35, 0.53)) ** 2;
        const hot = Math.sin(w1 * Math.PI) + pulse;
        return <g key={i} transform={'translate(' + (x * width) + ',' + (y * height) + ')'}>
          <circle r={radius * 0.39} fill={c.borderStrong}/>
          <circle r={radius * (scale + 0.42 * pulse)} fill={c.accentPrimary} opacity={Math.min(1, 0.28 + 0.72 * hot)}/>
          <circle r={radius * (1.08 + hot * 0.75)} stroke={pulse > 0.01 ? c.accentSecondary : c.accentPrimary} strokeWidth={3} fill="none" opacity={hot * 0.52}/>
          <circle r={radius * 0.47} fill={c.isDark ? c.accentSecondary : '#FFFFFF'} opacity={hot}/>
        </g>;
      })}
    </svg>
    <div style={{position: 'relative', textAlign: 'center', opacity: smooth(progress(t, 0.28, 0.28)),
      background: c.bgCanvas, boxShadow: '0 0 38px 30px ' + c.bgCanvas, borderRadius: 90,
      padding: '34px 38px', maxWidth: portrait ? 694 : 1240, transform: 'translateY(' + 36 * (1 - appear) + 'px)'}}>
      <div style={{opacity: appear}}>
      <span style={pill}>{badge}</span>
      <div style={{...headline, fontSize: fit(title, portrait ? 680 : 1200, portrait ? 118 : 140), maxWidth: '100%', margin: '20px 0'}}>{title}</div>
      <div style={{fontSize: fit(subtitle, portrait ? 680 : 1200, portrait ? 43 : 50), color: c.inkSecondary, fontWeight: 550}}>{subtitle}</div>
      </div>
    </div>
  </div></div>;
};
