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

async def synth(text: str, mp3: str, voice: str, rate: str, pitch: str = '+0Hz'):
    """U8/C8 (frame-quality audit) — synthesise AND capture the REAL word
    boundaries. edge-tts streams WordBoundary metadata (100-ns tick offsets);
    the old path discarded it and est_words() distributed word durations
    proportionally to word length, so the karaoke sweep and the viseme mouth
    drifted off the actual voice on long words. With real boundaries the
    sweep and mouth track the measured speech — the cheapest premium-feel
    upgrade in the repo, zero new dependencies. Returns the word list; the
    caller falls back to est_words() if the stream yields no boundaries
    (offline/legacy edge-tts versions)."""
    import edge_tts
    # U4b (review fix) — edge-tts >= 7 defaults to SentenceBoundary, which
    # ships NO word boundaries: the karaoke sweep and viseme mouth fell back
    # to length-proportional estimates (report D2). Requesting WordBoundary
    # restores the real measured word timings (the "cheapest premium-feel
    # upgrade in the repo", zero new dependencies).
    # SD-3 (premium review) — the voStyle also shapes PITCH (reveal sits
    # slightly lower/slower and reads as weight; urgent lifts). edge-tts
    # accepts '+XHz'/'-XHz' strings; if the installed version rejects the
    # kwarg we fall back to rate-only shaping instead of failing the run.
    try:
        cm = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch, boundary='WordBoundary')
    except TypeError:
        cm = edge_tts.Communicate(text, voice, rate=rate, boundary='WordBoundary')
    words = []
    audio = bytearray()
    async for chunk in cm.stream():
        if chunk["type"] == "audio":
            audio.extend(chunk["data"])
        elif chunk["type"] == "WordBoundary":
            words.append({
                't': round(chunk["offset"] / 1e4),      # 100-ns ticks -> ms
                'd': round(chunk["duration"] / 1e4),
                'w': chunk["text"],
            })
    if audio:
        with open(mp3, 'wb') as f:
            f.write(bytes(audio))
    else:
        await cm.save(mp3)  # legacy fallback: save() re-runs the synth
    return words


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
# SD-3 (premium review) — per-style pitch shaping (Hz): reveal drops the
# floor for weight, urgent lifts, calm eases down. Zero on failure (the
# synth() fallback keeps rate-only shaping).
VO_STYLE_PITCH = {
    'neutral': '+0Hz',
    'calm': '-2Hz',
    'urgent': '+4Hz',
    'reveal': '-6Hz',
    'quote': '-2Hz',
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
    # F-04 — per-clip WordBoundary sidecars: the real word timings captured at
    # synth time are persisted to tts/meta/<key>.json and reloaded for cached
    # clips. The old path recomputed proportional est_words for every cached
    # mp3, so the karaoke sweep and the viseme mouth drifted off the actual
    # voice on every re-run of this tool.
    meta_dir = os.path.join(args.out, 'meta')
    os.makedirs(meta_dir, exist_ok=True)
    lines = {}
    for item in sentences:
        key, text = item['key'], item['text']
        mp3 = os.path.join(args.out, f'{key}.mp3')
        meta = os.path.join(meta_dir, f'{key}.json')
        # U-09 — the beat's voStyle shifts the rate (base rate + delta)
        style = VO_STYLE_DELTAS.get(item.get('voStyle', 'neutral'), 0)
        rate = f'{int(args.rate.rstrip("%")) + style}%'
        real_words = None
        if not os.path.exists(mp3):
            real_words = asyncio.run(synth(text, mp3, args.voice, rate, VO_STYLE_PITCH.get(item.get('voStyle', 'neutral'), '+0Hz')))
            if real_words:
                json.dump(real_words, open(meta, 'w'))
        dur = float(subprocess.check_output(['ffprobe', '-v', 'quiet', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp3]).decode().strip()) * 1000.0
        # U8/C8 — real WordBoundary timings when the synth produced them
        # (fresh renders AND cached clips via the sidecar); legacy falls-backs
        # keep est_words.
        if not real_words and os.path.exists(meta):
            try:
                loaded = json.load(open(meta))
                # accept BOTH sidecar shapes: a bare word list (written here on
                # fresh synth) or a full {key, durationMs, words} line object
                # (written by parallel TTS drivers sharing the cache)
                if isinstance(loaded, dict) and isinstance(loaded.get('words'), list):
                    real_words = loaded['words']
                elif isinstance(loaded, list):
                    real_words = loaded
            except Exception:
                real_words = None
        if real_words and len(real_words) > 0:
            words = real_words
        else:
            words = est_words(text, dur)
        lines[key] = {'key': key, 'durationMs': round(dur), 'words': words}
        print(f'{key}: {dur:.0f} ms')
    json.dump({'lines': lines}, open(args.manifest, 'w'), indent=1)
    print(f'manifest → {args.manifest} ({len(lines)} lines)')

if __name__ == '__main__':
    main()
