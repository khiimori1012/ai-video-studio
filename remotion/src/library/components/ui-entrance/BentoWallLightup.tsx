import React from 'react';
import type {MotionComponentMeta} from '../../types';
import {type MotionThemeId, useMotionStage, fit, progress, pop, smooth} from '../../themes';

export const meta: MotionComponentMeta = {
  id: 'bento-wall-lightup',
  name: '整墙模块原位点亮',
  category: 'ui-entrance',
  engine: ['remotion'],
  aspectRatios: ['9:16', '16:9'],
  width: 1080, height: 1920, fps: 30, durationInFrames: 150, posterFrame: 108,
  description: '六块监控卡先暗后亮，沿边流光带出各项实测数据。',
  sourcePath: 'remotion/src/library/components/ui-entrance/BentoWallLightup.tsx',
  warmThemeCompliant: true,
  themes: ['warm-editorial', 'cool-minimal', 'obsidian-tech'],
  narrativeRelations: ['功能总览', '工具全貌', '模块逐一亮灯'],
  upstreamAttribution: {
    repo: 'Vincentwei1021/video-shotcraft',
    license: 'Apache-2.0',
    recipe: 'ui-entrance/wall-reveal-moves',
    url: 'https://github.com/Vincentwei1021/video-shotcraft/blob/16e66b021d9d33096c06a45afcfe5615e581dc72/references/shots/ui-entrance/wall-reveal-moves.md',
  },
};

type Card = {title: string; metric: string; detail: string; badge?: string; featured?: boolean};
type Props = {theme?: MotionThemeId; kicker: string; title: string; cards: Card[]};

export const defaultProps: Props = {
  theme: 'warm-editorial', kicker: '家庭云盘  /  负载实测', title: '备份时，谁最忙？',
  cards: [
    {title: '处理器', metric: '36%', detail: '四核同时转码', badge: '稳定'},
    {title: '内存', metric: '5.8 GB', detail: '还有两成余量', badge: '占用'},
    {title: '写入', metric: '112 MB/s', detail: '连续写入大文件', badge: '峰值'},
    {title: '磁盘温度', metric: '39 °C', detail: '风扇低速运行', badge: '正常'},
    {title: '响应耗时', metric: '8 ms', detail: '局域网内访问', badge: '中位'},
    {title: '网络带宽', metric: '96%', detail: '千兆网接近满载', badge: '瓶颈', featured: true},
  ],
};

export const BentoWallLightup: React.FC<Partial<Props>> = (input) => {
  const {theme, kicker, title, cards} = {...defaultProps, ...input};
  const {c, t, portrait, canvas, stage, panel, pill, headline} = useMotionStage(theme);
  const push = smooth(progress(t, 3.14, 0.78));
  const cols = portrait ? 2 : 3;
  const content = cards?.length ? cards.slice(0, 6) : defaultProps.cards;
  const height = portrait ? 288 : 294;
  return <div style={canvas}><div style={stage}>
    <div style={{textAlign: 'center'}}>
      <span style={pill}>{kicker}</span>
      <div style={{...headline, margin: '20px auto 0', maxWidth: 800}}>{title}</div>
    </div>
    <div style={{width: portrait ? 800 : 1600, transform: 'scale(' + (1 + 0.03 * push) + ')'}}>
      {Array.from({length: Math.ceil(content.length / cols)}, (_, row) =>
        <div key={row} style={{display: 'flex', gap: 22, marginBottom: 22}}>
          {content.slice(row * cols, (row + 1) * cols).map((card, k) => {
            const i = row * cols + k;
            const age = t - 0.65 - i * 0.36;
            const trace = progress(age, 0, 0.46);
            const light = progress(age, 0.235, 0.43);
            const tone = card.featured ? c.accentSecondary : c.accentPrimary;
            const weight = portrait ? 1 : (row ? k === 2 : k === 0) ? 1.44 : 1;
            const width = portrait ? 389 : 1556 * weight / 3.44;
            const rim = 2 * (width + height - 8 - 4 * 34) + 2 * Math.PI * 34;
            const cool = smooth(progress(age, 0.46, 0.38));
            return <div key={k} style={{
              ...panel, width, height, padding: portrait ? 30 : 36,
              borderColor: light ? tone + '45' : c.border, background: light ? c.bgSurface : c.bgSurfaceAlt,
              boxShadow: light ? c.shadowCard : 'none',
            }}>
              {trace > 0 && <svg width={width - 4} height={height - 4} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
                {[trace, 0.24, 0.14, 0.06, 0.009].map((length, n) =>
                  <rect key={n} x="0" y="0" width="100%" height="100%" rx="34" fill="none"
                    stroke={tone} strokeWidth={n === 0 ? 3 : n === 4 ? 10 : 5} strokeLinecap="round"
                    strokeDasharray={length * rim + ' ' + (1 - length) * rim} strokeDashoffset={(length - trace) * rim}
                    opacity={n ? (0.12 + n * 0.21) * Math.min(1, trace * 12) * (1 - cool)
                      : 0.95 - (card.featured ? 0.35 : 0.72) * cool}/>)}
              </svg>}
              <div style={{opacity: 0.28 + light * 0.72, transform: 'translateY(' + 10 * (1 - pop(light)) + 'px) scale(' + (0.94 + 0.06 * pop(light)) + ')'}}>
                <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                  <b style={{fontSize: fit(card.title, width - 176, 33)}}>{card.title}</b>
                  {card.badge && <span style={{...pill, padding: '7px 14px', fontSize: 23, color: tone,
                    background: card.featured ? c.accentSecondarySoft : c.accentPrimarySoft}}>{card.badge}</span>}
                </div>
                <div style={{fontSize: fit(card.metric, width - 69, portrait ? 62 : 71), fontWeight: 780, letterSpacing: '-0.045em',
                  color: card.featured ? tone : c.inkPrimary, margin: '20px 0 24px'}}>{card.metric}</div>
                <div style={{color: c.inkSecondary, fontSize: fit(card.detail, width - 76, 28)}}>{card.detail}</div>
              </div>
            </div>;
          })}
        </div>)}
    </div>
  </div></div>;
};
