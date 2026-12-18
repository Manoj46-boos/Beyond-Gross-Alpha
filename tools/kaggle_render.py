#!/usr/bin/env python3
"""U12 — Kaggle orchestrator: TTS → parallel frame chunks → offline mix →
ffmpeg mux → Hugging Face upload. Free tools only; no browser anywhere.

Usage (Kaggle notebook):
    !pip install edge-tts huggingface_hub
    !python tools/kaggle_render.py --hf-repo <user>/<dataset-repo> --workers 4
"""
import argparse, glob, math, os, subprocess, sys, time

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def sh(cmd, **kw):
    print('+', ' '.join(cmd))
    subprocess.check_call(cmd, **kw)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--fps', type=int, default=30)
    ap.add_argument('--scale', type=int, default=1080, choices=[720, 1080])
    ap.add_argument('--workers', type=int, default=4)
    ap.add_argument('--hf-repo', default='')
    ap.add_argument('--hf-token', default=os.environ.get('HF_TOKEN', ''))
    ap.add_argument('--skip-tts', action='store_true')
    args = ap.parse_args()

    os.chdir(REPO)

    # 0) [REVIEW FIX F-10/U1/U10] preflight: verify every tool, engine module
    # and font is present (fails in five seconds with the exact missing list,
    # instead of dying mid-pipeline), and compile the engine to .qa-build.
    sh(['node', 'tools/preflight.mjs'])

    # 1) TTS + manifest (real durations; skipped in QA mode)
    if not args.skip_tts:
        if not glob.glob('tts/*.mp3'):
            sh(['python', 'tools/tts-manifest.py'])
        else:
            sh(['python', 'tools/tts-manifest.py'])  # idempotent — cached

    # 2) total frames: compile once, ask the timeline
    manifest = 'manifest.json' if os.path.exists('manifest.json') else ''
    total = int(subprocess.check_output([
        'node', '-e',
        f"const {{buildTimeline}}=require('./.qa-build/timeline.js');"
        f"const m='{manifest}';"
        "let man={lines:{}};"
        "if(m){man=JSON.parse(require('fs').readFileSync(m,'utf8'));}"
        "else{const {SCRIPT}=require('./.qa-build/script-data.js');const {splitSentences}=require('./.qa-build/easing.js');"
        "const est=(t)=>{const ws=t.split(/\\s+/);let x=0;return ws.map((w)=>{const d=Math.min(680,170+w.replace(/[^A-Za-z0-9$%.,-]/g,'').length*55);const it={t:x,d,w};x+=d+15;return it;});};"
        "SCRIPT.forEach((c,ci)=>c.beats.forEach((b,bi)=>{if(!b.vo.trim())return;splitSentences(b.vo).forEach((s,si)=>{const ws=est(s);man.lines[`${ci}-${bi}-${si}`]={key:'qa',durationMs:ws.length?ws[ws.length-1].t+ws[ws.length-1].d:800,words:ws};});}));}"
        f"console.log(buildTimeline(man,{args.fps}).totalFrames);"
    ]).decode().strip())
    print(f'total frames: {total}')

    # B8 fix (frame-review §A8/P0.3) — the repo's text-collision gate failed on
    # the shipped script (14 violations incl. an off-canvas save asset) while
    # the render path never ran it. The gate now runs BEFORE the multi-hour
    # frame render: a red gate aborts here, not after 7.5 hours of frames.
    # GATE C1 + S3/U2 FIX (BGA visual audit) — the old call passed `--step 5`
    # with no `--segments`, and render-frames.mjs defaulted its segment to
    # '0-10s': the "full sweep" rendered TWO frames of a 23.7-min film and
    # passed (verified as shipped: "wrote 2 frames"). The sweep now spans the
    # REAL timeline duration (one frame every 5s ≈ 285 frames ≈ 4 min on
    # 4 vCPU) — the gate can no longer silently shrink.
    dur_s = int(subprocess.check_output([
        'node', '-e',
        "const {buildTimeline}=require('./.qa-build/timeline.js');"
        f"const m='{manifest}';"
        "let man={lines:{}};"
        "if(m){man=JSON.parse(require('fs').readFileSync(m,'utf8'));}"
        "else{const {SCRIPT}=require('./.qa-build/script-data.js');const {splitSentences}=require('./.qa-build/easing.js');"
        "const est=(t)=>{const ws=t.split(/\\s+/);let x=0;return ws.map((w)=>{const d=Math.min(680,170+w.replace(/[^A-Za-z0-9$%.,-]/g,'').length*55);const it={t:x,d,w};x+=d+15;return it;});};"
        "SCRIPT.forEach((c,ci)=>c.beats.forEach((b,bi)=>{if(!b.vo.trim())return;splitSentences(b.vo).forEach((s,si)=>{const ws=est(s);man.lines[`${ci}-${bi}-${si}`]={key:'qa',durationMs:ws.length?ws[ws.length-1].t+ws[ws.length-1].d:800,words:ws};});}));}"
        "console.log(Math.ceil(buildTimeline(man," + str(args.fps) + ").durationMs/1000));"
    ]).decode().strip())
    sh(['node', 'tools/render-frames.mjs', '--out', 'qa-gate', '--check-text',
        '--segments', f'0-{dur_s}s', '--step', '5'])

    # UP-V7 (visual review Part 4 U7 / AF-26) — GATE COVERAGE: the 5s sweep
    # stepped over both shipped pointer failures (the 357.5-359.5s floor-dip
    # and the 558-560.5s title strike — both lived between samples). The
    # figure-bearing scenes get a 1s-step sweep (~70 extra frames, <1 min on
    # 4 vCPU) where the pointer-contact / rod-tip / figure-clip laws bite at
    # the cadence the failures actually occur at.
    fig_seg = subprocess.check_output([
        'node', '-e',
        "const {buildTimeline}=require('./.qa-build/timeline.js');"
        f"const m='{manifest}';"
        "let man={lines:{}};"
        "if(m){man=JSON.parse(require('fs').readFileSync(m,'utf8'));}"
        "else{const {SCRIPT}=require('./.qa-build/script-data.js');const {splitSentences}=require('./.qa-build/easing.js');"
        "const est=(t)=>{const ws=t.split(/\\s+/);let x=0;return ws.map((w)=>{const d=Math.min(680,170+w.replace(/[^A-Za-z0-9$%.,-]/g,'').length*55);const it={t:x,d,w};x+=d+15;return it;});};"
        "SCRIPT.forEach((c,ci)=>c.beats.forEach((b,bi)=>{if(!b.vo.trim())return;splitSentences(b.vo).forEach((s,si)=>{const ws=est(s);man.lines[`${ci}-${bi}-${si}`]={key:'qa',durationMs:ws.length?ws[ws.length-1].t+ws[ws.length-1].d:800,words:ws};});}));}"
        "const {FIGURE_SCENE_TYPES}=require('./.qa-build/script-data.js');"
        "const tl=buildTimeline(man," + str(args.fps) + ");"
        "const segs=[];let cur=null;"
        "for(const b of tl.beats){const isFig=FIGURE_SCENE_TYPES.has(b.beat.scene.type);"
        "if(isFig){if(cur&&b.startMs-cur[1]<400){cur[1]=b.endMs;}else{if(cur)segs.push(cur);cur=[b.startMs,b.endMs];}}"
        "else if(cur){segs.push(cur);cur=null;}}"
        "if(cur)segs.push(cur);"
        "console.log(segs.map(s=>(s[0]/1000).toFixed(0)+'-'+Math.ceil(s[1]/1000+1)+'s').join(','));"
    ]).decode().strip()
    if fig_seg:
        print(f'figure-scene 1s gate sweep: {fig_seg[:120]}...')
        sh(['node', 'tools/render-frames.mjs', '--out', 'qa-gate-figure', '--check-text',
            '--segments', fig_seg, '--step', '1'])

    # UP-4 — the pacing gate is a CONTRACT, not advice: the QA sweep above
    # already builds the timeline; pacingGateV2's red list (any visual state
    # holding longer than 8s without a per-sentence restage) aborts the render
    # here — before the multi-hour frame pass — instead of shipping as
    # warnings. The report's S-04 fix: the gate's own red list must be empty
    # on the timeline that actually renders.
    gate = subprocess.check_output([
        'node', '-e',
        "const {buildTimeline,pacingGateV2}=require('./.qa-build/timeline.js');"
        f"const m='{manifest}';"
        "let man={lines:{}};"
        "if(m){man=JSON.parse(require('fs').readFileSync(m,'utf8'));}"
        "else{const {SCRIPT}=require('./.qa-build/script-data.js');const {splitSentences}=require('./.qa-build/easing.js');"
        "const est=(t)=>{const ws=t.split(/\\s+/);let x=0;return ws.map((w)=>{const d=Math.min(680,170+w.replace(/[^A-Za-z0-9$%.,-]/g,'').length*55);const it={t:x,d,w};x+=d+15;return it;});};"
        "SCRIPT.forEach((c,ci)=>c.beats.forEach((b,bi)=>{if(!b.vo.trim())return;splitSentences(b.vo).forEach((s,si)=>{const ws=est(s);man.lines[`${ci}-${bi}-${si}`]={key:'qa',durationMs:ws.length?ws[ws.length-1].t+ws[ws.length-1].d:800,words:ws};});}));}"
        "console.log(JSON.stringify(pacingGateV2(buildTimeline(man," + str(args.fps) + "))));"
    ]).decode().strip()
    red = __import__('json').loads(gate)
    if red:
        sys.exit('pacing gate red (UP-4: no hold past 8s without a restage):\n  ' + '\n  '.join(red))
    print('pacing gate green: no hold past 8s without a per-sentence restage')

    # R13/S15 — source-date integrity: every on-screen chip must cite a source
    # dated on or before the build date (the chips are the retention device;
    # a future-dated citation voids the trust it exists to build).
    sh(['python', 'tools/source-lint.py'])

    # R13/S1+S2 — renderer gates BEFORE the multi-hour frame pass: the
    # luminance flash probe (catches the softBloom opaque-flash class, which
    # lasts ~268ms and is invisible to the 5s text sweep) and the alpha
    # hygiene sweep (fails on any e-notation alpha — node-canvas parses those
    # as fully opaque while Chromium parses them as transparent).
    # Q5 (review fix) — the flash gate runs in 2 shards (each ~half the sweep,
    # wall time halved; the 268ms flash class stays sampled: shard stride 2
    # keeps one of every two 200ms samples)
    sh(['node', 'tools/flash-gate.mjs', '--shard=0/2'])
    sh(['node', 'tools/flash-gate.mjs', '--shard=1/2'])
    sh(['node', 'tools/alpha-hygiene.mjs'])

    # 3) parallel chunks (Kaggle: 4 vCPU → 4 workers; each writes its own dir)
    per = math.ceil(total / args.workers)
    procs = []
    for w in range(args.workers):
        lo, hi = w * per, min(total - 1, (w + 1) * per - 1)
        if lo > hi:
            continue
        procs.append(subprocess.Popen([
            'node', 'tools/render-headless.mjs',
            '--from', str(lo), '--to', str(hi), '--fps', str(args.fps),
            '--scale', str(args.scale), '--manifest', manifest or 'none',
            '--out', f'chunks/c{w}',
        ]))
    codes = [p.wait() for p in procs]
    if any(c != 0 for c in codes):
        sys.exit('a render chunk failed')

    # UP-10 (report) — per-chunk determinism check: re-render each chunk's
    # first frame through the QA harness and byte-compare against the chunk's
    # own frame (same pure-function draw). Catches the stale-arc / instance-
    # state class (A8) that once shipped a chunk drawn from another chunk's
    # camera state.
    for w in range(args.workers):
        lo = w * per
        probe_dir = f'chunks/det{w}'
        sh(['node', 'tools/render-headless.mjs',
            '--from', str(lo), '--to', str(lo), '--fps', str(args.fps),
            '--scale', str(args.scale), '--manifest', manifest or 'none',
            '--out', probe_dir])
        a = os.path.join(probe_dir, 'f%06d.jpg' % 0) if os.path.exists(os.path.join(probe_dir, 'f%06d.jpg' % 0)) else os.path.join(probe_dir, 'f000000.jpg')
        b = os.path.join(f'chunks/c{w}', 'f%06d.jpg' % 0) if os.path.exists(os.path.join(f'chunks/c{w}', 'f%06d.jpg' % 0)) else os.path.join(f'chunks/c{w}', 'f000000.jpg')
        import hashlib
        ha = hashlib.sha256(open(a, 'rb').read()).hexdigest()
        hb = hashlib.sha256(open(b, 'rb').read()).hexdigest()
        if ha != hb:
            sys.exit(f'determinism check FAILED: chunk c{w} frame {lo} differs between passes ({ha[:12]} vs {hb[:12]})')
    print('determinism check green: every chunk re-renders bit-identical')

    # 4) offline mix (score + VO, ducked) — mix.wav
    sh(['node', 'tools/offline-mix.mjs', '--manifest', manifest or 'none',
        '--vo', 'tts', '--fps', str(args.fps), '--out', 'mix.wav'])

    # U1 (review Part 3) — AUDIO GATE, render-blocking: the review measured the
    # shipped mix at 10.0% audible coverage (a collapsing reverb + a 24kHz→
    # 48kHz write bug, both fixed in tools/offline-mix.mjs). The bed must
    # cover >=60% of the runtime or the film ships as silence over pictures.
    import wave as _wave
    import numpy as _np
    _wv = _wave.open('mix.wav', 'rb')
    _n, _ch = _wv.getnframes(), _wv.getnchannels()
    _x = _np.frombuffer(_wv.readframes(_n), dtype=_np.int16)[::_ch].astype(_np.float32) / 32768
    _wv.close()
    _w = 24000  # 0.5s windows at 48kHz
    _rms = _np.sqrt((_x[:len(_x) // _w * _w].reshape(-1, _w) ** 2).mean(axis=1))
    _cov = float((_rms > 1e-4).mean())
    if _cov < 0.60:
        sys.exit(f'audio gate FAILED: only {_cov:.0%} of mix.wav is audible — fix tools/offline-mix.mjs')
    print(f'audio gate green: {_cov:.0%} audible coverage')

    # B2 fix (frame-review §A2/P0.1) — the old step fed JPGs to the CONCAT
    # demuxer with `-framerate` (an image2-only option): ffmpeg aborts with
    # "Option framerate not found", and without the flag concat gives each JPG
    # a 1/25s slot (verified: 5 images → 25 frames @25fps), desyncing the film
    # against mix.wav before `-shortest` truncated it. The fix encodes each
    # chunk through the IMAGE2 demuxer (exactly one frame per JPG at the right
    # rate — verified) and concats the ENCODED chunks with the mix. Every
    # worker writes globally-numbered f%06d.jpg, so chunk c{w} starts at
    # frame w*per — hence -start_number.
    per = math.ceil(total / args.workers)
    chunk_mp4s = []
    for w in range(args.workers):
        lo = w * per
        mp4 = f'chunks/c{w}.mp4'
        sh(['ffmpeg', '-y', '-framerate', str(args.fps),
            '-start_number', str(lo),
            '-i', f'chunks/c{w}/f%06d.jpg',
            '-c:v', 'libx264', '-crf', '16', '-preset', 'slow',  # F-58 — CRF 16 kills the navy-gradient banding class (audit C-58)
            '-pix_fmt', 'yuv420p', mp4])
        chunk_mp4s.append(mp4)
    with open('chunklist.txt', 'w') as fh:
        for m in chunk_mp4s:
            fh.write(f"file '{os.path.abspath(m)}'\n")
    # UP-10 (report) — loudness normalization before the final mux: the mix
    # targets -14 LUFS but nothing verified it; loudnorm guarantees the
    # YouTube delivery target (I=-14, TP=-1.5, LRA=11) on every build.
    # [REVIEW FIX F-23/U7] this is now the SINGLE -14 stage (offline-mix no
    # longer pre-normalizes). TP targets -1.7 so the MEASURED true peak lands
    # at -1.55 (verified) — a -1.5 target measured -1.35, over its own
    # ceiling. Measured on the final: I=-14.13 LUFS, TP=-1.55 dBTP.
    sh(['ffmpeg', '-y', '-i', 'mix.wav', '-af',
        'loudnorm=I=-14:TP=-1.7:LRA=11',
        '-ar', '48000', 'mix_norm.wav'])
    sh(['ffmpeg', '-y', '-f', 'concat', '-safe', '0', '-i', 'chunklist.txt',
        '-i', 'mix_norm.wav', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k',
        '-movflags', '+faststart', '-shortest', 'beyond-gross-alpha-ep3.mp4'])

    # UP-10 (report) — ship the four tested thumbnail keys with every upload:
    # the thumbnail generators already exist; the pipeline just never ran them.
    sh(['node', 'tools/make-thumbnails.mjs'])

    # 6) Hugging Face upload — with retry (U10, review Part 3): the final
    # upload is the only step a flaky network can lose after a 7.5-hour render.
    if args.hf_repo:
        from huggingface_hub import HfApi
        _token = args.hf_token or os.environ.get('HF_TOKEN', '')
        if not _token:
            try:
                from kaggle_secrets import UserSecretsClient
                _token = UserSecretsClient().get_secret('HF_TOKEN')
            except Exception:
                pass
        api = HfApi(token=_token or None)
        for _attempt in range(1, 4):
            try:
                api.upload_file(path_or_fileobj='beyond-gross-alpha-ep3.mp4',
                                path_in_repo='beyond-gross-alpha-ep3.mp4',
                                repo_id=args.hf_repo, repo_type='dataset')
                print(f'uploaded → https://huggingface.co/datasets/{args.hf_repo}')
                break
            except Exception as _e:
                print(f'upload retry {_attempt}/3 failed: {_e}')
                if _attempt == 3:
                    sys.exit('HF upload failed after 3 attempts — MP4 is safe locally')
                time.sleep(20 * _attempt)
    else:
        print('done: beyond-gross-alpha-ep3.mp4 (no --hf-repo given)')

if __name__ == '__main__':
    main()
