#!/usr/bin/env python3
"""[D3/K5 fix — REAL WORD CLOCKS + PER-STYLE PROSODY]

Synthesizes the film's narration with edge-tts (one clip per sentence, keys
`<chapter>-<beat>-<sentence>` exactly as buildTimeline consumes) and writes
manifest.json.

Two upgrades over the proportional-estimate version:

1. D3 — REAL WORD BOUNDARIES. edge-tts streams WordBoundary events with the
   true offset/duration of every spoken word; the manifest now carries those
   instead of length-scaled estimates, so reveal punches, data pings and the
   viseme mouth land ON the spoken digit (the review measured ±300 ms drift
   with the estimate path). Falls back to the estimate when a clip returns
   no boundaries.
2. K5 — PER-STYLE PROSODY. The script's voStyle now directs the voice:
   reveal lines slow to −8% with a −3 Hz pitch settle, urgent lines tighten
   to −1% and drop −6 Hz, quote lines −6%/−4 Hz — the three emotional peaks
   stop reading as statistics (the review's flat-delivery finding). The body
   of the film keeps the pinned −4% narrator.

Usage (Kaggle):
    pip install edge-tts
    python tools/tts-manifest.py [--voice en-US-AndrewMultilingualNeural]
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

# [K5 fix] voStyle → prosody map (rate/pitch per the script's own register)
STYLE_PROSODY = {
    "calm":    {"rate": "-4%", "pitch": "+0Hz"},
    "neutral": {"rate": "-4%", "pitch": "+0Hz"},
    "urgent":  {"rate": "-1%", "pitch": "-6Hz"},
    "reveal":  {"rate": "-8%", "pitch": "-3Hz"},
    "quote":   {"rate": "-6%", "pitch": "-4Hz"},
}


def est_words(text):
    words = text.split()
    t = 0.0
    out = []
    for w in words:
        d = min(680.0, 170 + len("".join(c for c in w if c.isalnum())) * 55)
        out.append({"t": t, "d": d, "w": w})
        t += d + 15
    return out


def sentence_items():
    """Sentences + their beat style come from the SAME splitSentences the
    timeline uses, via the tiny node bridge into the compiled engine."""
    js = (
        "const {SCRIPT}=require('%s/script-data.js');"
        "const {splitSentences}=require('%s/easing.js');"
        "const out=[];SCRIPT.forEach((c,ci)=>c.beats.forEach((b,bi)=>{"
        "if(!b.vo.trim())return;splitSentences(b.vo).forEach((t,si)=>"
        "out.push({key:ci+'-'+bi+'-'+si,text:t,style:b.voStyle||'neutral'}));}));"
        "console.log(JSON.stringify(out));"
    ) % (BUILD, BUILD)
    return json.loads(subprocess.check_output(["node", "-e", js]).decode())


async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--voice", default="en-US-AndrewMultilingualNeural")
    ap.add_argument("--rate", default="-4%")
    args = ap.parse_args()

    import edge_tts  # pip install edge-tts

    items = sentence_items()

    os.makedirs(TTS_DIR, exist_ok=True)
    todo = [i for i in items if not os.path.exists(os.path.join(TTS_DIR, i["key"] + ".mp3"))]
    styles = {}
    for i in items:
        styles.setdefault(i["style"], 0)
        styles[i["style"]] += 1
    print(f"tts-manifest: {len(items)} sentences ({len(todo)} to synthesize), voice {args.voice} base rate {args.rate}")
    print(f"tts-manifest: style mix {styles}")

    sem = asyncio.Semaphore(CONC)
    BOUNDS = {}

    async def synth_one(item):
        dest = os.path.join(TTS_DIR, item["key"] + ".mp3")
        if os.path.exists(dest) and os.path.getsize(dest) > 1000:
            return None
        pros = STYLE_PROSODY.get(item["style"], STYLE_PROSODY["neutral"])
        pros = dict(pros)
        # [K5] the beat style sets the delivery; --rate stays the global base
        # for neutral/calm, and styles bias around it.
        if pros["rate"] == "-4%":
            pros["rate"] = args.rate
        async with sem:
            for attempt in range(3):
                try:
                    com = edge_tts.Communicate(
                        item["text"], args.voice,
                        rate=pros["rate"], pitch=pros["pitch"],
                        boundary="WordBoundary")  # [D3] stream word clocks, not just sentence spans
                    bounds = []
                    with open(dest + ".part", "wb") as f:
                        async for chunk in com.stream():
                            if chunk["type"] == "audio":
                                f.write(chunk["data"])
                            elif chunk["type"] in ("WordBoundary", "SentenceBoundary"):
                                bounds.append({
                                    "t": chunk["offset"] / 1e4,      # 100ns ticks → ms
                                    "d": chunk["duration"] / 1e4,
                                    "w": chunk["text"],
                                })
                    os.replace(dest + ".part", dest)
                    if bounds:
                        BOUNDS[item["key"]] = bounds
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
    real = 0
    for item in items:
        mp3 = os.path.join(TTS_DIR, item["key"] + ".mp3")
        dur = float(subprocess.check_output(["ffprobe", "-v", "error",
            "-show_entries", "format=duration", "-of", "csv=p=0", mp3]).decode().strip())
        durMs = round(dur * 1000)
        bounds = BOUNDS.get(item["key"])
        if bounds:
            # [D3] real word clocks, clamped inside the measured clip duration
            words = [{"t": max(0, min(durMs - 40, round(b["t"]))),
                      "d": max(40, min(durMs - max(0, min(durMs - 40, round(b["t"]))), round(b["d"]))),
                      "w": b["w"]} for b in bounds]
            real += 1
        else:
            est = est_words(item["text"])
            sumEst = max(1.0, est[-1]["t"] + est[-1]["d"]) if est else 1.0
            k = durMs / sumEst
            words = [{"t": round(w["t"] * k), "d": max(40, round(w["d"] * k)), "w": w["w"]} for w in est]
        lines[item["key"]] = {"key": item["key"], "durationMs": durMs, "words": words, "style": item["style"]}
    json.dump({"voice": args.voice, "rate": args.rate, "lines": lines}, open(MANIFEST, "w"))
    total = sum(v["durationMs"] for v in lines.values())
    print(f"tts-manifest: wrote {len(lines)} lines ({real} with real word boundaries), total speech {total/60000:.2f} min -> {MANIFEST}")


if __name__ == "__main__":
    asyncio.run(main())
