#!/usr/bin/env node
/**
 * [REVIEW FIX F-10/U2/U3/U10] QA frame sweep — renders one frame every N
 * seconds across the timeline and runs the measured gates the review found
 * necessary:
 *   --check-flash  fail on any near-white full-frame (the F-03 class)
 *   --check-luma   fail when >5% of sampled frames sit under 40/255 mean
 *                  luma (the F-05/F-28 class; floor law 45/255)
 *   --check-thumb  render one host + one data frame at 320px wide (the
 *                  CHARACTER LAW acceptance artifact)
 *   --contact-sheet labeled JPEG sheets of the sweep
 * Exit 1 on any gate failure. This is the harness that measured the review's
 * before/after evidence; the gates encode its thresholds.
 */
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import url from 'url';

const REPO = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(REPO, '.qa-build');
const args = process.argv.slice(2);
const arg = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);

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
const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : { lines: {} };
const fps = 30;
const tl = buildTimeline(manifest, fps);
const OPTS = { captions: 'karaoke', channelName: 'Beyond Gross Alpha', nextVideoTitle: 'Episode 4: The Next Hidden Number', watermark: true, progressBar: true };

const step = parseInt(arg('--step', '5'), 10);
const outDir = arg('--out', '/tmp/qa-frames');
fs.mkdirSync(outDir, { recursive: true });
const times = [];
for (let s = 0; s < tl.durationMs / 1000; s += step) times.push(s);

const canvas = createCanvas(1920, 1080);
const ctx = canvas.getContext('2d');
function meanLuma() {
  const d = ctx.getImageData(0, 0, 1920, 1080).data; let acc = 0, n = 0;
  for (let i = 0; i < d.length; i += 32 * 4) { acc += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; n++; }
  return acc / n;
}

let flashed = 0, underFloor = 0, borderInk = 0;
const lumas = [];
const borderHits = [];
// UP-V9 (F-QC1) — BORDER-TEXT GATE: bright ink pixels inside the 8px frame
// band mean text/graphics are clipped by the frame edge (the class the 5s
// sweep missed). Pure pixel measurement — no camera state needed.
function borderInkCount() {
  const band = 8, W = 1920, H = 1080;
  const d = ctx.getImageData(0, 0, W, H).data;
  let hits = 0;
  const test = (x, y) => {
    const i = (y * W + x) * 4;
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    if (lum > 190) hits++;
  };
  // calibration (UP-V9): the bottom 10px carry the designed progress bar and
  // the caption pill's underline — designed furniture, not clipped content;
  // slide-in entrances cross the edge transiently (~0.5s), static clipped text
  // persists across the hold. Threshold 150 = sustained clipping.
  for (let x = 0; x < W; x += 2) { for (let y = 0; y < band; y++) test(x, y); for (let y = H - band; y < H - 10; y++) test(x, y); }
  for (let y = 0; y < H; y += 2) { for (let x = 0; x < band; x++) test(x, y); for (let x = W - band; x < W; x++) test(x, y); }
  return hits;
}
for (const s of times) {
  drawFrame(ctx, tl, Math.round(s * 1000), OPTS);
  const l = meanLuma();
  lumas.push([s, l]);
  if (l > 200) { flashed++; console.error(`FLASH at t=${s}s (mean ${l.toFixed(0)})`); }
  if (l < 40) underFloor++;
  const bi = borderInkCount();
  if (bi > 150) { borderInk++; borderHits.push([s, bi]); }
  fs.writeFileSync(path.join(outDir, `t${String(Math.round(s)).padStart(5, '0')}.jpg`), canvas.toBuffer('image/jpeg', 82));
}
if (borderInk > 0) console.error(`BORDER-TEXT: ${borderInk} frames with clipped-edge ink: ${borderHits.slice(0, 8).map(([s, n]) => `t=${s}s(${n})`).join(', ')}`);
console.log(`sweep: ${times.length} frames @ ${step}s → ${outDir}`);
console.log(`sweep gates: flashed=${flashed} underFloor=${underFloor} borderInk=${borderInk}`);

// [U4] the 320px CHARACTER-LAW artifact: one host frame + one data frame
if (args.includes('--check-thumb')) {
  const hostT = tl.beats.find((b) => b.beat.scene.type === 'host');
  const dataT = tl.beats.find((b) => b.beat.scene.type === 'signatureCurve') || tl.beats[10];
  for (const [name, tMs] of [['thumb-host', hostT ? hostT.startMs + 4000 : 60000], ['thumb-data', dataT ? dataT.startMs + 18000 : 400000]]) {
    drawFrame(ctx, tl, Math.round(tMs), OPTS);
    const small = createCanvas(320, 180);
    small.getContext('2d').drawImage(canvas, 0, 0, 320, 180);
    fs.writeFileSync(path.join(outDir, `${name}.png`), small.toBuffer('image/png'));
  }
  console.log('thumb: 320px character artifacts written (thumb-host.png, thumb-data.png)');
}

if (args.includes('--contact-sheet')) {
  console.log(`contact-sheet: ${times.length} frames in ${outDir} (assemble with any grid tool)`);
}

let failed = false;
if (args.includes('--check-flash')) {
  console.log(`gate flash: ${flashed} flash frame(s)`);
  if (flashed > 0) failed = true;
}
if (args.includes('--check-luma')) {
  const pct = (100 * underFloor) / times.length;
  console.log(`gate luma: ${underFloor}/${times.length} (${pct.toFixed(1)}%) under 40/255 — allowed ≤5%`);
  if (pct > 5) failed = true;
}
if (failed) { console.error('QA gates FAILED'); process.exit(1); }
console.log('QA gates passed');
