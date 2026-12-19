/**
 * AURUM host scene — The Principal presenting on the midnight stage.
 * Kicker + serif editorial headline on the right two-thirds, figure staged on
 * the left third, sentence-driven gestures, stat plate companion.
 *
 * D1 (companion contract): the near hand is IK-aimed at the scene's prop —
 * the stat plate (palm-present touch) or the headline block (point) — and the
 * gaze leads it there. The figure now interacts with what it narrates.
 * D2 (grounding): no decorative hover; contact shadow; horizon hairline dims
 * behind the figure instead of reading as a line he straddles.
 * D4 (follow-through): finite-difference velocities drive head lag, tie
 * pendulum, pocket-square micro-lag and wrist follow-through.
 * D6 (expression): the face is keyed to the beat's voStyle — no fixed grin.
 */
import { SceneCtx } from './scene-context';
import { PALETTE, rgba, setFont, wrapText, glassCard, roundRect, drawAlphaGlyph, chip, FONT_DISPLAY, FONT_UI, kicker, headline, goldRule, tagGraphic } from './theme';
import { clamp, clamp01, easeOutCubic, easeInOutSine } from './easing';
import { goldDust, godRays, bokehField, floatY, impactRing, lightBlade, focusPing } from './fx';
import { poseAt, drawStickman, walkIn, applyMood, companionArm, companionArmL, palmPosition, palmScreenSquashed, headBottomScreenY, ROD_LEN_LOCAL, PALM_PROBE, type Pose } from './stickman';
import { statCard } from './charts';
import { drawChapterCard } from './textfx';
import { paintStage } from './stage';

export function hostScene(g: SceneCtx): void {
  const { ctx, W, H, t, d, s, beat, speaking, wordTimes, wordTexts, sentenceId, prevSentenceId, sentenceT } = g;

  // ── The Principal (left third) — pose math runs BEFORE painting so the
  // stage can dim the horizon behind his final position (D2)
  const groundY = H * 0.86;
  const rigScale = 2.6;
  let px = W * 0.215;
  let pose;
  const entrance = s.entrance;
  // UP-5.1 (review report) — the host walk stretches 1600→2100ms: with the
  // ±28° stride the walk reads at presenter pace instead of a 3.7-strides/s
  // scurry (the filmstrip finding).
    // D2 (frame-review §D2) — 2100ms still read as a scurry at rig 2.6; the
  // entrance stretches to presenter pace (~2 strides/s over the same travel)
  // FLAW A4 (BGA visual review) — the host walk clock stretches to 3400ms:
  // with the ±20° stride re-lock that is ~1 stride/s — presenter pace, zero
  // slide (the old 2600ms default + ±28° swing read as a scurry).
  // U1-1 (visual review Part 3) — the host walk gains the chapter-card delay-in:
  // without it the render caught a disembodied arm entering from the frame edge
  // ~0.9s before the body (verified 52.6-53.4s on c0-intro). He now holds
  // OFF-frame for the first 18% of the clock, then crosses in one stride at
  // presenter pace (walkMs 3400 → 4200 so the on-screen walk after the hold
  // keeps the ~1 stride/s cadence and zero slide — UPG-5 phase-rides the delay).
  // AD-1 (premium review Part 2) — no more empty-stage openings: the walk
  // starts the instant the beat does and completes by ~2.9s (was hold 18% of
  // 4200ms ≈ 2.6s of empty stage while the VO already talks, verified on the
  // 52.5s walk-on strip). The cosine ease still decelerates into the mark
  // (CA-3) and the arrival fires the contact squash (CR-4).
  const WALK_ENTER_MS = 2400;
  const walking = entrance === 'walk' && t < WALK_ENTER_MS;
  if (walking) {
    // REVIEW FIX (AN-1/U5) — from -430 the whole silhouette still clears the
    // left edge, and the shorter travel completes ~0.5s earlier: the figure is
    // ON his mark inside the beat's first 2.4s (the old 2900/-620 pair left
    // the stage bare ~1.4-2s into a live sentence — verified 53.4-55.2s).
    // AN-2 (review) - the walk starts one stride in (-260, was -430): the
    // silhouette's leading edge is visible inside ~0.15s instead of ~1s,
    // killing the bare-room opening on every host beat (rubric AN-2).
    const w = walkIn(t, -260, px, WALK_ENTER_MS, rigScale, 3);
    px = w.x;
    pose = w.pose;
  } else {
    pose = poseAt(
      sentenceId ?? `idle-${g.chapterIdx}`,
      sentenceT ?? t,
      t,
      speaking ? wordTimes : [],
      speaking ? wordTexts : [],
      prevSentenceId
    );
    // D6/U2.6 — the face follows the narration's emotional register (t enables
    // the urgent blink-cycle + alternating quote gaze)
    applyMood(pose, beat.voStyle, t, g.chapterIdx);
    // gesture override from script props (present/leanIn/open/etc.)
    if (s.gesture === 'leanIn') { pose.lean += 3; pose.torsoTilt += 2; pose.rAU += 14; pose.rAL += 10; }
    if (s.gesture === 'present') { pose.rAU = 44; pose.rAL = 24; }
    if (s.gesture === 'open') { pose.rAU = 24; pose.rAL = 16; pose.lAU = -24; pose.lAL = -14; }
    if (s.gesture === 'count') { pose.rAU = 40; pose.rAL = 34; }
    // UP-5.4 (review report) — the two SIGNATURE pool gestures the override
    // block used to ignore (the mapper emits them; the host bypassed them):
    // 'behind' = the hand-behind-back quiet stance, 'pointcount' = the
    // enumerated-list index tap.
    if (s.gesture === 'behind') { pose.rAU = -14; pose.rAL = -20; pose.lAU = -10; pose.lAL = 12; }
    if (s.gesture === 'pointcount') { pose.rAU = 46; pose.rAL = 38; pose.lAU = -8; pose.lAL = 10; }
    // S-18 — the script's 'catch' gesture is no longer dead data: the receiving
    // stance — near palm cupped at chest height, brow lifted, a 2° lean-in —
    // reads as "ready to receive the number" on the beats that set it.
    if (s.gesture === 'catch') {
      pose.rAU = 46; pose.rAL = 30; pose.hand = 'cup';
      pose.brow += 0.25; pose.lean += 2;
    }
    // UP-V9 (F-CA1) — GESTURE CYCLE: the pool's hash pick can repeat on
    // consecutive sentences, which reads as one long hold (c0-intro strip
    // 56-62s: near-identical silhouettes across 6s while the VO moves).
    // When the script names NO gesture for this sentence, the host cycles
    // three DISTINCT stances by sentence index — a visible recomposition at
    // every sentence boundary (benchmark: a new visual element every 3-5s,
    // directai faceless-video cadence law; 40-60% AVD long-form norm).
    if (!s.gesture && !walking) {
      const gIdx = (g.sentenceIdx ?? 0) % 3;
      if (gIdx === 1) { pose.rAU += 12; pose.rAL += 8; pose.torsoTilt += 1.5; pose.brow += 0.06; }
      if (gIdx === 2) { pose.rAU += 4; pose.rAL += 6; pose.lAU -= 16; pose.lAL -= 10; pose.headTilt -= 2; }
    }
    // CA-1 (review) - ACCENT ALTERNATION: when the script's gesture locks the
    // arm channels for a multi-second sentence, a slow phase-opposed sine
    // breathes the two arms (+/-9 deg, 2.6s period) so the body keeps visible
    // pose changes through locked holds (rubric CA-1: >=10 deg change twice
    // per 6.5s sentence; benchmark: the body must mean the sentence, not
    // freeze under it).
    if (s.gesture && !walking) {
      pose.rAU += Math.sin(t / 2600) * 9;
      pose.rAL += Math.sin(t / 2600 + 1.1) * 7;
      pose.lAU -= Math.sin(t / 2900 + 0.4) * 6;
    }
    // gaze toward the headline when it first appears
    if (t < 2400) pose.look = Math.min(0.5, (2400 - t) / 2400);
  }

  // ── companion contract (U3.1) — every host beat holds something that MEANS
  // something: present = palm under the plate, point = index finger 60px past
  // the number, weigh = two plates on both palms, catch = the gap bar drops
  // onto his hand. The wrists are aimed with armIk (companionArm /
  // companionArmL) and the gaze + head tilt lead to the same target.
  const comp = s.companion as
    | { kind: 'coin' | 'statement' | 'weigh' | 'gapbar'; value?: string; lines?: string[]; left?: string; right?: string }
    | undefined;
  const headX = W * 0.44;
  const headMaxW = W * 0.47;
  // X-1 fix (visual audit) — the stat plate is placed from MEASURED text, not
  // a fixed y=430: the wrapped headline's second-line baseline (356+96=452)
  // sat BELOW the fixed plate top, so the plate's glass + shadow cut through
  // "gross." on every two-line host beat (verified t=235s/250s). plateY now
  // starts below the headline block's measured bottom (+46px gutter), also
  // below the sub line when one exists, and never crosses the caption guard.
  const hLines0 = wrapText(ctx, s.headline ?? 'After-tax returns.', headMaxW, 78, 700, FONT_DISPLAY);
  const sub0: string = s.sub ?? '';
  const subLines0 = sub0 ? wrapText(ctx, sub0, headMaxW, 30, 500, FONT_UI).length : 0;
  const subBottom0 = sub0 ? 400 + hLines0.length * 96 + 40 + (subLines0 - 1) * 42 + 30 : 0;
  const headlineBottom = 356 + (hLines0.length - 1) * 96 + 34;
  // stat plate anchored inside the arm's reach envelope: left edge 160px right
  // of the figure — FIX D2 + S7 fix (review report): the plate and every palm-
  // present target move to TRUE chest height. (Historical note retained:
  // plateY 478→430 predated the measured guard.)
  const plateX = px + 160;
  const plateY = Math.min(Math.max(430, Math.max(headlineBottom, subBottom0) + 46), 500); // UPG-9: palm targets never drop below chest (the rendered coin-at-the-crotch read on the intro beat)
  // S-06 — the palm aims just OUTSIDE the plate's left edge (was 14px INSIDE
  // the box): the hand presents the plate without ever entering it
  // R2/U-04 — TRUE chest presentation band: at host rig 2.6 the figure spans
  // y≈150..930, so the old plateY+42 target (472..542) put the presented
  // coin/plate at BELLY height and the c0-intro coin read as clutched at the
  // hip (verified 63.8s crop). The palm targets clamp to the pectoral band —
  // UPG-9's law, one band higher, calibrated on the rendered rig.
  const PALM_CHEST_Y = Math.min(plateY + 42, 430);
  const palmR = { x: plateX - 42, y: PALM_CHEST_Y };  // right palm — chest present height
  // P0-6 (BGA visual review L1) — the left weigh palm is CLAMPED inside the
  // frame: plate half-width 105 + 40px frame margin + 14px air. The unclamped
  // px−140 let the EVIDENCE FOR plate render flush-cut at the left frame edge
  // on the 37.8s host beat (the repo's own gate: "EVIDENCE FOR bbox x(38..191)
  // inside the 40px frame margin").
  const MIN_PLATE_PALM_X = 40 + 105 + 14;
  const palmL = { x: Math.max(MIN_PLATE_PALM_X, px - 140), y: PALM_CHEST_Y };     // left palm (the weigh pair)
  const pointTip = { x: headX + 60, y: 382 };        // pointing fingertip
  // UP-V2r3 (AF-25 / U2) — the longSolo thirds driver, host edition: beats
  // that speak ONE sentence over 11s+ (c0-intro 12.8s, c0-intro2 11.8s) key
  // their companion state to GROUP-TIME thirds instead of the frozen
  // sentence clock — the elm/longShort fallback law applied to the host, so
  // the film's two longest single-sentence holds render three felt states.
  const longSolo = g.sentenceCount === 1 && g.d > 11000;
  const soloPhase = longSolo ? (g.t < g.d / 3 ? 0 : g.t < (2 * g.d) / 3 ? 1 : 2) : -1;
  const effSi = soloPhase >= 0 ? soloPhase : (g.sentenceIdx ?? 0);
  const companionOn = !walking && s.gesture !== 'leanIn' && s.gesture !== 'count';
  if (companionOn) {
    // A8 — the arc chase carries the scene-group timestamp (opts.now) so a
    // standalone re-render converges to the live target like the sequential
    // render does; host targets only move at sentence changes, so the visible
    // behaviour is unchanged — only render-history dependence is removed.
    if (s.stat) {
      companionArm(pose, px, groundY, rigScale, palmR, 'present', { now: t });
    } else if (comp?.kind === 'weigh') {
      companionArm(pose, px, groundY, rigScale, palmR, 'present', { now: t });
      companionArmL(pose, px, groundY, rigScale, palmL, 'present', { now: t });
      // AUDIT C-07 — the cradling palm: fingers curl UP under the plate edges
      // and the thumb wraps the near rim, so the plates rest IN the hands
      // instead of being stapled to their corners
      pose.hand = 'cup';
      // gaze settles between the two plates
      pose.look = clamp((palmR.x - px) / 420, -1, 1) * 0.55;
    } else if (comp?.kind === 'gapbar') {
      // catch: right palm up, square under the drop zone
      // review fix #5 — the receiving hand CUPS under the bar (the old flat
      // open palm read as a plank stapled to the chest, not a catch)
      companionArm(pose, px, groundY, rigScale, { x: palmR.x + 55, y: palmR.y - 6 }, 'present', { now: t });
      pose.hand = 'cup';
      // S-18 — the script's 'catch' gesture is no longer dead data: a TWO-HAND
      // receive — the far palm joins under the drop zone, brow lifts, torso
      // leans in — the body reads as ready to catch the falling $5.1M bar
      // instead of standing beside it (the old single override nudged only
      // brow/lean and measured pixel-identical on the review pair).
      if (s.gesture === 'catch') {
        // far palm cups under the bar's LEFT portion, clearly OUTSIDE the
        // torso silhouette (the round-2 target sat at the body centreline and
        // the hand rendered hidden behind the jacket — "one hand hangs").
        companionArmL(pose, px, groundY, rigScale, { x: palmR.x - 28, y: palmR.y - 2 }, 'present', { now: t });
        pose.hand = 'cup';
        pose.brow += 0.5;
        pose.lean += 4;
        pose.headNod = Math.max(pose.headNod ?? 0, 1.2);
      }
    } else if (comp?.kind === 'coin' && effSi >= 1) { // UP-V2r3 — the chip column arrives at the thirds flip on long-solo beats
      // UPG R5b (BGA visual review) — the c0-intro companion SWAPS with the
      // narration: sentence 0 holds the coin, sentences 1+ present the
      // four-lever chip column (the headline highlight already advances per
      // sentence; now the prop advances too — a new visual state per sentence
      // on the film's worst pacing offender, 12.4s/state).
      // Single column in the gap between figure and headline column (the 2×2
      // grid at 26px text would run under the headline's x-band).
      // PANEL ROUND 2 — palm 64px clear of the chip edge (46px still let the
      // fingertips reach the label column).
      const colX = px + 156, colY = 380;
      companionArm(pose, px, groundY, rigScale, { x: colX - 64, y: PALM_CHEST_Y }, 'present', { now: t });
      pose.hand = 'open';
    } else if (comp?.kind === 'coin') {
      // [REVIEW FIX F-08, round 3] the hold target extends FORWARD of the
      // torso (px−150, y 600): at (px−110, 560) the solved hand tucked
      // against the jacket, so the coin read as pinned to the chest with an
      // invisible arm. The longer forward reach puts the forearm against the
      // room, the cupped hand clear of the silhouette, and the coin in it.
      companionArm(pose, px, groundY, rigScale, { x: px - 110, y: 560 }, 'present', { now: t });
      // UP-V8a (AF-11b / U8) — CONTACT CARRY: a mirrored far-hand cradle was
      // attempted first (targets -30 then -84 from the coin centre, both
      // rendered) — the far arm draws BEHIND the torso at this rig, so the
      // cradle hand is z-ordered out of existence and the slab read survives.
      // The rendered fix is the finger-wrap overlay on the coin (below): the
      // fingertips + thumb paint OVER the lower rim, so "resting on the palm"
      // is contact-true and the disc stops reading as stuck on the chest.
      pose.hand = 'cup'; // S-04 — the fingers close under the token
    } else if (comp?.kind === 'statement') {
      // REVIEW FIX (t≈1390s) — the statement card was palm-anchored (+170px)
      // and rendered OVER the presenter's collar/face, with the far arm drawn
      // through the glass. It now anchors in the headline column's lower band
      // — fully right of the figure span, under the headline — and the present
      // solve aims the open palm at the card's near (left) edge.
      companionArm(pose, px, groundY, rigScale, { x: headX - 30, y: 560 }, 'present', { now: t });
    } else {
      companionArm(pose, px, groundY, rigScale, pointTip, 'point', { now: t });
    }
  }

  // D4 — finite-difference velocities (pose(t) − pose(t−90)) drive the
  // follow-through systems inside drawStickman
  const posePrev = poseAt(
    sentenceId ?? `idle-${g.chapterIdx}`,
    sentenceT ?? t,
    t - 90,
    speaking ? wordTimes : [],
    speaking ? wordTexts : [],
    prevSentenceId
  );
  const vel = {
    lean: pose.lean - posePrev.lean,
    rootY: pose.rootY - posePrev.rootY,
    rAL: pose.rAL - posePrev.rAL,
    rAU: pose.rAU - posePrev.rAU,
  };

  // ── the room (with the horizon dimmed behind the figure and a key-light
  // pool so he separates from the background — D2 + D13)
  paintStage(ctx, W, H, t, {
    tone: 'neutral',
    horizonFade: { x: px, r: 400 }, // C-10 — wider dip so the hairline reads as depth, not a line under his feet
    keyLight: { x: px, y: groundY - 330, r: W * 0.45 },
  });
  godRays(ctx, W, H, t, { alpha: 0.4, x: W * 0.20 });
  bokehField(ctx, W, H, t, 4, true, 0.8);
  goldDust(ctx, W, H, t, 11, 0.8);

  // UP-V9 (F-BG1) — the right half is never a void: two glass wall panels and
  // a framed chapter numeral hang in the mid-ground between the figure and
  // the headline column (below the headline's measured band, above the caption
  // zone), in the shared style — the host beats previously left y 480-760 on
  // the right two-thirds as bare navy for the whole beat.
  {
    const propA = 0.16 + 0.05 * Math.sin(t / 3400);
    ctx.save();
    ctx.globalAlpha = propA;
    glassCard(ctx, W * 0.565, 505, 210, 132, { r: 12, shadow: false });
    glassCard(ctx, W * 0.805, 545, 168, 108, { r: 12, shadow: false });
    ctx.strokeStyle = rgba(PALETTE.gold, 0.5);
    ctx.lineWidth = 1.6;
    ctx.strokeRect(W * 0.565, 505, 210, 132);
    ctx.strokeRect(W * 0.805, 545, 168, 108);
    setFont(ctx, 64, 700, FONT_DISPLAY);
    ctx.fillStyle = rgba(PALETTE.goldPale, 0.75);
    ctx.textAlign = 'center';
    ctx.fillText(`0${(g.chapterIdx ?? 0) + 1}`, W * 0.565 + 105, 505 + 88);
    setFont(ctx, 22, 600, FONT_UI);
    ctx.fillStyle = rgba(PALETTE.inkSoft, 0.8);
    ctx.fillText('AFTER-TAX RETURNS', W * 0.805 + 84, 545 + 62);
    ctx.textAlign = 'left';
    ctx.restore();
  }

  // ── headline column (right two-thirds) ──
  // R2/U-03 — the headline PRE-ROLLS: the old (t−220)/420 left the right
  // two-thirds at ~7% alpha for ~0.7s on every host beat open (verified
  // 58.0s: god rays + watermark only — a dead first impression at the exact
  // instant the scene must hook). Kicker + headline are readable by ~0.4s,
  // inside the 3-second scene-entry window the retention norms require.
  const headEnt = clamp01((t - 60) / 300);
  kicker(ctx, s.kicker ?? 'After-Tax Returns', headX, 262, headEnt);
  ctx.save();
  ctx.globalAlpha = headEnt;
  const hLines = wrapText(ctx, s.headline ?? 'After-tax returns.', headMaxW, 78, 700, FONT_DISPLAY);
  setFont(ctx, 78, 700, FONT_DISPLAY);
  // U4 frame law (upgrade plan) — host scenes answer "what changed in the last
  // 5 seconds?": each playing sentence advances a fresh gold highlight under
  // the corresponding headline line (the D17 hot-zone restage for host beats).
  const hlIdx = g.sentenceIdx != null && g.sentenceIdx >= 0
    ? Math.min(g.sentenceIdx, hLines.length - 1) : -1;
  hLines.forEach((ln, i) => {
    const a = clamp01((t - 100 - i * 90) / 320);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(ln, headX, 356 + i * 96);
    ctx.restore();
    if (i === hlIdx && a > 0.5) {
      const lw = Math.min(ctx.measureText(ln).width, headMaxW);
      const fresh = g.sentenceT != null ? clamp01(g.sentenceT / 500) : clamp01((t - 500) / 500);
      // a quiet gold wash + rule, redrawn fresh at every sentence boundary
      // review fix #12 — the old wash filled rgba(gold,0.5) at α0.16 in normal
      // composite: over navy that DARKENS into a muddy shadow pill behind the
      // line. 'screen' composite with pale gold guarantees a LIGHTENING wash.
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = a * 0.14;
      roundRect(ctx, headX - 14, 356 + i * 96 - 62, lw + 28, 78, 10);
      ctx.fillStyle = rgba('#F4E5BF', 0.55);
      ctx.fill();
      ctx.restore();
      goldRule(ctx, headX + lw / 2, 356 + i * 96 + 22, lw * fresh, fresh, 0.9, 3.2);
    }
  });
  ctx.restore();

  // sub line — the speaking emphasis: a thin gold rule + beat's sub text
  const sub = s.sub ?? '';
  if (sub) {
    const subA = clamp01((t - 900) / 500);
    ctx.save();
    ctx.globalAlpha = subA;
    setFont(ctx, 30, 500, FONT_UI);
    ctx.fillStyle = PALETTE.inkMuted;
    wrapText(ctx, sub, headMaxW, 30, 500, FONT_UI).forEach((ln, i) => {
      ctx.fillText(ln, headX, 400 + hLines.length * 96 + 40 + i * 42);
    });
    ctx.restore();
  }

  // P2i (BGA visual review) — the US-rules chip on the frame beat: the VO
  // already states "The mechanics here are US tax code… the framework travels",
  // so the jurisdiction disclaimer becomes a visible, screenshot-able chip
  // instead of audio-only. (Benchmark: market-fit — UK/DE/CA/AU viewers get
  // the jurisdiction named on screen.)
  if (comp?.kind === 'weigh') {
    const ruleA = clamp01((t - 2600) / 500);
    if (ruleA > 0) {
      ctx.save();
      ctx.globalAlpha = ruleA * 0.95;
      // X-1 companion fix — the chip rides BELOW the (possibly lowered) plate
      // so a two-line headline can never put the plate and chip in one band.
      chip(ctx, 'RULES SHOWN: US FEDERAL · THE FRAMEWORK TRAVELS', headX, plateY + 216, { size: 26, gold: true, maxW: headMaxW });
      ctx.restore();
    }
  }

  // stat plate — the companion prop (D1): anchored to the figure's hand
  if (s.stat) {
    // T-1 fix — the plate lands early (was t−1400/700: a 1.4s empty plate zone
    // after the cut, the under-construction read).
    const ent = clamp01((t - 420) / 500);
    if (ent > 0) {
      // S4/U4 (audit) — statCycle: the plate SWAPS content per playing
      // sentence (the c2-fair 27s hold becomes three states the narration
      // walks). The swap re-uses the entrance clock as a fresh micro-event.
      const cyc = Array.isArray((s as any).statCycle) && (s as any).statCycle.length
        ? (s as any).statCycle[Math.min((s as any).statCycle.length - 1, Math.max(0, g.sentenceIdx ?? 0))]
        : s.stat;
      const swapFresh = Array.isArray((s as any).statCycle) ? clamp01((sentenceT ?? t) / 420) : 1;
      ctx.save();
      ctx.globalAlpha = ent;
      statCard(ctx, {
        x: plateX, y: plateY, w: Math.min(headMaxW, 700), h: 190,
        big: cyc.big, label: cyc.label, p: ent * (0.55 + 0.45 * swapFresh), tone: cyc.tone ?? 'gold', bigSize: 72,
        // QC-2 — statCycle cards never re-count: the value lands with its label
        count: 'off',
      });
      ctx.restore();
    }
  }

  // ── companion props (U3.1) — S-01: the prop painting is wrapped in a
  // closure and invoked AFTER drawStickman, so the coin, statement card, gap
  // bar and weigh plates paint OVER the figure — contact reads as contact,
  // not as a layering bug.
  const drawCompanions = () => {
  // UPG R4c / FLAW A8 (BGA visual review) — prop entrance gates on the walk:
  // compEnt counts from walk end (+540ms, the coin's drop window), never from
  // a fixed t−1300 that fired mid-stride.
  const propEnt = clamp01((t - walkEnd - 0) / 540);
  if (companionOn && comp && propEnt > 0 && !s.stat) {
    ctx.save();
    ctx.globalAlpha = propEnt;
    if (comp.kind === 'coin' && effSi >= 1) { // UP-V2r3 round 2 (AF-25) — the drawn companion follows the thirds clock like the pose branch, or the chip column never renders
      // UPG R5b — the four-lever chip column (the film's own levers), chips
      // staggering in on the sentence clock; the near palm presents the edge.
      // PANEL ROUND 1 — chip 2's label ran past its pill at 26px; short labels
      // (the full lever names live on the chapter cards) fit with margin.
      const colX = px + 156, colY = 380;
      const chips = [
        '1 · Location', '2 · Tax-loss harvest',
        '3 · Wrapper', '4 · Advanced tier',
      ];
      // UP-V2r3 (AF-25) — on long-solo beats the stagger runs from the thirds
      // flip (t = d/3), not the frozen sentence clock, so the four chips
      // stagger in as a real second composition
      const chipClock = soloPhase >= 1 ? (g.t - g.d / 3) : (g.sentenceT ?? 0);
      chips.forEach((label, i) => {
        const cEnt = clamp01((chipClock - 200 - i * 300) / 400);
        if (cEnt <= 0) return;
        const cyg = colY + i * 82;
        ctx.save();
        ctx.globalAlpha = cEnt;
        ctx.translate((1 - easeOutCubic(cEnt)) * 26, 0);
        glassCard(ctx, colX, cyg, 292, 64, { r: 12, goldEdge: i === Math.min(3, g.sentenceIdx ?? 0), shadow: false, fill: 'rgba(255,255,255,0.05)' });
        setFont(ctx, 26, 700, FONT_UI);
        ctx.fillStyle = i === Math.min(3, g.sentenceIdx ?? 0) ? PALETTE.goldBright : PALETTE.ink;
        ctx.fillText(label, colX + 26, cyg + 41);
        ctx.restore();
      });
    } else if (comp.kind === 'coin') {
      // S-04 — the coin RESTS on the palm: bottom edge sunk 6px past the palm
      // centreline (curled fingers wrap the lower rim), ±1.2px breathing bob,
      // contact shadow peeking out BELOW the disc edge.
      // A4 fix (frame-review §A4/P1.4): the −34 anchor still left the drawn
      // cup ~12px below the reported palm centreline — a visible hover at
      // full resolution. The anchor is empirical (rendered + measured): the
      // coin's bottom edge now sits 6px INSIDE the drawn cup plane, so
      // "resting" is contact, not proximity.
      // C6 (frame-quality audit) — final anchor pass: at host scale (rig 2.6)
      // the +8/−12 anchor still put the disc a finger-width RIGHT of the
      // drawn cup — the coin floated BESIDE a closed fist (verified on the
      // t=65s full-res crop). Centred on the palm plane (+2, −18): the cup's
      // fingers visibly wrap the disc's lower rim at host scale.
      // [REVIEW FIX F-08, round 2] the coin anchors to PALM_PROBE — the
      // wrist the DRAW pass actually painted — instead of the solved palm
      // (palmRS): the two disagreed by ~130px at this beat (UPG-7 divergence
      // class), which put the disc on the chest/face line with the drawn
      // fist hanging empty at his side. Probe-true anchor: the disc lands
      // in the visible cupped hand, fingers wrap its lower rim.
      const holdPalm = PALM_PROBE.live ? PALM_PROBE : palmRS;
      const ccx = holdPalm.x + 2, ccy = holdPalm.y - 18 + floatY(t, 3, 1.2, 3600)
        + (1 - easeOutCubic(propEnt)) * 12; // R4c — the coin drops its last 12px onto the palm
      // R5 (BGA visual review) — the coin anchor is empirical (rendered +
      // measured): at −22 the disc's bottom edge sat a visible hand-width
      // above the cupped fingertips (t=60s crop showed a hover). At −12 with
      // +8 lateral the bottom edge sinks INTO the cup plane — resting, not
      // hovering. (Benchmark: contact truth — "resting on the palm" is
      // geometrically true.)
      // R2/U-04 — the coin is a MINTED coin at phone size: radius 36→46 and
      // the deep-gold rim at full alpha (the 36px disc at 0.85 read as a
      // button blob at 320px width; the Sprouts rule for held props is that
      // the prop's silhouette reads at a third of the frame).
      const spin = 0.82 + 0.18 * Math.sin(t / 1100);
      ctx.save();
      ctx.translate(ccx, ccy);
      ctx.scale(spin, 1);
      // contact shadow on the palm, peeking out under the coin edge
      ctx.fillStyle = 'rgba(2,4,9,0.30)';
      ctx.beginPath();
      ctx.ellipse(0, holdPalm.y - ccy + 3, 40, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      const cg = ctx.createRadialGradient(-13, -15, 8, 0, 0, 49);
      cg.addColorStop(0, PALETTE.goldPale);
      cg.addColorStop(0.55, PALETTE.gold);
      cg.addColorStop(1, PALETTE.goldDeep);
      ctx.beginPath();
      // H2 owned-backdrop law — the coin disc IS the alpha mark's backdrop.
      // The QA harness records ctx.arc at CALL time, so the tag must wrap the
      // arcs themselves (the drawn glyph was a graphic and invisible to the
      // probe; the font glyph registers as text).
      tagGraphic('band', () => ctx.arc(0, 0, 46, 0, Math.PI * 2));
      ctx.fillStyle = cg;
      tagGraphic('band', () => ctx.fill());
      // U-12 (frame-review §D5) — a minted-coin edge: deep-gold rim ring
      // inside the pale highlight so the disc reads as a coin, not an orb
      // (R2/U-04: radius follows the disc, alpha to 1.0)
      ctx.strokeStyle = rgba(PALETTE.goldDeep, 1.0);
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      tagGraphic('band', () => ctx.arc(0, 0, 40, 0, Math.PI * 2));
      tagGraphic('band', () => ctx.stroke());
      ctx.strokeStyle = rgba('#FFF3D6', 0.8);
      ctx.lineWidth = 2.2;
      tagGraphic('band', () => ctx.stroke());
      drawAlphaGlyph(ctx, -11, 18, 33, rgba('#5A4512', 0.95), 4.2, 1);
      // UP-V8a (AF-11b) — the holding hand: the disc painted OVER the cupped
      // fingers, so contact read as "stuck on the chest" (the rendered t=60s
      // crop). The wrap paints the fingertips + the opposing thumb OVER the
      // lower rim — two-value capsules (warm shadow under lit), the same
      // pair-value rule the rig's hands follow. Painted inside the spin
      // transform so it tracks the coin's breathing bob exactly.
      ctx.lineCap = 'round';
      for (const [fa, fw2] of [[-0.55, 10], [0, 11], [0.55, 10]] as const) {
        const ax = Math.sin(fa) * 45, ay = Math.cos(fa) * 41;
        const bx2 = Math.sin(fa) * 21, by2 = Math.cos(fa) * 19;
        ctx.strokeStyle = '#C6B296';
        ctx.lineWidth = fw2 + 2.4;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx2, by2); ctx.stroke();
        ctx.strokeStyle = '#EFE3CF';
        ctx.lineWidth = fw2;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx2, by2); ctx.stroke();
      }
      {
        const ax = 40, ay = 22, bx2 = 16, by2 = 6;
        ctx.strokeStyle = '#C6B296';
        ctx.lineWidth = 12.4;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx2, by2); ctx.stroke();
        ctx.strokeStyle = '#EFE3CF';
        ctx.lineWidth = 10;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx2, by2); ctx.stroke();
      }
      ctx.restore();
    } else if (comp.kind === 'statement') {
      // mini statement card — the answers, held beside the palm
      // A3 fix (frame-review §A3/P1.2): the card is clamped BELOW the headline
      // column's measured bottom (+56px) AND its right edge is clamped 48px
      // short of the headline column — the gate's "sent the answers." ×
      // "in writing, every year" Δ21px collision can no longer occur at any
      // headline wrap.
      // SB-8 fix (visual audit) — the card grows to 380px wide with 30px type:
      // at 320px it rendered as a small badge at his hip (verified t=1375s);
      // a held document must read as one.
      const lines: string[] = comp.lines ?? ['answered'];
      const cw = 380, chh = 104 + lines.length * 38;
      const colBottom = 400 + hLines.length * 96 + (sub ? 44 : 0);
      // REVIEW FIX — card anchored in the headline column (clamped inside the
      // caption guard), never over the figure silhouette.
      const cx = headX + Math.min(headMaxW, 620) / 2;
      const cy = Math.max(Math.min(Math.max(430, colBottom + 40), 770 - chh), 430) + floatY(t, 5, 5, 4200);
      glassCard(ctx, cx - cw / 2, cy, cw, chh, { r: 14, goldEdge: true });
      setFont(ctx, 30, 700, FONT_UI);
      try { (ctx as any).letterSpacing = '3px'; } catch { /* noop */ }
      ctx.fillStyle = PALETTE.inkMuted;
      ctx.textAlign = 'center';
      ctx.fillText('ON FILE', cx, cy + 44);
      try { (ctx as any).letterSpacing = '0px'; } catch { /* noop */ }
      setFont(ctx, 30, 600, FONT_UI);
      ctx.fillStyle = PALETTE.ink;
      lines.forEach((ln, i) => ctx.fillText(ln, cx, cy + 82 + i * 38));
      ctx.textAlign = 'left';
    } else if (comp.kind === 'gapbar') {
      // S-02 — the falling gap bar drops onto HIS PALM: anchored to the FK
      // palm position, centred over it, bottom edge ON the palm centreline.
      // U7/SB-7 fix (visual audit) — the bar grows to 300×66 with a 42px
      // value: the film's hero number caught in hand must read from the
      // thumbnail; at 210px it read as a badge on his chest (verified
      // t=1185-1210s). (Benchmark: the shareable beat — "he holds the number".)
      const bw = 420, bh = 84; // F29 (report): the hero catch at 420×84 — the number must read from the thumbnail
      // UPG-11 (audit report Part 3 item 11) — the bar's top edge clears the
      // chin by 60px at host rig, same law as the data-scene hold (UPG-8).
      const restY = Math.max(palmRS.y - 4 - bh / 2, headBottomScreenY(groundY, rigScale, 1.3) + 60 + bh / 2);
      // S4/U4 (audit) — sentence-keyed re-drop: the fall clock runs off the
      // sentence clock modulo the 1.8s catch cycle, so the $5.1M catch
      // REPLAYS as a beat on the 19s hold instead of landing once and
      // freezing (the bar re-falls, re-settles and re-pings every cycle).
      const dropT = (g.sentenceT ?? 0) % 1800;
      const fall = dropT < 650 ? Math.pow(clamp01(dropT / 650), 2.2) : 1;
      const settle = dropT >= 650 && dropT < 1050 ? Math.sin(clamp01((dropT - 650) / 400) * Math.PI) * 6 : 0;
      const bx = palmRS.x - bw / 2;
      const by = restY - (1 - fall) * 250 - settle;
      // cast shadow gathering on the palm while the bar falls
      ctx.globalAlpha = propEnt * (0.12 + 0.2 * fall);
      ctx.beginPath();
      ctx.ellipse(bx + bw / 2, palmRS.y + 2, bw * 0.32 * (0.5 + 0.5 * fall), 7, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#04070D';
      ctx.fill();
      ctx.globalAlpha = propEnt;
      // S-02 — the empty track is a slim outline frame now (the old 5% white
      // slab extended past the hand as an unexplained gray block)
      roundRect(ctx, bx, by, bw, bh, 10);
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      const fw = bw * 0.75 * fall;
      if (fw > 8) {
        const bg = ctx.createLinearGradient(bx, 0, bx + fw, 0);
        bg.addColorStop(0, PALETTE.down);
        bg.addColorStop(1, '#F08A8D');
        roundRect(ctx, bx, by, fw, bh, 10);
        ctx.fillStyle = bg;
        ctx.fill();
        // dark cap zone + white value (the U1.2 rule — 75% rides inside)
        const capW = Math.min(fw * 0.5, 170);
        const cg2 = ctx.createLinearGradient(bx + fw - capW, 0, bx + fw, 0);
        cg2.addColorStop(0, 'rgba(10,14,26,0)');
        cg2.addColorStop(1, 'rgba(10,14,26,0.5)');
        roundRect(ctx, bx + fw - capW, by, capW, bh, 10);
        ctx.fillStyle = cg2;
        ctx.fill();
        setFont(ctx, 52, 800, FONT_DISPLAY);
        ctx.fillStyle = 'rgba(246,241,230,0.96)';
        ctx.textAlign = 'right';
        ctx.fillText(comp.value ?? '$5.1M', bx + fw - 20, by + bh / 2 + 19);
        ctx.textAlign = 'left';
      }
      if (dropT >= 640 && dropT < 900) impactRing(ctx, bx + bw * 0.75, palmRS.y, dropT - 640, 40, 60, 0.5, PALETTE.gold);
    } else if (comp.kind === 'weigh') {
      // S-03 — two plates REST on the palms (bottom edge on the palm
      // centreline, centred over the FK palm position) and the seesaw tilt is
      // raised to a visible ±0.10 rad (≈21px of edge travel at 1080p)
      const tilt = Math.sin(t / 1400) * 0.10;
      // UP-V2r3 (AF-25) — the long-solo weigh beat (c0-intro2, 11.8s) gets a
      // real phase-2 event: both plates lift 10px on a 500ms ease with a gold
      // edge pulse and a landing ping — a felt recomposition at 2/3 of the hold
      const weighLift = soloPhase === 2 ? easeOutCubic(clamp01((g.t - (2 * g.d) / 3) / 500)) : 0;
      const plate = (p: { x: number; y: number }, label: string, rot: number, seed: number) => {
        ctx.save();
        // P0-6 (L1) — the drawn plate is clamped too: whatever the FK palm
        // did this frame, the plate's left edge can never cross the 54px
        // frame margin (half-width 128 + 14px air + 40px margin − 128).
        const pxc = Math.max(40 + 128 + 14, p.x);
        // AUDIT C-07 / L13 — the plate sinks 6px deeper so the curled fingers
        // overlap the plate's lower edge: gripped, not stapled at the corners.
        ctx.translate(pxc, p.y - 74 - weighLift * 10 + floatY(t, seed, 2, 3000)); // S4 — bottom edge sinks to the cup plane
        ctx.rotate(rot);
        // contact shadow on the palm under the plate
        ctx.fillStyle = 'rgba(2,4,9,0.24)';
        ctx.beginPath();
        ctx.ellipse(0, 60, 68, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();
        // U2-3 (visual review Part 3) — plate 236×118 → 256×128 and the glass
        // fill rises to 13% white: at 5% the plates rendered as dark slabs
        // half-merged with the suit (verified 89.1s). Held props read as
        // documents — brighter than the suit, under the ink.
        glassCard(ctx, -128, -64, 256, 128, { r: 12, goldEdge: true, fill: 'rgba(14,20,36,0.72)' }); // S4 — backed glass: the suit never reads through the pan
        ctx.fillStyle = 'rgba(255,255,255,0.10)';
        roundRect(ctx, -128, -64, 256, 128, 12);
        ctx.fill(); // S4 — the document sheen layer stays
        // UP-V2r3 (AF-25) — the phase-2 gold edge pulse rides the lift
        if (weighLift > 0) {
          ctx.save();
          ctx.globalAlpha = weighLift * (0.35 + 0.3 * Math.sin(t / 700));
          ctx.strokeStyle = PALETTE.goldBright;
          ctx.lineWidth = 2;
          roundRect(ctx, -128, -64, 256, 128, 12);
          ctx.stroke();
          ctx.restore();
        }
        setFont(ctx, 28, 800, FONT_UI);
        try { (ctx as any).letterSpacing = '2px'; } catch { /* noop */ }
        ctx.fillStyle = PALETTE.ink;
        ctx.textAlign = 'center';
        wrapText(ctx, label, 216, 26, 800, FONT_UI).forEach((ln, i) => {
          ctx.fillText(ln, 0, -8 + i * 34);
        });
        try { (ctx as any).letterSpacing = '0px'; } catch { /* noop */ }
        ctx.textAlign = 'left';
        ctx.restore();
      };
      plate(palmRS, comp.right ?? 'EVIDENCE AGAINST', tilt, 7);
      plate(palmLS, comp.left ?? 'EVIDENCE FOR', -tilt, 2);
      // SB-2 (premium review) — the weigh becomes an actual INSTRUMENT: one
      // gold beam spans the two plates with short hangers, riding the same
      // seesaw tilt. The "both sides" manifesto stops being two small cards
      // and reads as a balance scale he is holding (the report's staging fix).
      {
        const bx0 = Math.max(40 + 128 + 14, palmLS.x);
        const bx1 = palmRS.x;
        const by0 = palmLS.y - 152 + tilt * 46;
        const by1 = palmRS.y - 152 - tilt * 46;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(5,8,16,0.45)';
        ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(bx0, by0 + 3); ctx.lineTo(bx1, by1 + 3); ctx.stroke();
        const bg = ctx.createLinearGradient(bx0, by0, bx1, by1);
        bg.addColorStop(0, PALETTE.goldDeep);
        bg.addColorStop(0.5, PALETTE.goldBright);
        bg.addColorStop(1, PALETTE.goldDeep);
        ctx.strokeStyle = bg;
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(bx0, by0); ctx.lineTo(bx1, by1); ctx.stroke();
        // hangers into each plate's top edge + pivot finials
        for (const [hx, hy] of [[bx0 + 30, by0 + (by1 - by0) * 0.05], [bx1 - 30, by1 - (by1 - by0) * 0.05]]) {
          ctx.strokeStyle = rgba(PALETTE.gold, 0.9);
          ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.moveTo(hx, hy + 3); ctx.lineTo(hx, hy + 18); ctx.stroke();
        }
        ctx.fillStyle = PALETTE.goldBright;
        for (const [fx, fy] of [[bx0, by0], [bx1, by1]]) {
          ctx.beginPath(); ctx.arc(fx, fy, 4.2, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
      // UP-V2r3 (AF-25) — one landing ping on the flip marks the phase change
      if (weighLift > 0 && g.t - (2 * g.d) / 3 < 420) focusPing(ctx, palmRS.x, palmRS.y - 130, g.t - (2 * g.d) / 3, 96);
    }
    ctx.restore();
  }
  }; // end drawCompanions

  // M-03 — the body ANSWERS the $5.1M catch: the bar lands at sentenceT 650,
  // so the impact envelope starts there (same time base as t = group time)
  // UPG R4c / FLAW A8 (BGA visual review) — the coin EARNs its entrance: the
  // entrance clock starts when the walk ENDS (the old t−1300 clock spawned the
  // coin mid-stride — verified at 54.0–54.2s on the filmstrip). The coin then
  // drops its last 12px onto the palm and the body takes a contact squash
  // through the impactT path — a settling beat, not a spawn.
  // (UP-A: hoisted ABOVE the palm anchors so the squash-true palm can see it.)
  const walkEnd = entrance === 'walk' ? WALK_ENTER_MS : 0;
  const barLandT = comp?.kind === 'gapbar' && !walking ? t - (g.sentenceT ?? 0) + 650 : undefined;
  const coinLandT = comp?.kind === 'coin' && !walking ? walkEnd + 540 : undefined;

  // S-01..S-04 — the props anchor to the hands' REAL rendered positions
  // (forward kinematics), so "resting on the palm" is exact
  // UP-A — the anchor passes through the SAME draw-time squashes (impact
  // compress at the coin/bar landing): the un-squashed FK palm floated the
  // prop above the drawn hand during exactly the catch window it must touch.
  const hostImpactAge = (() => {
    const it = barLandT ?? coinLandT;
    if (it == null) return undefined;
    const age = t - it;
    return age >= 0 && age < 900 ? age : undefined;
  })();
  const palmOpts = {
    walkPhase: pose.walkPhase,
    walkSpeed: pose.walkSpeed,
    velRootY: vel.rootY,
    impactAge: hostImpactAge,
  } as const;
  const palmRS = palmScreenSquashed(pose, 1, px, groundY, rigScale, { extra: 5, ...palmOpts });
  const palmLS = palmScreenSquashed(pose, -1, px, groundY, rigScale, { extra: 5, ...palmOpts });

  // ── The Principal — grounded (D2): no decorative bob, tight contact
  // shadow, true-mirror reflection
  // H2 — the figure is an OWNED layer in host scenes too (the companion props
  // paint OVER him by design — S-01 contact): tagging him matches the
  // data-scene path and keeps the gate's graphic-proximity law consistent
  // (the falling $5.1M bar crossing his arm mid-catch is designed contact).
  tagGraphic('figure', () => drawStickman(ctx, px, groundY, rigScale, t, {
    pose,
    wordTimes: speaking ? wordTimes : [],
    wordTexts: speaking ? wordTexts : [],
    beatT: g.beatT,
    faceScale: 1.15, // UP-1a (report): head ≤ ~18% of rendered height at host rig // C-02 — the head must carry the face at phone size
    reflection: true,
    rimBoost: 0.06,
    vel,
    // CR-4 (premium review) — the arrival is an EVENT: the M-03 contact
    // compress fires at the walk's end (feet plant, body settles) instead of
    // the figure just stopping at constant height.
    impactT: barLandT ?? coinLandT ?? (entrance === 'walk' && !walking && t < walkEnd + 900 ? walkEnd : undefined),
  }, 3));

  // S-01 — companion props paint AFTER the figure: contact reads as contact
  drawCompanions();

  void beat; void d;
  void easeOutCubic;
}

// ── U3.2 — The Principal walks on every chapter card ────────────────────────
/** One wrapper around drawChapterCard: the card draws as before, then the
 *  figure walks in from the left with the fixed U2.5 walk (1.5s), stops
 *  centre-left, turns (flip release) and presents the chapter title with an
 *  armIk-aimed point, and exits right as the light blade crosses. Cards run
 *  4.2s (timeline.ts CHAPTER_CARD_DUR) so the choreography breathes. */
export function drawChapterWalkOn(
  ctx: CanvasRenderingContext2D, W: number, H: number,
  tMs: number, durMs: number, index: number, title: string, totalChapters: number
): void {
  // P-2 fix (visual audit) — aim the tip at the MEASURED title. The old fixed
  // { x: W*0.5, y: H*0.42 } target sits ~240px ABOVE the 74px title baseline
  // (H/2+70) and the un-solved rod then stopped ~150-250px short of the words
  // — the film's most-replayed move pointed into dead air on all 8 cards
  // (verified 799.1-800.0s). The target is now the first line's first glyph
  // (left edge − 16px), and the companion solve runs tip-true (tipLen) so the
  // BATON TIP lands on the title.
  const titleLines = wrapText(ctx, title, 1150, 74, 700, FONT_DISPLAY);
  setFont(ctx, 74, 700, FONT_DISPLAY);
  const titleFirstW = ctx.measureText(titleLines[0] || title).width;
  // U1-4 (visual review Part 3) — the -26 lift put the TARGET 26px above the
  // cap line, so the tip-true solve landed the baton tip in the ghost-numeral
  // band ~100-150px above the words (verified 79.4-79.9s on card 1). The target
  // is the first glyph's mid-cap band (baseline minus 8px), not the ascent top.
  const titleTarget = { x: W / 2 - titleFirstW / 2 - 16, y: H / 2 + 70 - 8 };
  // AUDIT K-06 — the exit used to walk the figure THROUGH the centred title
  // (his head overlapped "How to Read This Video" mid-exit) — a depth-grammar
  // break on the most-replayed moment of every chapter card. Phase 1.5: the
  // card's message fades over ~450ms as he starts the exit, so the text has
  // left the frame before he reaches it. The ghost numeral and room stay.
  // FIX M6 — the exit window lengthens to ≥2.6s (was 1.95s): at W+160 travel
  // the 1.95s stride phase-lock visibly shuffled against the entrance's
  // cadence. The card now cuts before the walk completes — he exits mid-stride
  // on the hard cut, which is how every chapter-out in the film reads.
  // U-06 (frame-review P1.9) — with CHAPTER_CARD_DUR at 3600 the choreography
  // fits as designed: walk 1.5s + rehearsed point 1.2s + blade exit 0.9s.
  const EXIT_AT = Math.max(2700, durMs - 2600);
  // L14 (BGA visual review) — the message now HOLDS through the figure's exit
  // and only clears in the last 340ms before the hard cut. The old fade began
  // ~450ms into the exit, leaving 0.6-0.9s of near-empty branded slab at the
  // act boundary — a natural retention dip inviting the swipe. (Benchmark:
  // the cut is the highest-attention instant; keep the card's payload until
  // the blade takes the frame.)
  const exitFade = tMs < durMs - 340 ? 1 : clamp01((durMs - tMs) / 340);
  // AUDIT I-03 — schedule the signature light on chapter-open beats: the
  // volumetric pass sits BEHIND the card on every walk-on (8 cards ≈ 34s of
  // runtime), so the cinematic look is no longer confined to host scenes.
  godRays(ctx, W, H, tMs, { alpha: 0.26, x: W * 0.30, soft: true }); // UP-V3 — soft sheaf (the slab read cut the title on all 8 cards)
  drawChapterCard(ctx, W, H, tMs, durMs, index, title, 0, totalChapters, exitFade);
  const groundY = H * 0.88;
  const rigScale = 2.3;
  // [A4 fix — THREE BLOCKING VARIANTS] all 8 cards ran the identical walk-in /
  // point / walk-out choreography (the review's "an event eight times is
  // wallpaper"). The blocking now cycles by card index: v0 enters from the
  // LEFT and stops at the classic mark; v1 enters from the RIGHT (mirrored
  // facing, exit right); v2 delays in longer and stops deeper at W*0.20. The
  // rehearsed point at the measured title is unchanged — only the approach
  // grammar rotates (benchmark: the act boundary is the highest-attention
  // instant; repeating identical blocking converts it into wallpaper).
  const variant = ((index % 3) + 3) % 3;
  const homeX = variant === 1 ? W * 0.885 : variant === 2 ? W * 0.20 : W * 0.115;
  // L-08 — the exit is the most-rehearsed move in the film: it starts earlier
  // and gets a full-stride window (was compressed into ≤1500ms — the skating
  // read) so the stride cadence matches the walk-on
  // L-08 — the exit is the most-rehearsed move in the film: it starts earlier
  // and gets a full-stride window (was compressed into ≤1500ms — the skating
  // read) so the stride cadence matches the walk-on.
  // FLAW A4 (BGA visual review) — the walk clock stretches 1500 → 2200ms: with
  // the ±20° stride re-lock the walk lands at ~1.1 strides/s (presenter pace)
  // with zero slide; the rehearsed point compresses to 0.5s and the blade
  // exit keeps its 0.9s (2.2 + 0.5 + 0.9 = 3.6s card, unchanged).
  // R4 (visual audit) — the walk-on rebuild: (a) the walk STARTS at -260 —
  // one full figure-width further off-frame — so the head is never half-clipped
  // by the left edge while the body straddles it (S6, verified 78.2-78.5s);
  // (b) the clock shortens to 1600ms so the rehearsed point keeps ≥1.1s of
  // the 3.6s card; (c) he walks in FACING the direction of travel
  // (flipScale 1 during the walk — the old -1 mirror walked him backward into
  // frame, a moonwalk read on all 8 cards) and the 120ms paper turn stays at
  // the stop, where it still reads as a plant-and-settle.
  const WALK_MS = 1600;
  let px = homeX;
  let pose: Pose;
  if (tMs < WALK_MS) {
    // walk-on from fully off-frame, facing travel
    // UPG-10 — delay-in: he holds OFF-frame for the first 18% of the clock
    // (the render caught his head straddling the left edge at ~0.8s on every
    // card), then crosses in one stride. Zero-slide is preserved because the
    // stride phase rides the same delayed progress (UPG-5).
    const w = walkIn(tMs, variant === 1 ? W + 520 : -520, homeX, WALK_MS, rigScale, index, { delayIn: variant === 2 ? 0.32 : 0.2 }); // UP-V2 — same off-frame guarantee for the chapter-card walk-on (rig 2.3); [A4] side + delay follow the variant
    px = w.x;
    pose = w.pose;
  } else if (tMs < EXIT_AT) {
    // stopped centre-left, turned to the title, presenting it
    pose = poseAt(`chapter-${index}`, tMs - WALK_MS, tMs, [], []);
    applyMood(pose, 'calm');
    // FIX M2 — the rehearsed title point is the deliberate full-extension
    // beat. P-2 fix (visual audit + panel round 2) — fullExtend is RETIRED
    // here: with the rod-solve, fullExtend pins the tip to a fixed ~230-local
    // radius, and the title's left edge (≈130 local from the shoulder) sits
    // INSIDE that radius — the 3-pass solve oscillated and the arm pointed at
    // the ceiling (verified 799.6s). The carriage-bend solve lands the tip ON
    // the glyph at any distance — contact truth beats pose preference.
    // UP-V9 (F-AD2) — the rehearsed beat alternates by chapter: odd chapters
    // PRESENT the title with the open palm, even chapters POINT it with the
    // baton — eight cards stop reading as one stamped repeat.
    companionArm(pose, homeX, groundY, rigScale, titleTarget, (index % 2 === 1 ? 'present' : 'point') as 'point' | 'present', { tipLen: ROD_LEN_LOCAL });
    // FIX C10 — the walk-on OWNS both arms: the near hand points at the title
    // (companionArm above), the far arm takes a deliberate quiet rest instead
    // of whatever gesture poseAt hashed for this sentence id (the old hash
    // could raise the far hand to head height holding a cuff sliver — the
    // "salute with a toothpick" read at the most-replayed moment).
    pose.lAU = -13;
    pose.lAL = 11;
    pose.look = clamp((titleTarget.x - homeX) / 420, -1, 1);
  } else {
    // UP-4.1 (review report) — the walk-across exit is RETIRED: the figure
    // STOPS at his mark, the light blade crosses HIM (0.5s) and the card cuts.
    // Eight identical full-frame walks become one blade beat, and the exit no
    // longer walks the far arm's cuff across the chest (A7's mid-stride read).
    const exitAge = tMs - EXIT_AT;
    // [REVIEW FIX F-12] the exit is a WALK-OFF again, not a dissolve: the old
    // branch kept him planted at his mark and faded alpha 1 → 0 over 420ms —
    // eight act boundaries ended with the presenter vanishing mid-point
    // (verified on every chapter card, e.g. t≈114.5-118.1s). He now turns and
    // walks out toward the near edge over the exit window at the film's
    // ~1-stride/s cadence (zero-slide, same walkIn clock), facing his travel;
    // the light blade still crosses him and the card cuts mid-stride — an
    // exit motion, not a render glitch. (Report Part 2 F-12 / design choice:
    // the film's own walk grammar, zero-slide stride law.)
    const EXIT_MS = Math.max(300, durMs - EXIT_AT);
    const wOut = walkIn(exitAge, homeX, variant === 1 ? W + 560 : -560, EXIT_MS, rigScale, index, { delayIn: 0 });
    pose = wOut.pose;
    const outX = wOut.x;
    tagGraphic('figure', () => drawStickman(ctx, outX, groundY, rigScale, tMs, {
      pose,
      flipScale: variant === 1 ? 1 : -1, // facing travel — he walks back out the way he came ([A4] v1 exits right)
      faceScale: 1.15, // UP-1a (report): head ≤ ~18% of rendered height at host rig
      reflection: true,
      rimBoost: 0.06,
      alpha: 1,
      vel: { lean: 0, rootY: 0, rAL: 0, rAU: 0 },
    }, 2));
    lightBlade(ctx, W, H, clamp01(exitAge / 500));
    return;
  }
  // AUDIT C-08 — the paper turn: with R4 the walk-in already faces travel, so
  // the flip follows the variant ([A4] v1 walks right-to-left, mirrored).
  const flipScale = variant === 1 ? -1 : 1;
  let velTurn = { lean: 0, rootY: 0, rAL: 0, rAU: 0 };
  if (tMs >= WALK_MS - 60 && tMs < WALK_MS + 240) {
    const age = tMs - (WALK_MS - 60);
    const overshoot = Math.sin(clamp01(age / 120) * Math.PI / 2) * Math.exp(-Math.max(0, age - 120) / 130);
    pose.lean += -6 * overshoot; // away from travel (+x) — plant and settle
  }
  if (tMs >= WALK_MS && tMs < WALK_MS + 300) {
    const pPrev = poseAt(`chapter-${index}`, Math.max(0, tMs - 90 - WALK_MS), tMs - 90, [], []);
    velTurn = { lean: pose.lean - pPrev.lean, rootY: 0, rAL: 0, rAU: 0 };
  }
  tagGraphic('figure', () => drawStickman(ctx, px, groundY, rigScale, tMs, {
    pose,
    flipScale,
    faceScale: 1.15, // UP-1a (report): head ≤ ~18% of rendered height at host rig // C-02 — same mobile face floor as the host scenes
    reflection: true,
    rimBoost: 0.06,
    vel: velTurn,
    // CR-4/QC-4 — the card walk-on lands with the same contact squash as the
    // host beats: feet plant, body compresses and settles into the point.
    impactT: tMs >= WALK_MS && tMs < WALK_MS + 900 ? WALK_MS : undefined,
  }, 2));
}

// ── U4 (visual review Part 3) — the face-cam insert ──────────────────────────
// The film had zero full-frame character moments; every premium character-led
// explainer cuts to the face at the emotional turns. hostSceneFace stages the
// Principal at rig 4.4 — headline only (no kicker, no plates, no companion),
// voStyle-driven face, breathing idle with the talk visemes at full read.
// Wired in script-data on three peaks (SEC verdict, $5.1M reveal, final lines)
// via beat splits at the named sentence boundaries.
export function hostSceneFace(g: SceneCtx): void {
  const { ctx, W, H, t, beat, speaking, wordTimes, wordTexts, sentenceId, prevSentenceId, sentenceT } = g;
  paintStage(ctx, W, H, t, {
    tone: beat.voStyle === 'urgent' ? 'down' : 'gold',
    keyLight: { x: W * 0.5, y: H * 0.30, r: W * 0.46 },
    sheen: 0.5,
  });
  godRays(ctx, W, H, t, { alpha: 0.32, x: W * 0.5 });
  goldDust(ctx, W, H, t, 19, 1.1);
  // R2/U-05 — a TRUE close-up: at rig 4.4 the head band occupied only ~18% of
  // frame height with ~60% torso (verified 437.5s) — the film's three emotional
  // peaks read as medium shots. Rig 6.6 with the ground at 2.05H frames the
  // head + shoulders: the head band fills ~28% of the frame (eyes on the
  // upper third), the Kurzgesagt/After-Skool close-up convention for
  // emotional beats. Head top ≈300px — clear of the 110px safe band.
  const groundY = H * 2.05;
  const rigScale = 6.6;
  // S5 (review fix) — the emotional push-in: 1.00 -> 1.05 across the beat,
  // pivoting on the eyes (W/2, H*0.30) so the framing tightens on the face
  // instead of drifting off it
  const pushS = 1 + 0.05 * clamp01(g.t / Math.max(1, g.d));
  ctx.save();
  ctx.translate(W * 0.5, H * 0.30);
  ctx.scale(pushS, pushS);
  ctx.translate(-W * 0.5, -H * 0.30);
  const pose = poseAt(sentenceId ?? `face-${g.chapterIdx}`, sentenceT ?? t, t,
    speaking ? wordTimes : [], speaking ? wordTexts : [], prevSentenceId,
    // breathing idle carries the close-up; a scripted gesture still wins
    g.gesture ?? 'rest');
  applyMood(pose, beat.voStyle, t, g.chapterIdx);
  // [E3 fix] the alternate state lands on the film's final emotional peak:
  // the closing face-cam ("Only what you kept") plays bare-faced — glasses
  // off — the character's quietest register. The two earlier peaks keep the
  // signature eyewear.
  pose.noGlasses = g.chapterIdx === 8;
  // QC-4 (review) - the insert never ends mid-viseme: in the last 600ms of
  // the beat the talk envelope closes, so the film's final human frames
  // hold a composed mouth into the cut (the frozen gasp at 22:38 was the
  // last frame the end screen inherited).
  if (g.beatP != null && g.beatP > 0.93) pose.mouth = 0;
  // the camera reads the FACE: raise the visible head channel so the brow/mouth
  // strikes register at 1080p (the viseme machinery already exists)
  pose.brow = clamp(pose.brow + 0.15, -0.6, 0.9);
  // REVIEW FIX (CA-4) — the close-up read weary: 'reveal'/'calm' moods ride
  // lid 0.10-0.20 and the 6.6x rig multiplied the droop into closed-looking
  // eyes (verified t=430s). The three emotional inserts now keep composed,
  // open eyes — the lid channel drops one step at face-cam only.
  pose.lid = Math.max(0, pose.lid - 0.08);
  const vel = { lean: 0, rootY: 0, rAL: 0, rAU: 0 };
  // vignette-free key pool keeps the face plane bright (U7 law holds here too)
  tagGraphic('figure', () => drawStickman(ctx, W * 0.5, groundY, rigScale, t, {
    pose,
    faceScale: 1.3,
    reflection: false,
    rimBoost: 0.2,
    vel,
    wordTimes: speaking ? wordTimes : [],
    wordTexts: speaking ? wordTexts : [],
    beatT: g.beatT,
  }, 7));
  ctx.restore(); // S5 push-in
}
