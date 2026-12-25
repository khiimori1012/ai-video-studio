import React from 'react';
import type {MotionComponentMeta} from '../../types';
import {type MotionThemeId, useMotionStage, fit, progress, pop, smooth} from '../../themes';

export const meta: MotionComponentMeta = {
  id: 'progressive-spec-card',
  name: '详情比价卡逐字段装配',
  category: 'ui-entrance',
  engine: ['remotion'],
  aspectRatios: ['9:16', '16:9'],
  width: 1080, height: 1920, fps: 30, durationInFrames: 172, posterFrame: 124,
  description: '从图标填到报价，划掉旧价，再把关键卖点逐行标亮。',
  sourcePath: 'remotion/src/library/components/ui-entrance/ProgressiveSpecCard.tsx',
  warmThemeCompliant: true,
  themes: ['warm-editorial', 'cool-minimal', 'obsidian-tech'],
  narrativeRelations: ['主机比价', '收费变免费', '卖点拆解'],
  upstreamAttribution: {
    repo: 'Vincentwei1021/video-shotcraft',
    license: 'Apache-2.0',
    recipe: 'ui-entrance/product-card-progressive-assemble',
    url: 'https://github.com/Vincentwei1021/video-shotcraft/blob/16e66b021d9d33096c06a45afcfe5615e581dc72/references/shots/ui-entrance/product-card-progressive-assemble.md',
  },
};

type Props = {
  theme?: MotionThemeId; cursorLabel: string; badge: string; title: string; tags: string[];
  oldPrice: string; newPrice: string; priceBadge: string;
  bullets: {text: string; highlight: string}[]; ctaText: string;
};

export const defaultProps: Props = {
  theme: 'warm-editorial', cursorLabel: '填入', badge: '桌面工具', title: '离线照片整理助手',
  tags: ['本地运行', '批量整理', '免登录'], oldPrice: '¥ 128 / 年', newPrice: '免费',
  priceBadge: '社区版', ctaText: '打开本地相册',
  bullets: [
    {text: '照片留在硬盘，全程不上传', highlight: '全程不上传'},
    {text: '按拍摄日期，自动归档', highlight: '自动归档'},
    {text: '找出重复照片，先预览再删', highlight: '先预览再删'},
  ],
};

export const ProgressiveSpecCard: React.FC<Partial<Props>> = (input) => {
  const {theme, cursorLabel, badge, title, oldPrice, newPrice, priceBadge, ctaText} = {...defaultProps, ...input};
  const tags = input.tags?.length ? input.tags.slice(0, 5) : defaultProps.tags;
  const bullets = input.bullets?.length ? input.bullets : defaultProps.bullets;
  const {c, t, portrait, canvas, stage, panel, pill} = useMotionStage(theme);
  const starts = [0.25, 0.85, 1.22, 1.7, 2.64, 3.93, 4.45];
  const strike = smooth(progress(t, 1.88, 0.32));
  // 以秒计算有阻尼的弹簧，不把弹出时刻舍入到整帧。
  const age = progress(t, 2.09, 0.6) * 0.6;
  const price = 1 - Math.exp(-7 * age) * (Math.cos(13 * age) + 7 / 13 * Math.sin(13 * age))
    * (1 - smooth(progress(age, 0.44, 0.16)));
  const fill = smooth(progress(t, 3.95, 0.49));
  const boxes = portrait
    ? [[44,44,678,260], [44,330,678,92], [44,448,678,76], [44,550,678,152], [44,728,678,260], [44,1014,678,104]]
    : [[60,60,608,365], [60,459,608,92], [60,585,608,76], [738,66,658,152], [738,252,658,260], [738,546,658,104]];
  const index = boxes.reduce((n, _, i) => t >= starts[i] ? i : n, 0);
  const next = Math.min(5, index + 1);
  const move = smooth(progress(t, starts[next] - 0.22, 0.22));
  const [left, top, width, height] = boxes[index].map((v, i) => v + (boxes[next][i] - v) * move);
  const slot = (n: number, children: React.ReactNode) => {
    const [x, y, w, h] = boxes[n];
    const shown = progress(t, starts[n], 0.24);
    return <div style={{
      position: 'absolute', left: x, top: y, width: w, height: h, display: 'grid', alignItems: 'center',
      borderRadius: 23, background: shown ? 'transparent' : c.bgSurfaceAlt, whiteSpace: 'nowrap',
    }}>
      <div style={{width: '100%', opacity: shown, transform: 'translateY(' + (1 - smooth(shown)) * 14 + 'px)'}}>
        {children}
      </div>
    </div>;
  };
  const tagWidth = (boxes[2][2] + 12) / tags.length - 12;
  const tagSize = Math.min(...tags.map(tag => fit(tag, tagWidth - 30, 28)));
  return <div style={canvas}><div style={stage}>
    <div style={{...panel, width: portrait ? 770 : 1460, height: portrait ? 1166 : 724,
      transform: 'scale(' + (0.98 + 0.03 * smooth(progress(t, 0, 4.42))) + ')'}}>
        {slot(0, <div style={{background: c.accentPrimarySoft, borderRadius: 23,
          position: 'relative', display: 'grid', placeItems: 'center', height: portrait ? 260 : 365}}>
          <svg width={portrait ? 330 : 438} viewBox="0 0 340 220" fill="none">
            {[-14, 12, -3].map((a, i) =>
              <g key={a} transform={'rotate(' + a + ' 170 116)'}>
                <rect x="64" y="39" width="212" height="150" rx="26" fill={c.bgSurface} stroke={c.border} strokeWidth="2"/>
                <rect x="75" y="50" width="190" height="128" rx="17" fill={[c.accentSecondary, c.accentPositive, c.accentPrimary][i]}/>
                <circle cx="211" cy="85" r="19" fill="#FFF2CE"/>
                <path d="M75 141L129 85L191 145L221 119L265 155V160Q265 178 248 178H92Q75 178 75 161Z" fill="white" opacity=".85"/>
              </g>)}
          </svg>
          <span style={{...pill, background: c.bgSurface, position: 'absolute', top: 18, left: 18, fontSize: 23}}>{badge}</span>
        </div>)}
        {slot(1, <div style={{fontSize: fit(title, boxes[1][2] - 5, 64), letterSpacing: '-0.04em', fontWeight: 800}}>{title}</div>)}
        {slot(2, <div style={{display: 'flex', gap: 12}}>
          {tags.map((tag, i) => <span key={i} style={{...pill, fontSize: tagSize, padding: '12px 15px',
            transform: 'scale(' + pop(progress(t, 1.22 + 0.08 * i, 0.32)) + ')'}}>{tag}</span>)}
        </div>)}
        {slot(3, <div style={{display: 'grid', gridTemplateColumns: '192px 1fr 148px', alignItems: 'center', gap: 10, textAlign: 'center'}}>
          <div style={{transform: 'scale(' + (1 - 0.23 * strike) + ')'}}>
            <span style={{position: 'relative', fontSize: fit(oldPrice, 192, 44), color: strike ? c.inkSecondary : c.inkPrimary}}>
              {oldPrice}
              <i style={{position: 'absolute', top: '48%', left: 0, width: strike * 100 + '%', height: 5, background: c.accentDanger}}/>
            </span>
          </div>
          <strong style={{fontSize: fit(newPrice, boxes[3][2] - 390, 88), color: c.accentPrimary,
            transform: 'scale(' + price + ')'}}>{newPrice}</strong>
          {priceBadge && <span style={{...pill, justifySelf: 'center', padding: '12px 14px', fontSize: fit(priceBadge, 120, 28),
            opacity: price, color: c.accentSecondary, background: c.accentSecondarySoft}}>{priceBadge}</span>}
        </div>)}
        {slot(4, <div style={{display: 'grid', gap: 29}}>
          {bullets.slice(0, 3).map(({text, highlight}, i) => {
            const age = t - 2.64 - 0.32 * i;
            const at = highlight ? text.indexOf(highlight) : -1;
            const brush = progress(age, 0.16, 0.2);
            return <div key={i} style={{display: 'flex', alignItems: 'center', gap: 18, opacity: progress(age, 0, 0.19), fontSize: fit(text, 595, 38)}}>
              <span style={{color: c.accentPositive, fontWeight: 750}}>✓</span>
              <span>{at < 0 ? text : <>{text.slice(0, at)}<b style={{
                background: 'linear-gradient(' + c.accentSecondary + '44 0 0) left bottom / ' + brush * 100 + '% 46% no-repeat',
              }}>{highlight}</b>{text.slice(at + highlight.length)}</>}</span>
            </div>;
          })}
        </div>)}
        {slot(5, <div style={{borderRadius: 20, position: 'relative', overflow: 'hidden', fontSize: fit(ctaText, 530, 38),
          textAlign: 'center', lineHeight: '104px', background: c.accentPrimarySoft, fontWeight: 700}}>
          {ctaText}　→
          <div style={{position: 'absolute', inset: 0, background: c.accentPrimary, color: '#fff',
            clipPath: 'inset(0 ' + 100 * (1 - fill) + '% 0 0)'}}>{ctaText}　→</div>
        </div>)}
      <div style={{position: 'absolute', left, top, width, height, borderRadius: 23,
        outline: '4px solid ' + c.accentPrimary, opacity: progress(t, 0.07, 0.16) * (1 - progress(t, 4.24, 0.2))}}>
        <span style={{position: 'absolute', top: -26, right: -8, borderRadius: '12px 12px 12px 0',
          fontSize: 22, fontWeight: 700, color: '#fff', background: c.accentPrimary, padding: '6px 16px'}}>{cursorLabel}</span>
      </div>
    </div>
  </div></div>;
};
