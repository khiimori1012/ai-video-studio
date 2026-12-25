import React from 'react';
import {Img} from 'remotion';
import type {MotionComponentMeta} from '../../types';
import {type MotionThemeId, useMotionStage, progress, smooth, clamp, fit} from '../../themes';

export const meta: MotionComponentMeta = {
  id: 'before-after-scrub',
  name: '前后对比滑块拉幕',
  category: 'data-viz',
  engine: ['remotion'],
  aspectRatios: ['9:16', '16:9'],
  width: 1080, height: 1920, fps: 30, durationInFrames: 150, posterFrame: 96,
  description: '先快甩再慢扫，在同一位置对照优化前后的表现。',
  sourcePath: 'remotion/src/library/components/data-viz/BeforeAfterScrub.tsx',
  warmThemeCompliant: true,
  themes: ['warm-editorial', 'cool-minimal', 'obsidian-tech'],
  narrativeRelations: ['前后对比', '提速实测', '画质增强'],
  upstreamAttribution: {
    repo: 'Vincentwei1021/video-shotcraft',
    license: 'Apache-2.0',
    recipe: 'data/before-after-slider-scrub',
    url: 'https://github.com/Vincentwei1021/video-shotcraft/blob/16e66b021d9d33096c06a45afcfe5615e581dc72/references/shots/data/before-after-slider-scrub.md',
  },
};

type Metric = {label: string; value: string; barPct?: number};
type Props = {
  theme?: MotionThemeId; title: string; beforeLabel: string; afterLabel: string;
  beforeImageUrl?: string; afterImageUrl?: string;
  beforeMetrics: Metric[]; afterMetrics: Metric[];
};

export const defaultProps: Props = {
  theme: 'warm-editorial', title: '首屏快了多少？', beforeLabel: '优化前', afterLabel: '优化后',
  beforeMetrics: [{label: '首屏耗时', value: '3.8 秒'}, {label: '资源体积', value: '6.4 MB'}],
  afterMetrics: [{label: '首屏耗时', value: '0.9 秒'}, {label: '资源体积', value: '1.2 MB'}],
};

// 位置和时长固定，两段路程不同。用缓动的峰速比控制快慢反差。
const position = (t: number) => {
  const slow = progress(t, 1.9, 1.6);
  const power = (0.695 * 1.5 / 0.4) / (5 * 0.30 / 1.6);
  const scan = slow < 0.5 ? (2 * slow) ** power / 2 : 1 - (2 * (1 - slow)) ** power / 2;
  return 0.08 - 0.015 * smooth(progress(t, 10 / 30, 5 / 30))
    + 0.695 * smooth(progress(t, 0.5, 0.4))
    - 0.06 * smooth(progress(t, 0.9, 0.4)) - 0.30 * scan;
};

export const BeforeAfterScrub: React.FC<Partial<Props>> = (input) => {
  const {theme, title, beforeLabel, afterLabel, beforeImageUrl, afterImageUrl, beforeMetrics, afterMetrics} =
    {...defaultProps, ...input};
  const {t, c, portrait, canvas, stage, headline, panel, pill} = useMotionStage(theme);
  const [failedPair, setFailedPair] = React.useState<string>();
  const pair = JSON.stringify([beforeImageUrl, afterImageUrl]);
  const useImages = beforeImageUrl && afterImageUrl && pair !== failedPair;
  const count = Math.min(3, beforeMetrics?.length ?? 0, afterMetrics?.length ?? 0);
  const groups = count ? [beforeMetrics.slice(0, count), afterMetrics.slice(0, count)]
    : [defaultProps.beforeMetrics, defaultProps.afterMetrics];
  // 每项两侧共用量程。文本无法比较时，只列数值，不编造长度。
  const fraction = (i: number, j: number) => {
    const [a, b] = groups.map(group => group[j]);
    if (a.value !== b.value && a.barPct != null && b.barPct != null) {
      return clamp(groups[i][j].barPct ?? 0, 0, 100) / 100;
    }
    const values = [a, b].map(m => parseFloat(m.value));
    const units = [a, b].map(m => String(m.value).replace(/^[\d.]+/, '').trim());
    return values.every(Number.isFinite) && units[0] === units[1]
      ? Math.max(0, values[i]) / Math.max(0.001, ...values) : 0;
  };
  const split = position(t) * 100 + '%';
  const speed = Math.abs(position(t) - position(t - 0.01)) * 100;
  return <div style={canvas}><div style={stage}>
    <div style={headline}>{useImages && title === defaultProps.title ? '画面对照' : title}</div>
    <div style={{...panel, width: portrait ? 808 : 1560, padding: portrait ? 34 : 44}}>
      <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: 32}}>
        {[afterLabel, beforeLabel].map((label, i) =>
          <span key={i} style={{...pill, fontSize: fit(label, 282, 32)}}>
            {label}
          </span>)}
      </div>
      <div style={{height: useImages ? (portrait ? 770 : 502) : (portrait ? 434 : 330), borderRadius: 22, overflow: 'hidden', position: 'relative'}}>
        {[beforeImageUrl, afterImageUrl].map((src, i) =>
          <div key={i} style={{position: 'absolute', inset: 0,
            clipPath: i ? 'inset(0 calc(100% - ' + split + ') 0 0)' : undefined}}>
            {useImages && src
              ? <Img key={src} src={src} maxRetries={0} onError={() => setFailedPair(pair)}
                  style={{width: '100%', height: '100%', objectFit: 'contain'}}/>
              : <div style={{position: 'absolute', inset: 0, background: c.bgSoft}}>
                  {groups[i].map((_, j) => <div key={j} style={{position: 'absolute',
                    top: (j * 100 / groups[i].length) + '%', height: (100 / groups[i].length) + '%',
                    left: '3%', right: '3%', boxSizing: 'border-box', padding: '19px 0',
                    display: 'flex', gap: 6, alignItems: 'end', borderBottom: '2px solid ' + c.border}}>
                    {Array.from({length: 22}, (_, k) => <div key={k} style={{height: '100%', flex: 1, display: 'flex',
                      alignItems: 'end', background: c.accentPrimarySoft, borderRadius: 6}}>
                      <div style={{width: '100%', height: 100 * fraction(i, j) + '%',
                        background: j === 0 ? c.accentPrimary : c.accentSecondary, borderRadius: 6}}/>
                    </div>)}
                  </div>)}
                </div>}
          </div>)}
        <div style={{position: 'absolute', top: 0, bottom: 0, left: split, width: 6,
          transform: 'translateX(-50%)', background: c.inkPrimary}}>
          <div style={{position: 'absolute', top: '50%', left: '50%', width: 78, height: 78, borderRadius: '50%',
            display: 'grid', placeItems: 'center', background: c.inkPrimary, color: c.bgSurface, boxShadow: c.shadowCard,
            transform: 'translate(-50%, -50%) scaleX(' + (1 + 0.18 * Math.min(1, speed / 2.60625)) + ')'}}>
            <svg width="54" height="42" viewBox="0 0 54 42">
              <path d="M19 8L6 21L19 34M35 8L48 21L35 34" stroke="currentColor" strokeWidth="5" fill="none"/>
            </svg>
          </div>
        </div>
      </div>
      {!useImages && <div style={{display: 'grid', gap: 16, marginTop: 24}}>
        {groups[0].map((metric, j) => <div key={j} style={{display: 'grid', alignItems: 'center', textAlign: 'center',
          gridTemplateColumns: '1fr 0.7fr 1fr', borderTop: '2px solid ' + c.border, paddingTop: 16}}>
          <b style={{fontSize: fit(groups[1][j].value, portrait ? 250 : 480, 52)}}>{groups[1][j].value}</b>
          <span style={{fontSize: fit(metric.label, portrait ? 180 : 340, 30), color: j === 0 ? c.accentPrimary : c.accentSecondary}}>{metric.label}</span>
          <b style={{fontSize: fit(metric.value, portrait ? 250 : 480, 52)}}>{metric.value}</b>
        </div>)}
      </div>}
    </div>
  </div></div>;
};
