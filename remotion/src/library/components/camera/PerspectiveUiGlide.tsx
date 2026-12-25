import React from 'react';
import {Img} from 'remotion';
import type {MotionComponentMeta} from '../../types';
import {type MotionThemeId, useMotionStage, progress, clamp, fit, type MotionThemeTokens} from '../../themes';

export const meta: MotionComponentMeta = {
  id: 'perspective-ui-glide',
  name: '2.5D 倾角界面掠过贴落',
  category: 'camera',
  engine: ['remotion'],
  aspectRatios: ['9:16', '16:9'],
  width: 1080, height: 1920, fps: 30, durationInFrames: 135, posterFrame: 78,
  description: '控制台沿斜面匀速滑过，悬浮注解逐一贴回页面。',
  sourcePath: 'remotion/src/library/components/camera/PerspectiveUiGlide.tsx',
  warmThemeCompliant: true,
  themes: ['warm-editorial', 'cool-minimal', 'obsidian-tech'],
  narrativeRelations: ['界面巡礼', '后台走查', '长网页演示'],
  upstreamAttribution: {
    repo: 'Vincentwei1021/video-shotcraft',
    license: 'Apache-2.0',
    recipe: 'camera/steep-tilt-glide + camera/graze-face-tour',
    url: 'https://github.com/Vincentwei1021/video-shotcraft/blob/16e66b021d9d33096c06a45afcfe5615e581dc72/references/shots/camera/steep-tilt-glide.md',
  },
};

type Props = {
  theme?: MotionThemeId; kicker: string; title: string; screenshotUrl?: string; tiltDeg?: number;
  callouts: {x: number; y: number; label: string; detail: string}[];
};

export const defaultProps: Props = {
  theme: 'warm-editorial', kicker: '云端相册  /  存储管理', title: '一次备份，三处可查',
  callouts: [
    {x: 0.66, y: 0.28, label: '可用空间', detail: '还剩 1.6 TB'},
    {x: 0.71, y: 0.54, label: '上传队列', detail: '每秒 82 MB'},
    {x: 0.75, y: 0.8, label: '副本校验', detail: '全部一致'},
  ],
};

const ConsoleView: React.FC<{c: MotionThemeTokens; portrait: boolean}> = ({c, portrait}) => (
  <div style={{padding: '18px 32px', boxSizing: 'border-box', height: '100%'}}>
    <div style={{display: 'flex', alignItems: 'center', gap: 20, fontSize: portrait ? 32 : 45, fontWeight: 700}}>
      <svg width="50" height="50" viewBox="0 0 56 56">
        <rect width="56" height="56" rx="16" fill={c.accentPrimary}/>
        <path d="M11 31L28 40L45 31M11 23L28 14L45 23L28 32Z" fill="none" stroke="white" strokeWidth="3"/>
      </svg>
      存储概览
      <span style={{marginLeft: 'auto', color: c.accentPositive}}>●　同步中</span>
    </div>
    <div style={{position: 'relative', background: c.bgSoft, borderRadius: 24, marginTop: 18, height: portrait ? 600 : 402}}>
      <div style={{width: '39%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 20}}>
        <div style={{width: 202, height: 202, borderRadius: '50%', display: 'grid', placeItems: 'center',
          background: 'conic-gradient(' + c.accentPrimary + ' 46%, ' + c.accentSecondary + ' 46% 60%, ' + c.border + ' 60%)'}}>
          <b style={{width: 150, lineHeight: '150px', textAlign: 'center', borderRadius: '50%', background: c.bgSurface, fontSize: 56}}>60%</b>
        </div>
        <b style={{fontSize: portrait ? 35 : 44}}>已用空间</b>
        <span style={{fontSize: portrait ? 30 : 38, color: c.inkSecondary}}>2.4 TB / 4 TB</span>
      </div>
      <div style={{position: 'absolute', left: '43%', right: 16, top: 4, bottom: 4, display: 'grid', gap: 14}}>
        {[0, 1, 2].map(i => <div key={i} style={{borderRadius: 24, background: c.bgSurfaceAlt, border: '2px solid ' + c.border}}/>)}
      </div>
    </div>
  </div>
);

export const PerspectiveUiGlide: React.FC<Partial<Props>> = (input) => {
  const {theme, kicker, title, screenshotUrl, tiltDeg, callouts} = {...defaultProps, ...input};
  const {c, t, portrait, canvas, stage, panel, pill, headline} = useMotionStage(theme);
  const [failed, setFailed] = React.useState<string>();
  const external = Boolean(screenshotUrl && failed !== screenshotUrl);
  const tilt = portrait ? clamp(tiltDeg ?? -40, -44, -38) : clamp(tiltDeg ?? -58, -60, -56);
  const slide = (0.5 - progress(t, 0, 4.5)) * (portrait ? 136 : 420);
  const width = portrait ? 804 : 2080;
  const height = portrait ? 720 : 520;
  const notes = (callouts ?? []).slice(0, 3);
  return <div style={canvas}><div style={stage}>
    <div style={{textAlign: 'center'}}>
      <span style={pill}>{kicker}</span>
      <div style={{...headline, margin: '20px auto 0', maxWidth: '100%', fontSize: fit(title, portrait ? 818 : 1480, 76)}}>{title}</div>
    </div>
    <div style={{...panel, width: portrait ? 824 : 1660, height: portrait ? 940 : 702,
      overflow: 'hidden', background: c.bgSurfaceAlt}}>
      <div style={{position: 'absolute', inset: 0, perspective: portrait ? 5100 : 7000}}>
        <div style={{...panel, width, height, left: '50%', top: '50%', marginLeft: -width / 2, marginTop: -height / 2,
          transform: 'rotateY(' + tilt + 'deg) translateX(' + slide + 'px)'}}>
          {external && screenshotUrl
            ? <Img key={screenshotUrl} src={screenshotUrl} maxRetries={0} onError={() => setFailed(screenshotUrl)}
                style={{width: '100%', height: '100%', objectFit: 'contain', borderRadius: 32}}/>
            : <ConsoleView c={c} portrait={portrait}/>}
          {notes.map(({x, y, label, detail}, i) => {
            // 起点错开、下落重叠，最后一枚在全程 85% 处贴回。
            const drop = progress(t, 0.9 + (notes.length === 2 ? 1.35 : 0.675) * i, 1.575);
            const lift = 1 - drop ** 3;
            // 把沿法线抬升的位移投到同一斜面，让标注、影子和面板一起绘制。
            const offset = 126 * lift * Math.tan(tilt * Math.PI / 180);
            const w = portrait ? 306 : 636;
            const h = portrait ? 136 : 106;
            const row = 0.30 + (i + (3 - notes.length) / 2) * 0.26;
            const shape: React.CSSProperties = {
              position: 'absolute', left: clamp(x, external ? 0.39 : 0.65, 0.77) * width,
              top: clamp(y, row - 0.015, row + 0.015) * height, borderRadius: 22, width: w, height: h,
            };
            return <React.Fragment key={i}>
              <div style={{...shape, background: '#03163A', opacity: lift * (0.38 - 0.22 * lift),
                transform: 'translate(-50%,-50%) translateY(' + lift * 22 + 'px) scale(' + (1 + lift * 0.04) + ')',
                boxShadow: '0 0 ' + 34 * lift + 'px ' + 10 * lift + 'px #03163A'}}/>
              <div style={{...shape, display: 'flex', flexDirection: portrait ? 'column' : 'row',
                justifyContent: 'center', alignItems: 'center', gap: portrait ? 6 : 28, whiteSpace: 'nowrap',
                color: '#fff', background: c.accentPrimary, border: '2px solid #FFFFFF66', boxSizing: 'border-box',
                boxShadow: 'inset 0 0 0 200px rgba(0,15,42,' + lift * 0.23 + ')',
                transform: 'translate(-50%, -50%) translateX(' + offset + 'px) scale(' + (1 + lift * 0.035) + ')'}}>
                <span style={{fontSize: fit(label, portrait ? 270 : 212, portrait ? 30 : 44)}}>{label}</span>
                <b style={{fontSize: fit(detail, portrait ? 278 : 355, portrait ? 40 : 50)}}>{detail}</b>
              </div>
            </React.Fragment>;
          })}
        </div>
      </div>
    </div>
  </div></div>;
};
