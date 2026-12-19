// Render short motion clips: node tools/render-clip.mjs --t 56 --dur 8 --out clip.mp4 --w 1280
// Renders realtime frames through drawFrame at 30fps, pipes to ffmpeg.
import { spawn } from 'child_process';
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import url from 'url';

const REPO = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(REPO, '.qa-build');
const args = process.argv.slice(2);
const arg = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const FPS = 30;
const T0 = parseFloat(arg('--t', '0')) * 1000;
const DUR = parseFloat(arg('--dur', '6')) * 1000;
const OUT = arg('--out', 'clip.mp4');
const W = parseInt(arg('--w', '1280'), 10);
const H = Math.round((W / 16) * 9);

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
const manifest = JSON.parse(fs.readFileSync(path.join(REPO, 'manifest.json'), 'utf8'));
const tl = buildTimeline(manifest, FPS);
const OPTS = { captions: 'karaoke', channelName: 'Beyond Gross Alpha', nextVideoTitle: 'Episode 4: The Next Hidden Number', watermark: true, progressBar: true };
const RW = 1920, RH = 1080;
const canvas = createCanvas(RW, RH);
const ctx = canvas.getContext('2d');
const ff = spawn('ffmpeg', [
  '-y', '-loglevel', 'error',
  '-f', 'rawvideo', '-pix_fmt', 'bgra', '-s', `${RW}x${RH}`, '-r', String(FPS), '-i', '-',
  '-vf', `scale=${W}:${H}`,
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p',
  OUT,
], { stdio: ['pipe', 'inherit', 'inherit'] });
const n = Math.round((DUR / 1000) * FPS);
for (let i = 0; i < n; i++) {
  drawFrame(ctx, tl, Math.round(T0 + (i * 1000) / FPS), OPTS);
  const buf = canvas.toBuffer('raw');
  if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
}
ff.stdin.end();
await new Promise((r) => ff.on('close', r));
console.log(`wrote ${OUT} (${n} frames, ${(DUR / 1000).toFixed(1)}s @ ${W}x${H})`);
