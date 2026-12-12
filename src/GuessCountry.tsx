import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  OffthreadVideo,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import '@fontsource/inter/900.css';
import '@fontsource/noto-sans-devanagari/700.css';
import '@fontsource/noto-sans-devanagari/800.css';

export type GCRound = {
  clip: string; // file in public/, e.g. "clips/taj.mp4"
  clipStart?: number; // seconds into the clip
  options: string[]; // 3 options
  answer: number; // index into options
  answerHi: string; // Hindi name of the answer
  place: string; // landmark name shown on reveal
  fact: string; // one short line
  level: 'EASY' | 'MEDIUM' | 'HARD' | 'EXPERT';
};

export type GCProps = {
  hookTop: string; // "ONLY 1% CAN NAME"
  hookBig: string; // "ALL 6 COUNTRIES"
  hookHi: string;
  question: string;
  questionHi: string;
  rounds: GCRound[];
  music: string; // file in public/
  musicStart: number; // seconds into the track, on a beat
  bpm: number;
  endLine: string;
};

export const GC_FPS = 30;
const beatF = (bpm: number) => Math.round((60 / bpm) * GC_FPS); // 18 frames at 100 BPM
export const gcTiming = (p: GCProps) => {
  const b = beatF(p.bpm);
  const hook = 4 * b;
  const think = 5 * b;
  const reveal = 3 * b;
  const round = think + reveal;
  const outro = 6 * b;
  return { b, hook, think, reveal, round, outro, total: hook + p.rounds.length * round + outro };
};
export const gcDuration = (p: GCProps) => gcTiming(p).total;

const Y = '#FFD400';
const GREEN = '#22C55E';
const sans = "'Inter', 'Noto Sans Devanagari', sans-serif";
const hindi = "'Noto Sans Devanagari', 'Inter', sans-serif";
const levelColor: Record<GCRound['level'], string> = {
  EASY: '#22C55E',
  MEDIUM: '#FFD400',
  HARD: '#FF8A00',
  EXPERT: '#FF3B3B',
};
const shadow = '0 4px 18px rgba(0,0,0,0.65), 0 2px 4px rgba(0,0,0,0.8)';

/* Full-bleed footage with a slow push-in */
const Footage: React.FC<{ src: string; start: number; frames: number; zoomFrom?: number; zoomTo?: number; dim?: number }> = ({
  src,
  start,
  frames,
  zoomFrom = 1.04,
  zoomTo = 1.16,
  dim = 0,
}) => {
  const f = useCurrentFrame();
  const z = interpolate(f, [0, frames], [zoomFrom, zoomTo], { extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: '#000' }}>
      <OffthreadVideo
        src={staticFile(src)}
        startFrom={Math.round(start * GC_FPS)}
        muted
        style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${z})` }}
      />
      {dim > 0 ? <AbsoluteFill style={{ background: `rgba(0,0,0,${dim})` }} /> : null}
    </AbsoluteFill>
  );
};

const Shade: React.FC = () => (
  <>
    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 620, background: 'linear-gradient(180deg, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0.35) 60%, rgba(0,0,0,0) 100%)' }} />
    <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 900, background: 'linear-gradient(0deg, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.45) 55%, rgba(0,0,0,0) 100%)' }} />
  </>
);

const Flash: React.FC<{ at: number; len?: number; strength?: number }> = ({ at, len = 5, strength = 0.85 }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [at, at + 1, at + len], [0, strength, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return <AbsoluteFill style={{ background: '#fff', opacity: o, pointerEvents: 'none' }} />;
};

/* Header: brand + 6-step progress */
const Header: React.FC<{ total: number; done: number; partial: number }> = ({ total, done, partial }) => (
  <div style={{ position: 'absolute', top: 96, left: 70, right: 70 }}>
    <div style={{ fontFamily: sans, fontWeight: 900, fontSize: 30, letterSpacing: 7, color: '#fff', textAlign: 'center', textShadow: shadow }}>
      THE DAILY PUSH
    </div>
    <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
      {new Array(total).fill(0).map((_, i) => (
        <div key={i} style={{ flex: 1, height: 9, borderRadius: 6, background: 'rgba(255,255,255,0.28)', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${i < done ? 100 : i === done ? partial * 100 : 0}%`, background: Y, borderRadius: 6 }} />
        </div>
      ))}
    </div>
  </div>
);

/* ---------- Hook ---------- */
const Hook: React.FC<{ p: GCProps; t: ReturnType<typeof gcTiming> }> = ({ p, t }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const per = Math.floor(t.hook / p.rounds.length);
  const idx = Math.min(p.rounds.length - 1, Math.floor(f / per));
  const r = p.rounds[idx];
  const slam = (at: number) => spring({ frame: f - at, fps, config: { damping: 11, stiffness: 220 } });
  const s1 = slam(0);
  const s2 = slam(t.b);
  const s3 = slam(2 * t.b);
  const s4 = slam(3 * t.b);
  return (
    <AbsoluteFill>
      <Sequence key={idx} from={idx * per} durationInFrames={per}>
        <Footage src={r.clip} start={(r.clipStart ?? 0) + 1} frames={per} zoomFrom={1.15} zoomTo={1.25} dim={0.25} />
      </Sequence>
      <Shade />
      {new Array(p.rounds.length).fill(0).map((_, i) => (i > 0 ? <Flash key={i} at={i * per - 1} len={3} strength={0.35} /> : null))}
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', padding: '0 60px' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontFamily: sans, fontWeight: 900, fontSize: 82, color: '#fff', letterSpacing: 1, textShadow: shadow, transform: `scale(${0.6 + 0.4 * s1})`, opacity: s1 }}>
            {p.hookTop}
          </div>
          <div
            style={{
              display: 'inline-block',
              marginTop: 18,
              padding: '8px 26px 14px',
              background: Y,
              borderRadius: 14,
              fontFamily: sans,
              fontWeight: 900,
              fontSize: 84,
              whiteSpace: 'nowrap',
              color: '#111',
              transform: `scale(${0.5 + 0.5 * s2}) rotate(${(1 - s2) * -6}deg)`,
              opacity: s2,
              boxShadow: '0 12px 40px rgba(0,0,0,0.5)',
            }}
          >
            {p.hookBig}
          </div>
          <div style={{ fontFamily: hindi, fontWeight: 800, fontSize: 50, color: '#fff', marginTop: 30, textShadow: shadow, opacity: s3, transform: `translateY(${(1 - s3) * 24}px)` }}>
            {p.hookHi}
          </div>
          <div style={{ fontFamily: sans, fontWeight: 900, fontSize: 58, color: Y, marginTop: 26, textShadow: shadow, transform: `scale(${s4})` }}>
            CAN YOU?
          </div>
        </div>
      </AbsoluteFill>
      <Audio src={staticFile('sfx/impact.mp3')} startFrom={4} volume={0.9} />
      {[1, 2, 3].map((k) => (
        <Sequence key={k} from={k * t.b} durationInFrames={10}>
          <Audio src={staticFile('sfx/pop.mp3')} volume={0.7} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

/* ---------- Round ---------- */
const Round: React.FC<{ p: GCProps; r: GCRound; i: number; t: ReturnType<typeof gcTiming> }> = ({ p, r, i, t }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const revealed = f >= t.think;
  const rf = f - t.think;
  const qIn = spring({ frame: f - 2, fps, config: { damping: 14, stiffness: 160 } });
  const beatsLeft = Math.max(1, 5 - Math.floor(f / t.b));
  const countNum = beatsLeft; // 5-4-3-2-1, one per beat
  const beatPulse = interpolate(f % t.b, [0, 4, t.b], [1.18, 1, 1], { extrapolateRight: 'clamp' });
  const bar = interpolate(f, [0, t.think], [1, 0], { extrapolateRight: 'clamp' });
  const ansIn = spring({ frame: rf, fps, config: { damping: 9, stiffness: 200 } });
  const shake = revealed && rf < 8 ? Math.sin(rf * 2.2) * (8 - rf) * 2.2 : 0;

  return (
    <AbsoluteFill style={{ transform: `translate(${shake}px, ${shake * 0.4}px)` }}>
      <Footage src={r.clip} start={r.clipStart ?? 0} frames={t.round} dim={revealed ? 0.15 : 0} />
      <Shade />

      {/* level + question */}
      <div style={{ position: 'absolute', top: 210, left: 60, right: 60, textAlign: 'center', opacity: qIn, transform: `translateY(${(1 - qIn) * -30}px)` }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 14,
            padding: '10px 24px',
            borderRadius: 40,
            background: 'rgba(0,0,0,0.55)',
            border: `2px solid ${levelColor[r.level]}`,
            fontFamily: sans,
            fontWeight: 900,
            fontSize: 30,
            letterSpacing: 3,
            color: '#fff',
          }}
        >
          <span>LEVEL {i + 1}/{p.rounds.length}</span>
          <span style={{ color: levelColor[r.level] }}>{r.level}</span>
        </div>
        <div style={{ fontFamily: sans, fontWeight: 900, fontSize: 72, lineHeight: 1.08, color: '#fff', marginTop: 26, textShadow: shadow }}>
          {p.question}
        </div>
        <div style={{ fontFamily: hindi, fontWeight: 800, fontSize: 46, color: Y, marginTop: 10, textShadow: shadow }}>{p.questionHi}</div>
      </div>

      {/* answer reveal */}
      {revealed ? (
        <div style={{ position: 'absolute', top: 690, left: 40, right: 40, textAlign: 'center' }}>
          <div
            style={{
              display: 'inline-block',
              transform: `scale(${0.3 + 0.7 * ansIn}) rotate(${(1 - ansIn) * -8}deg)`,
              opacity: Math.min(1, ansIn * 1.5),
              background: GREEN,
              color: '#fff',
              fontFamily: sans,
              fontWeight: 900,
              fontSize: 118,
              letterSpacing: 2,
              padding: '6px 38px 14px',
              borderRadius: 22,
              boxShadow: '0 16px 50px rgba(0,0,0,0.55)',
            }}
          >
            {r.options[r.answer].toUpperCase()}
          </div>
          <div style={{ display: 'inline-block', marginTop: 22, padding: '14px 30px 16px', borderRadius: 22, background: 'rgba(8,8,14,0.72)', opacity: interpolate(rf, [3, 9], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) }}>
          <div
            style={{
              fontFamily: hindi,
              fontWeight: 800,
              fontSize: 48,
              color: '#fff',
            }}
          >
            {r.answerHi} · {r.place}
          </div>
          <div
            style={{
              marginTop: 6,
              fontFamily: sans,
              fontWeight: 700,
              fontSize: 36,
              color: Y,
              opacity: interpolate(rf, [8, 14], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }),
            }}
          >
            {r.fact}
          </div>
          </div>
        </div>
      ) : null}

      {/* timer */}
      {!revealed ? (
        <div style={{ position: 'absolute', top: 1150, left: 0, right: 0, display: 'flex', justifyContent: 'center' }}>
          <div
            style={{
              width: 128,
              height: 128,
              borderRadius: 64,
              background: 'rgba(0,0,0,0.55)',
              border: `5px solid ${countNum <= 2 ? '#FF3B3B' : Y}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: sans,
              fontWeight: 900,
              fontSize: 72,
              color: '#fff',
              transform: `scale(${beatPulse})`,
              boxShadow: `0 0 30px ${countNum <= 2 ? 'rgba(255,59,59,0.6)' : 'rgba(255,212,0,0.45)'}`,
            }}
          >
            {countNum}
          </div>
        </div>
      ) : null}

      {/* options */}
      <div style={{ position: 'absolute', top: 1320, left: 70, right: 70 }}>
        {!revealed ? (
          <div style={{ height: 10, borderRadius: 6, background: 'rgba(255,255,255,0.25)', marginBottom: 26, overflow: 'hidden' }}>
            <div style={{ width: `${bar * 100}%`, height: '100%', background: Y }} />
          </div>
        ) : (
          <div style={{ height: 36 }} />
        )}
        {r.options.map((o, k) => {
          const inn = spring({ frame: f - 6 - k * 4, fps, config: { damping: 13, stiffness: 200 } });
          const right = k === r.answer;
          const win = revealed && right;
          const lose = revealed && !right;
          return (
            <div
              key={k}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 24,
                height: 104,
                padding: '0 30px',
                marginBottom: 20,
                borderRadius: 26,
                background: win ? GREEN : 'rgba(12,12,20,0.62)',
                border: `3px solid ${win ? '#bbf7d0' : 'rgba(255,255,255,0.55)'}`,
                opacity: inn * (lose ? 0.35 : 1),
                transform: `translateX(${(1 - inn) * (k % 2 ? 140 : -140)}px) scale(${win ? 1.05 : 1})`,
                boxShadow: win ? '0 0 40px rgba(34,197,94,0.75)' : '0 8px 24px rgba(0,0,0,0.4)',
              }}
            >
              <span
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 32,
                  flexShrink: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: win ? '#fff' : Y,
                  color: win ? GREEN : '#111',
                  fontFamily: sans,
                  fontWeight: 900,
                  fontSize: 34,
                }}
              >
                {win ? '✓' : 'ABC'[k]}
              </span>
              <span style={{ fontFamily: sans, fontWeight: 800, fontSize: 50, color: '#fff' }}>{o}</span>
            </div>
          );
        })}
      </div>

      <Flash at={t.think} len={5} strength={0.75} />
      <Flash at={0} len={4} strength={0.4} />

      {/* sound design */}
      {[0, 1, 2].map((k) => (
        <Sequence key={`o${k}`} from={6 + k * 4} durationInFrames={10}>
          <Audio src={staticFile('sfx/bubble.mp3')} volume={0.45} />
        </Sequence>
      ))}
      {[0, 1, 2, 3, 4].map((k) => (
        <Sequence key={`t${k}`} from={Math.max(0, k * t.b - 6)} durationInFrames={20}>
          <Audio src={staticFile('sfx/tick.mp3')} volume={k >= 3 ? 1.2 : 0.8} />
        </Sequence>
      ))}
      <Sequence from={t.think} durationInFrames={40}>
        <Audio src={staticFile('sfx/bell.mp3')} volume={0.75} />
      </Sequence>
      <Sequence from={t.think} durationInFrames={20}>
        <Audio src={staticFile('sfx/pop.mp3')} volume={0.8} />
      </Sequence>
      <Sequence from={t.round - 9} durationInFrames={20}>
        <Audio src={staticFile('sfx/whoosh.mp3')} startFrom={2} volume={0.7} />
      </Sequence>
    </AbsoluteFill>
  );
};

/* ---------- Outro ---------- */
const Outro: React.FC<{ p: GCProps; t: ReturnType<typeof gcTiming> }> = ({ p, t }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const last = p.rounds[p.rounds.length - 1];
  const tiers: [string, string, string][] = [
    ['6/6', 'GENIUS', '#22C55E'],
    ['4–5', 'TRAVELLER', '#FFD400'],
    ['0–3', 'TOURIST', '#FF8A00'],
  ];
  const head = spring({ frame: f, fps, config: { damping: 11 } });
  const cta = spring({ frame: f - 4 * t.b, fps, config: { damping: 10 } });
  return (
    <AbsoluteFill>
      <Footage src={last.clip} start={(last.clipStart ?? 0) + 4.8} frames={t.outro} zoomFrom={1.16} zoomTo={1.24} dim={0.55} />
      <Shade />
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', padding: '0 80px' }}>
        <div style={{ width: '100%', textAlign: 'center' }}>
          <div style={{ fontFamily: sans, fontWeight: 900, fontSize: 76, color: '#fff', textShadow: shadow, transform: `scale(${head})` }}>
            HOW MANY DID
            <br />
            YOU GET?
          </div>
          <div style={{ marginTop: 40 }}>
            {tiers.map(([s, n, c], k) => {
              const inn = spring({ frame: f - (k + 1) * t.b, fps, config: { damping: 12, stiffness: 200 } });
              return (
                <div
                  key={k}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    margin: '0 auto 18px',
                    maxWidth: 760,
                    padding: '18px 34px',
                    borderRadius: 24,
                    background: 'rgba(12,12,20,0.7)',
                    border: `3px solid ${c}`,
                    opacity: inn,
                    transform: `translateX(${(1 - inn) * 160}px)`,
                  }}
                >
                  <span style={{ fontFamily: sans, fontWeight: 900, fontSize: 56, color: '#fff' }}>{s}</span>
                  <span style={{ fontFamily: sans, fontWeight: 900, fontSize: 52, color: c, letterSpacing: 2 }}>{n}</span>
                </div>
              );
            })}
          </div>
          <div
            style={{
              display: 'inline-block',
              marginTop: 28,
              padding: '12px 34px 16px',
              background: Y,
              borderRadius: 16,
              fontFamily: sans,
              fontWeight: 900,
              fontSize: 54,
              color: '#111',
              transform: `scale(${cta})`,
            }}
          >
            {p.endLine}
          </div>
        </div>
      </AbsoluteFill>
      <Audio src={staticFile('sfx/complete.mp3')} volume={0.8} />
      {[1, 2, 3].map((k) => (
        <Sequence key={k} from={k * t.b} durationInFrames={10}>
          <Audio src={staticFile('sfx/pop.mp3')} volume={0.7} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

/* ---------- Main ---------- */
export const GuessCountry: React.FC<GCProps> = (p) => {
  const f = useCurrentFrame();
  const t = gcTiming(p);
  const inRounds = f >= t.hook && f < t.hook + p.rounds.length * t.round;
  const ri = Math.min(p.rounds.length - 1, Math.max(0, Math.floor((f - t.hook) / t.round)));
  const within = (f - t.hook) % t.round;
  const done = f < t.hook ? 0 : inRounds ? ri + (within >= t.think ? 1 : 0) : p.rounds.length;
  const partial = inRounds && within < t.think ? within / t.think : 0;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Sequence durationInFrames={t.hook}>
        <Hook p={p} t={t} />
      </Sequence>
      {p.rounds.map((r, i) => (
        <Sequence key={i} from={t.hook + i * t.round} durationInFrames={t.round}>
          <Round p={p} r={r} i={i} t={t} />
        </Sequence>
      ))}
      <Sequence from={t.hook + p.rounds.length * t.round} durationInFrames={t.outro}>
        <Outro p={p} t={t} />
      </Sequence>
      <Header total={p.rounds.length} done={done} partial={partial} />
      <Audio
        src={staticFile(p.music)}
        startFrom={Math.round(p.musicStart * GC_FPS)}
        volume={(fr) =>
          interpolate(fr, [0, 6, t.total - 15, t.total], [0, 0.55, 0.55, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.linear })
        }
      />
    </AbsoluteFill>
  );
};
