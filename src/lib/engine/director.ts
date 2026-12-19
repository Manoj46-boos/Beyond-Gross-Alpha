/**
 * AURUM director — drawFrame: the exact frame composition.
 * stage → camera → scene → dust/bloom → part cards → captions → source chips →
 * watermark → progress → vignette/grain → fades.
 */

import { Timeline, beatAt, chapterAt } from './timeline';
import { BeatSpec } from './script-data';
import { CaptionLine, drawCaptions, drawSourceChip, drawWatermark, drawBrandLockup, drawProgressBar, CaptionStyle } from './textfx';
import { PALETTE, rgba, setFont, tagGraphic, glowBlob, HEADLINE_RECTS, resetFrameBoxes, FOCAL_STATE, setActiveCtx } from './theme';
import { setChapterIdx } from './roompresets'; // U-5 act rooms
import { LAST_TITLE_RECT } from './charts'; // REVIEW FIX — the measured title rect drives the camera's left-margin guard
import { clamp01, easeOutCubic, easeInOutSine, drift, window4, hash01 } from './easing';
import { paintStage, paintLedgerDesk, toneOf } from './stage';
import { restageHotZone, RESTAGE_FALLBACK } from './pacing';
import { setCamState, goldDust, bokehField, drawGrain, vignette, dofPass, lightBlade, scalePunch, softBloom, godRays } from './fx';
import { SceneCtx, SceneDrawer } from './scene-context';
import { splitSentences } from './easing';
import { SCRIPT, FIGURE_SCENE_TYPES } from './script-data';
import { resetPointerProbe, POINTER_PROBE } from './scenes-figure'; // U1/Q2 — per-frame probe reset + mark publish

import { coldOpenScene, gapBarsScene, titleCardScene, rehookScene, statementScene, turnCardScene, quietBeatScene, policyRiskScene, finalLinesScene, circleBackScene } from './scenes-open';
import { hostScene, hostSceneFace, drawChapterWalkOn } from './scenes-host';
import { brokerageStatementScene, feeChipsScene, memoCardScene, taxRatesScene, turnoverBarsScene, growthCurvesScene, characterMatrixScene, signatureCurveScene, benchmarkBarScene } from './scenes-drag';
import { locationMapScene, trapTileScene, iraSplitScene, bpsCompareScene, tlhMechanicScene, washSaleScene, waterfallScene, eraBarsScene, vendorCompareScene, wealthfrontCaseScene, decayCurveScene, secCaseScene } from './scenes-tlh';
import { plumbingScene, heartbeatScene, distribBarsScene, taxManagedScene, pitchDeckScene, diMosaicScene, diDecayScene, exchangeFundScene, longShortScene, elmVerdictScene } from './scenes-wrapper';
import { stepUpScene, hierarchyScene, fiveQuestionsScene, endScreenScene } from './scenes-final';

export const SCENES: Record<string, SceneDrawer> = {
  coldOpen: coldOpenScene,
  gapBars: gapBarsScene,
  titleCard: titleCardScene,
  rehook: rehookScene,
  statement: statementScene,
  turnCard: turnCardScene,
  quietBeat: quietBeatScene,
  policyRisk: policyRiskScene,
  finalLines: finalLinesScene,
  circleBack: circleBackScene,
  host: hostScene,
  hostFace: hostSceneFace, // U4 — the emotional close-up insert scene
  brokerageStatement: brokerageStatementScene,
  feeChips: feeChipsScene,
  memoCard: memoCardScene,
  taxRates: taxRatesScene,
  turnoverBars: turnoverBarsScene,
  growthCurves: growthCurvesScene,
  characterMatrix: characterMatrixScene,
  signatureCurve: signatureCurveScene,
  benchmarkBar: benchmarkBarScene,
  locationMap: locationMapScene,
  trapTile: trapTileScene,
  iraSplit: iraSplitScene,
  bpsCompare: bpsCompareScene,
  tlhMechanic: tlhMechanicScene,
  washSale: washSaleScene,
  waterfall: waterfallScene,
  eraBars: eraBarsScene,
  vendorCompare: vendorCompareScene,
  wealthfrontCase: wealthfrontCaseScene,
  decayCurve: decayCurveScene,
  secCase: secCaseScene,
  plumbing: plumbingScene,
  heartbeat: heartbeatScene,
  distribBars: distribBarsScene,
  taxManaged: taxManagedScene,
  pitchDeck: pitchDeckScene,
  diMosaic: diMosaicScene,
  diDecay: diDecayScene,
  exchangeFund: exchangeFundScene,
  longShort: longShortScene,
  elmVerdict: elmVerdictScene,
  stepUp: stepUpScene,
  hierarchy: hierarchyScene,
  fiveQuestions: fiveQuestionsScene,
  endScreen: endScreenScene,
};

export interface RenderOptions {
  captions: 'karaoke' | 'simple' | 'off';
  channelName: string;
  nextVideoTitle: string;
  watermark: boolean;
  progressBar: boolean;
}

// ── scene groups (consecutive beats sharing sceneKey) ────────────────────────
interface Group { startMs: number; endMs: number; beatIdx: number; sceneKey: string; }
let groupsCache: { tl: Timeline; groups: Group[] } | null = null;
function computeGroups(tl: Timeline): Group[] {
  if (groupsCache && groupsCache.tl === tl) return groupsCache.groups;
  const groups: Group[] = [];
  let i = 0;
  while (i < tl.beats.length) {
    let j = i;
    const key = tl.beats[i].beat.scene.sceneKey;
    while (j + 1 < tl.beats.length && tl.beats[j + 1].beat.scene.sceneKey === key) j++;
    groups.push({ startMs: tl.beats[i].startMs, endMs: tl.beats[j].endMs, beatIdx: i, sceneKey: key });
    i = j + 1;
  }
  groupsCache = { tl, groups };
  return groups;
}
function groupAt(groups: Group[], tMs: number): Group | null {
  for (const g of groups) {
    if (tMs >= g.startMs && tMs < g.endMs) return g;
  }
  return groups.length ? groups[groups.length - 1] : null;
}

// ── camera ───────────────────────────────────────────────────────────────────
export interface CamResult { dx: number; dy: number; scale: number; }
function cameraFor(group: Group, gt: number, d: number, chapterIdx: number): CamResult {
  const p = clamp01(gt / Math.max(1, d));
  const type = SCRIPT[chapterIdx]?.beats[group.beatIdx]?.scene?.type ?? 'host';
  const key = group.sceneKey;
  // personality by family
  let zBase = 1.0, zTarget = 0.045;
  if (type === 'statement' || type === 'finalLines' || type === 'turnCard' || type === 'policyRisk') { zBase = 0.97; zTarget = 0.06; }
  else if (type === 'coldOpen') { zBase = 1.02; zTarget = 0.07; }
  else if (type === 'host') { zBase = 1.0; zTarget = 0.035; }
  else if (type === 'secCase' || type === 'elmVerdict') { zBase = 1.0; zTarget = 0.028; }
  // D14/U4.3 — depth-aware camera: layered scenes (the figure, the room, cards)
  // keep the full personality; flat data layouts get L-09's calibrated push —
  // the old caps (0.018 zoom / ±18px) sat below the perception threshold at
  // phone size, so ~70% of the runtime paid for motion without the benefit.
  // Still NO entry whip on flat scenes; the 2.2% punch stays everywhere.
  const layered = key === 'host' || key === 'coldOpen' || key === 'endScreen' || key === 'quietBeat' || key === 'titleCard' || key === 'chapterCard';
  // P2f (BGA visual review L9) — the flat-scene zoom cap rises 0.048 → 0.06:
  // the old cap computed to ~1.0-1.1× effective zoom after the full-content
  // clamp, so the 8s close-up alternation never registered at phone size —
  // the runtime paid for motion without the benefit. 0.06 lets the
  // alternation cross the perception threshold while the bbox clamp keeps
  // every declared element on-frame. (Benchmark: a felt visual change every
  // 3-8s — the working editing norm.)
  if (!layered) zTarget = Math.min(zTarget, 0.075); // [A1 fix] 0.06 → 0.075: the flat-scene zoom must cross the perception threshold on the FIRST frames too (benchmark: the hook's first 3 s decide the scroll — motion the eye files as static spends the most expensive window)
  const scale = zBase + zTarget * easeInOutSine(p);
  const driftBase = type.startsWith('statement') || type === 'finalLines' ? 0.12 : type === 'coldOpen' ? 0.35 : 0.6;
  // FIX M3 — camera drift raised ×1.5 (34→51, 15→22, layered 46→69, 26→39):
  // the drift is a life signal and now registers at viewing distance.
  // CE-2 (review) — drift amplitudes halve: with the U-2 recomposition swaps
  // and the per-sentence punches now carrying the felt changes, the ambient
  // sine was motion-without-information (the wobble read on static holds).
  // 96→56 / 69→44 / 38→26 / 39→22 keeps camera life inside the informative
  // layer instead of competing with it.
  const dx = drift(gt, 1) * (layered ? 44 * driftBase : 56);
  const dy = drift(gt, 7) * (layered ? 22 : 26);
  // entry whip only where there is a subject to track (host/chapter cards)
  const whip = gt < 340 && layered ? (1 - easeOutCubic(gt / 340)) * 26 : 0;
  const dir = (group.beatIdx % 2 === 0 ? 1 : -1);
  // K4 (review fix) — chain whip-in: related scenes enter with a shared
  // directional glide (dx from ±64 -> 0 over 700ms, easeOut) so the act's
  // internal cuts read as authored rhymes, not bare punches
  const WHIP_CHAINS = new Set(['taxRates', 'turnoverBars', 'growthCurves', 'signatureCurve', 'locationMap', 'iraSplit', 'bpsCompare', 'plumbing', 'heartbeat']);
  const chainWhip = WHIP_CHAINS.has(type) ? Math.sin(Math.PI * clamp01(gt / 700)) * -dir * 64 : 0;
  return { dx: dx + whip * dir + chainWhip, dy, scale: Math.min(1.10, scale) };
}

// AUDIT K-01 — house-grid fallback rect for long scenes that don't declare a
// payoff rect: the whole content column, guaranteed on-frame (fit ≈ 1.12).
const DEFAULT_CLOSEUP = { x: 140, y: 210, w: 1640, h: 620 };

// FIX F4 — FULL-CONTENT BBOX per scene family. The close-up transform now
// clamps THE WHOLE COMPOSITION on-frame — title, cards, annotations AND the
// figure margin where the scene carries one (FIX F5) — not only the payoff
// rect. Declared from each scene's real layout extents (title band 130..290,
// content bottom ≤ 770, figure span x 45..345 / ground reflection to ~1000).
// Scenes not listed use the conservative default. The payoff rect remains the
// FOCUS: the camera still aims at it, but the zoom is capped by what keeps
// every declared element visible — no more half-compositions.
const DEFAULT_FULL = { x: 130, y: 125, w: 1660, h: 875 };
const SCENE_FULL_BBOX: Record<string, { x: number; y: number; w: number; h: number }> = {
  gapBars: { x: 230, y: 130, w: 1580, h: 610 },
  feeChips: { x: 185, y: 130, w: 1705, h: 610 },
  memoCard: { x: 100, y: 215, w: 1405, h: 580 }, // S3 gate fix (audit) — includes the left human-fear paragraph column (the old bbox started at the memo card, so close-up phases slid the paragraph to x≈32)
  taxRates: { x: 130, y: 125, w: 1780, h: 700 }, // S9 follow-up (gate sweep) — the assumption footnote reaches x=1901 and y=790: the old 1660×655 bbox let the close-up phase push it past the margin (t≈285s)
  growthCurves: { x: 120, y: 125, w: 1690, h: 875 },
  signatureCurve: { x: 45, y: 125, w: 1465, h: 875 },
  waterfall: { x: 45, y: 125, w: 1835, h: 875 },
  vendorCompare: { x: 185, y: 125, w: 1415, h: 620 },
  bpsCompare: { x: 185, y: 125, w: 1690, h: 650 }, // S9 follow-up — the right-column note wraps to x≈1842 (the old 1210 bbox under-declared it; t≈530s)
  locationMap: { x: 130, y: 125, w: 1755, h: 655 }, // S9 follow-up — the ROTH column's chips reach x≈1918 (t≈440s)
  distribBars: { x: 45, y: 125, w: 1730, h: 875 },
  heartbeat: { x: 45, y: 125, w: 1875, h: 875 }, // S9 follow-up — the $48B card reaches x≈1862: declared so the close-up clamp protects it
  taxManaged: { x: 185, y: 125, w: 1640, h: 615 },
  pitchDeck: { x: 180, y: 125, w: 1705, h: 625 },
  exchangeFund: { x: 45, y: 125, w: 1670, h: 875 },
  longShort: { x: 185, y: 125, w: 1625, h: 640 },
  benchmarkBar: { x: 130, y: 125, w: 1730, h: 655 }, // S9 follow-up 2 — the ghost row's value text reaches x≈1835 (t≈1265s)
  rehook: { x: 45, y: 125, w: 1840, h: 875 }, // S9 follow-up 2 — the ghost PART numeral reaches x≈1880
  plumbing: { x: 45, y: 125, w: 1880, h: 875 }, // S9 follow-up 2 — the promise ribbon text reaches x≈1880
  hierarchy: { x: 185, y: 125, w: 1545, h: 645 },
  finalLines: { x: 130, y: 125, w: 1660, h: 655 },
  statement: { x: 45, y: 125, w: 1900, h: 875 }, // S9 follow-up 3 — statementAnchor's ghost PART numeral reaches x≈1886
  turnCard: { x: 45, y: 125, w: 1900, h: 875 },
  policyRisk: { x: 45, y: 125, w: 1900, h: 875 },
};

// ── frame ────────────────────────────────────────────────────────────────────
export function drawFrame(
  ctx: CanvasRenderingContext2D, tl: Timeline, tMs: number, opts: RenderOptions
): void {
  const W = 1920, H = 1080;
  const t = clamp01(tMs / tl.durationMs) * tl.durationMs;

  // R2/U-06 — CANVAS-SIZE TRUTH: drawFrame always drew the 1920×1080 design
  // space and scaled by the CONSTANTS (a no-op), never by the canvas's real
  // size — any backing store below 1920×1080 silently rendered the design's
  // TOP-LEFT CROP (the repo's own `--scale 720` Kaggle fallback shipped
  // cropped frames; verified gold pixels to the last column at 720p). The
  // base transform now reads the canvas; the 1920×1080 browser/encode path
  // is bit-identical (scale 1.0).
  const cw = (ctx.canvas && ctx.canvas.width) || W;
  const chh = (ctx.canvas && ctx.canvas.height) || H;

  // UP-V9 — rotate the headline registry: the camera guard below clamps on the
  // PREVIOUS frame's measured rects (the scene draws after the camera here).
  HEADLINE_RECTS.prev = HEADLINE_RECTS.cur;
  HEADLINE_RECTS.cur = [];

  ctx.save();
  ctx.clearRect(0, 0, cw, chh);
  ctx.fillStyle = PALETTE.bg1;
  ctx.fillRect(0, 0, cw, chh);
  ctx.scale(cw / W, chh / H);

  // U1/Q2 (review fix) — per-frame probe reset: scenes that never run
  // dataSceneFigure (host, face-cam, cards) inherit no stale pointer state,
  // so the QA gates audit only frames that actually publish (the ~40
  // stale-probe contact-mark violations in the shipped sweep were this class).
  resetPointerProbe();
  resetFrameBoxes(); // BUG-1 — the frame's panel registry restarts every frame (feeds scenes-figure auto-obstacles)
  FOCAL_STATE.spot = false; // MG-3 — per-frame spotlight state
  setActiveCtx(ctx); // BUG-1 — recordBox maps through the live transform

  const beat = beatAt(tl, t);
  const chapterIdx = beat ? beat.chapter : chapterAt(tl, t);
  setChapterIdx(chapterIdx); // U-5 — scene-level paintStage calls inherit the act room
  const groups = computeGroups(tl);
  const group = groupAt(groups, t);
  const gt = group ? t - group.startMs : 0;
  const gdur = group ? group.endMs - group.startMs : 4000;
  const bt = beat ? t - beat.startMs : 0;

  // camera transform
  const cam = group ? cameraFor(group, gt, gdur, chapterIdx) : { dx: 0, dy: 0, scale: 1 };
  // M-06 — no visual state holds longer than 8 seconds (§6.4): scene groups
  // longer than 12s ALTERNATE two compositions of the same scene — wide panel
  // ↔ close on the narrated element — on a deterministic 8s cadence. The cut
  // re-uses the punch so it reads as an editorial cut, not a zoom. Layered
  // scenes (host / cards / coldOpen) already carry live motion and keep their
  // single composition.
  let camEff = cam;
  let cutPunch = 1;
  let revealPunch = 1;
  if (group && beat && gdur > 8000) { // U2 — the ceiling covers 8-12s holds too (c0-intro2 10.0s held bare under the old 12s gate)
    const sceneType = beat.beat.scene.type;
    const live = ['host', 'coldOpen', 'titleCard', 'chapterCard', 'endScreen', 'quietBeat'].includes(sceneType);
    // UP-4.7 (review report) — the reveal punch: in 12s+ data scenes every
    // sentence boundary fires a felt 2% micro-zoom (160ms) — motion change
    // every 3-5s is what defends the 55%-in-60s retention window.
    if (!live) {
      // U-13 (frame-review §D6) — the reveal punch fires at most once per 4s:
      // on long holds the per-sentence 2% zoom read as nervous when the layout
      // did not change with it (8s law: a felt motion change every 3-5s is the
      // retention benchmark — closer together reads as jitter).
      let lastPunchBl = -4000;
      let punchParity = 0;
      for (const sen of beat.sentences) {
        const bl = sen.startMs - group.startMs;
        if (bl > 0 && bl - lastPunchBl >= 4000) {
          // AD-2 — the reveal amplitude alternates 0.05 / 0.034 by parity: the
          // per-sentence punctuation gains a strong/weak rhythm instead of one
          // uniform tick (rubric AD-2; benchmark: punctuation by register).
          revealPunch = Math.max(revealPunch, scalePunch(gt - bl, 160, punchParity % 2 === 0 ? 0.05 : 0.034));
          punchParity++;
          lastPunchBl = bl;
        }
      }
    }
    if (!live) {
      // U2 (review fix) — the 5-SECOND FELT-CHANGE CEILING. The alternation
      // half-period drops from a fixed 8000ms to min(5000ms, gdur/2) so every
      // long group — including single-sentence beats — recomposes at least
      // twice per 12s instead of holding one wide layout for 8-15s (report
      // F1/F2/T2: five beats held 10.0-15.3s; benchmark: felt change every
      // 3-8s, platform guidance "engaging moments every 20-40s" at minimum).
      // The close phase still fits/caps through the same declared-rect
      // machinery below; only the clock changes.
      const half = Math.min(4000, Math.max(2400, Math.floor(gdur / 3))); // [A2 fix] the felt-change ceiling drops 5000 → 4000ms: the review measured 5-6 s per visual state on the five longest holds; the market cadence is 3-5 s (benchmark: recomposition every 3-5 s on long holds)
      const k = Math.floor(gt / half);
      if (k % 2 === 1) {
        // AUDIT K-01 — the blind close-up (scale 1.30, dx +250) mapped the
        // right-column payoffs past x=1920: the $5.1M badge, "A structural
        // moat.", the 7-year padlock, the FAJ verdict card, "Most pitches
        // can't." — the beats the script is built around — vanished for half
        // the runtime of the longest scenes. Phase 0.1: each scene DECLARES
        // the rect its payoff lives in; the close-up fits that rect (capped
        // at the old zoom) and the offset is content-bbox-clamped so the
        // payoff may never leave the frame. Scenes without a declared rect
        // get the house-grid fallback — everything stays visible.
        // S2/S9 (BGA visual audit) — the 40px CROP allowance was the real
        // text-clipper: with it, the close-up pushed the DECLARED payoff rect
        // past the frame edge and cut narration-critical card text mid-glyph
        // (longShort t≈1140s and decay t≈744s, pixel-verified to x=1910-1919;
        // the same mechanism recomposed memoCard laterally at t≈222s). The
        // clamp now keeps the DECLARED closeup rect fully ON-frame (8px hard
        // margin) — the payoff may never leave the frame (K-01's stated
        // intent); the room around it may crop instead.
        const statementFam = sceneType === 'statement' || sceneType === 'finalLines' || sceneType === 'turnCard' || sceneType === 'policyRisk';
        const cu = (beat.beat.scene.closeup ?? DEFAULT_CLOSEUP) as { x: number; y: number; w: number; h: number };
        let full = SCENE_FULL_BBOX[sceneType] ?? DEFAULT_FULL;
        // FIGURE-IN-FRAME LAW (BGA frame review): the union clamp protected the
        // DECLARED content bbox but not the presenter — memoCard rendered the
        // figure HALF-CUT by the left frame edge for the whole close-up phase
        // (verified t≈215s), and plumbing pushed him to x≈60. On figure scenes
        // the presenter's margin (span x 56..500, head top ~340) joins the
        // union, so no camera phase can crop the character.
        if (FIGURE_SCENE_TYPES.has(sceneType)) {
          full = {
            x: Math.min(full.x, 56),
            y: Math.min(full.y, 268),
            w: Math.max(full.x + full.w, 500) - Math.min(full.x, 56),
            h: Math.max(full.y + full.h, 895) - Math.min(full.y, 268),
          };
        }
      // UP-6 (S-06) — the close-up must CROSS the perception threshold or it
      // is not a cut: the zoom floors at 1.18× (payoff fit, capped 1.30).
      // S9 (frame-quality audit) — the union-fit margin drops 120 → 40px: at
      // 120 the wide-bbox scenes (benchmarkBar/taxRates/waterfall, uw
      // 1660-1835) fitted at 0.92-1.01× — the close phase was a zoom-OUT and
      // the alternation never registered. At 40 the same scenes fit at
      // 1.01-1.12×. The cap and the clamp use the SAME 40px margin (see
      // capU/lo* below), so the zoom gain can never push text inside the
      // 40px frame margin — the brokerageStatement title sat at x=31 in the
      // first after-render with an 8px clamp (gate-caught, fixed same day).
      const m = 40;
        // (full was resolved above, with the figure margin on figure scenes)
        // S2/S3-gate fix (audit) — the clamp rect is the UNION of the declared
        // payoff rect and the scene's full-content bbox: a payoff-only clamp
        // slid the scene's TITLE (signatureCurve t≈405s) and side paragraphs
        // (memoCard t≈200s) inside the 40px margin during close-up phases —
        // 78 gate EDGE violations, all one class. The zoom keeps the union
        // fully on-frame with the 40px text margin; the floor applies only
        // when the union fits at it.
        const ux0 = Math.min(cu.x, full.x), uy0 = Math.min(cu.y, full.y);
        const ux1 = Math.max(cu.x + cu.w, full.x + full.w), uy1 = Math.max(cu.y + cu.h, full.y + full.h);
        const uw = ux1 - ux0, uh = uy1 - uy0;
        // S9 follow-up (gate sweep) — the fit/cap/clamp margin carries 12px of
        // DRIFT HEADROOM: the close phase adds drift(gt,3)*10 on top of the
        // clamp, which pushed content 1-2px inside the 40px margin on the
        // first after-sweep (brokerageStatement t≈135s). Budget the drift in.
        const cm = m + 12;
        const fitU = Math.min((W - 2 * m) / uw, (H - 2 * m) / uh);
        const capU = Math.min((W - 2 * cm) / uw, (H - 2 * cm) / uh);
        const s = Math.min(statementFam ? 1.22 : 1.30,
          uw * 1.18 <= W - 2 * cm && uh * 1.18 <= H - 2 * cm
            ? Math.max(1.18, Math.min(fitU, capU))
            : Math.min(fitU, capU),
          capU);
        let cdx = -((ux0 + ux1) / 2 - W / 2) * s + drift(gt, 3) * 10;
        let cdy = -((uy0 + uy1) / 2 - H / 2) * s + drift(gt, 9) * 6;
        // CO-1 (premium review) — wide-union scenes whose fit lands below the
        // 1.15 perception floor get a LATERAL PAN toward the payoff side
        // instead of a sub-threshold zoom: the alternation phase reads as a
        // cut-to (punch + lateral move), never a wobble. The union clamp
        // below still bounds the pan to the 40px margin.
        if (s < 1.15) cdx += (cu.x + cu.w / 2 >= W / 2 ? 1 : -1) * 24; // [REVIEW FIX F-27] the 70px lateral read as drift on long holds (iraSplit t≈490s); 24px keeps the cut-to feel inside the film's own drift band (±22px)
        // U-2 OWNER FLIP — every second close phase mirrors the composition:
        // the payoff shifts toward the opposite third, so long scenes alternate
        // close-centre / close-opposite / wide instead of a two-step metronome
        // (the union clamp below bounds the flip inside the 40px margins).
        if (k % 4 === 3) cdx -= (cu.x + cu.w / 2 >= W / 2 ? 1 : -1) * 150;
        // union clamp — the whole union rect stays ≥40px inside the frame
        // even at the drift extremes (headroom above); the U2 caption-guard
        // clamp runs after the branch
        const loX = cm - W / 2 - (ux0 - W / 2) * s;
        const hiX = (W - cm) - W / 2 - (ux1 - W / 2) * s;
        const loY = cm - H / 2 - (uy0 - H / 2) * s;
        const hiY = (H - cm) - H / 2 - (uy1 - H / 2) * s;
        cdx = loX <= hiX ? Math.min(hiX, Math.max(loX, cdx)) : (loX + hiX) / 2;
        cdy = loY <= hiY ? Math.min(hiY, Math.max(loY, cdy)) : (loY + hiY) / 2;
        // [A5 fix — CAMERA TRAVEL, not a jump] the alternation used to switch
        // wide↔close in one frame (a cut the review measured as re-orientation
        // rather than discovery). The camera now TRAVELS between the two
        // framings over 650ms (easeInOutSine): a dolly onto the payoff. The
        // editorial punch still fires — after the travel lands (below).
        const trav = easeInOutSine(clamp01((gt - k * half) / 650));
        camEff = {
          dx: cam.dx + (cdx - cam.dx) * trav,
          dy: cam.dy + (cdy - cam.dy) * trav,
          scale: cam.scale + (s - cam.scale) * trav,
        };
      }
      // FIX M3 — the cut punch raised to 3.8% (was 3%) with scalePunch's
      // visible 2-frame peak hold — the cut now lands at viewing distance.
      // [A5 fix] the punch follows the travel: it fires as the camera ARRIVES
      // (650ms), so the alternation reads as dolly + settle, never a jump-cut.
      if (k > 0) cutPunch = scalePunch(gt - k * Math.min(4000, Math.max(2400, Math.floor(gdur / 3))) - 650, 200, 0.05); // [A2 fix] clock follows the 4s ceiling
    }
  }
  const punchAge = group ? t - group.startMs : 9999;
  // FIX M3 — the beat-entrance punch raised to 3.6% (was 2.2%), same hold
  // [A6 fix — PUNCTUATION BY FAMILY] every beat used to punch identically (a
  // metronome across 71 beats). The entrance punch now follows the beat's
  // register: statement/rest beats breathe in (0.012), verdict/stamp beats
  // hit harder (0.05), data beats keep the standard 0.036 (benchmark: the
  // score's drops must feel structurally different from a bar landing).
  const famType = beat ? beat.beat.scene.type : 'host';
  // AD-2 (review) — the entrance punch stops being a metronome: the base amp
  // carries a deterministic per-group variation (±35%) and the reveal punches
  // alternate 0.05 / 0.034 by sentence parity, so the film's punctuation
  // breathes instead of ticking uniformly (rubric AD-2).
  const groupSeed = group ? group.startMs : 0;
  const groupVar = 0.8 + 0.45 * hash01(Math.floor(groupSeed / 1000));
  const entranceAmp = (['statement', 'finalLines', 'turnCard', 'policyRisk', 'quietBeat'].includes(famType)
    ? 0.012
    : (famType === 'secCase' || famType === 'elmVerdict') ? 0.05 : 0.036) * groupVar;
  const punch = scalePunch(punchAge, 240, entranceAmp) * cutPunch * revealPunch;
  // AN-4 (review) — the styled pauses earn a camera move: inside any sentence
  // gap ≥1200ms the frame push-ins 1.4% across the hold, so the film's rests
  // breathe instead of stalling (benchmark: a rest is a beat, not a freeze).
  let gapPush = 1;
  if (beat && beat.sentences.length > 1) {
    let gPrevEnd = -1;
    for (const sen of beat.sentences) {
      const s0 = sen.startMs - beat.startMs;
      const s1 = s0 + sen.audioDurMs;
      if (bt >= gPrevEnd && bt < s0 && s0 - gPrevEnd >= 1200 && gPrevEnd >= 0) {
        const k = easeInOutSine(clamp01((bt - gPrevEnd) / (s0 - gPrevEnd)));
        gapPush = 1 + 0.014 * k;
      }
      gPrevEnd = s1;
    }
  }
  if (gapPush !== 1) camEff = { ...camEff, scale: camEff.scale * gapPush };
  // U2/S1 (frame-quality audit) — the caption guard is CAMERA-AWARE.
  // CAPTION_SAFE_TOP (786) is design-space, but scenes render inside this
  // camera transform: scale up to 1.10 (+punches) plus ±22px of drift maps
  // design y=786 to screen y up to ~832 — inside the two-row caption pill
  // whose top sits at 796 (verified: benchmarkBar t≈1269s takeaway half-
  // hidden behind the pill; taxRates t≈288s footnote behind the pill glass).
  // The clamp pulls the frame back up so the guard line never crosses the
  // pill top, at any zoom, drift or punch the engine can produce.
  const GUARD_Y = 786, PILL_TOP = 792;
  const guardScreen = H / 2 + (GUARD_Y - H / 2) * camEff.scale * punch + camEff.dy;
  if (guardScreen > PILL_TOP) {
    camEff = { ...camEff, dy: camEff.dy - (guardScreen - PILL_TOP) };
  }
  // REVIEW FIX (gate round 2) — LEFT-MARGIN GUARD: the alternation's close
  // phase panned the serif title to x=24 on taxManaged (0.5s gate samples
  // t=945/955s — a headline crossing the 40px frame margin). The camera now
  // clamps so the measured title rect keeps >=40px of left margin at any
  // zoom, drift or punch.
  // UP-V9 — generalized text-margin guard: the tracked title rect joins every
  // registered headline rect; BOTH the left and the TOP margin are guarded at
  // any zoom, drift or punch (kills the mid-word headline clips at the frame
  // edges — characterMatrix t≈365s, fiveQuestions t≈1305s).
  {
    const sG = camEff.scale * punch;
    const rectsG = [LAST_TITLE_RECT, ...HEADLINE_RECTS.prev].filter(Boolean);
    if (rectsG.length) {
      const x0min = Math.min(...rectsG.map((r) => W / 2 + camEff.dx + (r.x - W / 2) * sG));
      if (x0min < 40) camEff = { ...camEff, dx: camEff.dx + (40 - x0min) };
      const y0min = Math.min(...rectsG.map((r) => H / 2 + camEff.dy + (r.y - H / 2) * sG));
      if (y0min < 46) camEff = { ...camEff, dy: camEff.dy + (46 - y0min) };
    }
  }
  setCamState(camEff.dx, camEff.dy, camEff.scale * punch);
  ctx.translate(W / 2 + camEff.dx, H / 2 + camEff.dy);
  ctx.scale(camEff.scale * punch, camEff.scale * punch);
  ctx.translate(-W / 2, -H / 2);

  // ── the stage room ──
  const tone = toneOf(chapterIdx);
  const type = beat ? beat.beat.scene.type : 'host';
  const sceneKey = beat ? String(beat.beat.scene.sceneKey ?? '') : '';
  // U7-1 follow-up (independent review) — the SPLIT verdict beats (c7-ls2b,
  // c7-elm-b, c7-elm2) are ~8-16s single-layout holds at 31-32 luma: their
  // whole purpose is a readable verdict frame, so they join the veil set by
  // sceneKey (the evidence stages of the same scene types stay unwashed).
  const DARK_HOLD_KEYS = new Set(['c7-ls2b', 'c7-elm-b', 'c7-elm2']);
  // F-02/UP-B (visual review) — the HOOK joins the veil set: the cold-open
  // numerals beat measured 24.5/255 mean luma, the darkest frames of the film
  // sitting in the first 30s (the opening-cliff window). The light-slate veil
  // is the same one-law lift every other held beat already carries.
  const DARK_HOLD = new Set(['coldOpen', 'secCase', 'rehook', 'heartbeat', 'turnCard', 'endScreen', 'finalLines', 'chapterCard', 'titleCard', 'host', 'hostFace']);
  const darkHold = DARK_HOLD.has(type) || DARK_HOLD_KEYS.has(sceneKey);
  // AD-4 (premium review) — the signature light-blade also ENTERS the chained
  // act scenes (it was exit-only on chapter cards): every chained cut carries
  // the brand transition, so the blade becomes a learnable device across all
  // nine chained families instead of ~8 appearances in 24 minutes.
  const CHAIN_BLADE = new Set(['taxRates', 'turnoverBars', 'growthCurves', 'signatureCurve', 'locationMap', 'iraSplit', 'bpsCompare', 'plumbing', 'heartbeat']);
  const isStatement = ['statement', 'finalLines', 'turnCard', 'policyRisk', 'quietBeat'].includes(type);
  const isFullCard = ['coldOpen', 'titleCard', 'chapterCard'].includes(type);
  if (isStatement) {
    // U6/B1 (review fix) — the statement family plays in the LEDGER DESK room:
    // a warm-lit desk plane with the ledger ruling and a paper/envelope/pen
    // still life, so the film's rest beats live in a physical world instead of
    // the data acts' navy room (benchmark: long-form premium films change
    // rooms per act; the report U6/B1).
    paintLedgerDesk(ctx, W, H, t, { lift: true }); // the UP-4 luma floor stays
  } else {
    paintStage(ctx, W, H, t, {
      tone,
      grid: 1,
      floor: !isFullCard && type !== 'secCase',
      sheen: 0.8, // U4.2 — the sheen sweep stays on through the statement family
      chapterIdx,
      room: !isFullCard && type !== 'titleCard' && type !== 'endScreen',
    });
  }
  // A2 (review fix) — the statement brightness floor is ONE lift, not three
  // stacked washes: the pre-scene bg2 wash (0.42, the milk contributor that
  // sat UNDER the scene ink) is retired; the post-scene 'screen' lift below
  // carries the luma floor instead (its blend math adds ~+11 to the room and
  // <2% to near-white text — report A2: 'milky veils wash statement scenes
  // out'). The slate veil (0.18) and the 0.6 statement vignette stay.

  // B3 (review fix) — a soft pool behind the content column on data scenes:
  // depth from one owned glow (the room already glows behind the figure; the
  // chart column gets its own plane so ink separates from the room)
  const dataRoom = !isStatement && !isFullCard && !['host', 'hostFace', 'endScreen', 'secCase'].includes(type);
  if (dataRoom) {
    glowBlob(ctx, W * 0.62, H * 0.44, W * 0.36, '#2A4470', 0.07);
  }


  // ── scene drawer ──
  if (beat && group) {
    const gBeat: BeatSpec = beat.beat;
    const s = { ...gBeat.scene };
    // speaking state + words
    const speakLocal = bt - beat.speakStartMs;
    const speaking = speakLocal >= 0 && bt < beat.speakEndMs;
    const wordTimes: number[] = [];
    const wordTexts: string[] = [];
    let sentenceId: string | undefined;
    let prevSentenceId: string | undefined;
    let sentenceT = 0;
    let prevStart = -1;
    let startedCount = 0;
    for (const sen of beat.sentences) {
      const local = sen.startMs - beat.startMs;
      if (bt >= local) {
        prevSentenceId = sentenceId;
        prevStart = sentenceId === undefined ? -1 : prevStart;
        if (sentenceId !== undefined) prevStart = local;
        sentenceId = sen.lineId;
        sentenceT = bt - local;
        startedCount++;
      }
      for (const w of sen.words) {
        // WORD-CLOCK FIX — word times from tts-manifest.py (est_words) are
        // SENTENCE-LOCAL (t starts at 0 inside each clip); subtracting
        // beat.startMs from them produced a window that no word ever entered,
        // so wordTimes/wordTexts arrived EMPTY at every scene (the viseme
        // mouth and every word-driven trigger silently dead). Absolutize with
        // the sentence's own start, then map to beat-local.
        const wt = sen.startMs + w.t - beat.startMs;
        if (wt >= speakLocal - 2000 && wt <= speakLocal + 400) {
          wordTimes.push(wt);
          wordTexts.push(w.w);
        }
      }
    }
    void prevStart;
    // D17 — the cadence machinery: which sentence of the beat is playing
    // (0-based) and how many the beat has. Scene drawers key their per-
    // sentence reveals off this instead of holding one layout for 20-40s.
    const sentenceIdx = Math.max(0, startedCount - 1);
    const sentenceCount = beat.sentences.length;

    // R9 (visual audit) — pacing-v3 edit index: the number of editMap
    // thresholds the playing sentence has passed. Scenes key real
    // recompositions off it (the restage border strobe is retired).
    const editMap = (gBeat.scene.editMap as number[] | undefined) ?? null;
    let editIdx = 0;
    if (editMap) {
      for (const m of editMap) if (sentenceIdx >= m) editIdx++;
    }

    const g: SceneCtx = {
      ctx, W, H,
      beatT: bt,
      t: gt,
      d: gdur,
      p: clamp01(gt / Math.max(1, gdur)),
      beatP: clamp01(bt / Math.max(1, beat.endMs - beat.startMs)),
      s,
      beat: gBeat,
      speaking,
      wordTimes,
      wordTexts,
      sentenceId,
      prevSentenceId,
      sentenceT,
      sentenceIdx,
      sentenceCount,
      editIdx,
      // AUDIT R-04 — the script's gesture for this sentence (may be undefined;
      // poseAt then falls back to its sentenceHash pick)
      gesture: gBeat.gestures?.[sentenceIdx],
      channelName: opts.channelName,
      nextVideoTitle: opts.nextVideoTitle,
      chapterIdx,
    };

    const drawer = SCENES[type];
    if (drawer) {
      try { drawer(g); } catch (e) {
        console.error('scene error', type, e);
        // A8 fix (review report) — a swallowed scene error used to ship as a
        // bare room for the whole beat. In headless/QA builds the marker is
        // VISIBLE, so the QA contact sheet can never pass a broken scene.
        if (typeof window === 'undefined') {
          ctx.save();
          ctx.fillStyle = '#E5484D';
          ctx.font = '700 26px Manrope, Arial, sans-serif';
          ctx.fillText(`SCENE ERROR: ${type}`, 60, 60);
          ctx.restore();
        }
      }
    } else {
      hostScene(g);
    }

    // ambient dust layer (scene-independent, screen-space-ish)
    // S-10 — atmosphere cap: on dense data scenes the dust halves (0.5→0.22)
    // and the bokeh field drops its stroked rings — eight stacked layers made
    // chart frames read busy at phone size; the room keeps its depth without
    // competing with data hairlines. Layered/text scenes keep the full look.
    const dataScene = !['host', 'coldOpen', 'endScreen', 'quietBeat', 'titleCard', 'chapterCard'].includes(type) && !isStatement && type !== 'secCase';
    if (!isStatement && type !== 'secCase') {
      goldDust(ctx, W, H, t + chapterIdx * 1300, chapterIdx * 7 + 3, dataScene ? 0.22 : 0.5);
    }
    bokehField(ctx, W, H, t, chapterIdx * 3 + 1, true, isStatement ? 0.5 : (dataScene ? 0.4 : 0.75), !dataScene);

    // UP-4/F11 (report) — SCREEN-SPACE luminance floor: the veil-stacking law
    // measured only +2.3 luma (34.5 → 36.8); the target is ≥45 or ≥+10. A
    // 'screen' composite over the finished scene adds ~+11 to the room while
    // adding <2% to near-white text — contrast preserved by the blend math,
    // not by hope. (Benchmark: held-beat luma floor 45/255.)
    // [REVIEW FIX F-11 / U3] the statement-family 'screen' wash is RETIRED:
    // the room base rose two value steps (theme.ts), which is the report's
    // one-law light floor. The old wash tripled the statement beats' luma
    // (mean ~80 vs ~27) and the family change read as an exposure jump at
    // every scene boundary. The base now carries the floor for every scene.
    void isStatement;

    // UP-4 — the pacing contract: any beat whose average sentence exceeds
    // 2.5s carries a per-sentence hot-zone restage (the D17 sweep marks the
    // content rect at every sentence boundary), so no flagged group holds one
    // static layout for its whole runtime. Scenes with hand-wired per-
    // sentence devices satisfy the law themselves (pacingGateV2); the sweep
    // is additive for them and load-bearing for the rest.
    const perState = (beat.endMs - beat.startMs) / Math.max(1, beat.sentences.length);
    if (perState > 2500) {
      const rect = (gBeat.scene.closeup as { x: number; y: number; w: number; h: number } | undefined) ?? RESTAGE_FALLBACK;
      // S4/U4 — pass the cadence through: the restage now fires the felt
      // boundary flash + "n / m" progress ticks per sentence, not just the dash
      restageHotZone(ctx, rect, sentenceT, { sentenceIdx, sentenceCount });
    }

    // DOF reaction pass on host scenes late in the group (subtle — U1.1:
    // band-limited cheap gaussian, composited at 20% alpha)
    if (type === 'host' && gt > gdur * 0.7) {
      dofPass(ctx, W, H, 0.2);
    }
  }

  ctx.restore(); // exit camera

  // ── screen-space furniture ──
  ctx.save();
  ctx.scale(W / 1920, H / 1080);

  // REVIEW FIX (MG-4) — the LAST-DRAW contact mark moved BELOW the
  // vignette/grain pass: the vignette at 0.75 dimmed the gold dot below the
  // contact-mark gate's detection threshold on left-frame datums (pitchDeck
  // t=990s: pixel measured (164,141,75) vs the full-strength read — the
  // repo's own sweep FAILED its gate there). The mark now draws after
  // vignette/grain at guaranteed strength; see the mark block below the
  // grain pass.

  // F-04/UP-C (visual review) — the CLOSE-UP SPOTLIGHT. The 8s alternation's
  // zoom measured sub-perceptual on wide-bbox scenes (union-clamp capped the
  // fit at ~1.0-1.1×), so the "cut" never registered. During the close phase
  // a gold corner-tick frame now hugs the camera-transformed payoff rect:
  // the market-standard focus-card read (a framed "look here" state change,
  // not a zoom). Zero occlusion — ticks and a hairline only. Same 8s clock,
  // same declared-closeup gate as the alternation branch above.
  if (group && beat && gdur > 8000 && beat.beat.scene.closeup) { // U2 — focus-card follows the same gate
    const sceneType2 = beat.beat.scene.type;
    const live2 = ['host', 'coldOpen', 'titleCard', 'chapterCard', 'endScreen', 'quietBeat'].includes(sceneType2);
    // U2 — same felt-change ceiling clock as the alternation (one clock, one law)
    const half2 = Math.min(4000, Math.max(2400, Math.floor(gdur / 3)));
    const k2 = Math.floor(gt / half2);
    if (!live2 && k2 % 2 === 1) {
      FOCAL_STATE.spot = true; // MG-3 — data scenes suppress their landing ring while the spotlight owns the datum
      const cu2 = beat.beat.scene.closeup as { x: number; y: number; w: number; h: number };
      const S = camEff.scale * punch;
      const map = (x: number, y: number): [number, number] =>
        [W / 2 + camEff.dx + (x - W / 2) * S, H / 2 + camEff.dy + (y - H / 2) * S];
      const [x0, y0] = map(cu2.x, cu2.y);
      const [x1, y1] = map(cu2.x + cu2.w, cu2.y + cu2.h);
      // trapezoid over the half-period: 500ms in, 500ms out — a felt event, not a strobe
      const ph = gt - k2 * half2;
      const tail = Math.max(620, Math.floor(half2 * 0.12));
      const spA = window4(ph, 120, 620, half2 - tail, half2 - 120);
      if (spA > 0.02) {
        const ARM = 46, PAD2 = 12;
        const rx0 = Math.max(10, x0 - PAD2), ry0 = Math.max(10, y0 - PAD2);
        const rx1 = Math.min(W - 10, x1 + PAD2), ry1 = Math.min(H - 10, y1 + PAD2);
        ctx.save();
        ctx.globalAlpha = spA;
        // Q1 (review fix) — the focus frame is an intentional marker ring
        // (owned class, same law as the contact mark): the scene's labels sit
        // inside its rect by design, so the gate reads text-over-frame as the
        // designed pairing it is — the 18 GRAPHIC PROXIMITY violations were
        // this box drawn untagged.
        tagGraphic('ring', () => {
        // AR-5 (premium review) — the focus state is a CAMERA device, not UI
        // chrome: the OUTSIDE of the payoff rect dims 18% (a soft spotlight
        // mask) and the rect keeps a neutral hairline. The gold corner ticks
        // are retired — the gold accent economy stays with the data marks and
        // the frame no longer doubles the chart-frame language.
        ctx.fillStyle = rgba('#05080F', 0.20);
        ctx.fillRect(0, 0, W, Math.max(0, ry0));
        ctx.fillRect(0, ry1, W, Math.max(0, H - ry1));
        ctx.fillRect(0, ry0, Math.max(0, rx0), Math.max(0, ry1 - ry0));
        ctx.fillRect(rx1, ry0, Math.max(0, W - rx1), Math.max(0, ry1 - ry0));
        ctx.strokeStyle = rgba(PALETTE.inkSoft, 0.5);
        ctx.lineWidth = 1.6;
        ctx.strokeRect(rx0, ry0, rx1 - rx0, ry1 - ry0);
        }); // tagGraphic('ring')
        ctx.restore();
      }
    }
  }

  // part cards — U3.2: the walk-on wrapper (card + The Principal's entrance)
  // AUDIT I-03 — the signature light is no longer reserved to host/stepUp/
  // endScreen (<15% of runtime): every chapter-open beat now carries godRays,
  // so the volumetric look lands at each act boundary.
  for (const c of tl.chapterCards) {
    if (t >= c.startMs && t < c.endMs) {
      godRays(ctx, W, H, t, { alpha: 0.34, x: W * 0.28 });
      // review fix #15 — the dots count REAL parts (SCRIPT.length − 1): the
      // old tl.chapters.length included the cold open, which never gets a card.
      drawChapterWalkOn(ctx, W, H, t - c.startMs, c.endMs - c.startMs, c.index, c.title, SCRIPT.length - 1);
      // light blade accompanies the card (he exits through it)
      const bp = clamp01((t - c.startMs) / (c.endMs - c.startMs));
      lightBlade(ctx, W, H, bp);
    }
  }

  // captions (suppressed ONLY when the scene is full-screen text the viewer
  // cannot miss)
  // B7 fix (frame-review §A7/P1.3) — coldOpen's beat 2 paints "IT LEFT
  // THROUGH THE TAX LINE" as a gold band; the karaoke caption displayed the
  // same words verbatim — the sentence was read twice simultaneously.
  // [D2 fix] the STATEMENT family (statement/turnCard/policyRisk/finalLines)
  // rejoins the karaoke captions: these are the film's dark rest beats — for
  // a sound-off feed viewer they were near-black frames with NO text (the
  // review's accessibility finding). Only true full-card scenes keep captions
  // off (benchmark: sound-off viewing is a large share of feed traffic).
  // AN-1 (review) — captions restore on the hook, the re-hook and the held
  // silence: those beats carry the film's cliff sentences and sound-off feed
  // viewers were losing exactly them. Only the title card keeps captions off
  // (3.6s of pure typography needs no subtitle).
  const textScenes = ['titleCard'];
  const capStyle: CaptionStyle = { mode: beat && textScenes.includes(type) ? 'off' : opts.captions, maxRows: 1, maxWords: 5 }; // MG-1/U6 (premium review) — single-row, 5-word captions: the bottom band keeps one owner and the pill stops crowding the takeaway/chip devices
  drawCaptions(ctx, W, H, t, tl.captionLines, capStyle);

  // source chips (bottom-left, paper tick sound already scheduled in mix)
  // AUDIT T-09 — during caption beats the chip lifts to y=960 (left column)
  // so the bottom band never stacks chip + caption pill + progress bar.
  const capOn = capStyle.mode !== 'off' && tl.captionLines.some((l) => t >= l.start && t < l.end);
  for (const sc of tl.sourceChips) {
    if (t >= sc.time && t < sc.time + 3200) {
      drawSourceChip(ctx, W, t, sc.text, sc.time, 3200, capOn);
    }
  }

  // U4 (upgrade plan) — identity lock: ONE brand element on screen at a time.
  // Layered/text scenes keep the top-left watermark; data scenes carry the
  // bottom-right brand lockup (glyph + name, 60% alpha) instead — never both.
  if (opts.watermark && t < tl.durationMs - 8000) {
    const isTextScene = ['statement', 'finalLines', 'turnCard', 'policyRisk', 'quietBeat', 'titleCard', 'coldOpen'].includes(type);
    if (isTextScene || (beat && ['host', 'coldOpen', 'endScreen', 'chapterCard'].includes(type))) {
      drawWatermark(ctx, W, opts.channelName);
    } else if (capOn) {
      // C16 (visual review Part 3) — while the karaoke pill is up, the brand
      // lockup drops to 0.35 alpha: four owners of the bottom band diluted
      // the primary reading surface; the caption wins that band.
      ctx.save();
      ctx.globalAlpha *= 0.35;
      drawBrandLockup(ctx, W, H, opts.channelName);
      ctx.restore();
    } else {
      drawBrandLockup(ctx, W, H, opts.channelName);
    }
  }
  if (opts.progressBar) {
    const chapterFracs = tl.chapters.map((c) => c.startMs / tl.durationMs);
    // U7/A3 (review fix) — the band law: while the caption pill owns the
    // bottom band the progress bar recedes to 0.55 (one owner per band).
    ctx.save();
    ctx.globalAlpha *= capOn ? 0.55 : 1;
    drawProgressBar(ctx, W, H, t / tl.durationMs, chapterFracs);
    ctx.restore();
  }

  // U7-1 (visual review Part 3) — the luma floor enforcement, generalised.
  // Seven held beats measured below the film's own 45/255 floor (secCase 26.9,
  // chapter cards 25.0, endScreen 30.5, turnCard 29.9, heartbeat 33.2, rehook
  // 33.6, finalLines 42.6). DESIGN NOTE: the report's sketch washed with bg2
  // at 0.34 — a layer DARKER than these frames cannot raise their luma (the
  // mix only moves toward the layer). The working fix is a light slate veil
  // (luma ~203) at 0.14: arithmetic gives 26.9 → ~50, 25 → ~49, 42.6 → ~60,
  // verified on the render sweep below. One veil, one law — no per-scene
  // alpha tuning; contrast to the platinum ink stays > 5:1 everywhere.
  // U7-1 — the per-frame gate then revealed the HOST beats also sit sub-floor
  // (27-33 measured on the walk-in and c1-frame): the presenter stage joins
  // the wash set — the light veil also improves the suit-vs-room separation
  // (C3) on the very frames where the character carries the film.
  if (darkHold || isStatement || type === 'brokerageStatement' || type === 'feeChips') {
    // F-02/UP-B (visual review) — the hook is the film's most-screenshot frame:
    // its veil runs 0.14 → 0.18 so the 24.5-luma cold open clears the 45 floor
    // with margin (24.5 + 0.18·(203−24.5) ≈ 57); the statement family joins at
    // the same step, and the two measured DATA offenders (brokerageStatement
    // 27.6, feeChips 30.1) join as types so no held beat sits below 45. One
    // veil, two measured alphas — beats in both sets wash once.
    // AR-2/U6 (premium review) — the veil tint moves from gray-slate to NAVY
    // (178,196,222): lifted blacks keep the midnight hue instead of reading
    // as matte gray on OLED (the "midnight luxury must not lift to charcoal"
    // law; benchmark: dark is a mood tool).
    // [REVIEW FIX F-05/U3] one veil, one value: every held beat now lifts at
    // 0.19 — the measured second pass of the light floor. After the base
    // gradient rose (theme.ts) the sweep still had 30% of frames at 33-40
    // mean luma (the gate's floor is 40, law 45); +0.05 of the navy veil
    // moves those to ~45-52 while keeping the midnight hue (the veil IS the
    // film's own floor mechanism — U-11's "one veil, measured alphas" law).
    ctx.fillStyle = 'rgba(178,196,222,0.19)'; // [B1] data dark-holds hold the 0.19 navy lift
    ctx.fillRect(0, 0, W, H);
  }
  // [B1 fix — MEASURED STATEMENT FLOOR] the statement family's base room (the
  // ledger desk + the scene's own quiet veils) measures mean ~8-15 under the
  // 0.19 veil — the final-lines beat still landed at 43/255 (the 45 floor).
  // The statement family lifts at 0.30: arithmetic puts the dimmest payoff
  // frame at ~63 mean luma, navy hue intact, ink contrast >8:1 (the review's
  // "the frames that carry the script's best lines stop reading as a stalled
  // stream on phones").
  if (isStatement) {
    // UP-V9 r2 (F-AR1) — measured wash fix: with the 0.19 base veil the
    // statement family measured bg-median 102-111 (matte gray, not midnight).
    // The second veil drops 0.30 -> 0.12: the room lands at ~65 mean luma
    // (inside the film's chart-frame navy band), the dimmest payoff frame
    // still clears the 45 floor, and platinum ink keeps >8:1 contrast.
    ctx.fillStyle = 'rgba(178,196,222,0.12)';
    ctx.fillRect(0, 0, W, H);
  }

  // AD-4 — the blade sweep rides the chained scene's first 420ms (entry law).
  if (CHAIN_BLADE.has(type) && group && gt < 420) {
    lightBlade(ctx, W, H, clamp01(gt / 420) * 0.9);
  }

  // ── finishing passes ──
  // AUDIT I-04 — corner crush: vignette strength 0.9 → 0.75 so the bottom
  // corners of dark scenes (secCase, finalLines) stop crushing to black on
  // OLED phones and the floor detail survives.
  // P2g (BGA visual review L11) — the statement family vignettes at 0.6:
  // eight-plus scenes sat in the bottom brightness decile because the dark
  // room, dim veils and the 0.75 vignette stacked (quietBeat 811s, policyRisk
  // 990s). (Benchmark: dark is a mood tool — it must not tax phone viewers
  // repeatedly across a 24-minute runtime.)
  // S-09 — the statement-family vignette drops 0.6 → 0.5: with the stronger
  // bg2 wash above, the residual corner crush no longer pulls the bottom
  // third to near-black on OLED auto-brightness.
  // U7-1 — DARK_HOLD beats vignette at 0.42: the veil lift and the corner
  // crush were fighting each other on the same frames.
  vignette(ctx, W, H, type === 'quietBeat' ? 0.10 : darkHold ? 0.24 : isStatement ? 0.10 : 0.55); // [B1/J1 fix] the statement/rest family's finishing stack is retired: vignette 0.28 → 0.10 (dark room + veil + vignette stacked these payoff frames into the bottom luma decile — review B1/J1); data scenes 0.6 → 0.55. Dark stays a mood tool, not a tax on the film's own payoffs.
  // CO-2 (premium review) — grain gates on scene brightness: on the lifted
  // DARK_HOLD frames grain merged with 720p encoder noise (texture vs
  // compression banding are indistinguishable there); dark holds grain at
  // 0.07, statement beats keep their 0.15 texture pass, data scenes 0.11.
  drawGrain(ctx, W, H, t, isStatement ? 0.06 : darkHold ? 0.07 : 0.11); // [B1/J1 fix] statement grain 0.15 → 0.06 — grain merged with encoder noise on the lifted statement frames

  // REVIEW FIX (MG-4) — the LAST-DRAW contact mark, now AFTER vignette/grain:
  // a narrated datum is never unmarked, at full strength. Owned 'ring' class.
  {
    const mp = POINTER_PROBE.markPos;
    // during a chapter card the walk-on figure owns the frame — the data
    // scene's mark yields for the card's 3.6s
    const inCard = tl.chapterCards.some((c) => t >= c.startMs && t < c.endMs);
    if (mp && POINTER_PROBE.markA > 0.03 && !inCard) {
      const mA = POINTER_PROBE.markA;
      tagGraphic('ring', () => {
        ctx.beginPath();
        ctx.arc(mp.x, mp.y, 18, 0, Math.PI * 2);
        ctx.fillStyle = rgba(PALETTE.gold, 0.22 * mA);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(mp.x, mp.y, 6, 0, Math.PI * 2);
        ctx.fillStyle = rgba(PALETTE.goldBright, 0.92 * mA);
        ctx.fill();
      });
    }
  }  // SB-3 (review) — the LEAK CALLBACK: the film's antagonist ($5.1M) returns
  // as a small red chip on the beats that reference it (hook, signature curve,
  // host bridge, final lines). A recurring through-line token is the cheapest
  // retention device in the format; the script already wrote one and the
  // frames never carried it. Bottom-right, clear of the centred caption pill
  // (pill right edge ≤1574; chip at 1660+) and the progress bar (y≥1066).
  {
    const LEAK_WINDOWS: Array<[number, number]> = [
      [8000, 31000], [395000, 408000], [1155000, 1176000], [1350000, 1361500],
    ];
    const inLeak = LEAK_WINDOWS.some(([a, b]) => t >= a && t < b);
    if (inLeak && type !== 'endScreen') {
      const aIn = clamp01((t - Math.max(...LEAK_WINDOWS.filter(([a, b]) => t >= a && t < b).map(([a]) => a))) / 300);
      ctx.save();
      ctx.globalAlpha = 0.9 * aIn;
      ctx.font = '700 26px Manrope, Arial, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillStyle = PALETTE.inkSoft;
      ctx.fillText('THE $5.1M LEAK', W - 132, 1000);
      ctx.beginPath();
      ctx.arc(W - 108, 992, 7, 0, Math.PI * 2);
      ctx.fillStyle = PALETTE.down;
      ctx.fill();
      ctx.textAlign = 'left';
      ctx.restore();
    }
  }



  // global fades: fade-in from dark (navy, not white) + fade-out
  // U-11 (frame-review P2.6) — the 700ms from-black ramp made frame 1 pure
  // black (no thumbnail-consistent poster frame). The fade now ramps the
  // SCENE in over 500ms with a 0.55 veil ceiling: frame 1 shows the dimmed
  // composition, and the ramp still reads as an arrival.
  // P0-1 (BGA visual review) — the OPENING veil caps at 0.22 for the first
  // beat only: frame 0 now shows the split statement arriving (cards at 30%
  // alpha, count-up running) instead of ~95% black. (Benchmark: the 3-second
  // hook window — the scroll is decided before the first readable pixel.)
  // CO-4 (premium review) — EXIT GRAMMAR: every scene exhales before the cut.
  // A 160ms navy dip (alpha to 0.20) runs on the last frames of each beat
  // (chapter cards and the title card keep their light-blade exits), so the
  // edit rhythm reads composed in and out instead of a slide-advance.
  const isCardExit = type === 'chapterCard' || type === 'titleCard' || type === 'endScreen';
  if (beat && !isCardExit) {
    const remain = beat.endMs - bt;
    if (remain < 160) {
      const dip = 0.20 * (1 - remain / 160);
      ctx.fillStyle = rgba('#05080F', dip);
      ctx.fillRect(0, 0, W, H);
    }
  }
  const fadeIn = clamp01(t / 700);
  const fadeOut = clamp01((tl.durationMs - t) / 1100);
  const opening = tl.beats.length > 0 && t < tl.beats[0].startMs + 1500;
  // S6/U6 (BGA visual audit) — the opening veil is retired entirely: frame 0
  // shows the composition at full brightness (the split statement pre-rolls
  // its own entrance), because the first 3 seconds decide the scroll and a
  // brightness ramp spends them on the film's weakest frame.
  const dark = Math.min((opening ? 0 : 0.55) * (1 - clamp01(t / 500)), 1 - Math.min(fadeIn, fadeOut));
  if (dark > 0.002) {
    ctx.fillStyle = rgba('#05080F', dark);
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
  ctx.restore();
}

/** idle/brand frame (used by the studio before prepare) */
export function drawIdleFrame(ctx: CanvasRenderingContext2D, tMs: number, channelName: string): void {
  const W = 1920, H = 1080;
  ctx.save();
  ctx.scale(W / 1920, H / 1080);
  paintStage(ctx, W, H, tMs, { tone: 'gold' });
  bokehField(ctx, W, H, tMs, 5, true, 1.2);
  goldDust(ctx, W, H, tMs, 5, 1.2);
  setFont(ctx, 92, 800, '"Playfair Display", Georgia, serif');
  ctx.textAlign = 'center';
  const g = ctx.createLinearGradient(0, H * 0.36, 0, H * 0.52);
  g.addColorStop(0, PALETTE.goldPale);
  g.addColorStop(1, PALETTE.gold);
  ctx.fillStyle = g;
  ctx.fillText('AURUM', W / 2, H * 0.46);
  setFont(ctx, 30, 600, '"Manrope", Arial, sans-serif');
  try { (ctx as any).letterSpacing = '6px'; } catch { /* noop */ }
  ctx.fillStyle = PALETTE.inkMuted;
  ctx.fillText(channelName.toUpperCase(), W / 2, H * 0.54);
  try { (ctx as any).letterSpacing = '0px'; } catch { /* noop */ }
  ctx.textAlign = 'left';
  ctx.restore();
}

export { softBloom };
