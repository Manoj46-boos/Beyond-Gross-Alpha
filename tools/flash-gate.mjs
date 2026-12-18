#!/usr/bin/env node
/**
 * [REVIEW FIX F-03/U2] flash-gate — the dedicated probe for the full-frame
 * flash class the review measured at t≈385s: softBloom's negative-alpha
 * envelope renders fully opaque in node-canvas (the shipping renderer) while
 * Chromium clamps it invisible. Samples the whole timeline densely around
 * known bloom events and fails the build on any near-white frame.
 * Runs as its own tool so the orchestrator can call it BEFORE the
 * multi-hour render (the report's "a red gate aborts here, not after").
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
const { createCanvas } = require2('canvas');
const { drawFrame } = require2(path.join(BUILD, 'director.js'));
const { buildTimeline } = require2(path.join(BUILD, 'timeline.js'));

const manifestPath = path.join(REPO, 'manifest.json');
const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : { lines: {} };
const tl = buildTimeline(manifest, 30);
const OPTS = { captions: 'karaoke', channelName: 'Beyond Gross Alpha', nextVideoTitle: 'Episode 4: The Next Hidden Number', watermark: true, progressBar: true };
const canvas = createCanvas(960, 540);
const ctx = canvas.getContext('2d');

// dense sampling: every 250ms inside ±3s of each scene-group start (where
// bloom/reveal effects fire) + every 5s baseline
const samples = [];
for (let i = 1; i < tl.beats.length; i++) {
  const s = tl.beats[i].startMs / 1000;
  for (let d = -3; d <= 3; d += 0.25) samples.push(s + d);
}
for (let s = 0; s < tl.durationMs / 1000; s += 5) samples.push(s);

let flashed = 0, n = 0;
for (const s of samples) {
  if (s < 0 || s > tl.durationMs / 1000) continue;
  drawFrame(ctx, tl, Math.round(s * 1000), OPTS);
  const d = ctx.getImageData(0, 0, 960, 540).data;
  let acc = 0;
  for (let i = 0; i < d.length; i += 64) acc += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  const mean = acc / (d.length / 64);
  n++;
  if (mean > 200) { flashed++; console.error(`FLASH at t=${s.toFixed(2)}s (mean ${mean.toFixed(0)})`); }
}
console.log(`flash-gate: ${n} samples, ${flashed} flash frame(s)`);
process.exit(flashed > 0 ? 1 : 0);
