import React, {useMemo} from 'react';
import rough from 'roughjs';
import {evolvePath} from '@remotion/paths';
import {AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {getSafeStagePadding, MotionComponentMeta, WARM_THEME} from '../../types';

export interface RoughSketchCardProps extends Record<string, unknown> {
  tag: string;
  title: string;
  items: Array<{label: string; detail: string}>;
  accentColor: string;
}

export const defaultProps: RoughSketchCardProps = {
  tag: '暖白手绘清单卡',
  title: '视频上线前三步自检',
  items: [
    {label: '小红书安全区零越界', detail: '顶 175px · 右 148px · 底 420px 严格避让'},
    {label: '毫秒级关键词卡点对齐', detail: '卡片切换与强调词同步出口，不早拍不拖沓'},
    {label: 'M5 Pro ANGLE 硬件加速', detail: '3D 与手绘描边同帧双渲染像素完全一致'},
  ],
  accentColor: WARM_THEME.accentBlue,
};

export const meta: MotionComponentMeta = {
  id: 'rough-sketch-card',
  name: '暖白手绘要点勾选卡',
  category: 'annotation',
  engine: ['remotion', 'roughjs'],
  aspectRatios: ['9:16', '16:9'],
  width: 1080,
  height: 1920,
  fps: 30,
  durationInFrames: 120,
  description: '固定 seed 手绘边框清单卡片配合逐帧勾选勾线动效，适合三步总结与核对清单段。',
  sourcePath: 'remotion/src/library/components/annotation/RoughSketchCard.tsx',
  warmThemeCompliant: true,
};

const roughGen = rough.generator();

const evolveSafe = (progress: number, d: string) => {
  const p = Math.max(0.001, Math.min(1, progress));
  return evolvePath(p, d);
};

export const RoughSketchCard: React.FC<RoughSketchCardProps> = (rawProps) => {
  const props = {...defaultProps, ...rawProps};
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const layout = getSafeStagePadding(width, height);

  const cardW = layout.isPortrait ? 820 : 1240;
  const cardH = layout.isPortrait ? 780 : 620;

  const frameBorderProgress = interpolate(frame, [0, 26], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

  const dividerProgress = interpolate(frame, [16, 36], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const sketchGeometry = useMemo(() => {
    const outer = roughGen.rectangle(10, 10, cardW - 20, cardH - 20, {
      seed: 2048,
      roughness: 1.5,
      bowing: 1.2,
      stroke: WARM_THEME.inkPrimary,
      strokeWidth: 3.2,
      fill: WARM_THEME.bgSurface,
      fillStyle: 'solid',
    });
    const divider = roughGen.line(48, 172, cardW - 48, 172, {
      seed: 2049,
      roughness: 1.3,
      stroke: WARM_THEME.borderWarm,
      strokeWidth: 2.8,
    });
    const boxes = [0, 1, 2].map((i) =>
      roughGen.rectangle(4, 4, 46, 46, {
        seed: 2050 + i,
        roughness: 1.35,
        stroke: WARM_THEME.inkPrimary,
        strokeWidth: 2.6,
      }),
    );
    const checks = [0, 1, 2].map((i) =>
      roughGen.linearPath(
        [
          [11, 27],
          [23, 39],
          [45, 11],
        ],
        {
          seed: 2060 + i,
          roughness: 0.9,
          stroke: WARM_THEME.accentOrange,
          strokeWidth: 5,
        },
      ),
    );
    return {
      outer: roughGen.toPaths(outer),
      divider: roughGen.toPaths(divider),
      boxes: boxes.map((b) => roughGen.toPaths(b)),
      checks: checks.map((c) => roughGen.toPaths(c)),
    };
  }, [cardW, cardH]);

  const titleEnter = spring({
    frame: Math.max(0, frame - 6),
    fps,
    config: {damping: 18, stiffness: 140},
  });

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
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          position: 'relative',
          width: cardW,
          height: cardH,
        }}
      >
        {/* Solid warm card shadow backdrop + roughjs drawn frame */}
        <div
          style={{
            position: 'absolute',
            inset: 14,
            borderRadius: 18,
            backgroundColor: WARM_THEME.bgSurface,
            boxShadow: WARM_THEME.shadowCard,
            opacity: interpolate(frame, [0, 12], [0, 1], {extrapolateRight: 'clamp'}),
          }}
        />
        <svg
          width={cardW}
          height={cardH}
          viewBox={`0 0 ${cardW} ${cardH}`}
          style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}
        >
          {sketchGeometry.outer.map((p, idx) =>
            p.fill && p.fill !== 'none' ? null : (
              <path
                key={`outer-${idx}`}
                d={p.d}
                fill="none"
                stroke={p.stroke}
                strokeWidth={p.strokeWidth}
                strokeLinecap="round"
                {...evolveSafe(frameBorderProgress, p.d)}
              />
            ),
          )}
          {dividerProgress > 0.02 &&
            sketchGeometry.divider.map((p, idx) => (
              <path
                key={`div-${idx}`}
                d={p.d}
                fill="none"
                stroke={p.stroke}
                strokeWidth={p.strokeWidth}
                strokeLinecap="round"
                {...evolveSafe(dividerProgress, p.d)}
              />
            ))}
        </svg>

        {/* Card inner content */}
        <div
          style={{
            position: 'relative',
            zIndex: 2,
            height: '100%',
            padding: '44px 54px',
            display: 'flex',
            flexDirection: 'column',
            boxSizing: 'border-box',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              opacity: interpolate(titleEnter, [0, 1], [0, 1]),
              transform: `translateY(${interpolate(titleEnter, [0, 1], [18, 0])}px)`,
              marginBottom: 42,
            }}
          >
            <div>
              <span
                style={{
                  display: 'inline-block',
                  padding: '6px 16px',
                  borderRadius: 999,
                  backgroundColor: WARM_THEME.accentBlueSoft,
                  color: props.accentColor,
                  fontSize: 20,
                  fontWeight: 700,
                  marginBottom: 12,
                }}
              >
                {props.tag}
              </span>
              <div style={{fontSize: layout.isPortrait ? 44 : 48, fontWeight: 800, letterSpacing: '-0.02em'}}>
                {props.title}
              </div>
            </div>
            <div
              style={{
                fontFamily: WARM_THEME.fontMono,
                fontSize: 20,
                color: WARM_THEME.inkMuted,
                padding: '8px 14px',
                borderRadius: 12,
                backgroundColor: WARM_THEME.bgSoft,
              }}
            >
              SEED #2048
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-around',
              flex: 1,
              gap: 20,
            }}
          >
            {props.items.slice(0, 3).map((item, idx) => {
              const rowDelay = 24 + idx * 20;
              const rowSpring = spring({
                frame: Math.max(0, frame - rowDelay),
                fps,
                config: {damping: 16, stiffness: 150},
              });
              const checkProgress = interpolate(frame, [rowDelay + 12, rowDelay + 30], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
                easing: Easing.out(Easing.cubic),
              });
              const isChecked = checkProgress > 0.7;

              return (
                <div
                  key={item.label}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 26,
                    padding: '22px 26px',
                    borderRadius: 20,
                    backgroundColor: isChecked ? '#FFFDF9' : WARM_THEME.bgPaper,
                    border: `1.5px solid ${isChecked ? '#F3D8BF' : WARM_THEME.borderWarm}`,
                    opacity: interpolate(rowSpring, [0, 1], [0, 1]),
                    transform: `translateX(${interpolate(rowSpring, [0, 1], [-24, 0])}px)`,
                  }}
                >
                  <svg width={56} height={56} viewBox="0 0 56 56" style={{flexShrink: 0}}>
                    {sketchGeometry.boxes[idx].map((p, bi) => (
                      <path
                        key={`box-${bi}`}
                        d={p.d}
                        fill="none"
                        stroke={p.stroke}
                        strokeWidth={p.strokeWidth}
                        strokeLinecap="round"
                      />
                    ))}
                    {checkProgress > 0.02 &&
                      sketchGeometry.checks[idx].map((p, ci) => (
                        <path
                          key={`chk-${ci}`}
                          d={p.d}
                          fill="none"
                          stroke={p.stroke}
                          strokeWidth={p.strokeWidth}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          {...evolveSafe(checkProgress, p.d)}
                        />
                      ))}
                  </svg>
                  <div style={{flex: 1}}>
                    <div
                      style={{
                        fontSize: layout.isPortrait ? 31 : 34,
                        fontWeight: 800,
                        color: WARM_THEME.inkPrimary,
                        marginBottom: 6,
                      }}
                    >
                      {item.label}
                    </div>
                    <div style={{fontSize: layout.isPortrait ? 22 : 24, color: WARM_THEME.inkSecondary}}>
                      {item.detail}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
