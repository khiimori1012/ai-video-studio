import React from 'react';
import type {MotionComponentMeta} from '../../types';
import {type MotionThemeId, useMotionStage, fit, progress, smooth, pop} from '../../themes';

export const meta: MotionComponentMeta = {
  id: 'axis-shock-growth',
  name: '折线爆表冲顶与轴重标',
  category: 'data-viz',
  engine: ['remotion'],
  aspectRatios: ['9:16', '16:9'],
  width: 1080, height: 1920, fps: 30, durationInFrames: 165, posterFrame: 120,
  description: '折线冲过旧上限，换算刻度后直接读出提升倍数。',
  sourcePath: 'remotion/src/library/components/data-viz/AxisShockGrowth.tsx',
  warmThemeCompliant: true,
  themes: ['warm-editorial', 'cool-minimal', 'obsidian-tech'],
  narrativeRelations: ['增长爆表', '性能翻倍', '效率对比'],
  upstreamAttribution: {
    repo: 'Vincentwei1021/video-shotcraft',
    license: 'Apache-2.0',
    recipe: 'data/chart-live-moves',
    url: 'https://github.com/Vincentwei1021/video-shotcraft/blob/16e66b021d9d33096c06a45afcfe5615e581dc72/references/shots/data/chart-live-moves.md',
  },
};

type Props = {
  theme?: MotionThemeId; title: string; unit: string; oldMax: number; newMax: number;
  points: (number | {value: number; label?: string})[]; shockLabel: string; deltaBadge?: string;
};

export const defaultProps: Props = {
  theme: 'warm-editorial', title: '开了并行，快多少？', unit: '张 / 分钟', oldMax: 100, newMax: 600,
  points: [24, 39, 36, 53, 59, 71, 78, 90, 540], shockLabel: '突破旧上限',
};

// 先算好两套刻度，去掉浮点尾数，整个换轴过程共用一块留白。
const tickFormat = new Intl.NumberFormat('en-US', {useGrouping: false, maximumSignificantDigits: 15});
const scaleLabels = (max: number, count: number) =>
  Array.from({length: count + 1}, (_, i) => tickFormat.format(max * (i / count)));

export const AxisShockGrowth: React.FC<Partial<Props>> = (input) => {
  const {theme, title, unit, oldMax, newMax, points, shockLabel, deltaBadge} = {...defaultProps, ...input};
  const {c, t, portrait, canvas, stage, panel, headline, pill} = useMotionStage(theme);
  const data = (points?.length >= 2 ? points : defaultProps.points)
    .map(point => typeof point === 'number' ? {value: point, label: ''} : point);
  const values = data.map(point => Math.max(0, point.value));
  const peak = values[values.length - 1];
  const previous = values[values.length - 2];
  const delta = previous > 0 ? '达到原来的 ' + Number((peak / previous).toFixed(2)) + ' 倍'
    : '从 0 到 ' + peak + ' ' + unit;
  const old = Math.max(Number.isFinite(oldMax) ? oldMax : 0, ...values.slice(0, -1)) || 1;
  const shock = peak > old;
  const next = shock ? Math.max(Number.isFinite(newMax) ? newMax : 0, peak) : old;
  const rise = smooth(progress(t, 0.15, 1.69));
  const jump = progress(t, 1.92, 0.33);
  const rescale = shock ? smooth(progress(t, 2.86, 0.88)) : 0;
  const shake = progress(t, 2.03, 0.38);
  const impact = shock ? Math.sin(shake * 6 * Math.PI) * 9 * (1 - shake) : 0;
  const showBadge = pop(progress(t, 3.74, 0.45));
  const width = portrait ? 730 : 1390;
  const base = portrait ? 730 : 524;
  const ceiling = 218;
  const original = scaleLabels(old, 4);
  const expanded = scaleLabels(next, 8);
  const longest = Math.max(...original.concat(expanded).map(label => label.length));
  const axis = Math.min(236, Math.max(128, 42 + 20 * longest));
  const badgeWidth = Math.min(280, Math.max(154, 30 + 29 * String(peak).length));
  // 给弹出时的放大也留出余量。
  const right = Math.max(90, Math.ceil(badgeWidth * 0.56) + 4);
  const mapY = (v: number) => base - (base - ceiling) * v / (old + (next - old) * rescale);
  const x = (i: number) => axis + (width - axis - right) * i / (values.length - 1);
  const line = values.slice(0, -1).map((v, i) => (i ? 'L' : 'M') + x(i) + ' ' + mapY(v)).join('');
  const end = values.length - 2;
  const peakX = x(end + jump);
  // 从冲出旧轴的留白区直达新坐标，过渡时不能把峰值套进尚未扩大的量程。
  const finalY = base - (base - ceiling) * peak / next;
  const peakY = mapY(previous) * (1 - jump) + jump * (shock ? (1 - rescale) * 107 + rescale * finalY : finalY);
  const tone = shock ? c.accentSecondary : c.accentPrimary;
  const ticks = (labels: string[], alpha: number, offset: number) =>
    labels.map((label, i) => {
      const y = base - (base - ceiling) * i / (labels.length - 1);
      return <g key={i} opacity={alpha}>
        <text opacity={Math.max(0, alpha * 2 - 1)} x={axis - 22 + offset} y={y + 10} textAnchor="end" fontSize={fit(label, axis - 42, 28)} fill={c.inkSecondary}>{label}</text>
        <path d={'M' + axis + ' ' + y + 'H' + (width - 8)} stroke={c.border} strokeWidth="2"/>
      </g>;
    });
  return <div style={canvas}><div style={stage}>
    <div style={headline}>{title}</div>
    <div style={{...panel, padding: portrait ? 32 : 38}}>
      <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
        <span style={pill}>{unit}</span>
        <strong style={{display: 'inline-block', fontSize: fit(deltaBadge || delta, portrait ? 480 : 840, portrait ? 42 : 52), color: c.accentPrimary,
          transform: 'scale(' + showBadge + ')'}}>{deltaBadge || delta}</strong>
      </div>
      <svg width={width} height={base + 77} style={{display: 'block', marginTop: 12}}>
        {ticks(original, 1 - rescale, -rescale * 26)}
        {ticks(expanded, rescale, (1 - rescale) * 32)}
        <path d={'M' + axis + ' ' + (mapY(old) + impact) + 'H' + width}
          stroke={c.accentSecondary} strokeWidth="3" strokeDasharray="10 9" opacity={1 - rescale * 0.64}/>
        <path d={line} stroke={c.accentPrimary} strokeLinecap="round" strokeLinejoin="round" fill="none"
          pathLength={1} strokeDasharray="1" strokeDashoffset={1 - rise} strokeWidth="8"/>
        {values.slice(0, -1).map((v, i) => <circle key={i} cx={x(i)} cy={mapY(v)} r="8"
          opacity={rise >= i / Math.max(1, end) ? 1 : 0} fill={c.bgSurface} stroke={c.accentPrimary} strokeWidth="5"/>)}
        {jump > 0 && <path d={'M' + x(end) + ' ' + mapY(previous) + 'L' + peakX + ' ' + peakY}
          stroke={tone} strokeWidth={shock ? 14 : 8} strokeLinecap="round"/>}
        <g transform={'translate(' + peakX + ' ' + peakY + ') scale(' + pop(progress(t, 2.13, 0.33)) + ')'}>
          <circle r="16" fill={tone} stroke={c.bgSurface} strokeWidth="5"/>
          <rect x={-badgeWidth / 2} y="-90" rx="19" width={badgeWidth} height="64" fill={tone}/>
          <text x="0" y="-44" fontSize={fit(String(peak), badgeWidth - 30, 41)} textAnchor="middle" fontWeight="760" fill="#fff">{peak}</text>
        </g>
        <text x={axis} y={ceiling - 36} opacity={shock ? progress(t, 2.04, 0.17) * (1 - rescale) : 0}
          fill={c.accentSecondary} fontSize="37" fontWeight="700">{shockLabel}</text>
        <g fill={c.inkSecondary}>
          {data.map(({label}, i) => {
            const caption = i === end ? (label ? label + ' ' : '') + previous : label;
            if (!caption) return null;
            const space = Math.min(168, x(1) - x(0) - 4);
            return <text key={i} x={x(i)} y={base + 54} textAnchor="middle"
              fontSize={fit(String(caption), space, 30)} opacity={i > end ? jump : Number(rise >= i / Math.max(1, end))}>
              {caption}
            </text>;
          })}
        </g>
      </svg>
    </div>
  </div></div>;
};
