"""Quality check: fails if any frame of a video is corrupted (the renderer
glitch that repeats the top strip of the screen down the frame) or if the
audio is far from Shorts loudness. Usage: python3 scripts/check-frames.py out/*.mp4"""
import re, subprocess, sys
import numpy as np

W, H = 108, 192
failed = False
for path in sys.argv[1:]:
    if path.endswith('.raw.mp4'):
        continue
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-vf', f'scale={W}:{H}',
                          '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], capture_output=True, check=True).stdout
    frames = np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(int)
    bad = [i for i, f in enumerate(frames)
           if f.mean() > 14 and f[38:76].std() > 12 and np.abs(f[0:38] - f[38:76]).mean() < 2 and np.abs(f[38:76] - f[76:114]).mean() < 2]
    vol = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-af', 'volumedetect', '-f', 'null', '-'],
                         capture_output=True, text=True).stderr
    mean = float(re.search(r'mean_volume: (-?[\d.]+)', vol).group(1))
    ok = not bad and -21 <= mean <= -10  # mean dB, not LUFS: speech with pauses reads lower
    failed |= not ok
    print(f"{'OK  ' if ok else 'FAIL'} {path}: {len(frames)} frames, {len(bad)} corrupted, audio {mean} dB")
sys.exit(1 if failed else 0)
