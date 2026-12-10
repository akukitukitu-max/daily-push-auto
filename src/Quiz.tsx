import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import '@fontsource/inter/900.css';

export type Question = {
  q: string;
  options: [string, string, string, string];
  answer: number; // index 0-3
  fact: string;
  source?: string;
};

export type QuizProps = {
  hook: string;
  topic: string;
  questions: Question[];
  endLine: string;
};

export const FPS = 30;
export const HOOK = 60; // 2s
export const THINK = 150; // 5s countdown
export const REVEAL = 66; // 2.2s
export const END = 75; // 2.5s
export const PER_Q = THINK + REVEAL;

export const quizDuration = (p: QuizProps) => HOOK + p.questions.length * PER_Q + END;

const C = {
  bg1: '#0b1026',
  bg2: '#1b1f4b',
  accent: '#ffcc00',
  good: '#22c55e',
  text: '#ffffff',
  dim: 'rgba(255,255,255,0.35)',
  card: 'rgba(255,255,255,0.08)',
};

const font = "'Inter', 'Noto Sans', Arial, sans-serif";

const Background: React.FC = () => {
  const frame = useCurrentFrame();
  const shift = (frame / 4) % 360;
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle at 50% ${30 + Math.sin(frame / 40) * 8}%, ${C.bg2} 0%, ${C.bg1} 70%)`,
      }}
    >
      <AbsoluteFill
        style={{
          background: `conic-gradient(from ${shift}deg at 50% 50%, rgba(255,204,0,0.05), transparent 30%, rgba(99,102,241,0.08), transparent 70%)`,
        }}
      />
    </AbsoluteFill>
  );
};

const Brand: React.FC<{ topic: string }> = ({ topic }) => (
  <div
    style={{
      position: 'absolute',
      top: 110,
      width: '100%',
      textAlign: 'center',
      fontFamily: font,
    }}
  >
    <div style={{ color: C.accent, fontSize: 44, fontWeight: 900, letterSpacing: 6 }}>THE DAILY PUSH</div>
    <div style={{ color: C.dim, fontSize: 34, fontWeight: 600, marginTop: 8 }}>{topic}</div>
  </div>
);

const Hook: React.FC<{ text: string }> = ({ text }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 12 } });
  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', padding: 80 }}>
      <div
        style={{
          transform: `scale(${0.6 + 0.4 * s})`,
          color: C.text,
          fontFamily: font,
          fontSize: 92,
          fontWeight: 900,
          textAlign: 'center',
          lineHeight: 1.15,
          textShadow: '0 6px 30px rgba(0,0,0,0.5)',
        }}
      >
        {text}
      </div>
      <Audio src={staticFile('whoosh.wav')} />
    </AbsoluteFill>
  );
};

const letters = ['A', 'B', 'C', 'D'];

const QuestionScene: React.FC<{ q: Question; index: number; total: number }> = ({ q, index, total }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const revealed = frame >= THINK;
  const secondsLeft = Math.max(0, Math.ceil((THINK - frame) / fps));
  const barW = interpolate(frame, [0, THINK], [100, 0], { extrapolateRight: 'clamp' });
  const enter = spring({ frame, fps, config: { damping: 14 } });

  return (
    <AbsoluteFill style={{ fontFamily: font, padding: '300px 70px 0' }}>
      <div style={{ color: C.accent, fontSize: 40, fontWeight: 800, marginBottom: 24 }}>
        Q{index + 1} / {total}
      </div>
      <div
        style={{
          color: C.text,
          fontSize: 64,
          fontWeight: 800,
          lineHeight: 1.2,
          minHeight: 300,
          transform: `translateY(${(1 - enter) * 40}px)`,
          opacity: enter,
        }}
      >
        {q.q}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 26, marginTop: 30 }}>
        {q.options.map((opt, i) => {
          const isRight = i === q.answer;
          const optEnter = spring({ frame: frame - 6 - i * 4, fps, config: { damping: 14 } });
          const bg = revealed ? (isRight ? C.good : 'rgba(255,255,255,0.04)') : C.card;
          const color = revealed && !isRight ? C.dim : C.text;
          return (
            <div
              key={i}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 28,
                background: bg,
                border: `3px solid ${revealed && isRight ? C.good : 'rgba(255,255,255,0.15)'}`,
                borderRadius: 28,
                padding: '30px 36px',
                color,
                fontSize: 52,
                fontWeight: 700,
                transform: `translateX(${(1 - optEnter) * -80}px) scale(${revealed && isRight ? 1.04 : 1})`,
                opacity: optEnter,
              }}
            >
              <span
                style={{
                  width: 76,
                  height: 76,
                  borderRadius: 38,
                  background: revealed && isRight ? '#fff' : C.accent,
                  color: C.bg1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 900,
                  flexShrink: 0,
                }}
              >
                {letters[i]}
              </span>
              <span>{opt}</span>
            </div>
          );
        })}
      </div>

      {!revealed ? (
        <div style={{ position: 'absolute', bottom: 260, left: 70, right: 70 }}>
          <div style={{ color: C.text, fontSize: 56, fontWeight: 900, textAlign: 'center', marginBottom: 20 }}>
            {secondsLeft}
          </div>
          <div style={{ height: 18, background: 'rgba(255,255,255,0.15)', borderRadius: 9 }}>
            <div style={{ width: `${barW}%`, height: '100%', background: C.accent, borderRadius: 9 }} />
          </div>
        </div>
      ) : (
        <div
          style={{
            position: 'absolute',
            bottom: 230,
            left: 70,
            right: 70,
            color: C.text,
            fontSize: 42,
            fontWeight: 600,
            lineHeight: 1.3,
            background: 'rgba(0,0,0,0.35)',
            borderRadius: 24,
            padding: '26px 32px',
            opacity: interpolate(frame, [THINK, THINK + 8], [0, 1], { extrapolateRight: 'clamp' }),
          }}
        >
          {q.fact}
        </div>
      )}

      {[0, 1, 2, 3, 4].map((s) => (
        <Sequence key={s} from={s * fps} durationInFrames={10}>
          <Audio src={staticFile('tick.wav')} />
        </Sequence>
      ))}
      <Sequence from={THINK} durationInFrames={20}>
        <Audio src={staticFile('ding.wav')} />
      </Sequence>
    </AbsoluteFill>
  );
};

const EndCard: React.FC<{ line: string }> = ({ line }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 10 } });
  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', padding: 80, fontFamily: font }}>
      <div style={{ transform: `scale(${s})`, textAlign: 'center' }}>
        <div style={{ color: C.accent, fontSize: 100, fontWeight: 900 }}>Score?</div>
        <div style={{ color: C.text, fontSize: 60, fontWeight: 800, marginTop: 30, lineHeight: 1.2 }}>{line}</div>
        <div style={{ color: C.dim, fontSize: 40, fontWeight: 600, marginTop: 40 }}>Follow for a new quiz daily</div>
      </div>
    </AbsoluteFill>
  );
};

export const Quiz: React.FC<QuizProps> = (props) => {
  return (
    <AbsoluteFill>
      <Background />
      <Brand topic={props.topic} />
      <Sequence durationInFrames={HOOK}>
        <Hook text={props.hook} />
      </Sequence>
      {props.questions.map((q, i) => (
        <Sequence key={i} from={HOOK + i * PER_Q} durationInFrames={PER_Q}>
          <QuestionScene q={q} index={i} total={props.questions.length} />
        </Sequence>
      ))}
      <Sequence from={HOOK + props.questions.length * PER_Q} durationInFrames={END}>
        <EndCard line={props.endLine} />
      </Sequence>
    </AbsoluteFill>
  );
};
