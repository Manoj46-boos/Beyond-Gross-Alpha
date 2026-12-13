/**
 * R13/S2 gate — alpha hygiene: instruments theme.rgba during a full-timeline
 * sweep and fails if any emitted color string carries an e-notation alpha
 * (the node-canvas opaque-flash class) or an out-of-range alpha.
 * Exit 1 blocks the frame render in tools/kaggle_render.py.
 */
import { createRequire } from 'module';
import { createCanvas } from 'canvas';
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

const theme = require(path.join(BUILD, 'theme.js'));
const origRgba = theme.rgba;
const bad = [];
theme.rgba = function patched(hex, a) {
  const out = origRgba(hex, a);
  if (typeof a === 'number' && (!Number.isFinite(a) || /e[+-]?\d/i.test(String(a)) || (a < 0 || a > 1))) {
    if (bad.length < 8) bad.push({ hex, a: String(a), out });
  }
  return out;
};

const { drawFrame } = require(path.join(BUILD, 'director.js'));
const { buildTimeline } = require(path.join(BUILD, 'timeline.js'));
const { SCRIPT } = require(path.join(BUILD, 'script-data.js'));
const { splitSentences } = require(path.join(BUILD, 'easing.js'));

const est = (t) => { const ws = t.split(/\s+/); let x = 0; return ws.map((w) => { const d = Math.min(680, 170 + w.replace(/[^A-Za-z0-9$%.,-]/g, '').length * 55); const it = { t: x, d, w }; x += d + 15; return it; }); };
const man = { lines: {} };
SCRIPT.forEach((c, ci) => c.beats.forEach((b, bi) => { if (!b.vo.trim()) return; splitSentences(b.vo).forEach((s, si) => { const ws = est(s); man.lines[`${ci}-${bi}-${si}`] = { key: 'qa', durationMs: ws.length ? ws[ws.length - 1].t + ws[ws.length - 1].d : 800, words: ws }; }); }));
const tl = buildTimeline(man, 30);
const OPTS = { captions: 'karaoke', channelName: 'Beyond Gross Alpha', nextVideoTitle: 'Episode 4', watermark: false, progressBar: false };

const ctx = createCanvas(320, 180).getContext('2d');
let n = 0;
for (let t = 0; t < tl.durationMs; t += 500) {
  drawFrame(ctx, tl, t, OPTS);
  n++;
}
if (bad.length) {
  console.error('ALPHA HYGIENE GATE FAILED — e-notation / out-of-range alphas emitted:');
  for (const b of bad) console.error(`  rgba(${b.hex}, ${b.a}) -> "${b.out}"`);
  process.exit(1);
}
console.log(`alpha hygiene clean — ${n} frames swept, no e-notation alphas emitted`);
