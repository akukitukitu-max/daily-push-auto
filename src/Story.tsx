import React from 'react';
import {
  AbsoluteFill,
  OffthreadVideo,
  Audio,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { TransitionSeries, linearTiming } from '@remotion/transitions';
import { slide } from '@remotion/transitions/slide';
import { wipe } from '@remotion/transitions/wipe';
import { fade } from '@remotion/transitions/fade';
import { Highlight } from '@remotion/rough-notation';
import '@fontsource/inter/800.css';
import '@fontsource/inter/900.css';

export type StoryScene = {
  narration: string;
  imagePrompt?: string;
  image?: string; // resolved: file in public/ (Gemini route)
  clip?: string; // resolved: video file in public/ (free route)
  clipStart?: number; // seconds into the clip
  words?: { w: string; start: number; end: number }[]; // real word timings
  callout?: string; // big key-fact text for this shot, e.g. "20 FEET AWAY"
  audio?: string; // resolved: file in public/
  duration?: number; // resolved: seconds of narration audio
};

export type StoryProps = {
  series: string; // e.g. "SECRETS OF ANCIENT INDIA"
  scenes: StoryScene[];
  music: string;
  musicStart: number;
  musicVolume?: number;
  day?: number; // shows a DAY n badge
  hookTitle?: string; // big headline over the first scene
  hookHi?: string; // word(s) in the headline to highlight
  cta?: string; // pill on the last scene, e.g. "COMMENT DONE"
  grain?: boolean;
  accent?: string; // highlight colour (default yellow)
  tint?: string; // colour wash over footage, e.g. warm evening orange
  badge?: string; // badge word before the number (default DAY)
  transitionShift?: number; // rotates the transition order
};

export const ST_FPS = 30;
const PAD = 0.22; // seconds of air after each line
const END_HOLD = 24; // frames: 2 s ending hold for the CTA
const T = 8; // frames per transition
export const sceneFrames = (s: StoryScene) => Math.round(((s.duration ?? 3) + PAD) * ST_FPS);
export const storyDuration = (p: StoryProps) => p.scenes.reduce((a, s) => a + sceneFrames(s), 0) + END_HOLD;

let Y = '#FFD400';
let SHIFT = 0;
const sans = "'Inter', sans-serif";

/* word timing spread across the line by length */
const wordTimes = (text: string, seconds: number) => {
  const words = text.split(/\s+/).filter(Boolean);
  const weights = words.map((w) => w.replace(/[^\w]/g, '').length + 2);
  const total = weights.reduce((a, b) => a + b, 0);
  let t = 0.08;
  const usable = Math.max(0.5, seconds - 0.12);
  return words.map((w, i) => {
    const start = t;
    t += (weights[i] / total) * usable;
    return { w, start, end: t };
  });
};

const Captions: React.FC<{ text: string; seconds: number; timed?: { w: string; start: number; end: number }[] }> = ({ text, seconds, timed }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const now = f / fps;
  const words = timed && timed.length ? timed : wordTimes(text, seconds);
  // show in chunks of up to 3 words
  const chunks: (typeof words)[] = [];
  for (let i = 0; i < words.length; i += 3) chunks.push(words.slice(i, i + 3));
  const active = chunks.findIndex((c) => now >= c[0].start && now < c[c.length - 1].end + 0.05);
  const chunk = chunks[active === -1 ? (now < words[0].start ? 0 : chunks.length - 1) : active];
  const chunkStartF = Math.round(chunk[0].start * fps);
  const pop = spring({ frame: f - chunkStartF, fps, config: { damping: 12, stiffness: 260 } });
  return (
    <div style={{ position: 'absolute', top: 1120, left: 50, right: 50, display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: '6px 22px', transform: `scale(${0.85 + 0.15 * pop})` }}>
      {chunk.map((w, i) => {
        const on = now >= w.start;
        const current = on && now < w.end;
        return (
          <span
            key={i}
            style={{
              fontFamily: sans,
              fontWeight: 900,
              fontSize: 92,
              lineHeight: 1.1,
              textTransform: 'uppercase',
              color: current ? Y : '#fff',
              opacity: on ? 1 : 0.45,
              textShadow:
                '3px 3px 0 #000, -3px 3px 0 #000, 3px -3px 0 #000, -3px -3px 0 #000, 0 4px 0 #000, 0 -4px 0 #000, 4px 0 0 #000, -4px 0 0 #000, 0 10px 28px rgba(0,0,0,0.7)',
              transform: current ? 'scale(1.06)' : 'scale(1)',
            }}
          >
            {w.w}
          </span>
        );
      })}
    </div>
  );
};

const Dust: React.FC<{ seed: number }> = ({ seed }) => {
  const f = useCurrentFrame();
  const dots = Array.from({ length: 26 }, (_, k) => {
    const r = Math.sin((k + 1) * 12.9898 + seed * 78.233) * 43758.5453;
    const a = r - Math.floor(r);
    const b = (Math.sin((k + 3) * 4.1 + seed) * 999) % 1;
    const x = a * 1080 + Math.sin(f / 40 + k) * 30;
    const y = ((Math.abs(b) * 1920 - f * (0.6 + a * 1.2)) % 1920 + 1920) % 1920;
    const size = 3 + a * 7;
    const op = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(f / 15 + k * 2));
    return <div key={k} style={{ position: 'absolute', left: x, top: y, width: size, height: size, borderRadius: '50%', background: 'rgba(255,230,180,1)', opacity: op, filter: 'blur(1.5px)', boxShadow: '0 0 10px rgba(255,210,150,0.8)' }} />;
  });
  return <AbsoluteFill style={{ pointerEvents: 'none', mixBlendMode: 'screen' }}>{dots}</AbsoluteFill>;
};

const KenBurns: React.FC<{ src: string; frames: number; i: number }> = ({ src, frames, i }) => {
  const f = useCurrentFrame();
  const t = interpolate(f, [0, frames], [0, 1], { extrapolateRight: 'clamp' });
  const e = t * t * (3 - 2 * t);
  const zoomIn = i % 2 === 0;
  const s = zoomIn ? 1.13 + 0.17 * e : 1.3 - 0.17 * e;
  const dir = i % 3 === 0 ? -1 : i % 3 === 1 ? 1 : 0;
  const dx = dir * 50 * (e - 0.5);
  const dy = (i % 2 === 0 ? 1 : -1) * 40 * (e - 0.5);
  // handheld drift + breathing
  const hx = Math.sin(f / 23 + i) * 6 + Math.sin(f / 9) * 2;
  const hy = Math.cos(f / 29 + i) * 5;
  const rot = Math.sin(f / 37 + i) * 0.3;
  const breathe = 1 + Math.sin(f / 18) * 0.008;
  // light sweep across the frame
  const sweep = interpolate(f, [0, frames], [-600, 1700]);
  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: '#000' }}>
      <Img src={staticFile(src)} style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', transform: `translate(${dx + hx}px, ${dy + hy}px) rotate(${rot}deg) scale(${s * breathe})` }} />
      <div style={{ position: 'absolute', top: 0, bottom: 0, left: sweep, width: 380, background: 'linear-gradient(100deg, transparent, rgba(255,220,170,0.16), transparent)', transform: 'skewX(-14deg)', mixBlendMode: 'screen' }} />
      <Dust seed={i + 1} />
    </AbsoluteFill>
  );
};

const Footage: React.FC<{ src: string; start: number; frames: number; i: number }> = ({ src, start, frames, i }) => {
  const f = useCurrentFrame();
  const t = interpolate(f, [0, frames], [0, 1], { extrapolateRight: 'clamp' });
  const s = i % 2 === 0 ? 1.04 + 0.08 * t : 1.12 - 0.08 * t;
  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: '#000' }}>
      <OffthreadVideo
        src={staticFile(src)}
        startFrom={Math.round(start * ST_FPS)}
        muted
        style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${s})`, filter: 'saturate(1.15) contrast(1.08)' }}
      />
    </AbsoluteFill>
  );
};

const LightLeak: React.FC<{ frames: number }> = ({ frames }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [0, 3, frames], [0, 0.75, 0], { extrapolateRight: 'clamp' });
  const x = interpolate(f, [0, frames], [-20, 120]);
  return (
    <AbsoluteFill
      style={{
        pointerEvents: 'none',
        opacity: o,
        mixBlendMode: 'screen',
        background: `radial-gradient(ellipse 60% 45% at ${x}% 35%, rgba(255,170,60,0.95), rgba(255,90,30,0.4) 45%, rgba(0,0,0,0) 70%)`,
      }}
    />
  );
};

const Hook: React.FC<{ title: string; hi?: string }> = ({ title, hi }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const words = title.split(/\s+/);
  const his = new Set((hi ?? '').toUpperCase().split(/\s+/).filter(Boolean));
  const out = interpolate(f, [fps * 2.6, fps * 3.0], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <div style={{ position: 'absolute', top: 178, left: 60, right: 60, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0 24px', opacity: out }}>
      {words.map((w, i) => {
        const sp = spring({ frame: f + 4 - i * 3, fps, config: { damping: 11, stiffness: 220 } });
        const isHi = his.has(w.toUpperCase().replace(/[^A-Z0-9']/g, ''));
        return (
          <span
            key={i}
            style={{
              fontFamily: sans,
              fontWeight: 900,
              fontSize: 108,
              lineHeight: 1.02,
              textTransform: 'uppercase',
              color: isHi ? '#111' : '#fff',
              background: isHi ? Y : 'transparent',
              padding: isHi ? '0 14px' : 0,
              transform: `translateY(${(1 - sp) * 60}px) rotate(${isHi ? -2 : 0}deg)`,
              opacity: sp,
              textShadow: isHi ? 'none' : '0 6px 0 rgba(0,0,0,0.6), 0 10px 30px rgba(0,0,0,0.6)',
            }}
          >
            {w}
          </span>
        );
      })}
    </div>
  );
};

const Cta: React.FC<{ text: string }> = ({ text }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = spring({ frame: f - 6, fps, config: { damping: 10, stiffness: 200 } });
  const pulse = 1 + 0.04 * Math.sin((f / fps) * Math.PI * 3);
  return (
    <div style={{ position: 'absolute', top: 960, width: '100%', display: 'flex', justifyContent: 'center' }}>
      <div
        style={{
          fontFamily: sans,
          fontWeight: 900,
          fontSize: Math.min(64, Math.floor(1200 / Math.max(1, text.length))),
          color: '#111',
          background: Y,
          padding: '22px 48px',
          borderRadius: 999,
          transform: `scale(${Math.min(sp, 1.06) * pulse})`,
          boxShadow: '0 16px 50px rgba(0,0,0,0.5)',
        }}
      >
        {text}
      </div>
    </div>
  );
};

const Callout: React.FC<{ text: string }> = ({ text }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = spring({ frame: f - 2, fps, config: { damping: 13, stiffness: 230 } });
  return (
    <div style={{ position: 'absolute', top: 1430, width: '100%', display: 'flex', justifyContent: 'center' }}>
      <div
        style={{
          fontFamily: sans,
          fontWeight: 900,
          fontSize: Math.min(100, Math.floor(1400 / Math.max(1, text.length))),
          lineHeight: 1.05,
          color: '#111',
          textAlign: 'center',
          maxWidth: 940,
          opacity: sp,
          scale: String(0.7 + 0.3 * sp),
          rotate: '-2deg',
        }}
      >
        <Highlight
          color={Y}
          iterations={2}
          padding={18}
          progress={interpolate(f, [2, 12], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })}
        >
          {text}
        </Highlight>
      </div>
    </div>
  );
};

const Grain: React.FC = () => {
  const f = useCurrentFrame();
  const x = ((f * 73) % 256) - 128;
  const y = ((f * 151) % 256) - 128;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', opacity: 0.05, overflow: 'hidden' }}>
      <Img src={staticFile('fx/grain.png')} style={{ position: 'absolute', left: x - 128, top: y - 128, width: 1080 + 512, height: 1920 + 512, objectFit: 'none' }} />
    </AbsoluteFill>
  );
};

const presentation = (_k: number) => fade();

export const Story: React.FC<StoryProps> = (p) => {
  Y = p.accent ?? '#FFD400';
  SHIFT = p.transitionShift ?? 0;
  const total = storyDuration(p);
  const n = p.scenes.length;
  let at = 0;
  const starts = p.scenes.map((s) => {
    const st = at;
    at += sceneFrames(s);
    return st;
  });
  // visual length of each shot: its line + the overlap of the transition into the next shot
  const visLen = (i: number) => sceneFrames(p.scenes[i]) + (i < n - 1 ? T : END_HOLD);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <TransitionSeries>
        {p.scenes.flatMap((s, i) => {
          const frames = visLen(i);
          const seq = (
            <TransitionSeries.Sequence key={`s${i}`} durationInFrames={frames}>
              {s.clip ? <Footage src={s.clip} start={s.clipStart ?? 0} frames={frames} i={i} /> : <KenBurns src={s.image!} frames={frames} i={i} />}
            </TransitionSeries.Sequence>
          );
          return i < n - 1
            ? [seq, <TransitionSeries.Transition key={`t${i}`} presentation={presentation(i)} timing={linearTiming({ durationInFrames: T })} />]
            : [seq];
        })}
      </TransitionSeries>
      {p.tint ? <AbsoluteFill style={{ background: p.tint, mixBlendMode: 'soft-light' }} /> : null}
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0) 25%, rgba(0,0,0,0) 50%, rgba(0,0,0,0.65) 100%)' }} />
      <AbsoluteFill style={{ boxShadow: 'inset 0 0 220px 60px rgba(0,0,0,0.7)' }} />
      {p.scenes.map((s, i) => {
        const frames = sceneFrames(s) + (i === n - 1 ? END_HOLD : 0);
        return (
          <Sequence key={i} from={starts[i]} durationInFrames={frames}>
            {s.callout ? <Callout text={s.callout} /> : null}
            {i < n - 1 || !p.cta ? <Captions text={s.narration} seconds={s.duration ?? 3} timed={s.words} /> : null}
            {i > 0 && i % 3 === 0 ? <LightLeak frames={12} /> : null}
            <Audio src={staticFile(s.audio!)} volume={1} />
            {i > 0 ? <Audio src={staticFile('sfx/whoosh.mp3')} startFrom={6} volume={0.3} /> : null}
          </Sequence>
        );
      })}
      {p.grain ? <Grain /> : null}
      {p.hookTitle ? (
        <Sequence from={0} durationInFrames={Math.round(3 * ST_FPS)}>
          <Hook title={p.hookTitle} hi={p.hookHi} />
        </Sequence>
      ) : null}
      {p.cta ? (
        <Sequence from={starts[starts.length - 1]} durationInFrames={sceneFrames(p.scenes[p.scenes.length - 1]) + END_HOLD}>
          <Cta text={p.cta} />
          <Captions text={p.scenes[p.scenes.length - 1].narration} seconds={p.scenes[p.scenes.length - 1].duration ?? 3} timed={p.scenes[p.scenes.length - 1].words} />
        </Sequence>
      ) : null}
      {/* series tag */}
      <div style={{ position: 'absolute', top: 120, width: '100%', textAlign: 'center' }}>
        {p.day ? (
          <span style={{ fontFamily: sans, fontWeight: 900, fontSize: 30, letterSpacing: 4, color: '#111', background: Y, padding: '10px 18px', marginRight: 10 }}>
            {p.badge ?? 'DAY'} {p.badge ? `#${p.day}` : p.day}
          </span>
        ) : null}
        <span
          style={{
            fontFamily: sans,
            fontWeight: 900,
            fontSize: 30,
            letterSpacing: 6,
            color: '#fff',
            padding: '10px 22px',
            background: 'rgba(0,0,0,0.45)',
            borderLeft: p.day ? 'none' : `6px solid ${Y}`,
          }}
        >
          {p.series}
        </span>
      </div>
      <Audio src={staticFile('sfx/impact.mp3')} startFrom={4} volume={0.7} />
      <Audio
        src={staticFile(p.music)}
        startFrom={Math.round(p.musicStart * ST_FPS)}
        volume={(fr) => interpolate(fr, [0, 10, total - 50, total - 50 + 20, total], [0, p.musicVolume ?? 0.28, p.musicVolume ?? 0.28, (p.musicVolume ?? 0.28) * 1.6, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })}
      />
    </AbsoluteFill>
  );
};
