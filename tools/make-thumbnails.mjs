#!/usr/bin/env node
/**
 * [REVIEW FIX U9] make-thumbnails — renders the poster candidates the
 * packaging upgrade ships: frame 0 (the hook numerals), the first host beat,
 * the hero chart, and the hierarchy save-asset. 1280x720 JPEGs in
 * thumbnails/. These are the A/B keys the report's U9 references.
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
for (const [f, w] of [
  ['PlayfairDisplay-700', '700'], ['PlayfairDisplay-800', '800'],
  ['Manrope-700', '700'], ['Manrope-800', '800'],
]) registerFont(path.join(F, f + '.ttf'), { family: f.startsWith('Playfair') ? 'Playfair Display' : 'Manrope', weight: w });

const { drawFrame } = require2(path.join(BUILD, 'director.js'));
const { buildTimeline } = require2(path.join(BUILD, 'timeline.js'));

const manifestPath = path.join(REPO, 'manifest.json');
const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : { lines: {} };
const tl = buildTimeline(manifest, 30);
const OPTS = { captions: 'off', channelName: 'Beyond Gross Alpha', nextVideoTitle: 'Episode 4: The Next Hidden Number', watermark: false, progressBar: false };

const picks = [
  // UP-V9 (F-CD3) — the FACE key: the character is the channel's CTR asset and
  // none of the four poster keys carried a readable face. The face-cam insert
  // frame (closest to the eyebrow-raise beat) becomes the fifth A/B candidate
  // (benchmark: CTR 6-10% suggested-feed norm; face+number keys are the
  // finance-explainer standard).
  ['poster-face', (() => { const b = tl.beats.find((x) => x.beat.scene.type === 'hostFace'); return b ? b.startMs + 1600 : 410000; })()],
  ['poster-hook-numerals', 2500],
  ['poster-host', (() => { const b = tl.beats.find((x) => x.beat.scene.type === 'host'); return b ? b.startMs + 5000 : 60000; })()],
  ['poster-hero-chart', (() => { const b = tl.beats.find((x) => x.beat.scene.type === 'signatureCurve'); return b ? b.startMs + 17000 : 400000; })()],
  ['poster-hierarchy', (() => { const b = tl.beats.find((x) => x.beat.scene.type === 'hierarchy'); return b ? b.startMs + 30000 : 1250000; })()],
];

const canvas = createCanvas(1920, 1080);
const ctx = canvas.getContext('2d');
const outDir = path.join(REPO, 'thumbnails');
fs.mkdirSync(outDir, { recursive: true });
for (const [name, tMs] of picks) {
  drawFrame(ctx, tl, Math.round(tMs), OPTS);
  const small = createCanvas(1280, 720);
  small.getContext('2d').drawImage(canvas, 0, 0, 1280, 720);
  fs.writeFileSync(path.join(outDir, name + '.jpg'), small.toBuffer('image/jpeg', 88));
  console.log('thumbnail:', name);
}
console.log('thumbnails → thumbnails/ (5 poster keys)');
