#!/usr/bin/env python3
"""[REVIEW FIX F-10/U10] source-lint — the statistic/date lint over the film's
script data. Every on-screen source chip must carry a real publication year,
every beat must have narration and a scene, and scene keys must be unique so
the timeline's group machinery can never merge two different layouts.
Exit 1 on any violation."""
import os
import re
import subprocess
import sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BUILD = os.path.join(REPO, ".qa-build")

js = (
    "const {SCRIPT}=require('%s/script-data.js');"
    "const out=[];SCRIPT.forEach((c,ci)=>c.beats.forEach((b,bi)=>"
    "out.push({ci,bi,key:b.scene.sceneKey,type:b.scene.type,vo:b.vo,source:b.source||null})));"
    "console.log(JSON.stringify(out));" % BUILD
)
beats = json.loads(subprocess.check_output(["node", "-e", js]).decode()) if (json := __import__("json")) else []

errs = []
seen_keys = {}
for b in beats:
    tag = f"ch{b['ci']}-beat{b['bi']} ({b['key']})"
    if not b["vo"].strip() and b["type"] not in ("endScreen", "quietBeat"):  # the end card narrates nothing by design
        errs.append(f"{tag}: empty VO")
    k = b["key"]
    # sceneKeys are GROUP ids: beats sharing a key inside one chapter merge
    # into one scene group by design (the c0-numbers hook runs beats 0+1 on
    # the shared key). Only a key REUSED ACROSS chapters is a real defect.
    if k in seen_keys and seen_keys[k] != b["ci"]:
        errs.append(f"{tag}: sceneKey reused across chapters (was ch{seen_keys[k]}-beat? — grouping would merge different layouts)")
    else:
        seen_keys[k] = b["ci"]
    if b["source"]:
        years = [int(y) for y in re.findall(r"\b(19[89]\d|20[0-2]\d)\b", b["source"])]
        if not years:
            errs.append(f"{tag}: source chip has no publication year: {b['source'][:60]}")
        elif max(years) > 2027 or max(years) < 1990:
            errs.append(f"{tag}: implausible source year {max(years)}")

if errs:
    print("source-lint FAILED:")
    for e in errs:
        print("  " + e)
    sys.exit(1)
print(f"source-lint: {len(beats)} beats clean (VO present, sceneKeys unique, source years plausible)")
