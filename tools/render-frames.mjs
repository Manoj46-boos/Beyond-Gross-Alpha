/**
 * Offline QA harness — renders frames WITHOUT a browser (node-canvas).
 * Compiles the engine once with tsc to .qa-build/, shims document/OffscreenCanvas,
 * registers the bundled fonts, builds a synthetic timeline (no TTS needed) and
 * draws frames at given times.
 *
 * Usage:
 *   node tools/render-frames.mjs --out evidence --times 2000,6000,15000
 *   node tools/render-frames.mjs --out evidence --segments "0-8s,120-130s" --step 0.5
 */
import { execSync } from 'child_process';
import { createRequire } from 'module';
import { createCanvas, registerFont, loadImage } from 'canvas';
import fs from 'fs';
import path from 'path';
import url from 'url';

const require = createRequire(import.meta.url);

const REPO = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const BUILD = process.env.QA_BUILD || path.join(REPO, ".qa-build");
const OUT = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : path.join(REPO, 'evidence');

// ── compile the engine once ──
const files = [
  'src/lib/engine/easing.ts', 'src/lib/engine/theme.ts', 'src/lib/engine/stage.ts',
  'src/lib/engine/fx.ts', 'src/lib/engine/stickman.ts', 'src/lib/engine/charts.ts',
  'src/lib/engine/textfx.ts', 'src/lib/engine/score.ts', 'src/lib/engine/timeline.ts',
  'src/lib/engine/script-data.ts', 'src/lib/engine/scene-context.ts',
  'src/lib/engine/scenes-open.ts', 'src/lib/engine/scenes-host.ts', 'src/lib/engine/scenes-drag.ts',
  'src/lib/engine/scenes-tlh.ts', 'src/lib/engine/scenes-wrapper.ts', 'src/lib/engine/scenes-final.ts',
  'src/lib/engine/thumbnail.ts',
  'src/lib/engine/director.ts',
];
if (process.argv.includes('--rebuild') || !fs.existsSync(BUILD)) {
  fs.rmSync(BUILD, { recursive: true, force: true });
  execSync(
    ['node_modules/.bin/tsc', ...files, '--outDir', BUILD, '--module', 'commonjs',
     '--moduleResolution', 'node', '--target', 'es2022', '--skipLibCheck',
     '--esModuleInterop', '--resolveJsonModule'].join(' '),
    { stdio: 'inherit', cwd: REPO }
  );
}

// ── browser shims (grain tiles / DOF buffer) ──
globalThis.document = { createElement: () => createCanvas(256, 256) };
globalThis.OffscreenCanvas = class { constructor(w, h) { return createCanvas(w, h); } };

// ── fonts ──
const F = path.join(REPO, 'public/fonts');
registerFont(path.join(F, 'PlayfairDisplay-500.ttf'), { family: 'Playfair Display', weight: '500' });
registerFont(path.join(F, 'PlayfairDisplay-600.ttf'), { family: 'Playfair Display', weight: '600' });
registerFont(path.join(F, 'PlayfairDisplay-700.ttf'), { family: 'Playfair Display', weight: '700' });
registerFont(path.join(F, 'PlayfairDisplay-800.ttf'), { family: 'Playfair Display', weight: '800' });
registerFont(path.join(F, 'PlayfairDisplay-900.ttf'), { family: 'Playfair Display', weight: '900' });
registerFont(path.join(F, 'Manrope-400.ttf'), { family: 'Manrope', weight: '400' });
registerFont(path.join(F, 'Manrope-500.ttf'), { family: 'Manrope', weight: '500' });
registerFont(path.join(F, 'Manrope-600.ttf'), { family: 'Manrope', weight: '600' });
registerFont(path.join(F, 'Manrope-700.ttf'), { family: 'Manrope', weight: '700' });
registerFont(path.join(F, 'Manrope-800.ttf'), { family: 'Manrope', weight: '800' });

const { drawFrame, drawIdleFrame } = require(path.join(BUILD, 'director.js'));
const { SCRIPT } = require(path.join(BUILD, 'script-data.js'));
const { buildTimeline } = require(path.join(BUILD, 'timeline.js'));
const { splitSentences } = require(path.join(BUILD, 'easing.js'));
const { GRAPHIC_PROBE } = require(path.join(BUILD, 'theme.js'));
const { pacingViolations } = require(path.join(BUILD, 'timeline.js'));
// U1c (frame-quality audit) — the pointer render-gate probe (rod tip + datum
// published by dataSceneFigure every frame).
const { POINTER_PROBE } = require(path.join(BUILD, 'scenes-figure.js'));

// synthetic manifest — word-timing estimates, no TTS needed for QA
function estWords(text) {
  const words = text.split(/\s+/);
  let t = 0;
  return words.map((w) => {
    const d = Math.min(680, 170 + w.replace(/[^A-Za-z0-9$%.,-]/g, '').length * 55);
    const item = { t, d, w };
    t += d + 15;
    return item;
  });
}
const manifest = { lines: {} };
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
const tl = buildTimeline(manifest, 30);
console.log(`QA timeline: ${(tl.durationMs / 60000).toFixed(1)} min · ${tl.totalFrames} frames · ${tl.beats.length} beats`);
// U-04 (frame-review P2.3) — the 6-second law surfaced by the gate:
// every beat whose average time-per-sentence exceeds 6.5s is listed for a
// declared per-sentence restage. Warnings, not failures (pacing is partly
// script-level), but a push that ADDS one is visible in CI output.
const pacing = pacingViolations(tl);
for (const pv of pacing) console.log(`  ⏱ PACING ${pv}`);

const OPTS = { captions: 'karaoke', channelName: 'Beyond Gross Alpha', nextVideoTitle: 'Episode 4: The Next Hidden Number', watermark: true, progressBar: true };

fs.mkdirSync(OUT, { recursive: true });
const canvas = createCanvas(1920, 1080);
const ctx = canvas.getContext('2d');

// ── Phase 4.4, law #2 — dev-only text-collision checker ──
// THE LAW: no two text BASELINES within 24px of each other anywhere.
// Every readable text draw on the MAIN canvas is measured into a per-frame
// registry (anchor transformed through the live CTM — text inside
// translate/scale/rotate contexts lands at its true screen position).
// Violation = two draws from DIFFERENT lines whose baselines are < 24px
// apart AND whose x-ranges overlap ≥ 8px. Same-line draws (baseline Δ < 6px
// — kinetic word replacements riding one caption line) are exempt by
// design; decorative ghost text (alpha < 0.35) and fully off-canvas boxes
// are excluded. --check-text turns any violation into a non-zero exit.
const CHECK_TEXT = process.argv.includes('--check-text');
const textBoxes = [];
const graphicBoxes = [];
const seenDraws = new Set();
let textViolations = 0;
// U1c/U2/S9 gates (frame-quality audit) — rod-tip + caption-band + dark-frame
// violations share this counter; a non-zero count fails the sweep (exit 1).
let gateViolations = 0;
if (CHECK_TEXT) {
  // manual affine matrix — mirrors every translate/scale/rotate/transform
  // call so recorded text anchors land at true screen coordinates
  const M = [1, 0, 0, 1, 0, 0];
  const mul = (m, a, b, c, d, e, f) => [
    m[0] * a + m[2] * b, m[1] * a + m[3] * b,
    m[0] * c + m[2] * d, m[1] * c + m[3] * d,
    m[0] * e + m[2] * f + m[4], m[1] * e + m[3] * f + m[5],
  ];
  const wrap = (name, args) => {
    if (name === 'translate') Object.assign(M, mul(M, 1, 0, 0, 1, args[0], args[1]));
    else if (name === 'scale') Object.assign(M, mul(M, args[0], 0, 0, args[1], 0, 0));
    else if (name === 'transform') Object.assign(M, mul(M, ...args));
    else if (name === 'setTransform') Object.assign(M, args.length === 1 ? [...args[0]] : args);
    else if (name === 'rotate') {
      const c = Math.cos(args[0]), s = Math.sin(args[0]);
      Object.assign(M, mul(M, c, s, -s, c, 0, 0));
    }
  };
  for (const name of ['translate', 'scale', 'rotate', 'transform', 'setTransform']) {
    const orig = ctx[name].bind(ctx);
    ctx[name] = (...a) => { wrap(name, a); return orig(...a); };
  }
  const origSave = ctx.save.bind(ctx);
  const origRestore = ctx.restore.bind(ctx);
  const stack = [];
  ctx.save = () => { stack.push([...M]); return origSave(); };
  ctx.restore = () => { const m = stack.pop(); if (m) Object.assign(M, m); return origRestore(); };
  const origFill = ctx.fillText.bind(ctx);
  const origStroke = ctx.strokeText.bind(ctx);
  const record = (text, x, y) => {
    const s = String(text);
    if (!s.trim()) return;
    if ((ctx.globalAlpha ?? 1) < 0.35) return; // decorative ghost / watermark fade
    const key = `${s}|${x.toFixed(1)}|${y.toFixed(1)}`;
    if (seenDraws.has(key)) return; // stroke+fill passes of the same string
    seenDraws.add(key);
    const m = ctx.measureText(s);
    if (!m.width) return;
    const sx = x * M[0] + y * M[2] + M[4];
    const sy = x * M[1] + y * M[3] + M[5];
    const fs = Number((ctx.font.match(/(\d+(?:\.\d+)?)px/) ?? [])[1] ?? 16) * Math.hypot(M[0], M[1]);
    const align = ctx.textAlign || 'left';
    const w = m.width * Math.hypot(M[0], M[1]);
    let x0 = sx;
    if (align === 'center') x0 = sx - w / 2;
    else if (align === 'right') x0 = sx - w;
    textBoxes.push({ text: s, x0, x1: x0 + w, base: sy, fs });
  };
  ctx.fillText = (t, x, y, ...rest) => { record(t, x, y); origFill(t, x, y, ...rest); };
  ctx.strokeText = (t, x, y, ...rest) => { record(t, x, y); origStroke(t, x, y, ...rest); };
  // FIX H2 (frame audit) — graphic-vs-text proximity: record rect/circle
  // graphics with their engine ownership tag (GRAPHIC_PROBE.tag — cards,
  // veils, tracks, rings own their overlaps; bare diamonds, dots, tiles and
  // props do not), so text sitting on a non-owned graphic is a violation.
  const toScreen = (x, y, w, h) => {
    const px = [x, x + w, x, x + w], py = [y, y, y + h, y + h];
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let k = 0; k < 4; k++) {
      const sx = px[k] * M[0] + py[k] * M[2] + M[4];
      const sy = px[k] * M[1] + py[k] * M[3] + M[5];
      x0 = Math.min(x0, sx); x1 = Math.max(x1, sx);
      y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
    }
    return { x0, x1, y0, y1 };
  };
  const recordGraphic = (box) => {
    if ((ctx.globalAlpha ?? 1) < 0.35) return;
    const w = box.x1 - box.x0, h = box.y1 - box.y0;
    if (w < 8 || h < 8) return; // hairlines and dots are not proximity hazards
    // S3 gate fix (audit) — an OWNED stage-sized fill (tagged 'stage') paints
    // OVER everything recorded before it: the paintStage room and the chapter
    // card's navy room both own the full frame, so stale scene graphics under
    // them must not be flagged against the card's text (the GRAPHIC
    // PROXIMITY false-positives on chapter-card walk-ons). This check must
    // run BEFORE the full-screen-wash skip below (a 1920x1080 room is itself
    // "a wash" and would return early otherwise).
    if (GRAPHIC_PROBE.tag === 'stage' && w >= 0.9 * 1920 && h >= 0.9 * 1080) {
      graphicBoxes.length = 0;
      return;
    }
    if (w * h > 600000) return; // full-screen washes / stage gradients
    if (box.x1 < 0 || box.x0 > 1920 || box.y1 < 0 || box.y0 > 1080) return;
    const traceW = Number(process.env.GATE_TRACE || 0);
    if (traceW > 0 && w >= traceW) console.log(`  [trace tag=${GRAPHIC_PROBE.tag} ${w.toFixed(0)}×${h.toFixed(0)} @${box.x0.toFixed(0)},${box.y0.toFixed(0)}]\n`, new Error().stack.split('\n').slice(2, 6).join('\n'));
    graphicBoxes.push({ ...box, tag: GRAPHIC_PROBE.tag });
  };
  const origFillRect = ctx.fillRect.bind(ctx);
  const origStrokeRect = ctx.strokeRect.bind(ctx);
  const origArc = ctx.arc.bind(ctx);
  ctx.fillRect = (x, y, w, h, ...rest) => { recordGraphic(toScreen(x, y, w, h)); return origFillRect(x, y, w, h, ...rest); };
  ctx.strokeRect = (x, y, w, h, ...rest) => { recordGraphic(toScreen(x, y, w, h)); return origStrokeRect(x, y, w, h, ...rest); };
  ctx.arc = (x, y, r, a0, a1, ...rest) => {
    if (r >= 8 && (a1 ?? Math.PI * 2) - a0 >= Math.PI * 1.9) recordGraphic(toScreen(x - r, y - r, r * 2, r * 2));
    return origArc(x, y, r, a0, a1, ...rest);
  };
}
function auditTextFrame(tMs, sceneType) {
  // ── U1c gate (frame-quality audit) — ROD TIP: the pointer may never land
  // below the floor line (groundY = H·0.885 = 955.8) or off-frame. The S2
  // class (taxRates t≈288s, washSale t≈602s — the rod pointing into the
  // floor) is gated, not hoped away. Runs on every rendered frame.
  if (POINTER_PROBE.tip) {
    const tp = POINTER_PROBE.tip;
    if (tp.y > 945.8 || tp.x < 8 || tp.x > 1912 || tp.y < 8) {
      gateViolations++;
      console.log(`  ⚠ ROD TIP t=${(tMs / 1000).toFixed(1)}s [${sceneType}] tip lands at (${tp.x.toFixed(0)}, ${tp.y.toFixed(0)}) — below the floor line or off-frame`);
    }
  }
  // U-10 (BGA audit report Part 3 item 10) — POINTER-CONTACT gate: when a
  // datum is live, the pointer is the ROD (not the laser) and the figure is
  // not mid-windup, the rendered tip must sit within 90px of the datum. The
  // floor-aiming class (rod pointing below/away from its datum) measured 18%
  // of pointer-active seconds in the audit — it is gated now, not hoped away.
  if (POINTER_PROBE.tip && POINTER_PROBE.datum && !POINTER_PROBE.laserOn && POINTER_PROBE.pointMode && !POINTER_PROBE.lead) {
    const tp = POINTER_PROBE.tip, dm = POINTER_PROBE.datum;
    const sameRect = (POINTER_PROBE.beamObstacles || []).some((o) =>
      tp.x > o.x && tp.x < o.x + o.w && tp.y > o.y && tp.y < o.y + o.h &&
      dm.x > o.x && dm.x < o.x + o.w && dm.y > o.y && dm.y < o.y + o.h);
    const aim = POINTER_PROBE.aim ?? dm; // U1-r4 — the tip is audited against the BENT aim
    const miss = Math.hypot(tp.x - aim.x, tp.y - aim.y);
    if (miss > 90 && !sameRect) {
      gateViolations++;
      console.log(`  ⚠ POINTER CONTACT t=${(tMs / 1000).toFixed(1)}s [${sceneType}] tip (${tp.x.toFixed(0)}, ${tp.y.toFixed(0)}) misses aim (${aim.x.toFixed(0)}, ${aim.y.toFixed(0)}) by ${miss.toFixed(0)}px`);
    }
  }
  // UP-8 (report) — FIGURE-CLIP gate: the presenter's drawn silhouette
  // (half-span 210·rig/1.8 local) may never cross the 40px frame margin.
  // The memoCard/plumbing half-cut class (verified t≈215s/835s) is gated,
  // not hoped away. Runs on every rendered frame with a stance probe.
  if (POINTER_PROBE.stance) {
    const st = POINTER_PROBE.stance;
    // half-span = drawn silhouette half-width ≈ 45 local (torso 36 + far-arm
    // sliver), scaled by rig — NOT the arm+rod reach (that's the stand-clear
    // side, toward the scene, not the frame edge)
    const left = st.px - 45 * st.rig;
    if (left < 40) {
      gateViolations++;
      console.log(`  ⚠ FIGURE CLIP t=${(tMs / 1000).toFixed(1)}s [${sceneType}] stance ${st.px.toFixed(0)} rig ${st.rig} — silhouette left edge ${left.toFixed(0)}px crosses the 40px margin`);
    }
  }
  // UP-8 (report) — BEAM-INTO-TEXT gate: a drawn sight line may never END
  // inside a declared protected rect (the benchmarkBar class — the beam that
  // crossed the whole benchmark fill, verified t≈1275s).
  if (POINTER_PROBE.beamEnd && !POINTER_PROBE.beamSuppressed && POINTER_PROBE.beamObstacles) {
    const be = POINTER_PROBE.beamEnd;
    for (const o of POINTER_PROBE.beamObstacles) {
      if (be.x > o.x + 6 && be.x < o.x + o.w - 6 && be.y > o.y + 6 && be.y < o.y + o.h - 6) {
        gateViolations++;
        console.log(`  ⚠ BEAM IN TEXT t=${(tMs / 1000).toFixed(1)}s [${sceneType}] beam end (${be.x.toFixed(0)}, ${be.y.toFixed(0)}) lands inside a declared rect (${o.x},${o.y} ${o.w}×${o.h})`);
        break;
      }
    }
  }
  // F-07 (visual review) — CONTACT-MARK gate: when the engine publishes a live
  // mark alpha (the UP-A always-on contact dot), the rendered frame must show
  // the gold dot at the datum. The no-mark frame class (the steady 14px ring
  // measured near-invisible at 720p) is gated, not hoped away. Window scan is
  // 44px around the datum; the 6px dot yields ~113 px of goldBright.
  const markScan = POINTER_PROBE.markPos ?? POINTER_PROBE.datum; // U1-r2 — the director's last-draw layer paints at markPos
  const inCardQA = tl.chapterCards.some((c) => tMs >= c.startMs && tMs < c.endMs); // the walk-on owns the frame during cards
  if (markScan && POINTER_PROBE.pointMode && !POINTER_PROBE.lead && (POINTER_PROBE.markA ?? 0) > 0.5 && !inCardQA) {
    const dm = markScan;
    const R = 44;
    const gx = Math.max(0, Math.round(dm.x - R)), gy = Math.max(0, Math.round(dm.y - R));
    const gw = Math.min(1920 - gx, R * 2), gh = Math.min(1080 - gy, R * 2);
    const img = gw > 0 && gh > 0 ? ctx.getImageData(gx, gy, gw, gh).data : null;
    let gold = 0;
    if (img) {
      for (let i = 0; i < img.length; i += 4) {
        if (img[i] > 170 && img[i + 1] > 130 && img[i + 2] < 160 && img[i] > img[i + 2] + 60) gold++;
      }
    }
    if (gold < 6) {
      gateViolations++;
      console.log(`  ⚠ CONTACT MARK t=${(tMs / 1000).toFixed(1)}s [${sceneType}] datum (${dm.x.toFixed(0)}, ${dm.y.toFixed(0)}) markA ${POINTER_PROBE.markA.toFixed(2)} — ${gold} gold px in the 88px window, dot not rendered`);
    }
  }
  if (!CHECK_TEXT) return;
  for (let i = 0; i < textBoxes.length; i++) {
    for (let j = i + 1; j < textBoxes.length; j++) {
      const a = textBoxes[i], b = textBoxes[j];
      if (Math.abs(a.base - b.base) < 6) continue; // one line — by design
      if (a.x1 < -40 || a.x0 > 1960 || a.base < -40 || a.base > 1120) continue; // off-canvas
      if (b.x1 < -40 || b.x0 > 1960 || b.base < -40 || b.base > 1120) continue;
      if (Math.abs(a.base - b.base) >= 24) continue; // THE LAW: ≥24px apart
      const ox = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
      if (ox >= 8) {
        textViolations++;
        console.log(`  ⚠ TEXT COLLISION t=${(tMs / 1000).toFixed(1)}s [${sceneType}] "${a.text}" × "${b.text}" baseline Δ${Math.abs(a.base - b.base).toFixed(0)}px, x-overlap ${ox.toFixed(0)}px @y(${a.base.toFixed(0)}/${b.base.toFixed(0)})`);
      }
    }
  }
  // FIX H2 rule A — off-canvas: no text bbox may cross the frame edge minus
  // 40px (also catches clipped numerals like the old D5/T1 thumbnail bug).
  for (const a of textBoxes) {
    const top = a.base - a.fs * 0.78, bot = a.base + a.fs * 0.28;
    if (a.x0 < 40 || a.x1 > 1880 || top < 40 || bot > 1040) {
      textViolations++;
      console.log(`  ⚠ EDGE CROSSING t=${(tMs / 1000).toFixed(1)}s [${sceneType}] "${a.text}" bbox x(${a.x0.toFixed(0)}..${a.x1.toFixed(0)}) y(${top.toFixed(0)}..${bot.toFixed(0)}) inside the 40px frame margin`);
    }
  }
  // FIX H2 rule B — graphic proximity: no text bbox may overlap a NON-OWNED
  // graphic's bbox by more than 8px (owned = cards, veils, tracks, rings —
  // tagged by the engine while it draws them).
  for (const a of textBoxes) {
    const ty0 = a.base - a.fs * 0.78, ty1 = a.base + a.fs * 0.28;
    for (const g of graphicBoxes) {
      if (g.tag !== 'none') continue; // owned backdrop / intentional ring
      const ox = Math.min(a.x1, g.x1) - Math.max(a.x0, g.x0);
      const oy = Math.min(ty1, g.y1) - Math.max(ty0, g.y0);
      if (ox > 8 && oy > 8) {
        textViolations++;
        console.log(`  ⚠ GRAPHIC PROXIMITY t=${(tMs / 1000).toFixed(1)}s [${sceneType}] "${a.text}" overlaps a graphic g(${(g.x1 - g.x0).toFixed(0)}×${(g.y1 - g.y0).toFixed(0)} @${g.x0.toFixed(0)},${g.y0.toFixed(0)}) by ${ox.toFixed(0)}×${oy.toFixed(0)}px`);
      }
    }
  }
  // FIX H1 (frame audit) — the sweep was blind: seenDraws (stroke+fill dedupe)
  // was built once per PROCESS and never reset, so after the first frame every
  // recurring string was skipped and the comparison set emptied — a 293-frame
  // sweep reported zero violations while a single-frame run caught 3. Reset
  // both registries every frame.
  // U2/S1 gate (frame-quality audit) — CAPTION BAND: no scene text bbox may
  // land with its bottom inside the caption pill's upper band (792..860)
  // AFTER the camera transform. Caption-pill words (baselines ≥ 864) and the
  // source chips (baseline 1030) are outside the checked band by geometry.
  for (const a of textBoxes) {
    const bot = a.base + a.fs * 0.28;
    if (a.base < 858 && bot > 792 && bot < 860) {
      gateViolations++;
      console.log(`  ⚠ CAPTION BAND t=${(tMs / 1000).toFixed(1)}s [${sceneType}] "${a.text}" baseline ${a.base.toFixed(0)} bottom ${bot.toFixed(0)} crosses the caption pill zone`);
    }
  }
  seenDraws.clear();
  graphicBoxes.length = 0;
  textBoxes.length = 0;
}

let times = [];
const ti = process.argv.indexOf('--times');
if (ti >= 0) {
  times = process.argv[ti + 1].split(',').map(Number);
} else {
  const si = process.argv.indexOf('--segments');
  const stepS = Number(process.argv[process.argv.indexOf('--step') + 1] ?? 0.5);
  const segs = si >= 0 ? process.argv[si + 1].split(',').map((s) => s.trim()) : null;
  if (segs) {
    for (const seg of segs) {
      const m = seg.match(/^(\d+)-(\d+)s?$/);
      const a = Number(m?.[1] ?? 0), b = Number(m?.[2] ?? 5);
      for (let t = a; t <= b; t += stepS) times.push(t * 1000);
    }
  } else {
    // B2 fix (BGA visual audit S3) — a bare --step used to mean '0-10s': the
    // render-blocking text gate swept 2 frames of a 23.7-min film and PASSED.
    // With no --segments, sweep the FULL timeline so the gate cannot
    // silently shrink again.
    for (let t = 0; t <= tl.durationMs / 1000; t += stepS) times.push(t * 1000);
  }
}

const CHECK_DARK = process.argv.includes('--check-dark');
// U7-1 — the 40-floor FAIL set is the held-frame classes the report's C8
// defines (statement family, cards, end/quiet, the SEC/heartbeat/rehook
// peaks, and the presenter stage). Chart data scenes are dark by ROOM design
// (the navy field dominates the mean; their gold ink carries the contrast) —
// they report, they do not fail.
const HOLD_LUMA = new Set(['statement', 'finalLines', 'turnCard', 'policyRisk', 'quietBeat', 'titleCard', 'chapterCard', 'endScreen', 'secCase', 'rehook', 'heartbeat', 'host', 'hostFace', 'coldOpen', 'brokerageStatement', 'feeChips', 'c7-ls2b', 'c7-elm-b', 'c7-elm2']);
const HOLD_KEY = new Set(['c7-ls2b', 'c7-elm-b', 'c7-elm2']);

for (const tMs of times) {
  drawFrame(ctx, tl, tMs, OPTS);
  const beat = tl.beats.find((b) => tMs >= b.startMs && tMs < b.endMs);
  const sceneType = beat ? beat.beat.scene.type : '-';
  auditTextFrame(tMs, sceneType);
  // U7-1 (visual review Part 3) — the luma floor gate runs on EVERY sampled
  // frame, not just the last one: the SEC-case collision and the sub-floor
  // emotional peaks all lived between the old probe's single sample. A held
  // beat under 40/255 mean luminance fails the sweep (coldOpen exempt — its
  // hook veil is by design); 40-44 warns.
  if (CHECK_DARK) {
    const im = ctx.getImageData(0, 0, 1920, 1080).data;
    let sum = 0, n = 0;
    for (let i = 0; i < im.length; i += 64) {
      sum += 0.2126 * im[i] + 0.7152 * im[i + 1] + 0.0722 * im[i + 2];
      n++;
    }
    const lum = sum / n;
    // F-02/UP-B — coldOpen is no longer exempt: the hook veil lifts it above
    // the floor, so the film's first 30s is gated like every other held beat.
    const holdChecked = sceneType !== '-'
      && (HOLD_LUMA.has(sceneType) || (beat && HOLD_KEY.has(String(beat.beat.scene.sceneKey ?? ''))));
    if (holdChecked && lum < 40) {
      gateViolations++;
      console.log(`  ⚠ DARK HOLD t=${(tMs / 1000).toFixed(1)}s [${sceneType}] mean luminance ${lum.toFixed(1)}/255 — under the 40 floor`);
    } else if (holdChecked && lum < 45) {
      console.log(`  ⚠ LUMA FLOOR t=${(tMs / 1000).toFixed(1)}s [${sceneType}] ${lum.toFixed(1)}/255 under the 45 target (warning)`);
    }
  }
  const label = String(Math.round(tMs)).padStart(7, '0');
  const file = path.join(OUT, `f${label}.png`);
  fs.writeFileSync(file, canvas.toBuffer('image/png'));
  console.log(`${path.basename(file)}  t=${(tMs / 1000).toFixed(1)}s  ${sceneType}`);
}
console.log(`wrote ${times.length} frames → ${OUT}`);

// ── Phase 4.4, law #3 support — --contact-sheet: every push produces a 9-up
// sheet you can eyeball in 30 seconds ──
if (process.argv.includes('--contact-sheet')) {
  const frames = fs.readdirSync(OUT).filter((f) => /^f\d+\.png$/.test(f)).sort().slice(0, 9);
  if (frames.length) {
    const TW = 640, TH = 360, PAD = 8, CAP = 22;
    const sheet = createCanvas(TW * 3 + PAD * 4, (TH + CAP) * 3 + PAD * 4);
    const s = sheet.getContext('2d');
    s.fillStyle = '#0b0e16';
    s.fillRect(0, 0, sheet.width, sheet.height);
    for (let i = 0; i < frames.length; i++) {
      const img = await loadImage(path.join(OUT, frames[i]));
      const x = PAD + (i % 3) * (TW + PAD), y = PAD + Math.floor(i / 3) * (TH + CAP + PAD);
      s.drawImage(img, x, y, TW, TH);
      s.fillStyle = '#d8b25c';
      s.font = 'bold 14px Manrope';
      s.fillText(frames[i].replace('f', 't=').replace('.png', '') + 'ms', x + 2, y + TH + 15);
    }
    fs.writeFileSync(path.join(OUT, 'contact-sheet.jpg'), sheet.toBuffer('image/jpeg'), {});
    console.log(`contact sheet → ${path.join(OUT, 'contact-sheet.jpg')}`);
  }
}

if (CHECK_TEXT) {
  if (textViolations > 0) {
    console.error(`✗ text-collision gate FAILED: ${textViolations} violation(s)`);
    process.exit(1);
  }
  console.log('✓ text-collision gate PASSED: zero cross-line intersections');
}
// U9 gate (frame-quality audit) — DARK FRAME probe: superseded by the
// per-frame DARK HOLD gate inside the render loop (U7-1), which measures
// every sampled frame. This block keeps only the summary line.
if (process.argv.includes('--check-dark')) {
  console.log('  ✓ dark-frame probe ran per-frame (U7-1: every sampled frame measured)');
}
if (gateViolations > 0) {
  console.error(`✗ frame gates FAILED: ${gateViolations} violation(s)`);
  process.exit(1);
}
console.log('✓ frame gates PASSED (rod-tip · caption-band' + (process.argv.includes('--check-dark') ? ' · dark-frame' : '') + ')');

