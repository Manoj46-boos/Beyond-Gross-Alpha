#!/usr/bin/env node
/**
 * [L1 fix — CONTRAST GATE] measures the WCAG contrast of the film's small
 * gold labels against the ACTUAL rendered room: three data frames are drawn,
 * the title band's background tone is sampled from real pixels (25th
 * percentile of the band, bright pixels excluded), and the rendered contrast
 * against goldBright (the kicker tone after the B5 fix) must clear 4.5:1.
 * Catches any future room-brightening that silently drops labels below the
 * phone legibility floor (review L1: gates never looked at contrast).
 */
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import url from 'url';

const REPO = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(REPO, '.qa-build');
globalThis.document = { createElement: () => createCanvas(256, 256) };
globalThis.OffscreenCanvas = class { constructor(w, h) { return createCanvas(w, h); } };
const require2 = createRequire(path.join(REPO, 'package.json'));
const { createCanvas, registerFont } = require2('canvas');
const F = path.join(REPO, 'public/fonts');
for (const [f, w] of [['PlayfairDisplay-700', '700'], ['Manrope-700', '700'], ['Manrope-400', '400']]) registerFont(path.join(F, f + '.ttf'), { family: f.startsWith('Playfair') ? 'Playfair Display' : 'Manrope', weight: w });
const { drawFrame } = require2(path.join(BUILD, 'director.js'));
const { buildTimeline } = require2(path.join(BUILD, 'timeline.js'));

const manifestPath = path.join(REPO, 'manifest.json');
const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : { lines: {} };

const tl = buildTimeline(manifest, 30);
const OPTS = { captions: 'karaoke', channelName: 'Beyond Gross Alpha', nextVideoTitle: 'x', watermark: true, progressBar: true };
const canvas = createCanvas(1920, 1080);
const ctx = canvas.getContext('2d');

function lum(r, g, b) {
  const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function ratio(c1, c2) {
  const l1 = lum(...c1), l2 = lum(...c2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}
// goldBright #E9C766
const GOLD = [233, 199, 102];

let failed = false;
for (const [name, sec] of [['feeChips', 150], ['taxRates', 285], ['growthCurves', 330]]) {
  drawFrame(ctx, tl, sec * 1000, OPTS);
  const d = ctx.getImageData(0, 0, 1920, 1080).data;
  // the kicker band: y 120..260, x 100..900 — sample the room tone (25th pct luma)
  const band = [];
  for (let y = 120; y < 260; y += 4) {
    for (let x = 100; x < 900; x += 4) {
      const i = (y * 1920 + x) * 4;
      band.push([d[i], d[i + 1], d[i + 2]]);
    }
  }
  band.sort((a, b) => (0.299 * a[0] + 0.587 * a[1] + 0.114 * a[2]) - (0.299 * b[0] + 0.587 * b[1] + 0.114 * b[2]));
  const bg = band[Math.floor(band.length * 0.25)];
  const cr = ratio(GOLD, bg);
  const ok = cr >= 4.5;
  console.log(`contrast gate ${name}: goldBright vs measured band bg ${bg.join(',')} → ${cr.toFixed(2)}:1 ${ok ? 'PASS' : 'FAIL'}`);
  if (!ok) failed = true;
}
if (failed) { console.error('CONTRAST GATE FAILED'); process.exit(1); }
console.log('contrast gate passed: small gold labels clear 4.5:1 on the rendered room');
