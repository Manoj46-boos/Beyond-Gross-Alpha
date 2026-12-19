#!/usr/bin/env python3
"""[D3 companion] Capture REAL word clocks for clips whose bounds were lost
(cache-skipped synthesis reports no WordBoundary events) and patch
manifest.json in place. Audio files are kept; where a clip file is broken
(<1KB), it is re-synthesized with the beat's prosody. Retries up to 4x
in-process so one bad network moment cannot discard the whole batch."""
import asyncio, json, os, subprocess, sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BUILD = os.path.join(REPO, ".qa-build")
TTS_DIR = os.path.join(REPO, "tts")
MANIFEST = os.path.join(REPO, "manifest.json")
CONC = 6

STYLE_PROSODY = {
    "calm":    {"rate": "-4%", "pitch": "+0Hz"},
    "neutral": {"rate": "-4%", "pitch": "+0Hz"},
    "urgent":  {"rate": "-1%", "pitch": "-6Hz"},
    "reveal":  {"rate": "-8%", "pitch": "-3Hz"},
    "quote":   {"rate": "-6%", "pitch": "-4Hz"},
}

def sentence_items():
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
    import edge_tts
    items = sentence_items()
    manifest = json.load(open(MANIFEST))
    sem = asyncio.Semaphore(CONC)

    async def one(item, attempt_box):
        dest = os.path.join(TTS_DIR, item["key"] + ".mp3")
        pros = dict(STYLE_PROSODY.get(item["style"], STYLE_PROSODY["neutral"]))
        if pros["rate"] == "-4%":
            pros["rate"] = manifest.get("rate", "-4%")
        async with sem:
            for attempt in range(4):
                try:
                    com = edge_tts.Communicate(item["text"], manifest.get("voice", "en-US-AndrewMultilingualNeural"),
                                               rate=pros["rate"], pitch=pros["pitch"], boundary="WordBoundary")
                    bounds = []
                    save = not (os.path.exists(dest) and os.path.getsize(dest) > 1000)
                    if save:
                        tmp = dest + ".part"
                        with open(tmp, "wb") as f:
                            async for ch in com.stream():
                                if ch["type"] == "audio":
                                    f.write(ch["data"])
                                elif ch["type"] in ("WordBoundary", "SentenceBoundary"):
                                    bounds.append({"t": ch["offset"] / 1e4, "d": ch["duration"] / 1e4, "w": ch["text"]})
                        os.replace(tmp, dest)
                    else:
                        async for ch in com.stream():
                            if ch["type"] in ("WordBoundary", "SentenceBoundary"):
                                bounds.append({"t": ch["offset"] / 1e4, "d": ch["duration"] / 1e4, "w": ch["text"]})
                    if bounds:
                        durMs = manifest["lines"].get(item["key"], {}).get("durationMs") or None
                        if durMs is None:
                            dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries",
                                "format=duration", "-of", "csv=p=0", dest]).decode().strip())
                            durMs = round(dur * 1000)
                        words = []
                        for b in bounds:
                            t = max(0, min(durMs - 40, round(b["t"])))
                            d = max(40, min(durMs - t, round(b["d"])))
                            words.append({"t": t, "d": d, "w": b["w"]})
                        manifest["lines"][item["key"]]["words"] = words
                        attempt_box["real"] += 1
                    return
                except Exception as e:
                    if attempt == 3:
                        attempt_box["fail"].add(item["key"])
                    await asyncio.sleep(1.5 * (attempt + 1))

    box = {"real": 0, "fail": set()}
    await asyncio.gather(*[one(i, box) for i in items])
    json.dump(manifest, open(MANIFEST, "w"))
    print(f"word-clocks: real boundaries on {box['real']}/{len(items)} lines; failed {sorted(box['fail'])[:8]}")
    if box["fail"]:
        sys.exit(1)

asyncio.run(main())
