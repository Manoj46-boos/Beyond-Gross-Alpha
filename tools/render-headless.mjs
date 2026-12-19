#!/usr/bin/env node
/**
 * UP-V9 (premium pack) — the chunk frame renderer kaggle_render.py always
 * called but the repo never shipped (its step 3 crashed with
 * "Cannot find module 'tools/render-headless.mjs'" after the QA gates).
 * Frame-sequential JPGs with GLOBAL numbering (chunk c{w} starts at frame
 * w*per, exactly what kaggle_render.py's image2 -start_number expects).
 *
 * Usage:
 *   node tools/render-headless.mjs --from 0 --to 999 --fps 30 --scale 1080 \
 *        --manifest manifest.json --out chunks/c0
 */
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import url from 'url';

const REPO = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(REPO, '.qa-build');
const args = process.argv.slice(2);
const arg = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const FPS = parseInt(arg('--fps', '30'), 10);
const FROM = parseInt(arg('--from', '0'), 10);
const TO = parseInt(arg('--to', '-1'), 10);
const SCALE = parseInt(arg('--scale', '1080'), 10);
const OUT = arg('--out', 'chunks/out');
// scale is the target HEIGHT (720/1080); width keeps 16:9
const RW = Math.round(1920 * SCALE / 1080), RH = SCALE;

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

const manifestPath = arg('--manifest', 'manifest.json');
let manifest = { lines: {} };
if (manifestPath && manifestPath !== 'none' && fs.existsSync(manifestPath)) {
  manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
} else if (manifestPath !== 'none') {
  console.error('render-headless: missing manifest — run python tools/tts-manifest.py first');
  process.exit(1);
}
const tl = buildTimeline(manifest, FPS);
const total = tl.totalFrames;
const hi = (TO < 0 || TO >= total) ? total - 1 : TO;
if (FROM > hi) { console.error(`render-headless: empty range ${FROM}..${hi}`); process.exit(1); }

fs.mkdirSync(OUT, { recursive: true });
const canvas = createCanvas(RW, RH);
const ctx = canvas.getContext('2d');
const OPTS = { captions: 'karaoke', channelName: 'Beyond Gross Alpha', nextVideoTitle: 'Episode 4: The Next Hidden Number', watermark: true, progressBar: true };

const t0 = Date.now();
for (let i = FROM; i <= hi; i++) {
  drawFrame(ctx, tl, Math.round((i * 1000) / FPS), OPTS);
  fs.writeFileSync(path.join(OUT, `f${String(i).padStart(6, '0')}.jpg`), canvas.toBuffer('image/jpeg', 90));
  if ((i - FROM) % 200 === 0 && i > FROM) {
    const rate = (i - FROM + 1) / ((Date.now() - t0) / 1000);
    console.log(`frame ${i}/${hi} (${rate.toFixed(1)} fps, ETA ${(((hi - i) / rate) / 60).toFixed(1)} min)`);
  }
}
console.log(`render-headless: wrote frames ${FROM}..${hi} → ${OUT}`);
