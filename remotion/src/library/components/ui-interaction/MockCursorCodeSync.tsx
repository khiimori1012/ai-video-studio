import React from 'react';
import {useGsapTimeline} from '@remotion/gsap';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {getSafeStagePadding, MotionComponentMeta, WARM_THEME} from '../../types';

export interface MockCursorCodeSyncProps extends Record<string, unknown> {
  windowTitle: string;
  commandLines: string[];
  activeOutput: string;
  accentColor: string;
}

export const defaultProps: MockCursorCodeSyncProps = {
  windowTitle: 'remotion.config.ts · 硬件渲染配置',
  commandLines: [
    "import {Config} from '@remotion/cli/config';",
    "Config.setChromiumOpenGlRenderer('angle');",
    'remotion render --gl=angle --codec=h264',
    '✓ WebGL / WebGPU: Hardware accelerated (M5 Pro)',
  ],
  activeOutput: '已启用 ANGLE 硬件加速 · 3D 与动效零黑屏',
  accentColor: WARM_THEME.accentBlue,
};

export const meta: MotionComponentMeta = {
  id: 'mock-cursor-code-sync',
  name: '模拟光标点击与代码同步高亮',
  category: 'ui-interaction',
  engine: ['remotion', 'gsap'],
  aspectRatios: ['9:16', '16:9'],
  width: 1080,
  height: 1920,
  fps: 30,
  durationInFrames: 120,
  description: '模拟精致指针移动点击按钮并同步高亮代码行与状态输出，适合工具教学与命令行演示段。',
  sourcePath: 'remotion/src/library/components/ui-interaction/MockCursorCodeSync.tsx',
  warmThemeCompliant: true,
};

export const MockCursorCodeSync: React.FC<MockCursorCodeSyncProps> = (rawProps) => {
  const props = {...defaultProps, ...rawProps};
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const layout = getSafeStagePadding(width, height);

  // Determine synced active line index deterministically from frame
  const activeLine = frame < 34 ? 0 : frame < 64 ? 1 : frame < 92 ? 2 : 3;
  const runClicked = frame >= 66;
  const outputReady = frame >= 86;

  // Waypoints inside the card coordinate space
  const cardWidth = layout.isPortrait ? 830 : 1240;
  const buttonTargetX = cardWidth - 150;
  const buttonTargetY = 48;
  const line2X = layout.isPortrait ? 340 : 480;
  const line2Y = 236;
  const line3X = layout.isPortrait ? 380 : 520;
  const line3Y = 324;

  const scopeRef = useGsapTimeline<HTMLDivElement>(
    ({timeline, selector}) => {
      timeline
        .set(selector('.mock-cursor'), {x: 120, y: 420, scale: 1})
        .set(selector('.click-ripple'), {scale: 0.2, opacity: 0})
        // Move to code line 2
        .to(selector('.mock-cursor'), {
          x: line2X,
          y: line2Y,
          duration: 0.9,
          ease: 'power3.inOut',
        }, 0.15)
        // Subtle tap on line 2
        .to(selector('.mock-cursor'), {scale: 0.86, duration: 0.12, ease: 'power2.in'}, 1.1)
        .to(selector('.mock-cursor'), {scale: 1, duration: 0.16, ease: 'back.out(2)'}, 1.22)
        // Glide to "执行验证" button in top-right header
        .to(selector('.mock-cursor'), {
          x: buttonTargetX,
          y: buttonTargetY,
          duration: 0.78,
          ease: 'power3.inOut',
        }, 1.4)
        // Click button + ripple burst
        .to(selector('.mock-cursor'), {scale: 0.84, duration: 0.1, ease: 'power2.in'}, 2.2)
        .fromTo(
          selector('.click-ripple'),
          {scale: 0.25, opacity: 0.9},
          {scale: 2.1, opacity: 0, duration: 0.45, ease: 'power2.out'},
          2.22,
        )
        .to(selector('.mock-cursor'), {scale: 1, duration: 0.18, ease: 'back.out(2)'}, 2.3)
        // Drift down to verified output line
        .to(selector('.mock-cursor'), {
          x: line3X,
          y: line3Y + 72,
          duration: 0.8,
          ease: 'power2.inOut',
        }, 2.6);
    },
    {dependencies: [width, height, cardWidth]},
  );

  const toastY = interpolate(frame, [84, 98], [20, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const toastOpacity = interpolate(frame, [84, 96], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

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
        alignItems: 'center',
      }}
    >
      <div
        style={{
          position: 'relative',
          width: cardWidth,
          backgroundColor: WARM_THEME.bgSurface,
          borderRadius: 28,
          border: `1.5px solid ${WARM_THEME.borderWarm}`,
          boxShadow: WARM_THEME.shadowCard,
          overflow: 'hidden',
        }}
      >
        {/* Warm editorial window bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '22px 30px',
            backgroundColor: '#FBF8F3',
            borderBottom: `1.5px solid ${WARM_THEME.borderWarm}`,
          }}
        >
          <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
            <div style={{display: 'flex', gap: 9}}>
              <span style={{width: 14, height: 14, borderRadius: 999, backgroundColor: '#F87171'}} />
              <span style={{width: 14, height: 14, borderRadius: 999, backgroundColor: '#FBBF24'}} />
              <span style={{width: 14, height: 14, borderRadius: 999, backgroundColor: '#34D399'}} />
            </div>
            <span
              style={{
                fontFamily: WARM_THEME.fontMono,
                fontSize: 21,
                fontWeight: 600,
                color: WARM_THEME.inkSecondary,
              }}
            >
              {props.windowTitle}
            </span>
          </div>

          <div style={{position: 'relative'}}>
            <div
              style={{
                padding: '10px 22px',
                borderRadius: 12,
                backgroundColor: runClicked ? WARM_THEME.accentOrange : props.accentColor,
                color: '#FFFFFF',
                fontSize: 20,
                fontWeight: 700,
                boxShadow: runClicked
                  ? '0 8px 20px rgba(234, 88, 12, 0.28)'
                  : '0 8px 20px rgba(37, 99, 235, 0.24)',
              }}
            >
              {outputReady ? '验证通过 ✓' : runClicked ? '渲染检测中…' : '运行 ANGLE 检测'}
            </div>
            <div
              className="click-ripple"
              style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                width: 44,
                height: 44,
                marginLeft: -22,
                marginTop: -22,
                borderRadius: 999,
                border: `4px solid ${WARM_THEME.accentOrange}`,
                pointerEvents: 'none',
              }}
            />
          </div>
        </div>

        {/* Code lines with synced spotlight highlight */}
        <div style={{padding: '34px 32px', display: 'flex', flexDirection: 'column', gap: 16}}>
          {props.commandLines.map((code, idx) => {
            const isActive = idx === activeLine;
            const isDoneLine = idx === 3 && outputReady;
            return (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 20,
                  padding: '20px 24px',
                  borderRadius: 16,
                  backgroundColor: isDoneLine
                    ? '#ECFDF5'
                    : isActive
                      ? WARM_THEME.accentBlueSoft
                      : '#FAF8F5',
                  border: `1.5px solid ${
                    isDoneLine ? '#86EFAC' : isActive ? props.accentColor : 'transparent'
                  }`,
                }}
              >
                <span
                  style={{
                    fontFamily: WARM_THEME.fontMono,
                    fontSize: 20,
                    fontWeight: 700,
                    color: isDoneLine
                      ? WARM_THEME.accentGreen
                      : isActive
                        ? props.accentColor
                        : WARM_THEME.inkMuted,
                    width: 34,
                  }}
                >
                  0{idx + 1}
                </span>
                <code
                  style={{
                    fontFamily: WARM_THEME.fontMono,
                    fontSize: layout.isPortrait ? 21 : 25,
                    fontWeight: isActive || isDoneLine ? 700 : 500,
                    color: isDoneLine ? '#166534' : WARM_THEME.inkPrimary,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {code}
                </code>
              </div>
            );
          })}
        </div>

        {/* Live status footer */}
        <div
          style={{
            margin: '0 32px 32px',
            padding: '18px 24px',
            borderRadius: 16,
            backgroundColor: WARM_THEME.accentOrangeSoft,
            border: '1.5px solid #FED7AA',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            opacity: toastOpacity,
            transform: `translateY(${toastY}px)`,
          }}
        >
          <span style={{fontSize: 22, fontWeight: 700, color: WARM_THEME.accentOrange}}>
            ● {props.activeOutput}
          </span>
          <span style={{fontFamily: WARM_THEME.fontMono, fontSize: 19, color: WARM_THEME.inkSecondary}}>
            frame #{frame}
          </span>
        </div>

        {/* Simulated macOS cursor driven by @remotion/gsap */}
        <div
          className="mock-cursor"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            pointerEvents: 'none',
            zIndex: 20,
            filter: 'drop-shadow(0 8px 12px rgba(31, 24, 18, 0.24))',
          }}
        >
          <svg width={44} height={44} viewBox="0 0 44 44">
            <path
              d="M7 5 L7 36 L15.5 28.5 L21.5 39 L26.5 36.2 L20.5 25.5 L31 25.5 Z"
              fill="#1F1F1F"
              stroke="#FFFFFF"
              strokeWidth={3}
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>
    </AbsoluteFill>
  );
};
