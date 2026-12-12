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
ls -la public/sfx public/music
