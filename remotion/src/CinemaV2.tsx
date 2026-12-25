import React from 'react';
import {AbsoluteFill, Audio, Freeze, Img, Loop, OffthreadVideo, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {SceneProp, VideoCompositionProps} from './types';

const cinemaTimeline = (scenes: SceneProp[], fps: number) => {
  let elapsed = 0;
  return scenes.map((scene, index) => {
    const from = Math.round(elapsed * fps);
    elapsed += scene.durationSec;
    const until = index === scenes.length - 1 ? Math.ceil(elapsed * fps - 0.000001) : Math.round(elapsed * fps);
    return {scene, from, durationInFrames: Math.max(1, until - from)};
  });
};

const Shot: React.FC<{
  scene: SceneProp;
  box: VideoCompositionProps['shotBox'];
  fps: number;
  durationInFrames: number;
}> = ({scene, box, fps, durationInFrames}) => {
  const frame = useCurrentFrame();
  const time = frame / fps;
  const subtitle = scene.subtitleCues.find((cue) => time >= cue.startSec && time < cue.endSec);
  const mediaStyle = {display: 'block', width: '100%', height: '100%', objectFit: 'contain'} as const;
  const source = scene.shotMediaUrl ? staticFile(scene.shotMediaUrl) : '';
  const video = source ? <OffthreadVideo muted src={source} style={mediaStyle} /> : null;
  const mediaBox = scene.shotFullFrame ? {inset: 0} : box;
  const videoFrames = scene.shotVideoFrames ?? 0;
  let shot = videoFrames ? video : <Img src={source} style={mediaStyle} />;
  if (videoFrames && videoFrames < durationInFrames) {
    shot = scene.shotFullFrame
      ? <Freeze frame={videoFrames - 1} active={frame >= videoFrames}>{video}</Freeze>
      : <Loop durationInFrames={videoFrames}>{video}</Loop>;
  }

  return (
    <AbsoluteFill>
      {source && mediaBox ? (
        <div style={{position: 'absolute', ...mediaBox, overflow: 'hidden'}}>
          {shot}
        </div>
      ) : null}
      {subtitle?.imageUrl ? (
        <Img src={staticFile(subtitle.imageUrl)} style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}} />
      ) : null}
    </AbsoluteFill>
  );
};

export const CinemaV2Composition: React.FC<VideoCompositionProps> = ({fps, audioUrl, scenes, shotBox, backgroundColor = '#F7F6F2'}) => (
  <AbsoluteFill style={{backgroundColor}}>
    {audioUrl ? <Audio src={staticFile(audioUrl)} /> : null}
    {cinemaTimeline(scenes, fps).map(({scene, from, durationInFrames}) => (
      <Sequence key={scene.sceneId} from={from} durationInFrames={durationInFrames}>
        <Shot scene={scene} box={shotBox} fps={fps} durationInFrames={durationInFrames} />
      </Sequence>
    ))}
  </AbsoluteFill>
);
