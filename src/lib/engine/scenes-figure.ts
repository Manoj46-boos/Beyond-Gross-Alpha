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
 */
import { SceneCtx } from './scene-context';
import { poseAt, drawStickman, applyMood, companionArm, companionArmL, palmPosition, shoulderScreen, armReachPx } from './stickman';
import { PALETTE, rgba } from './theme';
import { clamp01, clamp, easeOutCubic } from './easing';

export interface FigureOpts {
  /** focal target per playing sentence (screen coords); null = idle stance */
  focal: (sentenceIdx: number) => { x: number; y: number } | null;
  mode?: 'point' | 'present';
  /** both arms join — the weigh gesture across two neighbouring elements */
  weigh?: boolean;
  /** duck: arms pulled in, lean away (the SEC-stamp beat) */
  avoid?: boolean;
  /** M-03 — impact time (group ms): the body compresses + recoils */
  impactT?: number;
  mood?: string;
  seed?: number;
  /** AUDIT R-04 — hard gesture override (a pool name); defaults to the
   *  script's beat.gestures[sentenceIdx] when the scene doesn't set one. */
  gesture?: string;
}

export function dataSceneFigure(g: SceneCtx, rigScale: number, opts: FigureOpts): void {
  const { ctx, W, H, t, speaking, wordTimes, wordTexts, sentenceId, prevSentenceId, sentenceT, sentenceIdx } = g;
  const groundY = H * 0.885;
  let px = W * 0.108;
  const sid = sentenceId ?? `data-${g.chapterIdx}`;
  // AUDIT R-04 — script-level gestures: beat.gestures[sentenceIdx] (script-data)
  // overrides the sentenceHash pick inside poseAt, so the body tracks MEANING
  // on the key sentences instead of decorating them at random.
  const scripted = opts.gesture ?? g.beat.gestures?.[sentenceIdx ?? -1];
  const pose = poseAt(sid, sentenceT ?? t, t, speaking ? wordTimes : [], speaking ? wordTexts : [], prevSentenceId, scripted);
  applyMood(pose, opts.mood ?? 'calm', t, g.chapterIdx);

  const si = sentenceIdx ?? 0;
  const focal = opts.focal(si);
  // U2 Law 3 (upgrade plan) — LOOK-THEN-REACH: the eyes + head tilt arrive at
  // the new datum ≥200ms before the hand. Two mechanics make it deliberate:
  // (1) the gaze is DATUM-DRIVEN — pose.look saccades (80ms) to the focal's
  // screen direction at sentence onset instead of its idle 3.4s wander; (2)
  // during the first 200ms of the sentence the ARM still holds the previous
  // sentence's target — the hand departs only after the eyes have landed.
  const LOOK_LEAD_MS = 200;
  const prevFocal = (si > 0) ? opts.focal(si - 1) : null;
  const armFocal = (sentenceT != null && sentenceT < LOOK_LEAD_MS && prevFocal) ? prevFocal : focal;
  // FIX D1 (frame audit) — the pointer NEVER floats: the drawn rod's length in
  // screen px (same clamp as the draw pass), the honest arm+rod reach, and a
  // bounded walk of the figure toward far data (≤56px, still inside the left
  // margin) before the tip-true IK solve. The sight line below bridges any
  // remainder and ALWAYS lands the gold contact dot ON the datum.
  const POINTER_PX = 190;
  const pointerPx = Math.min(140, Math.max(70, POINTER_PX / rigScale));
  const tipLenLocal = pointerPx / rigScale;
  if (!opts.avoid && focal) {
    const sh = shoulderScreen(pose, px, groundY, rigScale);
    const reach = armReachPx(rigScale, pointerPx);
    const dist = Math.hypot(focal.x - sh.x, focal.y - sh.y);
    if (dist > reach) {
      const shortfall = dist - reach;
      const dirX = Math.sign(focal.x - sh.x) || 1;
      px = Math.min(Math.max(px + dirX * Math.min(shortfall * 0.5, 56), W * 0.06), W * 0.16);
    }
  }
  if (opts.avoid) {
    // duck out of the way — arms in, weight back (the incoming SEC stamp)
    // F28: the duck keeps BOTH arms visible (slightly out, not hidden behind
    // the torso) so the beat reads as a flinch, not a missing-rig frame
    pose.lean -= 2.6; pose.torsoTilt -= 1.6; pose.rAU -= 12; pose.lAU += 10;
    pose.lAL -= 6;
  } else if (focal) {
    // Law 3 — the eyes saccade to the datum at sentence onset (the head tilt
    // rides the same lead via vel's head-lag channel)
    const lookTgt = clamp((focal.x - px) / 520, -1, 1);
    pose.look = pose.look + (lookTgt - pose.look) * easeOutCubic(clamp01((sentenceT ?? t) / 80));
    // S10 — PURE aim: the arm's target eases from the previous sentence's
    // datum to this one as a pure function of sentenceT (with the 140ms
    // anticipation counter-move inside companionArm) — scrub-exact re-aims.
    companionArm(pose, px, groundY, rigScale, armFocal, opts.mode ?? 'point', {
      tipLen: tipLenLocal,
      aimT: sentenceT != null ? sentenceT : undefined,
      prevTarget: prevFocal ?? undefined,
    });
    if (opts.weigh) {
      const next = opts.focal(si + 1) ?? focal;
      companionArmL(pose, px, groundY, rigScale, { x: Math.max(px - 175, next.x - 260), y: next.y }, 'present');
    }
  }

  // D4 — finite-difference velocities drive head lag / tie / wrists
  const posePrev = poseAt(sid, sentenceT ?? t, t - 90, speaking ? wordTimes : [], speaking ? wordTexts : [], prevSentenceId);
  const vel = {
    lean: pose.lean - posePrev.lean,
    rootY: pose.rootY - posePrev.rootY,
    rAL: pose.rAL - posePrev.rAL,
    rAU: pose.rAU - posePrev.rAU,
  };

  // S7/U9 — the body REACTS to the datum: when the playing sentence names a
  // number ($, %, digits), the figure compresses + recoils at that word's
  // onset (the M-03 machinery) — one reaction per sentence, no scene wiring.
  let reaction: number | undefined = opts.impactT;
  if (reaction == null && speaking && sentenceT != null) {
    for (let i = 0; i < (wordTimes ?? []).length; i++) {
      if (/\$|%|\d/.test(wordTexts[i] ?? '')) {
        const onset = (wordTimes ?? [])[i];
        if (sentenceT >= onset - 60 && sentenceT < onset + 900) {
          reaction = (t - sentenceT) + onset;
        }
        break;
      }
    }
  }

  drawStickman(ctx, px, groundY, rigScale, t, {
    pose,
    faceScale: 1.5, // C-02 — same mobile face floor as the host scenes
    reflection: true,
    rimBoost: 0.05,
    vel,
    impactT: reaction,
  }, opts.seed ?? 11);

  // AUDIT C-01 / FIX C11 — the sight line: when the focal target lies beyond
  // even the arm + pointer, a 2px gold line (gradient-faded toward the data)
  // runs from the fingertip and STOPS 12px short of the element, where a 4.2px
  // gold contact dot lands exactly ON the data being discussed. It fades in
  // over 200ms and dies at the sentence boundary — contact stays a drawn
  // fact, and the line never crosses INTO a card's interior.
  // FIX D1 (frame audit) — the 60px skip rule is GONE: a beyond-reach datum
  // now ALWAYS gets the line + the ON-datum contact dot (the presenter's
  // baton-line-dot read), because the alternative — a baton pointing into
  // empty sky — is the one thing the panel called a signature-device killer.
  if (armFocal && !opts.avoid) {
    const sh = shoulderScreen(pose, px, groundY, rigScale);
    const reach = armReachPx(rigScale, pointerPx);
    const dist = Math.hypot(armFocal.x - sh.x, armFocal.y - sh.y);
    if (dist > reach) {
      const tip = palmPosition(pose, 1, px, groundY, rigScale, 5 + tipLenLocal);
      const a = clamp01((sentenceT ?? 0) / 200) * (speaking ? 0.62 : 0.3);
      if (a > 0.02) {
        const dx = armFocal.x - tip.x, dy = armFocal.y - tip.y;
        const l = Math.hypot(dx, dy) || 1;
        const endX = armFocal.x - (dx / l) * 12;
        const endY = armFocal.y - (dy / l) * 12;
        ctx.save();
        const slg = ctx.createLinearGradient(tip.x, tip.y, endX, endY);
        slg.addColorStop(0, rgba(PALETTE.goldBright, a * 0.25));
        slg.addColorStop(1, rgba(PALETTE.goldBright, a));
        ctx.strokeStyle = slg;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(tip.x, tip.y);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        // the contact mark — a small gold dot exactly ON the data being discussed
        ctx.beginPath();
        ctx.arc(focal.x, focal.y, 4.2, 0, Math.PI * 2);
        ctx.fillStyle = rgba(PALETTE.goldPale, Math.min(1, a * 1.6));
        ctx.fill();
        ctx.strokeStyle = rgba(PALETTE.goldDeep, Math.min(1, a * 1.4));
        ctx.lineWidth = 1.0;
        ctx.stroke();
        ctx.restore();
      }
    }
  }
}
