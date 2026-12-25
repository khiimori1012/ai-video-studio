import React, {Suspense, lazy, useRef, useState} from 'react';
import type {PlayerRef} from '@remotion/player';
import {type ComponentCatalogItem, STATUS_LABELS} from '../types';
import {PlayerErrorBoundary} from './ErrorBoundary';

const LazyRemotionPlayer = lazy(() => import('./LazyRemotionPlayer'));

interface PlayerCardProps {
  item: ComponentCatalogItem;
  previewRatio: '9:16' | '16:9';
  isActivePlayer: boolean;
  onActivatePlayer: (id: string | null) => void;
  onOpenDetail: (item: ComponentCatalogItem) => void;
  onCopyPrompt: (text: string, key: string) => void;
  copiedKey: string | null;
}

export const PlayerCard: React.FC<PlayerCardProps> = ({
  item,
  previewRatio,
  isActivePlayer,
  onActivatePlayer,
  onOpenDetail,
  onCopyPrompt,
  copiedKey,
}) => {
  const playerRef = useRef<PlayerRef | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentFrame, setCurrentFrame] = useState(0);
  const [posterFailed, setPosterFailed] = useState(false);

  const isPortrait = previewRatio === '9:16';
  const isThree = item.engine.includes('three');
  const posterSrc = `/posters/${encodeURIComponent(item.id)}.png`;

  const handleTogglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isActivePlayer) {
      setCurrentFrame(0);
      onActivatePlayer(item.id);
      return;
    }
    const p = playerRef.current;
    if (!p) {
      onActivatePlayer(null);
      return;
    }
    if (isPlaying) {
      p.pause();
    } else {
      p.play();
    }
  };

  const handleMouseEnter = () => {
    // Non-3D cards support lightweight hover preview; 3D plays on click to protect WebGL GPU memory.
    if (!isThree && !isActivePlayer) {
      setCurrentFrame(0);
      onActivatePlayer(item.id);
    }
  };

  const handleMouseLeave = () => {
    if (!isThree && isActivePlayer) {
      playerRef.current?.pause();
      setIsPlaying(false);
    }
  };

  const copyKey = `card-${item.id}`;
  const isCopied = copiedKey === copyKey;
  const progressPct = Math.min(100, Math.round((currentFrame / Math.max(1, item.durationInFrames - 1)) * 100));

  return (
    <article
      className="motion-card"
      data-testid={`component-card-${item.id}`}
      onClick={() => onOpenDetail(item)}
    >
      <div
        className={`card-stage ${isPortrait ? 'stage-portrait' : 'stage-landscape'}`}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <div className="engine-badges">
          {item.engine.map((eng) => (
            <span key={eng} className={`engine-pill engine-${eng}`}>
              {eng}
            </span>
          ))}
        </div>

        {isActivePlayer ? (
          <PlayerErrorBoundary label={item.id}>
            <Suspense
              fallback={
                <div className="player-loading-stage">
                  <span className="player-loading-pill">正在载入播放器…</span>
                </div>
              }
            >
              <LazyRemotionPlayer
                componentId={item.id}
                ratio={previewRatio}
                initialFrame={0}
                autoPlay
                controls={false}
                clickToPlay={false}
                loop
                playerRefOut={playerRef}
                onFrameUpdate={setCurrentFrame}
                onPlayingChange={setIsPlaying}
              />
            </Suspense>
          </PlayerErrorBoundary>
        ) : !posterFailed ? (
          <img
            src={posterSrc}
            alt={`${item.name} 首帧封面`}
            className="card-poster-img"
            loading="lazy"
            onError={() => setPosterFailed(true)}
          />
        ) : (
          <div className="card-poster-fallback" data-testid={`poster-fallback-${item.id}`}>
            <span className="fallback-kicker">{item.engine.join(' · ')}</span>
            <strong className="fallback-name">{item.name}</strong>
            <span className="fallback-hint">点击中间播放键实时预览</span>
          </div>
        )}

        <button
          type="button"
          className={`card-play-overlay ${isActivePlayer && isPlaying ? 'playing' : ''}`}
          data-testid={`play-card-${item.id}`}
          onClick={handleTogglePlay}
          aria-label={isActivePlayer && isPlaying ? '暂停预览' : '播放预览'}
        >
          <span className="play-circle">{isActivePlayer && isPlaying ? '❚❚' : '▶'}</span>
        </button>

        <div className="card-timeline-hud">
          <div className="card-progress-track">
            <div className="card-progress-fill" style={{width: `${progressPct}%`}} />
          </div>
          <span className="card-frame-readout">
            帧 {currentFrame} / {item.durationInFrames} · {item.fps}fps
          </span>
        </div>
      </div>

      <div className="card-body">
        <div className="card-header-row">
          <h3 className="card-title">{item.name}</h3>
          <span className={`status-pill status-${item.status}`}>
            {STATUS_LABELS[item.status] || item.status}
          </span>
        </div>

        <p className="card-desc">{item.description}</p>
        {item.narrativeRelations?.length ? (
          <div className="relation-tags" aria-label="适用口播">
            {item.narrativeRelations.slice(0, 2).map(tag => <span key={tag}>{tag}</span>)}
          </div>
        ) : null}

        <div className="card-meta-row">
          <span className="rating-readout">
            {item.rating ? `★ ${item.rating}.0` : '未评分'}
          </span>
          <span className="ratio-readout">{item.aspectRatios.join(' / ')}</span>
        </div>

        <div className="card-actions" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            className="btn btn-primary"
            data-testid={`open-drawer-${item.id}`}
            onClick={() => onOpenDetail(item)}
          >
            预览 / 打分
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => onCopyPrompt(item.sourcePath, copyKey)}
          >
            {isCopied ? '已复制 ✓' : '复制路径'}
          </button>
        </div>
      </div>
    </article>
  );
};
