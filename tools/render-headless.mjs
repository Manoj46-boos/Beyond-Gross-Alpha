/**
 * U12 — headless frame renderer (Kaggle/CPU, no browser).
 * Renders a CHUNK of the timeline to JPEG frames with node-canvas — the exact
 * same drawFrame the browser renders. Run N processes in parallel with
 * different --from/--to (see tools/kaggle_render.py) to fill a Kaggle session.
 *
 * Usage:
 *   node tools/render-headless.mjs --from 0 --to 43940 --fps 30 --out chunks/c0
 *   node tools/render-headless.mjs --manifest manifest.json --fps 24 --scale 720
 */
import { execSync } from 'child_process';
import { createRequire } from 'module';
import { createCanvas, registerFont } from 'canvas';
import fs from 'fs';
import path from 'path';
import url from 'url';

const require = createRequire(import.meta.url);
const REPO = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(REPO, '.qa-build');

function arg(name, def) {
  const i = process.argv.indexOf('--' + name);
  return i >= 0 ? process.argv[i + 1] : def;
}
const fromF = Number(arg('from', 0));
const toF = Number(arg('to', Number.MAX_SAFE_INTEGER));
const fps = Number(arg('fps', 30));
const scale = Number(arg('scale', 1080)); // 1080 | 720
const outDir = arg('out', path.join(REPO, 'chunks', `${fromF}-${toF}`));
const manifestPath = arg('manifest', '');

// ── compile the engine once (same file list as the QA harness) ──
if (!fs.existsSync(BUILD)) {
  execSync(
    ['node_modules/.bin/tsc',
      'src/lib/engine/easing.ts', 'src/lib/engine/theme.ts', 'src/lib/engine/stage.ts',
      'src/lib/engine/fx.ts', 'src/lib/engine/stickman.ts', 'src/lib/engine/charts.ts',
      'src/lib/engine/textfx.ts', 'src/lib/engine/score.ts', 'src/lib/engine/timeline.ts',
      'src/lib/engine/script-data.ts', 'src/lib/engine/scene-context.ts',
      'src/lib/engine/scenes-open.ts', 'src/lib/engine/scenes-host.ts', 'src/lib/engine/scenes-drag.ts',
      'src/lib/engine/scenes-tlh.ts', 'src/lib/engine/scenes-wrapper.ts', 'src/lib/engine/scenes-final.ts',
      'src/lib/engine/director.ts',
      '--outDir', BUILD, '--module', 'commonjs', '--moduleResolution', 'node',
      '--target', 'es2022', '--skipLibCheck', '--esModuleInterop', '--resolveJsonModule'].join(' '),
    { stdio: 'inherit', cwd: REPO }
  );
}

// ── browser shims (grain tiles / DOF buffer) ──
globalThis.document = { createElement: () => createCanvas(256, 256) };
globalThis.OffscreenCanvas = class { constructor(w, h) { return createCanvas(w, h); } };

// ── fonts ──
const F = path.join(REPO, 'public/fonts');
for (const [f, w] of [['PlayfairDisplay-500', '500'], ['PlayfairDisplay-600', '600'], ['PlayfairDisplay-700', '700'], ['PlayfairDisplay-800', '800'], ['PlayfairDisplay-900', '900'], ['Manrope-400', '400'], ['Manrope-500', '500'], ['Manrope-600', '600'], ['Manrope-700', '700'], ['Manrope-800', '800']]) {
  registerFont(path.join(F, `${f}.ttf`), { family: f.startsWith('Playfair') ? 'Playfair Display' : 'Manrope', weight: w });
}

const { drawFrame } = require(path.join(BUILD, 'director.js'));
const { buildTimeline } = require(path.join(BUILD, 'timeline.js'));

// ── manifest → timeline (real TTS durations when provided, QA estimates otherwise) ──
let manifest = { lines: {} };
if (manifestPath && fs.existsSync(manifestPath)) {
  manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
} else {
  // QA word-timing estimate so the render works with no TTS at all
  const { SCRIPT } = require(path.join(BUILD, 'script-data.js'));
  const { splitSentences } = require(path.join(BUILD, 'easing.js'));
  const estWords = (text) => {
    const words = text.split(/\s+/);
    let t = 0;
    return words.map((w) => {
      const d = Math.min(680, 170 + w.replace(/[^A-Za-z0-9$%.,-]/g, '').length * 55);
      const item = { t, d, w };
      t += d + 15;
      return item;
    });
  };
  SCRIPT.forEach((chapter, ci) => {
    chapter.beats.forEach((beat, bi) => {
      if (!beat.vo.trim()) return;
      splitSentences(beat.vo).forEach((text, si) => {
        const words = estWords(text);
        manifest.lines[`${ci}-${bi}-${si}`] = {
          key: 'qa',
          durationMs: words.length ? words[words.length - 1].t + words[words.length - 1].d : 800,
          words,
        };
      });
    });
  });
}

const W = Math.round((scale / 1080) * 1920), H = scale;
const tl = buildTimeline(manifest, fps);
const totalFrames = tl.totalFrames;
const OPTS = { captions: 'karaoke', channelName: 'Beyond Gross Alpha', nextVideoTitle: 'Episode 4: The Next Hidden Number', watermark: true, progressBar: true };

fs.mkdirSync(outDir, { recursive: true });
const canvas = createCanvas(W, H);
const ctx = canvas.getContext('2d');
const lo = Math.max(0, fromF), hi = Math.min(totalFrames - 1, toF);
const t0 = Date.now();
// R2/F-03 — RESUME: a killed worker (OOM/session limit) no longer loses hours.
// A frame file that already exists AND is not truncated (JPEGs from this
// pipeline are ~60-400KB; a mid-write kill leaves <20KB) is skipped, so
// re-running the same --from/--to chunk finishes only the missing tail.
const MIN_JPEG_BYTES = 20000;
let skipped = 0;
for (let f = lo; f <= hi; f++) {
  const outFile = path.join(outDir, `f${String(f).padStart(6, '0')}.jpg`);
  const st = fs.existsSync(outFile) ? fs.statSync(outFile) : null;
  if (st && st.size >= MIN_JPEG_BYTES) { skipped++; continue; }
  drawFrame(ctx, tl, f * (1000 / fps), OPTS);
  const buf = canvas.toBuffer('image/jpeg', { quality: 90 });
  // write to a temp name then rename: a kill mid-write can never leave a
  // plausible-looking truncated frame behind for the resume pass to trust
  fs.writeFileSync(outFile + '.part', buf);
  fs.renameSync(outFile + '.part', outFile);
  if ((f - lo - skipped) % 500 === 0) {
    const rate = (f - lo + 1 - skipped) / ((Date.now() - t0) / 1000);
    console.error(`[${fromF}-${toF}] frame ${f}/${hi} — ${rate.toFixed(2)} fps (${skipped} resumed)`);
  }
}
console.log(`chunk ${lo}-${hi} done: ${hi - lo + 1} frames (${skipped} resumed, ${hi - lo + 1 - skipped} drawn) in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
