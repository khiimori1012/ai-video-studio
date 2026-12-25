import React from 'react';
import type {MotionComponentMeta} from '../../types';
import {type MotionThemeId, useMotionStage, clamp, fit, progress, smooth, pop} from '../../themes';

export const meta: MotionComponentMeta = {
  id: 'multiplane-depth-stage',
  name: '多层视差景深焦点推进',
  category: 'camera',
  engine: ['remotion'],
  aspectRatios: ['9:16', '16:9'],
  width: 1080, height: 1920, fps: 30, durationInFrames: 150, posterFrame: 118,
  description: '三层卡片错速移动，选中方案居中后抬升。',
  sourcePath: 'remotion/src/library/components/camera/MultiplaneDepthStage.tsx',
  warmThemeCompliant: true,
  themes: ['warm-editorial', 'cool-minimal', 'obsidian-tech'],
  narrativeRelations: ['方案横评', '锁定主角', '特性浏览'],
  upstreamAttribution: {
    repo: 'Vincentwei1021/video-shotcraft',
    license: 'Apache-2.0',
    recipe: 'camera/depth-layer-moves',
    url: 'https://github.com/Vincentwei1021/video-shotcraft/blob/16e66b021d9d33096c06a45afcfe5615e581dc72/references/shots/camera/depth-layer-moves.md',
  },
};

type Props = {
  theme?: MotionThemeId; headline: string; subline: string; focusIndex: number; floatingPills: string[];
  cards: {title: string; data: string; summary: string; tag: string}[];
};

export const defaultProps: Props = {
  theme: 'warm-editorial', headline: '剪片，哪块盘够快？', subline: '同一段素材，连续读取速度对照',
  cards: [
    {title: '机械硬盘', data: '182 MB/s', summary: '适合归档原片', tag: '大容量'},
    {title: '移动固态盘', data: '960 MB/s', summary: '随身剪辑更方便', tag: '便携'},
    {title: '内置固态盘', data: '5.2 GB/s', summary: '多轨回放也很流畅', tag: '工作盘'},
    {title: '网络共享盘', data: '280 MB/s', summary: '适合同事共享', tag: '协作'},
  ],
  focusIndex: 2, floatingPills: ['导入原片', '实时预览', '多轨剪辑', '备份归档'],
};

export const MultiplaneDepthStage: React.FC<Partial<Props>> = (input) => {
  const {theme, headline, subline, focusIndex, floatingPills} = {...defaultProps, ...input};
  const cards = input.cards?.length ? input.cards : defaultProps.cards;
  const {c, t, portrait, w, canvas, stage, panel, headline: heading, pill} = useMotionStage(theme);
  const focus = clamp(Math.round(focusIndex), 0, cards.length - 1);
  const width = portrait ? 570 : 630;
  const pitch = width + 44;
  const from = focus === 0 ? Math.min(1, cards.length - 1) : 0;
  const travel = (focus - from) * pitch / 0.7;
  const drive = travel * smooth(progress(t, 0.28, 2.82));
  const lift = pop(progress(t, 3.1 + 8 / 30, 0.56));
  const rows = portrait ? 2 : 1;
  return <div style={canvas}><div style={stage}>
    <div style={{textAlign: 'center'}}>
      <div style={{...heading, fontSize: fit(headline, portrait ? 820 : 1600, 76), maxWidth: '100%'}}>{headline}</div>
      <div style={{fontSize: fit(subline, portrait ? 810 : 1600, 39), color: c.inkSecondary, marginTop: 24}}>{subline}</div>
    </div>
    <div style={{position: 'relative', width: '100%', height: portrait ? 924 : 748, overflow: 'hidden',
      maskImage: 'linear-gradient(to right, transparent, black 7%, black 93%, transparent)'}}>
      <div style={{position: 'absolute', inset: 0, opacity: 0.38, display: 'flex', gap: 30,
        transform: 'translateX(' + (-0.35 * drive - 160) + 'px)', filter: 'saturate(0.35)'}}>
        {Array.from({length: cards.length + 5}, (_, i) =>
          <div key={i} style={{...panel, alignSelf: 'center', minWidth: 430, height: '88%', padding: 42, boxShadow: 'none'}}>
            <div style={{width: 76, height: 76, borderRadius: 20, background: c.borderStrong}}/>
            {Array.from({length: 7 * rows}, (_, j) => <div key={j} style={{height: 14, borderRadius: 20,
              width: (j % 3 === 1 ? 54 : 91) + '%', background: c.border, marginTop: 28}}/>)}
          </div>)}
      </div>
      {cards.map((item, i) => {
        const x = pitch * (i - from) - 0.7 * drive;
        const active = i === focus ? lift : 0;
        // 过场中把字组收拢到仍可见的卡面，卡面太窄才淡去。
        const clipped = Math.max(0, Math.abs(x) + width / 2 - w / 2);
        const visible = smooth(progress(width - clipped, 180, 180));
        const contentScale = clamp((width - clipped - 98) / (width - 98), 0.33, 1);
        const strength = Math.max(0, 1 - Math.abs(x) / pitch);
        return <div key={i} style={{...panel, position: 'absolute', top: '50%', left: '50%',
          width, height: portrait ? 550 : 480, display: 'grid', alignContent: 'center',
          padding: 47, opacity: 0.58 + 0.42 * strength, borderWidth: 4, borderColor: active ? c.accentPrimary : c.border,
          transform: 'translate(-50%,-50%) translate(' + x + 'px,' + (-26 * active) + 'px) scale(' + (1 + active * 0.04) + ')'}}>
          <div style={{display: 'grid', gap: portrait ? 38 : 26, opacity: visible,
            transform: 'translateX(' + (-Math.sign(x) * clipped / 2) + 'px) scale(' + contentScale + ')'}}>
            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
              <svg width="94" height="60" viewBox="0 0 94 60">
                {[0, 1, 2].map(k => <rect key={k} x="4" y={6 + k * 18} width={k === 2 ? 56 : 82} height="10"
                  fill={k === 0 ? c.accentPrimary : c.borderStrong} rx="5"/>)}
              </svg>
              <span style={pill}>{item.tag}</span>
            </div>
            <b style={{fontSize: fit(item.title, width - 110, 46)}}>{item.title}</b>
            <strong style={{fontSize: fit(item.data, width - 110, 88), letterSpacing: '-0.05em', color: c.accentPrimary}}>{item.data}</strong>
            <span style={{fontSize: fit(item.summary, width - 110, 36), color: c.inkSecondary}}>{item.summary}</span>
          </div>
          <span style={{...pill, position: 'absolute', right: 20, top: -32,
            background: c.accentPrimary, color: '#FFF', transform: 'scale(' + active + ')'}}>当前焦点</span>
        </div>;
      })}
      {floatingPills?.map((label, i) => {
        const x = (i - from) * pitch - 1.4 * drive + 0.7 * travel;
        return <span key={i} style={{...pill, position: 'absolute', left: '50%',
          top: i % 2 ? '85%' : portrait ? '2%' : '0%', fontSize: portrait ? 32 : 37, padding: '17px 34px',
          color: c.inkSecondary, background: c.bgSurface, border: '2px solid ' + c.borderStrong, boxShadow: c.shadowCard,
          opacity: smooth(progress(w / 2 - Math.abs(x), 156, 92)),
          transform: 'translateX(-50%) translateX(' + x + 'px)'}}>
          {label}
        </span>;
      })}
    </div>
  </div></div>;
};
