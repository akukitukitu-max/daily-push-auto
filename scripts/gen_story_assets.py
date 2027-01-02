"""Generates the AI images (Nano Banana) and narration (Gemini TTS) for every
story in quizzes/pending/*.json whose template is "story".

Writes public/gen/<id>/s<N>.jpg, s<N>.wav and resolved.json (the story with
image, audio and duration filled in). Needs GEMINI_API_KEY in the environment.
"""
import base64, io, json, os, sys, time, wave
from pathlib import Path

from google import genai

ROOT = Path(__file__).resolve().parent.parent
PENDING = ROOT / 'quizzes' / 'pending'
IMAGE_MODEL = os.environ.get('GEMINI_IMAGE_MODEL', 'gemini-nano-banana-3')
TTS_MODEL = os.environ.get('GEMINI_TTS_MODEL', 'gemini-3.8-flash-tts')

client = genai.Client(http_options={'api_version': 'v1beta'})


def retry(fn, tries=4):
    for k in range(tries):
        try:
            return fn()
        except Exception as e:  # noqa: BLE001
            if '402' in str(e) or 'payment_required' in str(e):
                raise SystemExit('Gemini billing: the API key\'s project has no usable credits (402). Nothing was charged.')
            if k == tries - 1:
                raise
            wait = 5 * (k + 1)
            print(f'  retry in {wait}s after: {e}', flush=True)
            time.sleep(wait)


def make_image(prompt: str, out: Path, aspect: str = '9:16', suffix: str = ''):
    full = prompt + (suffix or (
        ' Vertical 9:16 cinematic frame, photorealistic, dramatic lighting, rich colour grade, '
        'shallow depth of field, no text, no letters, no watermark, no logos.'
    ))

    def call():
        it = client.interactions.create(
            model=IMAGE_MODEL,
            input=full,
            response_format={'type': 'image', 'mime_type': 'image/jpeg', 'aspect_ratio': aspect, 'image_size': '2K'},
        )
        img = it.output_image
        if not img or not img.data:
            raise RuntimeError('no image returned')
        return img.data

    out.write_bytes(base64.b64decode(retry(call)))


def make_voice(text: str, voice: str, style: str, out: Path) -> float:
    def call():
        it = client.interactions.create(
            model=TTS_MODEL,
            input=[{
                'type': 'user_input',
                'content': [{
                    'type': 'text',
                    'text': text,
                    'annotations': [{'type': 'speech_metadata', 'style': style}],
                }],
            }],
            response_format={'type': 'audio'},
            generation_config={'speech_config': [{'voice': voice}]},
        )
        a = it.output_audio
        if not a or not a.data:
            raise RuntimeError('no audio returned')
        return a.data

    data = base64.b64decode(retry(call))
    out.write_bytes(data)
    with wave.open(io.BytesIO(data)) as w:
        return w.getnframes() / float(w.getframerate())


def join_wavs(parts, out: Path, gap: float) -> float:
    frames, params = [], None
    for p in parts:
        with wave.open(str(p)) as w:
            if params is None:
                params = w.getparams()
            frames.append(w.readframes(w.getnframes()))
    silence = b'\x00' * int(params.framerate * gap) * params.sampwidth * params.nchannels
    with wave.open(str(out), 'wb') as w:
        w.setparams(params)
        w.writeframes(silence.join(frames))
    with wave.open(str(out)) as w:
        return w.getnframes() / float(w.getframerate())


def main():
    files = sorted(PENDING.glob('*.json'))
    stories = [(f, json.loads(f.read_text())) for f in files]
    stories = [(f, s) for f, s in stories if s.get('template') in ('story', 'film') and s.get('engine', 'gemini') == 'gemini' and not s.get('videoFrom')]
    if not stories:
        print('No pending stories.')
        return
    for f, s in stories:
        out_dir = ROOT / 'public' / 'gen' / s['id']
        out_dir.mkdir(parents=True, exist_ok=True)
        voice = s.get('voice', 'Charon')
        style = s.get('voiceStyle', 'deep, dramatic documentary narrator, suspenseful, measured pace')
        print(f"Story {s['id']}: {len(s['scenes'])} scenes, voice {voice}", flush=True)
        for i, sc in enumerate(s['scenes']):
            img = out_dir / f's{i}.jpg'
            wav = out_dir / f's{i}.wav'
            if sc.get('imagePrompt'):
                make_image(sc['imagePrompt'], img, s.get('aspect', '9:16'), s.get('imageSuffix', ''))
                sc['image'] = f"gen/{s['id']}/s{i}.jpg"
            if sc.get('lines'):
                # dialogue: each line in its own voice, joined with a short gap
                parts = []
                for j, ln in enumerate(sc['lines']):
                    part = out_dir / f's{i}_{j}.wav'
                    make_voice(ln['text'], ln.get('voice', voice), ln.get('style', style), part)
                    parts.append(part)
                sc['duration'] = round(join_wavs(parts, wav, 0.15), 3)
                sc.setdefault('narration', ' '.join(ln['text'] for ln in sc['lines']))
            else:
                sc['duration'] = round(make_voice(sc['narration'], sc.get('voice', voice), style, wav), 3)
            sc['audio'] = f"gen/{s['id']}/s{i}.wav"
            print(f'  scene {i + 1}: {sc["duration"]:.2f}s', flush=True)
        (out_dir / 'resolved.json').write_text(json.dumps(s, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    if not os.environ.get('GEMINI_API_KEY'):
        sys.exit('GEMINI_API_KEY is not set')
    main()
