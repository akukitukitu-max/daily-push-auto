import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { TransitionSeries, linearTiming } from '@remotion/transitions';
import { fade } from '@remotion/transitions/fade';
import '@fontsource/inter/500.css';
import '@fontsource/inter/700.css';
import '@fontsource/playfair-display/400.css';

export const FILM_FPS = 30;
const T = 18; // crossfade frames
const INTRO = 24; // black before the first scene
const END = 180; // end title card
const PAD = 0.55; // seconds of air after each line
const BAR = 110; // letterbox height
const AMBER = '#FFB45E';

export type FilmScene = {
  narration: string;
  image?: string;
  audio: string;
  duration: number;
  overlay?: string; // small amber label, e.g. "DAY 9"
  big?: string; // large centred number/word, e.g. "66"
  black?: boolean; // text on black instead of a picture
};

export type FilmProps = {
  title: string;
  endTitle?: string;
  endSub?: string;
  endCta?: string;
  music?: string;
  musicStart?: number;
  musicVolume?: number;
  grain?: boolean;
  scenes: FilmScene[];
};

const sceneFrames = (s: FilmScene) => Math.ceil((s.duration + PAD) * FILM_FPS) + T;

export const filmDuration = (p: FilmProps) =>
  INTRO + p.scenes.reduce((a, s) => a + sceneFrames(s), 0) - T * (p.scenes.length - 1) + END;

const KenBurns: React.FC<{ src: string; frames: number; i: number }> = ({ src, frames, i }) => {
  const f = useCurrentFrame();
  const k = interpolate(f, [0, frames], [0, 1], { extrapolateRight: 'clamp' });
  const zoomIn = i % 2 === 0;
  const s = zoomIn ? 1.04 + 0.1 * k : 1.14 - 0.1 * k;
  const dir = [1, -1, 0.5, -0.5][i % 4];
  const tx = dir * 30 * (k - 0.5);
  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: '#000' }}>
      <Img
        src={staticFile(src)}
        style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${s}) translateX(${tx}px)` }}
      />
    </AbsoluteFill>
  );
};

const Caption: React.FC<{ text: string; frames: number }> = ({ text, frames }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [T, T + 10, frames - T - 8, frames - T], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return (
    <div
      style={{
        position: 'absolute',
        left: 160,
        right: 160,
        bottom: BAR + 46,
        textAlign: 'center',
        color: '#f2f2f2',
        fontFamily: 'Inter, sans-serif',
        fontWeight: 500,
        fontSize: 46,
        lineHeight: 1.3,
        opacity: o,
        textShadow: '0 2px 12px rgba(0,0,0,0.9), 0 0 2px rgba(0,0,0,0.9)',
      }}
    >
      {text}
    </div>
  );
};

const Overlay: React.FC<{ text: string }> = ({ text }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [T, T + 12], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <div
      style={{
        position: 'absolute',
        top: BAR + 40,
        width: '100%',
        textAlign: 'center',
        color: AMBER,
        fontFamily: 'Inter, sans-serif',
        fontWeight: 700,
        letterSpacing: 14,
        fontSize: 40,
        opacity: o,
        textShadow: '0 2px 10px rgba(0,0,0,0.8)',
      }}
    >
      {text}
    </div>
  );
};

const Big: React.FC<{ text: string }> = ({ text }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [T, T + 14], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const s = interpolate(f, [T, T + 60], [0.94, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
      <div
        style={{
          fontFamily: '"Playfair Display", Georgia, serif',
          color: '#fff',
          fontSize: 300,
          opacity: o,
          transform: `scale(${s})`,
          textShadow: '0 6px 40px rgba(0,0,0,0.8)',
        }}
      >
        {text}
      </div>
    </AbsoluteFill>
  );
};

const Vignette: React.FC = () => (
  <AbsoluteFill style={{ background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,0.6) 100%)' }} />
);

const Bars: React.FC = () => (
  <>
    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: BAR, background: '#000' }} />
    <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: BAR, background: '#000' }} />
  </>
);

const EndCard: React.FC<{ title: string; sub?: string; cta?: string }> = ({ title, sub, cta }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [10, 40, END - 25, END], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ background: '#000', alignItems: 'center', justifyContent: 'center', opacity: o }}>
      <div style={{ fontFamily: '"Playfair Display", Georgia, serif', color: '#fff', fontSize: 170 }}>{title}</div>
      {sub ? (
        <div style={{ fontFamily: 'Inter, sans-serif', color: '#bbb', fontSize: 34, letterSpacing: 10, marginTop: 20 }}>{sub}</div>
      ) : null}
      {cta ? (
        <div style={{ fontFamily: 'Inter, sans-serif', color: AMBER, fontSize: 32, letterSpacing: 4, marginTop: 40 }}>{cta}</div>
      ) : null}
    </AbsoluteFill>
  );
};

export const Film: React.FC<FilmProps> = (p) => {
  const { durationInFrames } = useVideoConfig();
  const starts: number[] = [];
  let t = INTRO;
  p.scenes.forEach((s) => {
    starts.push(t);
    t += sceneFrames(s) - T;
  });
  const endStart = t + T;
  const musicEndFade = durationInFrames - 60;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Sequence from={INTRO} durationInFrames={endStart - INTRO}>
        <TransitionSeries>
          {p.scenes.map((s, i) => {
            const fr = sceneFrames(s);
            return (
              <React.Fragment key={i}>
                {i > 0 ? <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: T })} /> : null}
                <TransitionSeries.Sequence durationInFrames={fr}>
                  {s.black || !s.image ? <AbsoluteFill style={{ background: '#000' }} /> : <KenBurns src={s.image} frames={fr} i={i} />}
                  <Vignette />
                  {s.big ? <Big text={s.big} /> : null}
                  {s.overlay ? <Overlay text={s.overlay} /> : null}
                  <Caption text={s.narration} frames={fr} />
                </TransitionSeries.Sequence>
              </React.Fragment>
            );
          })}
        </TransitionSeries>
      </Sequence>
      {p.grain ? (
        <AbsoluteFill style={{ backgroundImage: `url(${staticFile('fx/grain.png')})`, opacity: 0.06, mixBlendMode: 'overlay' }} />
      ) : null}
      <Bars />
      <Sequence from={endStart - T}>
        <EndCard title={p.endTitle ?? p.title} sub={p.endSub} cta={p.endCta} />
      </Sequence>
      {p.scenes.map((s, i) => (
        <Sequence key={`a${i}`} from={starts[i] + Math.round(T * 0.6)}>
          <Audio src={staticFile(s.audio)} />
        </Sequence>
      ))}
      {p.music ? (
        <Audio
          loop
          src={staticFile(p.music)}
          startFrom={Math.round((p.musicStart ?? 0) * FILM_FPS)}
          volume={(f) =>
            interpolate(f, [0, 45, musicEndFade, durationInFrames], [0, p.musicVolume ?? 0.18, p.musicVolume ?? 0.18, 0], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            })
          }
        />
      ) : null}
    </AbsoluteFill>
  );
};
