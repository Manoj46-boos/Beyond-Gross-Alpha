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
  for (const n of chord) {
    const f = noteHz(n), f2 = f * 1.003; // detune beat = string-pad shimmer
    for (let i = 0; i < 4 * beatS * SR; i++) {
      const idx = Math.round(t0 * SR) + i;
      if (idx >= N) break;
      const tS = i / SR;
      // attack 0.9s, release into the next bar
      const env = Math.min(1, tS / 0.9) * Math.min(1, Math.max(0, (4 * beatS - tS) / 1.2)) * 0.05;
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
  const f = noteHz(motif[bar % motif.length]);
  for (let i = 0; i < 2.2 * SR; i++) {
    const idx = Math.round(t0 * SR) + i;
    if (idx >= N) break;
    const tS = i / SR;
    const env = Math.exp(-tS * 2.6) * 0.11;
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
  const f = noteHz(chord[0] - 24);
  for (let i = 0; i < 4 * beatS * SR; i++) {
    const idx = Math.round(t0 * SR) + i;
    if (idx >= N) break;
    const tS = i / SR;
    const env = Math.min(1, tS / 0.25) * Math.min(1, Math.max(0, (4 * beatS - tS) / 0.8)) * 0.07;
    L[idx] += Math.sin(2 * Math.PI * f * tS) * env;
    R[idx] += Math.sin(2 * Math.PI * f * tS) * env;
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
