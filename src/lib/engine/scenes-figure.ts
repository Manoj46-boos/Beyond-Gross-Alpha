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
import { poseAt, drawStickman, applyMood, companionArm, companionArmL, rodTipScreen, shoulderScreen, armReachPx, walkIn, ROD_LEN_LOCAL, type Pose } from './stickman';
import { PALETTE, rgba, tagGraphic } from './theme';
import { clamp01, clamp, easeOutCubic } from './easing';

export interface FigureOpts {
  /** focal target per playing sentence (screen coords); null = idle stance */
  focal: (sentenceIdx: number) => { x: number; y: number } | null;
  mode?: 'point' | 'present';
  /** both arms join — the weigh gesture across two neighbouring elements */
  weigh?: boolean;
  /** duck: arms pulled in, weight drops, lean away (the SEC-stamp beat) */
  avoid?: boolean;
  /** M-03 — impact time (group ms): the body compresses + recoils */
  impactT?: number;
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
}

/** UP-1.5 — 2-segment beam router: hop OVER a declared obstacle (waypoint
 *  26px above its top edge) instead of crossing the text it protects. */
function beamWaypoints(
  tip: { x: number; y: number }, datum: { x: number; y: number },
  obs: Array<{ x: number; y: number; w: number; h: number }> = []
): Array<{ x: number; y: number }> {
  for (const o of obs) {
    const xHit = Math.max(tip.x, datum.x) >= o.x && Math.min(tip.x, datum.x) <= o.x + o.w;
    const yHit = Math.max(tip.y, datum.y) >= o.y && Math.min(tip.y, datum.y) <= o.y + o.h;
    if (xHit && yHit) {
      return [tip, { x: (tip.x + datum.x) / 2, y: o.y - 26 }, datum];
    }
  }
  return [tip, datum];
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
  // U1 — small adjustments stay a ≤56px stance shift; a far datum (>220px
  // beyond reach) sends the figure on a bounded WALK (≤260px) instead.
  const shift = Math.min(shortfall * 0.5, shortfall > 220 ? 260 : 56);
  return Math.min(Math.max(base + dirX * shift, W * 0.06), W * 0.16);
}

export function dataSceneFigure(g: SceneCtx, rigScale: number, opts: FigureOpts): void {
  const { ctx, W, H, t, speaking, wordTimes, wordTexts, sentenceId, prevSentenceId, sentenceT, sentenceIdx } = g;
  const groundY = H * 0.885;
  const basePx = W * 0.108;
  const sid = sentenceId ?? `data-${g.chapterIdx}`;
  // AUDIT R-04 — script-level gestures: beat.gestures[sentenceIdx] (script-data)
  // overrides the sentenceHash pick inside poseAt, so the body tracks MEANING
  // on the key sentences instead of decorating them at random.
  const scripted = opts.gesture ?? g.beat.gestures?.[sentenceIdx ?? -1];
  const pose = poseAt(sid, sentenceT ?? t, t, speaking ? wordTimes : [], speaking ? wordTexts : [], prevSentenceId, scripted);
  applyMood(pose, opts.mood ?? 'calm', t, g.chapterIdx);

  const si = sentenceIdx ?? 0;
  const focal = opts.focal(si);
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

  // U1 — stance resolution + bounded walk. Pure function of (sentenceT, focal):
  // the figure stands at the previous sentence's spot, then (when the new datum
  // sits far beyond reach) walks to the new spot over the first 700ms of the
  // sentence with a real stride pose — no sliding sprites.
  let px = basePx;
  let walking: ReturnType<typeof walkIn> | null = null;
  if (!opts.avoid) {
    const pxPrev = planStandPx(prevFocal, basePx, W, groundY, rigScale, pointerPx);
    const pxNew = planStandPx(focal, basePx, W, groundY, rigScale, pointerPx);
    if (focal && Math.abs(pxNew - pxPrev) > 56 && sentenceT != null && sentenceT < 700) {
      walking = walkIn(sentenceT, pxPrev, pxNew, 700, rigScale, 5);
      px = walking.x;
    } else if (focal) {
      px = pxNew;
    } else {
      px = pxPrev;
    }
  }

  if (opts.avoid) {
    // review fix #37 — the duck now READS: arms in, weight drops (rootY +6
    // local ≈ 11px), and the whole stance shifts 26px away from the incoming
    // stamp — a body event, not a 12° lean nobody can see.
    pose.lean -= 2.6; pose.torsoTilt -= 1.6; pose.rAU -= 12; pose.lAU += 10;
    pose.rootY += 6;
    px = Math.max(W * 0.06, px - 26);
  } else if (focal && !walking) {
    // Law 3 — the eyes saccade to the datum at sentence onset (the head tilt
    // rides the same lead via vel's head-lag channel)
    const lookTgt = clamp((focal.x - px) / 520, -1, 1);
    pose.look = pose.look + (lookTgt - pose.look) * easeOutCubic(clamp01((sentenceT ?? t) / 80));
    // A8 — the arc chase now carries the scene-group timestamp so stale arc
    // state from another render pass expires (deterministic re-renders)
    companionArm(pose, px, groundY, rigScale, armFocal, opts.mode ?? 'point', { tipLen: tipLenLocal, instance: `d${g.chapterIdx}`, now: t });
    if (opts.weigh) {
      // UP-1.4 / A3 (review report) — the far palm presents the NEIGHBOURING
      // element at a clean target (90px under its cap), never a clamp-mangled
      // point on the far side of the body: the companionArmL solve lands the
      // hand ON the given target, so the scene's job is to pass a real one.
      const next = opts.focal(si + 1) ?? focal;
      companionArmL(pose, px, groundY, rigScale, { x: next.x, y: next.y + 90 }, 'present', { instance: `d${g.chapterIdx}`, now: t });
    }
  }

  // D4 — finite-difference velocities drive head lag / tie / wrists
  const posePrev: Pose = poseAt(sid, sentenceT ?? t, t - 90, speaking ? wordTimes : [], speaking ? wordTexts : [], prevSentenceId);
  const vel = {
    lean: pose.lean - posePrev.lean,
    rootY: pose.rootY - posePrev.rootY,
    rAL: pose.rAL - (walking ? walking.pose.rAL : posePrev.rAL),
    rAU: pose.rAU - (walking ? walking.pose.rAU : posePrev.rAU),
  };

  // Phase 2.3 law (report §6.4) — the figure owns the left margin and may
  // slightly overlap a scene's label column: overlap creates depth. The draw
  // is tagged OWNED so the QA text gate reads figure/label proximity as the
  // designed layering it is (the same law class as the landing ring).
  tagGraphic('figure', () => drawStickman(ctx, px, groundY, rigScale, t, {
    pose: walking ? walking.pose : pose,
    faceScale: 1.5, // C-02 — same mobile face floor as the host scenes
    reflection: true,
    rimBoost: 0.05,
    vel,
    impactT: opts.impactNear ? opts.impactNear(px) : opts.impactT,
  }, opts.seed ?? 11));

  // U1 — the presenter laser: when the focal lies beyond arm + pointer, the
  // bridge is a DARK-CASED gold beam (5px casing under a 2.4px gold core at
  // 0.95 speaking alpha — it survives the glow curves it crosses), ending 14px
  // short of the datum where a pulsing ring + gold dot LAND ON the data. The
  // old 2px gradient at 0.15→0.62 read as a stray chart hairline and emerged
  // from behind the baton (rod-length mismatch — both fixed here).
  if (armFocal && !opts.avoid && !walking) {
    const sh = shoulderScreen(pose, px, groundY, rigScale);
    const reach = armReachPx(rigScale, pointerPx);
    const dist = Math.hypot(armFocal.x - sh.x, armFocal.y - sh.y);
    if (dist > reach) {
      // UP-1.1/UP-1.2 (review report) — the beam departs from the DRAWN tip:
      // rodTipScreen shares drawStickman's exact rod axis (wrist cock + vel
      // follow-through + droop), so baton, beam and datum are one line. In
      // 'present' mode the origin is the palm (rodTipScreen returns it).
      const tip = rodTipScreen(
        pose, px, groundY, rigScale, vel.rAL,
        opts.mode === 'present' ? 'present' : 'point',
        opts.mode === 'present' ? 0 : ROD_LEN_LOCAL,
      );
      const a = clamp01((sentenceT ?? 0) / 160) * (speaking ? 0.95 : 0.5);
      if (a > 0.02) {
        const pts = beamWaypoints(tip, armFocal, opts.beamObstacles);
        const endX = armFocal.x, endY = armFocal.y;
        ctx.save();
        ctx.lineCap = 'round';
        const drawSeg = (from: { x: number; y: number }, to: { x: number; y: number }, shrink: number): void => {
          const dx = to.x - from.x, dy = to.y - from.y;
          const l = Math.hypot(dx, dy) || 1;
          const ex = to.x - (dx / l) * shrink, ey = to.y - (dy / l) * shrink;
          // 1) dark casing — separates the beam from the chart glow it crosses
          ctx.strokeStyle = `rgba(10,14,26,${0.55 * a})`;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(from.x, from.y);
          ctx.lineTo(ex, ey);
          ctx.stroke();
          // 2) gold core at constant alpha along the beam
          ctx.strokeStyle = rgba(PALETTE.goldBright, a);
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(from.x, from.y);
          ctx.lineTo(ex, ey);
          ctx.stroke();
        };
        // last segment ends 14px short of the datum; intermediates connect
        pts.forEach((p2, i) => {
          if (i === 0) return;
          drawSeg(pts[i - 1], p2, i === pts.length - 1 ? 14 : 0);
        });
        // 3) ON-datum landing — a pulsing ring + the contact dot.
        // UP-1.6 — ring radius drops to 9+18·rp (the old 10+26 outshouted the
        // datum) and a 10px dark backing disc under the 4.6px gold dot so the
        // marker survives ANY fill it lands on (kills the ring-over-text class).
        const age = (sentenceT ?? 0) % 1200;
        const rp = clamp01(age / 1200);
        tagGraphic('ring', () => {
          ctx.strokeStyle = rgba(PALETTE.goldPale, a * (1 - rp) * 0.9);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(armFocal.x, armFocal.y, 9 + 18 * rp, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(armFocal.x, armFocal.y, 10, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(8,12,22,0.78)';
          ctx.fill();
          ctx.beginPath();
          ctx.arc(focal.x, focal.y, 4.6, 0, Math.PI * 2);
          ctx.fillStyle = rgba(PALETTE.goldPale, Math.min(1, a * 1.6));
          ctx.fill();
          ctx.strokeStyle = rgba(PALETTE.goldDeep, Math.min(1, a * 1.4));
          ctx.lineWidth = 1.0;
          ctx.stroke();
        });
        ctx.restore();
      }
    }
  }
}
