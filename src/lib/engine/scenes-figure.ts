/**
 * S-05 — The Principal inside the data scenes (report §6.4, the retention
 * lever). The companion contract (companionArm/companionArmL) extended to the
 * highest-retention chart beats: the figure stands in the left margin, the
 * near hand is IK-aimed at the chart's focal element for the CURRENT sentence
 * (D17 sentenceIdx machinery), gaze + head lead to the same target, and the
 * figure paints AFTER the chart so the pointing hand rides over the data.
 *
 * Per-scene wiring: each data scene calls dataSceneFigure(g, rigScale, opts)
 * as its LAST draw step, passing a focal(sentenceIdx) closure built from its
 * own layout constants, and shifts its chart zone right of the figure margin
 * (figure span ≈ x 90..395 at rigScale 1.8 — Phase 2.3: the figure owns the
 * left margin at ~45% of frame height and may slightly overlap the chart's
 * y-axis label column; overlap creates depth, floating beside it is collage).
 *
 * U1 (review) — the contact system is tip-true end to end: ONE rod length
 * (ROD_LEN_LOCAL) is shared by the IK solve and the draw pass, far data gets a
 * real bounded WALK (never a glide), and the beyond-reach remainder is bridged
 * by a presenter-laser read: dark casing + gold core + landing pulse + dot.
 */
import { SceneCtx } from './scene-context';
import { poseAt, drawStickman, applyMood, companionArm, companionArmL, palmPosition, palmScreenSquashed, rodTipScreen, rodShaftScreen, shoulderScreen, armReachPx, walkIn, headBottomScreenY, ROD_LEN_LOCAL, type Pose } from './stickman';

/** UPG-7 — NUMERIC ROD-AIM CORRECTOR. The audit measured 18% of pointer-active
 *  seconds aiming the rod BELOW the datum (the taxRates/turnoverBars class: a
 *  sight line pointed at the floor beside the presenter's feet). Root cause:
 *  companionArm solves a wrist target, but the DRAWN rod axis carries the
 *  wrist-band clamp + the −8° pointing cock + carriage droop + velocity lag —
 *  so the solved tip and the rendered tip disagree by up to ~300px. The
 *  corrector closes the loop: it finite-differences the SHARED probe
 *  (rodTipScreen, now clamp-true via UPG-1) and nudges rAU/rAL until the
 *  rendered tip converges on the datum, with a hard exit so unreachable
 *  datums fall back to the laser. Deterministic: pure function of the pose. */
function convergeRodTip(
  pose: Pose, px: number, groundY: number, rigScale: number,
  datum: { x: number; y: number }, velRAL: number, tipLenLocal: number,
): void {
  for (let i = 0; i < 10; i++) {
    const tip = rodTipScreen(pose, px, groundY, rigScale, velRAL, 'point', tipLenLocal);
    const dx = datum.x - tip.x, dy = datum.y - tip.y;
    if (Math.hypot(dx, dy) < 30) return; // contact
    const probe = { ...pose } as Pose;
    probe.rAL = pose.rAL + 6;
    const t2 = rodTipScreen(probe, px, groundY, rigScale, velRAL, 'point', tipLenLocal);
    const gx = t2.x - tip.x, gy = t2.y - tip.y;
    const gl = gx * gx + gy * gy;
    if (gl > 1) pose.rAL = pose.rAL + Math.max(-12, Math.min(12, ((dx * gx + dy * gy) / gl) * 7));
    probe.rAU = pose.rAU + 6; probe.rAL = pose.rAL;
    const t3 = rodTipScreen(probe, px, groundY, rigScale, velRAL, 'point', tipLenLocal);
    const hx = t3.x - tip.x, hy = t3.y - tip.y;
    const hl = hx * hx + hy * hy;
    if (hl > 1) pose.rAU = pose.rAU + Math.max(-12, Math.min(12, ((dx * hx + dy * hy) / hl) * 7));
  }
}
import { PALETTE, rgba, tagGraphic, glassCard, goldFillText, setFont, FONT_DISPLAY, FONT_UI, FRAME_BOXES, FOCAL_STATE } from './theme';
import { clamp01, clamp, easeOutCubic } from './easing';
import { impactRing, camState } from './fx'; // U6-1 landing ring + U1-r2 screen-space mark publish
import { LAST_TITLE_RECT } from './charts'; // REVIEW FIX — the measured title rect joins every scene's obstacle list

/** U1c (frame-quality audit) — the pointer render-gate probe. dataSceneFigure
 *  publishes the resolved rod tip + focal datum every frame; the QA harness
 *  (tools/render-frames.mjs) reads and clears it and FAILS the sweep when the
 *  tip lands below the floor line or off-frame. Zero cost in the browser. */
export const POINTER_PROBE: {
  tip: { x: number; y: number } | null;
  datum: { x: number; y: number } | null;
  stance: { px: number; rig: number } | null;
  beamEnd: { x: number; y: number } | null;
  beamObstacles: Array<{ x: number; y: number; w: number; h: number }> | null;
  beamSuppressed: boolean;
  /** U-10 — the pointer-contact gate needs to know whether the sight line is
   *  carried by the rod (gate applies) or the laser (the rod parks at 16-local). */
  laserOn: boolean;
  pointMode: boolean;
  /** U2 Law 3 — true during the 260ms look-then-reach lead window: the arm
   *  deliberately still holds the PREVIOUS sentence's datum, so a tip-vs-datum
   *  gate comparison in this window is a false positive by design. */
  lead: boolean;
  /** F-07 — the always-on contact mark's alpha this frame (0 when no datum):
   *  the QA contact-mark gate checks the dot is actually rendered when the
   *  engine itself says the mark should be visible. */
  markA: number;
  /** U1-r2 — the mark's draw position, published for the DIRECTOR's post-scene
   *  mark layer (the scene could overpaint an in-figure mark; the director
   *  draws it last so a narrated datum is never occluded). */
  markPos: { x: number; y: number } | null;
  /** U1-r4 — the BENT aim (the solve's obstacle-avoidance target): the
   *  pointer-contact gate audits the tip against the aim the arm actually
   *  solves for; the RAW datum is audited by the contact-mark gate instead. */
  aim: { x: number; y: number } | null;
} = { tip: null, datum: null, stance: null, beamEnd: null, beamObstacles: null, beamSuppressed: false, laserOn: false, pointMode: true, lead: false, markA: 0, markPos: null, aim: null };

/** BUG-1 (user report: "the stickman sits on the text") — the figure's
 *  design-space silhouette rect, published every data-scene frame. The QA
 *  harness intersects it with the frame's published content boxes
 *  (FRAME_BOXES) and FAILS on any overlap, so figure-on-text becomes a
 *  measured gate instead of an eyeball claim. Zero cost in the browser. */
export const FIGURE_PROBE: { box: { x: number; y: number; w: number; h: number } | null } = { box: null };

/** U1/Q2 (review fix) — per-frame probe reset, called by director.drawFrame
 *  BEFORE the scene dispatch. Scenes that never run dataSceneFigure (host,
 *  face-cam, chapter cards, statement beats) previously inherited the LAST
 *  data scene's probe state, so the QA contact-mark gate audited a stale
 *  datum on frames where nothing draws a mark — the shipped stale-probe
 *  class (~40 violations). One reset at the frame boundary kills the class
 *  without touching any scene. */
export function resetPointerProbe(): void {
  POINTER_PROBE.tip = null;
  POINTER_PROBE.datum = null;
  POINTER_PROBE.stance = null;
  POINTER_PROBE.beamEnd = null;
  FIGURE_PROBE.box = null;
  POINTER_PROBE.beamObstacles = null;
  POINTER_PROBE.beamSuppressed = false;
  POINTER_PROBE.laserOn = false;
  POINTER_PROBE.pointMode = true;
  POINTER_PROBE.lead = false;
  POINTER_PROBE.markA = 0;
  POINTER_PROBE.markPos = null;
  POINTER_PROBE.aim = null;
}

export interface FigureOpts {
  /** UP-V9 (F-SB2) — per-scene rim-light gain override (0..1). */
  rimBoost?: number;
  /** focal target per playing sentence (screen coords); null = idle stance */
  focal: (sentenceIdx: number) => { x: number; y: number } | null;
  mode?: 'point' | 'present';
  /** both arms join — the weigh gesture across two neighbouring elements */
  weigh?: boolean;
  /** duck: arms pulled in, weight drops, lean away (the SEC-stamp beat) */
  avoid?: boolean;
  /** FLAW B10 (BGA visual review) — group ms when the avoid state began; keys
   *  the 2-frame lean-away flinch impulse. */
  avoidSince?: number;
  /** M-03 — impact time (group ms): the body compresses + recoils */
  impactT?: number;
  /** M5 (review fix) — startle event (group ms): a 600ms brow-lift + eye-open
   *  + head-pull impulse at a named beat event (the SEC stamp slam) — the
   *  FACE reacts to the film's biggest impacts, not only the body. */
  flinch?: number;
  mood?: string;
  seed?: number;
  /** AUDIT R-04 — hard gesture override (a pool name); defaults to the
   *  script's beat.gestures[sentenceIdx] when the scene doesn't set one. */
  gesture?: string;
  /** UP-1.5 (review report) — beam discipline: rects the sight line must
   *  NEVER cross (stat plates, hero numerals, bar rows). The router bends the
   *  beam over the first intersecting obstacle instead of slicing it. */
  beamObstacles?: Array<{ x: number; y: number; w: number; h: number }>;
  /** UP-5.5 (review report) — honest body impact: given the figure's resolved
   *  stance px, return an impactT ONLY when the body stands within 140px of
   *  the landing datum; undefined = the chart lands without a body squash. */
  impactNear?: (px: number) => number | undefined;
  /** U7 (visual audit) — CATCH-AND-HOLD: while holdWhen(si) is true the near
   *  arm releases the datum, opens palm-up at chest height, and the named
   *  element falls the last 28px into the cupped hand (settle bounce + contact
   *  shadow + body squash through impactT). The drop is clocked to the CATCH
   *  sentence's onset (holdCatchSi): the prop lands 250ms into that sentence
   *  and stays held for later sentences. The scene draws nothing at the datum
   *  while held — the number is IN his hand, not on the chart. */
  hold?: { size: number; draw: (ctx: CanvasRenderingContext2D, size: number, enter: number, at?: { x: number; y: number }) => void }; // REVIEW FIX (CA-3) — scenes receive the plate anchor
  holdWhen?: (si: number) => boolean;
  /** U8 touch-up (review) — drop the hold zone lower (px from the default chest anchor) so a caught card never crosses the figure's face */
  holdRestDy?: number;
  /** the sentence index whose onset animates the catch (fall + settle + squash) */
  holdCatchSi?: number;
}

/** B6 fix (frame-review §A6/P1.5) — the 2-segment "hop" router is RETIRED.
 *  The waypoint Λ read as a broken chart line on screen (heartbeat's ~1000px
 *  inverted V; elmVerdict's beam through the headline). The pointer datum now
 *  SNAPS to a declared obstacle's near border — ONE straight segment that
 *  never crosses the content it protects. */
function beamDatum(
  tip: { x: number; y: number }, datum: { x: number; y: number },
  obs: Array<{ x: number; y: number; w: number; h: number }> = []
): { x: number; y: number; suppressed: boolean; crossing?: boolean; tipInsideRect?: boolean } {
  const end0 = { ...datum };
  let end = end0;
  // Liang-Barsky clip: the beam ENDS at the first declared rect it would
  // enter, 14px short of the border — a declared rect can never be crossed,
  // whether the datum sits inside it or the segment merely passes through.
  // SUPPRESS LAW (BGA frame review round 2): the old `t0 > 0.02` epsilon let
  // beams that START on/inside a declared rect escape the clip entirely —
  // benchmarkBar's tip sat ON the gold row's left border (entry fraction
  // ≈0.008), so the beam crossed the whole fill to the value card (verified on
  // rendered frames before/after). When the tip is inside a protected rect the
  // beam is suppressed outright: a sight line born inside text is a scratch.
  const dx = datum.x - tip.x, dy = datum.y - tip.y;
  let tEnter = 1;
  let suppressed = false;
  // F-45 — born-inside scoped exception: compute it here so the clip loop
  // below can hand back the EXIT border instead of suppressing.
  const tipInside = obs.find((o) => tip.x > o.x && tip.x < o.x + o.w && tip.y > o.y && tip.y < o.y + o.h);
  const tipInsideRect = !!tipInside;
  // datum-depth law: a datum ON a border zone (≤90px inside a rect — a fill
  // tip, a snap gutter) is contactable data — the beam may land ON it (the
  // marker law's X-3 fix anchors the ring there). A DEEP datum (a value
  // card's interior) keeps the suppress law: no beam crosses into text.
  const datumDepth = Math.min(...obs.map((o) => {
    if (!(datum.x > o.x && datum.x < o.x + o.w && datum.y > o.y && datum.y < o.y + o.h)) return Infinity;
    return Math.min(datum.x - o.x, o.x + o.w - datum.x, datum.y - o.y, o.y + o.h - datum.y);
  }));
  const datumInsideAny = datumDepth < 90;
  if (tipInside && !datumInsideAny && obs.length) {
    // exit border toward the datum (the rect between tip and datum) — the
    // landing marker lands 14px short of that border, in the datum's gutter
    const exitX = dx >= 0 ? tipInside.x + tipInside.w : tipInside.x;
    const exitY = dy >= 0 ? tipInside.y + tipInside.h : tipInside.y;
    const tExit = dx !== 0 ? (exitX - tip.x) / dx : (dy !== 0 ? (exitY - tip.y) / dy : 1);
    if (tExit > 0 && tExit < 1) {
      const segx = dx * tExit, segy = dy * tExit;
      const restx = dx - segx, resty = dy - segy;
      const restl = Math.hypot(restx, resty) || 1;
      return { x: datum.x - (restx / restl) * 14, y: datum.y - (resty / restl) * 14, suppressed: false, crossing: true };
    }
  }
  for (const o of obs) {
    let t0 = 0, t1 = 1;
    const clip = (p: number, q: number): boolean => {
      if (p === 0) return q >= 0;
      const r = q / p;
      if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
      else { if (r < t0) return false; if (r < t1) t1 = r; }
      return true;
    };
    if (!clip(-dx, tip.x - o.x)) continue;
    if (!clip(dx, o.x + o.w - tip.x)) continue;
    if (!clip(-dy, tip.y - o.y)) continue;
    if (!clip(dy, o.y + o.h - tip.y)) continue;
    if (t0 < 0.02) { suppressed = true; continue; } // the tip itself is inside the rect
    if (t0 < tEnter) tEnter = t0;
  }
  if (tEnter < 1) {
    end = { x: tip.x + dx * tEnter, y: tip.y + dy * tEnter };
    const l = Math.hypot(dx, dy) || 1;
    end.x -= (dx / l) * 14; end.y -= (dy / l) * 14;
  }
  return { x: end.x, y: end.y, suppressed, tipInsideRect };
}

/** A5 fix (frame-review §A5/P1.6b) — the text-clearance law. The figure's
 *  silhouette box may never intersect a declared text rect: when the planned
 *  stand does, the stance clamps so the silhouette's right edge stops ≥16px
 *  short of the rect. Declared rects = the scene's beamObstacles. */
function standClearOfText(px: number, rigScale: number,
  obstacles: Array<{ x: number; y: number; w: number; h: number }>,
  groundY: number): number {
  // silhouette span (figure at rig r: shoulder ±, head, hem, reflection gap)
  // P0-3 (BGA visual review L2/L4) — the span now INCLUDES the presentation
  // baton (ROD_LEN_LOCAL): the drawn rod crosses ~212 screen px further right
  // than the old silhouette box at rig 2.1, so text-clearance computed without
  // it let the baton scratch across paragraphs the stand had correctly avoided.
  const spanR = px + (190 + ROD_LEN_LOCAL) * rigScale / 1.8;
  let corrected = px;
  for (const o of obstacles) {
    if (o.y + o.h < groundY - 460 * rigScale / 1.8) continue; // rect above the silhouette
    if (spanR > o.x - 16 && px < o.x + o.w) {
      corrected = Math.min(corrected, o.x - 16 - 210 * rigScale / 1.8); // UP-1a: span follows the longer arm + rod
    }
  }
  // VISIBILITY FLOOR (BGA frame review): the old 60px floor let the stand
  // clamp park the figure's CENTRELINE at x≈60 — at rig 2.1 the silhouette
  // spans ±150px, so the figure rendered HALF-CUT by the frame edge
  // (memoCard t≈215s, plumbing t≈835s). The floor is one silhouette
  // half-width + 40px of margin; when a text obstacle makes that impossible,
  // the scene layout must move the obstacle — a clipped presenter is the
  // worse defect.
  return Math.max(corrected, 200);
}

/** U-03 (frame-review P2.2) — honest body impact for every bar landing.
 *  Scenes pass this as impactNear with their bar tips + land times: the body
 *  compresses ONLY when it stands within 140px of the landing datum. */
export function nearLanding(px: number, tips: number[], lands: number[], now: number): number | undefined {
  const ROD = ROD_LEN_LOCAL * 1.8;
  for (let i = 0; i < tips.length; i++) {
    if (Math.abs(px + ROD - tips[i]) < 140 && now >= lands[i]) return lands[i];
  }
  return undefined;
}

/** U6 (frame-quality audit) — the shared caught-number plate: one style for
 *  every hero number the Principal holds (waterfall 0.95%, distribBars
 *  57/6, secCase SEC·$9M, bpsCompare 45+ bps). Drawn at the cupped palm by
 *  the U7 catch machinery — the number is IN his hand, not on the chart. */
export function heroPlate(c: CanvasRenderingContext2D, sz: number, big: string, label: string): void {
  const h = sz * 0.36;
  glassCard(c, -sz / 2, -h / 2, sz, h, { r: 14, goldEdge: true });
  // REVIEW FIX (MG-3 follow-up) — the text scales with the plate: the fixed
  // 44px value + fixed 22px label self-overlapped once the plates shrank to
  // 200px (gate: '45+ bps' x 'PER YEAR' at 14px pitch). Both lines now
  // measure-fit the card and keep >=24px baseline pitch.
  const maxW = sz - 44;
  setFont(c, 44, 800, FONT_DISPLAY);
  const wBig = c.measureText(big).width;
  const bigSize = Math.max(24, Math.min(44, 44 * maxW / Math.max(1, wBig)));
  goldFillText(c, big, -sz / 2 + 20, -h / 2 + bigSize * 0.70, Math.round(bigSize), 800, FONT_DISPLAY);
  setFont(c, 22, 700, FONT_UI);
  const wLab = c.measureText(label).width;
  const labSize = Math.max(14, Math.min(22, 22 * maxW / Math.max(1, wLab)));
  setFont(c, labSize, 700, FONT_UI);
  c.fillStyle = PALETTE.inkSoft;
  c.fillText(label, -sz / 2 + 20, h / 2 - 12);
}

/** planning helper — where the figure must STAND so the datum is reachable.
 *  Pose-independent shoulder approximation (lean is a few px at planning
 *  precision); the honest per-frame solve below still uses the live pose. */
function planStandPx(f: { x: number; y: number } | null, base: number, W: number, groundY: number, rigScale: number, pointerPx: number): number {
  if (!f) return base;
  const shy = groundY - (64 + 58 + 96) * rigScale;
  const shx = base + 4;
  const reach = armReachPx(rigScale, pointerPx);
  const dist = Math.hypot(f.x - shx, f.y - shy);
  if (dist <= reach) return base;
  const shortfall = dist - reach;
  const dirX = Math.sign(f.x - shx) || 1;
  // U1 — small adjustments stay a ≤80px stance shift; a far datum (>140px
  // beyond reach) sends the figure on a bounded WALK (≤300px) instead.
  // P1-7 (BGA visual review R3) — the thresholds loosen so the body MOVES
  // before the arm stretches: with armIk clamped at 78% carriage, a rigid
  // stance forced elastic rubber-hose reaches (the t=345s growthCurves arm).
  // (Benchmark: 12-principles weight — move the mass, then the limb.)
  const shift = Math.min(shortfall * 0.6, shortfall > 140 ? 300 : 80);
  return Math.min(Math.max(base + dirX * shift, W * 0.06), W * 0.16);
}

/** U-13 (audit report Part 3 upgrade a) — anticipation keyed to the DATUM-
 *  driven arm. When the focal datum JUMPS (new sentence → new target ≥40px
 *  away), the reach plays a 240ms reach-back windup (forearm folds 12°,
 *  upper arm lifts 8°, torso tips 2°) before the chase — the 12-principles
 *  anticipation beat applied to the film's most frequent body motion, not
 *  just the pool gestures. Follows the same module-state pattern as the
 *  A8 arc chase (sequential render keeps it scrub-exact). */
const WIND_MAP: Record<string, { x: number; y: number; t0: number }> = {};
function datumWindup(key: string, datum: { x: number; y: number } | null, t: number): number {
  if (!datum) return 0;
  const prev = WIND_MAP[key];
  if (!prev || Math.hypot(prev.x - datum.x, prev.y - datum.y) > 40) {
    WIND_MAP[key] = { x: datum.x, y: datum.y, t0: t };
    return 0;
  }
  const age = t - prev.t0;
  // review round 2 — the windup starts at +120ms so the +0ms onset frame
  // still shows the rod aimed at the PREVIOUS datum (no zero-pointer frame;
  // the eyes lead 0-260ms, the reach-back plays 120-360ms, then the chase).
  return age >= 120 && age < 360 ? Math.sin((Math.PI * (age - 120)) / 240) : 0;
}

export function dataSceneFigure(g: SceneCtx, rigScale: number, opts: FigureOpts): void {
  const { ctx, W, H, t, speaking, wordTimes, wordTexts, sentenceId, prevSentenceId, sentenceT, sentenceIdx } = g;
  const bt0 = g.beatT; // beat-local ms — wordTimes are beat-local too (UP-5c/UP-9a word-onset ages)
  let versusPulse = 0; // UP-9a — comparison-word pulse, applied after the companion contract
  const groundY = H * 0.885;
  // U1c (frame-quality audit) — render-gate probe: the QA harness reads the
  // resolved rod tip + datum each frame and fails the sweep when the tip
  // lands below the floor line or off-frame (the S2 class, gated not hoped).
  POINTER_PROBE.tip = null;
  POINTER_PROBE.datum = null;
  POINTER_PROBE.stance = null;
  POINTER_PROBE.beamEnd = null;
  POINTER_PROBE.beamObstacles = null;
  POINTER_PROBE.beamSuppressed = false;
  POINTER_PROBE.laserOn = false;
  POINTER_PROBE.pointMode = (opts.mode ?? 'point') === 'point';
  POINTER_PROBE.lead = false;
  POINTER_PROBE.markA = 0; // F-07 — the contact-mark gate reads the engine's own mark alpha
  const basePx = W * 0.108;
  // REVIEW FIX (rod-vs-title) — panelTitle publishes the drawn title's measured
  // rect (charts.ts LAST_TITLE_RECT), but only some scenes declared it as a
  // beam obstacle: characterMatrix t≈360-372s, benchmarkBar t≈1272-1284s and
  // diDecay rendered the gold rod crossing the serif headline between QA
  // samples. The title rect now joins EVERY data scene's obstacle list here,
  // so the misaim/shaft/beam laws protect the headline without per-scene wiring.
  const obs: Array<{ x: number; y: number; w: number; h: number }> = [...(opts.beamObstacles ?? [])];
  if (LAST_TITLE_RECT) obs.push(LAST_TITLE_RECT);
  // BUG-1 (user report) — AUTO-DECLARE: every glass panel/plate published this
  // frame (theme.recordBox via glassCard/statCard) joins the obstacle list, so
  // the stand-clearance and pointer-border laws protect ALL on-screen text
  // without per-scene wiring. Deduped by origin+size; boxes under 90px wide or
  // 40px tall are decoration chips the rod may legitimately graze.
  for (const b of FRAME_BOXES) {
    if (b.w < 90 || b.h < 40) continue;
    if (obs.some((o) => o.x === b.x && o.y === b.y && o.w === b.w && o.h === b.h)) continue;
    obs.push({ x: b.x, y: b.y, w: b.w, h: b.h });
  }
  const sid = sentenceId ?? `data-${g.chapterIdx}`;
  // AUDIT R-04 — script-level gestures: beat.gestures[sentenceIdx] (script-data)
  // overrides the sentenceHash pick inside poseAt, so the body tracks MEANING
  // on the key sentences instead of decorating them at random.
  const scripted = opts.gesture ?? g.beat.gestures?.[sentenceIdx ?? -1];
  const pose = poseAt(sid, sentenceT ?? t, t, speaking ? wordTimes : [], speaking ? wordTexts : [], prevSentenceId, scripted, rigScale); // M3 — idle cadence follows the rig
  applyMood(pose, opts.mood ?? 'calm', t, g.chapterIdx);
  // U7 (frame-quality audit) — rig-scaled idle motion. The idle-life
  // amplitudes in poseAt are constants tuned at host scale (rig 2.6); at the
  // data-scene rig (2.1, ~70% of runtime) the same local deltas measured
  // 4-6% changed-pixels/s on the rendered sweep — below the perception
  // floor. The motion channels scale by 2.6/rig so an idle reads with the
  // same on-screen energy at every rig. (Benchmark: the figure must stay
  // alive through the 8-12s holds, not just during walks.)
  // F-05 (visual review) — the idle-life gain rises 2.6 → 4.0: even after the
  // rig-scaled gain the burst windows measured 0.2-2% changed pixels on film
  // (breath, weight-shift and glance all under the phone perception floor).
  // 4.0/rig puts the slow channels at ~1.9× at the data rig — the body reads
  // as alive in every hold; host scenes are untouched (they do not run this
  // path).
  // [G1 fix] the idle-life gain rises 4.0 → 6.0: even after the rig-scaled
  // gain the review's filmstrips measured holds as near-static at phone
  // distance (breath/weight-shift under the perception floor at rig 2.1).
  // 6.0/rig puts the slow channels at ~2.9× at the data rig — the body reads
  // as alive in every hold (benchmark: a felt body event every 2-4 s).
  const motionGain = 6.0 / rigScale;
  pose.rootY *= motionGain;
  pose.lean *= motionGain;
  pose.headTilt *= motionGain;
  pose.torsoTilt *= motionGain;
  // ── UP-5c (numeric-accent reaction) — the body ANSWERS the number: when the
  // word stream carries a figure inside the first 600ms of a sentence, the
  // brows lift, the chin dips toward the datum and the torso leans in — the
  // market-standard "react to the number" tell (the presenter weighs the
  // figure he just spoke, instead of talking over it). Deterministic.
  // S-14 fix follow-up — the VO is SPOKEN words ("forty point eight percent",
  // "five point one million dollars"): the first regex /[$%\d]/ almost never
  // fired on real narration. The trigger now matches spoken numerals too, and
  // fires on the WORD ONSET (a number spoken mid-sentence pulses the body at
  // that word, not just at the sentence head).
  {
    const stN = sentenceT ?? 0;
    const NUM_RE = /[$%\d]|\b(percent|million|billion|thousand|hundred|dollars|point|eight|seven|six|five|four|three|two|one|ten|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)\b/i;
    let numAge = -1;
    for (let i = 0; i < wordTimes.length; i++) {
      if (NUM_RE.test(wordTexts[i] ?? '')) numAge = bt0 - wordTimes[i];
    }
    const numHit = (speaking && stN >= 0 && stN < 600 && wordTexts.some((w) => NUM_RE.test(w)))
      || (numAge >= 0 && numAge < 600);
    if (numHit) {
      const k = Math.sin(Math.PI * clamp01(numAge >= 0 && numAge < 600 ? numAge / 600 : stN / 600));
      // magnitudes sit inside the rig's own event ranges (brow 0.6 urgent,
      // headNod 0.7·kEv idle events, lean 3.2·kEv) — the reaction must READ at
      // phone size, not whisper (round-2 review: 0.45/0.45/1.6 measured as
      // rendering noise at rig 2.1).
      pose.brow += 0.9 * k;
      pose.headNod = Math.max(pose.headNod, 1.5 * k);
      pose.lean += 3.2 * k;
      pose.lid += 0.12 * k;
    }
    // M5 (review fix) — the startle channel: brow lifts, eyes open, the head
    // pulls back 120ms after the named impact event
    if (opts.flinch != null) {
      const flAge = t - opts.flinch;
      if (flAge >= 120 && flAge < 780) {
        const kf = Math.sin(Math.PI * clamp01((flAge - 120) / 600));
        pose.brow += 1.0 * kf;
        pose.lid -= 0.18 * kf;
        pose.headNod -= 1.2 * kf;
        pose.headTilt -= 1.6 * kf;
      }
    }
    // UP-9a — the comparison pulse FACTOR is computed here but APPLIED after
    // the companion contract below: the contract's else-branch writes
    // pose.lAU/lAL (quiet rest), which clobbered the round-1 delta.
    if (speaking && opts.weigh !== true) {
      let vsAge = -1;
      for (let i = 0; i < wordTimes.length; i++) {
        if (/\b(versus|vs|compared|against|trade[- ]off)\b/i.test(wordTexts[i] ?? '')) vsAge = bt0 - wordTimes[i];
      }
      if (vsAge >= 0 && vsAge < 900) versusPulse = Math.sin(Math.PI * clamp01(vsAge / 900));
    }
    // UP-9b — the verdict head-cock: on the LAST sentence of a reveal beat,
    // the head cocks 4° with a 90ms lead before the clause lands — the
    // "weighing the conclusion" read on the film's verdict lines.
    if (g.beat.voStyle === 'reveal' && (g.sentenceIdx ?? 0) === Math.max(0, (g.sentenceCount ?? 1) - 1)) {
      const k3 = Math.sin(Math.PI * clamp01(((sentenceT ?? 0) + 90) / 700));
      pose.headTilt += 4 * k3;
      pose.brow += 0.22 * k3;
    }
  }

  const si = sentenceIdx ?? 0;
  let focalRaw = opts.focal(si);
  // U1a (frame-quality audit) — the datum may never sit below the shoe line:
  // a low datum drove the U1 solve into floor-pointing poses (taxRates
  // t≈288s, washSale t≈602s — both verified). 26px above the feet line keeps
  // every aim in the readable band above the gold horizon.
  const FLOOR_MARGIN = 26;
  if (focalRaw && focalRaw.y > groundY - FLOOR_MARGIN) {
    focalRaw = { ...focalRaw, y: groundY - FLOOR_MARGIN };
  }
  // UPG R4b (BGA visual review) — present-mode palm never enters cards: when
  // the scene declares obstacles, an open-palm 'present' solve targets the
  // obstacle's NEAR border − 30px instead of a datum inside the card (the
  // locationMap chip overlap and the feeChips numeral clip, both verified on
  // rendered frames). Point mode is unchanged — the rod tip still lands ON the
  // datum; the beamDatum clip already protects it.
  let focal = focalRaw;
  if (opts.mode === 'present' && focal && opts.beamObstacles?.length) {
    const o = opts.beamObstacles.reduce((best, r) =>
      Math.abs(r.x - basePx) < Math.abs(best.x - basePx) ? r : best);
    // PAD 72px (panel round 3: 56 left the fingertips ON the chip pill's left
    // edge — the B7 law is "the hand never enters a declared card", so the
    // pad clears the pill border too, not just the label text).
    // [REVIEW FIX F-26] the report's near-contact law: the 112px pad parked
    // the open palm visibly short of the plate it presented ("presenting air"
    // — feeChips/wealthfrontCase t≈180/680s). 64px keeps the hand outside the
    // card while the palm reads as presenting THE plate, not the navy beside it.
    const PAD = 64;
    const inX = focal.x > o.x - PAD && focal.x < o.x + o.w + PAD;
    const inY = focal.y > o.y - PAD && focal.y < o.y + o.h + PAD;
    if (inX && inY) {
      focal = { x: (basePx < o.x ? o.x - PAD : o.x + o.w + PAD), y: focal.y };
    }
  }
  // P-4 fix (visual audit) — point mode never lands ON a glyph: when the
  // datum sits inside a declared rect (a value card, a label column), the
  // tip touches that rect's NEAR BORDER − 26px instead of the digits
  // themselves. A line through "23.8%" reads as strikethrough — the opposite
  // of emphasis; edge contact reads as touching the element.
  if (opts.mode !== 'present' && focal && obs.length) {
    // F-45b — strict interior (36px margin): the sibling cards overlap by
    // ~10px, so a snap-gutter datum 26px off card 1's border registered as
    // "inside card 0" and the suppress law killed the beam (tlhMechanic
    // si 1-3 rendered zero pointers on the laser sweep).
    const hit = obs.find((o) =>
      focal.x > o.x + 36 && focal.x < o.x + o.w - 36 && focal.y > o.y + 36 && focal.y < o.y + o.h - 36);
    if (hit) {
      focal = { x: (basePx < hit.x ? hit.x - 26 : hit.x + hit.w + 26), y: focal.y };
    }
  }
  const prevFocal = (si > 0) ? opts.focal(si - 1) : null;
  // U1 — pointer geometry: the solve length IS the draw length (ROD_LEN_LOCAL).
  const tipLenLocal = ROD_LEN_LOCAL;
  const pointerPx = ROD_LEN_LOCAL * rigScale;

  // U2 Law 3 (upgrade plan) — LOOK-THEN-REACH: the eyes + head tilt arrive at
  // the new datum ≥260ms before the hand. (1) the gaze is DATUM-DRIVEN —
  // pose.look saccades (80ms) to the focal's screen direction at sentence
  // onset; (2) during the lead window the ARM still holds the previous
  // sentence's target — the hand departs only after the eyes have landed.
  const LOOK_LEAD_MS = 260;
  const armFocal = (sentenceT != null && sentenceT < LOOK_LEAD_MS && prevFocal) ? prevFocal : focal;
  // UP-A r2 — the CONTACT MARK rides the sentence's RAW datum, not the P-4
  // border-shifted aim: the shift exists so the ROD never strikes through
  // glyphs, but a mark parked 26px outside the card on empty room marks
  // nothing (the SEC-case duck rendered the dot at x=358, left of the card).
  // The raw datum is the scene-declared line-end (past the text), the same
  // position the narration names. Frame-clamped for off-frame endpoints.
  const markAimRaw = (sentenceT != null && sentenceT < LOOK_LEAD_MS && prevFocal) ? prevFocal : focalRaw;
  const markAim = markAimRaw
    ? { x: clamp(markAimRaw.x, 60, 1860), y: clamp(markAimRaw.y, 60, 1020) }
    : null;

  // U1 — stance resolution + bounded walk. Pure function of (sentenceT, focal):
  // the figure stands at the previous sentence's spot, then (when the new datum
  // sits far beyond reach) walks to the new spot over the first 700ms of the
  // sentence with a real stride pose — no sliding sprites.
  let px = basePx;
  let walking: ReturnType<typeof walkIn> | null = null;
  if (!opts.avoid) {
    const pxPrev = planStandPx(prevFocal, basePx, W, groundY, rigScale, pointerPx);
    const pxNew = planStandPx(focal, basePx, W, groundY, rigScale, pointerPx);
    if (focal && Math.abs(pxNew - pxPrev) > 56 && sentenceT != null && sentenceT < 1100) {
      // FLAW A4 (BGA visual review) — scene walks stretch 700 → 1100ms: at the
      // ±20° re-locked stride that is ~1.3 strides/s instead of a 2.6 strides/s
      // scurry between data positions.
      // [G3 fix] 1100 → 1600ms: the review's clips still measured the datum
      // walk as slightly brisk for the gentleman brief (~1.3 strides/s);
      // 1600ms lands ~0.9-1.0 strides/s — presenter pace that matches the
      // VO register (benchmark: pace is personality, walk ≈ 1 stride/s).
      walking = walkIn(sentenceT, pxPrev, pxNew, 1600, rigScale, 5);
      px = walking.x;
    } else if (focal) {
      px = pxNew;
    } else {
      px = pxPrev;
    }
    // A5 — the stand may never put the silhouette over a declared text rect
    if (obs.length && !walking) {
      px = standClearOfText(px, rigScale, obs, groundY); // REVIEW FIX — scenes with no declared obstacles still respect the title rect (the bpsCompare crash class)
    }
  }

  // U7 — CATCH-AND-HOLD state: the arm releases the sight line and cups under
  // the drop zone; the prop falls in after the body draws. The drop clock is
  // the CATCH sentence's onset (pure function of si + sentenceT), so re-renders
  // of frame N stay bit-identical to a sequential render (the A8 law).
  const holding = !!(opts.hold && opts.holdWhen?.(si) && !opts.avoid);
  const holdCatch = holding && si === (opts.holdCatchSi ?? si);
  const holdAge = holdCatch ? (sentenceT ?? 0) - 250 : holding ? 1e7 : -1e9;
  // REVIEW FIX (MG-3) — the caught plate's rest anchor clears the FIGURE: the
  // old flat +150px put a 280-320px plate's left edge over the torso. The
  // anchor guarantees the plate's near edge sits right of the suit silhouette.
  const holdRest = {
    x: Math.max(px + 150, px + 60 + (opts.hold?.size ?? 260) / 2),
    y: groundY - 420 + (opts.holdRestDy ?? 0),
  }; // U8 touch-up (review): scenes may drop the hold zone below the head line

  // P-1 fix (visual audit) — ONE POINTER: the laser decision is made by the
  // solve itself (companionArm returns { laser }), so the baton can be
  // suppressed on exactly the frames the beam carries the sight line.
  // U1 (BGA visual audit S1) — the old separate pre-check used a DIFFERENT
  // reach test than the solve, so the two systems disagreed about who was on
  // duty: the baton drew while pointing at the floor (t≈396s, t≈936s) and the
  // beam never fired. One envelope, one decision (the report's U1 law).
  let laserOn = false;
  if (opts.avoid) {
    // review fix #37 — the duck now READS: arms in, weight drops (rootY +6
    // local ≈ 11px), and the whole stance shifts away from the incoming stamp.
    // FLAW B10 (BGA visual review) — the 26px shift computed to a normal-ish
    // stance on the rendered frame; the shift goes to 70px and a 2-frame
    // lean-away impulse is keyframed at `avoidSince` (the flinch lands as a
    // visible body event, not a 12° lean nobody can see).
    pose.lean -= 2.6; pose.torsoTilt -= 1.6; pose.rAU -= 12; pose.lAU += 10;
    pose.rootY += 6;
    // C-5 fix (visual audit) — the duck keeps the FULL silhouette inside the
    // frame: the old W*0.06 clamp (115px) put the rig-2.1 figure's left edge
    // at ~10px — visibly cut by the frame on the film's most serious beat
    // (verified t=775s). The floor is W*0.095 (182px) and the shift shortens
    // to 60px so the duck reads without exiting.
    px = Math.max(W * 0.095, px - 60);
    if (opts.avoidSince != null) {
      const age = t - opts.avoidSince;
      if (age >= 0 && age < 280) {
        const flinch = Math.sin(clamp01(age / 140) * Math.PI / 2) * Math.exp(-Math.max(0, age - 140) / 90);
        pose.lean -= 4.5 * flinch;
        pose.torsoTilt -= 2.2 * flinch;
        pose.rAU -= 6 * flinch;
      }
    }
  } else if (holding) {
    // U7 — the near arm releases the sight line and cups under the drop zone;
    // the eyes stay on the last datum (he caught it, he looks at it).
    // REVIEW FIX (MG-3) — the palm supports the plate's BOTTOM edge (fingers
    // under the card) instead of aiming at its centre.
    // [G5 fix — ARM-SETTLE WINDUP] the palm no longer snaps to the catch pose
    // at sentence onset: over the first 150ms the solve target GLIDES from the
    // previous sentence's focal down to the hold zone (easeOut), so the arm
    // visibly drops to RECEIVE before the plate falls at 250ms — a two-body
    // event instead of a prop spawned on the hand (review G5; benchmark:
    // anticipation must precede the action it precedes).
    {
      const setT = Math.min(150, sentenceT ?? 0);
      const from = prevFocal ?? focal;
      const kSet = easeOutCubic(clamp01(setT / 150));
      const tx = (from ? from.x : holdRest.x) + (holdRest.x - (from ? from.x : holdRest.x)) * kSet;
      const ty = (from ? from.y : holdRest.y) + (holdRest.y + (opts.hold?.size ?? 260) * 0.40 - (from ? from.y : holdRest.y)) * kSet;
      companionArm(pose, px, groundY, rigScale,
        { x: tx, y: ty },
        'present', { instance: `d${g.chapterIdx}`, now: t });
    }
    pose.hand = 'cup';
    pose.lAU = -13 + Math.sin(t / 3400 + 1.9) * 2.4;
    pose.lAL = 11;
  } else if (focal && !walking) {
    // Law 3 — the eyes saccade to the datum at sentence onset (the head tilt
    // rides the same lead via vel's head-lag channel)
    const lookTgt = clamp((focal.x - px) / 520, -1, 1);
    pose.look = pose.look + (lookTgt - pose.look) * easeOutCubic(clamp01((sentenceT ?? t) / 80));
    // U-3 CONTACT STATES — the presenter's relationship to the datum cycles
    // touch → point → present by sentence group (si%3): sentence 2 of every
    // group OPENS the palm at the datum (present solve, PAD-64 border law
    // still applies), so the body alternates pointing and showing instead of
    // locking one vocabulary for 40s (rubric U-3/CA-1; benchmark: gestures
    // carry meaning — a repeated identical stance reads as wallpaper).
    const presentTurn = (si % 3 === 2)
      && (opts.mode ?? 'point') === 'point'
      && !opts.weigh && !opts.avoid && !holding
      && focal != null && Math.abs(focal.x - px) < 460; // the palm must REACH the datum (F-24 near-distance law); far datums keep the rod+laser pointer
    const effectiveMode: 'point' | 'present' = presentTurn ? 'present' : ((opts.mode ?? 'point') as 'point' | 'present');
    // A8 — the arc chase now carries the scene-group timestamp so stale arc
    // state from another render pass expires (deterministic re-renders)
    const aim = companionArm(pose, px, groundY, rigScale, armFocal, effectiveMode, { tipLen: tipLenLocal, instance: `d${g.chapterIdx}`, now: t });
    laserOn = aim.laser && effectiveMode === 'point'; // ONE decision, made by the solve itself (U1 law)
    // UPG-7 — close the solve→draw gap before the body paints: the rendered
    // tip must land ON the datum (or the laser takes over — the one-pointer law).
    if (!laserOn && effectiveMode === 'point') {
      convergeRodTip(pose, px, groundY, rigScale, armFocal, 0, tipLenLocal);
      const tipNow = rodTipScreen(pose, px, groundY, rigScale, 0, 'point', tipLenLocal);
      if (Math.hypot(tipNow.x - armFocal.x, tipNow.y - armFocal.y) > 92) laserOn = true;
    }
    POINTER_PROBE.pointMode = effectiveMode === 'point'; // U-3 probe reflects the sentence's contact state
    if (presentTurn) { pose.hand = 'open'; pose.brow += 0.18; }
    if (opts.weigh) {
      // UP-1.4 / A3 (review report) — the far palm presents the NEIGHBOURING
      // element at a clean target (90px under its cap), never a clamp-mangled
      // point on the far side of the body: the companionArmL solve lands the
      // hand ON the given target, so the scene's job is to pass a real one.
      // S-12 — convergence clamp: eraBars' era map saturates (sentence 6 maps
      // to era 3, so focal(si+1) returned the SAME column and both palms
      // collapsed onto one bar — a doubled hand). When the neighbour target
      // coincides with the near target, the far palm offsets one column pitch
      // toward frame centre so the weigh brackets TWO elements again.
      const nearT = focal;
      let next = opts.focal(si + 1) ?? focal;
      // F24 (report): a neighbour more than ~480px past the figure draws the
      // far palm BEHIND the torso (occluded — reads as one hand gesturing at
      // nothing). Beyond that distance the far arm holds the quiet rest and
      // the NEAR arm alone presents, gaze and head carrying the address.
      if (next && nearT && next.x - px > 480) next = null;
      if (next && nearT && Math.abs(next.x - nearT.x) < 60 && Math.abs(next.y - nearT.y) < 60) {
        next = { x: next.x + (next.x < W / 2 ? 260 : -260), y: next.y };
      }
      if (next) companionArmL(pose, px, groundY, rigScale, { x: next.x, y: next.y + 90 }, 'present', { instance: `d${g.chapterIdx}`, now: t });
      else { pose.lAU = -13 + Math.sin(t / 3400 + 1.9) * 2.4; pose.lAL = 11; }
    } else {
      // R8 (BGA visual review) — the far-arm guard: with no companion target
      // this sentence, the far arm holds the QUIET REST angles instead of the
      // sentenceHash pick, which could raise an EMPTY hand to head height
      // (the iraSplit salute, t=500-520s). One arm works, one rests.
      // (Benchmark: gestures carry meaning — an empty raised hand reads as a
      // glitch, not body language.)
      pose.lAU = -13 + Math.sin(t / 3400 + 1.9) * 2.4;
      pose.lAL = 11;
    }
  }

  // UP-9a — the comparison weigh, applied AFTER the whole companion chain
  // (every branch writes pose.lAU/lAL and would clobber the delta): on a
  // spoken comparison word the far palm rises into a two-hand counter-pose
  // for ~900ms from the word's onset — the body performs the comparison the
  // narration is making (signature motion vocabulary, learned by repetition).
  if (versusPulse > 0) {
    // SIGN LAW: the far arm hangs at lAU ≈ −13; the mirrored draw raises the
    // arm toward POSITIVE lAU (companionArmL writes −ik.aU for raised palms —
    // round 3 pushed the angle further negative and the arm pressed down).
    pose.lAU += 22 * versusPulse;
    pose.lAL += 14 * versusPulse;
    pose.brow += 0.25 * versusPulse;
  }

  // UP-9b (report) — the step-back-weigh: on the script's dropOut beats (the
  // score falls out, the payoff lands), the final sentence drives a 600ms
  // body recede — weight drops 10px, the chest opens 3°. The 12-principles
  // "delivery" read: the line lands, then the body withdraws from it.
  if (g.beat.dropOut && (g.sentenceIdx ?? -1) >= 0 && (g.sentenceIdx ?? -1) >= (g.sentenceCount ?? 99) - 1) {
    const recede = easeOutCubic(clamp01((g.sentenceT ?? 0) / 600));
    pose.rootY += 10 * recede;
    pose.lean -= 3 * recede;
    pose.brow -= 0.3 * recede;
  }

  // M4 (review fix) — THE RIDE-LEAN: when the datum drifts beyond 260px of
  // the stance (the signatureCurve/growthCurves rides, far verdicts), the
  // body shifts its WEIGHT toward the data — lean, pelvis tilt and a small
  // hip drop, capped at 4.5° — so the mass moves with the narrated figure
  // instead of the arm stretching alone (report M4: "walking a datum … is
  // implemented and unused"; benchmark: 12-principles weight — move the
  // mass, then the limb). On fixed far datums the lean settles into the
  // natural 'presenter leaning at the board' carriage.
  if (focal && !walking && !holding && !opts.avoid && (opts.mode ?? 'point') === 'point') {
    const drift = focal.x - px;
    if (Math.abs(drift) > 260) {
      const kRide = clamp01((Math.abs(drift) - 260) / 400);
      pose.lean += Math.sign(drift) * 4.5 * kRide;
      pose.pelvisTilt += Math.sign(drift) * 2.2 * kRide;
      pose.rootY += 5 * kRide;
      pose.torsoTilt += Math.sign(drift) * 1.6 * kRide;
    }
  }

  // D4 — finite-difference velocities drive head lag / tie / wrists
  const posePrev: Pose = poseAt(sid, sentenceT ?? t, t - 90, speaking ? wordTimes : [], speaking ? wordTexts : [], prevSentenceId, undefined, rigScale); // M3
  // [D1 fix — SENTENCE-GAP MICRO-EVENT] the ~110-500ms pauses between
  // sentences (~70s cumulative across the film) held the last pose dead while
  // only the caption changed (review D1). When the word stream ENDS — the gap
  // window — the body plays one breath pulse (weight settles 7px, head nods
  // off) so the hold stays owned through the pause. Deterministic: pure
  // function of the word clock.
  {
    const lastW = wordTimes.length ? wordTimes[wordTimes.length - 1] : -1;
    const gapAge = lastW >= 0 ? bt0 - (lastW + 320) : -1;
    if (gapAge >= 0 && gapAge < 450 && !walking && !holding) {
      const kGap = Math.sin(Math.PI * clamp01(gapAge / 450));
      pose.rootY += 7 * kGap;
      pose.headNod = Math.max(pose.headNod, 0.55 * kGap);
      pose.lean += 1.4 * kGap;
    }
  }
  const vel = {
    lean: pose.lean - posePrev.lean,
    rootY: pose.rootY - posePrev.rootY,
    rAL: pose.rAL - (walking ? walking.pose.rAL : posePrev.rAL),
    rAU: pose.rAU - (walking ? walking.pose.rAU : posePrev.rAU),
  };

  // U6-1 (visual review Part 3) — two-stage pointer grammar: the laser reads
  // as an instrument at 300-500px; stretched to 600-1000px it degrades into a
  // chart scratch (verified 401.1s signatureCurve, 558.6s tlhMechanic,
  // 604.1s washSale). Beyond rodScreen + 260px the beam is suppressed: the
  // arm stays extended toward the datum (the solve already aims it), the
  // drawn rod carries the sight line, and a landing ring + dot mark the
  // datum — the market-standard point-and-mark grammar.
  // (Computed BEFORE the convergence pass so far-datum arms also converge:
  // without it the solve's wrist-band clamp parked the rod pointing at the
  // floor on raised datums — caught on the C3c after-render at 276.8s.)
  const rodScreen = ROD_LEN_LOCAL * rigScale;
  let rodUnsafe = false; // U6-1 — the rod points off-frame even at base solve
  let farDatum = !!(laserOn && armFocal && !walking && !holding
    && Math.hypot(armFocal.x - px, armFocal.y - groundY) >= rodScreen + 260);
  if (farDatum) laserOn = false;

  // UPG-7b — second convergence pass with the real velocity term (the
  // wrist follow-through rides the drawn axis); a miss >150px hands the
  // sight line to the laser (the one-pointer law). U6-1: far datums converge
  // too — the arm aims at the datum even when the ring carries the mark.
  if ((!laserOn || farDatum) && focal && !walking && !holding && !opts.avoid && (opts.mode ?? 'point') === 'point') {
    // U6-1 gate-fix — converge at a FRAME-CLAMPED datum in mark mode: a high
    // off-frame datum (growthCurves endpoint, taxManaged card) drove the full
    // rod past the top edge (probe caught tips at y −19..−63). The arm aims
    // at the clamped point; the landing ring still marks the TRUE datum.
    const aimDatum = farDatum
      ? { x: clamp(armFocal.x, 140, 1780), y: clamp(armFocal.y, 130, 760) }
      : armFocal;
    const pre = { rAU: pose.rAU, rAL: pose.rAL };
    convergeRodTip(pose, px, groundY, rigScale, aimDatum, vel.rAL, tipLenLocal);
    let tipNow = rodTipScreen(pose, px, groundY, rigScale, vel.rAL, 'point', tipLenLocal);
    // U6-1 gate-fix — a far-datum convergence can still swing the full rod
    // past the frame edge (taxManaged probe: tips at y −19..−63). Revert to
    // the pre-convergence channels when the tip leaves the safe band: the
    // landing ring marks the datum, the arm stays composed. If the BASE solve
    // itself points the rod off-frame (diDecay's high cost-line datum), the
    // rod is flagged unsafe and hidden — the ring alone carries the mark.
    rodUnsafe = false;
    if (farDatum && (tipNow.y < 90 || tipNow.y > groundY - 20 || tipNow.x < 90 || tipNow.x > 1830)) {
      pose.rAU = pre.rAU;
      pose.rAL = pre.rAL;
      tipNow = rodTipScreen(pose, px, groundY, rigScale, vel.rAL, 'point', tipLenLocal);
      rodUnsafe = tipNow.y < 90 || tipNow.y > groundY - 20 || tipNow.x < 90 || tipNow.x > 1830;
    } else if (!farDatum && Math.hypot(tipNow.x - armFocal.x, tipNow.y - armFocal.y) > 92) laserOn = true;
  }
  // U-13 — the windup rides AFTER the convergence passes (so it cannot be
  // undone) and suppresses the laser for its 240ms: the reach-back is a
  // gesture, not a miss. The beam gate (U-11) stays closed meanwhile.
  const wA = datumWindup(`d${g.chapterIdx}`, focal, t);
  if (wA > 0.02 && focal && !walking && !holding && !opts.avoid && (opts.mode ?? 'point') === 'point') {
    pose.rAL -= 12 * wA;
    pose.rAU += 8 * wA;
    pose.torsoTilt += 2 * wA;
    laserOn = false;
  }

  // UP-V1 (visual review Part 5) — THE MISAIM LAW. The 92px radial hand-off
  // to the laser is too loose vertically: a settled tip 44px BELOW its datum
  // reads on screen as floor-pointing (characterMatrix 357.5-359.5s — tip
  // hovered 100-180px under the rows for ~2s, between the 5s QA samples),
  // and a tip inside a declared text rect reads as strikethrough (the rod
  // has no beamDatum clip of its own — tlhMechanic 558-560.5s rode the panel
  // title). One law for the drawn instrument: on either condition the rod
  // hides and the landing ring + dot mark the datum (the one-pointer law).
  // Runs AFTER the windup so the deliberate reach-back is never misjudged.
  let pointerMisaimed = false;
  if (wA <= 0.02 && !laserOn && focal && !walking && !holding && !opts.avoid && (opts.mode ?? 'point') === 'point') {
    const tipMis = rodTipScreen(pose, px, groundY, rigScale, vel.rAL, 'point', tipLenLocal);
    if (tipMis.y > armFocal.y + 44) pointerMisaimed = true; // below-datum = floor-pointing class
    // round 2 — the ABOVE-datum class too: a settled tip >80px past its datum
    // on the aim line (tlhMechanic 559.3s: the tip rode ~200px above the card
    // edge into the title band) is a sight line pointing PAST what it
    // narrates — hidden on the same one-pointer law.
    if (!pointerMisaimed && tipMis.y < armFocal.y - 80) pointerMisaimed = true;
    if (!pointerMisaimed && obs.length) {
      for (const o of obs) {
        if (tipMis.x > o.x - 8 && tipMis.x < o.x + o.w + 8 && tipMis.y > o.y - 8 && tipMis.y < o.y + o.h + 8) {
          pointerMisaimed = true; // rod tip inside a declared text/hero rect
          break;
        }
      }
    }
    // round 3 — the SHAFT law: the tip can land honest while the rod's BODY
    // crosses declared text (taxManaged 938-946s crossed the label column;
    // benchmarkBar 1298s crossed the ghost-row label). The drawn segment
    // wrist→tip is sampled against the declared rects at a 2px inset so a
    // corner graze never triggers but a real crossing does. One pointer, one
    // law: the instrument either lands clean or the ring carries the mark.
    if (!pointerMisaimed && obs.length) {
      const shaft = rodShaftScreen(pose, px, groundY, rigScale, vel.rAL, tipLenLocal);
      for (let k = 1; k <= 8 && !pointerMisaimed; k++) {
        const sx2 = shaft.wrist.x + (shaft.tip.x - shaft.wrist.x) * k / 8;
        const sy2 = shaft.wrist.y + (shaft.tip.y - shaft.wrist.y) * k / 8;
        for (const o of obs) {
          if (sx2 > o.x + 2 && sx2 < o.x + o.w - 2 && sy2 > o.y + 2 && sy2 < o.y + o.h - 2) {
            pointerMisaimed = true; // the drawn rod crosses declared text
            break;
          }
        }
      }
    }
    // round 3b — the LASER path obeys the same law: when the beam's sight
    // line (shoulder→datum) crosses a declared text rect (the gapBars row
    // labels from the far stance — panel round 2), the beam suppresses and
    // the steady misaim mark lands ON the true datum instead of a border.
    if (!pointerMisaimed && laserOn && armFocal && obs.length) {
      const shL = shoulderScreen(pose, px, groundY, rigScale);
      for (let kL = 1; kL <= 8 && !pointerMisaimed; kL++) {
        const sxL = shL.x + (armFocal.x - shL.x) * kL / 8;
        const syL = shL.y + (armFocal.y - shL.y) * kL / 8;
        for (const o of obs) {
          if (sxL > o.x + 2 && sxL < o.x + o.w - 2 && syL > o.y + 2 && syL < o.y + o.h - 2) {
            pointerMisaimed = true;
            break;
          }
        }
      }
      if (pointerMisaimed) { farDatum = true; laserOn = false; }
    }
    if (pointerMisaimed) {
      farDatum = true; // the ring-and-dot mark path carries the sight line
      laserOn = false;
    }
  }

  // U1-r3 (review fix) — THE FAR-DATUM CATCH: a converged tip that still
  // misses its aim by >92px is a beyond-reach datum. The one-pointer law
  // completes here: the rod hides, the landing ring + last-draw mark carry
  // the sight line, and the probe publishes laser semantics so the QA gate
  // audits the instrument path (the washSale t≈600s / decayCurve t≈765s
  // parked-tip class shipped with the rod pointing at nothing).
  if (focal && !walking && !holding && !opts.avoid && (opts.mode ?? 'point') === 'point' && !laserOn && !farDatum && armFocal) {
    const tipMiss = rodTipScreen(pose, px, groundY, rigScale, vel.rAL, 'point', tipLenLocal);
    if (Math.hypot(tipMiss.x - armFocal.x, tipMiss.y - armFocal.y) > 92) {
      farDatum = true;
      laserOn = false;
    }
  }

  // U1c — publish the resolved pointer tip for the render gate: the drawn
  // baton tip when the baton carries the sight line (point mode), the beam
  // origin when the laser does, and the PALM itself in present/cup mode (no
  // rod is drawn there — the gate checks the hand that actually renders).
  POINTER_PROBE.stance = { px, rig: rigScale };
  if (focal && !walking && !holding && !opts.avoid) {
    // U6-1 — when the rod is hidden (laser replaces it, or the off-frame
    // guard fired), the probe publishes the near-hand origin (16 local): the
    // instrument that actually renders is at the hand, and the gate checks
    // THAT, not a rod that is not on screen.
    const probeLen = (opts.mode ?? 'point') === 'point' ? (laserOn || rodUnsafe ? 16 : tipLenLocal) : 0;
    POINTER_PROBE.tip = rodTipScreen(pose, px, groundY, rigScale, vel.rAL, 'point', probeLen);
    POINTER_PROBE.datum = { ...focal };
    // U1-r4 — the bent aim travels with the tip (the beam router bends around
    // declared obstacles by design; the raw datum stays marked by the mark)
    POINTER_PROBE.aim = armFocal ? { x: armFocal.x, y: armFocal.y } : null;
    // U6-1 — a far datum in point-and-mark mode still carries the sight line
    // by INSTRUMENT (ring + rod): publish laser semantics so the QA gate
    // checks the instrument path (beam/obstacles), not impossible rod-tip
    // contact with a datum beyond reach.
    POINTER_PROBE.laserOn = laserOn || farDatum || pointerMisaimed; // UP-V1 — the gate checks the instrument path
    // U2 Law 3 — the gate exempts the whole HAND-TRANSIT window (260ms look
    // lead + ~630ms arc chase): during transit the tip is BETWEEN datums by
    // design; the gate's job is catching settled wrong aim.
    POINTER_PROBE.lead = sentenceT != null && sentenceT < LOOK_LEAD_MS + 640 && !!prevFocal;
  }
  // UP-A r2 — the contact-mark gate must also see duck/hold-state datums: the
  // mark draws there, so the gate needs the datum even without a live pointer.
  if (!POINTER_PROBE.datum && markAim && !walking && (opts.mode ?? 'point') === 'point') {
    POINTER_PROBE.datum = { ...markAim };
  }

  // P-1 fix (visual audit) — ONE POINTER: the laser decision is computed
  // by companionArm above (the solve reports it); nothing to pre-check here.
  // (The old pre-check ran a different reach test than the solve and left the
  // baton pointing at the floor on mid-reach datums — S1 in the audit.)

  // Phase 2.3 law (report §6.4) — the figure owns the left margin and may
  // slightly overlap a scene's label column: overlap creates depth. The draw
  // is tagged OWNED so the QA text gate reads figure/label proximity as the
  // designed layering it is (the same law class as the landing ring).
  // F-45c — decide the beam BEFORE the body paints: when the sight line is a
  // laser whose beam would be SUPPRESSED because tip and datum share a rect
  // (benchmarkBar/hierarchy: the datum is the row's own fill tip), the rod
  // STAYS as the pointer (parked at the row's left region) instead of hiding —
  // a visible pointer beats a pointerless frame; the scene's focusPing marks
  // the exact datum.
  const tip16Pre = laserOn && armFocal ? rodTipScreen(pose, px, groundY, rigScale, vel.rAL, 'point', 16) : null;
  const beamPre = (laserOn && armFocal && tip16Pre)
    ? beamDatum(tip16Pre, armFocal, obs)
    : null;
  const rodKept = !!(beamPre && beamPre.suppressed && beamPre.tipInsideRect);
  // U1-3 + U6-1 — when the sight line toward a far datum crosses a DECLARED
  // obstacle (the measured title rect, a card), the drawn ROD would strike
  // through it exactly like the retired beam (the turnoverBars strikethrough
  // class). In point-and-mark mode the rod hides and the landing ring marks
  // the datum instead — the arm still aims, nothing crosses the words.
  const rodCrossesObstacle = !!(farDatum && beamPre && !beamPre.suppressed
    && armFocal && Math.hypot(beamPre.x - armFocal.x, beamPre.y - armFocal.y) > 40);
  // CR-1/U2 (premium review) — ROD-EXTENSION BRIDGE. On a clean far-datum
  // beat the rod no longer parks and hands the sight line to a separate
  // beam (the floating-line + detached-dot read: tlhMechanic t≈578s, review
  // Exhibit 3). The drawn rod itself extends to the beam-clip end, so the
  // shaft runs fist → datum as one instrument. The hidden-rod + beam path
  // stays ONLY where the rod genuinely cannot render (suppressed/crossing/
  // unsafe/misaim) — the text-protection laws are untouched.
  let rodExtendLocal = 0;
  const beamClean = !!(laserOn && beamPre && !beamPre.suppressed && !beamPre.crossing && !rodCrossesObstacle && armFocal);
  if (beamClean) {
    const tipNow = rodTipScreen(pose, px, groundY, rigScale, vel.rAL, 'point', ROD_LEN_LOCAL);
    // bridge target: the clipped end, extended up to 40px toward the datum's
    // own mark (markPos) when the two sit close — the shaft joins the landing
    // dot instead of stopping 15-40px short of it (the panel's detached-dot
    // verdict on CR1). Obstacle law unchanged: the extension is capped and
    // only fires on clean (non-crossing) beats.
    let endX = beamPre!.x, endY = beamPre!.y;
    const mk = POINTER_PROBE.markPos;
    if (mk) {
      const dMk = Math.hypot(mk.x - endX, mk.y - endY);
      if (dMk > 8 && dMk < 60) { endX = mk.x; endY = mk.y; }
    }
    rodExtendLocal = Math.max(0, Math.hypot(endX - tipNow.x, endY - tipNow.y) / rigScale);
  }
  // U1 — one shared verdict for "no instrument renders": the draw call's
  // hideRod flag and the mark block's guarantee read the SAME expression.
  // [REVIEW FIX F-13/U6] POINTER TRANSIT RULE: when the focal datum moved
  // >40px at sentence onset, the rod suppresses for the 260ms look-lead (the
  // arm holds the previous datum via armFocal; the steady contact mark still
  // renders). Closes the four transit residuals the sweep caught — the rod
  // crossing the taxManaged title (t≈900s), the benchmarkBar kicker (t≈1220s),
  // the feeChips "83%" mid-reach (t≈180s), and the rod aiming above the
  // signatureCurve's undrawn leading edge (t≈383.5s).
  const datumMoved = !!(prevFocal && focal && Math.hypot(focal.x - prevFocal.x, focal.y - prevFocal.y) > 40);
  const inTransit = datumMoved && (sentenceT ?? 1e9) < LOOK_LEAD_MS;
  const hideRodNow = (laserOn && !beamClean && !rodKept) || rodCrossesObstacle || rodUnsafe || pointerMisaimed || inTransit;
  // UP-V9 (premium pack) — PARKED ROD: when the laser owns the sight line and
  // the beam actually renders, the hand keeps a short parked baton (18 local)
  // instead of an empty pointing paddle. Misaim/unsafe/transit classes keep the
  // full hide (an instrument aimed at nothing is the worse defect).
  // UP-V9 r2 (F-CR3) — transit parks the baton too: a short 18-unit baton at
  // the hand crosses no text, so the hand never reads empty mid-travel (the
  // rod-aims-at-sky sweep, turnoverBars t≈310.3s).
  const rodParked = (hideRodNow && laserOn && beamClean && !pointerMisaimed && !rodUnsafe) || inTransit;
  tagGraphic('figure', () => drawStickman(ctx, px, groundY, rigScale, t, {
    pose: walking ? walking.pose : pose,
    faceScale: 1.55, // U2-2 data-rig face floor 1.45 → UP-D (visual review) 1.55: glasses+hair must survive 320px thumbnails on the ~70% of runtime the figure spends at this rig; still far from the chibi read
    reflection: true,
    rimBoost: opts.rimBoost ?? 0.26, // U2-1 (visual review Part 3) — rim raise 0.12→0.26 completes the suit value lift; UP-V9: scenes may raise it (the cold-open hook lights its presenter harder)
    vel,
    hideRod: hideRodNow, // P-1 one-pointer + U1-3 title protection + U6-1 off-frame guard + UP-V1 misaim law
    rodParked, // UP-V9 — the hand never reads empty while the beam carries the line
    rodGold: true, // U-14 — data scenes carry the gold chart-layer instrument; the ivory baton stays the chapter-card prop
    rodExtend: rodExtendLocal, // CR-1/U2 — the rod bridges the wrist→datum gap itself
    impactT: holding && holdAge >= 0 && holdAge < 900
      ? t - (sentenceT ?? 0) + 250
      : (opts.impactNear ? opts.impactNear(px) : opts.impactT),
  }, opts.seed ?? 11));

  // BUG-1 — publish the figure's design-space silhouette for the QA gate
  // (same span math as standClearOfText: body half-width + presentation rod).
  {
    // body-only silhouette (the presentation ROD overlaps panels BY DESIGN —
    // pointing at the datum — and is audited by the pointer gates; the
    // figure-on-text bug is the BODY covering text).
    const sHalf = 150 * rigScale / 1.8;
    const sTop = groundY - 470 * rigScale / 1.8;
    FIGURE_PROBE.box = { x: px - sHalf - 24, y: sTop, w: sHalf * 2 + 48, h: groundY + 14 - sTop }; // ±24px lean headroom, no rod
  }

  // U6-1 — the point-and-mark landing: ring + dot ON the datum, drawn after
  // the figure so the mark rides over the chart exactly where the sight line
  // ends (the beam class this replaces never rendered a mark at this range).
  // UP-V1 — the misaim path lands here too: a rod that cannot land honest
  // never draws; the ring always marks the datum the sentence is about.
  if (farDatum && armFocal && !FOCAL_STATE.spot) { // MG-3 - the spotlight owns the datum in this half-period; one focal device per frame
    const aR = clamp01((sentenceT ?? 0) / 200) * (speaking ? 0.95 : 0.5);
    if (aR > 0.02) {
      impactRing(ctx, armFocal.x, armFocal.y, Math.max(0, (sentenceT ?? 0) % 900), 26, 54, aR * 0.85, PALETTE.gold);
      ctx.save();
      ctx.beginPath();
      ctx.arc(armFocal.x, armFocal.y, 3.4, 0, Math.PI * 2);
      ctx.fillStyle = rgba(PALETTE.goldBright, aR);
      ctx.fill();
      ctx.restore();
    }
  }
  // UP-A (visual review) — THE ALWAYS-ON CONTACT MARK. The instrument state
  // machine (rod / laser / ring) left frames where NOTHING marked the datum
  // the sentence names — the steady 14px misaim ring measured near-invisible
  // at 720p phone size. One law: whenever the figure points at a datum, a
  // 6px gold contact dot + 18px soft halo ride ON the datum for the whole
  // sentence, independent of which instrument carries the sight line. The
  // eye always has a marker at the narrated number (the point-and-mark
  // grammar completed; benchmark: the datum stays legible at phone size).
  // UP-A r2 (independent-review round) — the mark is independent of the
  // FIGURE's posture too: the SEC-case duck (avoid) and the plate catch
  // (hold) still name a datum the viewer must track, so the mark rides the
  // datum through those states. Only the walk transit suppresses it.
  if (markAim && !walking && (opts.mode ?? 'point') === 'point') {
    // U1 (review fix) — THE CONTACT GUARANTEE LAW: when no instrument renders
    // (rod hidden by the misaim/off-frame laws, no kept beam, no landing ring),
    // the always-on mark MUST render at full strength with no 200ms fade — a
    // narrated datum is never unmarked (report U1/M1/M2; benchmark: the datum
    // stays legible at phone size through every instrument state).
    // U1-r2 — the mark PUBLISHES (markPos + markA) and the DIRECTOR draws it
    // in the post-scene layer: scene cards that paint after the figure
    // overpainted the in-figure mark (decayCurve t≈765s: 0 gold px at the
    // datum while markA published 0.95). Last draw = never occluded.
    const instrumentVisible = farDatum || pointerMisaimed || !(hideRodNow || rodUnsafe);
    const mkA = clamp01((sentenceT ?? 0) / 200) * (speaking ? 0.95 : 0.5);
    const mkAG = instrumentVisible ? mkA : Math.max(0.95, mkA); // guarantee
    POINTER_PROBE.markA = mkAG; // F-07 — publish for the contact-mark gate
    // U1-r2 — markPos is the SCREEN-space datum (post-camera): the gate scans
    // the raw canvas, and the close-phase camera maps the design point
    // elsewhere on screen (the 0-gold class at decayCurve t≈765s)
    const markS = camState.scale || 1;
    POINTER_PROBE.markPos = {
      x: 960 + camState.dx + (markAim.x - 960) * markS,
      y: 540 + camState.dy + (markAim.y - 540) * markS,
    };
    POINTER_PROBE.datum = { x: markAim.x, y: markAim.y }; // aim semantics (design space, matches the tip probe)
  }
  // UP-V2r3 round 2 (U1/AF-20 panel note) — when the MISAIM law hides the rod
  // mid-sentence, the transient 900ms ring pulse reads as "no mark at all"
  // between pulses. The misaim path carries a STEADY mark instead — UP-A
  // raises it to phone-legible values: an 18px ring + 6px dot at the datum,
  // visible for the whole sentence.
  if (pointerMisaimed && armFocal && !laserOn) {
    tagGraphic('ring', () => { // H2 law — owned, same class as the always-on mark
      ctx.save();
      ctx.strokeStyle = rgba(PALETTE.gold, 0.65);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(armFocal.x, armFocal.y, 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(armFocal.x, armFocal.y, 6, 0, Math.PI * 2);
      ctx.fillStyle = rgba(PALETTE.goldBright, 0.95);
      ctx.fill();
      ctx.restore();
    });
  }

  // U7 — the caught element: falls the last 28px into the cupped palm, takes
  // a damped settle bounce, and a contact shadow gathers under it. Paints
  // AFTER the figure so the fingers wrap the prop (the S-01 contact law).
  // REVIEW FIX (gate round 3) — the fall waits for the stand: during the
  // 1.1s walk the palm swung the plate across the chart's row label. The
  // plate now falls once he has arrived.
  if (holding && opts.hold && holdAge > -1e8 && !walking) {
    // UP-A — anchor to the SQUASH-TRUE palm: during the catch the body compresses
    // (impactT runs through the same 900ms window), so the un-squashed FK palm
    // floats ~110-130px above the drawn hand — the U7 plate rendered in mid-air
    // over an empty fist. palmScreenSquashed mirrors the draw-time squash chain.
    const impactAge = holdAge >= 0 && holdAge < 900 ? holdAge : undefined;
    const palm = palmScreenSquashed(pose, 1, px, groundY, rigScale, {
      extra: 5,
      walkPhase: pose.walkPhase,
      walkSpeed: pose.walkSpeed,
      velRootY: vel.rootY,
      impactAge,
    });
    const enter = clamp01((holdAge + 650) / 650);
    const fall = Math.pow(easeOutCubic(enter), 2.0);
    const settle = holdAge > 0 ? Math.sin(holdAge / 90) * 4 * Math.exp(-holdAge / 260) : 0;
    // UPG-8 — the caught plate's top edge clears the chin by ≥70px at every
    // rig (the rendered heartbeat $48B / bridge $5.1M plates covered the face).
    // [REVIEW FIX F-07/U5] the clearance line must be computed at the SAME
    // faceScale the figure draws (1.55, see the draw call below) — the old
    // 1.25 put the computed chin 40-60px too high and the caught plates
    // rendered over the chin/mouth (bpsCompare t≈520s, heartbeat t≈840s,
    // distribBars t≈880s, secCase catch t≈762s).
    const chinY = headBottomScreenY(groundY, rigScale, 1.55);
    const hyRaw = palm.y - opts.hold.size * 0.5 - 6 - (1 - fall) * 28 + settle;
    const hy = Math.max(hyRaw, chinY + 70 + opts.hold.size * 0.36 * 0.5);
    ctx.save();
    ctx.translate(palm.x, hy);
    // UP-9a (report) — the flip-to-camera: over the 300ms after the plate
    // lands it turns toward the viewer (scaleX 0.25 → 1 cosine) so the hero
    // number visually PRESENTS instead of appearing in place. (Benchmark:
    // signature motion vocabulary — a learned, repeatable body motion.)
    {
      const flip = holdAge >= 0 && holdAge < 300 ? Math.abs(Math.cos((holdAge / 300) * Math.PI)) * 0.75 + 0.25 : 1;
      if (flip !== 1) ctx.scale(flip, 1);
    }
    if (enter > 0.75) {
      ctx.save();
      ctx.globalAlpha = 0.28 * ((enter - 0.75) / 0.25);
      ctx.fillStyle = 'rgba(2,4,9,0.6)';
      ctx.beginPath();
      ctx.ellipse(0, opts.hold.size * 0.52, opts.hold.size * 0.42, opts.hold.size * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // REVIEW FIX (CA-3) — the draw fn receives the plate's screen anchor so a
    // scene can animate the hand-off FROM its on-chart position.
    opts.hold.draw(ctx, opts.hold.size, enter, { x: palm.x, y: hy });
    ctx.restore();
  }

  // U1 — the presenter laser: when the focal lies beyond arm + pointer, the
  // bridge is a DARK-CASED gold beam ending 14px short of the datum where a
  // pulsing ring + gold dot LAND ON the data.
  // CR-1/U2 (premium review) — the beam now draws ONLY on beats where the
  // extended rod cannot render (suppressed/crossing/unsafe/misaim). On clean
  // beats the ROD itself bridges fist→datum (rodExtend), so the sight line
  // is one instrument anchored in the hand — the floating-line class is gone.
  // B6 fix (frame-review §A6/P1.5): (1) the 2-segment hop is retired —
  // beamDatum snaps the datum to a declared obstacle's near border, so the
  // beam is ONE straight segment that never crosses protected content (the
  // heartbeat Λ and the elmVerdict headline slice are gone); (2) 'present'
  // scenes never fire a beam — an open palm presenting a plate needs no
  // laser (vendorCompare, wealthfrontCase, stepUp, waterfall); (3) the core
  // thickens 2.4→3.6px so the pointer reads as a deliberate instrument, not
  // a chart scratch; (4) the landing dot uses armFocal (the ring's datum) so
  // dot and ring can never separate during the look-then-reach lead window.
  if (laserOn && armFocal && hideRodNow) { // CR-1/U2 — beam only when the extended rod cannot render
      // UP-1.1/UP-1.2 (review report) — the beam departs from the DRAWN tip:
      // rodTipScreen shares drawStickman's exact rod axis (wrist cock + vel
      // follow-through + droop), so baton, beam and datum are one line.
      // P-1 fix (visual audit) — with the baton SUPPRESSED (one-pointer law)
      // the beam projects from INSIDE the drawn hand (16 local ≈ the palm
      // plane, under the curled index): the origin sits under the glove
      // silhouette so the sight line reads as leaving the FINGERS — the
      // panel round 2 measured the 26-local origin a glove-width short of
      // the drawn index tip at 415s.
      const tip = rodTipScreen(pose, px, groundY, rigScale, vel.rAL, 'point', 16);
      // U-11 (audit report Part 3 item 11) — the beam carries the sight line
      // for its whole laser window with a short alpha ramp: the landing ring
      // + dot sit ON the datum from the first laser frame (contact truth),
      // and the rod never vanishes into a pointerless dead zone (the first
      // gated build rendered 600ms with NO pointer at all — caught on the
      // U-13 windup strip and reverted to ramp-only).
      const a = clamp01((sentenceT ?? 0) / 200) * (speaking ? 0.95 : 0.5);
      if (a > 0.02) {
        const beam = beamPre!;
        const end = { x: beam.x, y: beam.y };
        const suppressed = beam.suppressed;
        const dx0 = end.x - tip.x, dy0 = end.y - tip.y;
        // F-45 — when the datum sits in the free gutter BEYOND a rect the
        // tip is inside, the beam crosses that rect: the inside stub
        // renders at ~0.2 alpha (an instrument passing over already-read
        // content, never a full-ink strikethrough) and the visible beam
        // starts at the rect's exit border. The one-pointer law holds.
        const crossPt = beam.crossing
          ? (() => {
              const cand = obs.filter((o) => tip.x > o.x && tip.x < o.x + o.w && tip.y > o.y && tip.y < o.y + o.h);
              if (!cand.length) return null;
              const o = cand[0];
              const exX = dx0 >= 0 ? o.x + o.w : o.x;
              const exY = dy0 >= 0 ? o.y + o.h : o.y;
              const tE = dx0 !== 0 ? (exX - tip.x) / dx0 : (dy0 !== 0 ? (exY - tip.y) / dy0 : 1);
              return tE > 0 && tE < 1 ? { x: tip.x + dx0 * tE, y: tip.y + dy0 * tE } : null;
            })()
          : null;
        POINTER_PROBE.beamEnd = { ...end };
        POINTER_PROBE.beamObstacles = obs.length ? obs : null;
        POINTER_PROBE.beamSuppressed = suppressed;
        if (!suppressed) {
        ctx.save();
        ctx.lineCap = 'round';
        // F-45 (audit flaw: pitchDeck rendered ZERO pointers for tiles 1-2 —
        // the rod parked at reach limit INSIDE tile 0, so the beam was born
        // inside a declared rect and the suppress law killed it). Scoped
        // exception: when the datum sits in the free gutter BEYOND the rect
        // the tip is inside (not inside another declared rect), the beam
        // crosses that rect with a 0.22-alpha inside segment and lands on
        // the datum's own near border — the one-pointer law holds without
        // striking the datum's text. The suppress law is unchanged when the
        // datum itself is inside a declared rect (the benchmarkBar class).
        const dx = end.x - tip.x, dy = end.y - tip.y;
        const l = Math.hypot(dx, dy) || 1;
        const ex = end.x - (dx / l) * 14, ey = end.y - (dy / l) * 14;
        // 1) dark casing — separates the beam from the chart glow it crosses
        // FLAW A5 / UPG R4a (BGA visual review) — the 0.55α/6px casing read as
        // a black scratch across glowing charts (verified on signatureCurve
        // 411s + washSale 598s). Softer: 0.32α @ 4.5px, core 2.8px at 0.8 gain
        // — an instrument, not a scratch.
        // F-45/F-46 — crossing stub + origin swap + width bump
        const org = crossPt ?? tip;
        if (crossPt) {
          ctx.strokeStyle = `rgba(10,14,26,${0.10 * a})`;
          ctx.lineWidth = 5.2;
          ctx.beginPath();
          ctx.moveTo(tip.x, tip.y);
          ctx.lineTo(crossPt.x, crossPt.y);
          ctx.stroke();
          ctx.strokeStyle = rgba(PALETTE.goldBright, a * 0.18);
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(tip.x, tip.y);
          ctx.lineTo(crossPt.x, crossPt.y);
          ctx.stroke();
        }
        ctx.strokeStyle = `rgba(10,14,26,${0.36 * a})`; // F-46 — 4.5px read as a hairline at phone size
        ctx.lineWidth = 5.2;
        ctx.beginPath();
        ctx.moveTo(org.x, org.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        // 2) gold core at constant alpha along the beam
        ctx.strokeStyle = rgba(PALETTE.goldBright, a * 0.8);
        ctx.lineWidth = 3.2; // F-46 — core width bump
        ctx.beginPath();
        ctx.moveTo(org.x, org.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        // 3) ON-datum landing — a pulsing ring + the contact dot. MARKER LAW
        // (BGA frame review): the marker anchors to the CLIPPED beam end (the
        // border the sight line actually reaches), never the raw datum — the
        // old block drew the ring + dark backing disc AT armFocal even when
        // beamDatum had clipped the beam, so on benchmarkBar the 10px dark
        // disc + 19px ring were stamped INSIDE the benchmark fill.
        const age = (sentenceT ?? 0) % 1200;
        const rp = clamp01(age / 1200);
        tagGraphic('ring', () => {
          // UPG R4a (BGA visual review) — ring 9+18·rp → 7+12·rp: the old pulse
          // halo read as a UI ping stamped on the data.
          // R2 — the pulse dies quadratically (fade² like impactRing) so the
          // tail can never pop to solid — the same alpha-underflow class S2.
          const fade = Math.max(0, 1 - rp);
          ctx.strokeStyle = rgba(PALETTE.goldPale, a * fade * fade * 0.9);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(end.x, end.y, 7 + 12 * rp, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(end.x, end.y, 10, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(8,12,22,0.78)';
          ctx.fill();
          ctx.beginPath();
          ctx.arc(end.x, end.y, 4.6, 0, Math.PI * 2);
          ctx.fillStyle = rgba(PALETTE.goldPale, Math.min(1, a * 1.6));
          ctx.fill();
          ctx.strokeStyle = rgba(PALETTE.goldDeep, Math.min(1, a * 1.4));
          ctx.lineWidth = 1.0;
          ctx.stroke();
        });
        ctx.restore();
        } // !suppressed
      }
  }
}
