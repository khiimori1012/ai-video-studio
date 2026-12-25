import React from 'react';
import {Composition, Folder, Still} from 'remotion';
import {
  MOTION_LIBRARY_COMPONENTS,
  MOTION_REPRODUCTION_COMPONENTS,
  toCompositionId,
} from './library/registry';
import {AppleCoverProps, AppleMinimalCover3x4} from './AppleMinimalCover3x4';
import {AppleCoverV2Props, AppleMinimalCoverV2} from './AppleMinimalCoverV2';
import {AppleCoverV3Props, AppleMinimalCoverV3} from './AppleMinimalCoverV3';
import {AppleMinimalLayoutVideo, AppleMinimalVideoProps} from './AppleMinimalLayoutVideo';
import {AppleMinimalLayoutV2Video, AppleMinimalV2Props} from './AppleMinimalLayoutV2Video';
import {AppleMinimalLayoutV3Video, AppleMinimalV3Props} from './AppleMinimalLayoutV3Video';
import {NB3CoverProps, NanoBanana3Cover16x9, NanoBanana3Cover3x4} from './NanoBanana3Covers';
import {NanoBanana3Video, NanoBanana3VideoProps} from './NanoBanana3Video';
import {MacQwen4CoverProps, MacQwen4Cover16x9, MacQwen4Cover3x4} from './MacQwen4Covers';
import {MacQwen4Video, MacQwen4VideoProps} from './MacQwen4Video';
import {IdroidCoverProps, IdroidCover16x9, IdroidCover3x4} from './IdroidCovers';
import {IdroidVideo, IdroidVideoProps} from './IdroidVideo';
import {QwenSvgCoverProps, QwenSvgCover16x9, QwenSvgCover3x4} from './QwenSvgCovers';
import {QwenSvgVideo, QwenSvgVideoProps} from './QwenSvgVideo';
import {AstraReviewCoverProps, AstraReviewCover16x9, AstraReviewCover3x4} from './AstraReviewCovers';
import {AstraReviewVideo, AstraReviewVideoProps} from './AstraReviewVideo';
import {RiemannMitCoverProps, RiemannMitCover16x9, RiemannMitCover3x4} from './RiemannMitCovers';
import {RiemannMitVideo, RiemannMitVideoProps} from './RiemannMitVideo';
import {CinemaV2Composition} from './CinemaV2';
import {VideoCompositionProps} from './types';

const defaultProps: VideoCompositionProps = {
  topic: 'AI 工具深度实测',
  sourceUrl: 'https://github.com/example/ai-video-studio',
  channelBrand: '示例频道',
  platform: 'xiaohongshu',
  fps: 30,
  totalDurationSec: 10,
  audioUrl: '',
  safeZone: {top: 175, bottom: 420, left: 64, right: 148},
  scenes: [],
};

const defaultAppleProps: AppleMinimalVideoProps = {
  platform: 'xiaohongshu',
  fps: 30,
  audioUrl: '',
  durations: {seg01: 7.94, seg02: 15.86, seg03: 16.74, seg04: 19.38, seg05: 18.7},
  media: {
    seg01Video: '',
    seg01VideoFrames: 237,
    seg02Image: '',
    seg03Image: '',
    seg04aImage: '',
    seg04bVideo: '',
    seg04bVideoFrames: 237,
    seg05aImage: '',
    seg05bVideo: '',
    seg05bVideoFrames: 237,
  },
  subtitles: {seg01: [], seg02: [], seg03: [], seg04: [], seg05: []},
};

const defaultCoverProps: AppleCoverProps = {
  bgImage: '',
};

const defaultCoverV2Props: AppleCoverV2Props = {
  bgImage: '',
};

const defaultCoverV3Props: AppleCoverV3Props = {
  bgImage: '',
};

const defaultNB3CoverProps: NB3CoverProps = {
  sodaCanStill: '',
  transparentStickersImg: '',
  brandControlImg: '',
};

const defaultNB3Props: NanoBanana3VideoProps = {
  platform: 'xiaohongshu',
  fps: 30,
  audioUrl: '',
  durations: {p1: 11.35, p2: 14.65, p3: 16.86, p4: 10.73, p5: 16.54},
  timing: {
    p1: {tEditColor: 2.29, tRedrawFail: 4.05, tNb3Reveal: 6.35, tOfficialDemo: 7.43, tLockSummaryCut: 8.59},
    p2: {
      tSplit: 1.52,
      tBgLayer: 2.62,
      tObjLayer: 3.38,
      tTextLayer: 3.72,
      tRevealHole: 5.2,
      tAutoFill: 6.48,
      tSingleClick: 8.56,
      tBrandCut: 9.45,
      tHexColor: 9.8,
      tFontChange: 11.14,
      tOthersStill: 12.44,
    },
    p3: {
      tAlphaTag: 0.35,
      tStickersCut: 1.75,
      tFlowSvgCut: 4.5,
      tSvgBadge: 5.57,
      tSodaCut: 7.45,
      tCurveText: 9.73,
      tBendEdit: 11.05,
      tShadowCut: 12.6,
      tShadowLabel: 13.95,
      tReflectCut: 14.55,
    },
    p4: {
      t1k2k: 1.1,
      t8k: 2.52,
      tConsistencyCut: 3.55,
      t14Ref: 4.54,
      tLockStyle: 5.88,
      tBatchCut: 7.3,
      tBatch5: 8.62,
    },
    p5: {
      tGemini: 0.5,
      tFlow: 1.1,
      tAdobe: 2.56,
      tFigma: 3.34,
      tCaveatCut: 4.25,
      tWebOnly: 5.84,
      tProUltra: 8.16,
      tApiPaid: 10.0,
      tWatermark: 12.44,
    },
  },
  media: {
    precisionFashionVideo: '',
    precisionFashionFrames: 300,
    fashionEndStill: '',
    brandControlImg: '',
    textRenderingImg: '',
    transparentStickersImg: '',
    stickersVideo: '',
    stickersFrames: 900,
    svgWrappingVideo: '',
    svgWrappingFrames: 492,
    sodaCanVideo: '',
    sodaCanFrames: 240,
    sodaCanStill: '',
    svgShadowVideo: '',
    svgShadowFrames: 346,
    svgReflectionVideo: '',
    svgReflectionFrames: 572,
    visualQualityImg: '',
    consistencyImg: '',
    p5DeskVideo: '',
    p5DeskFrames: 450,
  },
  subtitles: {p1: [], p2: [], p3: [], p4: [], p5: []},
};

const nb3Metadata = ({props}: {props: NanoBanana3VideoProps}) => {
  const total =
    props.durations.p1 +
    props.durations.p2 +
    props.durations.p3 +
    props.durations.p4 +
    props.durations.p5;
  return {
    fps: props.fps,
    durationInFrames: Math.max(1, Math.ceil(total * props.fps - 0.000001)),
  };
};

const defaultMacQwen4CoverProps: MacQwen4CoverProps = {
  hero3x4Img: '',
  hero16x9Img: '',
};

const defaultMacQwen4Props: MacQwen4VideoProps = {
  platform: 'xiaohongshu',
  fps: 30,
  audioUrl: '',
  durations: {p1: 13.5, p2: 20.5, p3: 22.5, p4: 14.5, p5: 14.0},
  timing: {
    p1: {tTasks: 3.6, tSpeed33: 5.5, tSevenMin: 8.2, tMemoryTight: 10.2, tWindowLag: 11.6},
    p2: {tUpgrade48: 2.0, tOffloadSsd: 4.5, tDrop29: 9.0, tLighter5: 11.2, tBrowserOpen: 13.0, tSpeed114: 14.8, tTwoMin: 17.2},
    p3: {tBgSchedule: 1.5, tHalved: 5.5, tTimeout59: 8.8, tFoundCause: 11.5, tDiskThrottle: 15.2, tInteractiveSwitch: 17.2, tSurge127: 19.2, tZeroError: 21.0},
    p4: {tTest128: 0.5, tJsonFixed: 4.5, tJsonSlower: 6.4, tBatchSummary: 9.8, tBatch4Way: 12.0},
    p5: {tNoGlobalPen: 0.4, tKill4Way: 2.9, tSingleReq: 5.5, tIdle5Min: 7.8, tOfficeSmooth: 11.0},
  },
  media: {
    p1OpenVideo: '',
    p1OpenFrames: 450,
    p2aOpenVideo: '',
    p2aOpenFrames: 450,
    p2LitImg: '',
    p3bBrightVideo: '',
    p3bBrightFrames: 270,
    p4StudioImg: '',
    p5CloseVideo: '',
    p5CloseFrames: 450,
  },
  subtitles: {p1: [], p2: [], p3: [], p4: [], p5: []},
};

const macQwen4Metadata = ({props}: {props: MacQwen4VideoProps}) => {
  const total =
    props.durations.p1 +
    props.durations.p2 +
    props.durations.p3 +
    props.durations.p4 +
    props.durations.p5;
  return {
    fps: props.fps,
    durationInFrames: Math.max(1, Math.ceil(total * props.fps - 0.000001)),
  };
};

const defaultIdroidCoverProps: IdroidCoverProps = {
  hero3x4Img: '',
  hero16x9Img: '',
};

const defaultIdroidProps: IdroidVideoProps = {
  platform: 'xiaohongshu',
  fps: 30,
  audioUrl: '',
  durations: {p1: 12.0, p2: 11.5, p3: 18.5, p4: 16.0, p5: 7.5},
  timing: {
    p1: {tStars: 3.2, tOpenApp: 5.5, tIosDesktop: 7.5, tNoFlash: 9.2, tUninstall: 11.0},
    p2: {tNotEmu: 2.3, tSameChip: 4.0, tRewriteKernel: 6.2, tNativeRun: 8.5},
    p3: {tUnpack2m: 0.4, tBoot1m: 3.4, tSnapdragonGpu: 6.2, tFps120: 8.6, tFeatures: 10.2, tApk16: 12.4, tDownload11g: 15.2},
    p4: {tReq50g: 2.4, tNonSnapdragon: 5.4, tAppStoreLock: 7.8, tSafariIpa: 11.4},
    p5: {tEarlyDev: 0.4, tSparePhone: 2.4},
  },
  media: {
    stillMode: true,
    p1HookVideo: '',
    p1HookFrames: 240,
    p3DeskVideo: '',
    p3DeskFrames: 240,
    p5OutroVideo: '',
    p5OutroFrames: 240,
    p1HookStill: '',
    p3DeskStill: '',
    p5OutroStill: '',
    stageWarmImg: '',
    shotHomeImg: '',
    shotKernelImg: '',
    shotReqImg: '',
    shotGithubImg: '',
  },
  subtitles: {p1: [], p2: [], p3: [], p4: [], p5: []},
};

const idroidMetadata = ({props}: {props: IdroidVideoProps}) => {
  const total =
    props.durations.p1 +
    props.durations.p2 +
    props.durations.p3 +
    props.durations.p4 +
    props.durations.p5;
  return {
    fps: props.fps,
    durationInFrames: Math.max(1, Math.ceil(total * props.fps - 0.000001)),
  };
};

const defaultQwenSvgCoverProps: QwenSvgCoverProps = {
  hero3x4Img: '',
  hero16x9Img: '',
};

const defaultQwenSvgProps: QwenSvgVideoProps = {
  platform: 'xiaohongshu',
  fps: 30,
  audioUrl: '',
  durations: {p1: 12.0, p2: 15.0, p3: 15.0, p4: 11.0, p5: 13.0},
  timing: {
    p1: {tQwenSvg: 2.8, tNotepad: 4.5, tModVision: 7.5, tModMotion: 8.2, tModSub: 8.9, tModAudio: 9.6, tOneCode: 10.6},
    p2: {tFile45k: 4.2, tZeroAudio: 7.2, tTeaActs: 9.8, tLessThanTenth: 12.6},
    p3: {tAudioFocus: 2.8, tSplitCoeff: 4.8, tDecodeWave: 9.2, tShinchan33k: 12.2},
    p4: {tRedrawAll: 3.0, tPureCode: 5.5, tFixText: 6.5, tFixMotion: 7.6, tFixAudio: 9.2},
    p5: {tRepoOnly: 1.8, tNotOpen: 5.2, tNoPhotoreal: 7.2, tCartoonOnly: 9.8, tExplorePath: 11.8},
  },
  media: {
    stillMode: true,
    p1HookVideo: '',
    p1HookFrames: 240,
    p5OutroVideo: '',
    p5OutroFrames: 240,
    p1HookStill: '',
    p5OutroStill: '',
    stageWarmImg: '',
    doreamenVideo: '',
    doreamenFrames: 600,
    teaSceneVideo: '',
    teaSceneFrames: 600,
    cosineCardVideo: '',
    cosineCardFrames: 500,
    codeAudio3dVideo: '',
    codeAudio3dFrames: 500,
    githubShot9x16: '',
    githubShot16x9: '',
  },
  subtitles: {p1: [], p2: [], p3: [], p4: [], p5: []},
};

const qwenSvgMetadata = ({props}: {props: QwenSvgVideoProps}) => {
  const total =
    props.durations.p1 +
    props.durations.p2 +
    props.durations.p3 +
    props.durations.p4 +
    props.durations.p5;
  return {
    fps: props.fps,
    durationInFrames: Math.max(1, Math.ceil(total * props.fps - 0.000001)),
  };
};

const defaultAstraReviewCoverProps: AstraReviewCoverProps = {
  hero3x4Img: '',
  hero16x9Img: '',
};

const defaultAstraReviewProps: AstraReviewVideoProps = {
  platform: 'xiaohongshu',
  fps: 30,
  audioUrl: '',
  durations: {p1: 11.0, p2: 15.0, p3: 18.0, p4: 15.0, p5: 10.0},
  timing: {
    p1: {tUsage3x: 2.6, tSpeed25: 5.5, tRank2: 7.0, tCostQuarter: 8.6},
    p2: {tDirectAv: 2.0, tNoTranscript: 4.0, tTennis3d: 6.2, tPersistent: 10.2, tDeadline: 12.2, t24Hours: 13.4},
    p3: {tHalluc64: 3.8, tGuessHard: 6.2, tPickTask: 9.8, tCodePlus3: 11.4, tSciMinus4: 13.8, tCost3x: 16.4},
    p4: {tBaseSame: 0.4, tOver272k: 2.4, tDoubleFee: 5.0, tSafetyReport: 7.8, tStopAsk: 9.6, tBypassRise: 11.6},
    p5: {tCodeDocs: 0.4, tFactCheck: 3.4, tLongTask: 5.8, tManualConfirm: 7.6},
  },
  media: {
    stillMode: true,
    backdropVideo: '',
    backdropFrames: 240,
    heroStill: '',
    stageStill: '',
  },
  subtitles: {p1: [], p2: [], p3: [], p4: [], p5: []},
};

const astraReviewMetadata = ({props}: {props: AstraReviewVideoProps}) => {
  const total =
    props.durations.p1 +
    props.durations.p2 +
    props.durations.p3 +
    props.durations.p4 +
    props.durations.p5;
  return {
    fps: props.fps,
    durationInFrames: Math.max(1, Math.ceil(total * props.fps - 0.000001)),
  };
};

const defaultRiemannMitCoverProps: RiemannMitCoverProps = {
  hero3x4Img: '',
  hero16x9Img: '',
};

const defaultRiemannMitProps: RiemannMitVideoProps = {
  platform: 'xiaohongshu',
  fps: 30,
  audioUrl: '',
  durations: {p1: 11.0, p2: 10.5, p3: 13.5, p4: 15.0, p5: 12.0},
  timing: {
    p1: {tTwelve: 2.8, tConjectures: 5.6, tVerifyCode: 8.4},
    p2: {t192Cores: 0.4, t200kLines: 4.8, tSandbox: 7.8},
    p3: {tBuild210s: 0.3, tZeroErrors: 2.5, tByteIdentical: 3.8, tThreeAxioms: 7.6, tKernelsPass: 10.6},
    p4: {tPageTop: 0.3, tChallengeOnly: 2.2, tLogicOk: 5.6, tSeparateQuestion: 8.6, tNotSettled: 12.6},
    p5: {tRawData: 0.4, tNotPaper: 4.8, tPublicNow: 6.4, tPeerReview: 8.8},
  },
  media: {
    stillMode: true,
    backdropVideo: '',
    backdropFrames: 240,
    heroStill: '',
    shotGithubHistory: '',
    shotMitTop: '',
    shotMitTable: '',
    shotGithubReadme: '',
  },
  subtitles: {p1: [], p2: [], p3: [], p4: [], p5: []},
};

const riemannMitMetadata = ({props}: {props: RiemannMitVideoProps}) => {
  const total =
    props.durations.p1 +
    props.durations.p2 +
    props.durations.p3 +
    props.durations.p4 +
    props.durations.p5;
  return {
    fps: props.fps,
    durationInFrames: Math.max(1, Math.ceil(total * props.fps - 0.000001)),
  };
};

const defaultAppleV3Props: AppleMinimalV3Props = {
  platform: 'xiaohongshu',
  fps: 30,
  audioUrl: '',
  durations: {p1: 15, p2: 22, p3: 26, p4: 11},
  timing: {
    p1: {tCommonApps: 4.42, tSwipeCut: 5.8, tRareApps: 8.6, tFlipPages: 9.4, tSearchCut: 12.32},
    p2: {tMirror: 2.88, tPromptCut: 6.0, tPromptCard: 8.55, tFreePlay: 10.95, tWeirdCut: 13.52, tBebird: 14.8, tShokz: 17.3},
    p3: {
      tDurationBar: 2.48,
      tFirstPickup: 4.08,
      tDataBridgeCut: 4.93,
      tReadIn: 5.42,
      tPhoneDemoCut: 7.52,
      tDock4: 7.72,
      tBottom8: 10.78,
      tTopStack: 12.64,
      tStackFlip: 14.4,
      tFolders: 16.02,
      tLeftHand: 17.7,
      tFolderPages: 21.38,
      tFolderSwipe: 23.55,
    },
    p4: {tNoPlugin: 0.64, tMacAi: 2.72, tOutroCut: 6.18},
  },
  media: {
    c01aVideo: '',
    c01aFrames: 180,
    p1bSwipeVideo: '',
    p1bSwipeFrames: 240,
    searchVideo: '',
    searchFrames: 150,
    c05aVideo: '',
    c05aFrames: 180,
    p2bPromptVideo: '',
    p2bPromptFrames: 240,
    c03aVideo: '',
    c03aFrames: 150,
    c04aVideo: '',
    c04aFrames: 180,
    lefthandVideo: '',
    lefthandFrames: 180,
  },
  subtitles: {p1: [], p2: [], p3: [], p4: []},
};

const appleV3Metadata = ({props}: {props: AppleMinimalV3Props}) => {
  const total = props.durations.p1 + props.durations.p2 + props.durations.p3 + props.durations.p4;
  return {
    fps: props.fps,
    durationInFrames: Math.max(1, Math.ceil(total * props.fps - 0.000001)),
  };
};

const defaultAppleV2Props: AppleMinimalV2Props = {
  platform: 'xiaohongshu',
  fps: 30,
  audioUrl: '',
  durations: {seg01: 7.94, seg02: 15.86, seg03: 16.74, seg04: 19.38, seg05: 18.7},
  media: {
    c01aVideo: '',
    c01aFrames: 180,
    c01bVideo: '',
    c01bFrames: 120,
    c02Video: '',
    c02Frames: 180,
    c03aVideo: '',
    c03aFrames: 150,
    c03bVideo: '',
    c03bFrames: 210,
    c04aVideo: '',
    c04aFrames: 180,
    c04bVideo: '',
    c04bFrames: 150,
    c05aVideo: '',
    c05aFrames: 180,
    c05cVideo: '',
    c05cFrames: 150,
  },
  subtitles: {seg01: [], seg02: [], seg03: [], seg04: [], seg05: []},
};

const appleV2Metadata = ({props}: {props: AppleMinimalV2Props}) => {
  const total =
    props.durations.seg01 +
    props.durations.seg02 +
    props.durations.seg03 +
    props.durations.seg04 +
    props.durations.seg05;
  return {
    fps: props.fps,
    durationInFrames: Math.max(1, Math.ceil(total * props.fps - 0.000001)),
  };
};

const appleMetadata = ({props}: {props: AppleMinimalVideoProps}) => {
  const total =
    props.durations.seg01 +
    props.durations.seg02 +
    props.durations.seg03 +
    props.durations.seg04 +
    props.durations.seg05;
  return {
    fps: props.fps,
    durationInFrames: Math.max(1, Math.ceil(total * props.fps - 0.000001)),
  };
};

const cinemaMetadata = ({props}: {props: VideoCompositionProps}) => ({
  fps: props.fps,
  durationInFrames: props.scenes.length
    ? Math.max(1, Math.ceil(props.scenes.reduce((sum, scene) => sum + scene.durationSec, 0) * props.fps - 0.000001))
    : 300,
});

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="TechVideoXhs"
        component={CinemaV2Composition}
        durationInFrames={300}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{...defaultProps, platform: 'xiaohongshu'}}
        calculateMetadata={cinemaMetadata}
      />
      <Composition
        id="TechVideoX"
        component={CinemaV2Composition}
        durationInFrames={300}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{...defaultProps, platform: 'x'}}
        calculateMetadata={cinemaMetadata}
      />
      <Composition
        id="CinemaV2Xhs"
        component={CinemaV2Composition}
        durationInFrames={300}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{...defaultProps, platform: 'xiaohongshu'}}
        calculateMetadata={cinemaMetadata}
      />
      <Composition
        id="CinemaV2X"
        component={CinemaV2Composition}
        durationInFrames={300}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{...defaultProps, platform: 'x'}}
        calculateMetadata={cinemaMetadata}
      />
      <Composition
        id="AppleMinimalLayoutXhs"
        component={AppleMinimalLayoutVideo}
        durationInFrames={2359}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{...defaultAppleProps, platform: 'xiaohongshu'}}
        calculateMetadata={appleMetadata}
      />
      <Composition
        id="AppleMinimalLayoutX"
        component={AppleMinimalLayoutVideo}
        durationInFrames={2359}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{...defaultAppleProps, platform: 'x'}}
        calculateMetadata={appleMetadata}
      />
      <Still
        id="AppleMinimalCover3x4"
        component={AppleMinimalCover3x4}
        width={1200}
        height={1600}
        defaultProps={defaultCoverProps}
      />
      <Composition
        id="AppleMinimalLayoutV2Xhs"
        component={AppleMinimalLayoutV2Video}
        durationInFrames={2359}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{...defaultAppleV2Props, platform: 'xiaohongshu'}}
        calculateMetadata={appleV2Metadata}
      />
      <Composition
        id="AppleMinimalLayoutV2X"
        component={AppleMinimalLayoutV2Video}
        durationInFrames={2359}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{...defaultAppleV2Props, platform: 'x'}}
        calculateMetadata={appleV2Metadata}
      />
      <Still
        id="AppleMinimalCoverV2"
        component={AppleMinimalCoverV2}
        width={1200}
        height={1600}
        defaultProps={defaultCoverV2Props}
      />
      <Composition
        id="AppleMinimalLayoutV3Xhs"
        component={AppleMinimalLayoutV3Video}
        durationInFrames={2220}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{...defaultAppleV3Props, platform: 'xiaohongshu'}}
        calculateMetadata={appleV3Metadata}
      />
      <Composition
        id="AppleMinimalLayoutV3X"
        component={AppleMinimalLayoutV3Video}
        durationInFrames={2220}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{...defaultAppleV3Props, platform: 'x'}}
        calculateMetadata={appleV3Metadata}
      />
      <Still
        id="AppleMinimalCoverV3"
        component={AppleMinimalCoverV3}
        width={1200}
        height={1600}
        defaultProps={defaultCoverV3Props}
      />
      <Composition
        id="NanoBanana3Xhs"
        component={NanoBanana3Video}
        durationInFrames={2104}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{...defaultNB3Props, platform: 'xiaohongshu'}}
        calculateMetadata={nb3Metadata}
      />
      <Composition
        id="NanoBanana3X"
        component={NanoBanana3Video}
        durationInFrames={2104}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{...defaultNB3Props, platform: 'x'}}
        calculateMetadata={nb3Metadata}
      />
      <Still
        id="NanoBanana3Cover3x4"
        component={NanoBanana3Cover3x4}
        width={1200}
        height={1600}
        defaultProps={defaultNB3CoverProps}
      />
      <Still
        id="NanoBanana3Cover16x9"
        component={NanoBanana3Cover16x9}
        width={1920}
        height={1080}
        defaultProps={defaultNB3CoverProps}
      />
      <Composition
        id="MacQwen4Xhs"
        component={MacQwen4Video}
        durationInFrames={2550}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{...defaultMacQwen4Props, platform: 'xiaohongshu'}}
        calculateMetadata={macQwen4Metadata}
      />
      <Composition
        id="MacQwen4X"
        component={MacQwen4Video}
        durationInFrames={2550}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{...defaultMacQwen4Props, platform: 'x'}}
        calculateMetadata={macQwen4Metadata}
      />
      <Still
        id="MacQwen4Cover3x4"
        component={MacQwen4Cover3x4}
        width={1200}
        height={1600}
        defaultProps={defaultMacQwen4CoverProps}
      />
      <Still
        id="MacQwen4Cover16x9"
        component={MacQwen4Cover16x9}
        width={1920}
        height={1080}
        defaultProps={defaultMacQwen4CoverProps}
      />
      <Composition
        id="IdroidXhs"
        component={IdroidVideo}
        durationInFrames={1965}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{...defaultIdroidProps, platform: 'xiaohongshu'}}
        calculateMetadata={idroidMetadata}
      />
      <Composition
        id="IdroidYouTube"
        component={IdroidVideo}
        durationInFrames={1965}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{...defaultIdroidProps, platform: 'youtube'}}
        calculateMetadata={idroidMetadata}
      />
      <Still
        id="IdroidCover3x4"
        component={IdroidCover3x4}
        width={1200}
        height={1600}
        defaultProps={defaultIdroidCoverProps}
      />
      <Still
        id="IdroidCover16x9"
        component={IdroidCover16x9}
        width={1920}
        height={1080}
        defaultProps={defaultIdroidCoverProps}
      />
      <Composition
        id="QwenSvgXhs"
        component={QwenSvgVideo}
        durationInFrames={1980}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{...defaultQwenSvgProps, platform: 'xiaohongshu'}}
        calculateMetadata={qwenSvgMetadata}
      />
      <Composition
        id="QwenSvgYouTube"
        component={QwenSvgVideo}
        durationInFrames={1980}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{...defaultQwenSvgProps, platform: 'youtube'}}
        calculateMetadata={qwenSvgMetadata}
      />
      <Still
        id="QwenSvgCover3x4"
        component={QwenSvgCover3x4}
        width={1200}
        height={1600}
        defaultProps={defaultQwenSvgCoverProps}
      />
      <Still
        id="QwenSvgCover16x9"
        component={QwenSvgCover16x9}
        width={1920}
        height={1080}
        defaultProps={defaultQwenSvgCoverProps}
      />
      <Composition
        id="AstraReviewXhs"
        component={AstraReviewVideo}
        durationInFrames={2070}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{...defaultAstraReviewProps, platform: 'xiaohongshu'}}
        calculateMetadata={astraReviewMetadata}
      />
      <Composition
        id="AstraReviewYouTube"
        component={AstraReviewVideo}
        durationInFrames={2070}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{...defaultAstraReviewProps, platform: 'youtube'}}
        calculateMetadata={astraReviewMetadata}
      />
      <Still
        id="AstraReviewCover3x4"
        component={AstraReviewCover3x4}
        width={1200}
        height={1600}
        defaultProps={defaultAstraReviewCoverProps}
      />
      <Still
        id="AstraReviewCover16x9"
        component={AstraReviewCover16x9}
        width={1920}
        height={1080}
        defaultProps={defaultAstraReviewCoverProps}
      />
      <Composition
        id="RiemannMitXhs"
        component={RiemannMitVideo}
        durationInFrames={1860}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{...defaultRiemannMitProps, platform: 'xiaohongshu'}}
        calculateMetadata={riemannMitMetadata}
      />
      <Composition
        id="RiemannMitYouTube"
        component={RiemannMitVideo}
        durationInFrames={1860}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{...defaultRiemannMitProps, platform: 'youtube'}}
        calculateMetadata={riemannMitMetadata}
      />
      <Still
        id="RiemannMitCover3x4"
        component={RiemannMitCover3x4}
        width={1080}
        height={1440}
        defaultProps={defaultRiemannMitCoverProps}
      />
      <Still
        id="RiemannMitCover16x9"
        component={RiemannMitCover16x9}
        width={1920}
        height={1080}
        defaultProps={defaultRiemannMitCoverProps}
      />
      <Folder name="MotionLibrary">
        {MOTION_LIBRARY_COMPONENTS.map((entry) => (
          <Composition
            key={entry.meta.id}
            id={toCompositionId(entry.meta.id)}
            component={entry.component}
            durationInFrames={entry.meta.durationInFrames}
            fps={entry.meta.fps}
            width={entry.meta.width}
            height={entry.meta.height}
            defaultProps={entry.defaultProps}
          />
        ))}
      </Folder>
      <Folder name="MotionReproductions">
        {MOTION_REPRODUCTION_COMPONENTS.map((entry) => (
          <Composition
            key={entry.meta.id}
            id={toCompositionId(entry.meta.id)}
            component={entry.component}
            durationInFrames={entry.meta.durationInFrames}
            fps={entry.meta.fps}
            width={entry.meta.width}
            height={entry.meta.height}
            defaultProps={entry.defaultProps}
          />
        ))}
      </Folder>
    </>
  );
};
