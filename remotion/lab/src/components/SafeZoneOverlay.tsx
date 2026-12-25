import React from 'react';

interface SafeZoneOverlayProps {
  visible: boolean;
  ratio: '9:16' | '16:9';
}

/**
 * Exact proportional Xiaohongshu 9:16 safe-zone guide (1080x1920):
 * - Top:    175 / 1920 = 9.115%
 * - Right:  148 / 1080 = 13.704%
 * - Bottom: 420 / 1920 = 21.875%
 * - Left:    64 / 1080 = 5.926%
 */
export const SafeZoneOverlay: React.FC<SafeZoneOverlayProps> = ({visible, ratio}) => {
  if (!visible || ratio !== '9:16') {
    return null;
  }
  return (
    <div className="safezone-overlay" data-testid="xhs-safezone-overlay" aria-label="小红书 9:16 安全区红框">
      <div className="safezone-band safezone-top">
        <span>顶部避让 175px</span>
      </div>
      <div className="safezone-band safezone-right">
        <span>右侧 148px</span>
      </div>
      <div className="safezone-band safezone-bottom">
        <span>底部文案/交互避让 420px</span>
      </div>
      <div className="safezone-band safezone-left" />
      <div className="safezone-safe-frame">
        <span className="safezone-safe-badge">小红书安全可视区</span>
      </div>
    </div>
  );
};
