import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';

export type AppleCoverProps = {
  bgImage: string;
};

const FONT_SANS =
  '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "SF Pro Display", "Helvetica Neue", sans-serif';

export const AppleMinimalCover3x4: React.FC<AppleCoverProps> = ({bgImage}) => {
  return (
    <AbsoluteFill
      style={{
        width: 1200,
        height: 1600,
        backgroundColor: '#EEF2F6',
        fontFamily: FONT_SANS,
        overflow: 'hidden',
      }}
    >
      {/* 2K Nano Banana Pro 满出血实拍底图 */}
      {bgImage ? (
        <Img
          src={staticFile(bgImage)}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'center 62%',
          }}
        />
      ) : null}

      {/* 上半部轻雾通透渐变，确保文字锐利清晰同时下半部 48% 实景桌面 100% 透亮 */}
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(246, 248, 252, 0.78) 0%, rgba(246, 248, 252, 0.48) 34%, rgba(246, 248, 252, 0.08) 52%, rgba(255, 255, 255, 0) 64%)',
        }}
      />

      {/* 杂志级排版层 */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          height: '100%',
          padding: '64px 66px 52px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          boxSizing: 'border-box',
        }}
      >
        {/* 顶部留白排版区 */}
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
            <span>真实整理记录 · 约 15 分钟</span>
            <span>Mac 连线 · 零越狱</span>
          </div>

          <div
            style={{
              marginTop: 44,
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
              marginTop: 28,
              fontSize: 34,
              fontWeight: 600,
              color: '#4B5563',
              lineHeight: 1.45,
            }}
          >
            六页压成一页，没越狱也没在手机装软件
          </div>
        </div>

        {/* 底部克制磨砂玻璃摘要条（对标 xhs-01 杂志底部胶囊） */}
        <div
          style={{
            background: 'rgba(255, 255, 255, 0.84)',
            backdropFilter: 'blur(22px) saturate(160%)',
            WebkitBackdropFilter: 'blur(22px) saturate(160%)',
            border: '1.5px solid rgba(255, 255, 255, 0.96)',
            boxShadow: '0 14px 36px rgba(15, 23, 42, 0.08)',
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
