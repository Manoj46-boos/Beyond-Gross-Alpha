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
const { buildTimeline } = require(path.join(BUILD, 'timeline.js'));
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
const CH_LVL = [0.95, 0.62, 0.9, 0.85, 0.7, 0.92, 0.88, 0.75, 1.0]; // U4a — per-chapter bed level (the LRA builder)
const ARRANGEMENT = [
  { pad: 2, sub: 2, motif: 1 }, // ch0 the hook
  { pad: 1, sub: 0, motif: 0 }, // ch1 how to read
  { pad: 2, sub: 2, motif: 1 }, // ch2 the wrong scoreboard
  { pad: 2, sub: 1, motif: 1 }, // ch3 anatomy
  { pad: 1, sub: 1, motif: 0 }, // ch4 lever 1
  { pad: 2, sub: 1, motif: 1 }, // ch5 lever 2
  { pad: 2, sub: 2, motif: 0 }, // ch6 lever 3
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
const BPM = 72, beatS = 60 / BPM;
const noteHz = (n) => 440 * Math.pow(2, (n - 69) / 12); // MIDI → Hz
// D minor triad pads (D3=50, F3=53, A3=57), slow 8-bar sway
const padNotes = [50, 53, 57, 62];
const chordCycle = [[50, 53, 57], [50, 53, 60], [48, 53, 57], [50, 53, 57]]; // Dm · Dm(Bb) · C · Dm
for (let bar = 0; bar * 4 * beatS < durS; bar++) {
  const t0 = bar * 4 * beatS;
  const chord = chordCycle[bar % chordCycle.length];
  const musicOut = tl.silenceWindows.some((w) => t0 >= w.start / 1000 - 0.5 && t0 <= w.end / 1000 + 1.0);
  if (musicOut) continue; // the script's score-drop moments stay silent
  const arrP = ARRANGEMENT[Math.min(ARRANGEMENT.length - 1, chapterAtSec(t0))];
  if (arrP.pad === 0) continue; // U4a — sparse acts drop the pad
  if (arrP.pad === 1 && bar % 2 === 1) continue; // U4a — density 1 = every other bar
  for (const n of chord) {
    const f = noteHz(n), f2 = f * 1.003; // detune beat = string-pad shimmer
    for (let i = 0; i < 4 * beatS * SR; i++) {
      const idx = Math.round(t0 * SR) + i;
      if (idx >= N) break;
      const tS = i / SR;
      // attack 0.9s, release into the next bar
      const env = Math.min(1, tS / 0.9) * Math.min(1, Math.max(0, (4 * beatS - tS) / 1.2)) * 0.05 * CH_LVL[Math.min(CH_LVL.length - 1, chapterAtSec(t0))];
      const v = (Math.sin(2 * Math.PI * f * tS) + Math.sin(2 * Math.PI * f2 * tS)) * 0.5 * env;
      L[idx] += v; R[idx] += v * 0.98;
    }
  }
}
// the ledger bell motif — D–F–A–G, one note per bar, glass piano partials
const motif = [62, 65, 69, 67];
for (let bar = 0; bar * 4 * beatS < durS; bar++) {
  const t0 = bar * 4 * beatS + 2 * beatS;
  if (tl.silenceWindows.some((w) => t0 >= w.start / 1000 - 0.2 && t0 <= w.end / 1000 + 0.5)) continue;
  const arrM = ARRANGEMENT[Math.min(ARRANGEMENT.length - 1, chapterAtSec(t0))];
  if (arrM.motif === 0) continue; // U4a — motif density follows the act
  if (arrM.motif === 1 && bar % 2 === 1) continue;
  const f = noteHz(motif[bar % motif.length]);
  for (let i = 0; i < 2.2 * SR; i++) {
    const idx = Math.round(t0 * SR) + i;
    if (idx >= N) break;
    const tS = i / SR;
    const env = Math.exp(-tS * 2.6) * 0.11 * CH_LVL[Math.min(CH_LVL.length - 1, chapterAtSec(t0))];
    // glass piano: fundamental + 2nd/3rd partials
    const v = (Math.sin(2 * Math.PI * f * tS) + 0.4 * Math.sin(2 * Math.PI * f * 2 * tS) + 0.2 * Math.sin(2 * Math.PI * f * 3.01 * tS)) * env;
    L[idx] += v * 0.9; R[idx] += v;
  }
}
// sub bass — the chord root two octaves down, gating with the pad
for (let bar = 0; bar * 4 * beatS < durS; bar++) {
  const t0 = bar * 4 * beatS;
  const chord = chordCycle[bar % chordCycle.length];
  if (tl.silenceWindows.some((w) => t0 >= w.start / 1000 - 0.5 && t0 <= w.end / 1000 + 1.0)) continue;
  const arrS = ARRANGEMENT[Math.min(ARRANGEMENT.length - 1, chapterAtSec(t0))];
  if (arrS.sub === 0) continue; // U4a
  if (arrS.sub === 1 && bar % 2 === 1) continue;
  const f = noteHz(chord[0] - 24);
  for (let i = 0; i < 4 * beatS * SR; i++) {
    const idx = Math.round(t0 * SR) + i;
    if (idx >= N) break;
    const tS = i / SR;
    const env = Math.min(1, tS / 0.25) * Math.min(1, Math.max(0, (4 * beatS - tS) / 0.8)) * 0.07 * CH_LVL[Math.min(CH_LVL.length - 1, chapterAtSec(t0))];
    L[idx] += Math.sin(2 * Math.PI * f * tS) * env;
    R[idx] += Math.sin(2 * Math.PI * f * tS) * env;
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
for (const dt of tl.dataDingTimes) {
  addPingSfx(dt / 1000, 0.55, 1318.5);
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
const frame = Math.round(SR / 100);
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
  for (let k = -20; k <= 20; k++) {
    const j = fI + k;
    if (j >= 0 && j < frames) { acc += voEnv[j]; cnt++; }
  }
  sm[fI] = acc / cnt;
}

// ── 4) master: ducked score + VO, soft clip + fade out ──
const fade = Math.round(1.2 * SR);
for (let i = 0; i < N; i++) {
  const g = 1 - 0.68 * Math.min(1, sm[Math.min(frames - 1, Math.floor(i / frame))]);
  let l = Math.tanh(L[i] * g * 1.4) + VO_L[i];
  let r = Math.tanh(R[i] * g * 1.4) + VO_R[i];
  if (i > N - fade) { const fg = (N - i) / fade; l *= fg; r *= fg; }
  L[i] = Math.tanh(l); R[i] = Math.tanh(r);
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
