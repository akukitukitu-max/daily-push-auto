#!/usr/bin/env bash
# Downloads the licensed Mixkit music and sound effects at render time.
# (Mixkit licence: free for commercial use, but raw files must not be
# redistributed, so they are never committed to this public repo.)
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p public/sfx public/music
sfx() { [ -s "public/sfx/$1.mp3" ] || curl -sfL -o "public/sfx/$1.mp3" "https://assets.mixkit.co/active_storage/sfx/$2/$2-preview.mp3"; }
music() { [ -s "public/music/$1.mp3" ] || curl -sfL -o "public/music/$1.mp3" "https://assets.mixkit.co/music/$2/$2.mp3"; }
sfx whoosh 1491; sfx pop 3005; sfx tick 1061; sfx bell 600
sfx impact 2908; sfx complete 2059; sfx bubble 2357
music trap-404 404; music cinematic-188 188; music cinematic-615 615; music cinematic-680 680
music warm-862 862; music light-1167 1167
ls -la public/sfx public/music
# film grain overlay (generated, our own)
mkdir -p public/fx
[ -s public/fx/grain.png ] || { python3 -c "import numpy" 2>/dev/null || pip install --quiet numpy; } && python3 -c "
import numpy as np, zlib, struct
h,w=2432,1592
n=np.random.default_rng(7).normal(128,60,(h,w)).clip(0,255).astype('uint8')
raw=b''.join(b'\x00'+n[r].tobytes() for r in range(h))
c=lambda t,d: struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d)&0xffffffff)
open('public/fx/grain.png','wb').write(b'\x89PNG\r\n\x1a\n'+c(b'IHDR',struct.pack('>IIBBBBB',w,h,8,0,0,0,0))+c(b'IDAT',zlib.compress(raw,6))+c(b'IEND',b''))"
