import React from 'react';
import {useGsapTimeline} from '@remotion/gsap';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {getSafeStagePadding, MotionComponentMeta, WARM_THEME} from '../../types';

export interface GsapStaggerRevealProps extends Record<string, unknown> {
  kicker: string;
  headlineLines: string[];
  cards: Array<{badge: string; title: string; metric: string; desc: string; tone: 'blue' | 'orange'}>;
  accentColor: string;
}

export const defaultProps: GsapStaggerRevealProps = {
  kicker: 'GSAP TIMELINE · 确定性节奏',
  headlineLines: ['一套代码零件', '竖屏横屏都能稳跑'],
  cards: [
    {
      badge: '01 · 交错滑入',
      title: '多卡弹性节奏',
      metric: '0.14s',
      desc: '官方 useGsapTimeline 按帧精准定位，零异步漂移',
      tone: 'blue',
    },
    {
      badge: '02 · 聚光焦点',
      title: '重点项高亮聚焦',
      metric: '100%',
      desc: '核心要点自然抬升，非焦点卡片柔和退让留白',
      tone: 'orange',
    },
    {
      badge: '03 · 暖白统一',
      title: '苹果杂志浅色美学',
      metric: '60fps',
      desc: '高对比深炭排版，适配手机竖屏与桌面横屏',
      tone: 'blue',
    },
  ],
  accentColor: WARM_THEME.accentBlue,
};

export const meta: MotionComponentMeta = {
  id: 'gsap-stagger-reveal',
  name: 'GSAP 多卡弹性交错弹入',
  category: 'typography',
  engine: ['remotion', 'gsap'],
  aspectRatios: ['9:16', '16:9'],
  width: 1080,
  height: 1920,
  fps: 30,
  durationInFrames: 120,
  description: '使用官方 @remotion/gsap useGsapTimeline 驱动多行标题与三卡弹性交错滑入及焦点聚光灯。',
  sourcePath: 'remotion/src/library/components/typography/GsapStaggerReveal.tsx',
  warmThemeCompliant: true,
};

export const GsapStaggerReveal: React.FC<GsapStaggerRevealProps> = (rawProps) => {
  const props = {...defaultProps, ...rawProps};
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const layout = getSafeStagePadding(width, height);

  const scopeRef = useGsapTimeline<HTMLDivElement>(
    ({timeline, selector}) => {
      // Strictly paused timeline driven solely by Remotion frame via useGsapTimeline.
      timeline
        .from(selector('.gsap-kicker'), {
          y: -18,
          opacity: 0,
          duration: 0.4,
          ease: 'power3.out',
        }, 0.05)
        .from(selector('.gsap-headline-line'), {
          y: 44,
          opacity: 0,
          duration: 0.55,
          stagger: 0.14,
          ease: 'back.out(1.35)',
        }, 0.2)
        .from(selector('.gsap-feature-card'), {
          y: 56,
          scale: 0.94,
          opacity: 0,
          duration: 0.6,
          stagger: 0.16,
          ease: 'back.out(1.45)',
        }, 0.65)
        // Spotlight phase: elevate card #2 and gently dim siblings
        .to(selector('.gsap-card-0, .gsap-card-2'), {
          opacity: 0.46,
          scale: 0.97,
          duration: 0.45,
          ease: 'power2.inOut',
        }, 2.05)
        .to(selector('.gsap-card-1'), {
          scale: 1.03,
          y: -8,
          boxShadow: '0 28px 64px rgba(234, 88, 12, 0.18)',
          duration: 0.45,
          ease: 'power2.out',
        }, 2.05)
        // Restore balanced harmony before loop end
        .to(selector('.gsap-card-0, .gsap-card-2'), {
          opacity: 1,
          scale: 1,
          duration: 0.4,
          ease: 'power2.out',
        }, 3.15)
        .to(selector('.gsap-card-1'), {
          scale: 1,
          y: 0,
          boxShadow: WARM_THEME.shadowCard,
          duration: 0.4,
          ease: 'power2.out',
        }, 3.15);
    },
    {dependencies: [width, height, layout.isPortrait]},
  );

  const sec = (frame / fps).toFixed(2);

  return (
    <AbsoluteFill
      ref={scopeRef}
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
        gap: layout.isPortrait ? 38 : 34,
      }}
    >
      {/* Header block */}
      <div style={{display: 'flex', flexDirection: 'column', gap: 14}}>
        <div
          className="gsap-kicker"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10,
            alignSelf: 'flex-start',
            padding: '8px 18px',
            borderRadius: 999,
            backgroundColor: WARM_THEME.bgSurface,
            border: `1.5px solid ${WARM_THEME.borderWarm}`,
            fontSize: 20,
            fontWeight: 700,
            color: props.accentColor,
            letterSpacing: 0.8,
          }}
        >
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: 999,
              backgroundColor: WARM_THEME.accentOrange,
            }}
          />
          {props.kicker}
          <span style={{fontFamily: WARM_THEME.fontMono, color: WARM_THEME.inkMuted, fontSize: 17}}>
            t={sec}s
          </span>
        </div>

        <div style={{display: 'flex', flexDirection: 'column', gap: 6}}>
          {props.headlineLines.map((line, i) => (
            <div
              key={i}
              className="gsap-headline-line"
              style={{
                fontSize: layout.isPortrait ? 60 : 66,
                fontWeight: 900,
                lineHeight: 1.18,
                letterSpacing: '-0.025em',
                color: i === 1 ? props.accentColor : WARM_THEME.inkPrimary,
              }}
            >
              {line}
            </div>
          ))}
        </div>
      </div>

      {/* Cards grid / stack */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: layout.isPortrait ? '1fr' : 'repeat(3, 1fr)',
          gap: layout.isPortrait ? 24 : 28,
        }}
      >
        {props.cards.slice(0, 3).map((card, idx) => {
          const isOrange = card.tone === 'orange';
          const toneColor = isOrange ? WARM_THEME.accentOrange : props.accentColor;
          const toneBg = isOrange ? WARM_THEME.accentOrangeSoft : WARM_THEME.accentBlueSoft;

          return (
            <div
              key={card.badge}
              className={`gsap-feature-card gsap-card-${idx}`}
              style={{
                backgroundColor: WARM_THEME.bgSurface,
                borderRadius: 26,
                border: `1.5px solid ${isOrange ? '#F5CBA7' : WARM_THEME.borderWarm}`,
                boxShadow: WARM_THEME.shadowCard,
                padding: layout.isPortrait ? '30px 32px' : '36px 32px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 18,
              }}
            >
              <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                <span
                  style={{
                    padding: '6px 14px',
                    borderRadius: 999,
                    backgroundColor: toneBg,
                    color: toneColor,
                    fontSize: 19,
                    fontWeight: 700,
                  }}
                >
                  {card.badge}
                </span>
                <span
                  style={{
                    fontFamily: WARM_THEME.fontMono,
                    fontSize: layout.isPortrait ? 34 : 38,
                    fontWeight: 800,
                    color: toneColor,
                  }}
                >
                  {card.metric}
                </span>
              </div>

              <div>
                <div
                  style={{
                    fontSize: layout.isPortrait ? 32 : 34,
                    fontWeight: 800,
                    marginBottom: 8,
                    color: WARM_THEME.inkPrimary,
                  }}
                >
                  {card.title}
                </div>
                <div
                  style={{
                    fontSize: layout.isPortrait ? 22 : 23,
                    lineHeight: 1.5,
                    color: WARM_THEME.inkSecondary,
                  }}
                >
                  {card.desc}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
