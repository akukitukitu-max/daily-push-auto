import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  Sequence,
  interpolate,
  random,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import '@fontsource/inter/600.css';
import '@fontsource/inter/800.css';
import '@fontsource/inter/900.css';
import '@fontsource/noto-sans-devanagari/600.css';
import '@fontsource/noto-sans-devanagari/800.css';
import '@fontsource/playfair-display/900.css';

export type PQuestion = {
  q: string;
  qHi?: string;
  options: [string, string, string, string];
  answer: number;
  fact: string;
  source?: string;
  prize: string; // e.g. "₹10,000"
};

export type PremiumProps = {
  hook: string;
  hookHi?: string;
  questions: PQuestion[];
  endLine: string;
  endLineHi?: string;
};

export const P_FPS = 30;
const INTRO = 75; // 2.5s
const STAKE = 36; // 1.2s prize reveal
const THINK = 150; // 5s
const REVEAL = 72; // 2.4s
const OUTRO = 90; // 3s
const PER_Q = STAKE + THINK + REVEAL;
export const premiumDuration = (p: PremiumProps) => INTRO + p.questions.length * PER_Q + OUTRO;

const GOLD = 'linear-gradient(180deg, #fff6c9 0%, #ffd76a 35%, #c8902a 70%, #fbe39a 100%)';
const GOLD_SOLID = '#f5c451';
const INK = '#ffffff';
const sans = "'Inter', 'Noto Sans Devanagari', sans-serif";
const hindi = "'Noto Sans Devanagari', 'Inter', sans-serif";
const serif = "'Playfair Display', serif";

const goldText = (size: number, extra: React.CSSProperties = {}): React.CSSProperties => ({
  fontFamily: serif,
  fontWeight: 900,
  fontSize: size,
  background: GOLD,
  WebkitBackgroundClip: 'text',
  backgroundClip: 'text',
  color: 'transparent',
  filter: 'drop-shadow(0 6px 18px rgba(245,196,81,0.45))',
  ...extra,
});

/* ---------- Backdrop: stage lights, rays, particles, vignette ---------- */
const Stage: React.FC<{ intensity: number; tint: string }> = ({ intensity, tint }) => {
  const frame = useCurrentFrame();
  const sweep = Math.sin(frame / 50) * 14;
  return (
    <AbsoluteFill style={{ background: '#04050c', overflow: 'hidden' }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 120% 70% at 50% 38%, ${tint} 0%, #0a0d24 45%, #020308 80%)`,
        }}
      />
      {/* spotlight cones */}
      {[-1, 1].map((side) => (
        <div
          key={side}
          style={{
            position: 'absolute',
            top: -200,
            left: side < 0 ? -260 : 520,
            width: 820,
            height: 2400,
            background: 'linear-gradient(90deg, rgba(255,230,170,0) 0%, rgba(255,230,170,0.16) 50%, rgba(255,230,170,0) 100%)',
            transform: `rotate(${side * (18 + sweep * 0.5)}deg)`,
            transformOrigin: 'top center',
            opacity: 0.4 * intensity,
          }}
        />
      ))}
      {/* rotating rays */}
      <AbsoluteFill
        style={{
          background: `repeating-conic-gradient(from ${frame * 0.25}deg at 50% 40%, rgba(255,215,120,0.06) 0deg 6deg, transparent 6deg 18deg)`,
          maskImage: 'radial-gradient(circle at 50% 40%, black 0%, transparent 65%)',
          WebkitMaskImage: 'radial-gradient(circle at 50% 40%, black 0%, transparent 65%)',
          opacity: intensity,
        }}
      />
      {/* floating gold particles */}
      {new Array(46).fill(0).map((_, i) => {
        const x = random(`x${i}`) * 1080;
        const speed = 0.4 + random(`s${i}`) * 1.4;
        const y = 1920 - ((frame * speed * 3 + random(`y${i}`) * 1920) % 2100);
        const size = 3 + random(`r${i}`) * 9;
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(frame / (8 + i % 7) + i));
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x + Math.sin(frame / 30 + i) * 20,
              top: y,
              width: size,
              height: size,
              borderRadius: '50%',
              background: GOLD_SOLID,
              boxShadow: `0 0 ${size * 2}px rgba(245,196,81,0.6)`,
              opacity: tw * 0.7,
            }}
          />
        );
      })}
      {/* floor reflection */}
      <div
        style={{
          position: 'absolute',
          bottom: -300,
          left: -200,
          right: -200,
          height: 700,
          background: 'radial-gradient(ellipse at 50% 0%, rgba(120,140,255,0.25), transparent 60%)',
        }}
      />
      <AbsoluteFill style={{ boxShadow: 'inset 0 0 260px 120px rgba(0,0,0,0.9)' }} />
    </AbsoluteFill>
  );
};

/* ---------- Brand bar with shimmer ---------- */
const Brand: React.FC = () => {
  const frame = useCurrentFrame();
  const shimmer = ((frame * 6) % 900) - 300;
  return (
    <div style={{ position: 'absolute', top: 120, width: '100%', display: 'flex', justifyContent: 'center' }}>
      <div
        style={{
          position: 'relative',
          overflow: 'hidden',
          padding: '14px 40px',
          borderRadius: 100,
          border: '2px solid rgba(245,196,81,0.6)',
          background: 'rgba(10,12,30,0.6)',
          boxShadow: '0 0 40px rgba(245,196,81,0.25)',
        }}
      >
        <span style={{ fontFamily: sans, fontWeight: 900, fontSize: 34, letterSpacing: 8, color: GOLD_SOLID }}>
          THE DAILY PUSH
        </span>
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: shimmer,
            width: 120,
            height: '100%',
            background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.55), transparent)',
            transform: 'skewX(-20deg)',
          }}
        />
      </div>
    </div>
  );
};

/* ---------- Intro hook ---------- */
const Intro: React.FC<{ hook: string; hookHi?: string }> = ({ hook, hookHi }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame, fps, config: { damping: 9, stiffness: 120 } });
  const sub = spring({ frame: frame - 12, fps, config: { damping: 14 } });
  const zoom = interpolate(frame, [0, INTRO], [1.0, 1.08]);
  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', padding: 70 }}>
      <div style={{ transform: `scale(${zoom})`, textAlign: 'center' }}>
        <div style={{ transform: `scale(${0.4 + 0.6 * pop})`, opacity: pop }}>
          <div style={goldText(120, { lineHeight: 1.05 })}>{hook}</div>
        </div>
        {hookHi ? (
          <div
            style={{
              fontFamily: hindi,
              fontWeight: 800,
              fontSize: 56,
              color: INK,
              marginTop: 34,
              opacity: sub,
              transform: `translateY(${(1 - sub) * 30}px)`,
              textShadow: '0 4px 20px rgba(0,0,0,0.8)',
            }}
          >
            {hookHi}
          </div>
        ) : null}
      </div>
      <Audio src={staticFile('impact.wav')} volume={0.9} />
      <Sequence from={4}>
        <Audio src={staticFile('sparkle.wav')} volume={0.5} />
      </Sequence>
    </AbsoluteFill>
  );
};

/* ---------- Prize ladder (right side) ---------- */
const Ladder: React.FC<{ prizes: string[]; active: number; won: boolean }> = ({ prizes, active, won }) => (
  <div
    style={{
      position: 'absolute',
      right: 40,
      top: 380,
      display: 'flex',
      flexDirection: 'column-reverse',
      gap: 10,
      alignItems: 'flex-end',
    }}
  >
    {prizes.map((p, i) => {
      const isActive = i === active;
      const done = i < active || (isActive && won);
      return (
        <div
          key={i}
          style={{
            fontFamily: sans,
            fontWeight: 900,
            fontSize: 26,
            padding: '8px 18px',
            borderRadius: 30,
            color: isActive ? '#1a1200' : done ? GOLD_SOLID : 'rgba(255,255,255,0.45)',
            background: isActive ? GOLD : 'rgba(255,255,255,0.05)',
            border: `1.5px solid ${isActive || done ? 'rgba(245,196,81,0.8)' : 'rgba(255,255,255,0.12)'}`,
            boxShadow: isActive ? '0 0 30px rgba(245,196,81,0.7)' : undefined,
          }}
        >
          {done && !isActive ? '✓ ' : ''}
          {p}
        </div>
      );
    })}
  </div>
);

/* ---------- Timer ring ---------- */
const TimerRing: React.FC<{ frame: number }> = ({ frame }) => {
  const { fps } = useVideoConfig();
  const t = Math.min(1, frame / THINK);
  const left = Math.max(0, Math.ceil((THINK - frame) / fps));
  const danger = left <= 2;
  const beat = danger ? 1 + 0.12 * Math.max(0, Math.sin(((frame % 15) / 15) * Math.PI)) : 1;
  const R = 74;
  const C = 2 * Math.PI * R;
  const color = danger ? '#ff4d4d' : GOLD_SOLID;
  return (
    <div style={{ position: 'relative', width: 190, height: 190, transform: `scale(${beat})` }}>
      <svg width={190} height={190} style={{ position: 'absolute' }}>
        <circle cx={95} cy={95} r={R} stroke="rgba(255,255,255,0.12)" strokeWidth={12} fill="rgba(5,6,18,0.7)" />
        <circle
          cx={95}
          cy={95}
          r={R}
          stroke={color}
          strokeWidth={12}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={C * t}
          transform="rotate(-90 95 95)"
          style={{ filter: `drop-shadow(0 0 12px ${color})` }}
        />
      </svg>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: sans,
          fontWeight: 900,
          fontSize: 78,
          color: danger ? '#ff6b6b' : INK,
        }}
      >
        {left}
      </div>
    </div>
  );
};

/* ---------- One question round ---------- */
const letters = ['A', 'B', 'C', 'D'];

const Round: React.FC<{ q: PQuestion; index: number; total: number }> = ({ q, index, total }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Phase 1: prize stake reveal
  const stakeIn = spring({ frame, fps, config: { damping: 10 } });
  const stakeOut = interpolate(frame, [STAKE - 8, STAKE], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  const f = frame - STAKE; // frame within question
  const revealed = f >= THINK;
  const r = f - THINK; // frame within reveal
  const cardIn = spring({ frame: f, fps, config: { damping: 15 } });
  const shake = revealed && r < 10 ? Math.sin(r * 2.4) * (10 - r) * 1.6 : 0;
  const burst = revealed ? interpolate(r, [0, 24], [0, 1], { extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) }) : 0;

  return (
    <AbsoluteFill>
      {/* STAKE */}
      {frame < STAKE ? (
        <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', opacity: stakeOut }}>
          <div style={{ textAlign: 'center', transform: `scale(${0.5 + 0.5 * stakeIn})` }}>
            <div style={{ fontFamily: sans, fontWeight: 800, fontSize: 40, color: INK, letterSpacing: 6, opacity: 0.85 }}>
              QUESTION {index + 1} OF {total}
            </div>
            <div style={goldText(150, { marginTop: 10 })}>{q.prize}</div>
          </div>
          <Audio src={staticFile('riser.wav')} volume={0.5} />
        </AbsoluteFill>
      ) : (
        <AbsoluteFill style={{ padding: '380px 60px 0', transform: `translateX(${shake}px)` }}>
          <div style={{ marginRight: 200 }}>
            <div
              style={{
                display: 'inline-block',
                fontFamily: sans,
                fontWeight: 900,
                fontSize: 30,
                letterSpacing: 4,
                color: '#1a1200',
                background: GOLD,
                padding: '8px 22px',
                borderRadius: 30,
                opacity: cardIn,
              }}
            >
              FOR {q.prize}
            </div>
          </div>

          {/* question glass card */}
          <div
            style={{
              marginTop: 26,
              marginRight: 180,
              padding: '34px 36px',
              borderRadius: 36,
              background: 'linear-gradient(160deg, rgba(40,46,110,0.92), rgba(14,16,44,0.92))',
              border: '2px solid rgba(245,196,81,0.55)',
              boxShadow: '0 30px 80px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.3), 0 0 50px rgba(245,196,81,0.18)',
              transform: `translateY(${(1 - cardIn) * 60}px) perspective(1200px) rotateX(${(1 - cardIn) * 18}deg)`,
              opacity: cardIn,
            }}
          >
            <div style={{ fontFamily: sans, fontWeight: 800, fontSize: 54, lineHeight: 1.18, color: INK }}>{q.q}</div>
            {q.qHi ? (
              <div style={{ fontFamily: hindi, fontWeight: 600, fontSize: 40, lineHeight: 1.35, color: 'rgba(255,240,200,0.85)', marginTop: 16 }}>
                {q.qHi}
              </div>
            ) : null}
          </div>

          {/* options */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 22, marginTop: 40 }}>
            {q.options.map((opt, i) => {
              const inn = spring({ frame: f - 8 - i * 5, fps, config: { damping: 13 } });
              const right = i === q.answer;
              const glow = revealed && right;
              const dim = revealed && !right;
              return (
                <div
                  key={i}
                  style={{
                    position: 'relative',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 26,
                    padding: '26px 32px',
                    borderRadius: 999,
                    background: glow
                      ? 'linear-gradient(90deg, #1fbf63, #29e07a)'
                      : 'linear-gradient(90deg, rgba(20,24,60,0.92), rgba(32,38,90,0.85))',
                    border: `2.5px solid ${glow ? '#b6ffd2' : 'rgba(245,196,81,0.65)'}`,
                    boxShadow: glow
                      ? `0 0 ${40 + 40 * Math.sin(r / 4)}px rgba(41,224,122,0.8)`
                      : '0 10px 30px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.15)',
                    transform: `translateX(${(1 - inn) * (i % 2 ? 120 : -120)}px) scale(${glow ? 1.05 : 1})`,
                    opacity: inn * (dim ? 0.35 : 1),
                    overflow: 'hidden',
                  }}
                >
                  <span
                    style={{
                      width: 70,
                      height: 70,
                      borderRadius: 35,
                      flexShrink: 0,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontFamily: sans,
                      fontWeight: 900,
                      fontSize: 36,
                      color: '#1a1200',
                      background: glow ? '#ffffff' : GOLD,
                    }}
                  >
                    {letters[i]}
                  </span>
                  <span style={{ fontFamily: sans, fontWeight: 800, fontSize: 46, color: INK }}>{opt}</span>
                  {glow ? (
                    <div
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: interpolate(r, [0, 20], [-200, 1000], { extrapolateRight: 'clamp' }),
                        width: 160,
                        height: '100%',
                        background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.7), transparent)',
                        transform: 'skewX(-20deg)',
                      }}
                    />
                  ) : null}
                </div>
              );
            })}
          </div>

          {/* timer or fact */}
          {!revealed ? (
            <div style={{ position: 'absolute', bottom: 230, left: 0, right: 0, display: 'flex', justifyContent: 'center' }}>
              <TimerRing frame={Math.max(0, f)} />
            </div>
          ) : (
            <div
              style={{
                position: 'absolute',
                bottom: 200,
                left: 60,
                right: 60,
                padding: '26px 32px',
                borderRadius: 28,
                background: 'rgba(6,8,22,0.78)',
                border: '1.5px solid rgba(245,196,81,0.45)',
                fontFamily: sans,
                fontWeight: 600,
                fontSize: 38,
                lineHeight: 1.32,
                color: 'rgba(255,255,255,0.92)',
                opacity: interpolate(r, [6, 16], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }),
                transform: `translateY(${interpolate(r, [6, 16], [30, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })}px)`,
              }}
            >
              <span style={{ color: GOLD_SOLID, fontWeight: 900 }}>DID YOU KNOW? </span>
              {q.fact}
            </div>
          )}

          {/* reveal light burst */}
          {revealed ? (
            <AbsoluteFill
              style={{
                pointerEvents: 'none',
                background: `radial-gradient(circle at 50% 55%, rgba(255,240,190,${0.55 * (1 - burst)}) 0%, transparent ${20 + 60 * burst}%)`,
              }}
            />
          ) : null}

          {/* sounds */}
          {[3, 4].map((s) => (
            <Sequence key={`hb${s}`} from={s * fps} durationInFrames={fps}>
              <Audio src={staticFile('heartbeat.wav')} volume={1} />
            </Sequence>
          ))}
          {[0, 1, 2].map((s) => (
            <Sequence key={`t${s}`} from={s * fps} durationInFrames={10}>
              <Audio src={staticFile('tick.wav')} volume={0.5} />
            </Sequence>
          ))}
          <Sequence from={THINK} durationInFrames={30}>
            <Audio src={staticFile('impact.wav')} volume={0.8} />
          </Sequence>
          <Sequence from={THINK + 2} durationInFrames={30}>
            <Audio src={staticFile('sparkle.wav')} volume={0.6} />
          </Sequence>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

/* ---------- Outro with confetti ---------- */
const Outro: React.FC<{ line: string; lineHi?: string; topPrize: string }> = ({ line, lineHi, topPrize }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame, fps, config: { damping: 9 } });
  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', padding: 70 }}>
      {new Array(70).fill(0).map((_, i) => {
        const x0 = random(`cx${i}`) * 1080;
        const vx = (random(`vx${i}`) - 0.5) * 6;
        const vy = 6 + random(`vy${i}`) * 10;
        const t = frame;
        const x = x0 + vx * t;
        const y = -60 - random(`cy${i}`) * 400 + vy * t + 0.15 * t * t;
        const rot = t * (10 + random(`rt${i}`) * 20);
        const colors = ['#f5c451', '#fff1b8', '#29e07a', '#ffffff', '#ff8a3d'];
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              width: 16,
              height: 26,
              background: colors[i % colors.length],
              transform: `rotate(${rot}deg)`,
              borderRadius: 3,
              opacity: 0.85,
              zIndex: 0,
            }}
          />
        );
      })}
      <div style={{ position: 'relative', zIndex: 2, textAlign: 'center', transform: `scale(${pop})`, padding: '40px 30px', borderRadius: 40, background: 'radial-gradient(ellipse at center, rgba(4,5,12,0.85) 0%, rgba(4,5,12,0) 75%)' }}>
        <div style={{ fontFamily: sans, fontWeight: 800, fontSize: 44, color: INK, letterSpacing: 4 }}>DID YOU WIN</div>
        <div style={goldText(150, { marginTop: 6 })}>{topPrize}?</div>
        <div style={{ fontFamily: sans, fontWeight: 800, fontSize: 52, color: INK, marginTop: 30 }}>{line}</div>
        {lineHi ? (
          <div style={{ fontFamily: hindi, fontWeight: 600, fontSize: 42, color: 'rgba(255,240,200,0.9)', marginTop: 16 }}>{lineHi}</div>
        ) : null}
      </div>
      <Audio src={staticFile('sparkle.wav')} />
    </AbsoluteFill>
  );
};

/* ---------- Main ---------- */
export const Premium: React.FC<PremiumProps> = (props) => {
  const frame = useCurrentFrame();
  const total = premiumDuration(props);
  const prizes = props.questions.map((q) => q.prize);
  const roundIdx = Math.min(props.questions.length - 1, Math.max(0, Math.floor((frame - INTRO) / PER_Q)));
  const inRound = frame >= INTRO && frame < INTRO + props.questions.length * PER_Q;
  const withinRound = (frame - INTRO) % PER_Q;
  const won = inRound && withinRound >= STAKE + THINK;
  const tints = ['#1b2a7a', '#3a1b6e', '#5c1630', '#6b4a10'];
  const tint = inRound ? tints[roundIdx % tints.length] : '#1b2a7a';
  const camera = interpolate(frame % 300, [0, 300], [1.0, 1.04]);

  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ transform: `scale(${camera})` }}>
        <Stage intensity={inRound && won ? 1 : 0.8} tint={tint} />
      </AbsoluteFill>
      <Brand />
      {inRound ? <Ladder prizes={prizes} active={roundIdx} won={won} /> : null}

      <Audio src={staticFile('drone.wav')} volume={(f) => interpolate(f, [0, 20, total - 30, total], [0, 0.55, 0.55, 0], { extrapolateRight: 'clamp' })} loop />

      <Sequence durationInFrames={INTRO}>
        <Intro hook={props.hook} hookHi={props.hookHi} />
      </Sequence>
      {props.questions.map((q, i) => (
        <Sequence key={i} from={INTRO + i * PER_Q} durationInFrames={PER_Q}>
          <Round q={q} index={i} total={props.questions.length} />
        </Sequence>
      ))}
      <Sequence from={INTRO + props.questions.length * PER_Q} durationInFrames={OUTRO}>
        <Outro line={props.endLine} lineHi={props.endLineHi} topPrize={prizes[prizes.length - 1]} />
      </Sequence>
    </AbsoluteFill>
  );
};
