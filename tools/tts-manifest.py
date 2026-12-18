#!/usr/bin/env python3
"""[REVIEW FIX F-02/F-09/U1] TTS manifest — the timing source of truth.

Synthesizes the film's narration with edge-tts (one clip per sentence, keys
`<chapter>-<beat>-<sentence>` exactly as buildTimeline consumes), measures
each clip's real duration with ffprobe, estimates word clocks proportionally,
and writes manifest.json. Restores the missing piece of the pipeline: without
this manifest the timeline falls back to per-word estimates and the film
times to ~1.3 minutes instead of ~23.

Usage (Kaggle):
    pip install edge-tts
    python tools/tts-manifest.py [--voice en-US-AndrewMultilingualNeural]

The voice is pinned and printed into the manifest; change it with --voice.
"""
import argparse
import asyncio
import json
import os
import subprocess
import sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BUILD = os.path.join(REPO, ".qa-build")
TTS_DIR = os.path.join(REPO, "tts")
MANIFEST = os.path.join(REPO, "manifest.json")
CONC = 6

def est_words(text):
    words = text.split()
    t = 0.0
    out = []
    for w in words:
        d = min(680.0, 170 + len("".join(c for c in w if c.isalnum())) * 55)
        out.append({"t": t, "d": d, "w": w})
        t += d + 15
    return out

def sentence_list():
    from node_bridge import require  # noqa  (set up below)

async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--voice", default="en-US-AndrewMultilingualNeural")
    ap.add_argument("--rate", default="-4%")
    args = ap.parse_args()

    import edge_tts  # pip install edge-tts

    # sentences come from the SAME splitSentences the timeline uses, via a
    # tiny node bridge into the compiled engine
    js = (
        "const {SCRIPT}=require('%s/script-data.js');"
        "const {splitSentences}=require('%s/easing.js');"
        "const out=[];SCRIPT.forEach((c,ci)=>c.beats.forEach((b,bi)=>{"
        "if(!b.vo.trim())return;splitSentences(b.vo).forEach((t,si)=>"
        "out.push({key:ci+'-'+bi+'-'+si,text:t}));}));"
        "console.log(JSON.stringify(out));"
    ) % (BUILD, BUILD)
    items = json.loads(subprocess.check_output(["node", "-e", js]).decode())

    os.makedirs(TTS_DIR, exist_ok=True)
    todo = [i for i in items if not os.path.exists(os.path.join(TTS_DIR, i["key"] + ".mp3"))]
    print(f"tts-manifest: {len(items)} sentences ({len(todo)} to synthesize), voice {args.voice} rate {args.rate}")

    sem = asyncio.Semaphore(CONC)

    async def synth_one(item):
        dest = os.path.join(TTS_DIR, item["key"] + ".mp3")
        if os.path.exists(dest) and os.path.getsize(dest) > 1000:
            return None
        async with sem:
            for attempt in range(3):
                try:
                    com = edge_tts.Communicate(item["text"], args.voice, rate=args.rate)
                    await com.save(dest + ".part")
                    os.replace(dest + ".part", dest)
                    return None
                except Exception:
                    if attempt == 2:
                        return item["key"]
                    await asyncio.sleep(2 * (attempt + 1))
        return None

    fails = [f for f in await asyncio.gather(*[synth_one(i) for i in items]) if f]
    if fails:
        print("FAILED clips (rerun to retry):", fails[:12])
        sys.exit(1)

    lines = {}
    for item in items:
        mp3 = os.path.join(TTS_DIR, item["key"] + ".mp3")
        dur = float(subprocess.check_output(["ffprobe", "-v", "error",
            "-show_entries", "format=duration", "-of", "csv=p=0", mp3]).decode().strip())
        durMs = round(dur * 1000)
        est = est_words(item["text"])
        sumEst = max(1.0, est[-1]["t"] + est[-1]["d"]) if est else 1.0
        k = durMs / sumEst
        words = [{"t": round(w["t"] * k), "d": max(40, round(w["d"] * k)), "w": w["w"]} for w in est]
        lines[item["key"]] = {"key": item["key"], "durationMs": durMs, "words": words}
    json.dump({"voice": args.voice, "rate": args.rate, "lines": lines}, open(MANIFEST, "w"))
    total = sum(v["durationMs"] for v in lines.values())
    print(f"tts-manifest: wrote {len(lines)} lines, total speech {total/60000:.2f} min -> {MANIFEST}")

if __name__ == "__main__":
    asyncio.run(main())
