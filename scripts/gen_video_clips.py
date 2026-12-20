#!/usr/bin/env python3
"""Turn scene pictures into real video clips with Gemini Veo (image-to-video).

For each pending story JSON that has "videoFrom" (an earlier release id whose
pictures and voice are reused) or scenes with "videoPrompt":
  - fetch the earlier release's assets when "videoFrom" is set,
  - make one clip per scene from its picture, just long enough for its voice,
  - write resolved.json with each scene's clip, so the Story template plays it.
Only Veo 3.1 Lite at 720p is used (cheapest). It never falls back to a dearer model.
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


def pick_model():
    """Find a Veo 3.1 Lite id this key accepts, with a tiny 404-safe probe (no video is made)."""
    for probe in ('veo-3.1-fast-generate-001', 'veo-3.1-fast-generate-preview', 'veo-3.1-generate-001',
                  'veo-3.1-generate-preview', 'gemini-omni-1.2-flash', 'gemini-omni-flash', 'veo-3.0-fast-generate-001'):
        try:
            m = client.models.get(model=probe)
            print(f'  AVAILABLE {probe}: {getattr(m, "display_name", "")}', flush=True)
        except Exception as e:  # noqa: BLE001
            print(f'  missing {probe}: {str(e)[:60]}', flush=True)
    for want in ('veo-3.1-lite-generate-001', 'veo-3.1-lite-generate', 'veo-3.1-lite-generate-002'):
        try:
            client.models.get(model=want)
            return want
        except Exception as e:  # noqa: BLE001
            print(f'  {want}: {str(e)[:120]}', flush=True)
    sys.exit('No Veo 3.1 Lite model available; stopping instead of using a dearer model.')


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


def make_clip(model: str, img: Path, prompt: str, seconds: int, out: Path):
    image = types.Image(image_bytes=img.read_bytes(), mime_type='image/jpeg')
    cfg = types.GenerateVideosConfig(aspect_ratio='9:16', duration_seconds=seconds, resolution='720p',
                                     number_of_videos=1)
    for attempt in range(3):
        try:
            op = client.models.generate_videos(model=model, prompt=prompt + STYLE, image=image, config=cfg)
            while not op.done:
                time.sleep(10)
                op = client.operations.get(op)
            if op.error:
                raise RuntimeError(op.error)
            vids = op.response.generated_videos if op.response else None
            if not vids:
                raise RuntimeError(f'no video returned (filtered?): {op.response}')
            client.files.download(file=vids[0].video)
            vids[0].video.save(str(out))
            return
        except Exception as e:  # noqa: BLE001
            print(f'    attempt {attempt + 1} failed: {e}', flush=True)
            time.sleep(15)
    sys.exit(f'Could not make {out.name}')


def main():
    stories = []
    for f in sorted(PENDING.glob('*.json')):
        s = json.loads(f.read_text())
        if s.get('template') == 'story' and (s.get('videoFrom') or any(sc.get('videoPrompt') for sc in s['scenes'])):
            stories.append(s)
    if not stories:
        print('No video-clip stories pending.')
        return
    model = pick_model()
    print('Using', model, flush=True)
    total = 0
    for s in stories:
        out_dir = ROOT / 'public' / 'gen' / s['id']
        out_dir.mkdir(parents=True, exist_ok=True)
        if s.get('videoFrom'):
            old = fetch_assets(s['videoFrom'], out_dir)
            for sc, o in zip(s['scenes'], old['scenes']):
                for k in ('image', 'audio', 'duration'):
                    sc[k] = o[k].replace(old['id'], s['id']) if isinstance(o[k], str) else o[k]
        else:
            s = json.loads((out_dir / 'resolved.json').read_text())
        for i, sc in enumerate(s['scenes']):
            if not sc.get('videoPrompt'):
                continue
            need = sc['duration'] + 0.6
            secs = next((d for d in (4, 6, 8) if d >= need), 8)
            clip = out_dir / f's{i}.mp4'
            print(f'  scene {i + 1}: {secs}s clip', flush=True)
            make_clip(model, out_dir / f's{i}.jpg', sc['videoPrompt'], secs, clip)
            sc['clip'] = f"gen/{s['id']}/s{i}.mp4"
            sc['clipStart'] = 0
            total += secs
        (out_dir / 'resolved.json').write_text(json.dumps(s, ensure_ascii=False, indent=2))
    print(f'Veo seconds generated: {total} (about ${total * 0.05:.2f} at 720p Lite)', flush=True)


if __name__ == '__main__':
    if not os.environ.get('GEMINI_API_KEY'):
        sys.exit('GEMINI_API_KEY is not set')
    main()
