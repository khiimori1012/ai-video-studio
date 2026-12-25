import React from 'react';
import type {MotionComponentMeta} from '../../types';
import {type MotionThemeId, useMotionStage, progress, pop, fit} from '../../themes';

export const meta: MotionComponentMeta = {
  id: 'gauge-selftest-readout',
  name: '仪表盘满弧自检读数',
  category: 'data-viz',
  engine: ['remotion'],
  aspectRatios: ['9:16', '16:9'],
  width: 1080, height: 1920, fps: 30, durationInFrames: 140, posterFrame: 95,
  description: '三根指针依次扫满刻度，回摆定住时揭晓读数。',
  sourcePath: 'remotion/src/library/components/data-viz/GaugeSelftestReadout.tsx',
  warmThemeCompliant: true,
  themes: ['warm-editorial', 'cool-minimal', 'obsidian-tech'],
  narrativeRelations: ['跑分揭晓', '仪表自检', '多维指标'],
  upstreamAttribution: {
    repo: 'Vincentwei1021/video-shotcraft',
    license: 'Apache-2.0',
    recipe: 'data/gauge-readout-moves',
    url: 'https://github.com/Vincentwei1021/video-shotcraft/blob/16e66b021d9d33096c06a45afcfe5615e581dc72/references/shots/data/gauge-readout-moves.md',
  },
};

type Gauge = {label: string; value: number; max: number; unit: string; redZone: number};
type Props = {theme?: MotionThemeId; title: string; statusLoading: string; statusReady: string; gauges: Gauge[]};

export const defaultProps: Props = {
  theme: 'warm-editorial', title: '剪辑工作站自检', statusLoading: '检测中…', statusReady: '就绪',
  gauges: [
    {label: '处理器负载', value: 64, max: 100, unit: '%', redZone: 90},
    {label: '内存占用', value: 38, max: 64, unit: 'GB', redZone: 56},
    {label: '核心温度', value: 57, max: 100, unit: '°C', redZone: 85},
  ],
};

const stagger = 4 / 30;
const settle = 1.86;

// 按回程角度选择阻尼，使欠阻尼阶跃的第一次越位约为 8°。
const needleAngle = (age: number, target: number) => {
  const sweep = progress(age, 0.31, 0.4);
  if (sweep < 1) return 270 * (1 - (1 - sweep) ** 3);
  if (age >= settle || target === 270) return target;
  const time = age - 0.71;
  const omega = Math.PI / 0.35;
  const decay = Math.log(Math.max(3, (270 - target) / 8)) / 0.35;
  const error = Math.exp(-decay * time) * (Math.cos(omega * time) + decay / omega * Math.sin(omega * time));
  return Math.max(0, target + (270 - target) * error * (1 - progress(age, 1.41, 0.45)));
};

export const GaugeSelftestReadout: React.FC<Partial<Props>> = (input) => {
  const {theme, title, gauges, statusLoading, statusReady} = {...defaultProps, ...input};
  const {c, t, portrait, canvas, stage, panel, headline, pill} = useMotionStage(theme);
  const dials = gauges?.length ? gauges.slice(0, 3) : defaultProps.gauges;
  const ready = t >= settle + stagger * (dials.length - 1);
  return <div style={canvas}><div style={{...stage, gap: portrait ? 38 : 65}}>
    <div style={{textAlign: 'center'}}>
      <div style={{...headline, maxWidth: '100%'}}>{title}</div>
      <span style={{...pill, marginTop: 24, fontSize: 31, color: ready ? c.accentPositive : c.inkSecondary,
        background: ready ? c.accentPositive + '16' : c.bgSurfaceAlt}}>●　{ready ? statusReady : statusLoading}</span>
    </div>
    <div style={{display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap',
      width: portrait ? 818 : 1680, gap: 28}}>
      {dials.map(({label, value, max, unit, redZone}, i) => {
        const age = t - i * stagger;
        const valid = Number.isFinite(max) && max > 0;
        const ratio = valid ? Math.max(0, Math.min(1, value / max)) : 0;
        const angle = needleAngle(age, 270 * ratio);
        const reveal = age < settle ? 0 : 0.38 + 0.62 * pop(progress(age, settle, 0.44));
        const tone = valid && value >= redZone ? c.accentDanger : c.accentPrimary;
        const large = portrait && i === 0;
        const size = portrait ? large ? 475 : 338 : 460;
        return <div key={i} style={{...panel, textAlign: 'center', padding: large ? '12px 80px 25px' : '18px 22px 27px'}}>
          <svg width={size} height={size * 0.82} viewBox="0 0 400 328" style={{display: 'block'}}>
            <g transform="translate(200 197)">
              <path d="M-122 122A172.53 172.53 0 1 1 122 122" pathLength="270" stroke={c.borderStrong} opacity={0.2 + 0.8 * progress(age, 0, 0.3)}
                fill="none" strokeWidth="13" strokeLinecap="round"/>
              <path d="M-122 122A172.53 172.53 0 1 1 122 122" pathLength="270" stroke={tone}
                fill="none" strokeWidth="13" strokeLinecap="round" strokeDasharray="270"
                strokeDashoffset={270 - angle} opacity={angle > 0 ? 1 : 0}/>
              {Array.from({length: 49}, (_, k) => {
                const lit = k * 270 / 48 <= angle && age > 0.31;
                const major = k % 6 === 0;
                return <path key={k} transform={'rotate(' + (270 * k / 48 - 135) + ')'}
                  d={major ? 'M0 -147v25' : 'M0 -147v13'} strokeWidth={major ? 6 : 3} strokeLinecap="round"
                  stroke={valid && k / 48 >= redZone / max ? c.accentDanger : lit ? tone : c.borderStrong}/>;
              })}
              <g transform={'rotate(' + (angle - 135) + ')'}>
                <path d="M-9 15L-3 -124Q0 -151 3 -124L9 15Z" fill={tone}/>
              </g>
              <circle r="22" fill={c.inkPrimary}/><circle r="8" fill={c.bgSurface}/>
              <g fontSize="24" fontWeight="600" fill={c.inkSecondary} textAnchor="middle">
                <text x="-59" y="112">0</text><text x="59" y="112">{valid ? max : '—'}</text>
              </g>
            </g>
          </svg>
          <div style={{fontSize: fit(String(value) + unit, size - 24, size * 0.17), fontWeight: 780, marginTop: -17, color: tone,
            transform: 'scale(' + reveal + ')'}}>{value}<span style={{fontSize: '0.53em'}}> {unit}</span></div>
          <div style={{fontSize: fit(label, size - 30, large ? 36 : 32), fontWeight: 630, color: c.inkSecondary}}>{label}</div>
        </div>;
      })}
    </div>
  </div></div>;
};
