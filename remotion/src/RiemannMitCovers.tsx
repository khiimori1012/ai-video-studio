import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {FONT_SANS} from './AppleV3DeviceUI';

export type RiemannMitCoverProps = {
  hero3x4Img: string;
  hero16x9Img: string;
};

/* ============================================================================
   3:4 PORTRAIT COVER (1080x1440) — 小红书 / 微信视频号 / 抖音
   北欧冷调数学档案室静物构图，单承诺无目录感，居中安全区排版，
   仅用中文大字：AI发黎曼猜想手稿，麻省理工验了20万行
   （严格 0 海外模型英文原名、0 感叹号、0 数字编号）
   ============================================================================ */
export const RiemannMitCover3x4: React.FC<RiemannMitCoverProps> = ({hero3x4Img}) => {
  return (
    <AbsoluteFill
      style={{
        width: 1080,
        height: 1440,
        backgroundColor: '#F2F4F6',
        fontFamily: FONT_SANS,
        overflow: 'hidden',
      }}
    >
      {hero3x4Img ? (
        <Img
          src={staticFile(hero3x4Img)}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'center bottom',
          }}
        />
      ) : null}

      {/* Restrained Nordic mist veil for upper headline clarity while archival desk gleams below */}
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(242, 244, 246, 0.94) 0%, rgba(242, 244, 246, 0.86) 36%, rgba(242, 244, 246, 0.24) 55%, rgba(242, 244, 246, 0.0) 70%)',
        }}
      />

      {/* Subtle fine archival coordinate hairline */}
      <svg
        width="1080"
        height="680"
        style={{position: 'absolute', top: 0, left: 0, opacity: 0.22, pointerEvents: 'none'}}
      >
        <defs>
          <pattern id="riemann-cov-grid-3x4" width="45" height="45" patternUnits="userSpaceOnUse">
            <path d="M 45 0 L 0 0 0 45" fill="none" stroke="#9AA5B1" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="1080" height="680" fill="url(#riemann-cov-grid-3x4)" />
      </svg>

      {/* Thin top & bottom editorial registration rule inside safe margins */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          height: '100%',
          padding: '132px 76px 84px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          alignItems: 'center',
          boxSizing: 'border-box',
        }}
      >
        <div
          style={{
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
          }}
        >
          {/* Minimal thin slate-blue archival bar */}
          <div
            style={{
              width: 56,
              height: 4,
              backgroundColor: '#3B5B78',
              marginBottom: 42,
            }}
          />

          {/* Centered Safe-Zone Chinese Headline Only */}
          <div
            style={{
              fontSize: 88,
              fontWeight: 800,
              lineHeight: 1.24,
              letterSpacing: '-0.025em',
              color: '#1F2429',
            }}
          >
            <div>AI发黎曼猜想手稿，</div>
            <div style={{marginTop: 18}}>
              麻省理工验了<span style={{color: '#3B5B78'}}>20万行</span>
            </div>
          </div>

          <div
            style={{
              width: 220,
              height: 1,
              backgroundColor: '#D8DEE4',
              marginTop: 46,
            }}
          />
        </div>

        <div style={{height: 24}} />
      </div>
    </AbsoluteFill>
  );
};

/* ============================================================================
   16:9 LANDSCAPE COVER (1920x1080) — YouTube / X
   同源北欧冷调数学档案室静物，左侧留白排版主标题，右侧数学手稿静物完整呈现
   ============================================================================ */
export const RiemannMitCover16x9: React.FC<RiemannMitCoverProps> = ({hero16x9Img}) => {
  return (
    <AbsoluteFill
      style={{
        width: 1920,
        height: 1080,
        backgroundColor: '#F2F4F6',
        fontFamily: FONT_SANS,
        overflow: 'hidden',
      }}
    >
      {hero16x9Img ? (
        <Img
          src={staticFile(hero16x9Img)}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'right center',
          }}
        />
      ) : null}

      <AbsoluteFill
        style={{
          background:
            'linear-gradient(96deg, rgba(242, 244, 246, 0.96) 0%, rgba(242, 244, 246, 0.88) 46%, rgba(242, 244, 246, 0.16) 66%, rgba(242, 244, 246, 0.0) 80%)',
        }}
      />

      <svg
        width="1080"
        height="1080"
        style={{position: 'absolute', top: 0, left: 0, opacity: 0.2, pointerEvents: 'none'}}
      >
        <defs>
          <pattern id="riemann-cov-grid-16x9" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#9AA5B1" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="1080" height="1080" fill="url(#riemann-cov-grid-16x9)" />
      </svg>

      <div
        style={{
          position: 'relative',
          zIndex: 2,
          width: 1120,
          height: '100%',
          padding: '132px 0 96px 104px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          boxSizing: 'border-box',
        }}
      >
        <div>
          <div
            style={{
              width: 64,
              height: 4,
              backgroundColor: '#3B5B78',
              marginBottom: 46,
            }}
          />

          <div
            style={{
              fontSize: 98,
              fontWeight: 800,
              lineHeight: 1.24,
              letterSpacing: '-0.028em',
              color: '#1F2429',
            }}
          >
            <div>AI发黎曼猜想手稿，</div>
            <div style={{marginTop: 20}}>
              麻省理工验了<span style={{color: '#3B5B78'}}>20万行</span>
            </div>
          </div>

          <div
            style={{
              width: 320,
              height: 1,
              backgroundColor: '#D8DEE4',
              marginTop: 52,
            }}
          />
        </div>

        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 12,
            color: '#5C6773',
            fontSize: 26,
            fontWeight: 600,
            letterSpacing: '0.06em',
          }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: '#3B5B78',
              display: 'inline-block',
            }}
          />
          <span>示例频道</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};
