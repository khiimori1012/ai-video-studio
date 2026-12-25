import React, {useMemo} from 'react';
import * as d3 from 'd3';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {getSafeStagePadding, MotionComponentMeta, WARM_THEME} from '../../types';

export interface MetricItem {
  label: string;
  before: number;
  after: number;
  highlight?: boolean;
}

export interface D3MorphMetricChartProps extends Record<string, unknown> {
  title: string;
  unit: string;
  beforeLabel: string;
  afterLabel: string;
  metrics: MetricItem[];
  accentColor: string;
}

export const defaultProps: D3MorphMetricChartProps = {
  title: '同对象原地连续变形 · 实测吞吐对比',
  unit: 'tok/s',
  beforeLabel: '优化前基线',
  afterLabel: '开启调优后',
  metrics: [
    {label: '单路交互', before: 33, after: 127, highlight: true},
    {label: '长文总结', before: 29, after: 114},
    {label: '结构化输出', before: 24, after: 92},
    {label: '并发吞吐', before: 41, after: 118},
  ],
  accentColor: WARM_THEME.accentBlue,
};

export const meta: MotionComponentMeta = {
  id: 'd3-morph-metric-chart',
  name: 'D3 原地变形柱状数据图',
  category: 'data-viz',
  engine: ['remotion', 'd3'],
  aspectRatios: ['9:16', '16:9'],
  width: 1080,
  height: 1920,
  fps: 30,
  durationInFrames: 120,
  description: '纯 D3 比例尺数学计算 + React SVG 原地连续变形柱图，含旧基准淡灰虚线残影与数字滚动对照。',
  sourcePath: 'remotion/src/library/components/data-viz/D3MorphMetricChart.tsx',
  warmThemeCompliant: true,
};

export const D3MorphMetricChart: React.FC<D3MorphMetricChartProps> = (rawProps) => {
  const props = {...defaultProps, ...rawProps};
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const layout = getSafeStagePadding(width, height);

  // Stage 1 (0..25): baseline bars grow in; Stage 2 (42..86): in-place continuous morph to after-state
  const introProgress = interpolate(frame, [4, 28], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

  const morphProgress = interpolate(frame, [42, 86], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });

  const ghostOpacity = interpolate(frame, [42, 56], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const chartW = layout.isPortrait ? 760 : 1140;
  const chartH = layout.isPortrait ? 520 : 440;
  const margin = {top: 48, right: 32, bottom: 72, left: 72};

  // Pure D3 math / scales only — ZERO d3-transition or d3-timer.
  const {xScale, yScale, maxVal, ticks} = useMemo(() => {
    const peak = d3.max(props.metrics, (d) => Math.max(d.before, d.after)) ?? 100;
    const niceMax = Math.ceil((peak * 1.18) / 20) * 20;
    const x = d3
      .scaleBand<string>()
      .domain(props.metrics.map((m) => m.label))
      .range([margin.left, chartW - margin.right])
      .padding(0.32);
    const y = d3
      .scaleLinear()
      .domain([0, niceMax])
      .range([chartH - margin.bottom, margin.top]);
    return {
      xScale: x,
      yScale: y,
      maxVal: niceMax,
      ticks: y.ticks(4),
    };
  }, [props.metrics, chartW, chartH]);

  // Smooth trend line computed via d3.line over morphed bar tops
  const morphedPoints = props.metrics.map((item) => {
    const morphed = item.before + (item.after - item.before) * morphProgress;
    const currentValue = morphed * introProgress;
    const bx = (xScale(item.label) ?? 0) + xScale.bandwidth() / 2;
    const by = yScale(currentValue);
    return {item, currentValue, bx, by};
  });

  const trendPath = useMemo(() => {
    const lineGen = d3
      .line<{bx: number; by: number}>()
      .x((d) => d.bx)
      .y((d) => d.by)
      .curve(d3.curveMonotoneX);
    return lineGen(morphedPoints) ?? '';
  }, [morphedPoints]);

  const heroMetric = props.metrics[0];
  const heroVal = Math.round(
    (heroMetric.before + (heroMetric.after - heroMetric.before) * morphProgress) * introProgress,
  );
  const ratioVal = (
    1 +
    ((heroMetric.after / Math.max(1, heroMetric.before)) - 1) * morphProgress
  ).toFixed(1);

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
      <div
        style={{
          width: '100%',
          maxWidth: layout.isPortrait ? 850 : 1280,
          backgroundColor: WARM_THEME.bgSurface,
          borderRadius: 30,
          border: `1.5px solid ${WARM_THEME.borderWarm}`,
          boxShadow: WARM_THEME.shadowCard,
          padding: layout.isPortrait ? '42px 38px' : '44px 54px',
          display: 'flex',
          flexDirection: 'column',
          gap: 24,
        }}
      >
        {/* Top title + live rolling KPI */}
        <div
          style={{
            display: 'flex',
            flexDirection: layout.isPortrait ? 'column' : 'row',
            justifyContent: 'space-between',
            alignItems: layout.isPortrait ? 'flex-start' : 'center',
            gap: 16,
          }}
        >
          <div>
            <div style={{fontSize: 20, fontWeight: 700, color: WARM_THEME.accentOrange, marginBottom: 8}}>
              {morphProgress < 0.35 ? `阶段一 · ${props.beforeLabel}` : `阶段二 · ${props.afterLabel}`}
            </div>
            <div style={{fontSize: layout.isPortrait ? 38 : 42, fontWeight: 900, letterSpacing: '-0.02em'}}>
              {props.title}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              gap: 14,
              padding: '14px 24px',
              borderRadius: 20,
              backgroundColor: morphProgress > 0.45 ? WARM_THEME.accentBlueSoft : WARM_THEME.bgSoft,
              border: `1.5px solid ${morphProgress > 0.45 ? `${props.accentColor}44` : WARM_THEME.borderWarm}`,
            }}
          >
            <span
              style={{
                fontFamily: WARM_THEME.fontMono,
                fontSize: layout.isPortrait ? 50 : 54,
                fontWeight: 900,
                color: morphProgress > 0.45 ? props.accentColor : WARM_THEME.inkPrimary,
              }}
            >
              {heroVal}
            </span>
            <span style={{fontSize: 22, fontWeight: 700, color: WARM_THEME.inkSecondary}}>
              {props.unit}
            </span>
            <span
              style={{
                padding: '4px 12px',
                borderRadius: 999,
                backgroundColor: WARM_THEME.accentOrange,
                color: '#FFFFFF',
                fontSize: 19,
                fontWeight: 800,
                fontFamily: WARM_THEME.fontMono,
              }}
            >
              {ratioVal}x
            </span>
          </div>
        </div>

        {/* Pure React SVG driven by D3 scales */}
        <svg
          width="100%"
          viewBox={`0 0 ${chartW} ${chartH}`}
          style={{overflow: 'visible', display: 'block'}}
        >
          {/* Horizontal gridlines */}
          {ticks.map((tick) => {
            const yPos = yScale(tick);
            return (
              <g key={tick}>
                <line
                  x1={margin.left}
                  x2={chartW - margin.right}
                  y1={yPos}
                  y2={yPos}
                  stroke={WARM_THEME.borderWarm}
                  strokeWidth={1.5}
                  strokeDasharray={tick === 0 ? undefined : '4 6'}
                />
                <text
                  x={margin.left - 16}
                  y={yPos + 6}
                  textAnchor="end"
                  fill={WARM_THEME.inkMuted}
                  fontSize={19}
                  fontFamily={WARM_THEME.fontMono}
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Pale gray dashed previous-baseline ghost outlines */}
          {ghostOpacity > 0.01 &&
            props.metrics.map((item) => {
              const x = xScale(item.label) ?? 0;
              const bw = xScale.bandwidth();
              const baseY = yScale(item.before);
              const baseH = yScale(0) - baseY;
              return (
                <g key={`ghost-${item.label}`} opacity={ghostOpacity * 0.9}>
                  <rect
                    x={x}
                    y={baseY}
                    width={bw}
                    height={Math.max(2, baseH)}
                    rx={12}
                    fill="rgba(148, 163, 184, 0.14)"
                    stroke="#94A3B8"
                    strokeWidth={2.5}
                    strokeDasharray="7 5"
                  />
                  <text
                    x={x + bw / 2}
                    y={baseY - 10}
                    textAnchor="middle"
                    fill="#94A3B8"
                    fontSize={17}
                    fontWeight={700}
                    fontFamily={WARM_THEME.fontMono}
                  >
                    旧 {item.before}
                  </text>
                </g>
              );
            })}

          {/* In-place continuously morphed bars */}
          {morphedPoints.map(({item, currentValue, bx, by}) => {
            const x = xScale(item.label) ?? 0;
            const bw = xScale.bandwidth();
            const barH = Math.max(4, yScale(0) - by);
            const isHero = Boolean(item.highlight);
            const barFill = isHero
              ? morphProgress > 0.3
                ? props.accentColor
                : '#64748B'
              : morphProgress > 0.3
                ? '#60A5FA'
                : '#CBD5E1';

            return (
              <g key={item.label}>
                <rect
                  x={x}
                  y={by}
                  width={bw}
                  height={barH}
                  rx={14}
                  fill={barFill}
                />
                <text
                  x={bx}
                  y={by - 14}
                  textAnchor="middle"
                  fill={isHero && morphProgress > 0.3 ? props.accentColor : WARM_THEME.inkPrimary}
                  fontSize={24}
                  fontWeight={800}
                  fontFamily={WARM_THEME.fontMono}
                >
                  {Math.round(currentValue)}
                </text>
                <text
                  x={bx}
                  y={chartH - margin.bottom + 36}
                  textAnchor="middle"
                  fill={isHero ? WARM_THEME.inkPrimary : WARM_THEME.inkSecondary}
                  fontSize={22}
                  fontWeight={isHero ? 800 : 600}
                >
                  {item.label}
                </text>
              </g>
            );
          })}

          {/* Smooth D3 curve connecting tops */}
          {trendPath && (
            <path
              d={trendPath}
              fill="none"
              stroke={WARM_THEME.accentOrange}
              strokeWidth={3.5}
              strokeLinecap="round"
              opacity={0.85}
            />
          )}
          {morphedPoints.map(({item, bx, by}) => (
            <circle
              key={`dot-${item.label}`}
              cx={bx}
              cy={by}
              r={6.5}
              fill="#FFFFFF"
              stroke={WARM_THEME.accentOrange}
              strokeWidth={3.5}
            />
          ))}
        </svg>

        {/* Legend footer */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 24,
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingTop: 14,
            borderTop: `1.5px solid ${WARM_THEME.borderWarm}`,
            fontSize: 20,
            color: WARM_THEME.inkSecondary,
          }}
        >
          <div style={{display: 'flex', gap: 22, alignItems: 'center'}}>
            <span style={{display: 'inline-flex', alignItems: 'center', gap: 8}}>
              <span
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: 5,
                  border: '2px dashed #94A3B8',
                  backgroundColor: 'rgba(148,163,184,0.16)',
                }}
              />
              {props.beforeLabel}（残影对照）
            </span>
            <span style={{display: 'inline-flex', alignItems: 'center', gap: 8}}>
              <span
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: 5,
                  backgroundColor: props.accentColor,
                }}
              />
              {props.afterLabel}（最大值量程 {maxVal}）
            </span>
          </div>
          <span style={{fontFamily: WARM_THEME.fontMono, color: WARM_THEME.inkMuted}}>
            D3 Math · React SVG
          </span>
        </div>
      </div>
    </AbsoluteFill>
  );
};
