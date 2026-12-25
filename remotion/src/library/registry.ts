import type {MotionComponentEntry} from './types';
import {
  RoughHighlightCallout,
  defaultProps as roughHighlightDefaults,
  meta as roughHighlightMeta,
} from './components/annotation/RoughHighlightCallout';
import {
  RoughSketchCard,
  defaultProps as roughSketchDefaults,
  meta as roughSketchMeta,
} from './components/annotation/RoughSketchCard';
import {
  GsapStaggerReveal,
  defaultProps as gsapStaggerDefaults,
  meta as gsapStaggerMeta,
} from './components/typography/GsapStaggerReveal';
import {
  MockCursorCodeSync,
  defaultProps as mockCursorDefaults,
  meta as mockCursorMeta,
} from './components/ui-interaction/MockCursorCodeSync';
import {
  D3MorphMetricChart,
  defaultProps as d3MorphDefaults,
  meta as d3MorphMeta,
} from './components/data-viz/D3MorphMetricChart';
import {
  ThreeWarmFloatingStage,
  defaultProps as threeWarmDefaults,
  meta as threeWarmMeta,
} from './components/three-3d/ThreeWarmFloatingStage';
import {
  WarmRibbonWaveDemo,
  defaultProps as warmRibbonDefaults,
  meta as warmRibbonMeta,
} from './reproductions/WarmRibbonWaveDemo';

import {
  BentoWallLightup,
  defaultProps as BentoWallLightupDefaults,
  meta as BentoWallLightupMeta,
} from './components/ui-entrance/BentoWallLightup';
import {
  RadialPulseGrid,
  defaultProps as RadialPulseGridDefaults,
  meta as RadialPulseGridMeta,
} from './components/ui-entrance/RadialPulseGrid';
import {
  ProgressiveSpecCard,
  defaultProps as ProgressiveSpecCardDefaults,
  meta as ProgressiveSpecCardMeta,
} from './components/ui-entrance/ProgressiveSpecCard';
import {
  PerspectiveUiGlide,
  defaultProps as PerspectiveUiGlideDefaults,
  meta as PerspectiveUiGlideMeta,
} from './components/camera/PerspectiveUiGlide';
import {
  MultiplaneDepthStage,
  defaultProps as MultiplaneDepthStageDefaults,
  meta as MultiplaneDepthStageMeta,
} from './components/camera/MultiplaneDepthStage';
import {
  BeforeAfterScrub,
  defaultProps as BeforeAfterScrubDefaults,
  meta as BeforeAfterScrubMeta,
} from './components/data-viz/BeforeAfterScrub';
import {
  LiveOscilloscopeSpike,
  defaultProps as LiveOscilloscopeSpikeDefaults,
  meta as LiveOscilloscopeSpikeMeta,
} from './components/data-viz/LiveOscilloscopeSpike';
import {
  AxisShockGrowth,
  defaultProps as AxisShockGrowthDefaults,
  meta as AxisShockGrowthMeta,
} from './components/data-viz/AxisShockGrowth';
import {
  GaugeSelftestReadout,
  defaultProps as GaugeSelftestReadoutDefaults,
  meta as GaugeSelftestReadoutMeta,
} from './components/data-viz/GaugeSelftestReadout';

export const MOTION_LIBRARY_COMPONENTS: MotionComponentEntry[] = [
  {
    meta: roughHighlightMeta,
    defaultProps: roughHighlightDefaults,
    component: RoughHighlightCallout,
  },
  {
    meta: roughSketchMeta,
    defaultProps: roughSketchDefaults,
    component: RoughSketchCard,
  },
  {
    meta: gsapStaggerMeta,
    defaultProps: gsapStaggerDefaults,
    component: GsapStaggerReveal,
  },
  {
    meta: mockCursorMeta,
    defaultProps: mockCursorDefaults,
    component: MockCursorCodeSync,
  },
  {
    meta: d3MorphMeta,
    defaultProps: d3MorphDefaults,
    component: D3MorphMetricChart,
  },
  {
    meta: threeWarmMeta,
    defaultProps: threeWarmDefaults,
    component: ThreeWarmFloatingStage,
  },
  {
    meta: BentoWallLightupMeta,
    defaultProps: BentoWallLightupDefaults,
    component: BentoWallLightup,
  },
  {
    meta: RadialPulseGridMeta,
    defaultProps: RadialPulseGridDefaults,
    component: RadialPulseGrid,
  },
  {
    meta: ProgressiveSpecCardMeta,
    defaultProps: ProgressiveSpecCardDefaults,
    component: ProgressiveSpecCard,
  },
  {
    meta: PerspectiveUiGlideMeta,
    defaultProps: PerspectiveUiGlideDefaults,
    component: PerspectiveUiGlide,
  },
  {
    meta: MultiplaneDepthStageMeta,
    defaultProps: MultiplaneDepthStageDefaults,
    component: MultiplaneDepthStage,
  },
  {
    meta: BeforeAfterScrubMeta,
    defaultProps: BeforeAfterScrubDefaults,
    component: BeforeAfterScrub,
  },
  {
    meta: LiveOscilloscopeSpikeMeta,
    defaultProps: LiveOscilloscopeSpikeDefaults,
    component: LiveOscilloscopeSpike,
  },
  {
    meta: AxisShockGrowthMeta,
    defaultProps: AxisShockGrowthDefaults,
    component: AxisShockGrowth,
  },
  {
    meta: GaugeSelftestReadoutMeta,
    defaultProps: GaugeSelftestReadoutDefaults,
    component: GaugeSelftestReadout,
  },
];

export const MOTION_REPRODUCTION_COMPONENTS: MotionComponentEntry[] = [
  {
    meta: warmRibbonMeta,
    defaultProps: warmRibbonDefaults,
    component: WarmRibbonWaveDemo,
  },
];

export const ALL_MOTION_ENTRIES: MotionComponentEntry[] = [
  ...MOTION_LIBRARY_COMPONENTS,
  ...MOTION_REPRODUCTION_COMPONENTS,
];

export const getMotionEntryById = (id: string): MotionComponentEntry | undefined =>
  ALL_MOTION_ENTRIES.find((entry) => entry.meta.id === id);

export const toCompositionId = (id: string): string =>
  id
    .split('-')
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ''))
    .join('');
