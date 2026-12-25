import React, {useMemo} from 'react';
import rough from 'roughjs';
import {evolvePath} from '@remotion/paths';
import {Circle, Highlight, Underline} from '@remotion/rough-notation';
import {AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {getSafeStagePadding, MotionComponentMeta, WARM_THEME} from '../../types';

export interface RoughHighlightCalloutProps extends Record<string, unknown> {
  eyebrow: string;
  headlinePrefix: string;
  highlightedPhrase: string;
  headlineSuffix: string;
  circledMetric: string;
  metricCaption: string;
  calloutNote: string;
  accentColor: string;
}

export const defaultProps: RoughHighlightCalloutProps = {
  eyebrow: 'M5 PRO · 暖白代码动效实测',
  headlinePrefix: '让 AI 写动效告别僵硬，',
  highlightedPhrase: '帧级确定性',
  headlineSuffix: ' 一次渲染到位',
  circledMetric: '0 抖动',
  metricCaption: '同帧二次渲染像素 SHA-256 完全一致',
  calloutNote: '手绘标注由固定 seed 与 evolvePath 驱动',
  accentColor: WARM_THEME.accentBlue,
};

export const meta: MotionComponentMeta = {
  id: 'rough-highlight-callout',
  name: '暖白手绘圈注高亮',
  category: 'annotation',
  engine: ['remotion', 'roughjs'],
  aspectRatios: ['9:16', '16:9'],
  width: 1080,
  height: 1920,
  fps: 30,
  durationInFrames: 120,
  description: '暖白纸面手绘荧光笔高亮、圆框圈重点与逐帧描边箭头指向，适合拆解核心结论。',
  sourcePath: 'remotion/src/library/components/annotation/RoughHighlightCallout.tsx',
  warmThemeCompliant: true,
};

const roughGen = rough.generator();

const safeEvolve = (progress: number, d: string) => {
  const clamped = Math.max(0.001, Math.min(1, progress));
  return evolvePath(clamped, d);
};

export const RoughHighlightCallout: React.FC<RoughHighlightCalloutProps> = (rawProps) => {
  const props = {...defaultProps, ...rawProps};
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const layout = getSafeStagePadding(width, height);

  const cardSpring = spring({
    frame,
    fps,
    config: {damping: 16, stiffness: 130, mass: 0.9},
  });

  const highlightProgress = interpolate(frame, [16, 44], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

  const circleProgress = interpolate(frame, [38, 66], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

  const underlineProgress = interpolate(frame, [52, 78], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

  const arrowProgress = interpolate(frame, [62, 92], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.quad),
  });

  const noteOpacity = interpolate(frame, [74, 92], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const sketchFramePaths = useMemo(() => {
    const badgeBox = roughGen.rectangle(4, 4, 340, 56, {
      seed: 1042,
      roughness: 1.35,
      bowing: 1.1,
      stroke: WARM_THEME.accentOrange,
      strokeWidth: 2.2,
    });
    const arrowShaft = roughGen.curve(
      [
        [24, 108],
        [108, 92],
        [184, 58],
        [244, 24],
      ],
      {
        seed: 1043,
        roughness: 1.15,
        stroke: props.accentColor,
        strokeWidth: 4,
      },
    );
    const arrowHead = roughGen.linearPath(
      [
        [218, 22],
        [246, 22],
        [232, 46],
      ],
      {
        seed: 1044,
        roughness: 0.9,
        stroke: props.accentColor,
        strokeWidth: 4,
      },
    );
    return {
      badge: roughGen.toPaths(badgeBox),
      shaft: roughGen.toPaths(arrowShaft),
      head: roughGen.toPaths(arrowHead),
    };
  }, [props.accentColor]);

  const cardY = interpolate(cardSpring, [0, 1], [48, 0]);
  const cardOpacity = interpolate(frame, [0, 14], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const headlineSize = layout.isPortrait ? 52 : 58;
  const metricSize = layout.isPortrait ? 62 : 70;

  return (
    <AbsoluteFill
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
        alignItems: 'center',
      }}
    >
      {/* Subtle paper dot grid */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: 'radial-gradient(rgba(31,31,31,0.065) 1.5px, transparent 1.5px)',
          backgroundSize: '28px 28px',
          pointerEvents: 'none',
        }}
      />

      <div
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: layout.isPortrait ? 840 : 1280,
          backgroundColor: WARM_THEME.bgSurface,
          borderRadius: 32,
          border: `1.5px solid ${WARM_THEME.borderWarm}`,
          boxShadow: WARM_THEME.shadowCard,
          padding: layout.isPortrait ? '52px 44px' : '56px 64px',
          transform: `translateY(${cardY}px)`,
          opacity: cardOpacity,
        }}
      >
        {/* Rough hand-drawn eyebrow badge */}
        <div style={{position: 'relative', width: 348, height: 64, marginBottom: 32}}>
          <svg width={348} height={64} viewBox="0 0 348 64" style={{position: 'absolute', inset: 0}}>
            {sketchFramePaths.badge.map((p, idx) => (
              <path
                key={idx}
                d={p.d}
                fill="none"
                stroke={p.stroke}
                strokeWidth={p.strokeWidth}
                strokeLinecap="round"
              />
            ))}
          </svg>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 22,
              fontWeight: 700,
              letterSpacing: 1,
              color: WARM_THEME.accentOrange,
            }}
          >
            {props.eyebrow}
          </div>
        </div>

        {/* Main editorial statement with @remotion/rough-notation Highlight */}
        <div
          style={{
            fontSize: headlineSize,
            fontWeight: 800,
            lineHeight: 1.42,
            letterSpacing: '-0.015em',
            marginBottom: layout.isPortrait ? 48 : 42,
          }}
        >
          {props.headlinePrefix}
          <Highlight
            color="rgba(250, 204, 21, 0.56)"
            progress={highlightProgress}
            seed={1045}
            padding={{top: 4, bottom: 4, left: 10, right: 10}}
          >
            <span>{props.highlightedPhrase}</span>
          </Highlight>
          {props.headlineSuffix}
        </div>

        {/* Bottom row: circled metric + animated roughjs evolvePath pointer */}
        <div
          style={{
            display: 'flex',
            flexDirection: layout.isPortrait ? 'column' : 'row',
            alignItems: layout.isPortrait ? 'flex-start' : 'center',
            justifyContent: 'space-between',
            gap: layout.isPortrait ? 32 : 40,
            paddingTop: 28,
            borderTop: `1.5px dashed ${WARM_THEME.borderWarm}`,
          }}
        >
          <div style={{display: 'flex', flexDirection: 'column', gap: 28}}>
            <div style={{display: 'flex', alignItems: 'baseline', gap: 20}}>
              <Circle
                color={props.accentColor}
                strokeWidth={4.5}
                progress={circleProgress}
                seed={1046}
                padding={{top: 8, bottom: 8, left: 16, right: 16}}
              >
                <span
                  style={{
                    fontSize: metricSize,
                    fontWeight: 900,
                    color: props.accentColor,
                  }}
                >
                  {props.circledMetric}
                </span>
              </Circle>
            </div>
            <div style={{fontSize: 26, color: WARM_THEME.inkSecondary, fontWeight: 500}}>
              <Underline color={WARM_THEME.accentOrange} strokeWidth={3.5} progress={underlineProgress} seed={1047}>
                <span>{props.metricCaption}</span>
              </Underline>
            </div>
          </div>

          {/* Animated roughjs arrow + callout pill */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 16,
              alignSelf: layout.isPortrait ? 'flex-end' : 'center',
            }}
          >
            <svg width={264} height={124} viewBox="0 0 264 124" style={{overflow: 'visible'}}>
              {arrowProgress > 0.01 &&
                sketchFramePaths.shaft.map((p, idx) => (
                  <path
                    key={`shaft-${idx}`}
                    d={p.d}
                    fill="none"
                    stroke={p.stroke}
                    strokeWidth={p.strokeWidth}
                    strokeLinecap="round"
                    {...safeEvolve(arrowProgress, p.d)}
                  />
                ))}
              {arrowProgress > 0.72 &&
                sketchFramePaths.head.map((p, idx) => (
                  <path
                    key={`head-${idx}`}
                    d={p.d}
                    fill="none"
                    stroke={p.stroke}
                    strokeWidth={p.strokeWidth}
                    strokeLinecap="round"
                    {...safeEvolve((arrowProgress - 0.72) / 0.28, p.d)}
                  />
                ))}
            </svg>
            <div
              style={{
                opacity: noteOpacity,
                backgroundColor: WARM_THEME.accentBlueSoft,
                border: `1.5px solid ${props.accentColor}33`,
                borderRadius: 18,
                padding: '16px 22px',
                fontSize: 22,
                fontWeight: 600,
                color: props.accentColor,
                maxWidth: 320,
                lineHeight: 1.4,
              }}
            >
              {props.calloutNote}
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
