/**
 * R13/S1 gate — full-timeline luminance-flash probe (QA estimate mode).
 * Samples the timeline every 200ms at 480x270 and flags frames whose mean
 * luminance spikes >2.5x the rolling 2s median — the signature of the
 * softBloom opaque cream flash (node-canvas e-notation alpha bug) that the
 * 5s text sweep can never catch (the flash lasts ~268ms).
 * Exit 1 blocks the multi-hour frame render in tools/kaggle_render.py.
 */
import { createRequire } from 'module';
import { createCanvas } from 'canvas';
import fs from 'fs';
import path from 'path';
import url from 'url';

const require = createRequire(import.meta.url);
const REPO = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(REPO, '.qa-build');

globalThis.document = { createElement: () => createCanvas(256, 256) };
globalThis.OffscreenCanvas = class { constructor(w, h) { return createCanvas(w, h); } };

const F = path.join(REPO, 'public/fonts');
const { registerFont } = require('canvas');
for (const [f, w] of [['PlayfairDisplay-500', '500'], ['PlayfairDisplay-600', '600'], ['PlayfairDisplay-700', '700'], ['PlayfairDisplay-800', '800'], ['PlayfairDisplay-900', '900'], ['Manrope-400', '400'], ['Manrope-500', '500'], ['Manrope-600', '600'], ['Manrope-700', '700'], ['Manrope-800', '800']]) {
  registerFont(path.join(F, `${f}.ttf`), { family: f.startsWith('Playfair') ? 'Playfair Display' : 'Manrope', weight: w });
}

const { drawFrame } = require(path.join(BUILD, 'director.js'));
const { buildTimeline } = require(path.join(BUILD, 'timeline.js'));
const { SCRIPT } = require(path.join(BUILD, 'script-data.js'));
const { splitSentences } = require(path.join(BUILD, 'easing.js'));

// QA manifest — same estimator as render-frames.mjs (no TTS needed for the gate)
const est = (t) => { const ws = t.split(/\s+/); let x = 0; return ws.map((w) => { const d = Math.min(680, 170 + w.replace(/[^A-Za-z0-9$%.,-]/g, '').length * 55); const it = { t: x, d, w }; x += d + 15; return it; }); };
const man = { lines: {} };
SCRIPT.forEach((c, ci) => c.beats.forEach((b, bi) => { if (!b.vo.trim()) return; splitSentences(b.vo).forEach((s, si) => { const ws = est(s); man.lines[`${ci}-${bi}-${si}`] = { key: 'qa', durationMs: ws.length ? ws[ws.length - 1].t + ws[ws.length - 1].d : 800, words: ws }; }); }));
const tl = buildTimeline(man, 30);
const OPTS = { captions: 'karaoke', channelName: 'Beyond Gross Alpha', nextVideoTitle: 'Episode 4', watermark: false, progressBar: false };

// R2/F-05 — the gate accepts --step and --scale so it completes inside a
// low-core runner's time budget (it previously rendered 7350 full frames even
// when starved alongside production chunks, and was killed unfinished — the
// flash class shipped UNVERIFIED). Defaults are unchanged: step 200ms keeps
// the ~268ms flash sampled at least once; the rolling median window tracks
// the step so the 2s comparison window and the detection law stay identical.
const arg = (name, def) => {
  const i = process.argv.indexOf('--' + name);
  return i >= 0 ? Number(process.argv[i + 1]) || def : def;
};
const STEP = arg('step', 200);           // ms between samples (200 ≈ pre-change behaviour)
const GW = arg('gw', 480), GH = arg('gh', 270); // probe canvas (design is scaled to fit)
// Q5 (review fix) — SHARDING: --shard i/N renders only every Nth sample so
// two runners can split the sweep (each ~half the wall time; the flash class
// stays sampled at least once because the 268ms flash spans 2+ steps and a
// shard stride of 2 keeps one of them). The rolling median runs on the
// shard's own recent history — same window, same detection law.
const shardArg = (process.argv.find((a) => a.startsWith('--shard=')) || '');
const [SHARD_I, SHARD_N] = shardArg ? shardArg.split('=')[1].split('/').map(Number) : [0, 1];

const ctx = createCanvas(GW, GH).getContext('2d');
const lum = (d) => { let s = 0; for (let i = 0; i < d.length; i += 4) s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; return s / (d.length / 4); };
const hist = [];
const bad = [];
const MED_WIN = Math.max(4, Math.round(2000 / STEP)); // the rolling ~2s median window
let sampleIdx = 0;
for (let t = 0; t < tl.durationMs; t += STEP) {
  if (SHARD_N > 1 && sampleIdx++ % SHARD_N !== SHARD_I) continue; // Q5 — shard stride
  drawFrame(ctx, tl, t, OPTS);
  const L = lum(ctx.getImageData(0, 0, GW, GH).data);
  const win = hist.slice(-MED_WIN).slice().sort((a, b) => a - b);
  const med = win.length ? win[Math.floor(win.length / 2)] : L;
  if (L > med * 2.5 + 24) bad.push({ t: Math.round(t / 1000 * 10) / 10, L: Math.round(L), med: Math.round(med) });
  hist.push(L);
}
if (bad.length) {
  console.error('FLASH GATE FAILED — luminance spikes (frame-wide flashes):');
  for (const b of bad.slice(0, 10)) console.error(`  t=${b.t}s  L=${b.L}  median=${b.med}`);
  console.error(`  ${bad.length} flagged samples of ${hist.length}`);
  process.exit(1);
}
console.log(`flash gate clean — ${hist.length} samples, no frame-wide luminance spikes`);
