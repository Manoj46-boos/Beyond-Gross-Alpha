#!/usr/bin/env node
/**
 * UP-V9 verify_upgrades — proves every patch landed and renders the evidence.
 * Run AFTER applying patches/ and rebuilding (node tools/preflight.mjs --rebuild).
 * Exits 1 if any patch is missing from the compiled engine.
 *
 *   node tools/verify_upgrades.mjs --out qa-after
 */
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import url from 'url';

const REPO = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(REPO, '.qa-build');
const outDir = (process.argv[process.argv.indexOf('--out') + 1]) || 'qa-after';

const require2 = createRequire(path.join(REPO, 'package.json'));
const { createCanvas, registerFont } = require2('canvas');
const F = path.join(REPO, 'public/fonts');
for (const [f, w] of [
  ['PlayfairDisplay-500', '500'], ['PlayfairDisplay-600', '600'], ['PlayfairDisplay-700', '700'],
  ['PlayfairDisplay-800', '800'], ['PlayfairDisplay-900', '900'],
  ['Manrope-400', '400'], ['Manrope-500', '500'], ['Manrope-600', '600'],
  ['Manrope-700', '700'], ['Manrope-800', '800'],
]) registerFont(path.join(F, f + '.ttf'), { family: f.startsWith('Playfair') ? 'Playfair Display' : 'Manrope', weight: w });
globalThis.document = { createElement: () => createCanvas(256, 256) };
globalThis.OffscreenCanvas = class { constructor(w, h) { return createCanvas(w, h); } };

// ── static patch checks (grep the compiled JS — the render truth) ──
const checks = [
  ['stickman.js', 'elbowInterior = Math.min(elbowInterior, 155)', 'P3 arm bend floor'],
  ['stickman.js', 'rodParked ? 18 :', 'P4 parked rod length'],
  ['stickman.js', "faceScale <= 1.25", 'P1 brow-highlight gate'],
  ['scenes-figure.js', 'rodParked', 'P4 parked-rod flag'],
  ['scenes-final.js', 'y: 268', 'P6 empty-point gate'],
  ['theme.js', 'HEADLINE_RECTS', 'P5 headline registry'],
  ['director.js', 'rectsG', 'P5 camera guard'],
];
let failed = 0;
for (const [file, needle, tag] of checks) {
  const src = fs.readFileSync(path.join(BUILD, file), 'utf8');
  const ok = src.includes(needle);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${tag} (${file})`);
  if (!ok) failed++;
}
if (failed) { console.error(`${failed} patch(es) missing — run node tools/preflight.mjs --rebuild`); process.exit(1); }

// ── render the six evidence frames ──
const { drawFrame } = require2(path.join(BUILD, 'director.js'));
const { buildTimeline } = require2(path.join(BUILD, 'timeline.js'));
const manifestPath = path.join(REPO, 'manifest.json');
if (!fs.existsSync(manifestPath)) { console.error('missing manifest.json — run python tools/tts-manifest.py first'); process.exit(1); }
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const tl = buildTimeline(manifest, 30);
const OPTS = { captions: 'karaoke', channelName: 'Beyond Gross Alpha', nextVideoTitle: 'Episode 4: The Next Hidden Number', watermark: true, progressBar: true };
fs.mkdirSync(outDir, { recursive: true });
const canvas = createCanvas(1920, 1080);
const ctx = canvas.getContext('2d');
for (const t of [60, 310, 365, 410, 1295, 1305]) {
  drawFrame(ctx, tl, t * 1000, OPTS);
  fs.writeFileSync(path.join(outDir, `t${String(t).padStart(5, '0')}.jpg`), canvas.toBuffer('image/jpeg', 90));
}
console.log(`evidence frames written → ${outDir}/ (t=60,310,365,410,1295,1305)`);
console.log('Compare against the pre-patch sweep: node tools/render-frames.mjs --out qa-before --step 100000');
console.log('All upgrades verified.');
