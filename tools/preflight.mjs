#!/usr/bin/env node
/**
 * [REVIEW FIX F-10 / U1 / U10] preflight — the first thing every entrypoint
 * runs. The orchestrator previously died mid-pipeline on missing tool files;
 * this turns that into a five-second actionable error, verifies the engine
 * compiles, and caches the build.
 *
 * Usage: node tools/preflight.mjs [--rebuild]
 * Exit 0 = ready to render. Exit 1 = the exact missing list is printed.
 */
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import url from 'url';

const REPO = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(REPO, '.qa-build');

const REQUIRED_TOOLS = [
  'tools/tts-manifest.py',
  'tools/render-frames.mjs',
  'tools/render-video.mjs',
  'tools/flash-gate.mjs',
  'tools/alpha-hygiene.mjs',
  'tools/source-lint.py',
  'tools/make-thumbnails.mjs',
  // [L1 fix] the three new measured gates ship with the pipeline
  'tools/eye-gate.mjs',
  'tools/contrast-gate.mjs',
  'tools/audio-gate.mjs',
];
const REQUIRED_ENGINE = [
  'src/lib/engine/theme.ts', 'src/lib/engine/easing.ts', 'src/lib/engine/fx.ts',
  'src/lib/engine/scene-context.ts', 'src/lib/engine/charts.ts', 'src/lib/engine/score.ts',
  'src/lib/engine/pacing.ts', 'src/lib/engine/scenes-final.ts', 'src/lib/engine/director.ts',
  'src/lib/engine/stickman.ts', 'src/lib/engine/timeline.ts', 'src/lib/engine/script-data.ts',
];
const REQUIRED_ASSETS = ['public/fonts/Manrope-700.ttf', 'public/fonts/PlayfairDisplay-700.ttf'];

const missing = [...REQUIRED_TOOLS, ...REQUIRED_ENGINE, ...REQUIRED_ASSETS, 'package.json', 'tsconfig.json']
  .filter((f) => !fs.existsSync(path.join(REPO, f)));
if (missing.length) {
  console.error('render blocked - missing files:\n  ' + missing.join('\n  '));
  process.exit(1);
}

// compile once (skip when fresh unless --rebuild)
const ENGINE_FILES = [...REQUIRED_ENGINE,
  'src/lib/engine/stage.ts', 'src/lib/engine/textfx.ts', 'src/lib/engine/audio.ts',
  'src/lib/engine/scenes-open.ts', 'src/lib/engine/scenes-host.ts', 'src/lib/engine/scenes-drag.ts',
  'src/lib/engine/scenes-tlh.ts', 'src/lib/engine/scenes-wrapper.ts', 'src/lib/engine/scenes-figure.ts'];
const newestSrc = Math.max(...ENGINE_FILES.map((f) => fs.statSync(path.join(REPO, f)).mtimeMs));
const buildMarker = path.join(BUILD, '.compiled');
const buildTime = fs.existsSync(buildMarker) ? fs.statSync(buildMarker).mtimeMs : -1;
if (process.argv.includes('--rebuild') || newestSrc > buildTime || !fs.existsSync(path.join(BUILD, 'director.js'))) {
  fs.rmSync(BUILD, { recursive: true, force: true });
  fs.mkdirSync(BUILD, { recursive: true });
  try {
    execSync(['node_modules/.bin/tsc', ...ENGINE_FILES, '--outDir', BUILD, '--module', 'commonjs',
      '--moduleResolution', 'node', '--target', 'es2022', '--skipLibCheck',
      '--esModuleInterop', '--resolveJsonModule'].join(' '), { stdio: 'inherit', cwd: REPO });
  } catch (e) {
    // type errors still emit JS; only fail hard when the build is unusable
    if (!fs.existsSync(path.join(BUILD, 'director.js'))) {
      console.error('preflight: engine compile produced no output');
      process.exit(1);
    }
    console.error('preflight: engine compiled with type warnings');
  }
  fs.writeFileSync(buildMarker, 'ok');
  console.log('preflight: engine compiled → .qa-build');
} else {
  console.log('preflight: build fresh (.qa-build)');
}
console.log('preflight: OK — all tools, engine modules and fonts present');
