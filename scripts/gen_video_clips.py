#!/usr/bin/env python3
"""Turn scene pictures into real video clips (image-to-video).

For each pending story JSON that has "videoFrom" (an earlier release id whose
pictures and voice are reused) or scenes with "videoPrompt":
  - fetch the earlier release's assets when "videoFrom" is set,
  - make one clip per scene from its picture, just long enough for its voice,
  - write resolved.json with each scene's clip, so the Story template plays it.
Uses Gemini Omni 1.2 Flash at 720p (Veo 3.1 Lite is no longer on the Gemini API).
"""
import json, os, subprocess, sys, time, zipfile
from pathlib import Path

from google import genai
from google.genai import types

ROOT = Path(__file__).resolve().parent.parent
PENDING = ROOT / 'quizzes' / 'pending'
REPO = os.environ.get('GITHUB_REPOSITORY', 'akukitukitu-max/daily-push-auto')
STYLE = (' Semi-realistic 3D animated film style, same character design and face as the picture, '
         'smooth natural motion, cinematic lighting, no text, no captions, no subtitles, nobody talks.')

client = genai.Client(http_options={'api_version': 'v1beta'})


MODEL = 'gemini-omni-1.2-flash'  # ~$0.07 per second at 720p


def fetch_assets(src_id: str, out_dir: Path):
    tag = f'short-{src_id}'
    assets = json.loads(subprocess.check_output(['gh', 'api', f'repos/{REPO}/releases/tags/{tag}', '--jq', '.assets']))
    zip_asset = next(a for a in assets if a['name'].endswith('assets.zip'))
    data = subprocess.check_output(['gh', 'api', f"repos/{REPO}/releases/assets/{zip_asset['id']}",
                                    '-H', 'Accept: application/octet-stream'])
    zp = out_dir / '_src.zip'
    zp.write_bytes(data)
    with zipfile.ZipFile(zp) as z:
        z.extractall(out_dir)
    zp.unlink()
    return json.loads((out_dir / 'resolved.json').read_text())


def _download(uri: str, out: Path):
    import urllib.request
    url = uri if 'alt=media' in uri else uri + ('&' if '?' in uri else '?') + 'alt=media'
    for _ in range(40):
        req = urllib.request.Request(url, headers={'x-goog-api-key': os.environ['GEMINI_API_KEY']})
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                body = r.read()
            if len(body) > 10000:
                out.write_bytes(body)
                return
        except Exception as e:  # noqa: BLE001
            print(f'    waiting for file: {str(e)[:120]}', flush=True)
        time.sleep(6)
    raise RuntimeError('download never became ready')


def make_clip(img: Path, prompt: str, seconds: int, out: Path, res: str = '720p'):
    """One paid generation per clip. Download problems never trigger a second generation."""
    import base64
    data = base64.b64encode(img.read_bytes()).decode()
    text = ('Use this picture as the exact first frame and keep the same character, clothes and place. '
            + prompt + STYLE + ' No background music. One continuous shot, no cuts.')
    it = None
    for attempt in range(2):
        try:
            it = client.interactions.create(
                model=MODEL,
                input=[{'type': 'image', 'data': data, 'mime_type': 'image/jpeg'},
                       {'type': 'text', 'text': text}],
                response_format={'type': 'video', 'aspect_ratio': '9:16', 'resolution': res,
                                 'duration': f'{seconds}s'},
            )
            break
        except Exception as e:  # noqa: BLE001  (request refused: nothing was made)
            print(f'    request {attempt + 1} failed: {str(e)[:300]}', flush=True)
            time.sleep(15)
    if it is None:
        print(f'    giving up on {out.name}: this scene keeps its still picture', flush=True)
        return False
    v = it.output_video
    if v is None:
        sys.exit(f'No video for {out.name}: {str(it)[:300]}')
    raw = out.with_suffix('.raw.mp4')
    if getattr(v, 'data', None):
        raw.write_bytes(base64.b64decode(v.data))
    else:
        print(f'    uri: {v.uri}', flush=True)
        _download(v.uri, raw)
    vf = 'scale=1080:1920:flags=lanczos,unsharp=5:5:0.9:5:5:0.0,eq=contrast=1.03:saturation=1.05'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(raw), '-vf', vf, '-an', '-c:v', 'libx264',
                    '-crf', '16', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', str(out)], check=True)
    raw.unlink()
    return True


def add_scene(s: dict, i: int, out_dir: Path):
    """A new spoken line at the end: fresh voice, picture = last frame of the scene before it."""
    sys.path.insert(0, str(ROOT / 'scripts'))
    from gen_story_assets import make_voice  # noqa: E402
    sc, prev = s['scenes'][i], s['scenes'][i - 1]
    wav = out_dir / f's{i}.wav'
    sc['duration'] = round(make_voice(sc['narration'], s.get('voice', 'Charon'), s.get('voiceStyle', ''), wav), 3)
    sc['audio'] = f"gen/{s['id']}/s{i}.wav"
    img = out_dir / f's{i}.jpg'
    if prev.get('clip'):
        src = ROOT / 'public' / prev['clip']
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-sseof', '-0.15', '-i', str(src), '-frames:v', '1',
                        '-q:v', '2', str(img)], check=True)
    else:
        img.write_bytes((ROOT / 'public' / prev['image']).read_bytes())
    sc['image'] = f"gen/{s['id']}/s{i}.jpg"
    sc.pop('clip', None)
    print(f'  added scene {i + 1}: {sc["duration"]:.2f}s', flush=True)


def main():
    stories = []
    for f in sorted(PENDING.glob('*.json')):
        s = json.loads(f.read_text())
        if s.get('template') == 'story' and (s.get('videoFrom') or any(sc.get('videoPrompt') for sc in s['scenes'])):
            stories.append(s)
    if not stories:
        print('No video-clip stories pending.')
        return
    print('Using', MODEL, flush=True)
    total = 0
    for s in stories:
        out_dir = ROOT / 'public' / 'gen' / s['id']
        out_dir.mkdir(parents=True, exist_ok=True)
        if s.get('videoFrom'):
            old = fetch_assets(s['videoFrom'], out_dir)
            n_old = len(old['scenes'])
            for sc, o in zip(s['scenes'], old['scenes']):
                for k in ('image', 'audio', 'duration', 'clip'):
                    if k in o:
                        sc[k] = o[k].replace(old['id'], s['id']) if isinstance(o[k], str) else o[k]
                if 'clip' in o:
                    sc.setdefault('clipStart', o.get('clipStart', 0))
            for i in range(n_old, len(s['scenes'])):
                add_scene(s, i, out_dir)
        else:
            s = json.loads((out_dir / 'resolved.json').read_text())
        for i, sc in enumerate(s['scenes']):
            if not sc.get('videoPrompt') or sc.get('clip'):
                continue  # no prompt, or a clip already made earlier (reused, not paid again)
            need = sc['duration'] + 0.35
            secs = min(15, max(3, int(need) + (need % 1 > 0)))
            clip = out_dir / f's{i}.mp4'
            print(f'  scene {i + 1}: {secs}s clip', flush=True)
            if not make_clip(out_dir / f's{i}.jpg', sc['videoPrompt'], secs, clip, s.get('videoResolution', '360p')):
                continue
            sc['clip'] = f"gen/{s['id']}/s{i}.mp4"
            sc['clipStart'] = 0
            total += secs
        (out_dir / 'resolved.json').write_text(json.dumps(s, ensure_ascii=False, indent=2))
    rate = 0.07 if s.get('videoResolution') == '720p' else 0.023
    print(f'Video seconds generated: {total} (about ${total * rate:.2f})', flush=True)


if __name__ == '__main__':
    if not os.environ.get('GEMINI_API_KEY'):
        sys.exit('GEMINI_API_KEY is not set')
    main()
