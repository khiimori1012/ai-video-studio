import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';

export type AppleCoverV2Props = {
  bgImage: string;
};

const FONT_SANS =
  '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "SF Pro Display", "Helvetica Neue", sans-serif';

export const AppleMinimalCoverV2: React.FC<AppleCoverV2Props> = ({bgImage}) => {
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
      {/* 2K Nano Banana Pro 满出血亮屏实拍底图（自然光人手持亮屏 iPhone，零黑屏） */}
      {bgImage ? (
        <Img
          src={staticFile(bgImage)}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'center 58%',
          }}
        />
      ) : null}

      {/* 顶部柔和暖白渐变护字层，下半部手握亮屏手机 100% 通透清晰 */}
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(250, 248, 244, 0.86) 0%, rgba(250, 248, 244, 0.56) 32%, rgba(250, 248, 244, 0.08) 50%, rgba(255, 255, 255, 0) 62%)',
        }}
      />

      {/* 杂志级排版层（严禁 backdropFilter） */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          height: '100%',
          padding: '62px 66px 50px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          boxSizing: 'border-box',
        }}
      >
        <div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: 27,
              fontWeight: 600,
              color: '#4B5563',
              paddingBottom: 20,
              borderBottom: '1.5px solid rgba(15, 23, 42, 0.10)',
              letterSpacing: '0.02em',
            }}
          >
            <span>真实整理实测 · 约 15 分钟</span>
            <span>Mac 连线 · 零越狱</span>
          </div>

          <div
            style={{
              marginTop: 42,
              fontSize: 82,
              fontWeight: 800,
              lineHeight: 1.24,
              letterSpacing: '-0.025em',
              color: '#141619',
            }}
          >
            <div>懒得手拖</div>
            <div style={{fontSize: 73, marginTop: 8, whiteSpace: 'nowrap'}}>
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
            六页压成一页，没越狱也没在手机装软件
          </div>
        </div>

        {/* 底部高质感摘要胶囊（纯乳白不透明层次，无 backdropFilter） */}
        <div
          style={{
            background: 'rgba(255, 255, 255, 0.94)',
            border: '1.5px solid rgba(255, 255, 255, 0.98)',
            boxShadow: '0 14px 36px rgba(15, 23, 42, 0.12)',
            borderRadius: 24,
            padding: '20px 26px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 18,
          }}
        >
          <span style={{fontSize: 27, fontWeight: 700, color: '#1F2937'}}>
            调苹果自带桌面接口 · 镜像截 27 张图核对完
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
            看完整实测 →
          </span>
        </div>
      </div>
    </AbsoluteFill>
  );
};
