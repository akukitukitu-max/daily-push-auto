"""Free route for story Shorts: Kokoro voice (open-source, runs on the GitHub
machine) + free Pexels stock clips. Handles quizzes/pending/*.json with
template "story" and engine "free".

Writes public/gen/<id>/s<N>.wav, s<N>.mp4 and resolved.json (the story with
audio, clip, duration and word timings filled in).
"""
import json, subprocess, sys
from pathlib import Path

import numpy as np
import soundfile as sf
from kokoro import KPipeline

ROOT = Path(__file__).resolve().parent.parent
PENDING = ROOT / 'quizzes' / 'pending'
SR = 24000


def speak(pipe, text, voice, speed):
    audio, words, offset = [], [], 0.0
    for res in pipe(text, voice=voice, speed=speed):
        a = res.audio.numpy() if hasattr(res.audio, 'numpy') else np.asarray(res.audio)
        for t in res.tokens or []:
            if t.start_ts is None or t.end_ts is None or not t.text.strip():
                continue
            if not any(c.isalnum() for c in t.text):
                continue
            words.append({'w': t.text, 'start': round(offset + t.start_ts, 3), 'end': round(offset + t.end_ts, 3)})
        audio.append(a)
        offset += len(a) / SR
    return np.concatenate(audio), words


def main():
    stories = [(f, json.loads(f.read_text())) for f in sorted(PENDING.glob('*.json'))]
    stories = [(f, s) for f, s in stories if s.get('template') == 'story' and s.get('engine') == 'free']
    if not stories:
        print('No free-route stories pending.')
        return
    pipes = {}
    for f, s in stories:
        out = ROOT / 'public' / 'gen' / s['id']
        out.mkdir(parents=True, exist_ok=True)
        voice, speed = s.get('voice', 'am_michael'), s.get('speed', 0.95)
        lang = 'b' if voice.startswith('b') else 'a'  # British voices need the British pipeline
        pipe = pipes.setdefault(lang, KPipeline(lang_code=lang))
        print(f"Story {s['id']}: {len(s['scenes'])} scenes, voice {voice}", flush=True)
        clips = {}
        for i, sc in enumerate(s['scenes']):
            audio, words = speak(pipe, sc['narration'], voice, speed)
            sf.write(out / f's{i}.wav', audio, SR)
            sc['duration'] = round(len(audio) / SR, 3)
            sc['words'] = words
            sc['audio'] = f"gen/{s['id']}/s{i}.wav"
            url = sc['clipUrl']
            if url not in clips:
                name = f'c{len(clips)}.mp4'
                subprocess.run(['curl', '-sfL', '-o', str(out / name), url], check=True)
                clips[url] = name
            sc['clip'] = f"gen/{s['id']}/{clips[url]}"
            print(f'  scene {i + 1}: {sc["duration"]:.2f}s, {len(words)} words', flush=True)
        (out / 'resolved.json').write_text(json.dumps(s, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    sys.exit(main())
