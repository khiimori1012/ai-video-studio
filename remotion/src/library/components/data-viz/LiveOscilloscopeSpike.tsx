import React from 'react';
import type {MotionComponentMeta} from '../../types';
import {type MotionThemeId, useMotionStage, progress, smooth, fit} from '../../themes';

export const meta: MotionComponentMeta = {
  id: 'live-oscilloscope-spike',
  name: '实时波形流线尖峰告警',
  category: 'data-viz',
  engine: ['remotion'],
  aspectRatios: ['9:16', '16:9'],
  width: 1080, height: 1920, fps: 30, durationInFrames: 165, posterFrame: 110,
  description: '实时波形记录突发延迟，刹停后保留峰值和原因。',
  sourcePath: 'remotion/src/library/components/data-viz/LiveOscilloscopeSpike.tsx',
  warmThemeCompliant: true,
  themes: ['warm-editorial', 'cool-minimal', 'obsidian-tech'],
  narrativeRelations: ['实时监控', '延迟暴涨', '故障复盘'],
  upstreamAttribution: {
    repo: 'Vincentwei1021/video-shotcraft',
    license: 'Apache-2.0',
    recipe: 'data/chart-live-moves',
    url: 'https://github.com/Vincentwei1021/video-shotcraft/blob/16e66b021d9d33096c06a45afcfe5615e581dc72/references/shots/data/chart-live-moves.md',
  },
};

type Props = {
  theme?: MotionThemeId; title: string; metricLabel: string; unit: string;
  baselineValue: number; spikeValue: number; spikeTag: string; summary: string;
};

export const defaultProps: Props = {
  theme: 'warm-editorial', title: '刚才，为什么卡了？', metricLabel: '请求延迟',
  unit: '毫秒', baselineValue: 80, spikeValue: 176, spikeTag: '延迟峰值', summary: '队列短时拥堵，随后恢复正常',
};

const burst = 2.34;
const sample = (s: number, baseline: number, peak: number) => {
  const x = s - burst;
  const envelope = Math.exp(-0.5 * (x / 0.085) ** 2);
  const signal = Math.sin(28 * x) * 0.13 + Math.sin(49 * x) * 0.08 + Math.cos(17 * x) * 0.12;
  const steady = baseline + signal * Math.min(baseline, Math.abs(peak - baseline));
  return Math.max(0, steady * (1 - envelope) + peak * envelope);
};

export const LiveOscilloscopeSpike: React.FC<Partial<Props>> = (input) => {
  const {theme, title, metricLabel, unit, baselineValue, spikeValue, spikeTag, summary} = {...defaultProps, ...input};
  const {c, t, portrait, canvas, stage, headline, panel, pill} = useMotionStage(theme);
  // 末段做匀减速积分，停止后读数和整条曲线均不再采样新数据。
  const brake = progress(t, 2.75, 1);
  const now = Math.min(t, 2.75) + brake - brake * brake / 2;
  const zoom = smooth(progress(t, 3.35, 0.86));
  const alarm = now >= burst;
  const width = portrait ? 704 : 1350;
  const height = portrait ? 488 : 354;
  const span = 2.68;
  const baseline = Math.max(0, baselineValue);
  const peak = Math.max(0, spikeValue);
  const level = (s: number) => sample(s, baseline, peak);
  const max = Math.max(peak, baseline) || 1;
  const fractional = !Number.isInteger(baseline) || !Number.isInteger(peak);
  // 整数沿用原来的读法。小信号多留小数位，精度只随输入变化。
  const digits = fractional ? Math.min(100, Math.max(2, 2 - Math.floor(Math.log10(baseline || peak)))) : 0;
  const value = alarm ? peak : Number(level(now).toFixed(digits));
  const axis = Math.max(74, 23 + String(max).length * 17);
  const x = (s: number) => axis + (width - axis - 26) * (1 - (now - s) / span);
  const y = (s: number) => height - 32 - (height - 142) * level(s) / max;
  const peakX = x(burst);
  // 精确插入峰值点，标记与折线共用同一时间和数值。
  const times = Array.from({length: 481}, (_, i) => now - span * (1 - i / 480));
  if (alarm) times.splice(Math.ceil(480 * (1 - (now - burst) / span)), 0, burst);
  const path = times.map((s, i) => (i ? 'L' : 'M') + x(s) + ' ' + y(s)).join('');
  const tone = alarm ? c.accentDanger : c.accentPrimary;
  return <div style={canvas}><div style={stage}>
    <div style={headline}>{title}</div>
    <div style={{...panel, padding: 43, transformOrigin: '65% 50%', transform: 'scale(' + (1 + zoom * 0.023) + ')'}}>
      <div style={{display: 'flex', gap: 20, alignItems: 'center', justifyContent: 'space-between'}}>
        <b style={{fontSize: 37}}>{metricLabel}</b>
        <span style={{...pill, background: tone + '16', color: tone}}>●　{alarm ? '已捕获峰值' : '实时监测'}</span>
      </div>
      <div style={{display: 'flex', gap: 19, alignItems: 'baseline', color: tone}}>
        <strong style={{fontSize: fit(String(value), width - 140, portrait ? 132 : 106), letterSpacing: '-0.045em'}}>{value}</strong>
        <b style={{fontSize: 42}}>{unit}</b>
      </div>
      <svg width={width} height={height} style={{display: 'block', background: c.bgSoft, borderRadius: 20}}>
        {Array.from({length: 19}, (_, i) =>
          <path key={i} d={'M' + (i * width / 18) + ' 0v' + height + ' M0 ' + i * height / 8 + 'h' + width}
            stroke={c.border} fill="none"/>)}
        <path d={path + 'V' + (height - 32) + 'H' + axis + 'Z'} fill={c.accentPrimary} opacity=".07"/>
        <path d={path} fill="none" stroke={c.accentPrimary} strokeWidth="6" strokeLinejoin="round"/>
        <g fill={c.inkSecondary} fontSize="24" textAnchor="end">
          <text x={axis - 12} y="117">{max}</text><text x={axis - 12} y={height - 24}>0</text>
        </g>
        <path d={'M' + axis + ' ' + (height - 32 - (height - 142) * baseline / max) + 'H' + (width - 26)}
          stroke={c.inkSecondary} opacity=".55" strokeWidth="2" strokeDasharray="8 6"/>
        <circle cx={x(now)} cy={y(now)} r="9" fill={c.accentPrimary}/>
        {alarm && <g>
          <path d={'M' + peakX + ' 90V' + height} strokeWidth="3" strokeDasharray="10 8" stroke={c.accentDanger}/>
          <circle cx={peakX} cy={y(burst)} r="25" fill={c.accentDanger} opacity=".17"/>
          <circle cx={peakX} cy={y(burst)} r="12" stroke={c.bgSurface} strokeWidth="4" fill={c.accentDanger}/>
          <g transform={'translate(' + Math.min(width - 254, peakX - 123) + ' 15)'}>
            <rect width="246" height="65" rx="16" fill={c.accentDanger}/>
            <text x="123" y="44" textAnchor="middle" fontSize={fit(spikeTag, 226, 31)} fontWeight="700" fill="white">{spikeTag}</text>
          </g>
        </g>}
      </svg>
      <div style={{display: 'flex', justifyContent: 'space-between', fontSize: 26, color: c.inkMuted, marginTop: 16}}>
        <span>{span} 秒前</span><span>{alarm && brake === 1 ? '已暂停' : '现在'}</span>
      </div>
      <div style={{marginTop: 31, fontSize: fit(summary, width, 38), color: c.inkSecondary, fontWeight: 600}}>
        {now < burst + 0.4 ? '平时约 ' + baseline + ' ' + unit : summary}
      </div>
    </div>
  </div></div>;
};
