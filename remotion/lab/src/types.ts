import type {MotionComponentMeta} from '../../src/library/types';
import type {MotionThemeId} from '../../src/library/themes';

export const THEME_LABELS: Record<MotionThemeId, string> = {
  'warm-editorial': '暖白杂志',
  'cool-minimal': '冷淡白描',
  'obsidian-tech': '深黑旗舰',
};

export type SectionKey = 'components' | 'productions' | 'references' | 'sfx';
export type EditableSectionKey = 'components' | 'productions' | 'references';
export type ItemStatus = 'unrated' | 'recommended' | 'top_pick' | 'archived';
export type AspectFilter = 'all' | '9:16' | '16:9';

export interface ComponentCatalogItem extends Pick<MotionComponentMeta,
  'themes' | 'posterFrame' | 'narrativeRelations' | 'upstreamAttribution'
> {
  id: string;
  name: string;
  category: string;
  engine: string[];
  aspectRatios: string[];
  width: number;
  height: number;
  fps: number;
  durationInFrames: number;
  description: string;
  sourcePath: string;
  warmThemeCompliant: boolean;
  rating: number | null;
  status: ItemStatus;
  notes: string;
}

export interface ProductionCatalogItem {
  id: string;
  name: string;
  title: string;
  category: 'production';
  date: string;
  dateSource: string;
  mode: string;
  duration: string;
  xhsStatus: string;
  xStatus: string;
  summary: string;
  workflow?: string | null;
  outputDir: string;
  sourcePath: string;
  sourceStatus: 'verified' | 'unverified';
  hasVertical: boolean;
  hasHorizontal: boolean;
  verticalVideoUrl: string | null;
  verticalFullVideoUrl: string | null;
  horizontalVideoUrl: string | null;
  horizontalFullVideoUrl: string | null;
  coverVerticalUrl: string | null;
  coverHorizontalUrl: string | null;
  safezoneAuditUrl: string | null;
  rating: number | null;
  status: ItemStatus;
  notes: string;
}

export interface ReferenceCatalogItem {
  id: string;
  name: string;
  title: string;
  category: 'reference';
  platform: string;
  sourceUrl: string | null;
  createdAt: string;
  mediaType: 'video' | 'image' | string;
  width: number | null;
  height: number | null;
  fps: number | null;
  durationSec: number;
  framesCount: number;
  frameSchedule: string;
  copyrightNotice: string;
  workflow: string;
  status: ItemStatus;
  rating: number | null;
  notes: string;
  reproductionComponentId: string | null;
  mediaUrl: string | null;
  contactSheetUrl: string | null;
  briefUrl: string | null;
  reproBriefPath: string;
  reproBrief: string;
  sourcePath: string;
}

export interface ReproductionOption {
  id: string;
  name: string;
  category: string;
  engine: string[];
  width: number;
  height: number;
  fps: number;
  durationInFrames: number;
  description: string;
  sourcePath: string;
}

export interface SfxCatalogItem {
  id: string;
  name: string;
  file: string;
  relativePath: string;
  category: string;
  categoryLabel: string;
  durationSec: number;
  tone: string;
  useCases: string[];
  recommendedDb: number;
  source: string;
  sourceAssetId: string;
  sourceProvider: string;
  license: string;
  licenseUrl: string;
  commercialUse: boolean;
  redistributionAllowed: boolean;
  audioUrl: string;
  fileExists: boolean;
}

export interface CatalogResponse {
  copyrightNotice: string;
  counts: {
    componentsTotal: number;
    highRatedComponents: number;
    productionsTotal: number;
    referencesTotal: number;
    sfxTotal?: number;
  };
  components: ComponentCatalogItem[];
  reproductions: ReproductionOption[];
  productions: ProductionCatalogItem[];
  references: ReferenceCatalogItem[];
  sfx?: SfxCatalogItem[];
  sfxLicenseSummary?: string;
}

export const STATUS_LABELS: Record<string, string> = {
  unrated: '尚待评分',
  recommended: '建议复用',
  top_pick: '高分优选',
  archived: '已入库归档',
  ingested: '已抽帧待复刻',
  reproducing: '复刻中',
  reviewing: '对比验收中',
};

export const CATEGORY_LABELS: Record<string, string> = {
  all: '全部',
  annotation: '暖白手绘',
  typography: '文字弹入',
  'ui-interaction': '交互模拟',
  'ui-entrance': '界面登场',
  camera: '2.5D 运镜',
  'data-viz': '数据图',
  'three-3d': '3D',
  transition: '转场',
};

export const SFX_CATEGORY_LABELS: Record<string, string> = {
  all: '全部',
  transition: '转场切换',
  pop: '元素弹出',
  ui: '界面交互',
  emphasis: '强调提示',
  rhythm: '节奏起伏',
};
