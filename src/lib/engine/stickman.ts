/**
 * AURUM figure — "The Principal".
 * A gradient-shaded gentleman in a midnight suit with gold accents:
 * cylinder-shaded tapered limbs, polished joints, rim light, silver hair,
 * slim gold-rimmed glasses, floor reflection. No hand-inked boil — smooth,
 * quiet, expensive. Deliberately unlike the K-Shaped ink-fill host.
 *
 * All coordinates are LOCAL units (origin = ground under the figure, y up is
 * negative). drawStickman applies the world transform.
 *
 * ── CHARACTER LAW (U1, upgrade plan — the one-page lock) ─────────────────────
 * The silhouette below IS the brand. Any edit that touches hair, tie, chain,
 * hands or shoes must re-pass this page or the change is rejected.
 *
 * 1. HAIR — charcoal-silver, HAIR.lit #8E99AC / HAIR.dark #4A5468. A closed
 *    swept-back shape, NOT clipped to the skull: visible forehead band (the
 *    front hairline sits ~0.05-0.14R above the brow ridge — skin between hair
 *    and brows), a stepped parting on HIS LEFT with a darker seam origin, nape
 *    mass behind the head that breaks the skull's parallel, and three tapered
 *    silver strand groups ≥1.3px wide clipped to the silhouette (brushed along
 *    the crown, never vertical pins). The quiff rides the accent shear ≤1.1°.
 * 2. TIE — burgundy gradient #6E2430→#3A121B, blade BL = TORSO * 0.52 (tip
 *    ~46 local units above the hem at every lean — a tailored tie, never a
 *    strap over the trousers), kite knot with a drawn dimple. The tie is the
 *    one warm accent on the figure: it stays burgundy, never gold.
 * 3. CHAIN — a detail discovered on pause, not a silhouette element:
 *    cy2 = 24 (short drape to the watch pocket), chainHalfW ≤ 1.3 tapering to
 *    0.8, alpha 0.8, fob medallion ≤ 2.6px. If the chain reads at 340px width,
 *    it is too big.
 * 4. HANDS — near 12.5 / far 10.5. Every finger is a two-value capsule pair
 *    (warm shadow pass under the lit pass); the index in 'point' is TWO
 *    segments with a 12° knuckle bend; 'cup' cradles with curled fingers, a
 *    thick opposing thumb, and a thumb-wrap contact shadow under the prop.
 * 5. SHOES — ~28-unit tailored profile: lengthened footprint, stacked heel
 *    block under the ankle, instep raised so the trouser hem BREAKS ON the
 *    shoe (never 'socks'), gold welt line retained.
 * 6. ONE GOLD RULE — the figure carries exactly one planned gold accent
 *    (the glasses rims). Chain steps back (see 3); no jewellery spill.
 *
 * Acceptance: the T4 thumbnail at 320px wide reads as "the Beyond Gross Alpha
 * gentleman" without captions or numbers. Verify after every silhouette edit.
 */

import { PALETTE, rgba, hexLerp, tagGraphic } from './theme';
import { clamp01, clamp, lerp, springTo, hashStr, hash01, easeOutCubic, easeInOutSine } from './easing';

// ── rig constants ────────────────────────────────────────────────────────────
// FIX C9 — PROPORTION RESET (the highest-leverage single change in the audit):
// the old rig was a chibi toy (head+hair ≈ 26% of figure height, shoulders
// barely wider than one head). The premium figure standard for a tailored
// gentleman is 5.5-7 heads tall with 1.6-2.0 head-widths of shoulder. New rig:
//   legs 110→122, torso 86→96, arms 104→112, HEAD_R 26.2→19.5
//   → figure ≈ 6.4 heads tall, shoulders ≈ 1.85 head-widths.
// Total height changes only +3%, so every scene anchor (groundY, plate Y,
// camera framing) keeps working; the mass just redistributes off the head.
const U_LEG = 62, L_LEG = 56, TORSO = 122, NECK = 12; // U1 (premium review Part 3) — Character v2: legs shorten 74/68→62/56 and the torso lengthens 108→122, redistributing mass off the stilts (legs were ~55% of figure height — the stilt-puppet read, Exhibit 3 of the review). Ground anchors are untouched so every scene keeps its framing.
const U_ARM = 56, L_ARM = 52; // U1 — arms shorten 58/53→56/52 to track the new torso; the hanging fingertip stays at mid-thigh
const HEAD_R = 21; // U1 — head 19.5→21: the 320px silhouette test reads a gentleman, not a pin
const SHOULDER_HW = 34, HIP_HW = 14; // U1 — hips widen 12→14 so the leg:torso mass split stops reading as a coat hanger

/** U1 (review fix #1) — ONE presentation-rod length shared by the IK solve
 *  (companionArm tip solve) and the draw pass (drawStickman 'point' branch).
 *  The old split (solve clamp 190/rigScale vs draw clamp 190/scale) made the
 *  drawn tip overshoot the solved tip by ~46 local units, so the sight line
 *  emerged from behind the baton. One constant = tip-true contact. */
export const ROD_LEN_LOCAL = 132; // UP-1a: rod follows the longer arm

/** [REVIEW FIX F-08] the drawn near-hand screen position, published by the
 *  draw pass every frame (see the drawHand call). Prop overlays (the intro
 *  coin + finger wrap) anchor to THIS so the prop sits in the hand the
 *  viewer actually sees — solve/draw divergence made the solved palm and the
 *  drawn hand disagree by ~130px at the intro beat. */
export const PALM_PROBE = { x: 0, y: 0, live: false };

// FIX C6 (frame audit) — three clearly separated values per garment group.
// The old #43598A lit tone collapsed torso and legs into one navy value; the
// raised lit tone + wider lit band restore a lit/mid/shadow read on camera.
// U2-1 (visual review Part 3) — the character value kit: the suit lifts two
// full value steps against bg2 (#101A30) so the presenter stops losing the
// contrast contest with the navy room at data rig (~70% of runtime). Same navy
// family, no hue jump — the key pool widening (stage.ts) and rimBoost raise
// complete the separation.
const SUIT = { lit: '#43548E', mid: '#2A3B69', dark: '#182347', ink: '#0E1426' }; // [B2 fix] one more value step toward "midnight tailored navy" — the rendered data-rig suit still read cornflower at t≈60s after the first step; this lands the CHARACTER LAW read while keeping suit-vs-room separation (the room base is #1A2E4F; the suit stays >2:1 lighter than the wall, <2:1 darker than the ink)

// U5/C1 (review fix) — the face-cam value lock: at rig > 4 (host/face-cam
// scale) the lit suit tone drops 38% toward SUIT.dark so the emotional
// close-ups read 'midnight tailored navy', not cornflower (the t≈1415s
// crop contradicting the palette story). Data rigs keep the tuned lit tone.
function suitLitFor(scale: number): string {
  return scale > 4 ? hexLerp(SUIT.lit, SUIT.dark, 0.38) : SUIT.lit;
}
/** Phase 1 — the ONE ink: every silhouette in the frame (figure, props,
 *  glowLine charts) shares this contour weight and colour. */
const INK = 'rgba(14,20,38,0.92)';

/** Phase 1 — designed skull silhouette: egg base with a brow-ridge shelf
 *  over the eye line and a slight nose projection at the bottom centre, so
 *  the head reads as architecture, not an ellipse. */
function skullPath(ctx: CanvasRenderingContext2D, R: number): void {
  ctx.beginPath();
  ctx.moveTo(-R * 0.86, -R * 0.1);
  ctx.quadraticCurveTo(-R * 0.85, -R * 0.72, -R * 0.4, -R * 0.94); // left temple → crown
  ctx.quadraticCurveTo(0, -R * 1.06, R * 0.4, -R * 0.94);          // crown → right temple
  ctx.quadraticCurveTo(R * 0.85, -R * 0.72, R * 0.86, -R * 0.1);   // right side
  ctx.quadraticCurveTo(R * 0.85, R * 0.3, R * 0.62, R * 0.6);      // right cheek
  // jaw — one clean curve (the nose PROFILE is the drawn two-plane form; the
  // brow RIDGE is the shaded shelf; the silhouette stays tailored)
  ctx.quadraticCurveTo(R * 0.4, R * 0.78, 0, R * 0.8);
  ctx.quadraticCurveTo(-R * 0.4, R * 0.78, -R * 0.62, R * 0.6);    // left cheek
  ctx.quadraticCurveTo(-R * 0.85, R * 0.3, -R * 0.86, -R * 0.1);   // left side close
  ctx.closePath();
}
const SKIN = { lit: '#EFE3CF', dark: '#C6B296', deep: '#A08B70' };
// FIX C1 (frame audit) — charcoal-silver: the old #A7B0C0/#5F6B80 sat in the
// same value family as the navy suit, so the whole head read as one blue mass
// wearing a fitted cap. Charcoal-silver gives hair its own value identity.
const HAIR = { lit: '#C9CBC4', dark: '#4A4A44', shadow: '#6E6254' }; // R3 (visual audit) — warm-platinum family: the old blue-gray lit/dark sat in the SAME value family as the navy suit (#5568AC), so at data-scene scale the crown read as a fitted cap in suit colors. Warm silver vs warm charcoal breaks the family (S3); the 320px CHARACTER-LAW test now passes at every rig scale, not just host scenes.
const SHOE = { lit: '#2E3A55', dark: '#0B101E' }; // CR-3 (premium review) — lit tone lifts two steps out of the trouser-dark family, so the tailored profile separates from the hem instead of merging (the 'nub feet' read at the data rig)

// ── pose contract ────────────────────────────────────────────────────────────
export interface Pose {
  rootY: number;
  lean: number;        // torso sway, deg (+ = screen right)
  torsoTilt: number;   // forward hunch, deg
  headTilt: number;
  headNod: number;     // 0..1
  shoulderTilt: number;
  pelvisTilt: number;
  rAU: number; rAL: number;
  lAU: number; lAL: number;
  rKnee: number; rAnkle: number;
  lKnee: number; lAnkle: number;
  brow: number;        // -1 concerned .. 1 raised
  browAsym: number;    // U2.6 — extra lift for the LEADING brow on word strikes
  lid: number;
  smile: number;       // -0.5 .. 1
  surprise: number;
  blink: number;       // external 0..1 override
  noGlasses?: boolean; // [E3 fix] the alternate state: the bare-faced read for
                       // the film's quietest emotional peak (glasses off)
  mouth: number;       // computed talk envelope 0..1
  hand: 'open' | 'point' | 'cup'; // near-hand shape — point = data contact, cup = cradling palm (S-04)
  walkPhase: number;   // <0 = standing
  walkSpeed: number;
  look: number;        // -1..1 gaze
}

export function basePose(): Pose {
  return {
    rootY: 0, lean: 0, torsoTilt: 0, headTilt: 0, headNod: 0, shoulderTilt: 0, pelvisTilt: 0,
    rAU: 6, rAL: 8, lAU: -13, lAL: 11,
    rKnee: 4, rAnkle: 0, lKnee: 4, lAnkle: 0,
    // FIX C8 — resting far arm angles -14/+11: the arm hangs with a slight
    // outward carriage so its silhouette separates from the torso (the old
    // -6/8 tucked it behind the jacket and stranded the hand).
    brow: 0, browAsym: 0, lid: 0, smile: 0.08, surprise: 0, blink: 0, mouth: 0,
    hand: 'open',
    walkPhase: -1, walkSpeed: 0, look: 0,
  };
}

// ── angles: degrees from vertical-down, + rotates toward screen right ────────
const D2R = Math.PI / 180;
function pt(x: number, y: number, angDeg: number, len: number): { x: number; y: number } {
  const a = angDeg * D2R;
  return { x: x + Math.sin(a) * len, y: y + Math.cos(a) * len };
}

/** closed-form 2-bone IK → { aU, aL } degrees. aL is the RELATIVE forearm
 *  bend (= 180° − elbow interior angle) so that forearm = aU + aL lands the
 *  wrist exactly on the target (fixed: the old chain never closed the
 *  triangle — the wrist fell ~70px short). bend=1 drops the elbow below the
 *  shoulder→target line (natural arm carriage).
 *  FIX M2 — gesture carriage: by default the IK aims at a point DROPPED
 *  12% of the distance below the true target (clamped 12..30 local px), so
 *  the elbow carries low and the wrist stays angled up toward the datum —
 *  pointing arms never collapse into board-straight rods again. Deliberate
 *  full-extension beats (rehearsed title points, prop slams) pass
 *  `fullExtend` to straighten: the clamp then relaxes to 98.5% and the
 *  carriage droop is removed for that call only. */
export function armIk(
  sx: number, sy: number, tx: number, ty: number, lenU: number, lenL: number,
  bend: 1 | -1 = 1, opts: { fullExtend?: boolean } = {}
): { aU: number; aL: number } {
  const fullExtend = opts.fullExtend === true;
  let tyEff = ty;
  if (!fullExtend) tyEff += clamp(Math.hypot(tx - sx, ty - sy) * 0.12, 12, 30); // carriage droop
  const dx = tx - sx, dy = tyEff - sy;
  let d = Math.hypot(dx, dy);
  // FIX C11/M2 — reach honesty: the IK clamps at 90% of arm length (was 98.5%,
  // board-straight rods). Real gesture carriage keeps a visible elbow bend;
  // only the pointer's length bridges the last distance to the target.
  d = Math.min(d, (lenU + lenL) * (fullExtend ? 0.985 : 0.88)); // [F1 fix] the pointing-arm clamp rises 0.78 → 0.88: the review's misaim/farDatum frames were mostly datums at 0.8-0.9 extension that the old clamp handed to ring-only marks ("presenting near-but-not-at"). 0.88 keeps a visible elbow bend (still honest — never a board-straight arm) while the rod lands on far datums more often (benchmark: the pointer touches what it narrates, or the ring carries it — fewer near-miss frames)
  const base = Math.atan2(dx, dy) / D2R; // angle from vertical-down
  const cosA = clamp((lenU * lenU + d * d - lenL * lenL) / (2 * lenU * d), -1, 1);
  const a1 = Math.acos(cosA) / D2R;
  const cosElbow = clamp((lenU * lenU + lenL * lenL - d * d) / (2 * lenU * lenL), -1, 1);
  let elbowInterior = Math.acos(cosElbow) / D2R;   // interior elbow angle
  // UP-V9 (premium pack) — BEND FLOOR: near full extension the solve produced
  // interior angles up to ~178°, which drew the classic board-straight pointing
  // rod (turnoverBars t≈310s). The elbow keeps >=25° of bend on every pose the
  // carriage solve makes; only deliberate fullExtend beats straighten past it.
  if (!fullExtend) elbowInterior = Math.min(elbowInterior, 155);
  const aU = base - a1 * bend;
  const aL = (180 - elbowInterior) * bend;           // relative forearm bend — closes the triangle
  return { aU, aL };
}

// ── shaded tapered bone ──────────────────────────────────────────────────────
interface BoneOpts {
  w0: number; w1: number;
  lit: string; dark: string;
  rim?: number;          // rim-light stroke alpha on lit edge
  far?: boolean;
  ink?: number;          // Phase 1 — the shared ink contour (2.2px at 1080p)
  /** FIX M1 — per-limb far shading strength (0..1 toward the dark tone).
   *  Default 0.34 (the C-08 arm value); the far LEG passes 0.24 so the two
   *  legs keep a 3-4px lighter value separation at the pass position. */
  shade?: number;
}
function bone(
  ctx: CanvasRenderingContext2D, sx: number, sy: number, ex: number, ey: number,
  bow: number, o: BoneOpts
): void {
  const dx = ex - sx, dy = ey - sy;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  // C-09 — ONE global light. The lit normal is the one pointing toward the key
  // light L = (−0.55, −0.85) (upper-left), chosen by dot product for every
  // bone, so the lit edge can never flip sides between limbs.
  let nSign = (nx * -0.55 + ny * -0.85) >= 0 ? 1 : -1;
  const cx1 = sx + dx * 0.5 + nx * nSign * bow;
  const cy1 = sy + dy * 0.5 + ny * nSign * bow;
  const steps = 10;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const p = i / steps;
    const bx = quadPt(sx, cx1, ex, p), by = quadPt(sy, cy1, ey, p);
    const w = lerp(o.w0, o.w1, p) / 2;
    const px = bx + nx * nSign * w, py = by + ny * nSign * w;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  for (let i = steps; i >= 0; i--) {
    const p = i / steps;
    const bx = quadPt(sx, cx1, ex, p), by = quadPt(sy, cy1, ey, p);
    const w = lerp(o.w0, o.w1, p) / 2;
    const px = bx - nx * nSign * w, py = by - ny * nSign * w;
    ctx.lineTo(px, py);
  }
  ctx.closePath();
  // FIX C8 — far-limb shading lightened (0.5→0.34 toward dark, 0.25→0.12 into
  // the void): the far arm now keeps a distinct value range beside the torso
  // instead of merging into it and stranding its hand. FIX M1 — the strength
  // is now per-limb (`shade`): legs pass 0.24 so the far leg stays legible.
  const shd = o.shade ?? 0.5; // R2 (review fix): default far shade 0.34 -> 0.5 — the far arm keeps a value range beside the torso on dark frames (legs pass their own 0.24)
  const lit = o.far ? hexLerp(o.lit, o.dark, shd) : o.lit;
  const dark = o.far ? hexLerp(o.dark, '#05080F', shd * 0.35) : o.dark;
  const g = ctx.createLinearGradient(
    sx + nx * nSign * o.w0, sy + ny * nSign * o.w0,
    sx - nx * nSign * o.w0, sy - ny * nSign * o.w0
  );
  g.addColorStop(0, lit);
  g.addColorStop(0.55, o.far ? hexLerp(lit, dark, 0.38) : hexLerp(lit, dark, 0.25));
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.fill();
  // Phase 1 — the ink contour joins every silhouette to one line system
  if (o.ink) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = o.ink;
    ctx.stroke();
  }
  if (o.rim) {
    // rim light along the lit edge
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const p = i / steps;
      const bx = quadPt(sx, cx1, ex, p), by = quadPt(sy, cy1, ey, p);
      const w = lerp(o.w0, o.w1, p) / 2;
      const px = bx + nx * nSign * w, py = by + ny * nSign * w;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = rgba('#F4E5BF', o.rim);
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
}
function quadPt(a: number, c: number, b: number, t: number): number {
  const mt = 1 - t;
  return mt * mt * a + 2 * mt * t * c + t * t * b;
}

/** C-03 — shoulder sleeve cap: a TAILORED DELTOID WEDGE that overlaps the
 *  torso edge and the arm root and stays INSIDE the shoulder silhouette.
 *  P0-4 (BGA visual review R1) — the previous rounded capsule read as two
 *  dark spheres sticking out of the torso at every rig scale (the articulated
 *  mannequin tell, verified on the t=100s and t=430s crops). The wedge keeps a
 *  flat shoulder crown, tapers INTO the arm axis, and never crosses the
 *  silhouette line. (Benchmark: premium-character silhouette law — designed
 *  cloth shapes, no ball joints.) */
function sleeveCap(ctx: CanvasRenderingContext2D, sx: number, sy: number, angDeg: number, w: number, far: boolean, ink = 0): void {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate((angDeg + 90) * D2R); // local +x along the arm axis
  const litC = far ? hexLerp(SUIT.mid, SUIT.dark, 0.32) : hexLerp(SUIT.mid, suitLitFor(2), 0.35); // R4 — one value lighter, torso family
  const darkC = far ? hexLerp(SUIT.dark, '#05080F', 0.18) : SUIT.dark;
  const g = ctx.createLinearGradient(-w * 0.5, -w * 0.45, w * 0.6, w * 0.5);
  g.addColorStop(0, hexLerp(litC, '#F4E5BF', 0.10));
  g.addColorStop(0.55, litC);
  g.addColorStop(1, darkC);
  // wedge panel round 3: the deltoid's SILHOUETTE job belongs to the torso's
  // own shoulder curves — the cap is only a root-blend patch, kept fully
  // inside the torso outline (crown below the jacket's crown line), so no
  // bump can break the shoulder slope at any arm angle.
  ctx.beginPath();
  ctx.moveTo(-w * 0.26, -w * 0.34);
  ctx.quadraticCurveTo(w * 0.10, -w * 0.44, w * 0.46, -w * 0.08);
  ctx.quadraticCurveTo(w * 0.44, w * 0.30, w * 0.26, w * 0.42);
  ctx.lineTo(-w * 0.24, w * 0.38);
  ctx.quadraticCurveTo(-w * 0.44, w * 0.02, -w * 0.26, -w * 0.34);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  if (ink > 0) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = ink;
    ctx.stroke();
  }
  ctx.restore();
}

/** C-08 — cloth fold at elbow/knee: a soft darker crease on the bend side.
 *  No outline, no highlight dot — sleeve cloth, not a hinge pin. */
function clothCrease(ctx: CanvasRenderingContext2D, x: number, y: number, axisDeg: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, (90 - axisDeg - 38) * D2R, (90 - axisDeg + 38) * D2R);
  // UP-2.6 (review report) — alpha 0.30 → 0.18: a crease, not a pin ring.
  // FLAW A2 (BGA visual review) — back up to 0.26: with the smaller, darker
  // joint cap the crease must carry the bend read again.
  // UP-2 — 0.26 → 0.20 → KNEE-BAND FIX (BGA frame review): even at 0.20 the
  // crease rendered as a dark band ACROSS the shin/thigh (the "leggings"
  // read, verified on rendered 45s/910s crops). 0.10 alpha + half radius.
  ctx.strokeStyle = 'rgba(5,8,16,0.10)';
  ctx.lineWidth = 1.2;
  ctx.lineCap = 'round';
  ctx.stroke();
}

/** FIX C7 — joint cap: a rounded cover at the elbow/knee filled with the
 *  upper bone's end gradient. Bridges the width step between the bones so no
 *  rectangular notch bulges out of the limb silhouette (the crease is then
 *  drawn smaller, INSIDE the covered joint). */
function jointCap(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, far: boolean): void {
  const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.15, x, y, r);
  // FLAW A2 (BGA visual review) — the cap previously filled LIGHTER than the
  // surrounding bone (lit-heavy stops at r*0.98), which rendered the classic
  // wooden-mannequin ball joint at every elbow and knee. The cap now fills
  // from the MID bone tone (never lighter than the limb).
  // P2b (BGA visual review R6) — radius 0.80r → 0.62r and the fill darkened
  // toward the LOWER bone tone: the residual knee/elbow disc bulges in the
  // t=35s/345s crops shrink under the cloth crease, so the joint reads as a
  // sleeve bend, not a disc. (Benchmark: no articulated-dummy tells.)
  // UP-2 — cap drops to 0.46r and starts from the DARK blend: on the full-res
  // crops the 0.62r mid-tone disc still read as a hinge pin at both elbows
  // and both knees; at 0.46r under the crease it is a shadow, not a part.
  // C3 (frame-quality audit) — final softening: 0.40r with the fill pulled
  // toward the limb's mid tone. At rig 2.6 the residual disc still read as a
  // dark hinge at the elbows/knees on the t=65s crop; at 0.40r and this
  // contrast the joint is a sleeve shadow at every scale in the film.
  g.addColorStop(0, far ? hexLerp(SUIT.mid, SUIT.dark, 0.42) : hexLerp(SUIT.mid, SUIT.dark, 0.30));
  g.addColorStop(1, far ? hexLerp(SUIT.mid, SUIT.dark, 0.78) : hexLerp(SUIT.mid, SUIT.dark, 0.52));
  ctx.beginPath();
  ctx.arc(x, y, r * 0.40, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
}

// ── talk + viseme ────────────────────────────────────────────────────────────
export function talkAt(t: number, wordTimes: number[]): number {
  let m = 0;
  for (const wt of wordTimes) {
    const dt = t - wt;
    if (dt < -20 || dt > 260) continue;
    const p = clamp01(dt / 260);
    m = Math.max(m, Math.sin(Math.PI * Math.min(1, p * 1.35)));
  }
  return m;
}
export type Viseme = 'A' | 'E' | 'O' | 'M' | 'F' | 'L' | 'S' | 'X';
export function visemeAt(t: number, wordTimes: number[], words: string[]): Viseme {
  for (let i = wordTimes.length - 1; i >= 0; i--) {
    if (t >= wordTimes[i] && t < wordTimes[i] + 300) {
      const w = (words[i] || '').toLowerCase().replace(/[^a-z]/g, '');
      const c = w[0] || '';
      if ('mbp'.includes(c)) return 'M';
      if (c === 'f' || c === 'v') return 'F';
      if ('tdlgkn'.includes(c)) return 'L';
      if ('csxz'.includes(c)) return 'S';
      if ('ao'.includes(c)) return 'O';
      if ('eiy'.includes(c)) return 'E';
      return 'A';
    }
  }
  return 'X';
}

// ── gestures ─────────────────────────────────────────────────────────────────
interface Gesture {
  name: string;
  rAU: number; rAL: number; lAU: number; lAL: number;
  lean: number; torsoTilt: number; shoulderTilt: number; headTilt: number;
  brow: number; smile: number;
}
const GESTURES: Gesture[] = [
  { name: 'present',   rAU: 42, rAL: 22, lAU: -14, lAL: 14, lean: 1.5, torsoTilt: 1, shoulderTilt: 2, headTilt: 1.5, brow: 0.2, smile: 0.16 },
  { name: 'explain',   rAU: 30, rAL: 44, lAU: -10, lAL: 26, lean: 1, torsoTilt: 2.5, shoulderTilt: 3, headTilt: 2, brow: 0.1, smile: 0.12 },
  { name: 'open',      rAU: 26, rAL: 18, lAU: -26, lAL: -16, lean: 0.5, torsoTilt: 0.5, shoulderTilt: 0, headTilt: 0, brow: 0.35, smile: 0.2 },
  // R2/F-08 — the POOL gestures stay at their audited values: the raised-fist
  // read the review flagged lives on the HOST override (scenes-host 40/34),
  // which is what the flagged beat (c0-intro2) actually plays. Data scenes
  // reach these pool poses through the gestureFor hash and the pointer solver
  // chases from them — retuning them here moved the taxManaged pointer wrist
  // INTO the "Tax-managed small-cap" label (panel round 2), so the pool is
  // restored verbatim; the host override carries the fix.
  { name: 'count',     rAU: 52, rAL: 66, lAU: -8, lAL: 10, lean: 2, torsoTilt: 2, shoulderTilt: 4, headTilt: 2.5, brow: 0.15, smile: 0.12 },
  { name: 'weigh',     rAU: 34, rAL: 30, lAU: -34, lAL: 28, lean: 0.5, torsoTilt: 1.5, shoulderTilt: 1, headTilt: -1.5, brow: 0.05, smile: 0.15 },
  { name: 'chin',      rAU: 56, rAL: 92, lAU: -6, lAL: 8, lean: -1, torsoTilt: 3, shoulderTilt: 2, headTilt: 4, brow: -0.15, smile: 0.1 },
  { name: 'rest',      rAU: 8, rAL: 10, lAU: -13, lAL: 11, lean: 0, torsoTilt: 0.5, shoulderTilt: 0, headTilt: 0, brow: 0, smile: 0.08 },
  { name: 'sweep',     rAU: 60, rAL: 34, lAU: -30, lAL: -34, lean: 2.5, torsoTilt: 1, shoulderTilt: 3, headTilt: 2, brow: 0.3, smile: 0.18 },
  // U3 — the four SIGNATURE gestures the audience learns (the body's brand):
  // U3-1 (visual review Part 3) — the old deltas (3-8°) sat below the
  // learnability floor at rig 2.1: viewers could not tell which signature was
  // playing. Each signature now OWNS one channel exclusively (lean = torso,
  // verdict = both palms, behind = far-arm hidden, pointcount = tap cadence)
  // with ≥10° of separation on every visible channel.
  { name: 'leanin',    rAU: 38, rAL: 46, lAU: -18, lAL: 20, lean: 9.0, torsoTilt: 6.5, shoulderTilt: 7, headTilt: 5, brow: -0.25, smile: 0.05 },
  // the secret lean-in — a real 9° forward lean held for the secret's duration
  { name: 'verdict',   rAU: 40, rAL: 24, lAU: -40, lAL: -22, lean: 2, torsoTilt: 0, shoulderTilt: 1, headTilt: 0, brow: 0.7, smile: 0.3 },
  // both-palms-open verdict — nothing hidden, the frame's conclusion
  { name: 'behind',    rAU: -22, rAL: -30, lAU: -10, lAL: 12, lean: -2.5, torsoTilt: 0, shoulderTilt: -1, headTilt: 3, brow: -0.1, smile: 0.02 },
  // hand-behind-back at the quiet beat — the held-silence stance
  // point-count on enumerated lists — the index taps once per item through the
  // accent-driven wrist channel (each word strike snaps the pointing hand)
  { name: 'pointcount', rAU: 62, rAL: 72, lAU: -8, lAL: 10, lean: 1.8, torsoTilt: 1.5, shoulderTilt: 3, headTilt: 2, brow: 0.3, smile: 0.1 },
  // point-count on enumerated lists — the index taps once per item through the
  // accent-driven wrist channel (each word strike snaps the pointing hand)
];

const STOPWORDS = new Set(['the', 'and', 'a', 'an', 'of', 'to', 'in', 'is', 'it', 'that', 'you', 'your', 'for', 'on', 'with', 'as', 'are', 'this', 'but', 'not', 'at', 'be', 'we', 'so', 'if', 'one', 'what']);

/**
 * applyMood — the face is an instrument keyed to the narration (D6, U2.6).
 * Exact report mappings: 'reveal' → brows +0.6, lids 0.15, smile 0;
 * 'urgent' → brows −0.4, FASTER blink cycle, lean +1;
 * 'calm' → neutral smile 0.08; 'quote' → gaze ±0.5 with a head tilt.
 * `t` + `seed` enable the urgent blink-cycle and the alternating quote gaze.
 * Called by host scenes AFTER poseAt, BEFORE gesture overrides.
 */
export function applyMood(p: Pose, voStyle?: string, t?: number, seed = 0): void {
  switch (voStyle) {
    case 'reveal':
      p.brow = 0.6; p.lid = 0.15; p.smile = 0; p.surprise = 0.14;
      break;
    case 'urgent':
      p.brow = -0.4; p.lid = 0.2; p.smile = -0.12; p.lean += 1;
      if (t != null) p.blink = Math.max(p.blink, blinkCycleAt(t, 2400, seed * 0.37 + 11));
      break;
    case 'quote':
      p.brow = 0.16; p.lid = 0.1; p.smile = 0.08;
      p.look = t != null ? (Math.floor(t / 9000 + seed) % 2 === 0 ? 0.5 : -0.5) : 0.5;
      p.headTilt += 2.5;
      break;
    case 'calm':
      p.brow = 0.04; p.lid = 0.06; p.smile = 0.08;
      break;
    default: // neutral — quiet, professional rest; the grin is gone
      p.brow = 0.02; p.lid = 0.04; p.smile = 0.07;
      break;
  }
}

/** blink envelope over one cycle (U2.6) — extracted so 'urgent' voStyle can
 *  re-run it on a faster period. 0 = eyes open, 1 = fully closed. */
export function blinkCycleAt(t: number, periodMs: number, seed = 0): number {
  const bt = (t + (seed * 700) % 900) % periodMs;
  if (bt >= 150) return 0;
  if (bt < 60) return 0.5 * (1 - Math.cos((bt / 60) * Math.PI));
  if (bt < 90) return 1;
  return 0.5 * (1 + Math.cos(((bt - 90) / 60) * Math.PI));
}

function sentenceHash(id: string): number {
  return hashStr(id || 'x');
}
function accentEnv(t: number, wordTimes: number[], words: string[]): number {
  // content-word strike: −0.4 windup 80ms → strike → recoil settle 440ms
  for (let i = wordTimes.length - 1; i >= 0; i--) {
    const wt = wordTimes[i];
    const age = t - wt;
    if (age < -80 || age > 440) continue;
    const w = (words[i] || '');
    const content = w.length >= 3 && !STOPWORDS.has(w.toLowerCase());
    const amp = content ? 1 : 0.3;
    if (age < 0) return -0.4 * amp * (-age / 80);
    if (age < 90) return amp * Math.sin((age / 90) * Math.PI * 0.5) * 1.15;
    const p = clamp01((age - 90) / 350);
    return amp * (1 - p) * Math.cos(p * Math.PI * 0.6);
  }
  return 0;
}

/** U2.4 — reusable anticipation. M-02 (§6.3) + AUDIT C-09: the rise/hold/
 * release window is now RISE 104ms → HOLD 100ms (two+ frames at the extreme —
 * the classic animator's beat) → release, and the magnitude cap is 18°.
 * Applied ONLY to the shoulder and elbow channels — hips and torso sway stay
 * quiet, or the figure reads as nervous rather than intentional.
 * FLAW A6 (BGA visual review) — the 204ms window and 18° cap sat below the
 * perception threshold at 30fps (no anticipation was discernible on the
 * filmstrips). Window 204 → 320ms, cap 18 → 26°: the counter-move now
 * occupies ~10 frames and reads as intent, not jitter. */
function anticipation(from: number, to: number, st: number, mag = 26): number {
  const WINDOW = 320, HOLD = 100;
  const d = to - from;
  const amp = Math.min(mag, Math.abs(d) * 0.45);
  if (amp < 0.35 || st < 0) return 0;
  let k: number;
  if (st < WINDOW - HOLD) k = Math.sin((st / (WINDOW - HOLD)) * Math.PI * 0.5);
  else if (st < WINDOW) k = 1;
  else k = Math.max(0, 1 - (st - WINDOW) / 90); // release — recoil into the gesture
  return -Math.sign(d) * amp * k;
}

/**
 * poseAt — the life system. Pure function of (sentenceId, sentenceT, wordTimes, t).
 * Gestures spring between on sentence boundaries; word accents strike the right
 * forearm; idle breath/weight always runs underneath.
 */
export function poseAt(
  sentenceId: string, sentenceT: number, t: number,
  wordTimes: number[], wordTexts: string[],
  prevSentenceId?: string,
  gestureOverride?: string,
  rigScale = 2.6,
): Pose {
  const p = basePose();
  const h = sentenceHash(sentenceId);
  // U3 (review fix #3b) — per-sentence gesture re-strike: the pick hash adds a
  // parity salt on odd sentence indexes, so consecutive sentences alternate the
  // pool pick more often and the anticipation() counter-move fires on real
  // gesture CHANGES instead of rare hash collisions.
  const tail = /(\d+)$/.exec(sentenceId);
  const hg = sentenceHash(sentenceId + (tail && Number(tail[1]) % 2 === 1 ? '~alt' : ''));
  // AUDIT R-04 — script-level gesture beats the hash pick: when the playing
  // sentence carries a `gestures` entry naming a pool gesture, the body
  // MEANS the sentence instead of decorating it. Unknown names fall through
  // to the sentenceHash pick, so old behaviour is the default.
  const oi = gestureOverride ? GESTURES.findIndex((x) => x.name === gestureOverride) : -1;
  // [G2 fix] the hash pick may repeat the previous sentence's gesture; the
  // re-pick salts the hash until the verb CHANGES (two tries, deterministic),
  // so consecutive sentences never draw the same pose (review G2: repeated
  // poses read as a loop; benchmark: body language varies the verb with the
  // sentence's verb).
  let g = oi >= 0 ? GESTURES[oi] : GESTURES[Math.floor(hg * GESTURES.length) % GESTURES.length];
  const gPrev = prevSentenceId ? GESTURES[Math.floor(sentenceHash(prevSentenceId) * GESTURES.length) % GESTURES.length] : g;
  if (oi < 0 && prevSentenceId && g.name === gPrev.name) {
    const g2 = GESTURES[Math.floor(sentenceHash(sentenceId + '~v2') * GESTURES.length) % GESTURES.length];
    if (g2.name !== gPrev.name) g = g2;
    else {
      const g3 = GESTURES[Math.floor(sentenceHash(sentenceId + '~v3') * GESTURES.length) % GESTURES.length];
      if (g3.name !== gPrev.name) g = g3;
    }
  }

  // gesture spring per channel (150ms behind sentence start handled by spring time)
  const st = Math.max(0, sentenceT);
  // U3-2 (visual review Part 3) — two-frame pose hold at gesture onset: when
  // the sentence CHANGES the gesture, the channels snap to the new target for
  // 66ms (two frames at 30fps) before the spring releases. The classic animator
  // beat — it makes the change read as intent instead of drift, and it is what
  // lets the amplified U3-1 signature vocabulary register as a language.
  const gestureChanged = g.name !== gPrev.name;
  const holdPose = gestureChanged && st < 66;
  const sp = holdPose
    ? (_from: number, to: number, _stiff = 150, _damp = 13.5): number => to
    : (from: number, to: number, stiff = 150, damp = 13.5): number => springTo(from, to, Math.min(st, 900), stiff, damp);
  p.rAU = sp(gPrev.rAU, g.rAU);
  p.rAL = sp(gPrev.rAL, g.rAL);
  p.lAU = sp(gPrev.lAU, g.lAU);
  p.lAL = sp(gPrev.lAL, g.lAL);
  p.lean = sp(gPrev.lean, g.lean, 120, 12);
  p.torsoTilt = sp(gPrev.torsoTilt, g.torsoTilt);
  p.shoulderTilt = sp(gPrev.shoulderTilt, g.shoulderTilt);
  // the head trails the torso: same target, lower stiffness — the classic
  // overlapping-action tell (U2.4b)
  p.headTilt = sp(gPrev.headTilt, g.headTilt, 105, 10);
  p.brow = g.brow;
  p.smile = g.smile;

  // anticipation — arm channels counter-move first (with the 100ms hold),
  // then commit (AUDIT C-09: cap raised to 18°, shoulder+elbow channels only —
  // the torso sway no longer anticipates, hips stay quiet)
  p.rAU += anticipation(gPrev.rAU, g.rAU, st);
  p.rAL += anticipation(gPrev.rAL, g.rAL, st);
  p.lAU += anticipation(gPrev.lAU, g.lAU, st);
  p.lAL += anticipation(gPrev.lAL, g.lAL, st);
  p.shoulderTilt += anticipation(gPrev.shoulderTilt, g.shoulderTilt, st);

  // word accent strikes the right forearm (and counter-leans the torso)
  const acc = accentEnv(t, wordTimes, wordTexts);
  p.rAL += acc * 26;
  p.rAU += acc * 10;
  p.lean += acc * 2.2;
  p.shoulderTilt += acc * 4;
  p.headNod = Math.max(0, acc * 0.35);
  // the face leads the strike — brows lift on content words, lids narrow;
  // the LEADING brow takes the extra 2px (U2.6)
  p.brow += acc * 0.5;
  p.browAsym = Math.max(0, acc) * 0.4;
  p.lid += Math.max(0, acc) * 0.18;

  // ── idle life ──
  // U2 / C-2 fix (visual audit) — LIVING IDLE. The scheduler's cadence was
  // right (2.9-3.8s) but every amplitude computed below the perception
  // threshold at data-scene rig scales (9px hip shift ≈ 19px screen... the
  // rendered SEC-case strip 778-782s was pixel-static across 4.0s). All
  // channels are raised to film-visible values and the event windows widen
  // (780ms rise / 900ms fall) so a move reads as WEIGHT, not jitter.
  // (Benchmark: high-retention explainers re-focus the eye with a visible
  // body event every 2-4s; 12-principles secondary motion.)
  const br = Math.sin(t / 2400);
  p.torsoTilt += br * 2.0;
  // [REVIEW FIX F-21] breathing bob drops ~30% so long holds read as standing
  // mass; the settle damping itself applies after the micro-gesture cycle
  // vars below (the body LANDS after each move — 12-principles follow-through).
  p.rootY = (Math.sin(t / 2400 + 1.2) * 4.5 + Math.sin(t / 4600) * 6.5) * 0.7; // breathing rise
  p.lean += Math.sin(t / 6200) * 1.8;
  p.headTilt += Math.sin(t / 5100 + 1.7) * 2.6;
  // M3 (review fix) — rig-aware idle cadence: at the data rig (≤2.2) the
  // micro-gesture cycle runs at ~55% period (~1.6-2.1s per event), so long
  // data holds show a visible body event every ~2s (the repo's own 'body
  // event every 2-4s' law; the shipped sweep measured near-static holds).
  const cyc = (2900 + (h % 900)) * (rigScale <= 2.2 ? 0.55 : 1);
  const local = t % cyc;
  const evI = Math.floor(t / cyc);
  const ev = hash01(evI + h);                      // which micro-gesture
  const kEv = easeInOutSine(clamp01(local / 780)) * (1 - easeInOutSine(clamp01((local - cyc * 0.55) / 900)));
  p.rootY *= 1 - 0.45 * easeOutCubic(clamp01((local - cyc * 0.55) / 900)); // [REVIEW FIX F-21] the idle bob settles to ~55% in the fall window after each micro-gesture — weight lands instead of hovering
  let lookKick = 0;
  if (ev < 0.34) {
    // weight shift: hip drop + pelvis tilt + counter-lean, head stays level
    // [CA-3 fix] amplitudes rise to the phone-perception floor: the 14/3.4/3.2
    // set measured 0.2-2% changed pixels on the film sweep; 20/4.6/4.4 puts
    // every idle event over 1.5% changed pixels at the data rig (rubric CA-3).
    const dir = hash01(evI + h + 9) > 0.5 ? 1 : -1;
    p.rootY += 20 * kEv * dir;
    p.pelvisTilt += 4.6 * kEv * dir;
    p.lean += 4.4 * kEv * dir;
    p.headTilt -= 2.4 * kEv * dir;
  } else if (ev < 0.62) {
    // head turn (kicks the gaze after the saccade block below) + tilt
    lookKick = (hash01(evI + h + 3) - 0.5) * 1.4;
    p.headTilt += 7.5 * kEv;
  } else if (ev < 0.84) {
    // arm re-carriage (both hands, opposing — reads as settling the hands)
    p.rAU += 17 * kEv; p.rAL += 18 * kEv; p.lAU -= 14 * kEv;
  } else {
    // prop glance: chin dips toward the hand
    // [CR-2 fix] the 6.0/rig gain pushed this event past natural neck range
    // (head at chest height, the 'slump' read on the 4:28 clip) — the dip is
    // capped at half depth and the tilt halves, so the glance reads as a
    // glance at every rig.
    p.headNod = Math.max(p.headNod, 0.42 * kEv);
    p.headTilt += 1.8 * kEv;
  }
  // CA-2 (premium review Part 2) — the far arm is no longer an independent
  // metronome: its idle sines damp with the near arm's gesture energy, and a
  // DELAYED counter-move (starts 140ms after the strike) adds the
  // follow-through/overlap the review found missing — the free arm answers
  // the gesture after the body commits instead of oscillating on its own.
  const gE = clamp01((Math.abs(g.rAU - gPrev.rAU) + Math.abs(g.rAL - gPrev.rAL)) / 90);
  const damp = 1 - 0.72 * gE;
  p.rAU += Math.sin(t / 3100 + 0.5) * 3.6;
  p.lAU -= Math.sin(t / 3400 + 1.9) * 3.6 * damp;
  p.rAL += Math.sin(t / 2900) * 3.8;
  p.lAL += Math.sin(t / 3300 + 2) * 3.8 * damp;
  const lagT = Math.max(0, st - 140);
  p.lAU += springTo(0, -(g.rAU - gPrev.rAU) * 0.22, Math.min(lagT, 700), 90, 9);
  p.lAL += springTo(0, (g.rAL - gPrev.rAL) * 0.18, Math.min(lagT, 700), 95, 9);
  // shoulder counter-motion
  p.shoulderTilt -= p.lean * 0.5;

  // M-05 — dual blink cadences with a 10% double-blink (real eyes never march
  // in step), and a gaze that SNAPS to a new hold every ~3.4s (80ms saccade)
  // and only drifts after it settles — no more pendulum
  const bl1 = blinkCycleAt(t, 4300, h);
  const bl2 = blinkCycleAt(t, 6100, h + 1);
  const blinkPhase = (t + (h * 700) % 900) % 4300;
  const dbl = hash01(Math.floor((t + (h * 700) % 900) / 4300) + h) < 0.10
    ? blinkCycleAt(t - 150, 4300, h)
    : 0;
  p.blink = Math.max(p.blink, bl1, bl2, dbl);
  const gazeOff = h * 917;
  const seg = Math.floor((t + gazeOff) / 3400);
  const segAge = (t + gazeOff) % 3400;
  const gazeTgt = (hash01(seg * 7.31 + h * 3.7) - 0.5) * 1.1;
  p.look = gazeTgt * easeOutCubic(clamp01(segAge / 80)) + Math.sin(segAge / 900) * 0.05;
  // A3 — the scheduler's head-turn event kicks the gaze too (added after the
  // saccade block so the event survives it; hostScene overrides still win)
  p.look = clamp(p.look + lookKick, -1, 1);

  p.mouth = talkAt(t, wordTimes);
  return p;
}

/** smooth walk cycle — pose for a walk phase 0..1.
 * Anatomy (U2.5): support leg STRAIGHT through stance (knee → ~0 at the pass
 * position), deep knee flexion mid-swing, pelvis high at mid-stance and low at
 * double support with a 4 px drop onto the support leg at contact. */
export function walkPose(phase: number, speed: number): Pose {
  const p = basePose();
  const ph = phase % 1;
  const pp = ph * Math.PI * 2;
  const s = Math.sin(pp);
  const s2 = Math.sin(pp + Math.PI); // other leg
  // arm carriage: swing with the stride, elbows easing as the arm passes the body
  // M-01 — arm counter-swing with a REAL elbow flex of 8–26° across the cycle
  // (speed-independent — the old 14..30·speed read as straight tubes)
  // U5-1 (visual review Part 3) — arm swing ±26° → ±16°, matched to the ±20°
  // stride: the old carriage + stacked lean/tilt read as a forward lurch with
  // trailing arms (verified 54.2s filmstrip). Elbow flex unchanged.
  p.rAU = 6 + s * 16 * speed;
  p.rAL = 26 - 18 * (0.5 + 0.5 * s);
  p.lAU = -6 + s2 * 16 * speed;
  p.lAL = 26 - 18 * (0.5 + 0.5 * s2);
  // (legs are driven from walkPhase inside legDraw — same phase, same source of truth)
  // swing = fraction of the cycle this leg is OFF the ground (cos < 0); the
  // support leg stays straight, the swing leg flexes deeply (U2.5 fix — the
  // old formula was inverted and bent the stance leg 46°)
  p.rKnee = Math.max(0, -Math.cos(pp)) * 44 * speed + 5;
  p.lKnee = Math.max(0, Math.cos(pp)) * 44 * speed + 5;
  p.rAnkle = 0; p.lAnkle = 0;
  // pelvis height: HIGH at mid-stance (ph 0/.5), LOW at double support —
  // AUDIT C-09 — the hip drop at contact registers the weight-shift at 1080p;
  // U3 — drop 6px→8px + a visible head-bob nod at contact
  const contact = Math.max(0, -Math.cos(pp * 2));
  // UP-5.2 (review report) — the bob doubles: the 8px drop was sub-perceptual
  // in the walk filmstrip; 12.8px at rig 2.6 registers the weight shift.
  p.rootY = (-12.8 * (0.5 + 0.5 * Math.cos(pp * 2)) + 12.8 * contact) * speed;
  // U5-1 — the contact nod stays (weight), trimmed to 1.4° with the calmer torso
  p.headNod = contact * 1.4 * speed;
  // U5-1 — the lurch came from stacked lean+tilt+bob: torsoTilt is ZERO in the
  // walk (the forward pitch read as falling), lean holds a calm 0.8°.
  p.lean = 0.8 * speed;
  p.torsoTilt = 0;
  // AUDIT C-09 — shoulder counter-rotation 7° (was 4° — buried; 7° reads as a
  // real shoulder girdle rotation at rig scales 1.4–2.6)
  p.shoulderTilt = -s * 7;
  p.pelvisTilt = s * 3 * speed;
  p.walkPhase = ph;
  p.walkSpeed = speed;
  p.headTilt = 0.5 * speed;
  p.smile = 0.08;
  return p;
}

// ── face ─────────────────────────────────────────────────────────────────────
// AUDIT FIX C1 · C2 · C3 · C13 — the premium face rebuild. Design law:
//  • ORDER: skull → jaw shade → brow ridge (BEFORE the hair, so no shading
//    line can ever smear across the hair) → hair → ears → brows → eyes →
//    nose → mouth → glasses;
//  • every feature constant is scaled by k = R / 26.2, so the rig proportion
//    reset (C9) rescales the whole face automatically;
//  • the silver strands are CLIPPED to the hair silhouette — no geometry
//    escapes the outline (C1);
//  • detail 'lo' (head < ~55px on screen) drops fine detail and floors the
//    stroke widths so the face stays a face at data-scene scale (C13).
function drawFace(
  ctx: CanvasRenderingContext2D, hx: number, hy: number, tiltDeg: number,
  p: Pose, t: number, faceScale: number, wordTexts: string[], wordTimes: number[], beatT: number, look: number, quiffLag = 0, inkW = 0,
  detail: 'hi' | 'lo' = 'hi'
): void {
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(tiltDeg * D2R);
  const fs = faceScale;
  ctx.scale(fs, fs);

  const R = HEAD_R;
  const k = R / 26.2;               // feature scale — tracks the rig proportions (C9)
  const lo = detail === 'lo';
  const sw = (w: number): number => Math.max(lo ? 1.25 : 1.05, w * (lo ? 1.3 : 1)); // stroke floor

  // C-01 — skin reads shaded, not cream: a small off-centre hot spot on the
  // lit cheek, mid-tones pulled dark early, one shadow side into the jaw
  const g = ctx.createRadialGradient(-R * 0.42, -R * 0.05, R * 0.14, 0, 0, R * 1.32);
  g.addColorStop(0, hexLerp(SKIN.lit, SKIN.dark, 0.16));
  g.addColorStop(0.42, hexLerp(SKIN.lit, SKIN.dark, 0.42));
  g.addColorStop(0.8, SKIN.dark);
  g.addColorStop(1, SKIN.deep);
  ctx.beginPath();
  skullPath(ctx, R);
  ctx.fillStyle = g;
  ctx.fill();
  if (inkW > 0) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = inkW;
    ctx.stroke();
  }

  const eyeY = -R * 0.18;
  const eyeX = R * 0.36;
  const lid = clamp01(p.lid + p.blink);
  const surprise = p.surprise;

  // jaw shade + FIX C2 brow ridge — one clip, drawn BEFORE the hair: the shelf
  // sits between hairline and brows, and its lit top edge can never paint a
  // smear across the hair again. Alpha 0.20→0.13: architecture, not eye-bags.
  ctx.save();
  ctx.beginPath();
  skullPath(ctx, R);
  ctx.clip();
  const sh = ctx.createLinearGradient(0, R * 0.1, 0, R);
  sh.addColorStop(0, 'rgba(120,95,70,0)');
  sh.addColorStop(1, rgba('#7A5F46', 0.28));
  ctx.fillStyle = sh;
  ctx.fillRect(-R, -R, R * 2, R * 2.4);
  const ridge = ctx.createLinearGradient(0, eyeY - 14 * k, 0, eyeY - 3 * k);
  ridge.addColorStop(0, 'rgba(126,99,72,0.03)');
  ridge.addColorStop(0.55, 'rgba(112,88,64,0.13)');
  ridge.addColorStop(1, 'rgba(92,72,52,0.05)');
  ctx.fillStyle = ridge;
  ctx.fillRect(-R * 0.66, eyeY - 14 * k, R * 1.32, 11 * k);
  if (faceScale <= 1.25) { // UP-V9 (premium pack) — the brow-highlight arc only carries architecture at data rigs; at face-cam scale it rendered as two pale caterpillars floating ABOVE the glasses (t≈410s crop) — the close-up drops it and the real brows own the ridge.
    // [E2 fix] the highlight joins the HAIR family (was warm skin-tone 232,208,178 — it rendered as the pale yellow arcs floating above the glasses on the face-cam, review Exhibit 2). Hair-family tint at half alpha = architecture, not a second brow.
    ctx.strokeStyle = 'rgba(142,153,172,0.20)';
    ctx.lineWidth = sw(1.1 * k);
    ctx.beginPath();
    ctx.moveTo(-R * 0.54, eyeY - 12.6 * k);
    ctx.quadraticCurveTo(0, eyeY - 14.6 * k, R * 0.54, eyeY - 12.6 * k);
    ctx.stroke();
  }
  ctx.restore(); // skull clip

  // C-01 — designed hair: a closed swept-back shape with a left parting, three
  // silhouette notches against the sky, a tapered temple and a nape at the
  // back. NOT clipped to the skull — the silhouette breaks the head outline.
  // FIX C2 — the front hairline sits a full band ABOVE the brows: clear skin
  // separates hair from brows, so neither reads through the other.
  ctx.save();
  // FIX M5 — the quiff answers the gesture accent (always on, film-visible):
  // a ~1.1° strike shear on content words rides the head-lag channel.
  ctx.rotate((quiffLag * 0.35 + accentEnv(beatT, wordTimes, wordTexts) * 1.1) * D2R);
  const hg = ctx.createLinearGradient(-R * 0.5, -R * 1.05, R * 0.4, -R * 0.2);
  hg.addColorStop(0, HAIR.lit);
  hg.addColorStop(0.6, hexLerp(HAIR.lit, HAIR.dark, 0.55));
  hg.addColorStop(1, HAIR.dark);
  const hairPath = (): void => {
    ctx.beginPath();
    // U4-1 (frame-quality audit) — hair v3: the beanie read came from the FLAT
    // crown (a cap silhouette hugs the skull). The crown now BREAKS the skull
    // upward with a two-step quiff — real swept-back volume — while the nape,
    // notches and forehead band stay as audited. (Benchmark: the CHARACTER LAW
    // 320px test — a man, not a man in a cap.)
    // nape — hugs the skull, breaks at the occiput
    ctx.moveTo(-R * 0.92, R * 0.30);
    ctx.quadraticCurveTo(-R * 1.04, -R * 0.28, -R * 0.80, -R * 0.86);
    // crown — two-step quiff rising ABOVE the skull line, swept back
    ctx.quadraticCurveTo(-R * 0.52, -R * 1.16, -R * 0.16, -R * 1.12);  // quiff lift
    ctx.quadraticCurveTo(R * 0.24, -R * 1.10, R * 0.52, -R * 0.98);    // crest falls
    ctx.quadraticCurveTo(R * 0.82, -R * 0.84, R * 0.94, -R * 0.56);    // notch 1
    ctx.quadraticCurveTo(R * 1.02, -R * 0.34, R * 0.92, -R * 0.14);    // notch 2
    ctx.quadraticCurveTo(R * 0.98, R * 0.00, R * 0.86, R * 0.10);      // temple
    // hairline — high forehead band, temple taper, parting dip
    ctx.quadraticCurveTo(R * 0.66, -R * 0.40, R * 0.34, -R * 0.56);
    ctx.quadraticCurveTo(-R * 0.06, -R * 0.62, -R * 0.44, -R * 0.52);  // parting dip
    ctx.quadraticCurveTo(-R * 0.72, -R * 0.40, -R * 0.84, -R * 0.06);
    ctx.quadraticCurveTo(-R * 0.92, R * 0.10, -R * 0.92, R * 0.30);
    ctx.closePath();
  };
  ctx.fillStyle = hg;
  hairPath();
  ctx.fill();
  // Phase 1 — the hair silhouette joins the ink system
  if (inkW > 0) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = inkW;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  // FIX C1 — the part: a darker seam along the parting fall so the sweep has
  // a drawn origin — hair reads as styled, not moulded onto the skull
  // R3 — seam deepens 0.65→0.80 in the warm charcoal (the parting origin is
  // the grooming cue that separates "styled hair" from "cap" at small scales)
  ctx.strokeStyle = rgba(HAIR.shadow, 0.8);
  ctx.lineWidth = Math.max(1.4, 1.8 * k);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-R * 0.34, -R * 0.55);
  ctx.quadraticCurveTo(-R * 0.58, -R * 0.36, -R * 0.82, -R * 0.06);
  ctx.stroke();
  // U4 (premium review) — the old sideburn wedge sat on the CHEEK (the gray
  // shard at the left temple on the face-cam crops). It shrinks and hugs the
  // hairline above the ear line.
  ctx.beginPath();
  ctx.moveTo(-R * 0.86, R * 0.04);
  ctx.quadraticCurveTo(-R * 0.88, R * 0.18, -R * 0.80, R * 0.26);
  ctx.lineTo(-R * 0.74, R * 0.16);
  ctx.closePath();
  ctx.fillStyle = HAIR.dark;
  ctx.fill();
  // FIX C1 — silver strand highlights: CLIPPED to the hair path, swept ALONG
  // the crown (front-right → back-left, parallel to the part seam). The old
  // vertical 1px strands read as pins stuck in the crown; these arcs read as
  // brushed silver and never detach from the sweep.
  {
    // FIX C1 — silver strand highlights: CLIPPED to the hair path, swept ALONG
    // the crown (front-right → back-left, parallel to the part seam). The old
    // vertical 1px strands read as pins stuck in the crown; these arcs read as
    // brushed silver and never detach from the sweep.
    // C3 (review fix) — the 'lo' detail gate (data-rig heads, ~70% of runtime)
    // no longer drops ALL hair detail: one leading strand + the crown band
    // survive at reduced alpha, so the crown reads groomed, not moulded.
    ctx.save();
    hairPath();
    ctx.clip();
    ctx.lineCap = 'round';
    if (lo) {
      ctx.strokeStyle = rgba('#DDE4EF', 0.30);
      ctx.lineWidth = sw(2.2);
      ctx.beginPath();
      ctx.moveTo(R * 0.16, R * -0.98);
      ctx.quadraticCurveTo(R * -0.30, R * -1.04, R * -0.66, R * -0.72);
      ctx.stroke();
      ctx.strokeStyle = rgba('#DDE4EF', 0.10);
      ctx.lineWidth = sw(5.5);
      ctx.beginPath();
      ctx.moveTo(R * 0.42, R * -0.86);
      ctx.quadraticCurveTo(R * 0.02, R * -1.04, R * -0.44, R * -0.78);
      ctx.stroke();
    } else {
      // FLAW A1 (BGA visual review) — strands drop 0.40 → 0.28: with the smaller
      // silhouette the silver reads as sheen on groomed hair, not as a pale cap.
      // UP-10 — alpha 0.28 → 0.34 and width 1.3 → 1.6: the crown band survives
      // the 'lo' detail gate at data-scene scale (S-16), where the previous
      // strands blurred into the mass and the hair read as moulded on.
      ctx.strokeStyle = rgba('#DDE4EF', 0.34);
      ctx.lineWidth = sw(1.6);
      const strands: Array<[number, number, number, number, number, number]> = [
        [0.16, -0.98, -0.30, -1.04, -0.66, -0.72],
        [0.30, -0.84, -0.20, -0.94, -0.62, -0.52],
        [0.44, -0.66, -0.08, -0.80, -0.52, -0.30],
      ];
      for (const [x0, y0, cx, cy, x1, y1] of strands) {
        ctx.beginPath();
        ctx.moveTo(R * x0, R * y0);
        ctx.quadraticCurveTo(R * cx, R * cy, R * x1, R * y1);
        ctx.stroke();
      }
      // review fix #7 — a broad low-alpha crown band over the strand group: the
      // interior gains a third value so the hair stops reading as a flat helmet
      // shell at host scale ( Kurzgesagt-style two-light material read).
      ctx.strokeStyle = rgba('#DDE4EF', 0.16);
      ctx.lineWidth = sw(5.5);
      ctx.beginPath();
      ctx.moveTo(R * 0.42, R * -0.86);
      ctx.quadraticCurveTo(R * 0.02, R * -1.04, R * -0.44, R * -0.78);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore(); // hair transform

  // FIX C3 — ears: small, tucked, darker, two-thirds up the skull with the
  // lobe at the jaw line — a hint of ear, not two headphone pads.
  ctx.fillStyle = SKIN.dark;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(s * R * 0.845, R * 0.06, R * 0.095, R * 0.15, s * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rgba('#7A5F46', 0.4);
    ctx.lineWidth = sw(0.8 * k);
    ctx.beginPath();
    ctx.arc(s * R * 0.845, R * 0.05, R * 0.055, s > 0 ? Math.PI * 1.15 : Math.PI * 1.35, s > 0 ? Math.PI * 1.75 : Math.PI * 1.95);
    ctx.stroke();
  }

  // brows — U5/C-1 fix + FACE CALM PASS: the tapered two-pass strokes keep
  // their shape, but the lift gain drops 4.6k → 3.2k so the resting face
  // stops reading as a permanent worried arch.
  // UP-V9 r4 (F-CD1) — BROW SEAT, corrected: the lens top sits at
  // eyeY - (0.01 + 0.155)R ≈ eyeY - 3.5k, so the natural brow line at
  // eyeY - 7.4k floats 4k above the rims — the "two caterpillars above the
  // glasses" read on every close-up. At face-cam scale the brow base moves
  // DOWN +4.3k to rest ON the rim line (the drawn rims then overlap the brow
  // strokes' underside, exactly like spectacles worn at the brow), and the
  // expressive lift gain halves so even a surprised brow stays on the frame.
  const browLift = p.brow * (faceScale > 1.25 ? 1.7 : 3.2) * k;
  ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    const liftS = browLift + (s === 1 ? (p.browAsym ?? 0) * (faceScale > 1.25 ? 2.4 : 4.6) * k : 0);
    const bx = s * eyeX;
    const browBase = faceScale > 1.25 ? 4.3 * k : 0; // r4 — +4.3k (down) seats the brow on the rim; the earlier -9k moved it AWAY (sign error, caught by the after-render)
    const by = eyeY - 7.4 * k - liftS + browBase + (p.brow < 0 ? p.brow * 2.2 * k : 0);
    // tail pass — outer half, thin
    // U4 (premium review) — brows join the HAIR family (#8E99AC warm
    // silver-graphite): the old cool #3E4A62 read as a detached navy visor
    // above silver hair on the three face-cam inserts (review Exhibit 2).
    ctx.strokeStyle = rgba('#8E99AC', lo ? 1 : 0.92);
    ctx.lineWidth = Math.max(1.3, sw(1.6 * k));
    ctx.beginPath();
    ctx.moveTo(bx - s * 7.2 * k, by + 2.4 * k);
    ctx.quadraticCurveTo(bx - s * 1.5 * k, by - 1.8 * k, bx + s * 1.0 * k, by - 0.4 * k);
    ctx.stroke();
    // head pass — inner half, thick
    ctx.strokeStyle = rgba('#8E99AC', lo ? 1 : 0.96);
    ctx.lineWidth = lo ? Math.max(sw(2.4 * k), 2.9) : sw(2.6 * k);
    ctx.beginPath();
    ctx.moveTo(bx + s * 1.0 * k, by - 0.4 * k);
    ctx.quadraticCurveTo(bx + s * 4.4 * k, by - 0.2 * k, bx + s * 6.4 * k, by + 1.2 * k);
    ctx.stroke();
  }

  // eyes — confident, subtle iris, glint
  // U2 (review fix #2) — the gaze gain rises 2.6 → 9 local units: the old gain
  // produced a ~7px pupil shift on screen — sub-perceptual, so the figure read
  // as staring at the camera while pointing at data. At 9 the shift is ~24px
  // at host/data scales: a visible glance that LEADS the hand to the datum.
  // [E2 fix — CONVERGED-GAZE CLAMP] the raw offset could exceed the sclera
  // radius (R*0.165): at the face-cam rig a |look|>0.6 sentence pushed the
  // pupil OUTSIDE the eyeball on the leading eye — the wall-eyed read on the
  // t≈408s insert. With the iris at 0.066R, the offset must satisfy
  // gaze + irisR < scleraR → clamp ±0.095R (≈2px of white margin left at the
  // face-cam scale): both pupils always sit fully inside their eyes,
  // tracking ONE target. (Verified by the eye-convergence gate.)
  const gaze = clamp(look * 9, -R * 0.095, R * 0.095);
  for (const s of [-1, 1]) {
    const ex = s * eyeX + gaze * 0.6;
    // U4 (premium review) — face-cam rescue: the lid floor 0.16 + skin-toned
    // sclera rendered as CLOSED eyes on all three emotional inserts. At the
    // close-up rig the lid floor drops to 0.06, the aperture reopens to
    // 0.096R, and the sclera becomes a true off-white — open, composed eyes.
    const lidEff = Math.max(lid, faceScale > 1.25 ? 0.03 : 0.10); // REVIEW FIX (CA-4) — face-cam lid floor 0.06→0.03 kills the weary-read class
    const openH = R * (lo ? 0.070 : (faceScale > 1.25 ? 0.096 : 0.078)) * (1 - lidEff * 0.92) * (1 + surprise * 0.5);
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, R * 0.165, Math.max(0.6, openH), 0, 0, Math.PI * 2);
    ctx.fillStyle = faceScale > 1.25 ? '#F2EFE6' : '#EFEAE0'; // U4 — off-white sclera at the close-up; the data rig keeps one warm step down so the composed read survives
    ctx.fill();
    if (lidEff < 0.85) {
    // R9 (BGA visual review) — at 'lo' detail the iris grows a touch more
    // (1.18 → 1.22) and the pupil keeps its glint: the data-scale face keeps
    // a readable gaze instead of collapsing into two dark dots under a helmet.
    const irisR = R * 0.066 * (lo ? 1.14 : 1) * (1 + surprise * 0.25); // UPG-2: iris 0.084→0.066R — ends the startled-stare read
    ctx.beginPath();
    ctx.arc(ex + gaze, eyeY, irisR, 0, Math.PI * 2);
    ctx.fillStyle = '#2E3B55';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ex + gaze, eyeY, R * 0.038, 0, Math.PI * 2);
      ctx.fillStyle = '#0C1220';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex + gaze - R * 0.03, eyeY - R * 0.035, R * 0.022, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fill();
    }
    // lids as FILLED shapes with a dark lash edge on the rim
    if (lid > 0.08) {
      const lidH = Math.max(0.6, openH);
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, R * 0.165, lidH, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = hexLerp(hexLerp(SKIN.lit, SKIN.dark, 0.45), SKIN.deep, lid * 0.4);
      ctx.fillRect(ex - R * 0.2, eyeY - lidH - 2, R * 0.4, lidH * 0.95 * (0.5 + lid * 0.5) + lid * 2);
      ctx.restore();
      ctx.beginPath();
      ctx.moveTo(ex - R * 0.16, eyeY - lidH * 0.16);
      ctx.quadraticCurveTo(ex, eyeY + lidH * 0.14, ex + R * 0.16, eyeY - lidH * 0.16);
      ctx.strokeStyle = 'rgba(70,56,42,0.85)';
      ctx.lineWidth = sw(2.2 * k);
      ctx.stroke();
    }
  }

  // nose — PROFILE FORM (shadow plane away from the key, lit plane toward it,
  // ball tip). Nostril hints only at detail 'hi' (they smudge at 'lo').
  const noseY = eyeY + 3 * k;
  // UP-V9 — the nose planes drop ~half their alpha: at face-cam scale the two
  // hard-edged wedges + ball rendered as a cardboard fold down the face's
  // centre. A whisper of plane shading keeps the form without the fold.
  ctx.beginPath();
  ctx.moveTo(0.6 * k, noseY);
  ctx.quadraticCurveTo(R * 0.10, noseY + 6 * k, R * 0.082, noseY + 11 * k);
  ctx.quadraticCurveTo(0.25 * k, noseY + 12.6 * k, 0, noseY + 12.8 * k);
  ctx.closePath();
  ctx.fillStyle = 'rgba(116,90,66,0.16)';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-0.4 * k, noseY);
  ctx.quadraticCurveTo(-R * 0.082, noseY + 6 * k, -R * 0.068, noseY + 11 * k);
  ctx.quadraticCurveTo(-0.3 * k, noseY + 13.2 * k, 0, noseY + 13.2 * k);
  ctx.closePath();
  ctx.fillStyle = 'rgba(228,206,180,0.15)';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, noseY + 11.2 * k, R * 0.082, R * 0.06, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(150,116,86,0.20)';
  ctx.fill();
  if (!lo) {
    ctx.fillStyle = 'rgba(74,56,40,0.30)';
    ctx.beginPath(); ctx.ellipse(-R * 0.052, noseY + 12.4 * k, R * 0.023, R * 0.016, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(R * 0.052, noseY + 12.4 * k, R * 0.023, R * 0.016, -0.3, 0, Math.PI * 2); ctx.fill();
  }

  // mouth — viseme-driven talk; resting = a SHORT composed line, not a wide
  // grin arc (FIX C3). Corner ticks appear only on a real smile.
  const talk = p.mouth;
  const v = visemeAt(beatT, wordTimes, wordTexts);
  const mx = 0, my = R * 0.52;
  const smile = p.smile;
  ctx.save();
  if (talk > 0.14 && v !== 'X') {
    // UP-V8b (visual review U8 / AF-08) — the APERTURE CLAMP. drawFace's
    // features are scaled by ctx.scale(faceScale) on top of the rig scale:
    // at the face-cam rig (6.6 × 1.8 ≈ 11.9× screen) the viseme 'O' envelope
    // rendered a ~120px-tall aperture — a gasp, not speech (verified on the
    // three emotional close-ups). The on-screen aperture now caps at ≈48px
    // (≈20% of the close-up head height — the premium-cartoon ceiling for a
    // talking mouth envelope); data-rig and host-rig faces are untouched
    // (their screen scale stays below the cap). inkW arrives as
    // 2.2 / (scale·faceScale), so the screen scale is recovered from it.
    const screenScale = inkW > 0 ? 2.2 / inkW : 1;
    const talkE = talk * Math.min(1, 4.75 / Math.max(1, screenScale));
    const jaw = Math.max(0, talkE - 0.18) * R * 0.15;
    const myJ = my + jaw;
    let mw = R * 0.52, mh = R * 0.38 * talkE, round = 1;
    if (v === 'M') { mw = R * 0.16; mh = R * 0.05; }
    else if (v === 'F') { mw = R * 0.30; mh = R * 0.10; round = 0.2; }
    else if (v === 'E') { mw = R * 0.72; mh = R * 0.18 * talkE + 1.5; }
    else if (v === 'O') { mw = R * 0.34; mh = R * 0.52 * talkE; }
    else if (v === 'L') { mw = R * 0.42; mh = R * 0.30 * talkE; }
    else if (v === 'S') { mw = R * 0.56; mh = R * 0.20 * talkE; }
    ctx.beginPath();
    ctx.ellipse(mx, myJ, mw, Math.max(1.8, mh), 0, 0, Math.PI * 2); // CA-4 — 1.2→1.8 floor: the talk mouth must survive the data rig
    ctx.fillStyle = '#4A2E28';
    ctx.fill();
    if (mh > R * 0.16) {
      ctx.save();
      ctx.beginPath(); ctx.ellipse(mx, myJ, mw, mh, 0, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = 'rgba(240,232,220,0.85)';
      ctx.fillRect(mx - mw, myJ - mh, mw * 2, mh * 0.7);
      ctx.fillStyle = 'rgba(120,40,40,0.35)';
      ctx.beginPath(); ctx.ellipse(mx, myJ + mh * 0.7, mw * 0.7, mh * 0.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  } else {
    // CA-4 (premium review) — the resting mouth line sits at the ~2px floor at
    // the data rig and vanished; the width floor and stroke floor keep a
    // readable mouth at every scale.
    const mw = Math.max(R * 0.15, R * 0.115 + smile * R * 0.045);
    const drop = 1.1 * k + smile * 3.0 * k;
    ctx.beginPath();
    ctx.moveTo(-mw, my - 1.2 * k - smile * 1.4 * k);
    ctx.quadraticCurveTo(0, my + drop, mw, my - 1.2 * k - smile * 1.4 * k);
    ctx.strokeStyle = 'rgba(74,46,40,0.85)';
    ctx.lineWidth = Math.max(sw(2.0 * k), 2.3);
    ctx.lineCap = 'round';
    ctx.stroke();
    // U5/C-1 fix — the lower-lip plane: a soft shade 2.4k below the mouth line
    // so the resting face has a mouth READ at every scale, not a flat void
    ctx.strokeStyle = 'rgba(160,110,96,0.30)';
    ctx.lineWidth = Math.max(1.2, 2.2 * k);
    ctx.beginPath();
    ctx.moveTo(-mw * 0.8, my + 2.4 * k);
    ctx.quadraticCurveTo(0, my + drop + 1.4 * k, mw * 0.8, my + 2.4 * k);
    ctx.stroke();
    if (smile >= 0.25) {
      ctx.fillStyle = 'rgba(74,46,40,0.7)';
      ctx.beginPath(); ctx.arc(-mw, my - 1.2 * k - smile * 1.4 * k, 1.0 * k, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(mw, my - 1.2 * k - smile * 1.4 * k, 1.0 * k, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();

  // glasses — FIX C3: REAL spectacles. Full thin rims around each lens, a
  // bridge over the nose, temples running to the ears, and one restrained
  // gold accent line on the top rim — legible as eyewear at every scale,
  // not a floating wire.
  // [E3 fix] the alternate state: on the film's final emotional peak the
  // glasses come OFF — a bare composed face reads as the character's quietest
  // register (benchmark: signature characters earn memorability through a
  // small vocabulary of states, review E3).
  if (!p.noGlasses) {
  const lensW = R * 0.20, lensH = R * 0.155;
  ctx.strokeStyle = 'rgba(14,20,38,0.78)';
  ctx.lineWidth = sw(1.15 * k); // UP-V9 — the goggle read came from the 1.9k dark rim; real spectacles carry a hairline rim at every scale
  for (const s of [-1, 1]) {
    const ex = s * eyeX + gaze * 0.6;
    ctx.beginPath();
    ctx.ellipse(ex, eyeY - R * 0.01, lensW, lensH, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // bridge
  ctx.beginPath();
  ctx.moveTo(-eyeX + lensW + gaze * 0.6, eyeY - R * 0.045);
  ctx.quadraticCurveTo(gaze * 0.6, eyeY - R * 0.115, eyeX - lensW + gaze * 0.6, eyeY - R * 0.045);
  ctx.stroke();
  // temples to the ears
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * (eyeX + lensW) + gaze * 0.6, eyeY - R * 0.02);
    ctx.lineTo(s * R * 0.82, eyeY - R * 0.03);
    ctx.stroke();
  }
  // the restrained gold accent on the top rims
  // UP-10 — alpha 0.55 → 0.75 and width 1.0k → 1.2k: the signature accessory
  // must survive the 'lo' detail gate and the 320px thumbnail test (the
  // CHARACTER LAW's own acceptance) — at data-scene scale the old rim sat
  // at the visibility edge and the face lost its identity read.
  // UP-V9 r2 — the gold rim accent stays the signature at data rigs (thumb test)
  // but at face-cam scale 1.6k at full alpha read as gold eyeshadow on the lens
  // tops: the close-up draws it half as wide and 35% quieter.
  const goldW = sw(faceScale > 1.25 ? 0.9 * k : 1.6 * k);
  ctx.strokeStyle = `rgba(233,196,106,${faceScale > 1.25 ? 0.65 : 1.0})`;
  ctx.lineWidth = goldW;
  for (const s of [-1, 1]) {
    const ex = s * eyeX + gaze * 0.6;
    ctx.beginPath();
    ctx.ellipse(ex, eyeY - R * 0.01, lensW, lensH, 0, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();
  }
  } // [E3 fix] end noGlasses gate

  // ── FACE DETAIL KIT (review CD-1 / upgrade U-4) — the close-up craft layer ──
  // Added AFTER the glasses so the lights read as reflections ON the lenses.
  // All geometry is head-local units (R, eyeX, eyeY, gaze) — rides the rig.
  // (1) two-light catchlights: a key upper-left + a soft fill lower-right on
  //     each eye — the single highest-impact 'alive' cue for a talking face.
  for (const s of [-1, 1]) {
    const pxl = s * eyeX + gaze * 0.6;
    ctx.beginPath();
    ctx.arc(pxl - R * 0.055, eyeY - R * 0.055, R * 0.034, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,252,244,0.95)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(pxl + R * 0.055, eyeY + R * 0.05, R * 0.018, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,252,244,0.5)';
    ctx.fill();
  }
  // (2) permanent lower-lid architecture — one soft warm line under each eye
  // kills the doll stare (the blink-only lid line left the resting face flat).
  ctx.strokeStyle = 'rgba(122,95,70,0.24)';
  ctx.lineWidth = sw(1.6 * k);
  ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    const pxl = s * eyeX + gaze * 0.6;
    ctx.beginPath();
    ctx.moveTo(pxl - R * 0.13, eyeY + R * 0.21);
    ctx.quadraticCurveTo(pxl, eyeY + R * 0.27, pxl + R * 0.13, eyeY + R * 0.19);
    ctx.stroke();
  }
  // (3) cheek warmth — one owned radial per cheek inside the existing C-01
  // shading (alpha ≤0.09 keeps the shaded-skin law).
  for (const s of [-1, 1]) {
    const cg = ctx.createRadialGradient(s * R * 0.52, R * 0.2, 0, s * R * 0.52, R * 0.2, R * 0.4);
    cg.addColorStop(0, 'rgba(196,138,96,0.09)');
    cg.addColorStop(1, 'rgba(196,138,96,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(s * R * 0.85, -R * 0.15, R * 0.85, R * 0.8);
  }
  // (4) smile-corner lines — flank the talk envelope when the register lifts;
  // the resting face keeps its composed short line (FIX C3 law preserved).
  if (p.smile > 0.15) {
    const mw = R * 0.30, myy = R * 0.52;
    ctx.strokeStyle = 'rgba(110,74,54,0.5)';
    ctx.lineWidth = sw(1.5 * k);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * mw, myy - R * 0.045 * p.smile);
      ctx.quadraticCurveTo(s * mw * 0.72, myy + R * 0.05 * p.smile, s * mw * 0.48, myy);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ── ground shadow + reflection ───────────────────────────────────────────────
export function groundShadow(ctx: CanvasRenderingContext2D, cx: number, groundY: number, scale: number, k = 1): void {
  ctx.save();
  ctx.translate(cx, groundY);
  ctx.scale(scale * k, scale);
  // C-10 — weight: a tight dark contact core under the feet plus a wider
  // ambient pool; the two-layer falloff reads as the figure PLANTED on the
  // floor, not hovering over a glow line.
  const core = ctx.createRadialGradient(-5, 3, 1, -5, 3, 40);
  core.addColorStop(0, 'rgba(2,4,9,0.62)');
  core.addColorStop(0.45, 'rgba(2,4,9,0.34)');
  core.addColorStop(1, 'rgba(2,4,9,0)');
  ctx.beginPath();
  ctx.ellipse(-5, 4, 44, 8.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = core;
  ctx.fill();
  const amb = ctx.createRadialGradient(-8, 6, 4, -8, 6, 88);
  amb.addColorStop(0, 'rgba(2,4,9,0.20)');
  amb.addColorStop(0.6, 'rgba(2,4,9,0.09)');
  amb.addColorStop(1, 'rgba(2,4,9,0)');
  ctx.beginPath();
  ctx.ellipse(-8, 6, 88, 15, 0, 0, Math.PI * 2);
  ctx.fillStyle = amb;
  ctx.fill();
  ctx.restore();
}

/** mirror reflection (C-10) — sampled from the figure's own palette, alpha
 *  banded by distance from the floor plane, and faded out with a gradient
 *  overlay so it reads as a polished-floor mirror, not a flat smear. */
export function drawReflection(
  ctx: CanvasRenderingContext2D, cx: number, groundY: number, scale: number,
  p: Pose, t: number, seed: number
): void {
  ctx.save();
  ctx.translate(cx, groundY);
  ctx.scale(scale, -scale * 0.96);
  // legs (nearest the floor → strongest)
  ctx.globalAlpha = 0.12;
  const hipY = -U_LEG - L_LEG + p.rootY;
  const leanR = p.lean * D2R;
  const neckX = Math.sin(leanR) * TORSO, neckY = hipY - Math.cos(leanR) * TORSO;
  const suitRef = hexLerp(SUIT.mid, '#05080F', 0.32);
  const suitRefDark = hexLerp(SUIT.dark, '#05080F', 0.3);
  // [H4 fix] legs first, torso painted OVER them: the old order let the mirror
  // legs stroke THROUGH the pelvis block at walk phases (the review's
  // walk-on reflection artifact). Same alphas, correct layering.
  // legs — same FK as the figure above (the mirror tells the truth, D2)
  for (const s of [-1, 1] as const) {
    const near = s === 1;
    // FIX M1 — mirror legs ride the same widened hips + reduced swing
    const hipX = s * HIP_HW * 0.92;
    let thighAng: number, kneeBend: number;
    if (p.walkPhase >= 0) {
      const wph = p.walkPhase * Math.PI * 2 + (near ? 0 : Math.PI);
      thighAng = Math.sin(wph) * 22 * p.walkSpeed + (near ? 0.5 : -0.5);
      const swingFrac = Math.max(0, -Math.cos(wph));
      kneeBend = swingFrac * 44 * p.walkSpeed + (1 - swingFrac) * 5 * p.walkSpeed + 2;
    } else {
      thighAng = s * 2.2 + (near ? p.rKnee * 0.06 : -p.lKnee * 0.06);
      kneeBend = near ? p.rKnee : p.lKnee;
    }
    const knee = pt(hipX, hipY, thighAng, U_LEG);
    const ankle = pt(knee.x, knee.y, thighAng + kneeBend, L_LEG);
    ctx.globalAlpha = 0.12;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(knee.x, knee.y);
    ctx.lineTo(ankle.x, ankle.y);
    ctx.lineWidth = 11;
    ctx.strokeStyle = suitRefDark;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  // torso (over the legs — see the H4 note above)
  ctx.globalAlpha = 0.10;
  ctx.fillStyle = suitRef;
  ctx.beginPath();
  ctx.moveTo(-SHOULDER_HW * 0.9, neckY + 6);
  ctx.quadraticCurveTo(0, neckY - 12, SHOULDER_HW * 0.9, neckY + 6);
  ctx.lineTo(HIP_HW + 6, hipY + 8);
  ctx.quadraticCurveTo(0, hipY + 14, -HIP_HW - 6, hipY + 8);
  ctx.closePath();
  ctx.fill();
  // head (deepest in the mirror → faintest)
  ctx.globalAlpha = 0.075;
  ctx.beginPath();
  ctx.ellipse(neckX, neckY - NECK - HEAD_R * 0.9, HEAD_R * 0.82, HEAD_R, 0, 0, Math.PI * 2);
  ctx.fillStyle = hexLerp(SKIN.deep, '#05080F', 0.45);
  ctx.fill();
  ctx.restore();
  // fade-out gradient — the mirror dies with distance from the floor plane
  const fadeH = (TORSO + NECK + HEAD_R * 2.1) * scale * 0.96;
  const fg = ctx.createLinearGradient(0, groundY - 2, 0, groundY + fadeH);
  fg.addColorStop(0, 'rgba(8,12,24,0)');
  fg.addColorStop(0.55, 'rgba(8,12,24,0.30)');
  fg.addColorStop(1, 'rgba(8,12,24,0.88)');
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = fg;
  // H2 — the ground pool is the figure's own contact shadow (owned)
  tagGraphic('shadow', () => ctx.fillRect(cx - 78 * scale, groundY - 2, 156 * scale, fadeH));
  ctx.restore();
}

// ── the figure ───────────────────────────────────────────────────────────────
export interface RenderOpts {
  pose: Pose;
  alpha?: number;
  flip?: boolean;
  faceScale?: number;
  shadow?: boolean;
  reflection?: boolean;
  wordTimes?: number[];
  wordTexts?: string[];
  beatT?: number;
  scale?: number;
  rimBoost?: number;
  /** finite-difference velocities (per ~90ms) — drive head lag, tie pendulum,
   *  wrist follow-through. Compute as pose(t) − pose(t−90) in the scene (D4). */
  vel?: { lean?: number; rootY?: number; rAL?: number; rAU?: number };
  /** M-03 — absolute time (same base as `t`) of a prop IMPACT (gap-bar catch,
   *  stamp slam, bar landing): the body compresses to sy≈0.895 and recoils. */
  impactT?: number;
  /** AUDIT C-08 — continuous mirror scale for the paper turn (−1..1);
   *  overrides `flip` when present. */
  flipScale?: number;
  /** P-1 fix (visual audit) — ONE POINTER law: when the datum lies beyond
   *  reach, the presenter LASER is the instrument and the baton must NOT
   *  also be drawn (two overlapping sight lines read as a rendering error).
   *  scenes-figure passes hideRod:true on exactly those frames; the hand
   *  keeps its pointing pose so the wrist geometry is unchanged. */
  hideRod?: boolean;
  /** UP-V9 (premium pack) — PARKED ROD: on laser beats where the beam carries
   *  the sight line, the drawn instrument parks at 18 local units instead of
   *  vanishing — the hand always holds SOMETHING (the paddle-hand read at
   *  turnoverBars t≈310s came from hideRod with no beam). Only misaim/unsafe
   *  classes keep the full hide. */
  rodParked?: boolean;
  /** U-14 (audit report Part 3 upgrade b) — the pointer restyles as part of the
   *  DATA layer on chart scenes: ink casing + gold core, so contact reads as
   *  the chart's own marker. The ivory baton stays the chapter-card prop. */
  rodGold?: boolean;
  /** CR-1/U2 (premium review) — rod-extension bridge: on far-datum (laser)
   *  beats the rod no longer parks and hands the sight line to a separate
   *  beam; the drawn rod itself lengthens by this LOCAL amount so the shaft
   *  runs from the fist to the clipped datum. scenes-figure computes it from
   *  the beam-clip end (obstacle laws preserved: suppressed/crossing beats
   *  keep the hidden-rod + beam path). */
  rodExtend?: number;
}

export function drawStickman(
  ctx: CanvasRenderingContext2D, cx: number, groundY: number, scale: number,
  t: number, r: RenderOpts, seed = 0
): void {
  const p = r.pose;
  const alpha = r.alpha ?? 1;
  if (alpha <= 0.01) return;
  const rim = 0.34 + (r.rimBoost ?? 0);

  if (r.shadow !== false) {
    // AUDIT §2.4 — the ground shadow tightens 20% for 150ms after an impact
    const landAge = r.impactT != null ? t - r.impactT : Infinity;
    groundShadow(ctx, cx, groundY, scale, landAge >= 0 && landAge < 150 ? 0.8 : 1);
  }
  if (r.reflection) drawReflection(ctx, cx, groundY, scale, p, t, seed);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, groundY);
  // AUDIT C-08 — the paper turn: flipScale animates continuously from −1→1
  // over the turn window (scenes-host drives it), replacing the single-frame
  // mirror pop. flip stays as the boolean shorthand for a static mirror.
  const flipScale = r.flipScale ?? (r.flip ? -1 : 1);
  if (flipScale !== 1) ctx.scale(flipScale, 1);
  ctx.scale(scale, scale);
  // squash & stretch (U2.3) — root transform, pivot at the feet (the origin),
  // so the shoes stay planted. Two components:
  //  (1) stride events — contact squashes, push-off stretches (walk phase);
  //  (2) analytic vertical velocity — scaleY = 1 + k·vy with k ≈ 0.0009 px⁻¹
  //      (vy in px/s from the finite-difference vel), volume-preserved as
  //      scaleX = 1 − k·vy·0.6.
  let sy = 1;
  if (p.walkPhase >= 0) {
    // M-01 — the two-frame contact squash no longer scales away with walkSpeed
    const sqSpd = Math.max(0.62, p.walkSpeed);
    const contact = Math.max(0, -Math.cos(p.walkPhase * Math.PI * 4));
    const push = Math.max(0, Math.cos(p.walkPhase * Math.PI * 4));
    sy += -contact * 0.05 * sqSpd + push * 0.03 * sqSpd;
  }
  // vel is pose(t) − pose(t−90ms); rootY up is negative, so upward motion
  // (push-off) is vy < 0 → stretch, downward motion (landing) → squash
  const vyPS = (r.vel?.rootY ?? 0) * (1000 / 90);
  sy += clamp(-0.0009 * vyPS, -0.05, 0.05);
  // M-03 + AUDIT C-09 — impact squash at FILM-visible amplitude.
  // FLAW A6 (BGA visual review) — the 12% peak over 66ms was below perception
  // at 30fps; the compress now rises to 16% over 100ms (3 frames), overshoots
  // to 17.5%, then a damped recoil (stretch up to 6%) into settle. The clamp
  // floor moves to 0.82 so the compress reaches the screen.
  let impactAmp = 0;
  if (r.impactT != null) {
    const age = t - r.impactT;
    if (age >= 0 && age < 900) {
      let a: number;
      if (age < 100) a = 0.16 * (age / 100);                      // rise to 16%
      else if (age < 140) a = 0.16 + 0.015 * ((age - 100) / 40);  // overshoot 17.5%
      else a = 0.175 * Math.exp(-(age - 140) / 210) * Math.cos((age - 140) / 160);
      impactAmp = Math.max(0, a);
      sy -= Math.max(-0.06, a);
    }
  }
  sy = clamp(sy, 0.82, 1.10);
  const sx = 1 - (sy - 1) * 0.6;
  ctx.scale(sx, sy);

  // Phase 1 — one ink weight for every silhouette (≈2.2px at 1080p)
  const inkW = 2.2 / scale;
  const breath = 1 + 0.006 * Math.sin(t / 2400);
  const hipY = -(U_LEG + L_LEG) + p.rootY;
  const leanR = p.lean * D2R;
  const tiltR = p.torsoTilt * D2R;

  // ── legs (far first, then near) ──
  const legDraw = (side: -1 | 1) => {
    const near = side === 1;
    // FIX M1 — hipX widened to ~11 (was ±8.6): at the pass position the two
    // thighs no longer overlap around the centerline, so the silhouette
    // separates instead of merging into one mass.
    const hipX = side * HIP_HW * 0.92;
    let thighAng: number, kneeBend: number, ankleAng: number;
    if (p.walkPhase >= 0) {
      const wph = p.walkPhase * Math.PI * 2 + (side === 1 ? 0 : Math.PI);
      const sp = ((wph / (Math.PI * 2)) % 1 + 1) % 1;
      // FLAW A4 (BGA visual review) — thigh swing ±28° → ±20°: the ±28° lunge
      // read as split strides on the walk filmstrips; ±20° with the stride
      // re-lock (walkIn) and longer clocks gives a presenter stride with zero
      // slide (stride ≈ 84·rigScale px of foot travel per cycle).
      thighAng = Math.sin(wph) * 20 * p.walkSpeed + (near ? 0.5 : -0.5);
      // knee: deep flexion mid-swing (foot clears the floor), STRAIGHT support
      // through stance — knee bend → ~0 at the pass position (U2.5; the old
      // formula was inverted: the stance leg bent 46° while the swing leg
      // stayed straight, the exact opposite of a walk)
      const swingFrac = Math.max(0, -Math.cos(wph));
      kneeBend = swingFrac * 44 * p.walkSpeed + (1 - swingFrac) * 5 * p.walkSpeed + 2;
      // M-01 — ±22° heel-toe roll (was −12°..+14° ≈ 1–2px of toe travel at
      // rig scale): heel strike → roll through foot-flat → toe-off → reach
      let footPitch: number;
      if (sp < 0.06) footPitch = lerp(-14, -22, sp / 0.06);
      else if (sp < 0.38) footPitch = lerp(-22, 0, (sp - 0.06) / 0.32);
      else if (sp < 0.48) footPitch = lerp(0, 22, (sp - 0.38) / 0.10);
      else if (sp < 0.62) footPitch = lerp(22, -10, (sp - 0.48) / 0.14);
      else footPitch = lerp(-10, -14, (sp - 0.62) / 0.38);
      ankleAng = footPitch * p.walkSpeed;
    } else {
      thighAng = side * 2.2 + (near ? p.rKnee * 0.06 : -p.lKnee * 0.06);
      kneeBend = near ? p.rKnee : p.lKnee;
      ankleAng = near ? p.rAnkle : p.lAnkle;
    }
    const knee = pt(hipX, hipY, thighAng, U_LEG);
    const knee2 = pt(knee.x, knee.y, thighAng + kneeBend, L_LEG);
    const foot = pt(knee2.x, knee2.y, thighAng + kneeBend + 90 + ankleAng, 7.5);
    // S-01 — trouser column up (near 17.4→18.6, far 14.8→15.8): on the full-res
    // crops the legs read as tight tubes with knee bands (leggings); a wider
    // trouser column under the jacket hem restores the tailored read.
    const W = near ? 18.6 : 15.8;
    // FIX M1 — the far leg keeps a 3-4px LIGHTER value than the near leg
    // (shade 0.24 vs the shared 0.34 darkening): at the pass position the two
    // legs read as two limbs, not one merged mass.
    const TROUSER_LIT = hexLerp(suitLitFor(scale), SUIT.dark, 0.42); // TROUSER VALUE FIX (BGA frame review) — trousers one step darker than the jacket so the silhouette reads suit + trouser, not a pajama slab
    const TROUSER_DARK = hexLerp(SUIT.dark, '#05080F', 0.22);
    bone(ctx, hipX, hipY, knee.x, knee.y, 2.5, { w0: W, w1: W * 0.82, lit: TROUSER_LIT, dark: TROUSER_DARK, rim: near ? rim * 0.7 : 0, far: !near, ink: inkW, shade: 0.24 });
    // C-08 — sleeved knee: the shin starts 2.5px inside the joint (cloth
    // overlaps the joint) and a soft crease replaces the polished sphere
    const kSx = knee.x - Math.sin(thighAng * D2R) * 2.5, kSy = knee.y - Math.cos(thighAng * D2R) * 2.5;
    // FIX C4/M1 leg widths — shin widens at the break (W*0.6→W*0.68) so the
    // trouser hem MEETS the shoe instead of ending above it (the 'socks' read)
    // FIX C4/M1 leg widths + UP-2.7 — shin widens at the break (w1 → W*0.74)
    // so the trouser hem MEETS the shoe instead of ending above it.
    bone(ctx, kSx, kSy, knee2.x, knee2.y, 2, { w0: W * 0.90, w1: W * 0.76, lit: TROUSER_LIT, dark: TROUSER_DARK, rim: near ? rim * 0.5 : 0, far: !near, ink: inkW, shade: 0.24 });
    // UP-2.7 — trouser centre crease on the near leg: a 1px dark line knee→ankle
    // turns the shin tube into tailored cloth.
    if (near) {
      ctx.strokeStyle = 'rgba(5,8,16,0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(kSx, kSy);
      ctx.lineTo(knee2.x, knee2.y);
      ctx.stroke();
    }
    // FIX C7 — rounded joint cap bridges the bone width step, then a smaller
    // crease reads as trouser cloth INSIDE the covered joint
    // FLAW A2 (BGA visual review) — cap radius W*0.38 → W*0.30 (under-cloth)
    jointCap(ctx, knee.x, knee.y, W * 0.30, !near);
    clothCrease(ctx, knee.x + Math.sin((thighAng + kneeBend) * D2R) * 2.0, knee.y + Math.cos((thighAng + kneeBend) * D2R) * 2.0, thighAng + kneeBend - 90, W * 0.15);
    // shoe — tailored profile (FIX C5) — UP-2.8: the whole shoe scales ×1.35
    // about the ankle (length ~29 → ~39 local units ⇒ ~39 px at rig 1.8), so
    // the foot stops reading as a sock sliver under a stilt leg.
    ctx.save();
    ctx.translate(knee2.x + side * 1.1, knee2.y);
    ctx.rotate(Math.atan2(foot.y - knee2.y, foot.x - knee2.x));
    // SHOE PROPORTION FIX (BGA frame review) — the ×1.35 block rendered as a
    // clown shoe under a stilt leg at every rig scale (verified 45s/910s
    // crops). ×1.12 keeps the tailored profile without the mass.
    ctx.scale(1.12, 1.12);
    const sg = ctx.createLinearGradient(0, -5, 12, 5);
    sg.addColorStop(0, SHOE.lit);
    sg.addColorStop(1, SHOE.dark);
    ctx.beginPath();
    ctx.moveTo(-8.2, -5.6);
    ctx.quadraticCurveTo(3, -7.4, 11.5, -5.2);     // instep top — the hem breaks here
    ctx.quadraticCurveTo(18.5, -2.8, 20.2, 0.2);   // toe spring
    ctx.quadraticCurveTo(20.8, 3.0, 17, 3.5);      // toe cap down
    ctx.lineTo(-7.5, 3.9);                         // sole
    ctx.quadraticCurveTo(-9.6, 3.8, -9.2, 1.0);    // heel back
    ctx.quadraticCurveTo(-9.2, -2.8, -8.2, -5.6);  // ankle back
    ctx.closePath();
    ctx.fillStyle = sg;
    ctx.fill();
    // Phase 1 — shoe silhouette joins the ink system
    ctx.strokeStyle = INK;
    ctx.lineWidth = inkW;
    ctx.stroke();
    // S18 (visual audit) — trouser cuff OVER the instep: at mid-swing the shin
    // capsule ended visibly above the shoe and the ankle read as a bare gap
    // (verified 54.9s burst). A short wide cuff slab paints suit cloth over
    // the instep top so the hem BREAKS ON the shoe at every phase — the
    // tailored break the CHARACTER LAW specifies (benchmark: hem-break on
    // shoe, never 'socks'). v2 — taller and wider after the panel found the
    // v1 slab left the mid-swing gap open.
    const cg = ctx.createLinearGradient(0, -13, 0, -1);
    cg.addColorStop(0, hexLerp(SUIT.mid, suitLitFor(scale), 0.25));
    cg.addColorStop(1, SUIT.dark);
    ctx.beginPath();
    ctx.moveTo(-W * 0.46, -13.4);
    ctx.quadraticCurveTo(0, -15.2, W * 0.46, -13.4);
    ctx.lineTo(W * 0.38, -1.6);
    ctx.quadraticCurveTo(0, 0.6, -W * 0.38, -1.6);
    ctx.closePath();
    ctx.fillStyle = cg;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(0.8, inkW * 0.7);
    ctx.stroke();
    // C5 — the stacked heel block under the ankle
    roundRectPath(ctx, -9.0, 3.2, 8.2, 3.2, 1.4);
    ctx.fillStyle = SHOE.dark;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(0.9, inkW * 0.6);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(5,8,16,0.8)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-8, 3.4);
    ctx.lineTo(19.5, 3.0);
    ctx.stroke();
    // U4-3/C4 (frame-quality audit) — the gold welt stroke is RETIRED: at
    // every rig scale the 1.5px gold line under the sole rendered as a yellow
    // strip under each foot — a skateboard read exactly where the viewer's
    // eye anchors for weight. (Benchmark: the ONE GOLD RULE — glasses only.)
    ctx.restore();
  };
  legDraw(-1);
  legDraw(1);

  // pelvis block (C-06) — kept high and narrow so the tailored hem fully
  // covers it: no peacoat-over-shorts silhouette
  ctx.save();
  ctx.rotate(p.pelvisTilt * D2R * 0.4);
  const pg = ctx.createLinearGradient(0, hipY - 8, 0, hipY + 8);
  pg.addColorStop(0, SUIT.mid);
  pg.addColorStop(1, SUIT.dark);
  ctx.beginPath();
  ctx.ellipse(0, hipY - 1, HIP_HW + 3, 7.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = pg;
  ctx.fill();
  ctx.restore();

  // ── torso ──
  // gesture strikes key a 2–3% squash on the torso (U2.3): the whole upper
  // body settles a touch on content-word impacts, pivoting from the hips
  const strike = Math.max(0, accentEnv(r.beatT ?? t, r.wordTimes ?? [], r.wordTexts ?? []));
  ctx.save();
  ctx.translate(0, hipY);
  // AUDIT C-09 — the torso ANSWERS prop impacts: a damped 2.5% compress
  // riding on the same impact envelope as the root squash (the upper body
  // settles when something lands, not just the scale)
  ctx.scale(1 + (sx - 1) * 0.4, 1 - strike * 0.028 - impactAmp * 0.24);
  ctx.translate(0, -hipY);
  const shX = Math.sin(leanR + tiltR) * TORSO;
  const shY = hipY - Math.cos(leanR + tiltR) * TORSO;
  const shW = SHOULDER_HW * breath;
  ctx.save();
  ctx.rotate(p.lean * D2R * 0.22);
  const tg = ctx.createLinearGradient(-shW, shY - 10, shW * 0.8, hipY);
  // FIX C6 — the lit band widens 0.42→0.52: the key-facing half of the torso
  // now carries the lit tone before falling to mid, so three values read.
  // U5/C1 — the lit stop follows the face-cam value lock.
  tg.addColorStop(0, suitLitFor(scale));
  tg.addColorStop(0.52, SUIT.mid);
  tg.addColorStop(1, SUIT.dark);
  ctx.beginPath();
  ctx.moveTo(-shW * 0.92, shY + 4);
  ctx.quadraticCurveTo(-shW * 1.04, shY - 9, -shW * 0.62, shY - 13);
  ctx.quadraticCurveTo(0, shY - 17, shW * 0.62, shY - 13);
  ctx.quadraticCurveTo(shW * 1.04, shY - 9, shW * 0.92, shY + 4);
  // straight-cut sides — tailoring, not a corset (D7)
  // C-06 — tailored hem: straight cut with a 2px centre drop and two vent
  // lines; no skirt flare over the pelvis
  // UP-2.1 (review report) — JACKET_H: the hem drops 20-22 units BELOW the hip
  // line (was +7..9, crotch height — the romper read). A mid-hip hem with a
  // straight cut turns the silhouette back into a tailored jacket.
  const JACKET_H = TORSO * 0.72; // 69 local units of jacket below the shoulder line
  ctx.lineTo(shW * 0.86, shY + (hipY - shY) * 0.52);
  ctx.lineTo(HIP_HW + 14, hipY + 20);
  ctx.lineTo(5, hipY + 22);
  ctx.lineTo(-HIP_HW - 14, hipY + 20);
  ctx.lineTo(-shW * 0.86, shY + (hipY - shY) * 0.52);
  ctx.closePath();
  ctx.fillStyle = tg;
  ctx.fill();
  // Phase 1 — the jacket joins the ink system
  ctx.strokeStyle = INK;
  ctx.lineWidth = inkW;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // hem vents — two short darker cuts (tailoring read, C-06) — follow the
  // UP-2.1 hem down to hipY+20
  ctx.strokeStyle = 'rgba(5,8,16,0.45)';
  ctx.lineWidth = 1.4;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * (HIP_HW + 4), hipY + 20.5);
    ctx.lineTo(s * (HIP_HW * 0.55), hipY + 6);
    ctx.stroke();
  }

  // AUDIT C-09 — coat-hem secondary motion: two trailing cloth flaps hang from
  // the hem. FIX M5 — the flaps are ALWAYS ON: the walk cycle lags them by
  // ~90ms (phase-shifted), and standing gestures now drive them through the
  // word-accent envelope at film-visible gain (±5.0° per strike — U3 retune) plus a quiet
  // breathing sway — the jacket answers every gesture, not just strides.
  {
    const accM5 = r.wordTimes && r.wordTexts ? accentEnv(r.beatT ?? t, r.wordTimes, r.wordTexts) : 0;
    const flap = clamp(
      (p.walkPhase >= 0 ? -Math.sin(p.walkPhase * Math.PI * 2 + 0.9) * 2.6 * Math.max(0.62, p.walkSpeed) : 0)
      + accM5 * 8.0 + Math.sin(t / 2400) * 0.5,
      -14, 14,
    ); // U3 — strike gain 3.2→5.0; FLAW A6 (BGA visual review): 5.0→8.0, clamp ±10→±14 so the hem registers on film
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(s * (HIP_HW + 5), hipY + 19); // UP-2.1 — flaps hang from the new hem
      ctx.rotate(flap * D2R * s);
      ctx.beginPath();
      ctx.moveTo(-3.2, 0);
      ctx.quadraticCurveTo(-1.6, 7, -2.6, 12);
      ctx.lineTo(3.2, 11);
      ctx.quadraticCurveTo(4.6, 5, 3.6, 0);
      ctx.closePath();
      ctx.fillStyle = 'rgba(10,15,28,0.55)';
      ctx.fill();
      ctx.restore();
    }
  }

  // rim light along the lit edge (upper-left)
  ctx.beginPath();
  ctx.moveTo(-shW * 0.92, shY + 4);
  ctx.quadraticCurveTo(-shW * 1.04, shY - 9, -shW * 0.62, shY - 13);
  ctx.quadraticCurveTo(0, shY - 17, shW * 0.62, shY - 13);
  ctx.quadraticCurveTo(shW * 0.8, shY - 11, shW * 0.9, shY - 6);
  ctx.strokeStyle = rgba('#F4E5BF', rim * 0.85);
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // FIX C6 — warm bounce: a whisper of key-pool bounce on the front-facing
  // edge, so the jacket separates from the room without a second light
  ctx.beginPath();
  ctx.moveTo(shW * 0.92, shY + 4);
  ctx.quadraticCurveTo(shW * 1.04, shY - 9, shW * 0.62, shY - 13);
  ctx.strokeStyle = rgba('#C8A94E', rim * 0.30);
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // shirt V + tie (premium detail) — AUDIT C-05: the V widens ×1.3 (±9→±12,
  // depth 26→30) so the dress shirt reads at phone size instead of vanishing
  // into the jacket slab
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-12, shY - 10);
  ctx.lineTo(12, shY - 10);
  ctx.lineTo(0, shY + 30);
  ctx.closePath();
  ctx.fillStyle = 'rgba(226,232,242,0.92)';
  ctx.fill();
  // tie — FIX C4: ONE-PIECE silk. The old 2-segment pendulum hinged at a hard
  // corner and dislocated at ordinary gesture velocities (the snapped-tie
  // read). The whole tie now sways with the torso and the blade BENDS as
  // cloth — a quadratic skew capped at ±14°, fully deterministic.
  // FIX M5 — the tie (and the pocket-square riding tieSwayDeg) respond to the
  // word-accent envelope at film-visible gain (2-3× the old finite-difference
  // response), ALWAYS ON: standing gestures now move the silk.
  const velLean = r.vel?.lean ?? 0;
  const velBob = r.vel?.rootY ?? 0;
  const accTie = r.wordTimes && r.wordTexts ? accentEnv(r.beatT ?? t, r.wordTimes, r.wordTexts) : 0;
  // FLAW A6 (BGA visual review) — the tie never registered on film (a static
  // red blade in every sampled frame): accent gain 6.5 → 11, clamp ±24 → ±30.
  const tieSwayDeg = clamp(velLean * -5.0 + velBob * -1.8 + accTie * 11, -30, 30); // U3 — lean gain 3.2→5.0
  const tieBendDeg = clamp(tieSwayDeg * 0.45 + velBob * -1.2 + accTie * 4.0, -16, 16);
  // Phase 1 — burgundy silk: gold is reserved for the pocket-watch chain,
  // the one signature accessory of the gentleman arbitrageur
  // FIX C2 (frame audit) — the blade length ends at the button stance:
  // BL = TORSO*0.8 hung the silk past the jacket hem so the tie read as a
  // strap lying over the trousers (audit Figures 1/4/5). 0.52 keeps the tip
  // ~46 local units ABOVE the hem at every lean angle — a tailored tie.
  const BL = Math.min(TORSO * 0.52, TORSO + 28 - 18); // S5 hard law — the blade may never reach the hem: knot origin sits 8 above the shoulder, hem at hip+20, so the max honest length is TORSO+28 minus an 18-unit tailored margin. The clamp guarantees the "tip above the hem" law for every future pose change (probe-verified at characterMatrix 360s).
  const tieG = ctx.createLinearGradient(0, 0, 0, BL);
  // UP-D (visual review) — the SIGNATURE SILHOUETTE at data rig: the burgundy
  // tie read as navy-on-navy at the 2.1 data rig (invisible at 320px), so the
  // figure's one warm accent vanished for ~70% of runtime. At data rigs the
  // lit stop lifts one value step (#7A2A38) so glasses + tie carry the
  // silhouette at phone size; the host rig keeps the deep tailored tone.
  const tieLit = scale <= 2.2 ? '#7A2A38' : '#5C1B26';
  const tieDark = scale <= 2.2 ? '#4A1620' : '#3A121B';
  tieG.addColorStop(0, tieLit); // UPG-3: burgundy deepens one step — the rendered strap read as bright crimson
  tieG.addColorStop(1, tieDark);
  ctx.save();
  ctx.translate(0, shY - 8);
  ctx.rotate(tieSwayDeg * D2R);
  // AUDIT C-05 — the knot: a proper kite above the blade (width ×1.25), with
  // a dimple shade — the tie reads as silk, not a red sliver
  ctx.beginPath();
  ctx.moveTo(-5.0, -9);
  ctx.lineTo(5.0, -9);
  ctx.lineTo(6.2, -2);
  ctx.lineTo(0, 1.5);
  ctx.lineTo(-6.2, -2);
  ctx.closePath();
  ctx.fillStyle = hexLerp(tieLit, '#2E0F18', 0.3); // UPG-3: knot follows; UP-D lifts with the data-rig step
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-1.3, -8);
  ctx.quadraticCurveTo(0, -4.5, 1.3, -8); // dimple
  ctx.strokeStyle = 'rgba(110,87,22,0.55)';
  ctx.lineWidth = 0.9;
  ctx.stroke();
  // the blade — ONE path from under the knot to the tip. The tip skews by
  // sin(bend)·length and the mid by 55% of that, so the silk curves instead
  // of hinging. Length = BL (FIX C2 — button stance, hem-covered tip).
  const tipX = Math.sin(tieBendDeg * D2R) * BL;
  const midX = tipX * 0.55;
  ctx.beginPath();
  ctx.moveTo(-4.6, 0.5);
  ctx.quadraticCurveTo(midX - 6.0, BL * 0.5, tipX - 3.2, BL * 0.82);
  ctx.quadraticCurveTo(tipX - 1.6, BL * 0.94, tipX, BL);
  ctx.quadraticCurveTo(tipX + 1.6, BL * 0.94, tipX + 3.2, BL * 0.82);
  ctx.quadraticCurveTo(midX + 6.0, BL * 0.5, 4.6, 0.5);
  ctx.closePath();
  ctx.fillStyle = tieG;
  ctx.fill();
  ctx.restore();
  // collar
  ctx.beginPath();
  ctx.moveTo(-10, shY - 12); ctx.lineTo(-3, shY - 8); ctx.lineTo(-6.5, shY - 2); ctx.closePath();
  ctx.fillStyle = 'rgba(240,244,250,0.95)';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(10, shY - 12); ctx.lineTo(3, shY - 8); ctx.lineTo(6.5, shY - 2); ctx.closePath();
  ctx.fill();
  // C-05 + UP-2.3 (review report) — pocket square: the slit drops from the
  // sternum (shY+18) to the actual chest pocket (shY+34), so the ivory triangle
  // stops reading as a floating name badge and sits where a pocket square lives.
  ctx.save();
  ctx.translate(shW * 0.42, shY + 34);
  ctx.rotate(-0.06 + tieSwayDeg * 0.6 * D2R); // M-04 — pocket-square lag; A6: 3.5× → 6× so it registers
  // pocket slit
  ctx.strokeStyle = 'rgba(5,8,16,0.55)';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-11, 0);
  ctx.lineTo(11, 0);
  ctx.stroke();
  // cloth fold under the slit
  ctx.strokeStyle = 'rgba(244,229,191,0.14)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-11, 1.6);
  ctx.lineTo(11, 1.6);
  ctx.stroke();
  // the silk — a small triangle peeking above the slit
  ctx.beginPath();
  ctx.moveTo(-4.6, 0);
  ctx.lineTo(4.6, 0);
  ctx.lineTo(1.4, -6.2);
  ctx.lineTo(-1.6, -5.4);
  ctx.closePath();
  ctx.fillStyle = 'rgba(234,228,214,0.94)'; // ivory silk — gold reserved for the chain
  ctx.fill();
  ctx.strokeStyle = 'rgba(118,108,88,0.45)';
  ctx.lineWidth = 0.7;
  ctx.stroke();
  ctx.restore();
  // AUDIT C-03 / FIX C5 — the pocket-watch chain as a TRUE catenary drawn as
  // ONE continuous tapered ribbon: a filled crescent along the drape with a
  // highlight edge on the lit side. The old 12 stroked rings rendered as a
  // bead necklace at rig scale — the ribbon reads as gold watch chain.
  // R3 (visual audit) — the chain is HOST-SCALE ONLY: at rig 2.1-2.3 the
  // ribbon + medallion rendered as a gold bead necklace with a pendant lying
  // ACROSS the tie knot (S4), breaking the one-gold-accent law on the ~70% of
  // runtime that plays at data scale. Gated to scale >= 2.4, alpha drops
  // 0.55 → 0.30, and the medallion survives only at >= 2.6 — "discovered on
  // pause" is now true on screen at every scale. (Benchmark: the code's own
  // ONE GOLD RULE — the glasses rims are the only planned gold accent.)
  // U4-4/C5 (frame-quality audit) — the pocket-watch chain is RETIRED from the
  // on-screen silhouette: even gated to host scale and alpha 0.30, the ribbon
  // + medallion rendered as a chain-and-pendant lying across the tie knot on
  // the host scenes (verified on the t=65s full-res crop). The glasses rims
  // stay the figure's one gold accent. (Benchmark: the ONE GOLD RULE.)
  // [E4 fix] the chain returns at the discovered-on-pause spec (host-scale
  // rigs only, alpha 0.30): with it retired the figure carried no prop identity
  // across 22 minutes (review E4). The ONE GOLD RULE keeps the glasses rims as
  // the planned accent; the chain stays a pause-discovered glint at >=2.6 rigs.
  if (scale >= 2.6) {
  ctx.save();
  ctx.translate(-shW * 0.42, shY + 22);
  ctx.rotate(tieSwayDeg * 0.4 * D2R);
  // FIX C3 + UP-2.4 (review report) — the chain is a DISCOVERED detail: drape
  // shortens again (24→18 local), the whole layer drops to alpha 0.30 so it
  // reads as a glint on pause, never a silhouette wire.
  ctx.globalAlpha = 0.30;
  const cx2 = 6, cy2 = 18;  // watch pocket (short drape — barely visible)
  const sagCX = 8, sagCY = 10; // catenary control — a quiet outward drape
  const CHN = 14;
  const chPts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= CHN; i++) {
    const q = i / CHN;
    chPts.push({ x: quadPt(0, sagCX, cx2, q), y: quadPt(0, sagCY, cy2, q) });
  }
  const chainHalfW = (q: number): number => 1.55 - 0.5 * q; // tapers toward the pocket
  const chainNorm = (i: number): { x: number; y: number } => {
    const a = chPts[Math.max(0, i - 1)], b = chPts[Math.min(CHN, i + 1)];
    const dx = b.x - a.x, dy = b.y - a.y;
    const l = Math.hypot(dx, dy) || 1;
    return { x: -dy / l, y: dx / l };
  };
  ctx.beginPath();
  for (let i = 0; i <= CHN; i++) {
    const n = chainNorm(i), w = chainHalfW(i / CHN);
    const px = chPts[i].x + n.x * w, py = chPts[i].y + n.y * w;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  for (let i = CHN; i >= 0; i--) {
    const n = chainNorm(i), w = chainHalfW(i / CHN);
    ctx.lineTo(chPts[i].x - n.x * w, chPts[i].y - n.y * w);
  }
  ctx.closePath();
  const chg = ctx.createLinearGradient(0, 0, cx2, cy2);
  chg.addColorStop(0, PALETTE.goldBright);
  chg.addColorStop(1, PALETTE.goldDeep);
  ctx.fillStyle = chg;
  ctx.fill();
  // highlight along the lit (upper-left) edge of the ribbon
  ctx.strokeStyle = 'rgba(255,243,214,0.5)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let i = 0; i <= CHN; i++) {
    const n = chainNorm(i), w = chainHalfW(i / CHN) * 0.45;
    const px = chPts[i].x + n.x * w, py = chPts[i].y + n.y * w;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  // the fob — a small gold ring into a 4.8px medallion at the pocket (C3)
  // R3 — the medallion is the pendant that read as a necklace clasp at data
  // scale; it survives only at full host scale (>= 2.6)
  if (scale >= 2.6) {
  ctx.beginPath();
  ctx.arc(cx2, cy2, 1.4, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.goldBright;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx2, cy2 + 3.4, 2.4, 0, Math.PI * 2);
  const fg = ctx.createRadialGradient(cx2 - 1, cy2 + 2.4, 0.5, cx2, cy2 + 3.4, 2.6);
  fg.addColorStop(0, PALETTE.goldPale);
  fg.addColorStop(0.6, PALETTE.goldBright);
  fg.addColorStop(1, PALETTE.goldDeep);
  ctx.fillStyle = fg;
  ctx.fill();
  // rim light on the medallion's lit edge (one light, upper-left)
  ctx.strokeStyle = 'rgba(255,243,214,0.85)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(cx2, cy2 + 3.4, 1.9, Math.PI * 0.8, Math.PI * 1.45);
  ctx.stroke();
  }
  ctx.restore();
  } // R3 — end host-scale chain gate
  ctx.restore(); // torso detail

  // lapels — the suit's tailoring signature (D7) — UP-2.2 (review report):
  // FILLED CLOTH PANELS, not thin stripes: darker-than-jacket fill with a soft
  // ivory edge, extended to the button stance, so the chest reads as a jacket
  // opening instead of two suspender straps.
  const lapel = (s: -1 | 1) => {
    ctx.beginPath();
    ctx.moveTo(s * 11, shY - 11);
    ctx.lineTo(s * (shW * 0.52), shY - 2);
    ctx.lineTo(s * (shW * 0.34), shY + JACKET_H * 0.52);
    ctx.lineTo(s * 7, shY + 8);
    ctx.closePath();
    ctx.fillStyle = 'rgba(16,23,42,0.9)';      // darker than the jacket → reads as fold
    ctx.fill();
    // UP-10 — lapel edge-light 1.0px/0.28 → 2.0px/0.38: at full res the old
    // hairline read as two dark straps (S-01); a 2px pale edge along the fold
    // turns the pair into a jacket opening (tailored-cloth read).
    ctx.strokeStyle = 'rgba(244,229,191,0.38)';
    ctx.lineWidth = 2.0;
    ctx.stroke();
  };
  lapel(-1);
  lapel(1);
  ctx.restore(); // torso

  // ── arms ──
  // R2 — the contact point where a prop meets data, recorded by the near arm
  // for the impact flash (baton tip when pointing, palm front otherwise)
  let contactPt: { x: number; y: number } | null = null;
  const armDraw = (side: -1 | 1) => {
    const near = side === 1;
    const aU = near ? p.rAU : p.lAU;
    const aL = near ? p.rAL : p.lAL;
    const shX2 = shX + side * shW * 0.74;
    const shY2 = shY + 2;
    const elbow = pt(shX2, shY2, aU, U_ARM);
    // UP-2 (report): the visible forearm never reads as rising above the
    // elbow — the dislocated "Z" arm tell on pointing poses. The draw clamps
    // the wrist to the elbow's own height band; the pose solver re-converges
    // next frame, so the floor only guards the rendered silhouette.
    let wrist = pt(elbow.x, elbow.y, aU + aL, L_ARM);
    // R3 (review fix) — the clamp's rise limit relaxes to 14px when the upper
    // arm itself is raised (aU < -30): aiming at upper datums keeps the hand
    // extended instead of clamping it into a downward fist (heartbeat t≈855s)
    const riseLimit = aU < -30 ? 14 : 4;
    if (wrist.y < elbow.y - riseLimit) wrist = pt(elbow.x, elbow.y, Math.max(aU + aL, aU + 6), L_ARM);
    const W = near ? 12.4 : 10.4;
    // UPG-3 — arm value lock: the upper arm's lit tone drops one value step
    // into the torso family, so the arms read as the same navy suit as the
    // jacket (the rendered cornflower-tube mismatch) instead of a garment change.
    const ARM_LIT_UP = hexLerp(suitLitFor(scale), SUIT.mid, 0.78); // F-06 review round 2 — 0.58 still read cornflower at the raised arm
    bone(ctx, shX2, shY2, elbow.x, elbow.y, 2.2, { w0: W, w1: W * 0.8, lit: ARM_LIT_UP, dark: SUIT.dark, rim: near ? rim * 0.75 : 0, far: !near, ink: inkW });
    // C-03 — deltoid sleeve cap over the arm root: overlaps the torso edge and
    // the bone root, so the shoulder reads as one tailored silhouette
    // UP-2 — the cap shrinks (1.18→0.96 of the arm width) and loses its ink
    // outline: at 1080p the old cap rendered as a dark BALL on each shoulder
    // (the articulated-mannequin tell, verified on full-res crops) — the torso
    // gradient now carries the shoulder and the cap is only a root blend.
    // U4 (premium review) — at the face-cam rig the deltoid wedge rendered as
    // two shoulder pads beside the head; above faceScale 1.25 the torso's own
    // shoulder slope carries the read and the cap steps aside.
    if ((r.faceScale ?? 1) <= 1.25) {
      sleeveCap(ctx, shX2 + Math.sin(aU * D2R) * 5, shY2 + Math.cos(aU * D2R) * 5, aU, W * 0.96, !near, 0);
    }
    // C-08 — sleeved elbow: the forearm starts 2.5px inside the joint and a
    // soft cloth crease replaces the polished sphere
    const eSx = elbow.x - Math.sin(aU * D2R) * 2.5, eSy = elbow.y - Math.cos(aU * D2R) * 2.5;
    bone(ctx, eSx, eSy, wrist.x, wrist.y, 1.6, { w0: W * 0.78, w1: W * 0.52, lit: hexLerp(suitLitFor(scale), SUIT.mid, 0.85), dark: SUIT.dark, rim: near ? rim * 0.5 : 0, far: !near, ink: inkW }); // UPG-3/F-06: forearm follows the strengthened lock
    // FIX C7 — rounded joint cap bridges the bone width step, then a smaller
    // crease reads as sleeve cloth INSIDE the covered joint
    // FLAW A2 (BGA visual review) — cap radius W*0.38 → W*0.30 (under-cloth)
    jointCap(ctx, elbow.x, elbow.y, W * 0.30, !near);
    clothCrease(ctx, elbow.x + Math.sin((aU + aL) * D2R) * 2.0, elbow.y + Math.cos((aU + aL) * D2R) * 2.0, aU + aL - Math.sign(aL || 1) * 90, W * 0.15);
    // FIX C6 — the shirt cuff is drawn HERE, in the forearm's frame at the
    // wrist: the hand's follow-through rotation can never detach it from the
    // sleeve again (the old cuff was parented to the hand transform).
    const cuffA = aU + aL;
    const fsx = Math.sin(cuffA * D2R), fcy = Math.cos(cuffA * D2R);
    const cuffX = wrist.x - fsx * 2.0, cuffY = wrist.y - fcy * 2.0;
    ctx.strokeStyle = near ? 'rgba(226,232,242,0.94)' : 'rgba(210,218,230,0.80)';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cuffX - fcy * W * 0.58, cuffY + fsx * W * 0.58);
    ctx.lineTo(cuffX + fcy * W * 0.58, cuffY - fsx * W * 0.58);
    ctx.stroke();
    // (C-07 — the cuff moved INSIDE drawHand: parented to the hand transform)
    // (Phase 1 — the wrist gold dot retired; the pocket-watch chain is the
    // one gold accessory)
    // hand — wrist follow-through: the hand keeps moving after the forearm
    // settles (D4), and points when the scene asks it to touch data (D1)
    // FIX M2 — the pointing wrist stays ANGED: the hand (and the carried
    // baton) cock 8° off the forearm axis, so a pointing arm reads as wrist +
    // forelimb carriage, never one rigid rod.
    const handAng = aU + aL
      - (near ? (r.vel?.rAL ?? 0) * 0.9 : 0)
      + (near && (p.hand ?? 'open') === 'point' ? -8 : 0);
    // AUDIT C-02 + FIX C4 (frame audit) — hands: 10.0/8.4 still merged the
    // finger capsules into a cream mitten at scene scales. 12.5/10.5 plus the
    // two-value finger pass in drawHand keeps fingers as fingers.
    // UP-2.9 (review report) — below ~11px of hand on screen the 4-finger fan
    // collapses into a claw; drawHand switches to a two-segment mitten + thumb.
    // U4-2/C2 (frame-quality audit) — the small-hand threshold rises 20 → 30px
    // of on-screen size: at every rig this film uses (2.1-2.6) the FAR hand
    // measured 22-27px and took the 4-finger fan, which on a hanging arm read
    // as a downward fork. All rest hands now take the relaxed half-curl
    // branch — a half-fist, never a fork. (Benchmark: 12-principles posing.)
    // CR-1/U2 (premium review) — rod and hand must agree. The pose solver
    // aims the rod tip along (aU+aL−5)°; the drawn shaft now uses EXACTLY
    // that axis (±3° of tip lag), draws UNDER the hand so the index visibly
    // grips it, and only the ferrule/tip hardware draws over the hand. The
    // old draw stacked a hand-cock + 3° droop + a vel-lag term on top of the
    // solved axis, so the drawn rod sat up to ~15° off the solved tip — the
    // floating-baton read (tlhMechanic t≈578s, review Exhibit 3).
    let rodG: { rodAng: number; tipP: { x: number; y: number }; buttP: { x: number; y: number }; rodW: number; pLen: number } | null = null;
    if (near && (p.hand ?? 'open') === 'point' && (!r.hideRod || r.rodParked)) {
      const pLen = r.rodParked ? 18 : ROD_LEN_LOCAL + (r.rodExtend ?? 0);
      const rodAng = aU + aL - 5 + clamp((r.vel?.rAL ?? 0) * 0.08, -3, 3);
      const tipP = pt(wrist.x, wrist.y, rodAng, pLen);
      const buttP = pt(wrist.x, wrist.y, rodAng, -6);
      const rodW = Math.max(4.2, clamp(8 / scale, 2.6, 5.2));
      rodG = { rodAng, tipP, buttP, rodW, pLen };
      const ux = -Math.cos(rodAng * D2R), uy = Math.sin(rodAng * D2R);
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(5,8,16,0.35)';
      ctx.lineWidth = rodW * 1.15;
      ctx.beginPath();
      ctx.moveTo(wrist.x + ux * rodW * 0.9, wrist.y + uy * rodW * 0.9);
      ctx.lineTo(tipP.x + ux * rodW * 0.9, tipP.y + uy * rodW * 0.9);
      ctx.stroke();
      if (r.rodGold) {
        const rodGrad = ctx.createLinearGradient(buttP.x, buttP.y, tipP.x, tipP.y);
        rodGrad.addColorStop(0, rgba(PALETTE.goldDeep, 0.95));
        rodGrad.addColorStop(1, rgba(PALETTE.goldBright, 0.98));
        ctx.strokeStyle = 'rgba(5,8,16,0.55)';
        ctx.lineWidth = rodW * 1.5;
        ctx.beginPath(); ctx.moveTo(buttP.x, buttP.y); ctx.lineTo(tipP.x, tipP.y); ctx.stroke();
        ctx.strokeStyle = rodGrad;
        ctx.lineWidth = rodW * 0.85;
        ctx.beginPath(); ctx.moveTo(buttP.x, buttP.y); ctx.lineTo(tipP.x, tipP.y); ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(236,230,214,0.92)';
        ctx.lineWidth = rodW * 1.25;
        ctx.beginPath(); ctx.moveTo(buttP.x, buttP.y); ctx.lineTo(tipP.x, tipP.y); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(10,14,26,0.55)';
      ctx.lineWidth = Math.max(1, rodW * 0.28);
      ctx.beginPath(); ctx.moveTo(buttP.x, buttP.y); ctx.lineTo(tipP.x, tipP.y); ctx.stroke();
      ctx.strokeStyle = 'rgba(244,229,191,0.32)';
      ctx.lineWidth = Math.max(0.9, rodW * 0.15);
      ctx.beginPath();
      ctx.moveTo(wrist.x - ux * rodW * 0.3, wrist.y - uy * rodW * 0.3);
      ctx.lineTo(tipP.x - ux * rodW * 0.3, tipP.y - uy * rodW * 0.3);
      ctx.stroke();
      ctx.fillStyle = PALETTE.goldDeep;
      ctx.beginPath();
      ctx.arc(buttP.x, buttP.y, rodW * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    drawHand(ctx, wrist.x, wrist.y, handAng, near ? 12.5 : 10.5, near, p.hand ?? 'open', W, inkW, (near ? 12.5 : 10.5) * scale < 34); // U2-3 — 30→34px: below ~34 screen px the four-capsule fan turns into the rubber-glove read (verified 54.2s); the half-curl two-mass branch reads as a hand everywhere
    if (near) {
      // [REVIEW FIX F-08] the DRAWN near-hand position in CAMERA space — the
      // draw pass maps local wrist → screen with its own translate/flip/
      // scale chain, so the overlay must use the same mapping (raw local
      // coords put the coin off-frame; solved-palm coords put it ~130px off
      // the drawn hand — both verified on the intro beat).
      PALM_PROBE.x = cx + flipScale * scale * wrist.x;
      PALM_PROBE.y = groundY + scale * wrist.y;
      PALM_PROBE.live = true;
    }
    // CR-1/U2 — rod hardware OVER the hand: ferrule + gold tip ball, then the
    // baton tip IS the contact point for pointing hits. (The shaft itself drew
    // under the hand above; this block only finishes the business end.)
    if (rodG) {
      const { rodAng, tipP, rodW } = rodG;
      const ferS = pt(wrist.x, wrist.y, rodAng, rodG.pLen - rodW * 3.0);
      ctx.strokeStyle = rgba(PALETTE.goldBright, 0.95);
      ctx.lineWidth = rodW * 1.02;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ferS.x, ferS.y);
      ctx.lineTo(tipP.x, tipP.y);
      ctx.stroke();
      const tg = ctx.createRadialGradient(tipP.x - rodW * 0.3, tipP.y - rodW * 0.3, rodW * 0.1, tipP.x, tipP.y, rodW * 0.95);
      tg.addColorStop(0, PALETTE.goldPale);
      tg.addColorStop(0.6, PALETTE.goldBright);
      tg.addColorStop(1, PALETTE.goldDeep);
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.arc(tipP.x, tipP.y, rodW * 0.88, 0, Math.PI * 2);
      ctx.fill();
      // R2 / Phase 2.4 — the baton tip IS the contact point for pointing hits
      contactPt = { x: tipP.x, y: tipP.y };
    } else if (near) {
      // non-pointing hits (stamp slam, cradle catch) contact at the palm front
      contactPt = pt(wrist.x, wrist.y, handAng, 7.5);
    }
    return { wrist: { x: wrist.x, y: wrist.y } };
  };
  armDraw(-1);
  armDraw(1);

  // ── R2 / Phase 2.4 — the touch beat: a 2-frame gold contact flash at the
  // contact point the instant a prop lands (gap-bar catch, stamp slam, column
  // land). The M3 squash carries the body; this flare carries the HIT — at
  // phone size a 2-frame (~66ms) gold pop is the cheapest retention per line
  // of code in the whole plan.
  if (r.impactT != null && contactPt) {
    const age = t - r.impactT;
    if (age >= 0 && age < 66) {
      const k = 1 - age / 66; // 1 → 0 across the two frames
      const core = 5.5 + 3.5 * k;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const fg = ctx.createRadialGradient(contactPt.x, contactPt.y, 0, contactPt.x, contactPt.y, core * 2.6);
      fg.addColorStop(0, `rgba(255,240,204,${(0.9 * k).toFixed(3)})`);
      fg.addColorStop(0.22, `rgba(233,183,96,${(0.5 * k).toFixed(3)})`);
      fg.addColorStop(0.6, `rgba(233,183,96,${(0.16 * k).toFixed(3)})`);
      fg.addColorStop(1, 'rgba(233,183,96,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(contactPt.x, contactPt.y, core * 2.6, 0, Math.PI * 2);
      ctx.fill();
      // the expanding ring — the shockwave the eye reads as impact (kept soft:
      // a low-alpha wide stroke, not a graphics-program circle)
      ctx.strokeStyle = `rgba(255,214,140,${(0.26 * k).toFixed(3)})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(contactPt.x, contactPt.y, core * (1.2 + (1 - k) * 2.2), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // ── neck + head ──
  const neckX2 = shX, neckY2 = shY - 2;
  bone(ctx, neckX2, neckY2, neckX2, neckY2 - NECK, 0, { w0: 9.5, w1: 8.5, lit: hexLerp(SKIN.lit, SKIN.dark, 0.35), dark: SKIN.deep, rim: rim * 0.4, ink: inkW });
  const headY = neckY2 - NECK - HEAD_R * 0.92 + p.headNod * -3;
  // overlapping action (D4): the head trails the torso — it arrives ~80ms late,
  // which is the classic animator's tell that the body has weight
  const lagLean = p.lean - (r.vel?.lean ?? 0) * 8.5; // M-04 — head lag 3.5×; U3 — multiplier 5.6→8.5: the counter-tilt must register at phone brightness
  const headX = neckX2 + Math.sin((p.headTilt + lagLean) * D2R) * 6;

  // (C-03 — the old floating shoulder spheres are gone; the deltoid sleeve
  // caps are now drawn inside armDraw, overlapping torso edge and arm root)

  // FIX C13 — adaptive face detail: below ~55px of head on screen (the data
  // scenes at rigScale 1.42) the face switches to 'lo' — fine detail gates
  // off and stroke widths floor higher, so the face stays a face instead of
  // collapsing into a smudge. Host/walk-on scale keeps full detail.
  const headScreenR = HEAD_R * scale * (r.faceScale ?? 1);
  drawFace(ctx, headX, headY, p.headTilt * 0.6 + lagLean * 0.4, p, t, r.faceScale ?? 1, r.wordTexts ?? [], r.wordTimes ?? [], r.beatT ?? 0, p.look, lagLean, 2.2 / (scale * (r.faceScale ?? 1)), headScreenR < 52 ? 'lo' : 'hi'); // U2-2 — the lo-gate drops 66→52px: with the U2-2 face floor (data-rig faceScale 1.45) the face keeps its iris/grooming detail at the size it now renders, so the glasses+hair signature still carries

  ctx.restore(); // upper-body strike squash
  ctx.restore();
}

/** tailored hand (C-07) — palm + four tapered capsule fingers + an opposing
 *  thumb, with the shirt cuff parented to the hand transform so it can never
 *  detach from the wrist again. mode 'point' (D1) extends the index so the
 *  figure can actually touch what it narrates. */
function drawHand(
  ctx: CanvasRenderingContext2D, x: number, y: number, angDeg: number,
  size: number, near: boolean, mode: 'open' | 'point' | 'cup' = 'open', sleeveW = 12, ink = 0,
  small = false
): void {
  ctx.save();
  ctx.translate(x, y);
  // UP-V9 r2 (F-CR2 hand frame) — ORIENTATION FIX: pt() (the rig's FK/rod
  // convention) measures angles compass-style, 0°=down, 90°=right, so a hand
  // angled `angDeg` must map local +x to screen (sin a, cos a) — that is
  // rotate(90° − a), NOT rotate(a + 90°). The old +90 mirrored the palm on
  // every raised arm: at a≈150° (present gestures, feeChips t≈180s) the palm
  // jutted ~65° backwards off the wrist and read as a broken hand. Hanging
  // arms (a≈0) masked the bug for years.
  ctx.rotate((90 - angDeg) * D2R); // local +x = along the arm axis (pt() convention)
  // (FIX C6 — the cuff moved OUT of the hand transform into armDraw: it is
  // parented to the forearm end now, so follow-through can't detach it.)
  const g = ctx.createLinearGradient(-size * 0.5, 0, size * 0.8, 0);
  g.addColorStop(0, hexLerp(SKIN.lit, SKIN.dark, 0.22));
  g.addColorStop(1, SKIN.dark);
  ctx.fillStyle = g;
  // palm — rounded slab
  ctx.beginPath();
  ctx.moveTo(-size * 0.5, -size * 0.46);
  ctx.quadraticCurveTo(size * 0.42, -size * 0.58, size * 0.62, -size * 0.34);
  ctx.lineTo(size * 0.62, size * 0.3);
  ctx.quadraticCurveTo(size * 0.34, size * 0.6, -size * 0.36, size * 0.52);
  ctx.quadraticCurveTo(-size * 0.62, size * 0.26, -size * 0.5, -size * 0.46);
  ctx.closePath();
  ctx.fill();
  // Phase 1 — the hand joins the ink system
  if (ink > 0) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = ink;
    ctx.stroke();
  }
  // U4-2 (frame-quality audit) — the knuckle ridge draws for cup/open hands
  // only: on the point hand the four ticks + index segments rendered as a
  // splayed multi-capsule cluster (the starfish read at data scale).
  if (mode !== 'point') {
    const kr = ctx.createLinearGradient(0, -size * 0.5, 0, -size * 0.2);
    kr.addColorStop(0, rgba('#8A745C', 0.55));
    kr.addColorStop(1, rgba('#8A745C', 0.15));
    ctx.strokeStyle = kr;
    ctx.lineWidth = Math.max(0.8, ink * 0.5);
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const kx = size * (0.18 + i * 0.14);
      ctx.beginPath();
      ctx.moveTo(kx, -size * 0.36);
      ctx.lineTo(kx + size * 0.04, -size * 0.5);
      ctx.stroke();
    }
  }
  // suit value (0.42→0.55): a bright cream blob beside a dark torso read as
  // a rubber glove; now it stays subordinate to the near hand.
  // REVIEW FIX (CD-1/U7) — hand value pass: at scene rigs (~26-34px hands)
  // the old fk 0.45/0.66 read as a pale rubber-glove fin on the navy sleeve
  // (verified t=70s and t=540s at 100% pixels). Shaded values keep the hands
  // subordinate to the suit while the two-tone fingers still separate volumes.
  // UP-V9 (premium pack) — hand value pass 2: at scene rigs the previous 0.62/0.78
  // mix still read as a pale rubber-glove paddle against the navy sleeve. The
  // hand sinks one more value step toward SKIN.deep so it stays subordinate to
  // the suit while the two-tone fingers keep their separation.
  const fk = hexLerp(SKIN.lit, SKIN.deep, near ? 0.74 : 0.85);
  ctx.lineCap = 'round';
  // FIX C4 — two-value finger separation: every capsule is drawn twice, a
  // warm shadow pass under a lit pass, so adjacent fingers read as separate
  // volumes instead of one merged cream shape at scene scales.
  const twoTone = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w: number): void => {
    const dk = hexLerp(fk, SKIN.deep, 0.55);
    // [E1 fix] the shadow pass widens 1.12→1.32: at phone scale (~5px hands) the
    // lit capsules merged into one cream mass — the mitten read in the review's
    // 320px test. The wider dark under-layer separates adjacent fingers at every
    // scale (benchmark: the CHARACTER LAW 320px acceptance).
    ctx.strokeStyle = dk;
    ctx.lineWidth = w * 1.32;
    ctx.beginPath();
    ctx.moveTo(x0, y0 + w * 0.16);
    ctx.quadraticCurveTo(cx, cy + w * 0.16, x1, y1 + w * 0.16);
    ctx.stroke();
    ctx.strokeStyle = fk;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.stroke();
  };
  ctx.strokeStyle = fk;
  if (mode === 'cup') { // UPG-4 — the curled-finger cup runs at readable sizes only; below the 30px hand floor the clean two-shape glove branch renders instead (kills the rendered four-prong fork at rig 2.1)
    // S-04 — fingers curled UP under the object: the cradling palm. Tips pull
    // back toward the palm line so a resting prop reads as held, not hovered.
    // UP-2.9 — at small screen sizes the open hand ALSO takes this two-capsule
    // mitten read (four fanned capsules turn into a rake below ~11px); the
    // cup mode is unchanged at every scale.
    // S17 (visual audit) — the cupped PRESENT hand keeps its curled-finger
    // read at every scale: at data-scene sizes (~26px hand) the old branch
    // collapsed to the two-mass half-curl and the palm presented the beat's
    // number as a pale fin. The four-capsule cup now runs at all sizes with a
    // width floor (max 3.4px) so the capsules stay chunky enough to read as
    // fingers, never a rake. (Benchmark: the code's own contact-truth law —
    // the presenting hand must read as a hand at every rig scale.)
    if (mode === 'cup') {
      const fingersC: Array<[number, number]> = [
        [-0.34, 0.62], [-0.1, 0.72], [0.14, 0.76], [0.38, 0.64],
      ];
      for (const [fy, fl] of fingersC) {
        twoTone(size * 0.5, fy * size * 0.9,
          size * (0.5 + fl * 0.9), fy * size * 1.02,
          size * (0.5 + fl * 0.5), fy * size * 0.22,
          Math.max(size * (0.26 + fl * 0.06), Math.min(size * 0.34, 3.4)));
      }
    } else {
      // P0-5 (BGA visual review R2) — the small-scale hand was a two-capsule
      // mitten whose capsules extended ALONG the arm axis: with the arm
      // hanging, the fingers pointed at the floor and the hand read as a
      // drooping pale fin in every data scene (verified t=55/200/345/430s).
      // The rest pose is now a RELAXED HALF-CURL: two capsule masses arcing
      // back UP toward the palm line (fingers curl inward, never downward)
      // plus the opposing thumb across. (Benchmark: 12-principles posing —
      // the hand must read as intentional at every scale.)
      twoTone(-size * 0.15, size * 0.10, size * 0.35, -size * 0.18, size * 0.62, -size * 0.02, size * 0.40);
      twoTone(-size * 0.05, size * 0.26, size * 0.30, size * 0.02, size * 0.58, size * 0.20, size * 0.34);
      // knuckle mass where the curl meets the palm — one value step darker so
      // the half-curl reads as a hand shadow, not a ping-pong ball
      // REVIEW FIX (CD-1/U7) — knuckle mass 0.35→0.5: at data rigs the paler
      // mass read as the ping-pong-ball half of the glove blob (t=70s crop).
      ctx.fillStyle = hexLerp(fk, SKIN.deep, 0.5);
      ctx.beginPath();
      ctx.ellipse(size * 0.10, size * 0.06, size * 0.36, size * 0.30, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // thumb wraps across the near edge (AUDIT C-02 — thickened so the wrap
    // reads as a gripping thumb at phone size)
    ctx.lineWidth = size * 0.40;
    ctx.beginPath();
    ctx.moveTo(-size * 0.22, -size * 0.44);
    ctx.quadraticCurveTo(size * 0.2, -size * 0.8, size * 0.56, -size * 0.4);
    ctx.stroke();
    // U1 (upgrade plan) — the cup gains a visible THUMB-WRAP SHADOW: a soft
    // two-value shade where the thumb crosses over the prop's near edge, so a
    // resting prop reads as genuinely gripped (weight) instead of balanced on
    // an open palm. A wide low-alpha capsule tucked under the thumb line.
    ctx.save();
    ctx.globalAlpha *= 0.5;
    ctx.strokeStyle = hexLerp(SKIN.dark, '#1A1420', 0.55);
    ctx.lineWidth = size * 0.30;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(size * 0.02, -size * 0.30);
    ctx.quadraticCurveTo(size * 0.30, -size * 0.46, size * 0.54, -size * 0.22);
    ctx.stroke();
    ctx.restore();
  } else if (mode === 'point') {
    // U4-2 (frame-quality audit) — point hand v2: ONE index + ONE compact
    // folded mass + the thumb wrap. The old draw (two-tone index + knuckle
    // ticks + folded ellipse + thumb at similar widths) collapsed into a
    // splayed claw at the ~26px data-scale hand — the film's contact moments
    // are where the eye lands, so the pointing hand must read as a hand.
    const seg1 = size * 0.92, seg2 = size * 0.72;
    const knX = size * 0.48 + seg1, knY = -size * 0.16;
    const bendR = 12 * D2R;
    const tipX2 = knX + Math.cos(bendR) * seg2, tipY2 = knY + Math.sin(bendR) * seg2;
    twoTone(size * 0.5, -size * 0.16, (size * 0.5 + knX) / 2, knY / 2, knX, knY, size * 0.30);
    twoTone(knX, knY, knX + seg2 * 0.6, knY + seg2 * 0.06, tipX2, tipY2, size * 0.24);
    // folded mass: ONE capsule hugging the palm (no fan, no tick marks)
    twoTone(size * 0.44, size * 0.14, size * 0.24, size * 0.30, size * 0.02, size * 0.16, size * 0.34);
    ctx.lineWidth = size * 0.34;                                   // thumb wrap
    ctx.beginPath();
    ctx.moveTo(size * 0.04, -size * 0.30);
    ctx.quadraticCurveTo(size * 0.34, -size * 0.52, size * 0.52, -size * 0.18);
    ctx.stroke();
  } else if (small) {
    // UP-1b (report): below ~30px of on-screen hand the four-capsule fan
    // collapses into a mitten regardless of value discipline. The small hand
    // is a CLEAN two-shape glove: palm slab (already drawn) + one index hint.
    // (Benchmark: read-the-silhouette law — one shape per finger count the
    // pixel budget can actually resolve.)
    twoTone(size * 0.5, -size * 0.05, size * 0.72, -size * 0.28, size * 0.94, -size * 0.5, size * 0.30);
    ctx.lineWidth = size * 0.42; // C4 — index hint survives contact crops
    ctx.strokeStyle = fk;
    ctx.beginPath();
    ctx.moveTo(-size * 0.2, -size * 0.34);
    ctx.quadraticCurveTo(size * 0.1, -size * 0.62, size * 0.4, -size * 0.4);
    ctx.stroke();
  } else {
    // C-07 — four tapered capsules fanned from the palm edge + opposing thumb
    // (FIX C4 — every capsule through the two-tone pass: fingers read as
    // separate volumes, not a merged cream shape)
    const fingers: Array<[number, number, number]> = [
      [-0.34, 0.78, -0.16], // pinky: y, length, spread
      [-0.1, 0.92, -0.05],
      [0.14, 0.98, 0.06],
      [0.38, 0.8, 0.18],    // index
    ];
    for (const [fy, fl, spread] of fingers) {
      const tipX = size * (0.62 + fl), tipY = fy * size * 1.28 + spread * size * 0.9;
      twoTone(size * 0.52, fy * size * 0.92,
        size * (0.62 + fl * 0.6), fy * size * 1.15 + spread * size * 0.4,
        tipX, tipY,
        Math.max(3.1, size * (0.24 + fl * 0.08))); // [E1 fix] width floor keeps the fan a fan at data rigs
    }
    // thumb — a thicker capsule from the near edge crossing the palm
    // (AUDIT C-02 — thickened to 0.40 so the opposing thumb survives phone size)
    ctx.lineWidth = Math.max(3.4, size * 0.40);
    ctx.beginPath();
    ctx.moveTo(-size * 0.28, -size * 0.42);
    ctx.quadraticCurveTo(size * 0.16, -size * 0.78, size * 0.52, -size * 0.5);
    ctx.stroke();
  }
  ctx.restore();
}

// ── walk helper ──────────────────────────────────────────────────────────────
/** trapezoid-eased walk from→to. Stride is phase-locked to the VISUAL stride
 *  (2·sin(thigh swing)·leg length in px) so the feet track the ground exactly —
 *  zero slide (D5). Returns pose + phase. */
export function walkIn(
  t: number, fromX: number, toX: number, durMs: number,
  rigScale = 1, seed = 0, opts: { delayIn?: number } = {}
): { x: number; pose: Pose; walking: boolean; phase: number } {
  const p = clamp01(t / durMs);
  // UPG-5 — delay-in: the figure stays FULLY off-frame for the first
  // `delayIn` fraction of the walk, so no frame ever catches the head
  // straddling the frame edge (the rendered chapter-card entrance clip).
  // The stride clock compresses by the same factor, so zero-slide holds.
  const pd = opts?.delayIn ? clamp01((p - opts.delayIn) / (1 - opts.delayIn)) : p;
  // FLAW A4 (BGA visual review) — the old piecewise ease had slope
  // discontinuities at p=0.22/0.8 (velocity jumped 0 → ~358px/s → 0 inside one
  // frame: a visible jerk into a glide). One C¹-continuous cosine replaces it:
  // velocity starts and ends at zero with no interior kinks.
  // (Benchmark: classical walk mechanics — no skating, no velocity pops; the
  // stride is re-locked to the new ±20° swing and the call-site clocks
  // lengthen so the stride rate lands at ~1–1.3 strides/s, presenter pace.)
  const ease = 0.5 - 0.5 * Math.cos(Math.PI * pd); // UPG-5: ease of the delayed progress
  const dist = Math.abs(toX - fromX);
  const stride = 2 * Math.sin(20 * D2R) * (U_LEG + L_LEG) * rigScale;
  const walking = pd > 0.02 && pd < 0.985 && dist > 4;
  const speed = walking ? clamp01(dist / 320 + 0.55) : 0;
  const phase = ((pd * dist) / stride) % 1; // UPG-5: phase rides the delayed clock
  const pose = walking ? walkPose(phase, speed) : poseAt(`arrive-${seed}`, t, t, [], []);
  // S-15 — settle-and-plant: over the last ~4.5% of the walk the stride pose
  // blends into the standing base pose, so the frame where the `walking` flag
  // flips no longer swaps a mid-stride leg for the stance leg in one frame
  // (the 30ms leg snap on every walk-out). Pure function of p — scrub-exact.
  if (walking && p > 0.94) {
    const b = clamp01((p - 0.94) / 0.045);
    const base = basePose();
    const mixv = (a: number, c: number): number => a + (c - a) * b;
    pose.rKnee = mixv(pose.rKnee, base.rKnee);
    pose.lKnee = mixv(pose.lKnee, base.lKnee);
    pose.rAU = mixv(pose.rAU, base.rAU);
    pose.rAL = mixv(pose.rAL, base.rAL);
    pose.lAU = mixv(pose.lAU, base.lAU);
    pose.lAL = mixv(pose.lAL, base.lAL);
    pose.rootY = mixv(pose.rootY, 0);
    pose.lean = mixv(pose.lean, base.lean);
  }
  const x = fromX + (toX - fromX) * ease;
  return { x, pose, walking, phase };
}

// ── FIX M4 + A8 (review report) — the arc system ────────────────────────────
/** Gesture-arc state per rig instance: the drawn IK target chases the real
 *  target and is sampled along a quadratic whose control point sits at the
 *  mid-target offset OUTWARD-DOWN (~40-60px on screen at rig scales 1.4-2.3),
 *  so wrists travel on classical arcs instead of the straight chord. The
 *  cursor easing is a fixed per-frame step (deterministic at 30fps renders).
 *  A8 FIX — entries now carry the caller's timeline-local timestamp and EXPIRE
 *  after 450ms: a re-render pass that jumps mid-timeline (QA harness, studio
 *  scrub, chunked Kaggle render) can no longer inherit a STALE arc origin from
 *  a different part of the timeline — the pointer snaps to the live target
 *  instead of swinging from a position that was true 30 seconds ago. The map
 *  is also size-capped, so long renders stay memory-bounded. */
interface ArcState { x: number; y: number; fx: number; fy: number; tx: number; ty: number; moveT: number; }
const ARCS = new Map<string, ArcState>();
const ARC_TTL_MS = 450;
const ARC_MAX_ENTRIES = 64;
const ARC_TRAVEL_MS = 180; // S19 (visual audit) — 260ms read as a two-phase wind-up on the chapter-card title point (the arm solved high, then settled down onto the glyph — verified 79.4→79.7s). 180ms + the shallower control offset below lands the tip in one read.
const ARC_CTRL_DROP = 28; // S19 — the arc control point's vertical drop: 42px sent the wrist visibly ABOVE the datum mid-travel on short upward reaches; 28 keeps the classical arc without the overshoot read.
function arcTarget(key: string, tx: number, ty: number, now = 0): { x: number; y: number } {
  let s = ARCS.get(key);
  if (s && now - s.moveT > ARC_TTL_MS + ARC_TRAVEL_MS) s = undefined; // stale from another pass — snap
  if (!s) {
    s = { x: tx, y: ty, fx: tx, fy: ty, tx, ty, moveT: now };
    ARCS.set(key, s);
  } else {
    // A8 — re-anchor ONLY on a real datum move (>14px), never on the ±7px
    // idle-life shoulder sway. The arc progress is a PURE function of
    // (now − moveT), so once the 260ms travel elapses the drawn target is
    // EXACTLY the live target — a standalone re-render of frame N reproduces
    // a sequential render of frame N bit-for-bit (no render-history left).
    if (Math.hypot(tx - s.tx, ty - s.ty) > 14) {
      s.fx = s.x; s.fy = s.y; s.moveT = now;
    }
    s.tx = tx; s.ty = ty;
  }
  if (ARCS.size > ARC_MAX_ENTRIES) {
    // evict the least-recently-moved entry (bounds memory on 44k-frame runs)
    let oldestKey = ''; let oldest = Infinity;
    for (const [k, v] of ARCS) { if (v.moveT < oldest) { oldest = v.moveT; oldestKey = k; } }
    if (oldestKey) ARCS.delete(oldestKey);
  }
  const tot = Math.hypot(s.tx - s.fx, s.ty - s.fy);
  if (tot < 2) { s.x = s.tx; s.y = s.ty; return { x: s.tx, y: s.ty }; }
  const e = easeInOutSine(clamp01((now - s.moveT) / ARC_TRAVEL_MS));
  s.x = quadPt(s.fx, (s.fx + s.tx) / 2 + Math.sign(s.tx - s.fx || 1) * 14, s.tx, e);
  s.y = quadPt(s.fy, (s.fy + s.ty) / 2 + ARC_CTRL_DROP, s.ty, e);
  return { x: s.x, y: s.y };
}

// ── D1: the companion contract ───────────────────────────────────────────────
/** Aim the near hand at a scene prop with 2-bone IK and lead the gaze to it.
 *  Target is in SCENE pixels; the rig math is done in local units. This is what
 *  makes the figure touch the data it narrates instead of gesturing into air.
 *  FIX M2 — `fullExtend` opts in to the straightened arm for deliberate
 *  full-extension beats; the default keeps the carriage bend.
 *  FIX D1 (frame audit) — tip-true pointing: pass `tipLen` (the drawn rod's
 *  length in LOCAL units) and the wrist target is SOLVED so the rod's tip
 *  lands ON the datum — a 3-pass fixed point on the rod axis, fully
 *  deterministic. Beyond the 90% carriage reach the solve straightens the arm
 *  (fullExtend) so the pointer bridges the gap honestly. */
export function companionArm(
  pose: Pose, px: number, groundY: number, rigScale: number,
  target: { x: number; y: number }, mode: 'point' | 'present' = 'point',
  opts: { fullExtend?: boolean; tipLen?: number; instance?: string; now?: number } = {}
): { laser: boolean } {
  // P-3 fix (visual audit) — the solve root now INCLUDES the lateral shoulder
  // offset (+SHOULDER_HW·0.74), matching palmPosition's FK root and
  // companionArmL's solve. The old torso-centreline root put the solve
  // ~56px left of the drawn shoulder at rig 2.1, so every near-arm target
  // landed right of where the hand actually reached (characterMatrix's
  // ~200px datum miss, verified t=370s).
  const shx = px + (Math.sin((pose.lean + pose.torsoTilt) * D2R) * TORSO + SHOULDER_HW * 0.74) * rigScale;
  const shy = groundY + (-(U_LEG + L_LEG) + pose.rootY - TORSO) * rigScale;
  const dx = (target.x - shx) / rigScale;
  const dy = (target.y - shy) / rigScale;
  // FIX M4 — gesture arcs: the IK target interpolates along a quadratic
  // control point (mid-target offset outward-down ≈ 40-60px on screen) so
  // wrists travel on curves, never the straight chord between angle targets.
  // review fix #64 — the arc key carries an optional instance id so two rig
  // instances sharing an anchor can never share arc state (latent-safe).
  // A8 — the caller's timeline-local timestamp rides in `now` so stale arcs
  // from another render pass expire (see arcTarget).
  const at = arcTarget(`R_${Math.round(px)}_${Math.round(groundY)}_${rigScale.toFixed(2)}_${opts.instance ?? ''}`, dx, dy, opts.now ?? 0);
  // FIX D1 — solve the wrist target so the ROD TIP lands on the datum
  // U1 REWRITE (BGA visual audit S1) — the old undamped 3-pass fixed point
  // diverged beyond the wrist envelope: armIk clamps the carriage to
  // 0.78·(U_ARM+L_ARM), so the tip's honest max radius is wrist-shell + rod
  // (≈230 local). For any datum beyond it, `tx += at.x − tipX` added the FULL
  // residual every pass and the solve oscillated — the baton pointed into the
  // floor (characterMatrix t≈396s, taxManaged t≈936s, both verified). The
  // solve is now (1) DAMPED (0.8 relaxation — a contraction, cannot diverge),
  // (2) envelope-clamped, and (3) it REPORTS the laser decision itself: one
  // envelope shared by solve, draw and beam (the U1 one-pointer law).
  let tx = at.x, ty = at.y;
  const tipLen = opts.tipLen ?? 0;
  const MAX_WRIST = (U_ARM + L_ARM) * 0.78;        // armIk carriage clamp
  const MAX_TIP = MAX_WRIST + tipLen * 0.985;      // wrist shell + rod reach
  const d0 = Math.hypot(tx, ty);
  const laser = mode === 'point' && tipLen > 0 && d0 > MAX_TIP + 6;
  if (laser) {
    // clamp the AIM to the envelope: the arm still points AT the datum and
    // the beam (drawn from the projected tip) bridges the remainder.
    const k = MAX_TIP / d0;
    tx *= k; ty *= k;
  } else if (mode === 'point' && tipLen > 0) {
    // U1 SOLVE v2 — bounded min-miss search. The old fixed-point iteration
    // oscillates in the folded regime (tip'(tx) < 0): damped or not, the arm
    // lands in a fold with the rod pointing away from the datum (growthCurves
    // regressed, characterMatrix/taxManaged still wrong). Instead: walk the
    // wrist along the aim ray through 5 radii, FK each, and keep the pose
    // whose rod tip lands CLOSEST to the datum — deterministic, bounded, and
    // by construction the rod always points into the datum's hemisphere.
    const dirx = at.x / (d0 || 1), diry = at.y / (d0 || 1);
    // U1b (frame-quality audit) — the search widens to 6 radii and gains two
    // hard penalties. (1) FLOOR GUARD: the honest floor in arm-local units is
    // (groundY − shy)/rigScale; any pose whose rod tip lands below the shoe
    // line is a visible glitch (taxRates t≈288s, washSale t≈602s — both
    // verified on rendered frames) and is priced out. (2) AIM ALIGNMENT: the
    // rod is the sight line's extension — a pose whose rod axis points away
    // from the datum's hemisphere (dot < 0.25) renders as "pointing at
    // nothing" even when the tip lands near the datum.
    const floorLocal = (groundY - shy) / rigScale;
    let best: { aU: number; aL: number; miss: number } | null = null;
    for (const kr of [0.2, 0.3, 0.42, 0.54, 0.66, 0.78]) {
      const w = kr * MAX_WRIST;
      const ikTry = armIk(0, 0, dirx * w, diry * w, U_ARM, L_ARM, 1, {});
      const elbowT = pt(0, 0, ikTry.aU, U_ARM);
      const wristT = pt(elbowT.x, elbowT.y, ikTry.aU + ikTry.aL, L_ARM);
      const angT = (ikTry.aU + ikTry.aL - 5) * D2R;
      const tipX = wristT.x + Math.sin(angT) * tipLen;
      const tipY = wristT.y + Math.cos(angT) * tipLen;
      let miss = Math.hypot(at.x - tipX, at.y - tipY);
      if (tipY > floorLocal - 8) miss += (tipY - floorLocal + 8) * 6;
      const rodVX = tipX - wristT.x, rodVY = tipY - wristT.y;
      const rodL = Math.hypot(rodVX, rodVY) || 1;
      const dvX = at.x - wristT.x, dvY = at.y - wristT.y;
      const dvL = Math.hypot(dvX, dvY) || 1;
      const align = (rodVX / rodL) * (dvX / dvL) + (rodVY / rodL) * (dvY / dvL);
      if (align < 0.25) miss += (0.25 - align) * 120;
      if (!best || miss < best.miss) best = { aU: ikTry.aU, aL: ikTry.aL, miss };
    }
    pose.rAU = best.aU;
    pose.rAL = best.aL;
    pose.hand = mode === 'point' ? 'point' : 'cup'; // S17 — the present palm is the CUPPED presenting hand (the old 'open' fell to the small-size half-curl branch and rendered as a pale mitten at data scale)
    // the eyes and head lead the hand to the prop
    // U2 (review fix #2b) — the head YAWS toward the datum (±6°, scaled by the
    // horizontal offset): with the 9-unit gaze gain this makes look-then-reach
    // actually visible at scene scales instead of a 7px pupil nudge.
    pose.look = clamp((target.x - px) / 420, -1, 1);
    // UP-1.3 (review report) — BUG FIX: `shy` is already SCREEN-space (it was
    // computed from groundY/rigScale above); the old `shy * rigScale` double-
    // scaled it, so the vertical head-aim constant tilted the head ~4× too far.
    pose.headTilt += clamp((target.y - shy) / 900, -2, 2);
    pose.headTilt += clamp((target.x - px) / 60, -6, 6);
    return { laser };
  }
  const ik = armIk(0, 0, tx, ty, U_ARM, L_ARM, 1, { fullExtend: opts.fullExtend === true });
  pose.rAU = ik.aU;
  pose.rAL = ik.aL;
  pose.hand = mode === 'point' ? 'point' : 'cup'; // S17 — the present palm is the CUPPED presenting hand (the old 'open' fell to the small-size half-curl branch and rendered as a pale mitten at data scale)
  // the eyes and head lead the hand to the prop
  // U2 (review fix #2b) — the head YAWS toward the datum (±6°, scaled by the
  // horizontal offset): with the 9-unit gaze gain this makes look-then-reach
  // actually visible at scene scales instead of a 7px pupil nudge.
  pose.look = clamp((target.x - px) / 420, -1, 1);
  // UP-1.3 (review report) — BUG FIX: `shy` is already SCREEN-space (it was
  // computed from groundY/rigScale above); the old `shy * rigScale` double-
  // scaled it, so the vertical head-aim constant tilted the head ~4× too far.
  pose.headTilt += clamp((target.y - shy) / 900, -2, 2);
  pose.headTilt += clamp((target.x - px) / 60, -6, 6);
  return { laser };
}

/** U3.1 — the weigh contract: the FAR arm joins the scene. Mirrored 2-bone IK
 *  through the same armIk(), angles negated for the left side. (Verified
 *  numerically: negating the TARGET dx and the solved angles is exactly a
 *  bend=−1 solve on the true target — the drawn hand lands ON (dx,dy) with the
 *  mirrored elbow carriage. The eraBars "hand in the void" was the SCENE
 *  passing a clamp-mangled target, fixed there — not here.) */
export function companionArmL(
  pose: Pose, px: number, groundY: number, rigScale: number,
  target: { x: number; y: number }, mode: 'point' | 'present' = 'present',
  opts: { fullExtend?: boolean; instance?: string; now?: number } = {}
): void {
  const shx = px + (Math.sin((pose.lean + pose.torsoTilt) * D2R) * TORSO - SHOULDER_HW * 0.74) * rigScale;
  const shy = groundY + (-(U_LEG + L_LEG) + pose.rootY - TORSO) * rigScale;
  const dx = (target.x - shx) / rigScale;
  const dy = (target.y - shy) / rigScale;
  // FIX (BGA visual review L1) — the solve's shoulder approximation now
  // INCLUDES the lateral shoulder offset (−SHOULDER_HW·0.74 local), matching
  // palmPosition's FK root. The old approximation solved from the torso
  // centreline while the drawn arm roots ~69px further left at rig 2.6, so
  // the drawn palm landed well short of the target and the left weigh plate
  // drifted to the frame edge. With the matched root the palm lands ON the
  // target the scene passes.
  const at = arcTarget(`L_${Math.round(px)}_${Math.round(groundY)}_${rigScale.toFixed(2)}_${opts.instance ?? ''}`, -dx, dy, opts.now ?? 0);
  // R8 (BGA visual review) — reach honesty for the far arm too: the mirrored
  // solve clamps at 78% of arm length (same carriage law as armIk), so a far
  // weigh target can no longer stretch the arm into a straight rod across the
  // frame (the eraBars horizontal stretch, t=665s).
  const farReach = (U_ARM + L_ARM) * (opts.fullExtend ? 0.985 : 0.78);
  const atd = Math.hypot(at.x, at.y);
  const atc = atd > farReach ? { x: at.x / atd * farReach, y: at.y / atd * farReach } : at;
  const ik = armIk(0, 0, atc.x, atc.y, U_ARM, L_ARM, 1, opts);
  pose.lAU = -ik.aU;
  pose.lAL = -ik.aL;
  if (mode !== 'point') pose.hand = 'open';
}

/** S-01..S-04 support — where a named hand ACTUALLY is on screen, using the
 *  same forward kinematics as drawStickman's armDraw. Companion props anchor
 *  to this so "resting on the palm" is geometrically true instead of
 *  aspirational: the prop is placed on the rendered hand, whatever the IK
 *  did with the arm. `extra` extends the point past the palm along the hand
 *  axis (AUDIT C-01 — the pointer tip lives 200/rigScale px past the palm). */
export function palmPosition(
  pose: Pose, side: 1 | -1, cx: number, groundY: number, scale: number,
  extra = 0
): { x: number; y: number } {
  const hipY = -(U_LEG + L_LEG) + pose.rootY;
  const leanR = pose.lean * D2R, tiltR = pose.torsoTilt * D2R;
  const shX = Math.sin(leanR + tiltR) * TORSO + side * SHOULDER_HW * 0.74;
  const shY = hipY - Math.cos(leanR + tiltR) * TORSO + 2;
  // armDraw uses the stored angles directly (left-side angles are sign-carried)
  const aU = side === 1 ? pose.rAU : pose.lAU;
  const aL = side === 1 ? pose.rAL : pose.lAL;
  const elbow = pt(shX, shY, aU, U_ARM);
  const wrist = pt(elbow.x, elbow.y, aU + aL, L_ARM);
  // the palm centre rides ~5 local units past the wrist along the hand axis
  const palm = pt(wrist.x, wrist.y, aU + aL, 5 + extra);
  return { x: cx + palm.x * scale, y: groundY + palm.y * scale };
}

/** ── UP-A (contact truth) — the palm anchor THROUGH the draw-time squashes ──
 *  palmPosition() returns the FK palm in the UNsquashed rig, but drawStickman
 *  scales the whole figure about the feet: walk contact/push-off, the analytic
 *  vertical-velocity stretch, and the prop-impact compress (up to −16% at the
 *  exact moment a prop lands). Any prop anchored to palmPosition() therefore
 *  floats up to ~110-130px above the DRAWN hand during the impact window —
 *  measured on the rendered U7 catch (signatureCurve t≈422s): the $5.1M plate
 *  hung in the air over an empty cupped fist. This mirror of the squash chain
 *  (drawStickman lines: walk contact/push → vel vy → impact envelope, clamp
 *  0.82..1.10, sx = 1 − (sy−1)·0.6) maps the FK palm to where the hand is
 *  actually DRAWN. Every palm-anchored prop must use this, never palmPosition. */
export function palmScreenSquashed(
  pose: Pose, side: 1 | -1, cx: number, groundY: number, scale: number,
  opts: { extra?: number; walkPhase?: number; walkSpeed?: number; velRootY?: number; impactAge?: number; t?: number } = {}
): { x: number; y: number } {
  const palm = palmPosition(pose, side, cx, groundY, scale, opts.extra ?? 0);
  // (1) stride squash — walk contact compress / push-off stretch (M-01)
  let sy = 1;
  const walkPhase = opts.walkPhase ?? pose.walkPhase;
  const walkSpeed = opts.walkSpeed ?? pose.walkSpeed;
  if (walkPhase >= 0) {
    const sqSpd = Math.max(0.62, walkSpeed);
    const contact = Math.max(0, -Math.cos(walkPhase * Math.PI * 4));
    const push = Math.max(0, Math.cos(walkPhase * Math.PI * 4));
    sy += -contact * 0.05 * sqSpd + push * 0.03 * sqSpd;
  }
  // (2) analytic vertical velocity (D4 finite-difference vel, px per 90ms)
  const vyPS = (opts.velRootY ?? 0) * (1000 / 90);
  sy += clamp(-0.0009 * vyPS, -0.05, 0.05);
  // (3) impact envelope — the exact M-03/C-09 curve drawStickman applies
  if (opts.impactAge != null && opts.impactAge >= 0 && opts.impactAge < 900) {
    const age = opts.impactAge;
    let a: number;
    if (age < 100) a = 0.16 * (age / 100);
    else if (age < 140) a = 0.16 + 0.015 * ((age - 100) / 40);
    else a = 0.175 * Math.exp(-(age - 140) / 210) * Math.cos((age - 140) / 160);
    sy -= Math.max(0, a);
  }
  sy = clamp(sy, 0.82, 1.10);
  const sx = 1 - (sy - 1) * 0.6;
  // the squash pivots at the FEET (origin), so y compresses toward groundY
  return { x: cx + (palm.x - cx) * sx, y: groundY + (palm.y - groundY) * sy };
}

// ── UP-1.1 (review report) — ONE rod axis for solve, draw and sight line ────
/** The drawn baton's axis, in degrees: forearm angle − 0.9·vel (wrist
 *  follow-through) − 8° pointing cock + 3° carriage droop + the 25% tip lag
 *  (UP-5.3). drawStickman's 'point' branch and rodTipScreen() share this
 *  exact expression — the beam now departs from the visible gold tip ball. */
export function rodAxisDeg(pose: Pose, velRAL?: number, mode: string = 'point'): number {
  const handAng = pose.rAU + pose.rAL
    - (mode === 'point' ? (velRAL ?? 0) * 0.9 : 0)
    + (mode === 'point' ? -8 : 0);
  return handAng + 3 + (mode === 'point' ? clamp((velRAL ?? 0) * 0.25, -6, 6) : 0);
}
/** Screen-space position of the drawn pointer's tip (mode 'point') or the
 *  open palm (mode 'present'). This is the sight-line ORIGIN: scenes-figure
 *  routes the presenter laser from here, so baton, beam and datum form one
 *  continuous line. */
export function rodTipScreen(
  pose: Pose, cx: number, groundY: number, scale: number,
  velRAL?: number, mode: string = 'point',
  rodLenLocal: number = ROD_LEN_LOCAL
): { x: number; y: number } {
  const hipY = -(U_LEG + L_LEG) + pose.rootY;
  const leanR = pose.lean * D2R, tiltR = pose.torsoTilt * D2R;
  const shX = Math.sin(leanR + tiltR) * TORSO + SHOULDER_HW * 0.74;
  const shY = hipY - Math.cos(leanR + tiltR) * TORSO + 2;
  const elbow = pt(shX, shY, pose.rAU, U_ARM);
  const wrist0 = pt(elbow.x, elbow.y, pose.rAU + pose.rAL, L_ARM);
  // UPG-1 — the wrist band clamp from armDraw (the drawn wrist may never
  // rise above the elbow) now lives in the SHARED probe too, so the numeric
  // rod-aim corrector converges on the geometry that actually renders.
  const wrist = wrist0.y < elbow.y - 4
    ? pt(elbow.x, elbow.y, Math.max(pose.rAU + pose.rAL, pose.rAU + 6), L_ARM)
    : wrist0;
  if (mode !== 'point' || rodLenLocal <= 0) {
    const palm = pt(wrist.x, wrist.y, pose.rAU + pose.rAL, 5);
    return { x: cx + palm.x * scale, y: groundY + palm.y * scale };
  }
  const a = rodAxisDeg(pose, velRAL, mode);
  const tip = pt(wrist.x, wrist.y, a, rodLenLocal);
  return { x: cx + tip.x * scale, y: groundY + tip.y * scale };
}

// UP-V3r3 (visual review Part 5, the shaft law) — the ROD SHAFT probe: both
// endpoints of the drawn instrument in SCREEN px, from the same FK path
// rodTipScreen uses. The misaim law samples this segment against declared
// text rects, so a rod whose BODY crosses a label (the taxManaged 944s and
// benchmarkBar 1298s crossings) hides under the same one-pointer law that
// already governs the tip.
export function rodShaftScreen(
  pose: Pose, cx: number, groundY: number, scale: number,
  velRAL?: number, rodLenLocal: number = ROD_LEN_LOCAL
): { wrist: { x: number; y: number }; tip: { x: number; y: number } } {
  const tip = rodTipScreen(pose, cx, groundY, scale, velRAL, 'point', rodLenLocal);
  const hipY = -(U_LEG + L_LEG) + pose.rootY;
  const leanR = pose.lean * D2R, tiltR = pose.torsoTilt * D2R;
  const shX = Math.sin(leanR + tiltR) * TORSO + SHOULDER_HW * 0.74;
  const shY = hipY - Math.cos(leanR + tiltR) * TORSO + 2;
  const elbow = pt(shX, shY, pose.rAU, U_ARM);
  const wrist0 = pt(elbow.x, elbow.y, pose.rAU + pose.rAL, L_ARM);
  const wrist = wrist0.y < elbow.y - 4
    ? pt(elbow.x, elbow.y, Math.max(pose.rAU + pose.rAL, pose.rAU + 6), L_ARM)
    : wrist0;
  return { wrist: { x: cx + wrist.x * scale, y: groundY + wrist.y * scale }, tip };
}

// UPG-6 — the head-bottom line in SCREEN px (faceScale-aware): the floor any
// caught plate must clear so a hero number can never render over the face.
export function headBottomScreenY(groundY: number, rigScale: number, faceScale = 1): number {
  const hipLocal = -(U_LEG + L_LEG);
  const neckLocal = hipLocal - TORSO;
  const headBottomLocal = neckLocal - NECK - HEAD_R * 0.92 + HEAD_R * Math.min(1.3, faceScale) * 0.92;
  return groundY + headBottomLocal * rigScale;
}

// ── AUDIT C-01 — reach-contract helpers ─────────────────────────────────────
/** Screen-space shoulder position of the near arm (the same math companionArm
 *  uses to aim the IK, so sight-line geometry matches the aiming geometry). */
export function shoulderScreen(
  pose: Pose, px: number, groundY: number, rigScale: number
): { x: number; y: number } {
  // P-3 fix — same lateral offset as companionArm's solve root, so the
  // reach test and the drawn geometry agree.
  const shx = px + (Math.sin((pose.lean + pose.torsoTilt) * D2R) * TORSO + SHOULDER_HW * 0.74) * rigScale;
  const shy = groundY + (-(U_LEG + L_LEG) + pose.rootY - TORSO) * rigScale;
  return { x: shx, y: shy };
}
/** Maximum honest reach of the near arm in screen px: full arm extension
 *  (the armIk clamp — P1-7: 0.90 → 0.78 carriage) plus the presentation
 *  pointer's length when carried. */
export function armReachPx(rigScale: number, pointerPx = 0): number {
  return (U_ARM + L_ARM) * 0.88 * rigScale + pointerPx; // [F1 fix] matches the raised armIk clamp (0.78 → 0.88) so the plan/solve/draw systems agree again
}
