/**
 * AURUM scenes — The Synthesis (save assets + close).
 * stepUp · hierarchy · fiveQuestions · endScreen
 */

import { SceneCtx } from './scene-context';
import { PALETTE, RECEDE, rgba, setFont, wrapText, glassCard, roundRect, goldFillText, FONT_DISPLAY, FONT_UI, kicker, chip, diamond, goldRule, drawAlphaGlyph, tagGraphic } from './theme';
import { clamp01, easeOutCubic, springTo, hash01, entClock } from './easing';
import { goldDust, impactRing, softBloom, godRays, bokehField, floatY, focusPing, sentenceEdgeSweep } from './fx';
import { panelTitle } from './charts';
import { paintStage } from './stage';
import { restageHotZone, stage3 } from './pacing';
import { dataSceneFigure } from './scenes-figure';

// ── the quietest fact: stepped-up basis ──────────────────────────────────────
export function stepUpScene(g: SceneCtx): void {
  const { ctx, W, H, t } = g;
  paintStage(ctx, W, H, t, { keyLight: { x: W * 0.108, y: g.H * 0.55, r: W * 0.5 }, tone: 'gold' }); // U5 (audit) — gold key pool so the figure separates from the room
  godRays(ctx, W, H, t, { alpha: 0.5, x: W * 0.25 });
  goldDust(ctx, W, H, t, 51, 1.2);
  // S10 (visual audit) — the headline block shifts right of the figure span:
  // at x=W*0.10 the figure's head (rig 2.3 + faceScale 1.8 reaches ~y245-460,
  // x 120-295) grazed and occluded the gold line "is often patience."
  // (verified 1240s). The block now starts at W*0.30 — clear of the presenter
  // at any data-scene rig — with the card below unaffected (top y 480).
  // (Benchmark: the figure-span ownership law — headline and head never
  // share pixels.)
  kicker(ctx, 'The quietest, most powerful fact', W * 0.30, 220, clamp01(t / 500));
  const bigA = clamp01((t - 300) / 700);
  ctx.save();
  ctx.globalAlpha = bigA;
  setFont(ctx, 76, 700, FONT_DISPLAY);
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText('The best tax strategy in America', W * 0.30, 320);
  goldFillText(ctx, 'is often patience.', W * 0.30, 412, 76, 700, FONT_DISPLAY);
  ctx.restore();
  // stepped-up basis visual: gains wiped (S-05 — card shifts right of the
  // figure margin; the headline above stays clear of his head)
  // review fix #52 — the card's proof lines rise to 30px: a 35s hold's key
  // card must hold the phone floor.
  // S4/U4 (audit) — the 35s hold reveals the card's proof lines ONE PER
  // SENTENCE (line k enters at sentence k; before that it is not drawn), so
  // the save asset re-answers the narration instead of holding one layout.
  const wa = clamp01((t - 1200) / 700);
  const siSU = g.sentenceIdx ?? -1;
  // U5/P1 (frame-quality audit) — the 35.6s hold renders THREE compositions:
  // stage 0 wide, stage 1 the proof card at full ink (headline recedes 0.85),
  // stage 2 the card scales 1.05 about its centre (the save-asset payoff).
  // editMap [1,3] registered on the beat (script-data).
  const stSU = stage3(g.sentenceIdx, [1, 3]);
  const lineEnt = (k: number) => g.sentenceIdx != null
    ? (siSU > k ? 1 : siSU === k ? clamp01((g.sentenceT ?? 0) / 500) : 0)
    : clamp01((t - 1500 - k * 1400) / 700);
  if (wa > 0) {
    ctx.save();
    ctx.globalAlpha = wa;
    if (stSU === 2) {
      ctx.translate(W * 0.24 + 390, 630);
      ctx.scale(1.05, 1.05);
      ctx.translate(-(W * 0.24 + 390), -630);
    }
    glassCard(ctx, W * 0.24, 480, 780, 300, { r: 18, goldEdge: true });
    setFont(ctx, 28, 700, FONT_UI);
    // U-02 — the save-card header holds the contrast floor
    ctx.fillStyle = PALETTE.inkMuted;
    ctx.fillText('HELD UNTIL DEATH (TAXABLE ACCOUNT)', W * 0.24 + 40, 540);
    // embedded gains row → struck through (sentence 1)
    const l1 = lineEnt(1);
    if (l1 > 0) {
      ctx.save();
      ctx.globalAlpha = l1;
      setFont(ctx, 40, 700, FONT_DISPLAY);
      ctx.fillStyle = PALETTE.inkSoft;
      ctx.fillText('every embedded gain — wiped', W * 0.24 + 40, 620);
      ctx.strokeStyle = rgba(PALETTE.inkFaint, 0.85); // F-51 — a GREEN strike read as celebrating a deletion; neutral ink reads as erasure
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(W * 0.24 + 36, 606);
      ctx.lineTo(W * 0.24 + 36 + 624 * l1, 606 + 6 * l1);
      ctx.stroke();
      ctx.restore();
    }
    // stepped-up basis line (sentence 2)
    const l2 = lineEnt(2);
    if (l2 > 0) {
      ctx.save();
      ctx.globalAlpha = l2;
      setFont(ctx, 30, 600, FONT_UI);
      ctx.fillStyle = PALETTE.up;
      ctx.fillText('stepped-up basis · 2025 law: $15M/person estate exemption', W * 0.24 + 40, 684);
      ctx.restore();
    }
    // donate line (sentence 3)
    const l3 = lineEnt(3);
    if (l3 > 0) {
      ctx.save();
      ctx.globalAlpha = l3;
      setFont(ctx, 30, 600, FONT_UI);
      ctx.fillStyle = PALETTE.inkSoft;
      ctx.fillText('donate appreciated shares: the gain disappears + deduction on top', W * 0.24 + 40, 734);
      ctx.restore();
    }
    ctx.restore();
  }
  // UP-4 — the 35s hold's hand restage (report §3.2 UP-4 call site): the proof
  // card is the beat's hot zone; the D17 sweep marks its perimeter at every
  // sentence boundary so the save-asset hold never reads as a slideshow.
  restageHotZone(ctx, { x: W * 0.24, y: 480, w: 780, h: 300 }, g.sentenceT, { ping: true });
  // S-05 — the Principal presents the quietest fact (report §6.4)
  dataSceneFigure(g, 2.1, {
    seed: 51,
    mode: 'present',
    // FIX F9 pattern — the ping lands on the card's TOP EDGE (the side facing
    // the figure), never on the strikethrough text row inside it.
    focal: () => ({ x: W * 0.24 - 6, y: 630 }),
  });
}

// ── G8 — THE HIERARCHY (save asset, hold) ────────────────────────────────────
const TIERS = [
  {
    tier: 'TIER 1', title: 'Location + systematic TLH', verdict: 'DO FIRST', tone: 'gold',
    sub: '≈ 0.25–1.0%/yr combined · regime-dependent · decays as portfolios age',
  },
  {
    tier: 'TIER 2', title: 'The wrapper', verdict: 'DO ALWAYS', tone: 'up',
    sub: 'ETFs / low-turnover index in taxable · ordinary-income assets sheltered · labels optional',
  },
  {
    tier: 'TIER 3', title: 'DI · exchange funds · long-short', verdict: 'ONLY WITH A REASON', tone: 'platinum',
    sub: 'a concentration · a liquidity event · gains that need offsetting',
  },
];
export function hierarchyScene(g: SceneCtx): void {
  const { ctx, W, H, t, s } = g;
  paintStage(ctx, W, H, t, {});
  kicker(ctx, 'The hierarchy · screenshot this', W * 0.10, 180, clamp01(t / 400));
  const titleA = clamp01((t - 150) / 500);
  ctx.save();
  ctx.globalAlpha = titleA;
  goldFillText(ctx, 'The After-Tax Hierarchy', W * 0.10, 260, 72, 800, FONT_DISPLAY);
  ctx.restore();

  const hold = s.hold ?? 5200;
  // AUDIT K-02 — the grid used to run y 340→830: TIER 3 sat straight under
  // the caption pill (top ≈ 796 for two rows) and was painted over mid-
  // sentence on the scene the kicker calls "screenshot this". Grid shifted
  // up and tightened.
  // U11 (review fix #60) — the 53.7s hold splits into TIERS and BENCHMARK
  // phases (script-data sceneKeys); each phase is a hard cut with fresh
  // entrances.
  // review fix #54 — the grid rises again (y 292, pitch 156, h 138): TIER 3
  // now ends at y=742, 54px above the 2-row caption pill (the old 34px
  // clearance gave the caption's 1.12 word-punch zero margin).
  const phaseH = (s.phase ?? 'both') as 'tiers' | 'benchmark' | 'both';
  if (phaseH !== 'benchmark') {
    // S4/U4 (audit) — the 40s hold lights the tiers ONE PER SENTENCE: the
    // narration walks tier 1 → 2 → 3 (sentences 1-3, 4-6, 7+), so the hot
    // tier carries full ink + a gold edge while the others sit at the recede
    // floor — a felt layout change per sentence on the save asset.
    const siH = g.sentenceIdx ?? -1;
    const hotTier = siH < 0 ? -1 : siH <= 3 ? 0 : siH <= 6 ? 1 : 2;
    TIERS.forEach((tr, i) => {
      // T-1 fix — the tier stack rides the entrance contract (the save asset
      // is complete inside ~1.2s of the cut; was 500+i·900 over 700ms).
      const ent = entClock(t, i * 2);
      if (ent <= 0) return;
      const hot = i === hotTier;
      ctx.save();
      ctx.globalAlpha = ent * (hot || siH < 0 ? 1 : RECEDE.cardGlass);
      const x = W * 0.10, y = 292 + i * 156, w = W * 0.80, h = 138;
      const e = springTo(0.94, 1, Math.max(0, t - 500 - i * 900), 160, 15);
      // R2/U-07 — the hot tier LIFTS: a 7% spring on the card the narration
      // is walking (fresh at every sentence boundary), the same recomposition
      // grammar heartbeat uses at its editIdx boundary — the 55s save-asset
      // hold now changes composition per sentence instead of only dimming
      // neighbours and sweeping an edge. (5% measured at ±4px — below the
      // panel's visibility floor; 7% lands at ~10px, a felt emphasis move.)
      const hotLift = hot && siH >= 0 ? easeOutCubic(clamp01((g.sentenceT ?? 0) / 450)) : 0;
      const eH = e * (1 + 0.07 * hotLift);
      ctx.translate(x + w / 2, y + h / 2);
      ctx.scale(eH, eH);
      // L-01 — the card is drawn AT THE ORIGIN of the scaled sandwich (as
      // secCase/trapTile already do). The old un-translate by half the card SIZE
      // re-added (x, y): every tier card rendered at exactly (2x, 2y) — Tier 2
      // cut by the frame edge, Tier 3 never visible.
      const lx = -w / 2, ly = -h / 2;
      glassCard(ctx, lx, ly, w, h, {
        r: 16,
        alpha: hot && siH >= 0 ? 1 : 1,
        goldEdge: tr.tone === 'gold' || hot,
        border: hot ? rgba(PALETTE.gold, 0.55) : tr.tone === 'up' ? rgba(PALETTE.up, 0.4) : tr.tone === 'platinum' ? rgba(PALETTE.steel, 0.35) : undefined,
      });
      // tier diamond
      diamond(ctx, lx + 56, ly + h / 2, 15, tr.tone === 'gold' ? PALETTE.goldBright : tr.tone === 'up' ? PALETTE.up : PALETTE.steel);
      setFont(ctx, 28, 800, FONT_UI);
      // U-02 — tier labels are narration-critical; inkMuted holds the 3:1 floor
      ctx.fillStyle = PALETTE.inkMuted;
      ctx.fillText(tr.tier, lx + 92, ly + 44);
      setFont(ctx, 36, 700, FONT_DISPLAY);
      ctx.fillStyle = PALETTE.ink;
      ctx.fillText(tr.title, lx + 92, ly + 88);
      setFont(ctx, 30, 600, FONT_UI);
      ctx.fillStyle = PALETTE.inkSoft; // F31 (report): save-asset sub-lines at the 30px floor + one value up
      ctx.fillText(tr.sub, lx + 92, ly + 120);
      // verdict chip (right)
      chip(ctx, tr.verdict, lx + w - 320, ly + h / 2 - 26, { size: 28, gold: tr.tone === 'gold' });
      ctx.restore();
    });
    // T-2 fix — the hierarchy's tier block sweeps its edge on every sentence
    // boundary: the save asset re-answers the narration on the long hold.
    sentenceEdgeSweep(ctx, { x: W * 0.10, y: 292, w: W * 0.80, h: 450 }, g.sentenceT);
  } else {
    // S44 fix (review report) — the benchmark phase kept the frame to the
    // footer while the tier CARDS vanished (the "screenshot this" save asset
    // dissolved at exactly the moment the narration says "hold that
    // thought"). The tiers stay on screen at the 0.72 recede floor behind the
    // footer, so the save asset is complete for the whole 8s hold.
    // B1 fix (frame-review §A1/P1.1) — the branch drew at (lx,ly)=(-w/2,-h/2)
    // WITHOUT the translate the tiers branch performs, so every card rendered
    // at negative screen coordinates (the QA gate caught TIER 1 at x(-675..)).
    // The sandwich is restored here, and the alpha stacking is gone: glass at
    // RECEDE.cardGlass, text at full ink (U-01) so the receded cards hold the
    // phone contrast floor instead of dissolving.
    TIERS.forEach((tr, i) => {
      ctx.save();
      ctx.globalAlpha = 0.92; // F-13 — the 0.82 recede dissolved the "screenshot this" asset during its own payoff hold
      const x = W * 0.10, y = 292 + i * 156, w = W * 0.80, h = 138;
      ctx.translate(x + w / 2, y + h / 2);
      const lx = -w / 2, ly = -h / 2;
      glassCard(ctx, lx, ly, w, h, {
        r: 16,
        alpha: 1,
        goldEdge: tr.tone === 'gold',
        border: tr.tone === 'up' ? rgba(PALETTE.up, 0.4) : tr.tone === 'platinum' ? rgba(PALETTE.steel, 0.35) : undefined,
      });
      diamond(ctx, lx + 56, ly + h / 2, 15, tr.tone === 'gold' ? PALETTE.goldBright : tr.tone === 'up' ? PALETTE.up : PALETTE.steel);
      setFont(ctx, 28, 800, FONT_UI);
      ctx.fillStyle = PALETTE.inkMuted;
      ctx.fillText(tr.tier, lx + 92, ly + 44);
      setFont(ctx, 36, 700, FONT_DISPLAY);
      ctx.fillStyle = PALETTE.ink;
      ctx.fillText(tr.title, lx + 92, ly + 88);
      setFont(ctx, 28, 500, FONT_UI);
      ctx.fillStyle = PALETTE.inkMuted;
      ctx.fillText(tr.sub, lx + 92, ly + 120);
      chip(ctx, tr.verdict, lx + w - 320, ly + h / 2 - 26, { size: 28, gold: tr.tone === 'gold' });
      ctx.restore();
    });
  }
  // S3 (review fix) — THE CALLBACK SEAL: on the benchmark phase the film's
  // signature gold gap curve returns as a miniature seal beside the footer —
  // the closing act reprises the opening's central metaphor (the gap between
  // gross and after-tax) instead of re-listing tiers as text only (report
  // S3: 'the closing act could reprise the gap curve'; benchmark: callback
  // structure consolidates the argument).
  if (phaseH === 'benchmark') {
    const cbA = clamp01((t - 700) / 600);
    if (cbA > 0) {
      ctx.save();
      ctx.globalAlpha = cbA;
      const cx0 = W * 0.775, cy0 = 132, cw0 = 250, ch0 = 148;
      glassCard(ctx, cx0, cy0, cw0, ch0, { r: 14, goldEdge: true, fill: 'rgba(12,17,32,0.72)' });
      tagGraphic('band', () => {
        // the gap fill between the two curves (the film's hero image, small)
        const xL = cx0 + 26, xR = cx0 + cw0 - 26, yB = cy0 + ch0 - 26, yT = cy0 + 26;
        const gapG = ctx.createLinearGradient(xL, yB, xR, yT);
        gapG.addColorStop(0, rgba(PALETTE.gold, 0.05));
        gapG.addColorStop(1, rgba(PALETTE.gold, 0.38));
        ctx.beginPath();
        ctx.moveTo(xL, yB - 4);
        ctx.quadraticCurveTo(cx0 + cw0 * 0.55, yB - 10, xR, yT + 34);
        ctx.lineTo(xR, yT + 22);
        ctx.quadraticCurveTo(cx0 + cw0 * 0.55, yB - 34, xL, yB - 16);
        ctx.closePath();
        ctx.fillStyle = gapG;
        ctx.fill();
        // gold curve + red dashed curve
        ctx.strokeStyle = PALETTE.goldBright;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(xL, yB - 4);
        ctx.quadraticCurveTo(cx0 + cw0 * 0.55, yB - 10, xR, yT + 34);
        ctx.stroke();
        ctx.strokeStyle = rgba(PALETTE.down, 0.9);
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 6]);
        ctx.beginPath();
        ctx.moveTo(xL, yB - 16);
        ctx.quadraticCurveTo(cx0 + cw0 * 0.55, yB - 34, xR, yT + 22);
        ctx.stroke();
        ctx.setLineDash([]);
      });
      goldFillText(ctx, '$5.1M', cx0 + 22, cy0 + 34, 26, 800, FONT_DISPLAY);
      setFont(ctx, 22, 600, FONT_UI);
      ctx.fillStyle = PALETTE.inkMuted;
      ctx.fillText('the gap, 25 yrs', cx0 + 86, cy0 + 30);
      ctx.restore();
    }
  }

  // FIX F2 — the footer no longer shares the title band. The title's RIGHT
  // edge is measured at runtime; the footer becomes a corner block whose left
  // edge starts 48px past it, wrapped to fit [titleRight+48, W−120].
  // U11 — the footer IS the benchmark phase's own composition.
  // S14 (frame-quality audit) — the corner block becomes a GLASS BLOCK: the
  // three bare right-aligned lines read as crowding beside the 72px title
  // (verified t≈1332s). Two wrapped lines inside a gold-edged glass chip —
  // a deliberate annotation block, not floating text.
  const fa = phaseH === 'benchmark'
    ? clamp01((t - 300) / 600)
    : clamp01((t - 500 + 3 * 900 + 200) / 600) * (phaseH === 'both' ? 1 : 0);
  if (fa > 0) {
    ctx.save();
    ctx.globalAlpha = fa;
    setFont(ctx, 72, 800, FONT_DISPLAY);
    const titleRight = W * 0.10 + ctx.measureText('The After-Tax Hierarchy').width;
    setFont(ctx, 28, 600, FONT_UI);
    const zoneX = Math.min(titleRight + 48, W - 700);
    const zoneW = (W - 120) - zoneX;
    const fl: string[] = [];
    wrapText(ctx, 'Benchmark to beat: plain index ETF held for decades ≈ 0.3%/yr drag', zoneW - 48, 28, 600, FONT_UI).forEach((ln) => fl.push(ln));
    wrapText(ctx, 'Complexity is a cost you pay every year.', zoneW - 48, 28, 600, FONT_UI).forEach((ln) => fl.push(ln));
    glassCard(ctx, zoneX - 28, 176, zoneW + 56, 44 + fl.slice(0, 2).length * 34, { r: 14, goldEdge: true, shadow: false });
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.textAlign = 'left';
    fl.slice(0, 2).forEach((ln, i) => ctx.fillText(ln, zoneX, 216 + i * 34));
    ctx.textAlign = 'left';
    ctx.restore();
  }
}

// ── G9 — THE FIVE QUESTIONS (save asset) ─────────────────────────────────────
const QUESTIONS = [
  'Show me my after-tax return for the last three years.',
  'What did distributions cost me last year, in dollars?',
  'Where is my asset location written down — and why?',
  'How often do you scan for losses, across which accounts — and who checks the wash sales?',
  'If I liquidated today, what\'s the embedded tax bill — and what\'s the plan to shrink it?',
];
// AN-2/U5 (premium review) — the second state per sentence: while a question
// is being asked, its plain-English ANSWER lands on the hot card in the
// second half of the sentence, so the 37s hold advances TWO states per
// sentence (highlight → answer stamp) instead of one highlight jump per ~5s.
const ANSWERS = [
  'in writing · three years',
  'one dollar figure',
  'one page · which accounts',
  'a schedule · a named checker',
  'one number · the deferral plan',
];
export function fiveQuestionsScene(g: SceneCtx): void {
  const { ctx, W, H, t } = g;
  paintStage(ctx, W, H, t, { keyLight: { x: W * 0.108, y: g.H * 0.55, r: W * 0.5 } }); // U5 (audit) — gold key pool so the figure separates from the room
  kicker(ctx, 'The five questions · send these', W * 0.10, 170, clamp01(t / 400));
  ctx.save();
  ctx.globalAlpha = clamp01((t - 150) / 500);
  goldFillText(ctx, 'Ask whoever manages your money.', W * 0.10, 250, 62, 800, FONT_DISPLAY);
  ctx.restore();
  QUESTIONS.forEach((q, i) => {
    // U4.1 — each question pulses exactly when IT is asked: the questions are
    // sentences 2-6 of the beat (after the two intro sentences), so the hot
    // question is sentenceIdx − 2 and each card's entrance is keyed to its
    // asking sentence, not an evenly-staged timer.
    const qIdx = (g.sentenceIdx ?? -1) - 2;
    const asksNow = qIdx === i;
    const asked = qIdx > i;
    const ent = g.sentenceIdx != null
      ? (asked ? 1 : asksNow ? clamp01((g.sentenceT ?? 0) / 500) : 0)
      : clamp01((t - 700 - i * 800) / 500);
    // S4/U4 (audit) — the empty open: during the two intro sentences the
    // question stack waits on stage as ghost cards at the recede floor, so
    // the beat's first ten seconds carry the save asset instead of a bare
    // title + figure over a two-thirds-empty frame (S20, verified 1345s).
    // R-S20 — ALL five cards preroll as ghosts (the old preroll ghosted only
    // Q1, leaving the lower stack empty for ~10s).
    const preroll = (g.sentenceIdx ?? -1) >= 0 && (g.sentenceIdx ?? -1) < 2;
    // F30 (report): the full stack stays on stage — future questions ghost at
    // half the recede floor while a question is being asked, so the save
    // asset never shows a 4/5-empty frame
    const futureGhost = qIdx >= 0 && !asked && !asksNow;
    const entEff = Math.max(ent, (preroll || futureGhost) ? RECEDE.cardGlass * 0.76 : 0); // F-53 — 0.41 rendered Q5 as an invisible row; 0.62 keeps the pre-roll ghost readable but quiet
    if (entEff <= 0) return;
    const hot = asksNow;
    ctx.save();
    // AUDIT R-03 — strip to the hot element: asked questions recede to a
    // quiet card while the one being asked carries the frame.
    // FIX F1 (frame audit) — recede floor 0.45→0.55: text-bearing cards never
    // drop below the 0.55 legibility floor on the navy room.
    ctx.globalAlpha = entEff * (asked && !hot && qIdx >= 0 ? RECEDE.cardGlass : 1);
    // S-05 — question cards sit right of the figure margin.
    // UP-6 (review report) — question text 24→28px; the card grows 92→96 and
    // the stack re-pitches to 96 starting at y=296 so FIVE cards still end at
    // 776 — ABOVE the caption guard (786): 104px cards would have pushed Q5
    // to 868, behind the caption pill (K-02 law). Documented deviation.
    const x = W * 0.24, y = 296 + i * 96, w = W * 0.66, h = 96;
    glassCard(ctx, x, y, w, h, {
      r: 14,
      shadow: false,
      alpha: asked && !hot && qIdx >= 0 ? RECEDE.cardGlass : 1,
      fill: hot ? rgba(PALETTE.gold, 0.10) : 'rgba(255,255,255,0.045)',
      border: hot ? rgba(PALETTE.gold, 0.55) : undefined,
    });
    // number
    diamond(ctx, x + 52, y + h / 2, 13, hot ? PALETTE.goldBright : rgba(PALETTE.inkMuted, 0.8));
    setFont(ctx, 28, 800, FONT_UI);
    // AUDIT T-07 — the question numbers are the narrated anchor of each card:
    // inkFaint vanished on phones, inkMuted holds the contrast floor
    ctx.fillStyle = hot ? PALETTE.goldBright : PALETTE.inkMuted;
    ctx.fillText(String(i + 1), x + 88, y + h / 2 + 10);
    // review fix #55 + UP-6 — the questions WRAP to two lines instead of
    // truncating; 28px through wrapText, vertically centred.
    setFont(ctx, 28, 600, FONT_UI);
    ctx.fillStyle = hot ? PALETTE.ink : PALETTE.inkSoft;
    const qlines = wrapText(ctx, q, w - 260, 28, 600, FONT_UI);
    qlines.forEach((ln, li) => {
      const yoff = qlines.length === 1 ? 9 : (li - (qlines.length - 1) / 2) * 32 + 9;
      ctx.fillText(ln, x + 130, y + h / 2 + yoff);
    });
    ctx.restore();
    // U3.3 + A9/UP-6 fix — focus ping on the question being asked: radius
    // 130→96, and (reviewer occlusion pass) the ring moves to the QUESTION
    // NUMBER zone (x+88) so it frames the datum instead of floating over its
    // own sentence text.
    if (asksNow && (g.sentenceT ?? 9999) < 340) {
      focusPing(ctx, x + 76, y + h / 2, g.sentenceT, 56);
    }
    // T-2 fix — the asked card's edge sweep marks the question per sentence
    if (hot) {
      sentenceEdgeSweep(ctx, { x, y, w, h }, g.sentenceT);
      // AN-2/U5 — the ANSWER STAMP: the second felt state per sentence. The
      // stamp lands right-aligned inside the hot card at sentenceT 2.2s with
      // a 16px slide-in, so every asking sentence advances highlight → answer.
      const stampT = g.sentenceT ?? 0;
      if (stampT > 2200) {
        const sa = clamp01((stampT - 2200) / 360);
        ctx.save();
        ctx.globalAlpha = sa * entEff;
        ctx.translate((1 - easeOutCubic(sa)) * 16, 0);
        const label = ANSWERS[i] ?? '';
        setFont(ctx, 26, 800, FONT_UI);
        const tw = ctx.measureText(label).width + 44;
        const sx = x + w - 56 - tw;
        ctx.strokeStyle = rgba(PALETTE.goldBright, 0.75);
        ctx.lineWidth = 1.6;
        roundRect(ctx, sx, y + h / 2 - 23, tw, 46, 23);
        ctx.fillStyle = rgba(PALETTE.gold, 0.12);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = PALETTE.goldBright;
        ctx.textAlign = 'center';
        ctx.fillText(label, sx + tw / 2, y + h / 2 + 9);
        ctx.textAlign = 'left';
        ctx.restore();
      }
    }
  });
  // S-05 — the Principal presents each question as it is asked (report §6.4):
  // palm open at the hot card, idle stance during the two intro sentences
  dataSceneFigure(g, 2.1, {
    seed: 52,
    mode: 'present',
    focal: (si) => {
      const q = si - 2;
      if (q < 0 || q > 4) return null;
      return { x: W * 0.24 + 70, y: 296 + q * 96 + 48 };
    },
  });
  // footer (top-right, above the re-pitched question stack; never behind the
  // caption pill) — arrives after Q5
  const fa = g.sentenceIdx != null
    ? ((g.sentenceIdx ?? 0) >= 7 ? clamp01((g.sentenceT ?? 0) / 500) : 0)
    : clamp01((t - 700 - 5 * 800) / 600);
  if (fa > 0) {
    ctx.save();
    ctx.globalAlpha = fa;
    setFont(ctx, 28, 600, FONT_DISPLAY);
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.textAlign = 'right';
    ctx.fillText('A good advisor answers all five.', W - 120, 200);
    ctx.fillText('A great one already did.', W - 120, 240);
    ctx.textAlign = 'left';
    ctx.restore();
  }
}

// ── end screen (YouTube-safe) ────────────────────────────────────────────────
export function endScreenScene(g: SceneCtx): void {
  const { ctx, W, H, t, channelName, nextVideoTitle } = g;
  paintStage(ctx, W, H, t, { tone: 'gold' });
  godRays(ctx, W, H, t, { alpha: 0.45, x: W * 0.25 });
  goldDust(ctx, W, H, t, 61, 1.1);
  bokehField(ctx, W, H, t, 9, true, 1);

  const ent = springTo(0.9, 1, Math.min(900, t), 140, 15);
  // FLAW B13 (BGA visual review) — the 8.2s hold had only the α draw-on and
  // god-rays. The card now breathes (±6px), its gold edge re-pulses every
  // ~1.2s, and a ping rides the kicker — the end hold keeps moving without
  // touching the YouTube-safe layout.
  const breathe = Math.sin(t / 2600) * 6;
  // next-video teaser card (left 55%)
  ctx.save();
  ctx.globalAlpha = clamp01(t / 400);
  const x = W * 0.06, y = H * 0.22, w = W * 0.52, h = H * 0.56;
  ctx.translate(x + w / 2, y + h / 2);
  ctx.scale(ent, ent);
  ctx.translate(-w / 2, -h / 2);
  ctx.translate(0, breathe);
  glassCard(ctx, 0, 0, w, h, { r: 22, goldEdge: true });
  // the re-pulsing gold edge
  const pulse = 0.5 + 0.5 * Math.sin(t / 1200);
  ctx.strokeStyle = rgba(PALETTE.goldBright, 0.30 + 0.30 * pulse);
  ctx.lineWidth = 2;
  roundRect(ctx, 3, 3, w - 6, h - 6, 20);
  ctx.stroke();
  kicker(ctx, 'Watch next', 60, 90, clamp01((t - 300) / 400));
  // UP-V4 — the ping no longer stamps a ring over the "WATCH NEXT" words
  // (verified t≈1420s); it marks the card's quiet interior instead.
  if (t > 1400) focusPing(ctx, x + w - 150, y + h * 0.52, (t - 1400) % 2400, 72);
  // UP-V4 — the dead interior: the film's last 8s carry a payload (the four
  // levers as chips) in the card's empty middle band instead of bare glass.
  {
    const recapA = clamp01((t - 1900) / 500);
    if (recapA > 0) {
      ctx.save();
      ctx.globalAlpha = recapA;
      setFont(ctx, 22, 800, FONT_UI);
      try { (ctx as any).letterSpacing = '4px'; } catch { /* noop */ }
      ctx.fillStyle = PALETTE.inkMuted;
      ctx.fillText('THE FOUR LEVERS', 60, h * 0.52 - 26);
      try { (ctx as any).letterSpacing = '0px'; } catch { /* noop */ }
      const recapChips = ['1 · Location', '2 · Harvest', '3 · Wrapper', '4 · Advanced'];
      // G3 (review fix) — the recap chips rise to the 26px phone floor (were
      // 22px, the smallest text in the film, on the frame viewers screenshot);
      // pitch widens to fit the wider pills.
      recapChips.forEach((lb, i) => chip(ctx, lb, 60 + i * 186, h * 0.52, { size: 26, gold: false }));
      ctx.restore();
    }
  }
  setFont(ctx, 54, 700, FONT_DISPLAY);
  ctx.fillStyle = PALETTE.ink;
  wrapText(ctx, nextVideoTitle, w - 120, 54, 700, FONT_DISPLAY).forEach((ln, i) => {
    ctx.fillText(ln, 60, 180 + i * 68);
  });
  // R8/S13 (visual audit) — the tagline printed TWICE in the same frame (here
  // at the card foot AND under the SUBSCRIBE chip, verified 1419s). The card
  // keeps a quiet provenance line; the tagline itself lives only under the
  // subscribe chip — one reading, one CTA.
  setFont(ctx, 28, 600, FONT_UI);
  ctx.fillStyle = PALETTE.inkMuted;
  ctx.fillText('Every figure on screen carries its source.', 60, h - 80);
  ctx.restore();

  // channel mark (right — YouTube end elements live top-right; we keep bottom-right free)
  // QC-3 (premium review) — ONE brand device: the old frame stacked the
  // channel-name lockup + the α glyph + the SUBSCRIBE chip (three marks where
  // the identity-lock law says one — and it is the frame viewers screenshot).
  // The text lockup and its rule are retired; the α glyph IS the brand mark.
  ctx.save();
  ctx.globalAlpha = clamp01((t - 500) / 500);
  goldRule(ctx, W * 0.78, H * 0.30, 420, clamp01((t - 700) / 600));
  // the brand α — the ONE shared brand vector, drawn on (D16)
  drawAlphaGlyph(ctx, W * 0.78 - 72, H * 0.46 + 52, 104, PALETTE.gold, 8, clamp01((t - 900) / 800));
  // SB-9 fix (visual audit) — the right half gets a real call-to-action: a
  // gold subscribe chip under the brand glyph fills the empty column and
  // gives the end hold a browse-driver (the audit's endScreen finding).
  const subA = clamp01((t - 1500) / 500);
  if (subA > 0) {
    ctx.save();
    ctx.globalAlpha = subA;
    chip(ctx, 'SUBSCRIBE', W * 0.78, H * 0.62, { size: 30, gold: true, center: true });
    setFont(ctx, 26, 600, FONT_UI); // G3 — phone text floor 26px
    ctx.fillStyle = PALETTE.inkMuted;
    // S1-class gate fix (after-sweep) — the provenance line rises with the
    // chip (H·0.74 baseline = 799 design, past the 786 caption guard; with
    // the layered drift it landed at screen 806 inside the pill zone,
    // t≈1420s). Chip + line now sit at H·0.62/0.70 — clear of the guard.
    ctx.fillText('Every number sourced. Both sides, always.', W * 0.78, H * 0.70);
    ctx.restore();
  }
  ctx.textAlign = 'left';
  ctx.restore();
}
