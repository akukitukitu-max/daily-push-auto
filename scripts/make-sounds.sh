#!/usr/bin/env bash
# Generates the original, copyright-free tick, ding and whoosh sounds used by the template.
set -e
cd "$(dirname "$0")/.."
mkdir -p public
ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=1200:duration=0.06" -af "afade=t=out:st=0.03:d=0.03,volume=0.6" public/tick.wav
ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=880:duration=0.35" -f lavfi -i "sine=frequency=1320:duration=0.35" -filter_complex "[0][1]amix=inputs=2,afade=t=out:st=0.1:d=0.25,volume=1.2" public/ding.wav
ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=520:duration=0.25" -af "afade=t=out:st=0.05:d=0.2,volume=0.8" public/whoosh.wav
echo "Sounds ready"
# Premium set
ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=55:duration=0.12" -f lavfi -i "anullsrc=r=44100:cl=mono:d=0.1" -f lavfi -i "sine=frequency=48:duration=0.16" -filter_complex "[0]afade=t=out:st=0.04:d=0.08,volume=3[a];[2]afade=t=out:st=0.05:d=0.11,volume=2.6[c];[a][1][c]concat=n=3:v=0:a=1,lowpass=f=180" public/heartbeat.wav
ffmpeg -loglevel error -y -f lavfi -i "aevalsrc='0.35*sin(2*PI*(200*t+700*t*t))*(t/1.4)':d=1.4:s=44100" -af "afade=t=out:st=1.25:d=0.15" public/riser.wav
ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=42:duration=0.9" -f lavfi -i "anoisesrc=d=0.25:c=pink:a=0.5" -filter_complex "[0]afade=t=out:st=0.05:d=0.85,volume=4[a];[1]afade=t=out:st=0.02:d=0.23,lowpass=f=1200[b];[a][b]amix=inputs=2:normalize=0,alimiter" public/impact.wav
ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=1568:duration=0.5" -f lavfi -i "sine=frequency=2093:duration=0.5" -f lavfi -i "sine=frequency=2637:duration=0.6" -filter_complex "[0]adelay=0[a];[1]adelay=70[b];[2]adelay=140[c];[a][b][c]amix=inputs=3:normalize=0,volume=0.5,afade=t=out:st=0.2:d=0.5,aecho=0.6:0.5:60:0.3" public/sparkle.wav
ffmpeg -loglevel error -y -f lavfi -i "aevalsrc='0.12*sin(2*PI*55*t)+0.08*sin(2*PI*82.4*t)+0.06*sin(2*PI*110*t)*(0.6+0.4*sin(2*PI*0.25*t))':d=40:s=44100" -af "lowpass=f=600,afade=t=in:d=1.5,afade=t=out:st=37:d=3" public/drone.wav
echo "Premium sounds ready"
