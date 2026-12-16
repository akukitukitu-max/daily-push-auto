// Renders every quiz in quizzes/pending/*.json to out/<id>.mp4.
// Usage: node scripts/render-pending.mjs [--browser /path/to/chrome]
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const pendingDir = path.join(root, 'quizzes', 'pending');
const outDir = path.join(root, 'out');
fs.mkdirSync(outDir, { recursive: true });

const browserArg = process.argv.indexOf('--browser');
const browserExecutable = browserArg > -1 ? process.argv[browserArg + 1] : undefined;

const files = fs.readdirSync(pendingDir).filter((f) => f.endsWith('.json'));
if (files.length === 0) {
  console.log('No pending quizzes.');
  process.exit(0);
}

const validate = (quiz, file) => {
  const fail = (m) => {
    throw new Error(`${file}: ${m}`);
  };
  if (quiz.template === 'film') {
    if (!quiz.id || file !== `${quiz.id}.json`) fail('file name must be <id>.json');
    if (!Array.isArray(quiz.scenes) || quiz.scenes.length < 3 || quiz.scenes.length > 60) fail('needs 3-60 scenes');
    quiz.scenes.forEach((s, i) => {
      if (!s.narration || !s.audio || !s.duration) fail(`scene ${i + 1} missing narration, audio or duration`);
    });
    return;
  }
  if (quiz.template === 'story') {
    if (!quiz.id || file !== `${quiz.id}.json`) fail('file name must be <id>.json');
    if (!quiz.title || quiz.title.length > 100) fail('title missing or over 100 characters');
    if (!Array.isArray(quiz.scenes) || quiz.scenes.length < 3 || quiz.scenes.length > 12) fail('needs 3-12 scenes');
    quiz.scenes.forEach((s, i) => {
      if (!s.narration || !(s.image || s.clip) || !s.audio || !s.duration) fail(`scene ${i + 1} missing narration, picture, audio or duration`);
    });
    return;
  }
  if (!quiz.id || !/^[a-z0-9-]+$/.test(quiz.id)) fail('id must be lowercase letters, digits and dashes');
  if (file !== `${quiz.id}.json`) fail('file name must be <id>.json');
  if (!quiz.hook || !quiz.endLine || !quiz.title) fail('missing hook, endLine or title');
  if (quiz.template !== 'premium' && !quiz.topic) fail('missing topic');
  if (quiz.title.length > 100) fail('title over 100 characters');
  if (!Array.isArray(quiz.questions) || quiz.questions.length < 1 || quiz.questions.length > 5)
    fail('needs 1-5 questions');
  quiz.questions.forEach((q, i) => {
    if (!q.q || q.options?.length !== 4) fail(`question ${i + 1} needs text and 4 options`);
    if (![0, 1, 2, 3].includes(q.answer)) fail(`question ${i + 1} answer must be 0-3`);
    if (!q.fact) fail(`question ${i + 1} needs a fact`);
    if (!q.source) fail(`question ${i + 1} needs a source link`);
    if (quiz.template === 'premium' && !q.prize) fail(`question ${i + 1} needs a prize`);
  });
};

const serveUrl = await bundle({ entryPoint: path.join(root, 'src', 'index.ts') });
const results = [];

for (const file of files) {
  let quiz = JSON.parse(fs.readFileSync(path.join(pendingDir, file), 'utf8'));
  if (quiz.template === 'story' || quiz.template === 'film') {
    const resolved = path.join(root, 'public', 'gen', quiz.id, 'resolved.json');
    if (!fs.existsSync(resolved)) throw new Error(`${file}: no generated assets at ${resolved}`);
    quiz = JSON.parse(fs.readFileSync(resolved, 'utf8'));
  }
  validate(quiz, file);
  const compId = { film: 'Film', story: 'Story', premium: 'Premium', 'guess-country': 'GuessCountry' }[quiz.template] ?? 'Quiz';
  const composition = await selectComposition({ serveUrl, id: compId, inputProps: quiz, browserExecutable });
  const rawLocation = path.join(outDir, `${quiz.id}.raw.mp4`);
  const outputLocation = path.join(outDir, `${quiz.id}.mp4`);
  await renderMedia({
    composition,
    serveUrl,
    codec: 'h264',
    crf: 20,
    outputLocation: rawLocation,
    inputProps: quiz,
    browserExecutable,
    imageFormat: 'png',
    concurrency: 1,
    chromiumOptions: { gl: 'swangle' },
  });
  // Loudness to Shorts level (-14 LUFS), video stream copied untouched
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', rawLocation, '-vf', 'scale=in_range=full:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-movflags', '+faststart',
    '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-c:a', 'aac', '-b:a', '192k', outputLocation]);
  fs.rmSync(rawLocation);
  fs.writeFileSync(path.join(outDir, `${quiz.id}.json`), JSON.stringify(quiz, null, 2));
  results.push({ id: quiz.id, file, video: outputLocation });
  console.log(`Rendered ${quiz.id}`);
}

fs.writeFileSync(path.join(outDir, 'rendered.json'), JSON.stringify(results, null, 2));
