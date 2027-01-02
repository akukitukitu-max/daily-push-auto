"""Long-form animated explainer: Gemini pictures + Gemini voice, drawn with
Pillow/OpenCV (no AI video). Usage: python3 scripts/gen_long.py long/<id>.json"""
import json, subprocess, sys, wave, glob
from pathlib import Path
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'scripts'))
W, H, FPS = 1920, 1080, 30
ACCENT = (255, 196, 61)
LINE_GAP, SEC_GAP = 0.35, 0.9

def font(bold=True, size=40):
    pats = ['*Montserrat-ExtraBold.ttf', '*Montserrat-Bold.ttf', '*DejaVuSans-Bold.ttf'] if bold else ['*Montserrat-Medium.ttf', '*Montserrat-Regular.ttf', '*DejaVuSans.ttf']
    for pat in pats:
        hits = glob.glob('/usr/share/fonts/**/' + pat, recursive=True)
        if hits:
            return ImageFont.truetype(hits[0], size)
    return ImageFont.load_default()

F_TITLE, F_TAG, F_CARD, F_CAP, F_SRC = font(True, 86), font(True, 30), font(True, 40), font(False, 44), font(False, 24)

def wrap(draw, text, f, width):
    words, lines, cur = text.split(), [], ''
    for w_ in words:
        t = (cur + ' ' + w_).strip()
        if draw.textlength(t, font=f) <= width:
            cur = t
        else:
            lines.append(cur); cur = w_
    if cur: lines.append(cur)
    return lines

def overlay(sec, n_cards, caption, idx, total):
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    x = 110
    # tag pill
    tw = d.textlength(sec['tag'], font=F_TAG)
    d.rounded_rectangle([x, 90, x + tw + 44, 146], 14, fill=ACCENT + (255,))
    d.text((x + 22, 102), sec['tag'], font=F_TAG, fill=(20, 20, 20, 255))
    y = 178
    for ln in wrap(d, sec['title'], F_TITLE, 900):
        d.text((x + 3, y + 4), ln, font=F_TITLE, fill=(0, 0, 0, 160))
        d.text((x, y), ln, font=F_TITLE, fill=(255, 255, 255, 255)); y += 100
    y += 30
    for c in sec['cards'][:n_cards]:
        kind = 'x' if c.startswith('x ') else '+' if c.startswith('+ ') else 'box' if c.startswith('[] ') else None
        text = c.split(' ', 1)[1] if kind else c
        lines = wrap(d, text, F_CARD, 720)
        hgt = 34 + 50 * len(lines)
        d.rounded_rectangle([x, y, x + 860, y + hgt], 22, fill=(12, 14, 20, 205), outline=ACCENT + (255,), width=3)
        tx = x + 34
        if kind:
            cx, cy = x + 46, y + hgt // 2
            if kind == '+': d.line([(cx - 14, cy), (cx - 3, cy + 12), (cx + 16, cy - 14)], fill=(70, 220, 120, 255), width=8)
            if kind == 'x': d.line([(cx - 13, cy - 13), (cx + 13, cy + 13)], fill=(255, 80, 90, 255), width=8); d.line([(cx - 13, cy + 13), (cx + 13, cy - 13)], fill=(255, 80, 90, 255), width=8)
            if kind == 'box': d.rounded_rectangle([cx - 15, cy - 15, cx + 15, cy + 15], 5, outline=(255, 255, 255, 255), width=5)
            tx = x + 86
        for i, ln in enumerate(lines):
            d.text((tx, y + 17 + 50 * i), ln, font=F_CARD, fill=(255, 255, 255, 255))
        y += hgt + 18
    # caption band
    if caption:
        cl = wrap(d, caption, F_CAP, 1500)[-3:]
        bh = 30 + 56 * len(cl)
        top = H - 70 - bh
        d.rounded_rectangle([(W - 1620) // 2, top, (W + 1620) // 2, top + bh], 20, fill=(0, 0, 0, 170))
        for i, ln in enumerate(cl):
            lw = d.textlength(ln, font=F_CAP)
            d.text(((W - lw) // 2, top + 15 + 56 * i), ln, font=F_CAP, fill=(255, 255, 255, 255))
    if sec.get('source'):
        s = 'Source: ' + sec['source']; sw = d.textlength(s, font=F_SRC)
        d.text((W - sw - 40, 40), s, font=F_SRC, fill=(255, 255, 255, 200))
    # progress
    d.rectangle([0, H - 14, W, H], fill=(255, 255, 255, 50))
    d.rectangle([0, H - 14, int(W * idx / total), H], fill=ACCENT + (255,))
    a = np.array(im)
    rgb = a[:, :, :3].astype(np.float32); al = a[:, :, 3:4].astype(np.float32) / 255.0
    return rgb * al, 1.0 - al

def main(path):
    story = json.loads(Path(path).read_text())
    gen = ROOT / 'public' / 'gen' / story['id']; gen.mkdir(parents=True, exist_ok=True)
    from gen_story_assets import make_image, make_voice
    # 1. assets
    timeline, parts, t = [], [], 0.0
    params = None
    for si, sec in enumerate(story['sections']):
        img = gen / f'sec{si}.jpg'
        if not img.exists():
            make_image(sec['image'], img, '16:9', story['imageSuffix'])
        starts = []
        for li, line in enumerate(sec['lines']):
            wav = gen / f'sec{si}_l{li}.wav'
            dur = make_voice(line, story['voice'], story['voiceStyle'], wav) if not wav.exists() else None
            with wave.open(str(wav)) as w:
                params = params or w.getparams(); frames = w.readframes(w.getnframes()); dur = w.getnframes() / w.getframerate()
            starts.append((t, t + dur, line)); parts.append((t, frames)); t += dur + LINE_GAP
        timeline.append({'sec': sec, 'img': img, 'lines': starts, 'start': starts[0][0] - (0 if si == 0 else SEC_GAP / 2), 'end': t + SEC_GAP / 2 - LINE_GAP})
        t += SEC_GAP - LINE_GAP
        print(f'section {si + 1}: ends {t:.1f}s', flush=True)
    total = t + 1.0
    # 2. voice track
    rate, sw, ch = params.framerate, params.sampwidth, params.nchannels
    buf = bytearray(int(total * rate) * sw * ch)
    for st, fr in parts:
        o = int(st * rate) * sw * ch; buf[o:o + len(fr)] = fr
    with wave.open(str(gen / 'voice.wav'), 'wb') as w:
        w.setparams(params); w.writeframes(bytes(buf))
    # 3. frames
    out = ROOT / 'out'; out.mkdir(exist_ok=True)
    silent = out / 'silent.mp4'
    ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                           '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', str(silent)], stdin=subprocess.PIPE)
    nframes = int(total * FPS)
    cache, bgs = {}, {}
    grad = np.linspace(0.82, 0.18, W, dtype=np.float32)[None, :, None]
    grad = np.clip(grad * 1.3, 0.15, 0.85)
    for f in range(nframes):
        ts = f / FPS
        si = max(i for i, s in enumerate(timeline) if s['start'] <= ts or i == 0)
        s = timeline[si]
        if si not in bgs:
            im = cv2.cvtColor(cv2.imread(str(s['img'])), cv2.COLOR_BGR2RGB)
            im = cv2.resize(im, (int(W * 1.18), int(H * 1.18)), interpolation=cv2.INTER_AREA)
            bgs = {si: im}
        src = bgs[si]
        p = min(1.0, max(0.0, (ts - s['start']) / max(1.0, s['end'] - s['start'])))
        z = 1.0 + 0.12 * p
        cw, chh = W * 1.18 / z, H * 1.18 / z
        sx, sy = (src.shape[1] - cw) / 2 + 30 * (p - 0.5), (src.shape[0] - chh) / 2
        M = np.array([[W / cw, 0, -sx * W / cw], [0, H / chh, -sy * H / chh]], dtype=np.float32)
        bg = cv2.warpAffine(src, M, (W, H), flags=cv2.INTER_LINEAR).astype(np.float32)
        bg *= (1.0 - grad * 0.75)
        li = max([i for i, (a, b, _) in enumerate(s['lines']) if a <= ts] or [0])
        a, b, cap = s['lines'][li]
        if ts > b + 0.25: cap = None if li == len(s['lines']) - 1 and ts > b + 0.6 else cap
        ncards = min(len(s['sec']['cards']), max(1, round((li + 1) * len(s['sec']['cards']) / len(s['lines']))))
        key = (si, ncards, cap)
        if key not in cache:
            if len(cache) > 6: cache.clear()
            cache[key] = overlay(s['sec'], ncards, cap, si + p, len(timeline))
        pre, inv = cache[key]
        fr = bg * inv + pre
        # fade at section edges
        edge = min(ts - s['start'], s['end'] - ts) if si > 0 else s['end'] - ts
        if edge < 0.35: fr *= max(0.0, edge / 0.35)
        ff.stdin.write(np.clip(fr, 0, 255).astype(np.uint8).tobytes())
        if f % 900 == 0: print(f'  frame {f}/{nframes}', flush=True)
    ff.stdin.close(); ff.wait()
    # 4. mix: voice + quiet looped music
    final = out / f"{story['id']}.mp4"
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(silent), '-i', str(gen / 'voice.wav'), '-stream_loop', '-1', '-i', story['music'],
                    '-filter_complex', f"[2:a]volume=0.07,afade=t=out:st={total - 3:.2f}:d=3[m];[1:a][m]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-15:TP=-1.5[a]",
                    '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-shortest', str(final)], check=True)
    # thumbnail
    th = Image.open(timeline[0]['img']).convert('RGB').resize((1280, 720))
    d = ImageDraw.Draw(th); ft = font(True, 120)
    d.rectangle([0, 0, 760, 720], fill=(0, 0, 0)); 
    d.text((50, 120), 'BOARDS', font=ft, fill=(255, 255, 255)); d.text((50, 260), 'IN 40', font=ft, fill=ACCENT); d.text((50, 400), 'DAYS?', font=ft, fill=(255, 255, 255))
    d.text((52, 560), 'The exact plan', font=font(True, 56), fill=(255, 255, 255))
    th.save(out / f"{story['id']}-thumb.jpg", quality=90)
    print(f'Done: {final} ({total:.1f}s)', flush=True)

if __name__ == '__main__':
    main(sys.argv[1])
