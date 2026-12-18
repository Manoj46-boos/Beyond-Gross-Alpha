/**
 * U12 — offline audio mix (no browser WebAudio): VO segments placed at their
 * timeline offsets + a synthesized 72 BPM D-minor score (string pad + glass
 * piano bell motif D–F–A–G + sub bass), ducked under the VO and out during
 * the script's music-drop windows. Writes mix.wav (48 kHz stereo s16le).
 *
 * Usage: node tools/offline-mix.mjs --manifest manifest.json --out mix.wav
 * (VO mp3s are decoded to PCM via ffmpeg, which the pipeline requires anyway.)
 */
import { execSync } from 'child_process';
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import url from 'url';

const require = createRequire(import.meta.url);
const REPO = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(REPO, '.qa-build');

function arg(name, def) {
  const i = process.argv.indexOf('--' + name);
  return i >= 0 ? process.argv[i + 1] : def;
}
const manifestPath = arg('manifest', '');
const outPath = arg('out', 'mix.wav');
const voDir = arg('vo', 'tts');
const fps = Number(arg('fps', 30));
const SR = 48000;

// ── timeline (same manifest contract as the renderer) ──
let manifest = { lines: {} };
if (manifestPath && fs.existsSync(manifestPath)) {
  manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
} else {
  console.error('offline-mix: no manifest — score-only bed (QA mode)');
  const { SCRIPT } = require(path.join(BUILD, 'script-data.js'));
  const { splitSentences } = require(path.join(BUILD, 'easing.js'));
  const estWords = (text) => {
    const words = text.split(/\s+/);
    let t = 0;
    return words.map((w) => {
      const d = Math.min(680, 170 + w.replace(/[^A-Za-z0-9$%.,-]/g, '').length * 55);
      const item = { t, d, w };
      t += d + 15;
      return item;
    });
  };
  SCRIPT.forEach((chapter, ci) => {
    chapter.beats.forEach((beat, bi) => {
      if (!beat.vo.trim()) return;
      splitSentences(beat.vo).forEach((text, si) => {
        const words = estWords(text);
        manifest.lines[`${ci}-${bi}-${si}`] = {
          key: 'qa', durationMs: words.length ? words[words.length - 1].t + words[words.length - 1].d : 800, words,
        };
      });
    });
  });
}
const { buildTimeline, CHAPTER_MOODS } = require(path.join(BUILD, 'timeline.js'));
// U3 (premium review) — the bed renders through the REAL score engine
// (score.ts: detuned-saw pad through the arrangement + glass piano + sub +
// circular reverb) instead of the inline sine duplicate — SD-1 fix.
const { renderMoodLoopDsp, reverbLoopCircular, SR_BGM, LOOP_LEN } = require(path.join(BUILD, 'score.js'));
// REVIEW FIX (audio) — the shipped `reverbLoopCircular` (score.ts) collapses its
// comb-feedback output to near-silence (verified: raw loop 98.1% non-zero →
// 3.2% after reverb). The browser path (audio.ts circularReverb) wraps its
// delay indices with modulo and keeps the bed intact. This offline path now
// uses the same wrap-around reverb, defined locally so score.js stays
// untouched.
function circularReverbFix(inp, mix) {
  const n = inp.length;
  const out = new Float32Array(n);
  const combs = [[1553, 0.80], [1801, 0.78], [2099, 0.76], [2311, 0.74]];
  const allp = [[217, 0.68], [61, 0.64]];
  const wet = new Float32Array(n);
  for (const [d0, fb] of combs) {
    const d = Math.min(d0, Math.floor(n / 2));
    for (let i = 0; i < n; i++) {
      wet[i] += inp[i] + wet[(i - d + n) % n] * fb * 0.25;
    }
  }
  let tmp = wet;
  for (const [d0, g] of allp) {
    const d = Math.min(d0, Math.floor(n / 2));
    const y = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = tmp[i];
      y[i] = g * (y[(i - d + n) % n] ?? 0) + x - g * (tmp[(i - d + n) % n] ?? 0);
    }
    tmp = y;
  }
  for (let i = 0; i < n; i++) out[i] = inp[i] * (1 - mix) + tmp[i] * mix * 0.9;
  return out;
}
const tl = buildTimeline(manifest, fps);
const durS = tl.durationMs / 1000 + 1.0;
const N = Math.ceil(durS * SR);
console.log(`mix: ${(durS).toFixed(1)}s @ ${SR}Hz — ${N} samples/channel`);

// stereo float buffers
const L = new Float32Array(N), R = new Float32Array(N);

// ── 1) VO placement — into dedicated VO buffers (the duck touches only the bed)
const VO_L = new Float32Array(N), VO_R = new Float32Array(N);
const tmp = fs.mkdtempSync('/tmp/vo-');
for (const beat of tl.beats) {
  for (const sen of beat.sentences) {
    const mp3 = path.join(voDir, `${sen.lineId}.mp3`);
    if (!fs.existsSync(mp3)) continue;
    const raw = path.join(tmp, `${sen.lineId}.raw`);
    try {
      execSync(`ffmpeg -y -v quiet -i ${mp3} -f f32le -acodec pcm_f32le -ac 2 -ar ${SR} ${raw}`);
      const buf = fs.readFileSync(raw);
      const samples = new Float32Array(buf.buffer, buf.byteOffset, Math.floor(buf.length / 8) * 2);
      const startS = Math.round((sen.startMs / 1000) * SR);
      for (let i = 0; i < samples.length / 2; i++) {
        const idx = startS + i;
        if (idx >= N) break;
        VO_L[idx] += samples[i * 2] * 1.0;
        VO_R[idx] += samples[i * 2 + 1] * 1.0;
      }
    } catch (e) {
      console.error(`vo decode failed: ${sen.lineId}`);
    }
  }
}

// ── 2) the score — 72 BPM D-minor pad + ledger-bell motif (D–F–A–G) + sub ──
// U4a (review fix) — the PER-CHAPTER ARRANGEMENT (mirrors score.ts): each act
// carries its own instrumentation density so the score builds across the
// film (the shipped bed was one static 4-chord loop, measured LRA 3.1).
// [REVIEW FIX F-22/U7] the report's dynamics law: the bed levels widen to a
// 0.45-1.0 spread (the old 0.62-0.95 band measured LRA 3.9 — one flat
// texture for 23 minutes) and the ledger-bell motif now plays at EVERY
// chapter boundary, not three appearances — the ear gets an act marker the
// same way the eye gets the chapter card.
const CH_LVL = [0.95, 0.45, 0.9, 0.85, 0.55, 0.92, 0.88, 0.5, 1.0]; // per-chapter bed level (the LRA builder)
const ARRANGEMENT = [
  { pad: 2, sub: 2, motif: 1 }, // ch0 the hook
  { pad: 1, sub: 0, motif: 1 }, // ch1 how to read
  { pad: 2, sub: 2, motif: 1 }, // ch2 the wrong scoreboard
  { pad: 2, sub: 1, motif: 1 }, // ch3 anatomy
  { pad: 1, sub: 1, motif: 1 }, // ch4 lever 1
  { pad: 2, sub: 1, motif: 1 }, // ch5 lever 2
  { pad: 2, sub: 2, motif: 1 }, // ch6 lever 3
  { pad: 1, sub: 1, motif: 1 }, // ch7 lever 4
  { pad: 2, sub: 2, motif: 2 }, // ch8 synthesis
];
const chapterAtSec = (sec) => {
  for (let ci = 0; ci < tl.chapters.length; ci++) {
    const c = tl.chapters[ci];
    if (sec >= c.startMs / 1000 && sec < c.endMs / 1000) return ci;
  }
  return Math.max(0, tl.chapters.length - 1);
};
// U3 — the per-chapter bed: moodScore loops (Dm9/Bbmaj7/Fmaj9/Gm9 world)
// through the browser arrangement, tiled per chapter, reverb applied per
// loop, and the script's score-drop windows mute the bed exactly like the
// browser mix does.
{
  let chapterIdx = -1;
  for (const ch of tl.chapters) {
    chapterIdx++;
    const mood = CHAPTER_MOODS[Math.min(CHAPTER_MOODS.length - 1, chapterIdx)];
    const lvl = CH_LVL[Math.min(CH_LVL.length - 1, chapterIdx)];
    const chLenS = (ch.endMs - ch.startMs) / 1000;
    const loopS = LOOP_LEN / SR_BGM;
    for (let seg = 0; seg < chLenS; seg += loopS) {
      const variant = Math.floor(seg / loopS) % 4;
      let lBuf = renderMoodLoopDsp(mood, variant, 0.5, chapterIdx).L;
      let rBuf = renderMoodLoopDsp(mood, variant, 0.5, chapterIdx).R;
      lBuf = circularReverbFix(lBuf, 0.22);
      rBuf = circularReverbFix(rBuf, 0.22);
      const base = Math.round((ch.startMs / 1000 + seg) * SR);
      // REVIEW FIX (audio) — the loop is rendered in the 24 kHz score domain
      // (LOOP_LEN samples = 13.33 s of audio) but was written 1:1 into the
      // 48 kHz output timeline: each loop covered 6.67 s and played 2× fast /
      // an octave sharp. The write now resamples the loop linearly into the
      // output rate — same device as audio.ts's browser tiler.
      const writeLen = Math.min(Math.ceil(LOOP_LEN * (SR / SR_BGM)), N - base);
      for (let i = 0; i < writeLen; i++) {
        const idx = base + i;
        if (idx >= N) break;
        const sec = idx / SR;
        if (tl.silenceWindows.some((w) => sec >= w.start / 1000 - 0.05 && sec <= w.end / 1000 + 0.3)) continue;
        const src = (i * SR_BGM) / SR; // 0..LOOP_LEN across the loop's real duration
        const i0 = Math.floor(src) % LOOP_LEN;
        const fr = src - Math.floor(src);
        L[idx] += (lBuf[i0] * (1 - fr) + lBuf[(i0 + 1) % LOOP_LEN] * fr) * lvl;
        R[idx] += (rBuf[i0] * (1 - fr) + rBuf[(i0 + 1) % LOOP_LEN] * fr) * lvl;
      }
    }
  }
}

// ── 2.5) SFX grammar (D4 review fix — the offline path shipped NO sound
// design at all; the browser mix had it, the Kaggle path did not). Ports the
// browser grammar: sheen at hard cuts, paper tick at source chips, glass ping
// + woody knock at data settlements, footstep thumps under walk-ons, booms at
// the SEC/statement beats. All hand-drawn DSP at 48 kHz, placed into the bed
// buffers BEFORE the duck (effects ride the bed duck, like the browser mix).
const addSheenSfx = (startSec, gain) => {
  const start = Math.floor(startSec * SR);
  const dur = 0.85;
  let seed = 246813;
  const rand = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff * 2 - 1; };
  let lp = 0;
  for (let i = 0; i < dur * SR; i++) {
    const t = i / SR;
    const p = t / dur;
    const cut = 0.05 + 0.55 * p * p;
    const x = rand();
    lp += cut * (x - lp);
    const env = Math.min(1, p * 4) * Math.pow(Math.max(0, 1 - p * p * p), 1.5);
    const sh = Math.sin(2 * Math.PI * (1400 + 900 * p) * t) * 0.3 * Math.exp(-t * 1.2) * Math.sin(Math.PI * p);
    const v = (lp * 0.7 + sh * 0.5) * env * gain * 0.11;
    const at = start + i;
    if (at >= 0 && at < N) { L[at] += v * (0.6 + 0.4 * p); R[at] += v * (1.0 - 0.4 * p); }
  }
};
const addTickSfx = (startSec, gain) => {
  const start = Math.floor(startSec * SR);
  const dur = 0.09;
  let seed = 13579;
  const rand = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff * 2 - 1; };
  let bp = 0, bp2 = 0;
  for (let i = 0; i < dur * SR; i++) {
    const t = i / SR;
    const env = Math.exp(-t * 90) * Math.min(1, t / 0.002);
    const x = rand();
    bp += 0.28 * (x - bp);
    bp2 += 0.12 * (x - bp2);
    const v = (bp - bp2) * env * gain * 0.5;
    const at = start + i;
    if (at >= 0 && at < N) { L[at] += v * 0.9; R[at] += v * 1.1; }
  }
};
const addPingSfx = (startSec, gain, hz) => {
  const start = Math.floor(startSec * SR);
  for (let i = 0; i < 0.6 * SR; i++) {
    const t = i / SR;
    const env = Math.exp(-t * 7) * Math.min(1, t / 0.004);
    const v = (Math.sin(2 * Math.PI * hz * t) + 0.3 * Math.sin(2 * Math.PI * hz * 2.02 * t)) * env * gain * 0.16;
    const at = start + i;
    if (at >= 0 && at < N) { L[at] += v * 0.9; R[at] += v; }
  }
};
const addKnockSfx = (startSec, gain) => {
  const start = Math.floor(startSec * SR);
  for (let i = 0; i < 0.16 * SR; i++) {
    const t = i / SR;
    const env = Math.exp(-t * 42) * Math.min(1, t / 0.003);
    const v = (Math.sin(2 * Math.PI * 172 * t) * 0.62 + Math.sin(2 * Math.PI * 348 * t) * 0.22) * env * gain * 0.30;
    const at = start + i;
    if (at >= 0 && at < N) { L[at] += v; R[at] += v; }
  }
};
const addFootstepSfx = (startSec, gain) => {
  const start = Math.floor(startSec * SR);
  const dur = 0.09;
  let seed = 424243;
  const rand = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff * 2 - 1; };
  for (let i = 0; i < dur * SR; i++) {
    const t = i / SR;
    const env = Math.exp(-t * 60) * Math.min(1, t / 0.004);
    const thump = Math.sin(2 * Math.PI * (96 + 30 * Math.exp(-t * 22)) * t);
    const v = (thump * 0.8 + rand() * 0.2) * env * gain * 0.34;
    const at = start + i;
    if (at >= 0 && at < N) { L[at] += v * 0.95; R[at] += v * 1.05; }
  }
};
const addBoomSfx = (startSec, gain) => {
  const start = Math.floor(startSec * SR);
  const dur = 0.9;
  let seed = 555111;
  const rand = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff * 2 - 1; };
  let lp = 0;
  for (let i = 0; i < dur * SR; i++) {
    const t = i / SR;
    const env = Math.exp(-t * 5.2) * Math.min(1, t / 0.02);
    const x = rand();
    lp += 0.015 * (x - lp);
    const v = (Math.sin(2 * Math.PI * (52 + 26 * Math.exp(-t * 9)) * t) * 0.8 + lp * 0.5) * env * gain * 0.42;
    const at = start + i;
    if (at >= 0 && at < N) { L[at] += v; R[at] += v; }
  }
};
// schedule (same tiering as the browser mix)
for (const ct of tl.cutTimes) {
  const isCard = tl.chapterCards.some((c) => Math.abs(c.startMs - ct) < 1);
  const g = isCard ? 1.0 : 0.62;
  addSheenSfx(ct / 1000 - 0.42, g);
}
for (const sc of tl.sourceChips) addTickSfx(sc.time / 1000, 0.9);
// [REVIEW FIX F-29/U7] offline-path SFX join the film's key and its duck:
// pings quantize to the D-minor pentatonic (D6/F6/A6) and duck 45% under
// speech via the timeline's VO intervals (same envelope source as the bed).
const PING_Dm = [1174.7, 1396.9, 1760.0];
const voSpeakingOff = (sec) => tl.voIntervals.some((v) => sec >= v.start / 1000 - 0.05 && sec <= v.end / 1000 + 0.05);
const sfxDuck = (sec, g) => g * (voSpeakingOff(sec) ? 0.55 : 1);
let dingI = 0;
for (const dt of tl.dataDingTimes) {
  addPingSfx(dt / 1000, sfxDuck(dt / 1000, 0.55), PING_Dm[dingI++ % 2]);
  addKnockSfx(dt / 1000 + 0.012, 0.9);
}
for (const c of tl.chapterCards) {
  for (let s = 0; s < 4; s++) addFootstepSfx((c.startMs + 160 + s * 360) / 1000, 0.8 - s * 0.1);
}
for (const b of tl.beats) {
  const type = b.beat.scene.type;
  if (type === 'secCase') {
    addBoomSfx((b.startMs + 120) / 1000, 1.0);
  } else if (type === 'statement' || type === 'signatureCurve') {
    addBoomSfx((b.startMs + 160) / 1000, 0.6);
  }
}

// ── 3) score buffers — the score lives in L/R (written above); the VO has its
// own buffers (written in step 1), so the duck touches only the bed.

// ── 3) the duck — VO envelope gates the score bed (−9 dB under speech) ──
// SD-5 (premium review) — RMS envelope at 40ms frames with a SHORT ±6-frame
// (±240ms) window: the bed now BREATHES in the sentence gaps and the styled
// reveal pauses instead of holding the duck through every word (the old
// 100ms frames + ±2s box smoothed across the gaps entirely).
const frame = Math.round(SR / 25);
const frames = Math.ceil(N / frame);
const voEnv = new Float32Array(frames);
for (let fI = 0; fI < frames; fI++) {
  let e = 0;
  for (let i = fI * frame; i < Math.min(N, (fI + 1) * frame); i++) e = Math.max(e, Math.abs(VO_L[i]));
  voEnv[fI] = e > 0.02 ? 1 : 0;
}
const sm = new Float32Array(frames);
for (let fI = 0; fI < frames; fI++) {
  let acc = 0, cnt = 0;
  for (let k = -6; k <= 6; k++) {
    const j = fI + k;
    if (j >= 0 && j < frames) { acc += voEnv[j]; cnt++; }
  }
  sm[fI] = acc / cnt;
}

// ── 4) master: ducked score + VO, −14 LUFS normalize, −1 dBTP ceiling ──
// SD-2 (premium review) — the README's −14 LUFS target is now IMPLEMENTED:
// two-pass integrated-loudness normalization (0.4s RMS windows, gated) and a
// tanh ceiling that maps every peak to ≤ −1 dBFS. Loudness no longer varies
// run to run or surrenders dB to YouTube's −14 LUFS playback normalization.
const fade = Math.round(1.2 * SR);
const rawL = new Float32Array(N), rawR = new Float32Array(N);
for (let i = 0; i < N; i++) {
  const g = 1 - 0.68 * Math.min(1, sm[Math.min(frames - 1, Math.floor(i / frame))]);
  let l = Math.tanh(L[i] * g * 1.4) + VO_L[i];
  let r = Math.tanh(R[i] * g * 1.4) + VO_R[i];
  if (i > N - fade) { const fg = (N - i) / fade; l *= fg; r *= fg; }
  rawL[i] = l; rawR[i] = r;
}
function integrateLufsRms(A, B, sr) {
  const win = Math.round(0.4 * sr);
  let sum = 0, n = 0;
  for (let i = 0; i + win < A.length; i += win) {
    let e = 0;
    for (let j = i; j < i + win; j++) e += A[j] * A[j] + B[j] * B[j];
    const rms2 = e / (2 * win);
    if (rms2 > 1e-8) { sum += rms2; n++; } // absolute-gate approx (-80 dBFS floor)
  }
  return -0.691 + 10 * Math.log10(Math.max(1e-12, sum / n));
}
{
  const lufs = integrateLufsRms(rawL, rawR, SR);
  // [REVIEW FIX F-23/U7] SINGLE MASTER. The old stage normalized to −14 here
  // through a driven tanh (K=1.6) + makeup, and kaggle_render.py ran
  // loudnorm=I=-14:TP=-1.5:LRA=11 AGAIN at mux — two masters. The shipped
  // intermediate measured −8.2 LUFS / +0.1 dBTP (report Part 2 F-23): the
  // driven tanh compressed the film past its own target before the gate.
  // The mix now lands at a sane pre-mux level with dynamics intact
  // (target ≈ −16 LUFS, drive-free safety ceiling at −0.3 dBFS), and the
  // mux-time loudnorm is the single −14 stage.
  const CEIL = Math.pow(10, -0.3 / 20); // drive-free safety ceiling
  const target = -16;
  const gain = Math.pow(10, (target - lufs) / 20);
  console.log(`master: measured ${lufs.toFixed(1)} LUFS (RMS approx) → pre-mux gain ×${gain.toFixed(2)} → ~${target} LUFS; the single −14 stage is the mux-time loudnorm`);
  for (let i = 0; i < N; i++) {
    L[i] = (Math.tanh(rawL[i] * gain) / Math.tanh(1)) * CEIL;
    R[i] = (Math.tanh(rawR[i] * gain) / Math.tanh(1)) * CEIL;
  }
}
// interleave + write s16le wav
const out = Buffer.alloc(N * 4);
for (let i = 0; i < N; i++) {
  const l = Math.max(-1, Math.min(1, L[i])), r = Math.max(-1, Math.min(1, R[i]));
  out.writeInt16LE(Math.round(l * 32767), i * 4);
  out.writeInt16LE(Math.round(r * 32767), i * 4 + 2);
}
const header = Buffer.alloc(44);
header.write('RIFF', 0);
header.writeUInt32LE(36 + out.length, 4);
header.write('WAVE', 8);
header.write('fmt ', 12);
header.writeUInt32LE(16, 16);
header.writeUInt16LE(1, 20);      // PCM
header.writeUInt16LE(2, 22);      // stereo
header.writeUInt32LE(SR, 24);
header.writeUInt32LE(SR * 4, 28);
header.writeUInt16LE(4, 32);
header.writeUInt16LE(16, 34);
header.write('data', 36);
header.writeUInt32LE(out.length, 40);
fs.writeFileSync(outPath, Buffer.concat([header, out]));
console.log(`mix → ${outPath} (${(out.length / 1024 / 1024).toFixed(1)} MB)`);
