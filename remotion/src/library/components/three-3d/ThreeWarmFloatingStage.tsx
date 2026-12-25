import React, {useMemo} from 'react';
import * as THREE from 'three';
import {ThreeCanvas} from '@remotion/three';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {getSafeStagePadding, MotionComponentMeta, WARM_THEME} from '../../types';

export interface ThreeWarmFloatingStageProps extends Record<string, unknown> {
  badge: string;
  headline: string;
  subline: string;
  accentColor: string;
}

export const defaultProps: ThreeWarmFloatingStageProps = {
  badge: 'THREE.JS · R3F v9 · M5 PRO ANGLE',
  headline: '暖白磨砂 3D 悬浮舞台',
  subline: '全程由 useCurrentFrame() 驱动，零 useFrame() 抖动',
  accentColor: WARM_THEME.accentBlue,
};

export const meta: MotionComponentMeta = {
  id: 'three-warm-floating-stage',
  name: '暖白磨砂 3D 悬浮卡片舞台',
  category: 'three-3d',
  engine: ['remotion', 'three'],
  aspectRatios: ['9:16', '16:9'],
  width: 1080,
  height: 1920,
  fps: 30,
  durationInFrames: 120,
  description: '基于 @remotion/three 与 React Three Fiber v9 的暖白磨砂 3D 悬浮卡片与柔和波纹网格，支持 ANGLE 硬件加速。',
  sourcePath: 'remotion/src/library/components/three-3d/ThreeWarmFloatingStage.tsx',
  warmThemeCompliant: true,
};

interface WarmWaveMeshProps {
  frame: number;
  fps: number;
  isPortrait: boolean;
}

const WarmWaveMesh: React.FC<WarmWaveMeshProps> = ({frame, fps, isPortrait}) => {
  const {geometry, baseXY} = useMemo(() => {
    const geo = new THREE.PlaneGeometry(isPortrait ? 8.5 : 13.5, 5.2, 28, 16);
    const pos = geo.attributes.position;
    const xy = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      xy[i * 2] = pos.getX(i);
      xy[i * 2 + 1] = pos.getY(i);
    }
    return {geometry: geo, baseXY: xy};
  }, [isPortrait]);

  // Pure deterministic vertex deformation computed strictly from frame (ZERO useFrame).
  const phase = (frame / fps) * Math.PI * 1.1;
  const posAttr = geometry.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = baseXY[i * 2];
    const y = baseXY[i * 2 + 1];
    const z =
      Math.sin(x * 0.72 + phase) * 0.24 +
      Math.cos(y * 1.05 - phase * 0.8) * 0.18;
    posAttr.setZ(i, z);
  }
  posAttr.needsUpdate = true;
  geometry.computeVertexNormals();

  return (
    <group position={[0, isPortrait ? -1.95 : -1.55, -1.2]} rotation={[-Math.PI * 0.38, 0, 0]}>
      <mesh geometry={geometry}>
        <meshStandardMaterial
          color="#F5EDE2"
          roughness={0.5}
          metalness={0.04}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh geometry={geometry} position={[0, 0, 0.015]}>
        <meshBasicMaterial color="#DDD0C0" wireframe transparent opacity={0.38} />
      </mesh>
    </group>
  );
};

interface FloatingWarmCardProps {
  basePos: [number, number, number];
  size: [number, number, number];
  accentHex: string;
  frame: number;
  fps: number;
  phaseOffset: number;
  tiltY: number;
}

const FloatingWarmCard: React.FC<FloatingWarmCardProps> = ({
  basePos,
  size,
  accentHex,
  frame,
  fps,
  phaseOffset,
  tiltY,
}) => {
  const t = (frame / fps) * Math.PI * 0.85 + phaseOffset;
  const enter = interpolate(frame, [0, 26], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

  const yFloat = Math.sin(t) * 0.16;
  const rotY = tiltY + Math.sin(t * 0.7) * 0.14;
  const rotX = Math.cos(t * 0.6) * 0.06;
  const scale = 0.82 + 0.18 * enter;

  return (
    <group
      position={[basePos[0], basePos[1] + yFloat - (1 - enter) * 0.6, basePos[2]]}
      rotation={[rotX, rotY, Math.sin(t * 0.5) * 0.03]}
      scale={[scale, scale, scale]}
    >
      {/* Main warm ceramic / frosted plate */}
      <mesh>
        <boxGeometry args={size} />
        <meshPhysicalMaterial
          color="#FFFFFF"
          roughness={0.22}
          metalness={0.05}
          clearcoat={0.65}
          clearcoatRoughness={0.2}
        />
      </mesh>
      {/* Colored editorial header strip */}
      <mesh position={[0, size[1] * 0.34, size[2] * 0.52]}>
        <boxGeometry args={[size[0] * 0.84, size[1] * 0.12, 0.03]} />
        <meshStandardMaterial color={accentHex} roughness={0.28} metalness={0.12} />
      </mesh>
      {/* Minimalist tactile content bars */}
      <mesh position={[-size[0] * 0.1, 0.05, size[2] * 0.52]}>
        <boxGeometry args={[size[0] * 0.62, size[1] * 0.075, 0.025]} />
        <meshStandardMaterial color="#D6CCC2" roughness={0.5} />
      </mesh>
      <mesh position={[-size[0] * 0.18, -size[1] * 0.16, size[2] * 0.52]}>
        <boxGeometry args={[size[0] * 0.46, size[1] * 0.065, 0.025]} />
        <meshStandardMaterial color="#E6DDD3" roughness={0.5} />
      </mesh>
    </group>
  );
};

export const ThreeWarmFloatingStage: React.FC<ThreeWarmFloatingStageProps> = (rawProps) => {
  const props = {...defaultProps, ...rawProps};
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const layout = getSafeStagePadding(width, height);

  const stageShiftX = layout.isPortrait ? -0.26 : 0.25;
  const headerOpacity = interpolate(frame, [0, 18], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: WARM_THEME.bgPaper,
        fontFamily: WARM_THEME.fontSans,
        color: WARM_THEME.inkPrimary,
      }}
    >
      {/* Hardware-accelerated WebGL ThreeCanvas driven solely by useCurrentFrame() */}
      <ThreeCanvas
        width={width}
        height={height}
        camera={{
          position: [0, 0.2, layout.isPortrait ? 11.2 : 6.9],
          fov: 38,
        }}
        gl={{antialias: true, preserveDrawingBuffer: true}}
      >
        <color attach="background" args={[WARM_THEME.bgPaper]} />
        <ambientLight intensity={0.75} color="#FFFDF9" />
        <hemisphereLight args={['#FFFFFF', '#EFE3D4', 1.45]} />
        <directionalLight position={[5, 8, 7]} intensity={1.5} color="#FFFFFF" />
        <directionalLight position={[-6, 3, 5]} intensity={0.7} color="#DBEAFE" />

        <group position={[stageShiftX, layout.isPortrait ? 0.15 : -0.1, 0]}>
          {/* Center hero card */}
          <FloatingWarmCard
            basePos={[0, 0.25, 0.55]}
            size={layout.isPortrait ? [2.15, 1.42, 0.12] : [2.35, 1.55, 0.12]}
            accentHex={props.accentColor}
            frame={frame}
            fps={fps}
            phaseOffset={0}
            tiltY={-0.08}
          />
          {/* Left orbiting card */}
          <FloatingWarmCard
            basePos={[layout.isPortrait ? -0.88 : -2.65, -0.38, -0.55]}
            size={layout.isPortrait ? [1.42, 0.98, 0.1] : [1.55, 1.08, 0.1]}
            accentHex={WARM_THEME.accentOrange}
            frame={frame}
            fps={fps}
            phaseOffset={1.9}
            tiltY={0.28}
          />
          {/* Right orbiting card (strictly inside XHS right 148px safe zone in 9:16) */}
          <FloatingWarmCard
            basePos={[layout.isPortrait ? 0.84 : 2.65, 0.72, -0.65]}
            size={layout.isPortrait ? [1.42, 0.98, 0.1] : [1.55, 1.08, 0.1]}
            accentHex="#0EA5E9"
            frame={frame}
            fps={fps}
            phaseOffset={3.8}
            tiltY={-0.3}
          />

          {/* Orbiting warm metallic accent torus */}
          <mesh
            position={[layout.isPortrait ? 0.9 : 2.15, -0.92, 0.35]}
            rotation={[frame * 0.025, frame * 0.035, 0.4]}
          >
            <torusGeometry args={[layout.isPortrait ? 0.36 : 0.42, 0.1, 20, 48]} />
            <meshStandardMaterial color={WARM_THEME.accentOrange} roughness={0.28} metalness={0.35} />
          </mesh>
        </group>

        {/* Soft undulating paper-cloth wave floor */}
        <WarmWaveMesh frame={frame} fps={fps} isPortrait={layout.isPortrait} />
      </ThreeCanvas>

      {/* Safe-zone editorial typography overlay */}
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          paddingTop: layout.paddingTop,
          paddingRight: layout.paddingRight,
          paddingBottom: layout.paddingBottom,
          paddingLeft: layout.paddingLeft,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          opacity: headerOpacity,
        }}
      >
        <div style={{display: 'flex', flexDirection: 'column', gap: 12}}>
          <div
            style={{
              alignSelf: 'flex-start',
              padding: '8px 18px',
              borderRadius: 999,
              backgroundColor: 'rgba(255,255,255,0.88)',
              border: `1.5px solid ${WARM_THEME.borderWarm}`,
              fontSize: 19,
              fontWeight: 700,
              color: props.accentColor,
              letterSpacing: 0.7,
            }}
          >
            {props.badge}
          </div>
          <div
            style={{
              fontSize: layout.isPortrait ? 52 : 56,
              fontWeight: 900,
              letterSpacing: '-0.025em',
              color: WARM_THEME.inkPrimary,
            }}
          >
            {props.headline}
          </div>
        </div>

        <div
          style={{
            alignSelf: 'flex-start',
            padding: '16px 24px',
            borderRadius: 18,
            backgroundColor: 'rgba(255,255,255,0.9)',
            border: `1.5px solid ${WARM_THEME.borderWarm}`,
            boxShadow: '0 10px 28px rgba(31, 24, 18, 0.07)',
            fontSize: layout.isPortrait ? 22 : 24,
            fontWeight: 600,
            color: WARM_THEME.inkSecondary,
          }}
        >
          {props.subline}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
