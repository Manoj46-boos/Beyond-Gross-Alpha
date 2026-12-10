#!/usr/bin/env python3
"""U12 — Kaggle TTS stage (no browser): edge-tts per sentence + ffprobe
durations + proportional word timings → manifest.json (the exact shape
buildTimeline consumes: lines['{ci}-{bi}-{si}'] = {key, durationMs, words}).

Usage (Kaggle):  python tools/tts-manifest.py --voice en-US-AndrewMultilingualNeural
Requires: pip install edge-tts  (free, no keys)   + ffmpeg/ffprobe on PATH.
"""
import argparse, asyncio, json, os, re, subprocess, sys

VOICES = {
    'host': 'en-US-AndrewMultilingualNeural',
}

def sentence_split(text: str):
    # mirrors easing.ts splitSentences closely enough for timing
    parts = re.split(r'(?<=[.!?])\s+', text.strip())
    return [p for p in parts if p]

def est_words(text: str, dur_ms: float):
    words = text.split()
    if not words:
        return []
    # weight by word length so the karaoke sweep tracks real speech
    weights = [max(2, len(re.sub(r'[^A-Za-z0-9$%.,-]', '', w))) for w in words]
    total = sum(weights)
    t, out = 0.0, []
    for w, k in zip(words, weights):
        d = dur_ms * k / total
        out.append({'t': round(t), 'd': round(d), 'w': w})
        t += d + 15
        if t + d > dur_ms:
            t = max(0.0, dur_ms - d - 15)
    return out

async def synth(text: str, mp3: str, voice: str, rate: str):
    import edge_tts
    cm = edge_tts.Communicate(text, voice, rate=rate)
    await cm.save(mp3)


# U-09 (frame-review P2.7) — the studio pipeline directs each beat's VO
# (VO_STYLE_DELTAS in pipeline.ts) but the Kaggle path ignored it: every
# sentence read at one flat rate on long holds. The beat's voStyle now
# rides the script dump and shifts the per-sentence rate. Pitch deltas are
# intentionally NOT ported: edge-tts pitch strings vary across versions and
# the rate carries the direction (design choice, documented).
VO_STYLE_DELTAS = {
    'neutral': 0,
    'calm': -6,
    'urgent': 6,
    'reveal': -10,
    'quote': -2,
}

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--voice', default=VOICES['host'])
    ap.add_argument('--rate', default='-8%')  # calm explainer pace
    ap.add_argument('--out', default='tts')
    ap.add_argument('--manifest', default='manifest.json')
    args = ap.parse_args()
    os.makedirs(args.out, exist_ok=True)

    sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '.qa-build'))
    # read SCRIPT straight from the compiled engine (node JSON dump preferred)
    script_json = os.path.join(args.out, 'script.json')
    if not os.path.exists(script_json):
        subprocess.check_call([
            'node', '-e',
            "const {SCRIPT}=require('./.qa-build/script-data.js');const {splitSentences}=require('./.qa-build/easing.js');"
            "const out=[];SCRIPT.forEach((c,ci)=>c.beats.forEach((b,bi)=>{if(!b.vo.trim())return;"
            "splitSentences(b.vo).forEach((s,si)=>out.push({key:`${ci}-${bi}-${si}`,text:s,voStyle:b.voStyle||'neutral'}));}));"
            "console.log(JSON.stringify(out));"
        ], stdout=open(script_json, 'w'))
    sentences = json.load(open(script_json))
    lines = {}
    for item in sentences:
        key, text = item['key'], item['text']
        mp3 = os.path.join(args.out, f'{key}.mp3')
        # U-09 — the beat's voStyle shifts the rate (base rate + delta)
        style = VO_STYLE_DELTAS.get(item.get('voStyle', 'neutral'), 0)
        rate = f'{int(args.rate.rstrip("%")) + style}%'
        if not os.path.exists(mp3):
            asyncio.run(synth(text, mp3, args.voice, rate))
        dur = float(subprocess.check_output(['ffprobe', '-v', 'quiet', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp3]).decode().strip()) * 1000.0
        lines[key] = {'key': key, 'durationMs': round(dur), 'words': est_words(text, dur)}
        print(f'{key}: {dur:.0f} ms')
    json.dump({'lines': lines}, open(args.manifest, 'w'), indent=1)
    print(f'manifest → {args.manifest} ({len(lines)} lines)')

if __name__ == '__main__':
    main()
