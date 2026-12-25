import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';

export type AppleCoverV3Props = {
  bgImage: string;
};

const FONT_SANS =
  '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "SF Pro Display", "Helvetica Neue", sans-serif';

export const AppleMinimalCoverV3: React.FC<AppleCoverV3Props> = ({bgImage}) => {
  return (
    <AbsoluteFill
      style={{
        width: 1200,
        height: 1600,
        backgroundColor: '#F5F2EC',
        fontFamily: FONT_SANS,
        overflow: 'hidden',
      }}
    >
      {/* 满出血自然光左手手持真灵动岛清爽单页 iPhone 底图 */}
      {bgImage ? (
        <Img
          src={staticFile(bgImage)}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'center 72%',
          }}
        />
      ) : null}

      {/* 顶部柔和暖白护字渐变，下半部左手单页真机完全通透清晰 */}
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(250, 248, 244, 0.94) 0%, rgba(250, 248, 244, 0.80) 28%, rgba(250, 248, 244, 0.20) 46%, rgba(255, 255, 255, 0) 58%)',
        }}
      />

      {/* 极简苹果杂志级排版（彻底清零左上角 AI 汇报小标签，零 backdropFilter） */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          height: '100%',
          padding: '74px 66px 52px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          boxSizing: 'border-box',
        }}
      >
        <div>
          <div
            style={{
              fontSize: 86,
              fontWeight: 800,
              lineHeight: 1.22,
              letterSpacing: '-0.025em',
              color: '#141619',
            }}
          >
            <div>懒得手拖</div>
            <div style={{fontSize: 73, marginTop: 10, whiteSpace: 'nowrap'}}>
              让 AI 把 <span style={{color: '#0071E3'}}>175 个 App</span> 理成一页
            </div>
          </div>

          <div
            style={{
              marginTop: 26,
              fontSize: 34,
              fontWeight: 600,
              color: '#374151',
              lineHeight: 1.45,
            }}
          >
            不用越狱不装插件，按屏幕使用时间排成顺手一页
          </div>
        </div>

        {/* 底部克制摘要条 */}
        <div
          style={{
            background: 'rgba(255, 255, 255, 0.95)',
            border: '1.5px solid rgba(255, 255, 255, 0.98)',
            boxShadow: '0 14px 36px rgba(15, 23, 42, 0.14)',
            borderRadius: 24,
            padding: '20px 28px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 18,
          }}
        >
          <span style={{fontSize: 27, fontWeight: 700, color: '#1F2937'}}>
            苹果自带 iPhone 镜像 + AI · 左撇子单手友好布局
          </span>
          <span
            style={{
              padding: '10px 24px',
              borderRadius: 999,
              background: '#141619',
              color: '#FFFFFF',
              fontSize: 24,
              fontWeight: 700,
              whiteSpace: 'nowrap',
            }}
          >
            看完整分享 →
          </span>
        </div>
      </div>
    </AbsoluteFill>
  );
};
