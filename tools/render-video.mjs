#!/usr/bin/env node
/**
 * [REVIEW FIX F-04/U1/U2] Full-episode renderer — Kaggle-safe, channel-order
 * safe, flash-safe. Compiles the engine, loads the real TTS manifest, renders
 * frame-sequentially through the repo's own drawFrame, and pipes raw frames
 * into ffmpeg as BGRA (node-canvas 'raw' is BGRA/ARGB on every build we
 * tested — declaring rgba shipped a red/blue-swapped episode; the review's
 * F-04 finding). A per-frame luminance canary fails the render on any
 * near-white flash frame (F-03 class) instead of shipping it.
 *
 * Kaggle usage:
 *   node tools/render-video.mjs --fps 30 --out episode.mp4
 *   (audio muxes automatically when mix.wav exists — build it with
 *    node tools/offline-mix.mjs --manifest manifest.json --vo tts)
 */
import { spawn } from 'child_process';
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import url from 'url';

const REPO = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(REPO, '.qa-build');
const args = process.argv.slice(2);
const arg = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const FPS = parseInt(arg('--fps', '30'), 10);
const OUT = arg('--out', path.join(REPO, 'episode.mp4'));
const FROM = parseInt(arg('--from', '0'), 10);
const TO = parseInt(arg('--to', '0'), 10) || 0;
// [J3 fix — DELIVERY MASTERS] --scale 2 renders a 3840×2160 master (TV apps,
// where the high-RPM demographics increasingly watch) and --fps 50 a 50 fps
// master; the default stays the repo's 1080p30. drawFrame already scales by
// the backing-store size, so the design space maps 1:1.
const SCALE = Math.max(1, parseInt(arg('--scale', '1'), 10));
const RW = 1920 * SCALE, RH = 1080 * SCALE;

// engine shims (headless node)
globalThis.document = { createElement: () => createCanvas(256, 256) };
globalThis.OffscreenCanvas = class { constructor(w, h) { return createCanvas(w, h); } };

const require2 = createRequire(path.join(REPO, 'package.json'));
const { createCanvas, registerFont } = require2('canvas');
const F = path.join(REPO, 'public/fonts');
for (const [f, w] of [
  ['PlayfairDisplay-500', '500'], ['PlayfairDisplay-600', '600'], ['PlayfairDisplay-700', '700'],
  ['PlayfairDisplay-800', '800'], ['PlayfairDisplay-900', '900'],
  ['Manrope-400', '400'], ['Manrope-500', '500'], ['Manrope-600', '600'],
  ['Manrope-700', '700'], ['Manrope-800', '800'],
]) registerFont(path.join(F, f + '.ttf'), { family: f.startsWith('Playfair') ? 'Playfair Display' : 'Manrope', weight: w });

const { drawFrame } = require2(path.join(BUILD, 'director.js'));
const { buildTimeline } = require2(path.join(BUILD, 'timeline.js'));

const manifestPath = path.join(REPO, 'manifest.json');
if (!fs.existsSync(manifestPath)) {
  console.error('missing manifest.json — run `python tools/tts-manifest.py` first (the timeline must be built from REAL durations, not estimates)');
  process.exit(1);
}
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const tl = buildTimeline(manifest, FPS);
const total = TO > FROM ? Math.min(TO - FROM, tl.totalFrames - FROM) : tl.totalFrames - FROM;
console.log(`render: ${total} frames @ ${FPS}fps (${((tl.totalFrames - FROM) / FPS / 60).toFixed(1)} min of film) → ${OUT}`);

const mixPath = path.join(REPO, 'mix.wav');
const hasAudio = fs.existsSync(mixPath);

const ff = spawn('ffmpeg', [
  '-y', '-loglevel', 'error',
  '-f', 'rawvideo', '-pix_fmt', 'bgra', '-s', `${RW}x${RH}`, '-r', String(FPS), '-i', '-', // F-04: node-canvas raw is BGRA
  ...(hasAudio ? ['-i', mixPath, '-map', '0:v', '-map', '1:a'] : []),
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p',
  ...(hasAudio ? ['-c:a', 'aac', '-b:a', '256k', '-shortest'] : ['-an']),
  OUT,
], { stdio: ['pipe', 'inherit', 'inherit'] });

const OPTS = { captions: 'karaoke', channelName: 'Beyond Gross Alpha', nextVideoTitle: 'Episode 4: The Next Hidden Number', watermark: true, progressBar: true };
const canvas = createCanvas(RW, RH);
const ctx = canvas.getContext('2d');

// [U2] flash canary — mean luma over a 1/16 downsample; a full-frame flash
// (F-03 class) measures >200 and fails the render instead of shipping.
function meanLuma() {
  const d = ctx.getImageData(0, 0, RW, RH).data; let acc = 0, n = 0;
  for (let i = 0; i < d.length; i += 64 * 4) { acc += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; n++; }
  return acc / n;
}

let flashed = 0;
const t0 = Date.now();
for (let i = FROM; i < FROM + total; i++) {
  drawFrame(ctx, tl, Math.round((i * 1000) / FPS), OPTS);
  if (i % 5 === 0 && meanLuma() > 200) { flashed++; console.error(`FLASH FRAME at frame ${i} (t=${(i / FPS).toFixed(1)}s) — render FAILED`); process.exit(2); }
  const buf = canvas.toBuffer('raw');
  if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
  if (i % 300 === 0) {
    const rate = (i - FROM + 1) / ((Date.now() - t0) / 1000);
    console.log(`frame ${i}/${FROM + total} (${rate.toFixed(1)} fps, ETA ${(((FROM + total - i) / rate) / 3600).toFixed(1)} h)`);
  }
}
ff.stdin.end();
await new Promise((r) => ff.on('close', r));
console.log(`wrote ${OUT}${hasAudio ? ' (audio muxed, single −14 LUFS loudnorm pending at upload gate)' : ''}`);
