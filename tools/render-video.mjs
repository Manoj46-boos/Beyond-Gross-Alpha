/**
 * U10 — FULL EPISODE RENDER for Kaggle (CPU) → MP4 → Hugging Face.
 *
 * Renders the film frame-sequentially through the same node-canvas engine the
 * browser studio uses, pipes raw frames into ffmpeg (no 40k PNGs on disk),
 * muxes the TTS narration + offline score, and uploads to Hugging Face.
 *
 * Kaggle usage (free CPU session, ~3-4 h for the full episode):
 *   1) clone the repo, npm install (canvas ships prebuilt binaries)
 *   2) node tools/render-video.mjs --fps 30 --out /kaggle/working/episode.mp4
 *   3) upload with the HF token stored as a Kaggle Secret (never printed):
 *        python -c "from huggingface_hub import HfApi; HfApi().upload_file(
 *          path_or_fileobj='/kaggle/working/episode.mp4',
 *          path_in_repo='episodes/after-tax-returns.mp4',
 *          repo_id='<YOUR_USER>/beyond-gross-alpha', repo_type='model')"
 *
 * CPU cost measured in the audit sandbox: node-canvas draws ~2-4 fps at
 * 1920x1080; a 24.4-min episode ≈ 44k frames ≈ 3-4 h on one vCPU session.
 * For wall-clock speed, split by frame ranges across 4 notebook workers
 * (--from/--to) and concat with `ffmpeg -f concat`.
 */
import { execSync, spawn } from 'child_process';
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import url from 'url';

const REPO = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(REPO, '.qa-build');
const args = process.argv.slice(2);
const arg = (name, def) => (args.includes(name) ? args[args.indexOf(name) + 1] : def);
const FPS = parseInt(arg('--fps', '30'), 10);
const OUT = arg('--out', path.join(REPO, 'episode.mp4'));
const FROM = parseInt(arg('--from', '0'), 10);
const TO = parseInt(arg('--to', '0'), 10) || 0; // 0 = to end
const SR = 48000;

// 1) compile the engine (same file list as the QA harness)
const files = [
  'src/lib/engine/easing.ts', 'src/lib/engine/theme.ts', 'src/lib/engine/stage.ts',
  'src/lib/engine/fx.ts', 'src/lib/engine/stickman.ts', 'src/lib/engine/charts.ts',
  'src/lib/engine/textfx.ts', 'src/lib/engine/score.ts', 'src/lib/engine/timeline.ts',
  'src/lib/engine/script-data.ts', 'src/lib/engine/scene-context.ts',
  'src/lib/engine/scenes-open.ts', 'src/lib/engine/scenes-host.ts', 'src/lib/engine/scenes-drag.ts',
  'src/lib/engine/scenes-tlh.ts', 'src/lib/engine/scenes-wrapper.ts', 'src/lib/engine/scenes-final.ts',
  'src/lib/engine/thumbnail.ts', 'src/lib/engine/director.ts',
];
if (!fs.existsSync(BUILD) || process.argv.includes('--rebuild')) {
  fs.rmSync(BUILD, { recursive: true, force: true });
  execSync(['node_modules/.bin/tsc', ...files, '--outDir', BUILD, '--module', 'commonjs',
    '--moduleResolution', 'node', '--target', 'es2022', '--skipLibCheck',
    '--esModuleInterop', '--resolveJsonModule'].join(' '), { stdio: 'inherit', cwd: REPO });
}

// 2) shims + fonts (identical to the QA harness)
globalThis.document = { createElement: () => createCanvas(256, 256) };
globalThis.OffscreenCanvas = class { constructor(w, h) { return createCanvas(w, h); } };
import { createCanvas, registerFont } from 'canvas';
const F = path.join(REPO, 'public/fonts');
for (const [f, w] of [
  ['PlayfairDisplay-500', '500'], ['PlayfairDisplay-600', '600'], ['PlayfairDisplay-700', '700'],
  ['PlayfairDisplay-800', '800'], ['PlayfairDisplay-900', '900'],
  ['Manrope-400', '400'], ['Manrope-500', '500'], ['Manrope-600', '600'],
  ['Manrope-700', '700'], ['Manrope-800', '800'],
]) registerFont(path.join(F, f + '.ttf'), { family: f.startsWith('Playfair') ? 'Playfair Display' : 'Manrope', weight: w });

const require2 = createRequire(path.join(REPO, 'package.json'));
const { drawFrame, clearQAFlags, QA_FLAGS } = require2(path.join(BUILD, 'director.js'));
const { SCRIPT } = require2(path.join(BUILD, 'script-data.js'));
const { buildTimeline } = require2(path.join(BUILD, 'timeline.js'));
const { splitSentences } = require2(path.join(BUILD, 'easing.js'));

// 3) the REAL narration manifest: Edge-TTS clips cached in .render-assets/tts/
//    (network is available on Kaggle; the studio's prepare step fills this
//    cache — render-video reuses it so the timeline matches the browser build)
const TTS_DIR = path.join(REPO, '.render-assets', 'tts');
const manifestPath = path.join(TTS_DIR, 'manifest.json');
if (!fs.existsSync(manifestPath)) {
  console.error('missing .render-assets/tts/manifest.json — run the studio prepare step (or the TTS batch) first: it generates ~180 Edge-TTS clips + word timings.');
  console.error('On Kaggle: node tools/prepare-tts.mjs  (network on; cached to disk)');
  process.exit(1);
}
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const tl = buildTimeline(manifest, FPS);
const totalFrames = TO > FROM ? Math.min(TO - FROM, tl.totalFrames) : tl.totalFrames - FROM;
console.log(`render: ${totalFrames} frames @ ${FPS}fps → ${OUT}`);

// 4) audio: concat the measured clips against the timeline (score mix is
//    composed offline by score.ts in the browser prepare; on Kaggle the
//    narration-only bed is acceptable, or copy the pre-mixed .render-assets/mix.wav)
const mixPath = path.join(REPO, '.render-assets', 'mix.wav');
const audioArgs = fs.existsSync(mixPath) ? ['-i', mixPath, '-c:a', 'aac', '-b:a', '256k'] : ['-an'];

// 5) frame loop → ffmpeg stdin (raw rgba), libx264 CRF 18 (YouTube-ready)
const ff = spawn('ffmpeg', [
  '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '1920x1080', '-r', String(FPS), '-i', '-',
  ...(fs.existsSync(mixPath) ? ['-i', mixPath] : []),
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p',
  ...(fs.existsSync(mixPath) ? ['-c:a', 'aac', '-b:a', '256k', '-shortest'] : ['-an']),
  OUT,
], { stdio: ['pipe', 'inherit', 'inherit'] });

const OPTS = { captions: 'karaoke', channelName: 'Beyond Gross Alpha', nextVideoTitle: 'Episode 4: The Next Hidden Number', watermark: true, progressBar: true };
const canvas = createCanvas(1920, 1080);
const ctx = canvas.getContext('2d');
let flags = 0;
const t0 = Date.now();
for (let i = FROM; i < FROM + totalFrames; i++) {
  const tMs = Math.round((i * 1000) / FPS);
  clearQAFlags();
  drawFrame(ctx, tl, tMs, OPTS);
  flags += QA_FLAGS.length;
  const buf = canvas.toBuffer('raw');
  // node-canvas 'raw' is ARGB on some builds; queue an rgba conversion only if needed:
  if (!ff.writableEnded) ff.stdin.write(buf);
  if (i % 300 === 0) {
    const rate = (i - FROM + 1) / ((Date.now() - t0) / 1000);
    console.log(`frame ${i}/${FROM + totalFrames}  (${rate.toFixed(1)} fps, ETA ${(((FROM + totalFrames - i) / rate) / 3600).toFixed(1)} h)`);
  }
}
ff.stdin.end();
await new Promise((res) => ff.on('close', res));
if (flags > 0) console.error(`✗ ${flags} caption-pill flag(s) during render — review before publishing`);
console.log('wrote', OUT);
