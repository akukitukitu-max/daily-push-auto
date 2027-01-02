"""One music-led 'vibe' Reel: Gemini picture -> Gemini video clip -> one line of text.
Usage: python3 scripts/gen_vibe.py vibe/<id>.json. Writes out/<id>.mp4 (soft music, preview)
and out/<id>-nomusic.mp4 (for posting with a trending sound on Instagram)."""
import json, subprocess, sys, glob
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'scripts'))
from gen_story_assets import make_image
from gen_video_clips import make_clip

s = json.loads(Path(sys.argv[1]).read_text())
gen = ROOT / 'public' / 'gen' / s['id']; gen.mkdir(parents=True, exist_ok=True)
out = ROOT / 'out'; out.mkdir(exist_ok=True)
img, clip = gen / 'frame.jpg', gen / 'clip.mp4'
make_image(s['image'], img, '9:16', s['imageSuffix'])
if not make_clip(img, s['video'], s['seconds'], clip, s.get('resolution', '720p')):
    sys.exit('Clip was refused')
font = (glob.glob('/usr/share/fonts/**/Montserrat-ExtraBold.ttf', recursive=True) or glob.glob('/usr/share/fonts/**/DejaVuSans-Bold.ttf', recursive=True))[0]
(gen / 'text.txt').write_text(s['text'])
(gen / 'tag.txt').write_text(s['tag'])
vf = (f"drawtext=fontfile={font}:textfile={gen/'text.txt'}:fontsize=68:fontcolor=white:line_spacing=14:"
      f"x=(w-text_w)/2:y=h*0.13:shadowcolor=black@0.7:shadowx=3:shadowy=3:box=1:boxcolor=black@0.28:boxborderw=28,"
      f"drawtext=fontfile={font}:textfile={gen/'tag.txt'}:fontsize=30:fontcolor=white@0.8:x=(w-text_w)/2:y=h-140")
nomusic = out / f"{s['id']}-nomusic.mp4"
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(clip), '-vf', vf, '-an', '-c:v', 'libx264', '-crf', '17', '-preset', 'veryfast',
                '-pix_fmt', 'yuv420p', str(nomusic)], check=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(nomusic), '-i', 'public/music/light-1167.mp3', '-filter_complex',
                f"[1:a]volume=0.5,afade=t=in:d=0.5,afade=t=out:st={s['seconds'] - 1.5}:d=1.5[a]", '-map', '0:v', '-map', '[a]',
                '-c:v', 'copy', '-c:a', 'aac', '-shortest', str(out / f"{s['id']}.mp4")], check=True)
print('done')
