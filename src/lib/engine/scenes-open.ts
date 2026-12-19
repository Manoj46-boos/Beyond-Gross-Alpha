/**
 * AURUM scenes — openings, statements and the closing movement.
 * coldOpen · gapBars · titleCard · statement · turnCard · quietBeat ·
 * policyRisk · finalLines · circleBack · stampCard
 */

import { SceneCtx } from './scene-context';
import { PALETTE, rgba, setFont, wrapText, glassCard, roundRect, goldFillText, FONT_DISPLAY, FONT_UI, goldRule, chip, fitText, kicker, diamond, tagGraphic } from './theme';
import { clamp01, easeOutCubic, easeInOutCubic, springTo, hash01, fmtMoney } from './easing';
import { goldDust, impactRing, softBloom, microShake, spinToken, floatY, focusPing, lightBlade, godRays, scalePunch } from './fx';
import { drawStatement, statementAnchor } from './textfx';
import { panelTitle, barRow, labelColWidth } from './charts';
import { paintStage } from './stage';
import { dataSceneFigure, nearLanding } from './scenes-figure';

// ── G1 — the split statement (cold open + full-circle close) ────────────────
function splitStatement(
  ctx: CanvasRenderingContext2D, W: number, H: number, t: number, alpha: number,
  mode: 'full' | 'compact', stage = 2, stageA = 1,
): void {
  const cardW = mode === 'full' ? 660 : 560;
  const cardH = 330;
  const gap = 90;
  // BUG-1 (user report) — in 'full' mode the centred layout put card one's
  // left edge at x=255, INSIDE the presenter's standing zone (body spans
  // ~25-400): the film's opening seconds rendered him standing on the
  // statement. 'full' shifts right of the figure zone (x0 = 460); 'compact'
  // (the figure-less finale) keeps the centred composition.
  const x0 = mode === 'full' ? Math.max((W - cardW * 2 - gap) / 2, 460) : (W - cardW * 2 - gap) / 2;
  const y0 = mode === 'full' ? 300 : 330;
  const e = easeOutCubic(clamp01(t / 900));
  ctx.save();
  ctx.globalAlpha = alpha;

  // AUDIT K-05 stage 2 — spotlight dim: the room falls back, the two
  // outcomes come forward (drawn before the cards so they paint over it)
  if (stage >= 2) {
    ctx.save();
    ctx.globalAlpha = alpha * 0.42 * stageA;
    ctx.fillStyle = '#05080F';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    // [REVIEW FIX F-24] the numerals → split-statement switch is a real
    // composition change inside the film's first 30 seconds; the film's own
    // transition grammar (light blade) marks it as an ADVANCE, not a
    // re-promise. [J2 fix] the double pass read as a bright stripe flash over
    // the dimmed hook room — ONE pass at a wider, softer amplitude marks the
    // same advance without flashing (benchmark: a transition must not compete
    // with the payoff it introduces).
    lightBlade(ctx, W, H, Math.min(1, stageA * 1.6));
  }
  // stage 2 — the cards breathe toward the viewer as the delta lands
  if (stage >= 2 && stageA > 0) {
    const sc = 1 + 0.045 * stageA;
    ctx.translate(W / 2, y0 + cardH / 2);
    ctx.scale(sc, sc);
    ctx.translate(-W / 2, -(y0 + cardH / 2));
  }

  for (let i = 0; i < 2; i++) {
    // P0-1 (BGA visual review) — the hook pre-rolls: both cards arrive at 30%
    // alpha on frame 0 with the count-up running by 120ms. The old clocks
    // (t−200−i·320 / 800, count at t−500) spent the film's first 0.9s on
    // emptiness inside the 3-second hook window. (Benchmark: hooks are
    // decided in the first 3s — drop-off is steepest there.)
    // UP-6 — the pre-roll contract was aspirational: at t=0 the raw clock
    // computes ent=0 for BOTH cards ((0−40)/700 < 0), so the rendered frame 0
    // was an empty navy void with only the footnote line — the worst possible
    // poster frame. A hard 30%/24% floor across the first 120ms put the two
    // statements ON the first frame, and the clock takes over from 120ms.
    // S6/U6 (BGA visual audit) — 30% was still a DIM poster frame: the floor
    // rises to 85%/80% so frame 0 is a READABLE hook (the 3-second decision
    // window), and the count-up starts 35% in on frame 0.
    const ent = Math.max(t < 120 ? 0.85 - i * 0.05 : 0, easeOutCubic(clamp01((t - 40 - i * 160) / 700)));
    if (ent <= 0) continue;
    const x = x0 + i * (cardW + gap);
    const good = i === 0;
    ctx.save();
    ctx.globalAlpha = alpha * ent;
    ctx.translate(0, (1 - ent) * 34);
    glassCard(ctx, x, y0, cardW, cardH, { r: 20, goldEdge: good, border: good ? rgba(PALETTE.gold, 0.35) : rgba(PALETTE.down, 0.4) });
    // statement header
    setFont(ctx, 28, 700, FONT_UI);
    try { (ctx as any).letterSpacing = '4px'; } catch { /* noop */ }
    ctx.fillStyle = PALETTE.inkFaint;
    ctx.textAlign = 'center';
    ctx.fillText('PORTFOLIO STATEMENT', x + cardW / 2, y0 + 52);
    try { (ctx as any).letterSpacing = '0px'; } catch { /* noop */ }
    setFont(ctx, 28, 600, FONT_UI);
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.fillText('$2,000,000 · 8% gross · 25 years', x + cardW / 2, y0 + 92);
    // the number — UP-6: the count rides the same pre-roll (a $0.0M
    // start on frame 0 read as a broken render); S6/U6 — it opens 35% in on
    // frame 0 so the hook's numbers are already counting.
    const countP = Math.max(t < 120 ? 0.35 : 0, clamp01((t - 120 - i * 160) / 1100));
    const value = good ? 13700000 : 8600000;
    const shown = fmtMoney(value * countP, 1);
    setFont(ctx, 96, 800, FONT_DISPLAY);
    ctx.textAlign = 'center';
    if (good) {
      goldFillText(ctx, shown, x + cardW / 2, y0 + 205, 96, 800, FONT_DISPLAY, 'center');
    } else {
      const g = ctx.createLinearGradient(0, y0 + 130, 0, y0 + 220);
      g.addColorStop(0, '#F08A8D');
      g.addColorStop(1, PALETTE.down);
      ctx.fillStyle = g;
      ctx.fillText(shown, x + cardW / 2, y0 + 205);
    }
    ctx.textAlign = 'left';
    // gross-return line
    setFont(ctx, 28, 600, FONT_UI);
    ctx.fillStyle = PALETTE.inkFaint;
    ctx.textAlign = 'center';
    ctx.fillText(good ? 'after-tax compounding intact' : 'after 2%/yr tax drag', x + cardW / 2, y0 + 250);
    ctx.textAlign = 'left';
    ctx.restore();
  }
  // AUDIT K-05 stage 1 — a gold connector binds the two outcomes into one
  // story (same money, two tax lines) — arrives with the stamp, not before
  if (stage >= 1) {
    const ca = (stage === 1 ? stageA : 1) * clamp01((t - 1400) / 400);
    if (ca > 0) {
      ctx.save();
      ctx.globalAlpha = alpha * ca * 0.9;
      ctx.strokeStyle = rgba(PALETTE.gold, 0.85);
      ctx.lineWidth = 1.6;
      ctx.setLineDash([2, 7]);
      ctx.beginPath();
      ctx.moveTo(x0 + cardW + 16, y0 + 205);
      ctx.lineTo(x0 + cardW + gap - 16, y0 + 205);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = PALETTE.goldBright;
      for (const cx2 of [x0 + cardW + 16, x0 + cardW + gap - 16]) {
        ctx.beginPath();
        ctx.arc(cx2, y0 + 205, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
  // center stamp — SAME PORTFOLIO (above the cards, never overlapping them);
  // AUDIT K-05 — lands on stage 1 (the "same portfolio" sentences), not at t+1.5s
  const stampT = t - 1500;
  if (stage >= 1 && stampT > 0) {
    const stampE = clamp01(stampT / 260) * (stage === 1 ? stageA : 1);
    const shake = microShake(t, 1500, 7);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(W / 2 + shake.dx, (mode === 'full' ? 214 : 244) + shake.dy);
    ctx.rotate(-0.035);
    ctx.scale(stampE, stampE);
    setFont(ctx, 34, 800, FONT_UI);
    try { (ctx as any).letterSpacing = '6px'; } catch { /* noop */ }
    const label = 'SAME PORTFOLIO · SAME MARKET · 25 YEARS';
    const tw = ctx.measureText(label).width + 64;
    ctx.strokeStyle = rgba(PALETTE.gold, 0.9);
    ctx.lineWidth = 2.6;
    roundRect(ctx, -tw / 2, -34, tw, 68, 8);
    ctx.stroke();
    ctx.fillStyle = rgba(PALETTE.gold, 0.14);
    ctx.fill();
    ctx.fillStyle = PALETTE.goldBright;
    ctx.textAlign = 'center';
    ctx.fillText(label, 0, 12);
    try { (ctx as any).letterSpacing = '0px'; } catch { /* noop */ }
    ctx.restore();
    void e;
  }
  // AUDIT K-05 stage 2 — the delta payoff restages the frame: $5,100,000
  // ($13,700,000 − $8,600,000) lands under the cards with the impact ring —
  // the number the whole episode is titled after, on its own composition
  if (stage >= 2) {
    const da = stageA;
    ctx.save();
    ctx.globalAlpha = alpha * da;
    setFont(ctx, 24, 700, FONT_UI);
    try { (ctx as any).letterSpacing = '6px'; } catch { /* noop */ }
    ctx.fillStyle = PALETTE.inkFaint;
    ctx.textAlign = 'center';
    ctx.fillText('THE DIFFERENCE — THE FEE LINE, COMPOUNDING', W / 2, y0 + cardH + 42);
    try { (ctx as any).letterSpacing = '0px'; } catch { /* noop */ }
    const dg = ctx.createLinearGradient(0, y0 + cardH + 58, 0, y0 + cardH + 118);
    dg.addColorStop(0, '#F08A8D');
    dg.addColorStop(1, PALETTE.down);
    setFont(ctx, 68, 800, FONT_DISPLAY);
    ctx.fillStyle = dg;
    ctx.fillText('$5,100,000', W / 2, y0 + cardH + 116);
    ctx.textAlign = 'left';
    ctx.restore();
    impactRing(ctx, W / 2, y0 + cardH + 88, t, 3600, 150, 0.8 * da, PALETTE.down);
  }
  // footnote — L-07: exponents are COMPOSED (raised 62%-size runs), not raw
  // U+2075 codepoints: Manrope lacks them, so they used to render through
  // whatever fallback font the OS supplied — glyph mixing across machines.
  const supMap: Record<string, string> = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9' };
  const raw = 'Illustration: $2M × 1.08²⁵ vs $2M × 1.06²⁵ — 2% annual tax drag';
  const runs: { text: string; sup?: boolean }[] = [];
  for (const ch of raw) {
    if (supMap[ch] != null) {
      const last = runs[runs.length - 1];
      if (last?.sup) last.text += supMap[ch];
      else runs.push({ text: supMap[ch], sup: true });
    } else {
      const last = runs[runs.length - 1];
      if (last && !last.sup) last.text += ch;
      else runs.push({ text: ch });
    }
  }
  const baseSize = 30, supSize = Math.round(baseSize * 0.62), supRaise = Math.round(baseSize * 0.38);
  // FIX E1 (frame audit) — the footnote sat 14px under the stage-2 delta
  // kicker with ~190px x-overlap: the film's most important number landed in
  // a pile of overlapping text. Moving the delta block lower would push the
  // $5,100,000 numeral past CAPTION_SAFE_TOP (786), so the premium handoff is
  // a CROSS-FADE: as the delta block arrives (stage 2), the footnote yields
  // the band — the payoff number always owns the composition.
  // review fix #9 — the footnote is the film's trust line: full alpha,
  // inkSoft, 30px (was inkFaint at 0.8 alpha — sub-legible on phones exactly
  // when the video asks to be believed).
  const fnYield = stage >= 2 ? 1 - clamp01(stageA * 3) : 1; // GATE FIX — the footnote drops below the ghost floor BEFORE the kicker clears 0.35: no co-visibility window
  ctx.globalAlpha = alpha * fnYield;
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.textAlign = 'left';
  const totalW = runs.reduce((acc, r) => {
    setFont(ctx, r.sup ? supSize : baseSize, r.sup ? 700 : 500, FONT_UI);
    return acc + ctx.measureText(r.text).width;
  }, 0);
  let fx = W / 2 - totalW / 2;
  for (const r of runs) {
    setFont(ctx, r.sup ? supSize : baseSize, r.sup ? 700 : 500, FONT_UI);
    ctx.fillText(r.text, fx, r.sup ? y0 + cardH + 56 - supRaise : y0 + cardH + 56);
    fx += ctx.measureText(r.text).width;
  }
  ctx.restore();
}

export function coldOpenScene(g: SceneCtx): void {
  const { ctx, W, H, t, s, beatT } = g;
  const mode = s.mode ?? 'numbers';
  // U4.5 — reworked for the retention cliff: beat 1 opens on the SPLIT
  // STATEMENT (both cards + the stamp land inside 3 seconds) arriving on a
  // 1.5s light blade; beat 2 cuts to the two big numbers. All entrance clocks
  // are beat-local (beatT) so each state animates fresh on its cut.
  if (mode === 'numbers') {
    // S1/K3/A1 (review fix) — the hook lights its presenter: a gold key pool
    // behind the figure so the opening frames carry the brand character, not
    // two numerals on a void (the figure measured near-invisible at t=0-30s).
    paintStage(ctx, W, H, t, { keyLight: { x: W * 0.14, y: H * 0.45, r: W * 0.40 } });
    // the two numbers — U3/S6 (frame-quality audit): the beat cut used to
    // open on ~0.7s of near-empty navy (a1 faded over 900ms from 200ms, a2
    // from 2100ms; verified t≈16s — the figure gesturing at nothing inside
    // the 20-second hook). Both numerals now PRE-ROLL at readable alpha on
    // the cut frame with the count-up running by 120ms — the same entrance
    // contract the split statement already ships. (Benchmark: the 3-second
    // decision window — a beat cut may never open on a void.)
    const a1 = Math.max(beatT < 120 ? 0.85 : 0, easeOutCubic(clamp01((beatT - 40) / 500)));
    const a2 = Math.max(beatT < 120 ? 0.80 : 0, easeOutCubic(clamp01((beatT - 140) / 600)));
    // AUDIT R-01 — the numbers beat held ONE layout for ~16s. Phase 3.1
    // completes the choreography: at the "It left through the tax line"
    // sentences (index ≥3, beat-clock fallback for QA timing), the room
    // dims, the two numbers compress upward, and a gold tax-line band seals
    // the payoff across the hairline — the beat's second composition.
    const tb2 = g.beat as unknown as { startMs?: number; endMs?: number };
    const bd2 = Math.max(9000, (tb2.endMs ?? 16000) - (tb2.startMs ?? 0));
    // review fix #10 + S2 fix (review report) — the second composition now
    // arrives with the SECOND sentence ("Five point one million…", idx ≥1,
    // fallback 35% of the beat): the report flagged the 2.1s→~8s static window
    // (two numerals + caption only) as an 8-second-law miss; the restage now
    // lands ~5.6s on the beat clock and immediately on sentence 2 in QA.
    const restage = g.sentenceIdx != null && g.sentenceIdx >= 1
      ? clamp01((g.sentenceT ?? 0) / 600)
      : clamp01((beatT - bd2 * 0.25) / 600); // S1 — the payoff band arrives at 25% of the beat (was 35%)
    ctx.save();
    if (restage > 0) {
      // [REVIEW FIX F-24] the boundary now lands as the film's own CUT: a
      // 120ms tax-navy dip into the switch + the 5% entrance punch on the
      // arriving composition (the same devices as the CO-4 exhale and the M3
      // beat punch), plus the blade shimmer — the switch reads as an edit,
      // not a slide.
      ctx.fillStyle = `rgba(5,8,15,${0.45 * Math.max(0, 1 - restage / 0.2)})`;
      ctx.fillRect(0, 0, W, H);
      lightBlade(ctx, W, H, clamp01(restage * 1.25));
      lightBlade(ctx, W, H, clamp01(restage * 1.25));
      // S14 (visual audit) — the restage dim drops 0.42 → 0.22: this beat is
      // the film's opening payoff and stacked with the statement-family
      // washes it rendered as the darkest high-stakes window of the film
      // (verified 20s/26s). (Benchmark: the repo's own S-09 dark-stack law —
      // mood must not tax phone viewers in the hook window.)
      ctx.fillStyle = `rgba(5,8,15,${0.22 * restage})`;
      ctx.fillRect(0, 0, W, H);
      // BUG-1 (user report) - the compression was anchored at SCREEN centre,
      // so scaling pulled the numeral cards LEFT over the presenter (the gold
      // card's left edge reached x=128 at deep restage - figure-on-text in the
      // film's most-watched window). Anchored at the CARD BLOCK's centre
      // (W*0.615): the cards compress toward themselves and never cross the
      // figure zone (x<460).
      ctx.translate(W * 0.615, H * 0.52);
      const sc = (1 - 0.10 * restage) * scalePunch(restage * 600, 200, 0.05);
      ctx.scale(sc, sc);
      ctx.translate(-W * 0.615, -H * 0.52);
    }
    ctx.textAlign = 'center';
    // FLAW B6 (BGA visual review) — the two numerals floated in bare navy
    // ("a typographic poster with no environment"). Each numeral now sits on
    // a 0.35-alpha gold-edged glass card anchored at the number's band —
    // staging without stealing the typographic read.
    if (a1 > 0) {
      // PANEL ROUND 2 — cards widen to 760 so both numerals sit fully inside
      // their plates (the $8.6M tail used to cross the red card's edge).
      // U2/SB-1 flourish — the gold card leans toward the presenter during
      // sentence 0 (the "pull the fortune toward camera" beat, settles by 1.9s).
      // the pull HOLDS while he presents the gold card (si 0-1), releasing
      // under the restage crossfade at si 2 — a drag, not a nudge
      const pull = (g.sentenceIdx ?? 0) <= 1 ? easeOutCubic(clamp01((g.sentenceT ?? 0) / 700)) : 0;
      tagGraphic('band', () => glassCard(ctx, W / 2 - 380 - 60 * pull, H * 0.40 - 96 + 6 * pull, 760, 148, { r: 18, alpha: 0.35 * a1, goldEdge: true, shadow: false, fill: 'rgba(255,255,255,0.045)' }));
      ctx.globalAlpha = a1;
      goldFillText(ctx, '$13,700,000', W / 2 - 60 * pull, H * 0.40 + 6 * pull, 110, 800, FONT_DISPLAY, 'center');
      setFont(ctx, 30, 700, FONT_UI);
      ctx.fillStyle = PALETTE.inkMuted; // F16 (report): inkFaint 2.6:1 → inkMuted ≥3:1 contrast floor on the hook's labels
      ctx.fillText('INVESTOR ONE', W / 2 - 60 * pull, H * 0.40 - 110 + 6 * pull);
    }
    if (a2 > 0) {
      // PANEL ROUND 1 — the red-side card read half-rendered next to the gold
      // one: same fill, stronger border so both staging cards read symmetric.
      // U2/SB-1 flourish — on sentence 3 the red card SETS DOWN (12px drop +
      // impact ring): the loser fortune physically lands while the narration
      // states it.
      const settle = (g.sentenceIdx ?? 0) === 3 ? easeOutCubic(clamp01((g.sentenceT ?? 0) / 400)) : 0;
      tagGraphic('band', () => glassCard(ctx, W / 2 - 380, H * 0.64 - 96 + 12 * settle, 760, 148, { r: 18, alpha: 0.5 * a2, shadow: false, fill: 'rgba(255,255,255,0.045)', border: rgba(PALETTE.down, 0.55) })); // F16 (report): 0.35 → 0.5 — the red card reads symmetric with the gold one (benchmark: WCAG-adjacent staging symmetry on the hook frame)
      ctx.globalAlpha = a2;
      // AR-1/U7 (premium review) — the loser numeral lifts out of the mud: a
      // #FFA0A4→#E5484D gradient (the up-family crimson) plus a 2px gold rim
      // halo, so the hook's SECOND fact reads at phone brightness instead of
      // being the darkest element in the frame.
      const g2 = ctx.createLinearGradient(0, H * 0.52, 0, H * 0.66);
      g2.addColorStop(0, '#FFA0A4');
      g2.addColorStop(1, '#E5484D');
      setFont(ctx, 110, 800, FONT_DISPLAY);
      ctx.strokeStyle = rgba(PALETTE.goldBright, 0.32 * a2);
      ctx.lineWidth = 2.4;
      ctx.strokeText('$8,600,000', W / 2, H * 0.64 + 12 * settle);

    // SB-1 (review) — the hook's SECOND beat differentiates itself: a delta
    // device drops in on the empty right rail (gold link line + '−$5.1M' red
    // pill), so the 16s beat boundary delivers a NEW composition instead of
    // replaying beat one's staging for another 15 seconds (rubric SB-1;
    // benchmark: the 0-30s window is the film's steepest retention cliff).
    if (g.t >= 16000) {
      const dA = easeOutBack(clamp01((beatT - 700) / 700));
      if (dA > 0) {
        ctx.save();
        ctx.globalAlpha = dA;
        // link line from the gold card's right edge to the delta pill
        ctx.strokeStyle = rgba(PALETTE.gold, 0.5 * dA);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(W / 2 + 380, H * 0.40 + 6);
        ctx.lineTo(W * 0.855, H * 0.52);
        ctx.stroke();
        ctx.font = '800 44px "Playfair Display", Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = PALETTE.down;
        ctx.fillText('−$5.1M', W * 0.895, H * 0.52 + 14 * dA);
        ctx.font = '700 22px Manrope, Arial, sans-serif';
        ctx.fillStyle = PALETTE.inkMuted;
        ctx.fillText('TO THE TAX LINE', W * 0.895, H * 0.52 + 52);
        ctx.beginPath();
        ctx.arc(W * 0.895 - 118, H * 0.52 + 8, 7, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.down;
        ctx.fill();
        ctx.restore();
      }
    }
      ctx.fillStyle = g2;
      ctx.fillText('$8,600,000', W / 2, H * 0.64 + 12 * settle);
      if (settle > 0.05 && (g.sentenceIdx ?? 0) === 3 && (g.sentenceT ?? 0) < 460) {
        impactRing(ctx, W / 2, H * 0.64 + 96, (g.sentenceT ?? 0), 40, 64, 0.5 * settle, PALETTE.down);
      }
      setFont(ctx, 30, 700, FONT_UI);
      ctx.fillStyle = PALETTE.inkMuted; // F16 (report): contrast floor (see INVESTOR ONE)
      ctx.fillText('INVESTOR TWO', W / 2, H * 0.64 - 112 + 12 * settle);
      // hairline between
      ctx.strokeStyle = rgba(PALETTE.inkSoft, 0.2);
      ctx.beginPath();
      // F-15 — H·0.505: the band's top edge (511) now clears the gold
      // card's bottom border (484) by 27px; the INVESTOR TWO label (575)
      // still clears the band's bottom (545) by 30px. (The audit measured
      // a 5px overlap at H·0.475 — the S16 note's arithmetic was wrong.)
      ctx.moveTo(W * 0.32, H * 0.505);
      ctx.lineTo(W * 0.68, H * 0.505);
      ctx.stroke();
    }
    // FIX F11 — the numbers beat's top/bottom whitespace: the setup facts and
    // the beat's own quiet line frame the two numbers (both verbatim from the
    // VO), so the frame reads composed instead of floating in navy. They ride
    // the restage transform and recede with it.
    const sa = a1 * (1 - restage * 0.35);
    if (sa > 0) {
      ctx.save();
      ctx.globalAlpha = sa;
      chip(ctx, 'SAME $2M · SAME 8% RETURN · SAME 25 YEARS', W / 2, H * 0.155, { size: 26, gold: true, center: true, maxW: 900 });
      ctx.restore();
    }
    // U-11 (frame-review P2.6) — the end-promise chip rides the cold open:
    // the "stay to the end" contract is stated visually in the first minute,
    // not only in the intro line and the 13.5-min re-hook card.
    {
      const pa = clamp01((beatT - 2200) / 500);
      if (pa > 0) {
        ctx.save();
        ctx.globalAlpha = pa * 0.95;
        chip(ctx, 'THE FIVE QUESTIONS AT THE END', W - 660, 96, { size: 24, gold: true });
        ctx.restore();
      }
    }
    const sb = a2 * (1 - restage * 0.45);
    if (sb > 0) {
      ctx.save();
      ctx.globalAlpha = sb;
      setFont(ctx, 30, 600, FONT_DISPLAY);
      ctx.fillStyle = PALETTE.inkSoft;
      ctx.textAlign = 'center';
      ctx.fillText('No crash. No bad pick. No scandal.', W / 2, H * 0.70);
      ctx.textAlign = 'left';
      ctx.restore();
    }
    ctx.restore();
    // AUDIT R-01 — the tax-line seal (full-size, over the dim): the gold
    // band lands where the narration says the money left.
    // SB-1 fix (visual audit) — bandY drops to H·0.49: the old H·0.475 put the
    // band's top edge 5px INTO the gold card's bottom border (verified t=20s);
    // now 11px clear of the card above and 32px clear of the red card below.
    if (restage > 0) {
      // S16 (visual audit) — the band lifts to H·0.475: its bottom edge now
      // clears the "INVESTOR TWO" label by 31px (was 17px — the band, the
      // label and the red card's top border stacked into one block at phone
      // size, verified t=20s). Still 27px below the gold card's bottom border.
      const bandY = H * 0.475;
      const bw = W * 0.42 * easeOutCubic(restage);
      ctx.save();
      ctx.globalAlpha = restage;
      ctx.fillStyle = rgba(PALETTE.gold, 0.14);
      // H2 — the tax-line band IS its label's backdrop (owned)
      tagGraphic('band', () => ctx.fillRect(W / 2 - bw / 2, bandY - 34, bw, 68));
      ctx.strokeStyle = rgba(PALETTE.goldBright, 0.75);
      ctx.lineWidth = 1.6;
      tagGraphic('band', () => ctx.strokeRect(W / 2 - bw / 2, bandY - 34, bw, 68));
      setFont(ctx, 30, 800, FONT_UI);
      try { (ctx as any).letterSpacing = '6px'; } catch { /* noop */ }
      ctx.fillStyle = PALETTE.goldBright;
      ctx.textAlign = 'center';
      ctx.fillText('IT LEFT THROUGH THE TAX LINE', W / 2, bandY + 10);
      try { (ctx as any).letterSpacing = '0px'; } catch { /* noop */ }
      ctx.textAlign = 'left';
      ctx.restore();
      impactRing(ctx, W / 2, bandY, t, 3000, 150, 0.7 * restage, PALETTE.gold);
    }
    void mode; void t;
  } else {
    // the paradox arrives visually in ~3 seconds, on a light-blade arrival
    lightBlade(ctx, W, H, clamp01(beatT / 1500));
    // AUDIT K-05 — the split statement held ONE composition from t≈3s to
    // t≈15s (caption-only change) through the film's highest-retention-
    // leverage window. Phase 3.1 — staged statement events on the BEAT CLOCK
    // (robust to sentence-pacing differences between QA estimates and real
    // TTS): (0-1) the cards land, (2-3) the stamp + connector bind them,
    // (4-5) spotlight dim + the $5.1M delta band re-stage the payoff. Three
    // distinct compositions instead of one, each ≤ ~5s.
    const tb = g.beat as unknown as { startMs?: number; endMs?: number };
    const bd = Math.max(9000, (tb.endMs ?? 14500) - (tb.startMs ?? 0));
    const t1 = Math.min(5000, Math.max(3500, bd * 0.34));
    const t2 = Math.min(10000, Math.max(7000, bd * 0.67));
    const stage = beatT < t1 ? 0 : beatT < t2 ? 1 : 2;
    const stageStart = stage === 0 ? 0 : stage === 1 ? t1 : t2;
    const stageA = clamp01((beatT - stageStart) / 600);
    splitStatement(ctx, W, H, beatT, 1, 'full', stage, stageA);
  }

  // S6/U6 (BGA visual audit) — the hook's human anchor: the Principal
  // witnesses the opening numbers from the first seconds (reveal face,
  // open palm presenting the payoff band), instead of the film's first
  // character appearing at t=36s. Design choice: the report's code anchored
  // the witness in the numbers branch; it sits at the function end so BOTH
  // hook beats carry him (the report's stated effect — "character inside the
  // first seconds"), and the statement cards are declared as obstacles so
  // the present-palm touches their near border, never their text.
  const hookObstacles = (s.mode ?? 'numbers') === 'split'
    ? [
        { x: W / 2 - 705, y: 300, w: 660, h: 330 },
        { x: W / 2 + 45, y: 300, w: 660, h: 330 },
      ]
    : [
        { x: W / 2 - 380, y: H * 0.40 - 96, w: 760, h: 148 },
        { x: W / 2 - 380, y: H * 0.64 - 96, w: 760, h: 148 },
      ];
  // SB-1/U2/CA-1 (premium review) — the presenter now HANDLES the two
  // fortunes instead of gesturing at the empty band between them: sentences
  // 0-1 present the gold card's near edge ($13.7M), sentences 2-3 the red
  // card's ($8.6M) — the palm lands ON the card edge via the present solve,
  // so the hook's figure touches its data within the first seconds.
  const hookCardEdge = (yBand: number) => ({ x: W / 2 - 380 - 12, y: yBand - 18 });
  dataSceneFigure(g, 2.1, {
    seed: 30,
    mood: 'reveal',
    rimBoost: 0.42, // UP-V9 (F-SB2) — the hook's presenter measures 79 mean luma in his region (dark suit on dark room); the rim gain rises so the brand character reads in the first 3 seconds (benchmark: the 3-second decision window)
    mode: 'present', // U2/SB-1 — panel round 2: the point solve aimed the rod off-card at the hook's arc state; the presenting palm + card pull reads correct and safe
    beamObstacles: hookObstacles,
    focal: (si: number) => hookCardEdge(si >= 2 ? H * 0.64 : H * 0.40),
  });
}

// ── G2 — the gap bars ────────────────────────────────────────────────────────
export function gapBarsScene(g: SceneCtx): void {
  const { ctx, W, t } = g;
  panelTitle(ctx, 'The most expensive silence in wealth management', W / 2 - 560, 210, 1120, t / 2400, {
    kickerText: 'BlackRock 2026 · advisor survey',
  });
  // AUDIT K-04 — the tracks used to end at x=1460 (w = W−700), leaving the
  // right third of the frame empty on the most-watched scene in the film.
  // w = 1560 runs the tracks to x≈1800: edge-to-edge composition, no dead third.
  // Reviewer fix (occlusion pass) — the block shifts right of the figure
  // margin (380): at x=240 the row labels sat under the presenter's head.
  // A5/U-10 fix (frame-review §A5/P2.5) — the block shifts right of the
  // figure silhouette (rig 2.1: span right ≈530 at the walk clamp): the row
  // labels at 380 sat under the presenter's head ("ter-tax drives decisions").
  // F-07 sweep fix — the 92% value label rendered to x=1885, 5px into the
  // 40px frame margin (edge-crossing class, gate-caught); the row track
  // shortens 24px so tip + value text clear the margin at any fill.
  const x = 560, w = 1216, y = 400, rh = 130;
  // D17/U4.1 cadence: sentence 0-1 land the two bars, sentence 2 brings the
  // survey chip, sentence 3 draws the gap annotation, later sentences keep a
  // live gold edge on whichever bar is being talked about.
  const idx = g.sentenceIdx ?? 0;
  const fresh = g.sentenceT != null ? clamp01(1 - g.sentenceT / 900) : 0;
  const hotRow = idx <= 1 ? 0 : idx <= 3 ? 1 : (idx % 2 === 0 ? 0 : 1);
  // AUDIT K-03 — barRow returns the filled tip (bx+fw). The old ping sat at a
  // fixed track fraction (x + w·0.62), which on the 17% row floats ~290px past
  // the fill in empty track — a gold ring on nothing, read as a render glitch.
  // UP-7 — one label column for the scene: both tracks share a baseline
  const gapLabelW = labelColWidth(ctx, ['Asked for tax guidance', 'After-tax drives decisions']);
  const tipA = barRow(ctx, { x, y, w, h: rh, label: 'Asked for tax guidance', value: 92, maxV: 100, p: clamp01((t - 100) / 900), t, landT: 1250, tone: 'gold', valueText: '92%', labelColW: gapLabelW, groundY: g.H * 0.86 });
  // R2/U-02 — row B's fill is keyed to sentence 1 when the sentence clock is
  // live: sentence 0 lands row A, sentence 1 lands row B (+ the survey chip),
  // sentence 2+ lights the hot edge, sentence 4 confirms the gap annotation —
  // a layout change per sentence on the 8.1s/state beat instead of both bars
  // landing inside the first 1.5s. QA-estimate mode keeps the beat clock.
  const pB = g.sentenceIdx != null
    ? (g.sentenceIdx >= 2 ? 1 : g.sentenceIdx === 1 ? clamp01((g.sentenceT ?? 0) / 900) : 0)
    : clamp01((t - 650) / 900);
  const tipB = barRow(ctx, { x, y: y + rh + 70, w, h: rh, label: 'After-tax drives decisions', value: 17, maxV: 100, p: pB, t, landT: 2250, tone: 'down', valueText: '17%', labelColW: gapLabelW, groundY: g.H * 0.86 });
  // U4.1 — the survey chip arrives with sentence 2, not with the layout
  if (idx >= 1) {
    const chipA = g.sentenceIdx != null ? clamp01((g.sentenceT ?? 0) / 500) : clamp01((t - 1500) / 500);
    ctx.save();
    ctx.globalAlpha = chipA;
    chip(ctx, 'constantly asked', x + 2, y - 42, { size: 28, gold: true });
    ctx.restore();
    // U3.3 — the eye lands on the FILLED TIP of the bar being narrated
    focusPing(ctx, idx === 1 ? tipB : tipA, (idx === 1 ? y + rh + 70 : y) + rh * 0.5, g.sentenceT, 110);
  }
  // FIX F11 — the right column of the 17% row is empty track at rest: the
  // row's tail carries the narration's own arithmetic ("Only seventeen
  // percent…" ≈ 1 in 6) as a quiet annotated datum, so the wide track reads
  // as composed, not abandoned. Beat-clock entrance (rides with the row),
  // persistent afterwards — including during sentence 0's long opening.
  {
    const ga = clamp01((t - 1900) / 500);
    if (ga > 0) {
      ctx.save();
      ctx.globalAlpha = ga * 0.9;
      // FIX E3 (frame audit) — the diamond sat in the row's vertical CENTER,
      // the same band as the 17% value (tipB+16..tipB+101 after the D4 value
      // rule), and anchored only 90px past the tip: at phone size the value
      // and the annotation read as one jammed line. Anchored at
      // max(tipB+150, x+w*0.34) with the diamond dropped to the row's lower
      // third — the value and the annotation own separate bands.
      const dy2 = y + rh + 70 + rh * 0.78;
      const dx2 = Math.max(tipB + 150, x + w * 0.34);
      diamond(ctx, dx2, dy2, 11, PALETTE.inkMuted);
      setFont(ctx, 26, 600, FONT_UI);
      ctx.fillStyle = PALETTE.inkMuted;
      ctx.fillText('≈ 1 in 6 lets after-tax returns drive decisions', dx2 + 28, dy2 + 9);
      ctx.restore();
    }
  }
  // live gold edge on the bar under discussion
  if (idx >= 2) {
    const hy = hotRow === 0 ? y : y + rh + 70;
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.45 * fresh;
    ctx.strokeStyle = PALETTE.goldBright;
    ctx.lineWidth = 2.2;
    roundRect(ctx, x - 14, hy - 12, w + 28, rh + 24, 14);
    ctx.stroke();
    ctx.restore();
  }
  // the gap annotation — U4.1: enters exactly on sentence 3
  // S16 (visual audit) — the annotation no longer lands while the karaoke
  // caption reads the same arithmetic (the double-read moment): it enters on
  // sentence 4 as a post-sentence confirmation instead of duplicating the
  // words being spoken. (Benchmark: one reading of any number per moment.)
  const gp = g.sentenceIdx != null ? (g.sentenceIdx >= 4 ? clamp01((g.sentenceT ?? 0) / 600) : 0) : clamp01((t - 3400) / 700);
  if (gp > 0) {
    ctx.save();
    ctx.globalAlpha = gp;
    setFont(ctx, 34, 700, FONT_DISPLAY);
    ctx.fillStyle = PALETTE.goldBright;
    ctx.textAlign = 'center';
    ctx.fillText('the 75-point gap', x + w * 0.545, y + rh + 55);
    ctx.textAlign = 'left';
    ctx.restore();
    // U3.3 — focus ping on the newest element (the annotation)
    focusPing(ctx, x + w * 0.545, y + rh + 44, g.sentenceT, 100);
    // MG-2/U7 (premium review) — the gap becomes a DRAWN span: a gold bracket
    // from the 92% tip to the 17% tip. The thesis ("the expensive silence
    // between 92% and 17%") is shown, not only told — the same visual law the
    // signature $5.1M curve already obeys.
    const spanX = Math.max(tipA, tipB) + 44;
    const yA = y + rh * 0.5, yB = y + rh + 70 + rh * 0.5;
    ctx.save();
    ctx.globalAlpha = gp * 0.92;
    ctx.strokeStyle = rgba(PALETTE.goldBright, 0.95);
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(tipA + 14, yA);
    ctx.lineTo(spanX, yA);
    ctx.lineTo(spanX, yB);
    ctx.lineTo(tipB + 14, yB);
    ctx.stroke();
    for (const [ax, ay] of [[tipA + 14, yA], [tipB + 14, yB]]) {
      ctx.fillStyle = PALETTE.goldBright;
      ctx.beginPath(); ctx.arc(ax, ay, 4.4, 0, Math.PI * 2); ctx.fill();
    }
    setFont(ctx, 30, 800, FONT_UI);
    ctx.fillStyle = PALETTE.goldBright;
    ctx.textAlign = 'center';
    ctx.fillText('THE GAP', spanX + 86, (yA + yB) / 2 + 10);
    ctx.textAlign = 'left';
    ctx.restore();
  }
  void fmtMoney;

  // UP-3 (review report) — the Principal presents the film's #2 hook: the
  // index finger rides the FILLED TIP of the bar the sentence is narrating.
  // U-03 (frame-review P2.2) — the body answers both bar landings when it
  // stands within 140px of the landing tip (honest-impact rule).
  // R5 (visual audit) — pointer datum law: the focal is the MEASURED fill tip
  // returned by barRow (tipA/tipB), never a row-width fraction — the old
  // x + w·0.17 + 30 landed mid-LABEL and the baton/laser struck the words
  // "After-tax drives decisions" (S7, verified 45s + the 34.2s burst frame).
  // NOTE: the label columns are deliberately NOT declared as beam obstacles —
  // the beamDatum router snaps to an obstacle's near border, which pointed the
  // marker at the column EDGE instead of the bar tip; with the tip-datum focal
  // the beam passes just above the label caps and lands ON the 17% fill.
  dataSceneFigure(g, 2.1, {
    seed: 30,
    mood: 'reveal',
    mode: 'point',
    impactNear: (pxs: number) => nearLanding(pxs, [tipA, tipB], [1250, 2250], t),
    focal: (si) => (si <= 2
      // F17 (report): the datum sits 26px PAST the fill tip, so the landing
      // ring marks the number, never stamps the fill's edge
      // F17 + R1 (reviewer round 2): 26px past the fill tip AND 38px above
      // the row centre — the ring marks the tip from above the bar, clear of
      // both the fill edge and the "17%" label
      // UP-V2r3 (AF-02b): the condition widens si≤1 → si≤2 so sentence 2 also
      // aims at a live bar tip instead of the annotation coordinates that
      // never draw at three sentences (the aim-at-nothing root cause)
      ? { x: (si === 0 ? tipA : tipB) + 12, y: (si === 0 ? y : y + rh + 70) + rh / 2 } // UP-V2r3 round 2 (AF-02): the datum sits 12px past the fill tip at ROW-CENTRE height — the shaft now travels UNDER row A's label column (the y−8 band still crossed the label text, panel-verified) and lands beside the fill tip, clear of both the value glyphs (inside the fill) and the chip pill.
      // UP-V2r3 (AF-02b): the beat speaks 3 sentences, so the si≥4 annotation
      // gate means sentence 2 aimed at coordinates where NOTHING ever draws
      // (the tip wandered to the survey chip). Sentences 0-2 all aim at the
      // live bar tips; the annotation datum only exists once it can draw.
      : { x: x + w * 0.545, y: y + rh + 55 }),
    // UP-V2r3 (AF-02c) — the survey chip's pill joins the declared rects: the
    // shaft law now keeps the rod body out of the chip's text band.
    // UP-V2r3 round 3 (AF-02) — the two row-label columns join the declared
    // rects: from the far stance the sight line to the 17% tip necessarily
    // crosses the label band, and a sight line that can only cross text must
    // not draw at all (the one-pointer law).
    beamObstacles: [
      { x: x - 12, y: y - 74, w: 320, h: 40 },
      { x, y, w: gapLabelW + 8, h: rh },
      { x, y: y + rh + 70, w: gapLabelW + 8, h: rh },
    ],
  });
}

// ── minimal title card ───────────────────────────────────────────────────────
export function titleCardScene(g: SceneCtx): void {
  const { ctx, W, H, t, s } = g;
  const a = clamp01(t / 500) * clamp01((g.d - t) / 400);
  // AUDIT I-03 — the film's own chapter-open carries the signature light:
  // the volumetric pass sits behind the title, on the same schedule as the
  // walk-on cards, instead of reserving godRays for host scenes alone.
  godRays(ctx, W, H, t, { alpha: 0.32, x: W * 0.30, soft: true }); // UP-V3 — title card joins the soft-sheaf law
  ctx.save();
  ctx.globalAlpha = a;
  ctx.textAlign = 'center';
  goldFillText(ctx, s.title ?? 'AFTER-TAX RETURNS', W / 2, H * 0.47, 104, 800, FONT_DISPLAY, 'center');
  goldRule(ctx, W / 2, H * 0.47 + 48, 620, clamp01((t - 300) / 600));
  setFont(ctx, 30, 600, FONT_UI);
  try { (ctx as any).letterSpacing = '5px'; } catch { /* noop */ }
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.fillText((s.sub ?? '').toUpperCase(), W / 2, H * 0.47 + 110);
  try { (ctx as any).letterSpacing = '0px'; } catch { /* noop */ }
  // review fix #13 — a lower-third presence so the 2.7s title card doesn't
  // float in an empty lower two-thirds (the film's own "no dead third" law):
  // episode microcopy + hairline rule on the same entrance clock.
  const lo3 = clamp01((t - 500) / 600);
  if (lo3 > 0) {
    ctx.save();
    ctx.globalAlpha = lo3;
    setFont(ctx, 26, 600, FONT_UI);
    try { (ctx as any).letterSpacing = '3px'; } catch { /* noop */ }
    ctx.fillStyle = PALETTE.inkMuted;
    ctx.fillText('EPISODE 3 · EVERY FIGURE SOURCED ON SCREEN', W / 2, H * 0.80); // [A7 fix] the "24 MIN" self-reference is gone — the card no longer prints engine telemetry (the runtime belongs to the packaging, not the frame)
    try { (ctx as any).letterSpacing = '0px'; } catch { /* noop */ }
    ctx.strokeStyle = rgba(PALETTE.gold, 0.35);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 210, H * 0.80 - 30);
    ctx.lineTo(W / 2 + 210, H * 0.80 - 30);
    ctx.stroke();
    ctx.restore();
  }
  ctx.textAlign = 'left';
  ctx.restore();
}

// ── R-06 — the mid-roll re-hook (the Lever-3 boundary promise) ───────────────
// The script promised the five questions once, in the intro; session-time
// optimisation lives and dies on a second engineered event near the middle.
// This card + its VO line land at the Lever-3 boundary, restating the
// promise as a visual event so viewers carry it past the advanced tier.
export function rehookScene(g: SceneCtx): void {
  const { ctx, W, H, t } = g;
  // the same signature light the chapter opens carry — the promise reads as
  // an authored beat, not a thrown-up card
  godRays(ctx, W, H, t, { alpha: 0.30, x: W * 0.28, soft: true }); // UP-V3 — rehook joins the soft-sheaf law
  statementAnchor(ctx, W, H, g.chapterIdx, t, '5');
  const a = clamp01(t / 600);
  kicker(ctx, 'HALFWAY · A PROMISE', W * 0.10, 300, a);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.textAlign = 'center';
  goldFillText(ctx, 'Stay for the last five minutes.', W / 2, H * 0.46, 84, 800, FONT_DISPLAY, 'center');
  goldRule(ctx, W / 2, H * 0.46 + 46, 740, clamp01((t - 400) / 600));
  setFont(ctx, 32, 600, FONT_UI);
  try { (ctx as any).letterSpacing = '5px'; } catch { /* noop */ }
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.fillText('THE FIVE QUESTIONS AT THE END GRADE YOUR ADVISOR', W / 2, H * 0.46 + 108);
  try { (ctx as any).letterSpacing = '0px'; } catch { /* noop */ }
  setFont(ctx, 28, 500, FONT_UI);
  ctx.fillStyle = PALETTE.inkMuted;
  ctx.fillText('— before your money is on the line —', W / 2, H * 0.46 + 156);
  ctx.textAlign = 'left';
  ctx.restore();
  // a quiet question-mark diamond row: five ticks, the promise made visual
  // FIX E2 (frame audit) — the row sat at H*0.70 (756) with numerals at 814:
  // the caption pill's top (~796, CAPTION_SAFE_TOP 786) half-covered the
  // numbers whenever captions ran. Lifted to H*0.66 — numerals now clear the
  // pill by ~15px and the row keeps its breathing room above the caption zone.
  const ta = clamp01((t - 800) / 700);
  if (ta > 0) {
    ctx.save();
    ctx.globalAlpha = ta;
    // U8-1 — the promise made countable: the five diamonds fill ONE PER
    // PLAYING SENTENCE (un-lit = ghost ink, lit = gold with a scale punch on
    // the sentence that lights it). The 13.6s single-layout hold gains a felt
    // change every ~2.7s without new layouts.
    // SB-3 (premium review) — the promise now SHOWS THE GOODS: the diamonds
    // ride ON five fanned question cards (Q1..Q5, each with its one-line
    // ask), so the re-hook teases the actual artifact the viewer stays for
    // instead of five abstract ticks.
    const siR = g.sentenceIdx ?? -1;
    const qCards = ['AFTER-TAX RETURN', 'DISTRIBUTION COST', 'ASSET LOCATION', 'LOSS SCANNING', 'EMBEDDED TAX BILL'];
    // REVIEW FIX (t≈810s garble) — the five cards drew 20px labels inside a
    // 158px-wide card; 'AFTER-TAX RETURN' measures ~170px at 20px Manrope, so
    // every label overflowed its card and the five texts printed over each
    // other as one unreadable line. Cards widen to the fan pitch (176px), the
    // label drops to 17px and wraps to two lines inside the card.
    for (let i = 0; i < 5; i++) {
      // [REVIEW FIX F-15/U8] the report's mobile type floors: 168 → 220px
      // cards, 16 → 22px labels on a 30px pitch, fan pitch 176 → 220 — five
      // cards still fit (5 × 220 = 1,100px inside the 1,640px content
      // column). The re-hook's promise cards were sub-legible on a phone
      // (16px labels ≈ 5px at one-third scale), which defeats the beat's job:
      // the audience is asked to stay for exactly these five questions.
      const dx = W / 2 + (i - 2) * 220;
      const lit = i <= siR;
      const justLit = i === siR && (g.sentenceT ?? 9999) < 460;
      const punch = justLit ? 1 + 0.5 * Math.pow(1 - clamp01((g.sentenceT ?? 0) / 460), 2) : 1;
      const cardW = 220, cardH = 96;
      ctx.save();
      ctx.translate(dx, H * 0.66);
      ctx.rotate((i - 2) * 0.05);
      ctx.scale(punch, punch);
      glassCard(ctx, -cardW / 2, -cardH / 2 - 8, cardW, cardH, { r: 12, goldEdge: lit, shadow: false, fill: lit ? 'rgba(212,175,55,0.10)' : 'rgba(255,255,255,0.04)', border: lit ? rgba(PALETTE.goldBright, 0.6) : 'rgba(185,196,216,0.14)' });
      setFont(ctx, 24, 700, FONT_UI);
      ctx.fillStyle = lit ? PALETTE.goldBright : PALETTE.inkSoft;
      ctx.textAlign = 'center';
      ctx.fillText(`Q${i + 1}`, 0, -cardH / 2 + 22);
      // 22px labels on a 30px pitch, wrapped inside the wider card
      setFont(ctx, 22, 700, FONT_UI);
      ctx.fillStyle = lit ? PALETTE.ink : PALETTE.inkMuted;
      wrapText(ctx, qCards[i], cardW - 20, 22, 700, FONT_UI).forEach((ln, li) => {
        ctx.fillText(ln, 0, -cardH / 2 + 54 + li * 30);
      });
      ctx.textAlign = 'left';
      ctx.restore();
      setFont(ctx, 26, 700, FONT_UI);
      ctx.fillStyle = lit ? PALETTE.goldBright : PALETTE.inkSoft;
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), dx, H * 0.66 + 58);
      ctx.textAlign = 'left';
    }
    ctx.restore();
  }
}

// ── full-frame statement (serif) ─────────────────────────────────────────────
export function statementScene(g: SceneCtx): void {
  const { ctx, W, H, t, s } = g;
  // FIX G2 — the statement family anchors at the stronger frame alpha
  drawStatement(ctx, W, H, t, s.lines ?? ['—'], { accentWords: s.accent ?? [], sub: s.sub, ghost: s.ghost, size: s.size, chapterIdx: g.chapterIdx, voidBoost: true });
}

// ── turn card ("Research, not vibes.") ──────────────────────────────────────
export function turnCardScene(g: SceneCtx): void {
  const { ctx, W, H, t, s } = g;
  // FIX G2 — turn card anchors at the stronger frame alpha
  statementAnchor(ctx, W, H, g.chapterIdx, t, s.ghost, { frameBoost: true });
  const lines = s.lines ?? ['—'];
  ctx.save();
  ctx.textAlign = 'center';
  lines.forEach((ln: string, i: number) => {
    const local = t - 150 - i * 420;
    const a = clamp01(local / 500);
    const sc = springTo(0.94, 1, Math.max(0, local), 150, 16);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(W / 2, H * 0.44 + i * 120);
    ctx.scale(sc, sc);
    if (i === lines.length - 1) {
      goldFillText(ctx, ln, 0, 0, 120, 800, FONT_DISPLAY, 'center');
    } else {
      setFont(ctx, 120, 800, FONT_DISPLAY);
      ctx.fillStyle = PALETTE.ink;
      ctx.fillText(ln, 0, 0);
    }
    ctx.restore();
  });
  // gold underline draws under the last line
  const up = clamp01((t - 900) / 700);
  goldRule(ctx, W / 2, H * 0.44 + lines.length * 120 - 60, 480, up);
  ctx.restore();
  // U8-1 — the 92→17 gap counter: the turn card's one living datum ticks per
  // playing sentence (the 92% advice / 17% practice numbers the act opens on).
  const gct = g.sentenceT ?? 0;
  const gcA = clamp01((t - 700) / 500);
  if (gcA > 0) {
    ctx.save();
    ctx.globalAlpha = gcA;
    ctx.textAlign = 'center';
    setFont(ctx, 26, 700, FONT_UI);
    try { (ctx as any).letterSpacing = '3px'; } catch { /* noop */ }
    ctx.fillStyle = PALETTE.inkMuted;
    ctx.fillText('ADVISORS WHO LET AFTER-TAX RETURNS DRIVE DECISIONS', W / 2, 690);
    try { (ctx as any).letterSpacing = '0px'; } catch { /* noop */ }
    const rw = 320;
    const rg = ctx.createLinearGradient(W / 2 - rw / 2, 708, W / 2 + rw / 2, 708);
    rg.addColorStop(0, rgba(PALETTE.gold, 0.04));
    rg.addColorStop(0.5, rgba(PALETTE.goldBright, 0.75));
    rg.addColorStop(1, rgba(PALETTE.gold, 0.04));
    ctx.fillStyle = rg;
    ctx.fillRect(W / 2 - rw / 2, 706, rw, 2.2);
    const pop = springTo(0.82, 1, Math.min(460, Math.max(0, gct)), 190, 15);
    ctx.save();
    ctx.translate(W / 2, 762);
    ctx.scale(pop, pop);
    goldFillText(ctx, '17%', 0, 0, 58, 800, FONT_DISPLAY, 'center');
    ctx.restore();
    ctx.textAlign = 'left';
    ctx.restore();
  }
  void easeInOutCubic;
}

// ── quiet beat (held silence with a whisper line) ────────────────────────────
export function quietBeatScene(g: SceneCtx): void {
  const { ctx, W, H, t, s } = g;
  // FIX F4 (frame audit) — the quiet beat read as a playback error: a
  // near-black room with one dim 44px line, the ruled frame and horizon glow
  // invisible. The label rises to 52px ink and the anchor's horizon glow runs
  // at FULL strength on quiet beats (the room stays alive through the silence).
  statementAnchor(ctx, W, H, g.chapterIdx, t, s.ghost, { glowBoost: true });
  // U9/S7 (frame-quality audit) — luminance floor for the held-silence beat:
  // the audit's first pass used a bg2 wash and the panel MEASURED it darker
  // (28.3 → 27.6 mean luma — bg2 sits UNDER the anchor room's lit gradients).
  // The lift is now a bg3 (lighter navy) veil at 0.55 + the director's
  // quietBeat-only vignette floor (0.36): navy reads as navy, and the frame
  // climbs out of the stalled-stream band. Verified by the dark-frame probe.
  ctx.save();
  ctx.fillStyle = rgba('#1B2742', 0.55); // UP-V9 r2 (F-AR1) — 0.80 stacked with the family veils measured bg luma ~105 (washed); 0.55 lets the midnight navy read as navy while the family veil carries the floor
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  // P0-2 (BGA visual review L3) — keep the silence in the AUDIO, not the
  // pixels: the line sits on a dark-glass gold-edged card so the held-silence
  // frame carries a legible, screenshot-able payload instead of one dim line
  // on near-black (the t=811.5s frame measured bottom-decile brightness — on
  // a phone at auto-brightness it read as a stalled stream, at the SEC story's
  // emotional peak). (Benchmark: contrast floor on held beats.)
  const a = clamp01(t / 250) * clamp01((g.d - t) / 500);
  const w = Math.min(1180, W * 0.66);
  // UP-V9 (F-AA1) — the hold MOVES: the card breathes (±5px sine) and a slow
  // gold rule draws under the line, so sound-off feeds read a living frame
  // instead of a stalled stream (benchmark: visible change every 3-5s).
  const breatheY = Math.sin(t / 1600) * 5;
  ctx.save();
  ctx.globalAlpha = a;
  glassCard(ctx, (W - w) / 2, H * 0.40 + breatheY, w, 150, { r: 18, goldEdge: true, fill: 'rgba(30,42,72,0.92)' }); // UP-V2r3 (AF-12) — the held-silence payload card steps up again: at 0.88 on the lifted room the card still merged; 0.92 on a lighter navy gives the line its own plate
  setFont(ctx, 56, 600, FONT_DISPLAY);
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'center';
  ctx.fillText(s.label ?? '', W / 2, H * 0.40 + 92 + breatheY);
  ctx.textAlign = 'left';
  const ruleE = clamp01((t - 600) / 1400);
  if (ruleE > 0.01) {
    const rw = w * 0.5 * easeOutCubic(ruleE);
    const rg = ctx.createLinearGradient(W / 2 - rw, 0, W / 2 + rw, 0);
    rg.addColorStop(0, rgba(PALETTE.gold, 0));
    rg.addColorStop(0.5, rgba(PALETTE.goldBright, 0.75));
    rg.addColorStop(1, rgba(PALETTE.gold, 0));
    ctx.fillStyle = rg;
    ctx.fillRect(W / 2 - rw, H * 0.40 + 128 + breatheY, rw * 2, 2.4);
  }
  ctx.restore();
}

// ── policy risk statement (Build on it. Don't worship it.) ───────────────────
export function policyRiskScene(g: SceneCtx): void {
  const { ctx, W, H, t, s } = g;
  // U8-1 — the $48B numeral goes living: it re-strikes per playing sentence
  // (the 20.3s hold gains a felt change every ~3s instead of one zoom).
  // Gate-fix: the gauge numeral and the old sub line shared the 753-772 band
  // (the sweep caught a 139px overlap) — the sub's words become the gauge
  // LABEL, so the beat reads "$48B — is a policy choice…" with one datum.
  drawStatement(ctx, W, H, t, s.lines ?? ['—'], {
    accentWords: s.accent ?? [], size: 104,
    chapterIdx: g.chapterIdx, voidBoost: true,
    gauge: { label: 'is a policy choice, not a law of physics', value: '$48B', strikeMs: g.sentenceT ?? 0 },
  });
}

// ── the final lines (earned vs kept) ─────────────────────────────────────────
export function finalLinesScene(g: SceneCtx): void {
  const { ctx, W, H, t } = g;
  // U8 (review fix #56) — the closing lines pass an explicit empty ghost: the
  // film's most-quoted 13 seconds render as clean type, no stray "09" numeral.
  statementAnchor(ctx, W, H, g.chapterIdx, t, '');
  // near-silent room: dimmer stage, dust only
  ctx.save();
  ctx.fillStyle = rgba('#05080F', 0.25);
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  const rows: { text: string; accent?: boolean }[] = [
    { text: 'Gross returns are what you brag about.' },
    { text: 'After-tax returns are what you spend.' },
    { text: 'The market doesn’t keep score of what you earned.' },
    { text: 'Only what you kept.', accent: true },
  ];
  ctx.save();
  ctx.textAlign = 'center';
  rows.forEach((r, i) => {
    // U4 split — the accent line ("Only what you kept.") belongs to the
    // face-cam beat now: on this beat the sentence clock stops at 2, so the
    // gold line stays hidden here (the earned/kept bar remains the payoff).
    if (r.accent && g.sentenceIdx != null && g.sentenceIdx < 3) return;
    const local = t - 100 - i * 950;
    const a = clamp01(local / 600);
    if (a <= 0) return;
    const rise = springTo(22, 0, Math.max(0, local), 130, 15);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(0, rise);
    setFont(ctx, i >= 2 ? 72 : 84, 700, FONT_DISPLAY); // GATE FIX — the 78px rows measured 1816px wide, crossing both 40px margins
    if (r.accent) {
      goldFillText(ctx, r.text, W / 2, H * 0.30 + i * 118, 84, 800, FONT_DISPLAY, 'center');
    } else {
      ctx.fillStyle = i >= 2 ? PALETTE.ink : PALETTE.inkSoft;
      ctx.fillText(r.text, W / 2, H * 0.30 + i * 118);
    }
    ctx.restore();
  });
  ctx.restore();

  // S10/U9 (BGA visual audit) — the dead bottom third: the earned/kept split
  // bar anchors the film's most-quoted 13 seconds (the same dead-third law
  // as K-04/F11). Sits at 742..756 with labels at 776 — inside the caption
  // guard (786) and 20px clear of the caption pill top (796).
  const barP = clamp01((t - 2600) / 700);
  if (barP > 0) {
    const bw = 640, bx = (W - bw) / 2, by = H * 0.30 + 3 * 118 + 52;
    ctx.save();
    ctx.globalAlpha = barP;
    // UP-V9 (F-MG3) — the thesis bar becomes a proper mini-chart: 34px
    // segments with the words INSIDE them (26px ink on the platinum segment,
    // navy-deep on the gold segment) + a gold cap tick on the kept side. The
    // film's last visual thought now reads at phone size as a chart, not a
    // 22px strip (benchmark: mobile type floor 28px; one focal point).
    roundRect(ctx, bx, by, bw * 0.72, 34, 17);
    ctx.fillStyle = rgba(PALETTE.inkSoft, 0.50);
    ctx.fill();
    ctx.strokeStyle = rgba(PALETTE.ink, 0.35);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    roundRect(ctx, bx + bw * 0.72, by, bw * 0.28, 34, 17);
    ctx.fillStyle = PALETTE.goldBright;
    ctx.fill();
    roundRect(ctx, bx + bw * 0.72 + bw * 0.28 - 7, by - 5, 7, 44, 3);
    ctx.fillStyle = PALETTE.goldPale;
    ctx.fill();
    setFont(ctx, 26, 800, FONT_UI);
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText('earned', bx + 22, by + 25);
    ctx.fillStyle = '#14243F';
    ctx.textAlign = 'right';
    ctx.fillText('kept', bx + bw * 0.72 + bw * 0.28 - 20, by + 25);
    ctx.textAlign = 'left';
    ctx.restore();
  }
}

// ── circle back to G1 + comment prompt ───────────────────────────────────────
export function circleBackScene(g: SceneCtx): void {
  const { ctx, W, H, t, s } = g;
  if ((s.mode ?? 'comments') === 'comments') {
    panelTitle(ctx, 'Ask question one. Report back.', W / 2 - 520, 220, 1040, t / 2400, { kickerText: 'Your turn' });
    // UP-7 (review report) — trust & integrity: the three bubbles no longer
    // present INVENTED viewer praise as real comments (a credibility risk the
    // report flagged for distribution). They are now the beat's own prompts —
    // a sent question, an advisor checking, and a typing cursor on the third.
    const bubbles = [
      { text: 'Q1 sent — “after-tax return for the last three years?”', x: W * 0.30, tone: 'gold', typing: false },
      { text: '“What did distributions cost me last year?” — sending this one too', x: W * 0.62, tone: 'platinum', typing: false },
      { text: 'Q5 — typing', x: W * 0.44, tone: 'up', typing: true },
    ];
    bubbles.forEach((b, i) => {
      const ent = clamp01((t - 300 - i * 420) / 600);
      if (ent <= 0) return;
      ctx.save();
      ctx.globalAlpha = ent;
      ctx.translate(0, (1 - easeOutCubic(ent)) * 30 + floatY(t, i, 6, 4200));
      const bw = 560, bh = 126; // F-55 — 120px clipped bubble 2's third text line; 126 fits two lines + padding
      // FLAW B11 (BGA visual review) — the bubbles read dim: default 5% glass
      // + inkSoft 26px. Stronger 9% fill, a visible border, 28px ink text —
      // the prompts hold the phone floor like every save asset.
      glassCard(ctx, b.x - bw / 2, 376 + i * 136, bw, bh, { // K2 — pitch origin lifts 4px: bubble 3's bottom lands at 774, 12px clear of the 786 guard
        r: 60, goldEdge: b.tone === 'gold',
        fill: 'rgba(255,255,255,0.09)',
        border: b.tone === 'gold' ? rgba(PALETTE.gold, 0.4) : rgba(PALETTE.inkSoft, 0.30),
      });
      setFont(ctx, 28, 600, FONT_UI);
      ctx.fillStyle = PALETTE.ink;
      if (b.typing) {
        ctx.fillText(b.text, b.x - bw / 2 + 44, 380 + i * 136 + 50);
        // the typing cursor — a blinking bar (deterministic: 530ms period)
        if (Math.floor(t / 530) % 2 === 0) {
          ctx.fillStyle = PALETTE.goldBright;
          ctx.fillRect(b.x - bw / 2 + 44 + 96, 380 + i * 136 + 28, 2.6, 28);
        }
      } else {
        wrapText(ctx, b.text, bw - 72, 28, 600, FONT_UI).forEach((ln, li) => {
          ctx.fillText(ln, b.x - bw / 2 + 44, 380 + i * 136 + 50 + li * 34);
        });
      }
      ctx.restore();
    });
  } else {
    // [C2 fix — ESCALATED PAYOFF] the 22-minute loop used to close on the SAME
    // two-card composition as the hook (the review's "rerun, not payoff").
    // The payoff now escalates: the delta itself becomes the subject — a gold
    // $5.1M medallion lands BETWEEN the two outcomes with an impact ring and
    // the verdict line, so the viewer who stayed gets the answer, not a recap.
    splitStatement(ctx, W, H, t, 1, 'compact');
    const dA = clamp01((t - 1000) / 500);
    if (dA > 0) {
      const dx = W / 2, dy = 300 + 330 - 40;
      ctx.save();
      ctx.globalAlpha = dA;
      impactRing(ctx, dx, dy, t, 1000, 300, 1.2, PALETTE.gold);
      ctx.translate(dx, dy);
      ctx.rotate(-0.02);
      const bw = 300, bh = 108;
      glassCard(ctx, -bw / 2, -bh / 2, bw, bh, { r: 16, goldEdge: true, fill: 'rgba(26,36,62,0.95)' });
      ctx.textAlign = 'center';
      goldFillText(ctx, '$5.1M', 0, 6, 44, 800, FONT_DISPLAY, 'center');
      setFont(ctx, 20, 700, FONT_UI);
      try { (ctx as any).letterSpacing = '3px'; } catch { /* noop */ }
      ctx.fillStyle = PALETTE.inkSoft;
      ctx.fillText('THE LINE ITEM', 0, 36);
      try { (ctx as any).letterSpacing = '0px'; } catch { /* noop */ }
      ctx.restore();
    }
  }
}

// ── stamp card (verdict slam) ────────────────────────────────────────────────
export function stampCardScene(g: SceneCtx): void {
  const { ctx, W, H, t, s } = g;
  const label = s.label ?? 'NOT REPORTED';
  const sub = s.sub ?? '';
  const stampT = t - 350;
  if (stampT < 0) return;
  const e = easeOutCubic(clamp01(stampT / 240));
  const shake = microShake(t, 350, 9);
  ctx.save();
  ctx.translate(W / 2 + shake.dx, H * 0.42 + shake.dy);
  ctx.rotate(-0.03);
  ctx.scale(2.6 * e + 0.4, 2.6 * e + 0.4);
  setFont(ctx, 56, 800, FONT_UI);
  try { (ctx as any).letterSpacing = '8px'; } catch { /* noop */ }
  const tw = ctx.measureText(label).width + 90;
  ctx.strokeStyle = rgba(PALETTE.down, 0.92);
  ctx.lineWidth = 5;
  roundRect(ctx, -tw / 2, -62, tw, 124, 14);
  ctx.stroke();
  ctx.fillStyle = rgba(PALETTE.down, 0.12);
  ctx.fill();
  ctx.fillStyle = '#F08A8D';
  ctx.textAlign = 'center';
  ctx.fillText(label, 0, 20);
  try { (ctx as any).letterSpacing = '0px'; } catch { /* noop */ }
  ctx.restore();
  if (sub) {
    ctx.save();
    ctx.globalAlpha = clamp01((t - 900) / 400);
    setFont(ctx, 30, 600, FONT_UI);
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.textAlign = 'center';
    ctx.fillText(sub, W / 2, H * 0.42 + 130);
    ctx.textAlign = 'left';
    ctx.restore();
  }
  softBloom(ctx, W, H, t - 350, 320, 0.10);
  impactRing(ctx, W / 2, H * 0.42, t, 350, 240, 1.4, PALETTE.down);
}

// shared painter for scenes that want the stage under their content
export function defaultStage(g: SceneCtx, opts: any = {}): void {
  paintStage(g.ctx, g.W, g.H, g.t, opts);
}
