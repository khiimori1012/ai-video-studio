import React, {useEffect, useMemo, useRef} from 'react';
import {Player, type PlayerRef} from '@remotion/player';
import type {MotionThemeId} from '../../../src/library/themes';
import {getMotionEntryById} from '../../../src/library/registry';

export interface LazyRemotionPlayerProps {
  componentId: string;
  theme?: MotionThemeId;
  ratio: '9:16' | '16:9';
  initialFrame?: number;
  autoPlay?: boolean;
  controls?: boolean;
  loop?: boolean;
  clickToPlay?: boolean;
  onFrameUpdate?: (frame: number) => void;
  onPlayingChange?: (playing: boolean) => void;
  playerRefOut?: React.MutableRefObject<PlayerRef | null>;
}

const LazyRemotionPlayer: React.FC<LazyRemotionPlayerProps> = ({
  componentId,
  theme,
  ratio,
  initialFrame = 0,
  autoPlay = false,
  controls = true,
  loop = true,
  clickToPlay = true,
  onFrameUpdate,
  onPlayingChange,
  playerRefOut,
}) => {
  const entry = getMotionEntryById(componentId);
  const inputProps = useMemo(() => (
    entry && theme ? {...entry.defaultProps, theme} : entry?.defaultProps
  ), [entry, theme]);
  const innerRef = useRef<PlayerRef>(null);

  useEffect(() => {
    if (playerRefOut) {
      playerRefOut.current = innerRef.current;
    }
    return () => {
      if (playerRefOut) {
        playerRefOut.current = null;
      }
    };
  }, [componentId, ratio, playerRefOut]);

  useEffect(() => {
    const p = innerRef.current;
    if (!p) return;
    const handleFrame = (e: {detail: {frame: number}}) => {
      onFrameUpdate?.(e.detail.frame);
    };
    const handlePlay = () => onPlayingChange?.(true);
    const handlePause = () => onPlayingChange?.(false);
    p.addEventListener('frameupdate', handleFrame as unknown as () => void);
    p.addEventListener('play', handlePlay);
    p.addEventListener('pause', handlePause);
    if (autoPlay) {
      p.seekTo(initialFrame);
      p.play();
    }
    return () => {
      p.removeEventListener('frameupdate', handleFrame as unknown as () => void);
      p.removeEventListener('play', handlePlay);
      p.removeEventListener('pause', handlePause);
    };
  }, [componentId, ratio, autoPlay, initialFrame, onFrameUpdate, onPlayingChange]);

  if (!entry) {
    return (
      <div className="player-error-fallback">
        <div className="player-error-title">未在 registry.ts 注册</div>
        <div className="player-error-detail">{componentId}</div>
      </div>
    );
  }

  const isPortrait = ratio === '9:16';
  const compWidth = isPortrait ? 1080 : 1920;
  const compHeight = isPortrait ? 1920 : 1080;

  return (
    <Player
      ref={innerRef}
      key={`${componentId}-${ratio}`}
      component={entry.component}
      inputProps={inputProps}
      durationInFrames={entry.meta.durationInFrames}
      fps={entry.meta.fps}
      compositionWidth={compWidth}
      compositionHeight={compHeight}
      initialFrame={Math.min(initialFrame, Math.max(0, entry.meta.durationInFrames - 1))}
      loop={loop}
      controls={controls}
      clickToPlay={clickToPlay}
      style={{
        width: '100%',
        height: '100%',
        borderRadius: 12,
        overflow: 'hidden',
      }}
    />
  );
};

export default LazyRemotionPlayer;
