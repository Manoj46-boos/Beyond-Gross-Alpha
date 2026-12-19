/**
 * AURUM data scenes — Asset Location + Tax-Loss Harvesting (+ SEC drop).
 * locationMap · trapTile · iraSplit · bpsCompare · tlhMechanic · washSale ·
 * waterfall · eraBars · vendorCompare · wealthfrontCase · decayCurve · secCase
 */

import { SceneCtx } from './scene-context';
import { PALETTE, RECEDE, rgba, setFont, wrapText, glassCard, roundRect, goldFillText, FONT_DISPLAY, FONT_UI, kicker, chip, hexLerp, fitText, dimRect, tagGraphic, takeaway, gradientFill, FIGURE_SPAN_PX } from './theme';
import { clamp01, easeOutCubic, easeInOutCubic, springTo, hash01, fmtComma, entClock, chartDrawP } from './easing';
import { goldDust, impactRing, softBloom, glowLine, spinToken, floatY, microShake, focusPing, impactPuff, sentenceEdgeSweep } from './fx';
import { panelTitle, waterfall, donut, column, dotGrid, barRow, statCard, lineChart, labelColWidth, LAST_TITLE_RECT } from './charts';
import { paintStage } from './stage';
import { dataSceneFigure, nearLanding, heroPlate } from './scenes-figure';

// ── G5 — the location map (three columns) ────────────────────────────────────
const LOC_COLUMNS = [
  { title: 'TAXABLE', tone: 'up', items: ['Broad index ETFs', 'Growth stocks', 'Municipal bonds'], note: 'low turnover · qualified dividends' },
  { title: 'TAX-DEFERRED', tone: 'down', items: ['Taxable bonds', 'TIPS', 'REITs', 'High-turnover active'], note: 'the IRA · the 401(k) · sealed annually' },
  { title: 'ROTH', tone: 'gold', items: ['Highest-expected-growth equity'], note: 'the Roth — never taxed again' },
];
export function locationMapScene(g: SceneCtx): void {
  const { ctx, W, H, t } = g;
  paintStage(ctx, W, H, t, { keyLight: { x: W * 0.108, y: g.H * 0.55, r: W * 0.5 } }); // U5 (audit) — gold key pool so the figure separates from the room
  panelTitle(ctx, 'Asset location. Not allocation — location.', W * 0.10, 210, W * 0.8, t / 2400, { kickerText: 'Lever 1' });
  // A5/U-10 fix (frame-review §A5/P2.5) — at rig 2.1 the figure silhouette
  // reaches ≈430px at rest; the columns shift right and narrow so the
  // figure never covers the TAXABLE column's item chips again.
  const colW = 420, gap = 40;
  const x0 = 500;
  // AUDIT R-02 — D17 sentence-cadence wiring: the narration walks the three
  // account columns, so the hot column lifts (gold edge + ping) and the
  // others recede — the 38s build changes its emphasis with the sentences.
  const hotIdx = g.sentenceIdx != null && g.sentenceIdx >= 0 ? Math.min(g.sentenceIdx, LOC_COLUMNS.length - 1) : -1; // Q3 — capped hot map
  LOC_COLUMNS.forEach((c, i) => {
    // T-1 fix — the three columns ride the entrance contract (hero column at
    // 40ms, all three up inside ~0.8s; was 300 + i·500 over 700ms).
    const ent = entClock(t, i);
    if (ent <= 0) return;
    const dim = hotIdx >= 0 && i !== hotIdx;
    ctx.save();
    ctx.globalAlpha = ent;
    const x = x0 + i * (colW + gap);
    const y = 350, h = 420;
    glassCard(ctx, x, y, colW, h, { r: 18, alpha: dim ? RECEDE.cardGlass : 1, goldEdge: c.tone === 'gold' || i === hotIdx, border: c.tone === 'down' ? rgba(PALETTE.down, 0.35) : c.tone === 'up' ? rgba(PALETTE.up, 0.35) : i === hotIdx ? rgba(PALETTE.gold, 0.45) : undefined }); // S7 (audit) — the 0.5 dim violated the RECEDE one-state law (receded read as MISSING; the law's floor is 0.82)
    // header
    setFont(ctx, 28, 800, FONT_UI);
    try { (ctx as any).letterSpacing = '3px'; } catch { /* noop */ }
    ctx.fillStyle = c.tone === 'down' ? '#F08A8D' : c.tone === 'up' ? PALETTE.up : PALETTE.goldBright;
    ctx.textAlign = 'center';
    ctx.fillText(c.title, x + colW / 2, y + 56);
    try { (ctx as any).letterSpacing = '0px'; } catch { /* noop */ }
    ctx.textAlign = 'left';
    // items slide in (T-1 — item stagger tightens to the contract)
    c.items.forEach((item, ii) => {
      const ia = clamp01((t - 360 - i * 260 - ii * 160) / 400);
      if (ia <= 0) return;
      ctx.save();
      ctx.globalAlpha = ia;
      ctx.translate((1 - easeOutCubic(ia)) * -40, 0);
      const iy = y + 120 + ii * 62;
      glassCard(ctx, x + 36, iy, colW - 72, 48, { r: 10, shadow: false, fill: 'rgba(255,255,255,0.045)' });
      setFont(ctx, 28, 600, FONT_UI);
      ctx.fillStyle = PALETTE.ink;
      // A5 follow-up — with the columns narrowed to 420 the long ROTH item
      // overflowed its chip (gate: ended x=1932); shrink-to-fit keeps one line
      fitText(ctx, item, x + 58, iy + 32, colW - 116, 28, 600, FONT_UI, PALETTE.ink, 22);
      ctx.restore();
    });
    // FIX F11 — the one-item ROTH column: the empty interior carries a gold
    // sub-card with the slot's WHY (the narration's own words), so the card
    // the eye lands on is not two-thirds air.
    if (c.items.length < 3) {
      const ra = clamp01((t - 800 - i * 260) / 500);
      if (ra > 0) {
        ctx.save();
        ctx.globalAlpha = ra;
        glassCard(ctx, x + 36, y + 196, colW - 72, 132, { r: 12, shadow: false, fill: 'rgba(212,175,55,0.10)', border: rgba(PALETTE.gold, 0.4) });
        // review fix #26 — the ROTH sub-card is the eye's landing zone: 28px
        // (was 26) with inkSoft for the support line.
        setFont(ctx, 28, 700, FONT_UI);
        ctx.fillStyle = PALETTE.goldBright;
        ctx.fillText('the growth is', x + 62, y + 242);
        ctx.fillText('never taxed again', x + 62, y + 278);
        setFont(ctx, 28, 600, FONT_UI);
        ctx.fillStyle = PALETTE.inkSoft;
        ctx.fillText('the highest-leverage slot', x + 62, y + 310);
        ctx.restore();
      }
    }
    setFont(ctx, 26, 500, FONT_UI);
    // FIX F3 — the dimmed column note floors at inkMuted (inkFaint dropped
    // below the phone contrast floor)
    ctx.fillStyle = dim ? PALETTE.inkMuted : PALETTE.inkSoft;
    ctx.fillText(c.note, x + 36, y + h - 32);
    ctx.restore();
    // X-3 fix (visual audit, round 2) — the ping anchors ON the column's
    // top-LEFT corner (x+54, y+8, r 44): the centred top-edge ring crossed
    // the "TAX-DEFERRED" header glyphs (panel round 2); the corner anchor is
    // on the card and clear of the header text.
    if (i === hotIdx) {
      focusPing(ctx, x + 54, y + 8, g.sentenceT, 44);
      sentenceEdgeSweep(ctx, { x, y, w: colW, h }, g.sentenceT);
    }
  });

  // UP-3 (review report) — the Principal presents the location map: open palm
  // at the hot column's near edge (the narration walks the three columns).
  // FLAW B7 / UPG R4b (BGA visual review) — the three column cards are
  // declared obstacles: the present palm targets the hot column's border −
  // 30px instead of entering the card (the hand overlapped the "Broad index
  // ETFs" chip at 449s, verified at full res).
  dataSceneFigure(g, 2.1, {
    seed: 31,
    mood: 'neutral',
    mode: 'present',
    beamObstacles: LOC_COLUMNS.map((_, i) => ({ x: x0 + i * (colW + gap), y: 350, w: colW, h: 420 })),
    // PANEL ROUND 1 — the fingertip, moved off the chips' rows, grazed the
    // "Growth stocks" chip corner at y=560; the palm now presents in the clear
    // gap below the third chip row (y=668, still inside the column card).
    // PANEL ROUND 3 — y=668 sat beyond the arm's reach cone, so the IK clamped
    // and the fingers floated back up to chip row 2. y=540 is the same
    // present-palm height feeChips uses (verified reachable + clear there);
    // the pad keeps the palm 56px clear of the column border horizontally.
    focal: (si) => ({ x: x0 + (((si % 3) + 3) % 3) * (colW + gap) + 40, y: 540 }),
  });
}

// ── trap tile (muni in IRA) ──────────────────────────────────────────────────
export function trapTileScene(g: SceneCtx): void {
  const { ctx, W, H, t, s } = g;
  paintStage(ctx, W, H, t, { keyLight: { x: W * 0.108, y: g.H * 0.55, r: W * 0.5 } }); // U5 (audit) — gold key pool so the figure separates from the room
  panelTitle(ctx, 'Two traps the pros still step in', W * 0.10, 210, W * 0.8, t / 2400, { kickerText: 'Lever 1 · Traps' });
  // inside spring transforms; a takeaway inside them would land off-canvas)
  // AUDIT §3.2 — D17 sentence-cadence wiring: sentences 0-1 walk the trap
  // card, 2+ the verdict — the listening zone lifts, the other recedes.
  const zi = g.sentenceIdx != null && g.sentenceIdx >= 0 ? (g.sentenceIdx <= 1 ? 0 : 1) : -1;
  // review fix #27 — the card widens (0.76W) and its foot lines rise to the
  // 28px phone floor (mechanics was 24px, chip 26px — the smallest text in the
  // film carrying the beat's resolution).
  // A5/U-10 — the card clears the figure silhouette (right of ≈460px)
  const x = W * 0.29, y = 360, w = W * 0.60, h = 330;
  const ent = springTo(0.9, 1, Math.min(700, t), 150, 15);
  ctx.save();
  ctx.globalAlpha = clamp01(t / 300) * (zi === 1 ? RECEDE.cardGlass : 1);
  ctx.translate(x + w / 2, y + h / 2);
  ctx.scale(ent, ent);
  ctx.translate(-w / 2, -h / 2);
  // [B6 fix — RED SEMANTICS] red is reserved for LOSS and enforcement (the
  // gapBars 17%, the SEC stamp, decay lines). A "wrong account" warning is
  // misplacement, not a loss — it moves to the violet data tone so the one
  // alarm hue keeps its weight (benchmark: one semantic per hue on a premium
  // data film, review B6).
  glassCard(ctx, 0, 0, w, h, { r: 20, alpha: zi === 1 ? RECEDE.cardGlass : 1, border: rgba(PALETTE.violet, 0.5) });
  // warning band
  setFont(ctx, 32, 800, FONT_UI);
  try { (ctx as any).letterSpacing = '4px'; } catch { /* noop */ }
  ctx.fillStyle = '#BFB4FF';
  ctx.textAlign = 'center';
  ctx.fillText('MUNI IN IRA', w / 2, 66);
  try { (ctx as any).letterSpacing = '0px'; } catch { /* noop */ }
  ctx.textAlign = 'left';
  // conversion flow: tax-exempt → taxable withdrawals
  const flow = ['tax-exempt interest', '→', 'taxable withdrawals'];
  ctx.save();
  ctx.translate(w / 2, 130);
  flow.forEach((f, i) => {
    const fa = clamp01((t - 400 - i * 300) / 300);
    ctx.globalAlpha = fa;
    if (f === '→') {
      setFont(ctx, 40, 700, FONT_UI);
      ctx.fillStyle = PALETTE.violet;
      ctx.fillText(f, -30, 10);
    } else {
      setFont(ctx, 28, 600, FONT_UI);
      ctx.fillStyle = i === 0 ? PALETTE.up : '#BFB4FF';
      ctx.fillText(f, i === 0 ? -240 : 60, 10);
    }
  });
  ctx.restore();
  // verdict
  const va = clamp01((t - 1500) / 500);
  if (zi === 1) focusPing(ctx, x + w / 2, y + h * 0.62, g.sentenceT, 100);
  if (va > 0) {
    ctx.save();
    ctx.globalAlpha = va * (zi === 0 ? 0.55 : 1);
    setFont(ctx, 40, 700, FONT_DISPLAY);
    ctx.fillStyle = PALETTE.ink;
    ctx.textAlign = 'center';
    ctx.fillText('A tax advantage laundered into a tax bill.', w / 2, 230);
    ctx.textAlign = 'left';
    ctx.restore();
  }
  // FIX F11 — the card interior was two-thirds empty: the mechanics line and
  // the correct-home chip (the narration's own resolution) fill the foot with
  // reserved slots — verdict 230, mechanics 272, chip 306.
  const ma = clamp01((t - 2200) / 500);
  if (ma > 0) {
    ctx.save();
    ctx.globalAlpha = ma * (zi === 0 ? 0.55 : 1);
    setFont(ctx, 28, 600, FONT_UI);
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.textAlign = 'center';
    ctx.fillText('the coupon arrives tax-exempt — the IRA withdrawal leaves as ordinary income', w / 2, 272);
    ctx.textAlign = 'left';
    ctx.restore();
  }
  const ca = clamp01((t - 2700) / 500);
  if (ca > 0) {
    ctx.save();
    ctx.globalAlpha = ca * (zi === 0 ? 0.55 : 1);
    chip(ctx, 'correct home: taxable accounts — that’s the whole point of them', w / 2, 298, { size: 28, gold: true, center: true, maxW: w - 120 });
    ctx.restore();
  }
  ctx.restore();

  // FIX G1 — bottom device: the beat's takeaway anchors the dead bottom band (baseline 740, inside CAPTION_SAFE_TOP 786)
  takeaway(ctx, W * 0.10, 740, W * 0.80, 'A muni in an IRA shelters income that was already tax-free.', clamp01((t - 2400) / 600), 28, { clearOf: FIGURE_SPAN_PX });

  // UP-3 (review report) — the Principal presents the trap: the index finger
  // rides the conversion-flow row (the sentence's subject), verdict later.
  // S3 (frame-quality audit) — the trap card is a DECLARED obstacle: the rod
  // tip stops at the card's near border −26px (the P-4 law) instead of
  // slicing the flow words — the baton crossed "tax-exempt interest"
  // (verified t≈479s). A line through a number reads as strikethrough.
  dataSceneFigure(g, 2.1, {
    seed: 33,
    mood: 'neutral',
    mode: 'point',
    beamObstacles: [{ x, y, w, h }],
    focal: (si) => (si <= 1
      // F-27 — y 480/590 sat ON the flow-row text and the correct-home chip;
      // the tip now lands in the quiet bands between the card's text rows
      ? { x: W * 0.12 + W * 0.76 * 0.5, y: 422 } // review round 2 — 430 still grazed the row cap; 422 clears by 14px
      : { x: W * 0.12 + W * 0.76 * 0.5, y: 622 }),
  });
}

// ── IRA reality donut ($700k yours / $300k theirs) ───────────────────────────
export function iraSplitScene(g: SceneCtx): void {
  const { ctx, W, H, t } = g;
  paintStage(ctx, W, H, t, { keyLight: { x: W * 0.108, y: g.H * 0.55, r: W * 0.5 } }); // U5 (audit) — gold key pool so the figure separates from the room
  panelTitle(ctx, 'A million in a traditional IRA is not a million', W * 0.10, 210, W * 0.8, t / 2400, { kickerText: 'Lever 1 · Trap two' });
  // AUDIT R-02 — D17 sentence-cadence wiring: sentence 0 owns the donut
  // split, sentence 1 the "$700,000 — yours" legend, sentence 2 the
  // "$300,000 — the government's" line, 3+ the risk note card — the frame's
  // emphasis moves with the narration instead of one frozen layout.
  const siIS = g.sentenceIdx ?? -1;
  const hotZone = siIS < 0 ? -1 : siIS === 0 ? 0 : siIS === 1 ? 1 : siIS === 2 ? 2 : 3;
  const fresh = g.sentenceT != null ? clamp01(1 - g.sentenceT / 900) : 0;
  // S-05 — the donut shifts right of the figure margin
  const cx = W * 0.42, cy = H * 0.55;
  donut(ctx, cx, cy, 170, [
    { value: 70, tone: 'gold', label: 'yours' },
    { value: 30, tone: 'down', label: "government's" },
  ], clamp01((t - 100) / 1000), t, { thickness: 42, centerBig: '$1M', centerSub: 'pre-tax face value' });
  if (hotZone === 0) focusPing(ctx, cx, cy - 176, g.sentenceT, 104);
  // legend — AUDIT T-03: the gold line measured ~854px from x=1066 and was
  // cut at the right frame edge (the scene's core money sentence, truncated).
  // Wrapped to two lines and the stack raised so the red line clears the
  // risk-note card at y=620. T-1 fix — the legend arrives at 0.8s (was 1.4s:
  // the trap-two beat opened as title + half-drawn donut only).
  const la = clamp01((t - 800) / 500);
  if (la > 0) {
    ctx.save();
    const lx = cx + 260, ly = cy - 92;
    setFont(ctx, 30, 700, FONT_UI);
    // the legend line a sentence owns runs at full ink; the other recedes
    ctx.globalAlpha = la * (hotZone >= 0 && hotZone !== 1 ? RECEDE.cardGlass : 1);
    ctx.fillStyle = PALETTE.goldBright;
    ctx.fillText('$700,000 — yours', lx, ly);
    ctx.fillText('(at a 30% future rate)', lx, ly + 40);
    ctx.globalAlpha = la * (hotZone >= 0 && hotZone !== 2 ? RECEDE.cardGlass : 1);
    ctx.fillStyle = '#F08A8D';
    // review fix #28 — both legend entries carry two lines so the column
    // rhythm is even (the old one-line red entry left a ragged stack).
    ctx.fillText('$300,000 — the government’s', lx, ly + 92);
    ctx.fillText('(the pre-tax promise)', lx, ly + 132);
    ctx.globalAlpha = 1;
    ctx.restore();
    if (hotZone === 1) focusPing(ctx, lx + 140, ly, g.sentenceT, 92);
    if (hotZone === 2) focusPing(ctx, lx + 190, ly + 92, g.sentenceT, 92);
  }
  // the risk note
  const na = clamp01((t - 2600) / 600);
  if (na > 0) {
    ctx.save();
    ctx.globalAlpha = na * (hotZone >= 0 && hotZone !== 3 ? RECEDE.cardGlass : 1);
    glassCard(ctx, W * 0.58, 640, 560, 140, { r: 14 });
    setFont(ctx, 28, 600, FONT_UI);
    ctx.fillStyle = PALETTE.inkSoft;
    wrapText(ctx, 'Park all your bonds in the IRA and the account you spend from is all equity — riskier than the spreadsheet says.', 500, 26, 600, FONT_UI).forEach((ln, i) => {
      ctx.fillText(ln, W * 0.58 + 30, 640 + 46 + i * 36);
    });
    ctx.restore();
    // R-02 — the risk note is the hot zone from sentence 3 on: fresh gold
    // edge pulse on every sentence boundary
    if (hotZone === 3) {
      ctx.save();
      ctx.globalAlpha = 0.22 + 0.5 * fresh;
      ctx.strokeStyle = PALETTE.goldBright;
      ctx.lineWidth = 2.2;
      roundRect(ctx, W * 0.58 - 12, 628, 584, 164, 18);
      ctx.stroke();
      ctx.restore();
      focusPing(ctx, W * 0.58 + 280, 710, g.sentenceT, 96);
    }
  }
  // S-05 — the Principal presents the split: palm open at the gold segment
  dataSceneFigure(g, 2.1, {
    seed: 33,
    mode: 'present',
    focal: (si) => (si >= 3 ? { x: W * 0.58 + 280, y: 620 } : si >= 1 ? { x: cx + 150, y: cy - 110 } : { x: cx - 60, y: cy - 170 }),
  });
}

// ── location value (30 vs 45+ bps) ───────────────────────────────────────────
export function bpsCompareScene(g: SceneCtx): void {
  const { ctx, W, t } = g;
  paintStage(ctx, W, g.H, t, { furnitureDim: true, keyLight: { x: W * 0.108, y: g.H * 0.55, r: W * 0.5 } }); // U5 (audit) — gold key pool so the figure separates from the room
  panelTitle(ctx, 'Real money — but modest, and capped', W * 0.10, 220, W * 0.8, t / 2400, { kickerText: 'Lever 1 · What it’s worth' });
  // AUDIT §3.2 — D17 sentence-cadence wiring: sentence 1 walks the Vanguard
  // bar, 2 the Goldman bar, 3+ the capped-note — the listening element lifts,
  // the others recede.
  const bi = g.sentenceIdx != null && g.sentenceIdx >= 0 ? g.sentenceIdx : -1;
  const hotEl = bi < 1 ? -1 : bi === 1 ? 0 : bi === 2 ? 1 : 2;
  // A5/U-10 — the bar zone clears the figure silhouette
  const x = W * 0.30, w = W * 0.52;
  // UP-7 — one label column for the scene: both tracks share a baseline
  const labelColW = labelColWidth(ctx, ['Vanguard simulations', 'Goldman Sachs AM']);
  // FIX F10 — the whole stack lifts so the last content line ends ~140px
  // above CAPTION_SAFE_TOP: the last 90px above the guard hold nothing but
  // air, and the two bottom lines can no longer merge into the caption pill
  // on phones. The closing note moves INTO the empty right column beside the
  // bars (it also fills the dead third there — F11's rule).
  {
    const r1 = hotEl === 1 || hotEl === 2;
    ctx.save();
    ctx.globalAlpha = r1 ? RECEDE.cardGlass : 1;
    barRow(ctx, { x, y: 370, w, h: 120, label: 'Vanguard simulations', value: 30, maxV: 60, p: clamp01((t - 100) / 900), t, landT: 1250, tone: 'up', valueText: 'up to 30 bps/yr', labelColW, groundY: g.H * 0.86 });
    ctx.restore();
  }
  if (hotEl === 0) focusPing(ctx, x + w * 0.52, 430, g.sentenceT, 104);
  {
    const r2 = hotEl === 0 || hotEl === 2;
    ctx.save();
    ctx.globalAlpha = r2 ? RECEDE.cardGlass : 1;
    barRow(ctx, { x, y: 550, w, h: 120, label: 'Goldman Sachs AM', value: 45, maxV: 60, p: clamp01((t - 650) / 900), t, landT: 2250, tone: 'gold', valueText: '45+ bps/yr', sub: 'high brackets + strategic allocation', labelColW, groundY: g.H * 0.86 });
    ctx.restore();
  }
  if (hotEl === 1) focusPing(ctx, x + w * 0.78, 610, g.sentenceT, 104);
  const na = clamp01((t - 1700) / 500);
  if (na > 0) {
    ctx.save();
    ctx.globalAlpha = na;
    setFont(ctx, 32, 600, FONT_DISPLAY);
    ctx.fillStyle = PALETTE.inkSoft;
    // A5 follow-up — with the bar zone at 0.52W the note column crossed the
    // right margin (gate: ended x=1999); narrower wrap, tighter gutter.
    // SB-5 fix (visual audit) + GATE FIX (round 2) — wrap 244 at x+w+24: the
    // note reads as 4 tidy lines and its widest line ends ≤1880 (the 260 wrap
    // at +40 crossed the 40px frame margin — the sweep caught it).
    wrapText(ctx, 'Which is why the next lever matters more.', 244, 32, 600, FONT_DISPLAY).forEach((ln, i) => {
      ctx.fillText(ln, x + w + 24, 470 + i * 44);
    });
    ctx.restore();
  }

  // FIX G1 — bottom device (review fix #29 — the takeaway was quoting the TLH
  // rule "$3,000 cap" on the ASSET-LOCATION beat; it now carries this beat's
  // own conclusion, so the screenshot line matches the narration)
  // S4 (frame-quality audit) — baseline 700 → 752: at 700 the takeaway
  // PRINTED ON TOP of the Goldman bar's sub-label (row y=550 + h=120 + 26 =
  // 696 — two 30px lines superimposed into unreadable garbage, verified
  // t≈535s). 752 clears the sub-label by 26px and sits under the U2
  // camera-aware caption guard (786).
  takeaway(ctx, W * 0.165, 752, W * 0.80, 'Real money — but capped by your tax-advantaged space.', clamp01((t - 2400) / 600), 30, { clearOf: FIGURE_SPAN_PX });

  // UP-3 (review report) — the Principal presents the two bars: open palm at
  // the hot bar's fill tip (Vanguard 30bps / Goldman 45bps per sentence).
  // U6 — at the Goldman sentence (si 2) the 45+ bps plate falls into the
  // cupped palm and holds: the beat's payoff number is caught, not pointed at.
  dataSceneFigure(g, 2.1, {
    seed: 34,
    mood: 'neutral',
    mode: 'present',
    focal: (si) => (si === 1
      ? { x: x + w * 0.52, y: 430 }
      : { x: x + w * 0.78, y: 610 }),
    hold: { size: 200, draw: (c, sz) => heroPlate(c, sz, '45+ bps', 'PER YEAR') },
    holdWhen: (si) => si >= 2, holdCatchSi: 2,
    // REVIEW FIX (MG-3) — plate 200px at holdRestDy 90: the old 280px plate's
    // left edge covered the suit beside his head (verified t≈540-550s). The
    // smaller plate parks in the figure/chart gutter, clear of torso, bars
    // and the takeaway line.
    holdRestDy: 90,
  });
}

// ── TLH mechanic (sell red → gold token → replacement) ───────────────────────
export function tlhMechanicScene(g: SceneCtx): void {
  const { ctx, W, H, t } = g;
  paintStage(ctx, W, H, t, { keyLight: { x: W * 0.108, y: g.H * 0.55, r: W * 0.5 }, tone: 'gold' }); // U5 (audit) — gold key pool so the figure separates from the room
  panelTitle(ctx, 'Sell the loss. Keep the exposure. Bank the tax asset.', W * 0.10, 210, W * 0.8, t / 2400, { kickerText: 'Lever 2 · The mechanic' });

  const stepW = W * 0.24;
  // FIX F8 — fixed vertical rhythm per card, with RESERVED slots: visual
  // (cy), the BANK card's "TAX ASSET" tag, the stage label, two sub lines.
  // The old stack ran the TAX ASSET tag ~8px above the stage label and the
  // wrapped sub-caption 16px from the card bottom — the middle card (the one
  // the mechanism is named after) rendered as a cramped stack.
  // S3-class gate fix (after-sweep) — the three cards re-seat INSIDE the
  // 40px margin: the old 0.25/0.49/0.73 + 0.26W put the third card's right
  // edge at x=1901 (the "REPLACE, not identical" label crossed the margin
  // every frame, t≈565-585s). 0.24/0.475/0.71 + 0.24W ends the row at 1825.
  const y = 460, hC = 290;
  // A5/U-10 fix (frame-review §A5) — the stage row shifts right of the
  // figure silhouette (rig 2.1 span ≈430px): his head no longer crosses the
  // SELL card while he walks the mechanic.
  const stages = [
    { label: 'SELL the position', sub: 'down 20% — realize the loss', x: W * 0.24, tone: 'down' },
    { label: 'BANK the loss', sub: 'offsets gains · $3,000/yr income · carries forward', x: W * 0.475, tone: 'gold' },
    { label: 'REPLACE, not identical', sub: 'similar exposure — never “substantially identical”', x: W * 0.71, tone: 'up' },
  ];
  stages.forEach((st, i) => {
    // REVIEW FIX (CA-2) — the stage tiles PRE-ROLL (150ms stagger, was
    // 400/900): the beat opens with content already entering, so the figure's
    // rod never extends into bare room (the t≈560s rod-into-void read).
    const ent = clamp01((t - 150 - i * 500) / 600);
    if (ent <= 0) return;
    ctx.save();
    ctx.globalAlpha = ent;
    const x = st.x;
    glassCard(ctx, x, y, stepW, hC, { r: 18, goldEdge: st.tone === 'gold', border: st.tone === 'down' ? rgba(PALETTE.down, 0.4) : st.tone === 'up' ? rgba(PALETTE.up, 0.4) : undefined });
    // stage visual — slot 1: centered at y+86
    const cx = x + stepW / 2, cy = y + 86;
    if (i === 0) {
      // red position falling (rides the pre-roll clock, CA-2)
      const fall = easeInOutCubic(clamp01((t - 450) / 900));
      ctx.save();
      ctx.translate(cx, cy + fall * 20);
      const r = 42;
      const g2 = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      g2.addColorStop(0, '#B8434A');
      g2.addColorStop(1, PALETTE.downDeep);
      ctx.beginPath();
      // H2 — the stage circle IS the '-20%' label's own backdrop (owned)
      tagGraphic('band', () => ctx.arc(0, 0, r, 0, Math.PI * 2));
      ctx.fillStyle = g2;
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      setFont(ctx, 28, 800, FONT_UI);
      ctx.textAlign = 'center';
      ctx.fillText('−20%', 0, 8);
      ctx.textAlign = 'left';
      ctx.restore();
    } else if (i === 1) {
      // the gold tax-asset token
      spinToken(ctx, cx, cy, 42, t, PALETTE.goldBright, PALETTE.gold, '$', 1600);
      const ta = clamp01((t - 1200) / 500); // CA-2 pre-roll clock
      if (ta > 0) {
        ctx.save();
        ctx.globalAlpha = ta;
        setFont(ctx, 26, 700, FONT_UI);
        ctx.fillStyle = PALETTE.goldBright;
        ctx.textAlign = 'center';
        ctx.fillText('TAX ASSET', cx, cy + 62);
        ctx.textAlign = 'left';
        ctx.restore();
      }
    } else {
      // replacement position — similar but different
      ctx.save();
      ctx.translate(cx, cy);
      const r = 42;
      ctx.beginPath();
      // H2 — the 'similar / not identical' circle owns its label (owned)
      tagGraphic('band', () => ctx.arc(0, 0, r, 0, Math.PI * 2));
      const g3 = ctx.createLinearGradient(-r, -r, r, r);
      g3.addColorStop(0, hexLerp(PALETTE.up, '#0F3D2C', 0.2));
      g3.addColorStop(1, PALETTE.upDeep);
      ctx.fillStyle = g3;
      ctx.fill();
      ctx.strokeStyle = rgba(PALETTE.up, 0.8);
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(240,250,245,0.92)';
      setFont(ctx, 26, 700, FONT_UI);
      ctx.textAlign = 'center';
      // S3 gate fix (audit) — the 24px line pitch sat 1px under the 24px
      // cross-line collision law; the label lines now breathe 34px apart.
      ctx.fillText('similar', 0, -9);
      ctx.fillText('not identical', 0, 25);
      ctx.textAlign = 'left';
      ctx.restore();
    }
    // slot 2: the stage label — reserved baseline y+196 (UP-6: +6px air)
    setFont(ctx, 28, 700, FONT_UI);
    ctx.fillStyle = PALETTE.ink;
    ctx.textAlign = 'center';
    ctx.fillText(st.label, cx, y + 202);
    ctx.textAlign = 'left';
    // slot 3: two reserved sub lines — UP-6 (review report): the gaps widen by
    // 12px (y+240 / y+272) so the TAX ASSET tag, stage label and wrapped subs
    // stop stacking within 70px on the film's namesake card.
    setFont(ctx, 26, 500, FONT_UI);
    ctx.fillStyle = PALETTE.inkMuted;
    wrapText(ctx, st.sub, stepW - 60, 26, 500, FONT_UI).forEach((ln, li) => {
      ctx.fillText(ln, x + 30, y + 240 + li * 32);
    });
    ctx.restore();
    // connector — rides the visual row
    if (i > 0) {
      ctx.save();
      ctx.globalAlpha = clamp01((t - 150 - i * 500 + 300) / 300); // CA-2 pre-roll clock
      ctx.beginPath();
      ctx.moveTo(st.x - 54, y + 86);
      ctx.lineTo(st.x - 8, y + 86);
      ctx.strokeStyle = rgba(PALETTE.gold, 0.5);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(st.x - 18, y + 79);
      ctx.lineTo(st.x - 8, y + 86);
      ctx.lineTo(st.x - 18, y + 93);
      ctx.fillStyle = rgba(PALETTE.gold, 0.6);
      ctx.fill();
      ctx.restore();
    }
  });

  // UP-3 (review report) — the Principal WALKS the three steps: this is the
  // film's namesake mechanic, so the figure moves card-to-card with the
  // narration (planStandPx handles the ≤260px bounded walks).
  dataSceneFigure(g, 2.1, {
    seed: 35,
    mood: 'neutral',
    mode: 'point',
    // A5 — the cards are declared text rects (the stand clamps clear of them)
    // and the focal is each card's NEAR EDGE, so the walk stops at the card
    // instead of crossing it.
    beamObstacles: [...stages.map((st) => ({ x: st.x, y: 460, w: stepW, h: 290 })), LAST_TITLE_RECT].filter(Boolean) as Array<{ x: number; y: number; w: number; h: number }>, // UP-V6 — the title rect joins the protect set
    // REVIEW FIX (CA-2) — no rod into bare room: for the first 450ms the
    // stage tiles are still below readable alpha, so the focal is null and
    // the figure holds the rest pose; the rod extends only once card 1 has
    // materially entered.
    focal: (si) => (si === 0 && t < 450 ? null : (() => { const step = ((si % 3) + 3) % 3; return { x: stages[step].x + 24, y: 546 }; })()),
  });
}

// ── wash sale (61-day calendar bracket + destroyed loss) ─────────────────────
export function washSaleScene(g: SceneCtx): void {
  const { ctx, W, H, t, s } = g;
  paintStage(ctx, W, H, t, { keyLight: { x: W * 0.108, y: g.H * 0.55, r: W * 0.5 } }); // U5 (audit) — gold key pool so the figure separates from the room
  panelTitle(ctx, 'The wash-sale rule: a 61-day window', W * 0.10, 210, W * 0.8, t / 2400, { kickerText: 'Lever 2 · The guardrail' });
  // U11 (review fix #60) — the 42.9s hold is now TWO scenes: the calendar
  // bracket phase and the destroyed-loss phase (script-data splits the beat
  // into sceneKeys 'c5-wash-calendar' / 'c5-wash-destroyed'); each phase gets
  // a hard cut, a fresh entrance clock and its own composition.
  // P1-10 — with the calendar/destroyed beats MERGED into one (script-data),
  // the phase can ride the narration: 'auto' switches to the destroyed-loss
  // composition at sentence 1 (the "trap that catches even professionals"
  // sentence), keeping the hard mid-beat cut.
  const phase = ((s.phase ?? 'both') === 'auto'
    ? ((g.sentenceIdx ?? 0) >= 1 ? 'destroyed' : 'calendar')
    : (s.phase ?? 'both')) as 'calendar' | 'destroyed' | 'both';
  // S8 (frame-quality audit) — the calendar strip STAYS through the destroyed
  // phase as receded context (the engine's own one-state RECEDE law — the
  // strip already dims to RECEDE alphas whenever hotZone === 1): the destroyed
  // phase used to render title + one card + a dead lower-left third for ~15s
  // (verified t≈602s). No new content — the beat's own graphic remains.
  const showCal = true;
  const showCard = phase !== 'calendar';
  // calendar bracket: 30 days before + sale + 30 days after
  // U6 (review fix #61) — the figure owns the left margin; the strip shifts
  // right. review fix #31 — the strip grows to 56px and the destroyed-loss
  // card rises to y=470, closing the empty mid-band that read as a hole for
  // ~20s of the hold.
  const x = W * 0.30, y = 330, w = W * 0.56;
  const days = 61;
  const cellW = w / days;
  const saleIdx = 30;
  // AUDIT R-02 — D17 sentence-cadence wiring: sentences 0-1 walk the 61-day
  // calendar, sentences 2+ walk the destroyed-loss card — the zone in play
  // lifts, the other recedes.
  // hotZone: in the merged 'auto' beat sentence 0 owns the calendar and 1+
  // the destroyed card (P1-10); in the split beats the old 0-1 / 2+ map holds.
  const hotZone = (s.phase ?? 'both') === 'auto'
    ? ((g.sentenceIdx ?? 0) === 0 ? 0 : 1)
    : (g.sentenceIdx != null && g.sentenceIdx >= 0 ? (g.sentenceIdx <= 1 ? 0 : 1) : -1);
  if (showCal) {
    // U-07 rebuild (frame-review §C1) — the calendar was a 56px strip of
    // anonymous cells with a tiny SALE dot: the act's most dramatic beat held
    // a near-empty frame for ~20s. It is now a horizontal TIMELINE: the two
    // wash-sale windows carry red bands, day ticks + numerals ground the span
    // (−30d / −15d / +15d / +30d), the SALE day is a gold flag column on a
    // baseline rule, and the −30/SALE/+30 triad names the window.
    // baseline rule
    {
      const ra = clamp01(t / 400);
      if (ra > 0) {
        ctx.save();
        ctx.globalAlpha = ra;
        ctx.strokeStyle = rgba(PALETTE.inkSoft, 0.35);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x - 10, y + 62);
        ctx.lineTo(x + w + 10, y + 62);
        ctx.stroke();
        ctx.restore();
      }
    }
    // the two wash-sale window bands (UNDER the cells)
    // FLAW B5 (BGA visual review) — the strip read "visually thin" (10px band
    // + 0.30α cells). Bands 10→14px, band α 0.16→0.26, cells α 0.30→0.44: the
    // timeline carries at phone brightness without changing its geometry.
    {
      const wa = clamp01((t - 500) / 600);
      if (wa > 0) {
        ctx.save();
        ctx.globalAlpha = wa * (hotZone === 1 ? RECEDE.graphic : 0.7); // UP-V2r3 (AF-10)
        ctx.fillStyle = rgba(PALETTE.down, 0.38); // AF-10 — band α 0.26 → 0.38
        ctx.fillRect(x, y + 62, saleIdx * cellW, 16); // AF-10 — band 14 → 16px
        ctx.fillRect(x + (saleIdx + 1) * cellW, y + 62, (days - saleIdx - 1) * cellW, 16);
        ctx.restore();
      }
    }
    for (let i = 0; i < days; i++) {
      const ca = clamp01((t - 300 - i * 14) / 200);
      if (ca <= 0) continue;
      ctx.save();
      ctx.globalAlpha = ca * (hotZone === 1 ? RECEDE.cardGlass : 1);
      const isSale = i === saleIdx;
      if (isSale) {
        // the SALE flag column — taller, gold, with a stem to the baseline
        ctx.fillStyle = PALETTE.goldBright;
        roundRect(ctx, x + i * cellW + 1, y - 26, cellW - 2, 88, 3);
        ctx.fill();
        ctx.strokeStyle = rgba(PALETTE.gold, 0.9);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + (i + 0.5) * cellW, y + 62);
        ctx.lineTo(x + (i + 0.5) * cellW, y - 6);
        ctx.stroke();
      } else {
        ctx.fillStyle = rgba(PALETTE.steel, 0.62); // UP-V2r3 (AF-10) — cell α 0.44 → 0.62: the act's most dramatic rule must survive phone brightness
        roundRect(ctx, x + i * cellW + 1, y, cellW - 2, 56, 3);
        ctx.fill();
      }
      ctx.restore();
    }
    // UPG R5b (BGA visual review) — the SWAP EVENT on the timeline: during
    // sentences 1-2 a red position tile slides day-by-day across the SALE flag
    // to +30d and loses its red fill as it crosses — the wash-sale drama plays
    // on the strip instead of only in the captions (the scene's 11.6s/state
    // pacing violation came from a static strip; this adds two live states).
    if (g.sentenceIdx != null && g.sentenceIdx >= 1 && g.sentenceT != null) {
      const prog = clamp01(g.sentenceT / 1800);
      if (prog > 0 && prog < 1) {
        const dayF = prog * (days - 1);
        const dayI = Math.floor(dayF);
        const frac = dayF - dayI;
        const crossed = dayF > saleIdx + 0.5;
        const tileA = clamp01(g.sentenceT / 240) * (1 - clamp01((g.sentenceT - 1600) / 200));
        ctx.save();
        ctx.globalAlpha = tileA * (hotZone === 1 ? RECEDE.cardGlass : 1);
        const tileX = x + (dayI + frac * 0.6) * cellW;
        ctx.fillStyle = crossed ? rgba(PALETTE.steel, 0.85) : rgba(PALETTE.down, 0.9);
        roundRect(ctx, tileX, y + 8, cellW * 1.3, 44, 4);
        ctx.fill();
        ctx.strokeStyle = crossed ? rgba(PALETTE.up, 0.8) : rgba(PALETTE.down, 1);
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }
    }
    // day ticks + numerals every 15 days
    {
      const ta2 = clamp01((t - 1100) / 500);
      if (ta2 > 0) {
        ctx.save();
        ctx.globalAlpha = ta2 * (hotZone === 1 ? RECEDE.cardGlass : 1);
        setFont(ctx, 26, 600, FONT_UI);
        for (const d of [0, 15, 45, 60]) {
          const tx = x + (d + 0.5) * cellW;
          ctx.strokeStyle = rgba(PALETTE.inkMuted, 0.5);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(tx, y + 62);
          ctx.lineTo(tx, y + 72);
          ctx.stroke();
          ctx.fillStyle = PALETTE.inkMuted;
          ctx.textAlign = 'center';
          ctx.fillText(`${d - 30 > 0 ? '+' : ''}${d - 30}d`, tx, y + 96);
        }
        ctx.textAlign = 'left';
        ctx.restore();
      }
    }
    // bracket labels — the −30 / SALE / +30 triad
    const ba = clamp01((t - 1300) / 500);
    if (ba > 0) {
      ctx.save();
      ctx.globalAlpha = ba * (hotZone === 1 ? RECEDE.cardGlass : 1);
      setFont(ctx, 28, 600, FONT_UI);
      ctx.fillStyle = PALETTE.inkMuted;
      ctx.fillText('30 days before', x, y + 130);
      ctx.textAlign = 'right';
      ctx.fillText('30 days after', x + w, y + 130);
      ctx.textAlign = 'left';
      setFont(ctx, 30, 800, FONT_UI);
      ctx.fillStyle = PALETTE.goldBright;
      ctx.textAlign = 'center';
      ctx.fillText('SALE', x + (saleIdx + 0.5) * cellW, y + 130);
      ctx.textAlign = 'left';
      ctx.restore();
    }
  }
  // the destroyed loss — IRA repurchase (U-07: slides up on entry instead of
  // fading in place, so the second phase reads as an event)
  const da = clamp01((t - (showCal ? 2600 : 300)) / 500);
  if (showCard && da > 0) {
    ctx.save();
    ctx.globalAlpha = da * (hotZone === 0 ? RECEDE.cardGlass : 1);
    ctx.translate(0, (1 - easeOutCubic(da)) * 56);
    // R2/U-02 — the third state (sentence 3+): the destroyed-loss card lifts
    // 1.05 about its centre as the verdict, and the 61-day price chip enters
    // below — the 8.8s/state hold ends as a two-composition payoff, not a
    // freeze. Pure function of (sentenceIdx, sentenceT).
    const stW = (g.sentenceIdx ?? 0) >= 3 ? clamp01((g.sentenceT ?? 0) / 500) : 0;
    if (stW > 0) {
      const cxW = W * 0.30 + (W * 0.56) / 2, cyW = 470 + 105;
      ctx.translate(cxW, cyW);
      const scW = 1 + 0.05 * easeOutCubic(stW);
      ctx.scale(scW, scW);
      ctx.translate(-cxW, -cyW);
    }
    glassCard(ctx, W * 0.30, 470, W * 0.56, 210, { r: 16, alpha: hotZone === 0 ? RECEDE.cardGlass : 1, border: rgba(PALETTE.down, 0.5) });
    setFont(ctx, 30, 700, FONT_UI);
    ctx.fillStyle = '#F08A8D';
    ctx.fillText('Repurchase inside an IRA — or your spouse’s:', W * 0.30 + 40, 540);
    setFont(ctx, 40, 800, FONT_DISPLAY);
    goldFillText(ctx, 'the loss is destroyed. Permanently.', W * 0.30 + 40, 612, 40, 800, FONT_DISPLAY);
    setFont(ctx, 28, 500, FONT_UI);
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.fillText('IRS Rev. Rul. 2008-5 · no basis adjustment on the other side', W * 0.30 + 40, 650);
    if (stW > 0) {
      // anchored INSIDE the card's right zone (card 576..1651) with a maxW
      // fit guard — the first cut ran to x=1911, outside the 40px margin.
      chip(ctx, 'THE PRICE: 61 DAYS OUT', W * 0.86 - 392, 656, { size: 26, gold: true, maxW: 350 });
    }
    ctx.restore();
    softBloom(ctx, W, H, t - (showCal ? 2900 : 600), 300, 0.08);
  }
  // U6 — the Principal presents: the hand points at the SALE cell during the
  // calendar phase, at the destroyed-loss card during the second phase.
  // FLAW A5 / UPG R4a — the calendar strip + destroyed-loss card are declared
  // obstacles: the beam ends at the strip's near border instead of scratching
  // across the cells (verified at 598–627s), and can never slice the card.
  dataSceneFigure(g, 2.1, {
    seed: 35,
    mood: 'neutral',
    mode: 'point',
    beamObstacles: [
      // REVIEW FIX (panel round 1) — the rect must cover ONLY the graphic band
      // (flag 304 → bands 418): the first declaration extended to y+144 and the
      // baton tip sat INSIDE it, so beamDatum never clipped and the beam still
      // crossed the cells. Cells+flag+bands = y 302..420.
      { x: x, y: 302, w, h: 118 },
      { x: W * 0.30, y: 470, w: W * 0.56, h: 210 },
    ],
    focal: (si) => (phase === 'destroyed' || si > 1
      ? { x: W * 0.30 + W * 0.28, y: 545 }
      : { x: x + (saleIdx + 0.5) * cellW, y: y + 28 }),
  });
}

// ── G6 — FAJ waterfall ───────────────────────────────────────────────────────
export function waterfallScene(g: SceneCtx): void {
  const { ctx, W, H, t } = g;
  paintStage(ctx, W, H, t, { keyLight: { x: W * 0.108, y: g.H * 0.55, r: W * 0.5 } }); // U5 (audit) — gold key pool so the figure separates from the room
  panelTitle(ctx, 'The independent benchmark: 1.08% → what actually survives', W * 0.10, 210, W * 0.8, t / 2400, { kickerText: 'Lever 2 · FAJ 76(3), 2020' });
  // AUDIT R-02 — D17 sentence-cadence wiring: sentences 0-1 set up the study
  // (side note leads), sentences 2-4 walk the columns (chart leads). The
  // listening zone lifts, the other recedes.
  const wi = g.sentenceIdx != null && g.sentenceIdx >= 0 ? g.sentenceIdx : -1;
  const chartHot = wi < 0 || wi >= 2;
  ctx.save();
  ctx.globalAlpha = chartHot ? 1 : RECEDE.cardGlass;
  // P1-8 (BGA visual review L5) — the FAJ chart is a TRUE BRIDGE now. The old
  // cumulative waterfall stacked three bars of unrelated heights (1.08 → 1.90
  // → 2.85 of maxSum), so "alpha decays to what survives" read as an arbitrary
  // bar chart (the film's core credibility chart, verified t=630-660s). The
  // bridge draws the three levels the narration speaks at their real heights
  // from a common baseline, dashed LEVEL LINES from the gross top edge to each
  // outcome, and explicit DELTA chips (wash-sale −0.26, costs −0.13) so the
  // visual performs the subtraction the VO describes. (Benchmark: the chart
  // the high-RPM audience screenshots must not mislead.)
  const S5X = W * 0.34, S5W = W * 0.40, S5Y = 300, S5H = 356;
  // S4-class gate fix (after-sweep) — the bridge shortens 390 → 356: the
  // wrapped column labels reached baseline 748 and the camera's close-phase
  // scale landed them inside the caption pill band (t≈620s). Chart + labels
  // now end ~40px higher; the bridge proportions are unchanged.
  const bridge = [
    { label: 'Gross alpha', v: 1.08, tone: 'gold', col: PALETTE.goldBright, deep: PALETTE.goldDeep },
    { label: 'Wash-sale compliant', v: 0.82, tone: 'down', col: PALETTE.down, deep: PALETTE.downDeep },
    { label: 'After 13 bps costs', v: 0.95, tone: 'up', col: PALETTE.up, deep: PALETTE.upDeep },
  ];
  const stepW5 = S5W / 3, bw5 = Math.min(130, stepW5 * 0.52);
  const yOf5 = (v: number) => S5Y + S5H - (v / 1.08) * S5H;
  bridge.forEach((st, i) => {
    const sp = clamp01((clamp01(t / 2400) - i * 0.16) / 0.3);
    if (sp <= 0) return;
    const cx5 = S5X + stepW5 * i + stepW5 / 2;
    const yTop5 = yOf5(st.v * easeOutCubic(sp));
    const hh5 = S5Y + S5H - yTop5;
    gradientFill(ctx, cx5 - bw5 / 2, yTop5, bw5, hh5, st.col, st.deep, 6);
    roundRect(ctx, cx5 - bw5 / 2 - 2, yTop5 - 2.5, bw5 + 4, 4, 2);
    ctx.fillStyle = '#FFF3D6';
    ctx.fill();
    goldFillText(ctx, st.v.toFixed(2) + '%', cx5, yTop5 - 32, 34, 800, FONT_DISPLAY, 'center');
    setFont(ctx, 28, 600, FONT_UI);
    ctx.fillStyle = PALETTE.inkMuted;
    ctx.textAlign = 'center';
    // P1-8 — the delta arithmetic rides in the column's own label band (the
    // gate gives each column a private text column there): the outcome the
    // narration describes is named WITH its subtraction from gross.
    const deltaTxt = i === 1 ? 'wash-sale −0.26' : i === 2 ? 'costs −0.13' : 'the full return';
    wrapText(ctx, st.label + ' · ' + deltaTxt, stepW5 * 0.94, 28, 600, FONT_UI).forEach((ln, li) => {
      ctx.fillText(ln, cx5, S5Y + S5H + 26 + li * 32);
    });
    ctx.textAlign = 'left';
  });
  // dashed level lines from the gross top edge to each outcome — the deltas
  // themselves are named in each column's sub-label (the floating delta chips
  // collided with the column value labels and each other: 12 gate violations
  // on the first after-render, fixed by moving the arithmetic into the
  // label band where the gate gives every column its own text column).
  const grossTop = yOf5(1.08);
  [1, 2].forEach((dl) => {
    const cx5 = S5X + stepW5 * dl + stepW5 / 2;
    const yl = yOf5(bridge[dl].v);
    ctx.save();
    ctx.globalAlpha *= clamp01((clamp01(t / 2400) - 0.55) / 0.3);
    ctx.strokeStyle = rgba(PALETTE.inkSoft, 0.4);
    ctx.setLineDash([4, 5]);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(S5X + stepW5 * 0.5 + bw5 / 2 + 6, grossTop);
    ctx.lineTo(cx5 - bw5 / 2 - 6, yl);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  });
  ctx.restore();
  if (wi >= 4) focusPing(ctx, W * 0.34 + W * 0.40 * (5 / 6), 340, g.sentenceT, 84);
  // AUDIT §2.4 — each waterfall column LANDS with a gold puff at its base
  for (let i = 0; i < 3; i++) {
    const colW2 = (W * 0.40) / 3;
    impactPuff(ctx, W * 0.34 + colW2 * i + colW2 * 0.62, 300 + 390 - 12, t, Math.round((0.16 * i + 0.3) * 2400), { scale: 1.05 });
  }
  // side note
  const na = clamp01((t - 2200) / 500);
  if (na > 0) {
    ctx.save();
    ctx.globalAlpha = na * (wi >= 2 ? RECEDE.cardGlass : 1);
    // review fix #32 — the spec card grows (340px wide, 28px text) so the
    // study's provenance reads at a glance instead of squinting.
    glassCard(ctx, W * 0.80, 400, 344, 220, { r: 14, alpha: wi >= 2 ? RECEDE.cardGlass : 1 });
    setFont(ctx, 28, 600, FONT_UI);
    ctx.fillStyle = PALETTE.inkSoft;
    // FIX F3 — the spec caption wraps at 28px (was 22px, below the floor)
    wrapText(ctx, 'Monthly harvesting · 500 largest US stocks · 1926–2018', 286, 28, 600, FONT_UI).forEach((ln, i) => {
      ctx.fillText(ln, W * 0.80 + 28, 450 + i * 36);
    });
    ctx.restore();
  }
  // S-05 — the Principal catches the waterfall's last column: open palm
  // presented under the surviving alpha
  // U6 (frame-quality audit) — the catch-and-hold grammar on the beat's hero
  // number: at the costs sentence (si 4) the 0.95% plate falls INTO the cupped
  // palm and stays held for the rest of the beat — the number is in his hand,
  // not only on the chart. (Benchmark: contact truth on every act payoff.)
  dataSceneFigure(g, 2.1, {
    seed: 31,
    mode: 'present',
    focal: () => ({ x: W * 0.34 + W * 0.40 * (5 / 6), y: 545 }),
    hold: { size: 300, draw: (c, sz) => heroPlate(c, sz, '0.95%', 'WHAT SURVIVES') },
    holdWhen: (si) => si >= 4, holdCatchSi: 4,
    holdRestDy: 180, // the caught plate sits at belly height, clear of the face (the U8 touch-up law)
  });
}

// ── era bars (volatility feeds it) ───────────────────────────────────────────
export function eraBarsScene(g: SceneCtx): void {
  const { ctx, W, H, t } = g;
  paintStage(ctx, W, H, t, { keyLight: { x: W * 0.108, y: g.H * 0.55, r: W * 0.5 } }); // U5 (audit) — gold key pool so the figure separates from the room
  // FIX F1 — capture the title block's MEASURED bottom: the verdict's y is
  // derived from it, never a fixed 190 (which shared the title band on every
  // play of the Act IV centerpiece).
  const titleBottom = panelTitle(ctx, 'A volatility strategy: it feeds on dispersion', W * 0.10, 210, W * 0.62, t / 2400, { kickerText: 'Lever 2 · 1926–2018, four eras' });
  const cols = [
    { label: '1926–49\nDepression', value: 2.13, tone: 'gold' },
    { label: '1949–72\nPostwar boom', value: 0.51, tone: 'platinum' },
    { label: '1972–95\nVolatility', value: 1.08, tone: 'gold' },
    { label: '1995–2018\nBull market', value: 0.81, tone: 'platinum' },
  ];
  const maxH = 350, baseY = 650; // F-33 — at 390 the 2.13% value label sat 15px under the title rule; 350 clears it by 57px
  const colW = 150, gap = 90;
  // S-05 — column group shifts right of the figure margin
  const x0 = W * 0.63 - (colW * 4 + gap * 3) / 2;
  // U4.1 — the narration walks the eras: each sentence discusses one era, the
  // others dim to 42% so a visible change lands with the words. Sentence map:
  // 1 → Depression, 2 → postwar boom, 3-4 → 1972-95 volatility, 5 → bull market.
  const idx = g.sentenceIdx ?? -1;
  const hotEra = idx < 0 ? -1 : idx <= 1 ? 0 : idx === 2 ? 1 : idx <= 4 ? 2 : 3;
  cols.forEach((c, i) => {
    // T-1 fix — era columns ride the entrance contract
    const ent = entClock(t, i);
    if (ent <= 0) return;
    const dim = hotEra >= 0 && i !== hotEra;
    const cx = x0 + i * (colW + gap) + colW / 2;
    ctx.save();
    // U-01 — recede floor: 0.42 sank three of four eras into the room
    ctx.globalAlpha = ent * (dim ? RECEDE.cardGlass : 1);
    column(ctx, {
      cx, baseY, maxH, maxV: 2.2, value: c.value,
      p: ent, t, tone: c.tone as any, valueText: `${c.value.toFixed(2)}%`,
      label: c.label.split('\n')[0], width: colW, landT: 300 + i * 380 + 700,
      groundY: H * 0.86, // UP-8 — the landing pool paints on the stage floor
    });
    setFont(ctx, 28, 500, FONT_UI);
    // AUDIT T-07 — dimmed era sub-labels are narration-critical; inkMuted
    // keeps them above the phone-contrast floor even in the dimmed state
    ctx.fillStyle = dim ? PALETTE.inkMuted : PALETTE.inkSoft;
    ctx.textAlign = 'center';
    ctx.fillText(c.label.split('\n')[1], cx, baseY + 62);
    ctx.textAlign = 'left';
    ctx.restore();
    // U3.3 — the eye lands on the era being narrated
    if (i === hotEra && ent >= 1) {
      // FIX F9 — the ping rides ABOVE the value label (the label occupies
      // the y-72..y-32 band over the column cap; the ring must not share it)
      focusPing(ctx, cx, baseY - maxH * (c.value / 2.2) - 108, g.sentenceT, 84);
      // T-2 fix — the sweep marks the narrated column's cap band per sentence
      sentenceEdgeSweep(ctx, { x: cx - colW / 2, y: baseY - maxH * (c.value / 2.2) - 78, w: colW, h: 46 }, g.sentenceT);
    }
  });
  // verdict (right column) — FIX F1: starts BELOW the title block's measured
  // bottom (gutter 30px). At that height the era columns' value texts (their
  // tops sit at y ≥ 438 in this x-range) stay clear, and the caption guard is
  // untouched — the collision can no longer occur at any wrap/width.
  const va = clamp01((t - 2200) / 500);
  if (va > 0) {
    ctx.save();
    ctx.globalAlpha = va;
    setFont(ctx, 34, 600, FONT_DISPLAY);
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.textAlign = 'right';
    ctx.fillText('In a straight-line bull market, it starves.', W * 0.90, titleBottom + 52);
    ctx.textAlign = 'left';
    ctx.restore();
  }
  // S-05 — the Principal WEIGHS two eras against each other (report §6.4):
  // both palms present under the narrated era and its neighbour, hands
  // tracking the D17 sentence walk
  dataSceneFigure(g, 2.1, {
    seed: 32,
    weigh: true,
    mode: 'present',
    focal: (si) => {
      const he = si < 0 ? 0 : si <= 1 ? 0 : si === 2 ? 1 : si <= 4 ? 2 : 3;
      const cx2 = x0 + he * (colW + gap) + colW / 2;
      return { x: cx2, y: baseY - maxH * (cols[he].value / 2.2) - 20 };
    },
  });
}

// ── vendor vs independent ────────────────────────────────────────────────────
export function vendorCompareScene(g: SceneCtx): void {
  const { ctx, W, t } = g;
  paintStage(ctx, W, g.H, t, { keyLight: { x: W * 0.108, y: g.H * 0.55, r: W * 0.5 } }); // U5 (audit) — gold key pool so the figure separates from the room
  panelTitle(ctx, 'Both are real. Only one is disinterested.', W * 0.10, 220, W * 0.8, t / 2400, { kickerText: 'Lever 2 · Read the footnote' });
  const cards = [
    // Reviewer fix (occlusion pass) — the independent plate shifts right of
    // the figure margin (0.10W→0.155W): its 0.8–1.0% value sat under his head.
    // A5/U-10 — the independent plate clears the figure silhouette (rig 2.1)
    { x: W * 0.245, big: '0.8–1.0%', label: 'independent research', sub: 'FAJ — wash-sale compliant, after costs', tone: 'gold' },
    { x: W * 0.60, big: '2.3%', label: 'vendor research', sub: 'Aperio — sells direct indexing; needs short-term gains to offset', tone: 'platinum' },
  ];
  // AUDIT R-02 — D17 sentence-cadence wiring: sentences 0/3 light the vendor
  // plate, 2/5 the independent plate, 4 holds both — the plates trade the
  // spotlight instead of holding one layout for 31s.
  const vi = g.sentenceIdx != null && g.sentenceIdx >= 0 ? g.sentenceIdx : -1;
  const hotCard = vi < 0 ? -1 : vi === 0 || vi === 3 ? 1 : vi === 2 || vi === 5 ? 0 : -1;
  cards.forEach((c, i) => {
    // T-1 fix — the two plates ride the entrance contract
    const ent = entClock(t, i);
    if (ent <= 0) return;
    const dim = hotCard >= 0 && i !== hotCard;
    ctx.save();
    ctx.globalAlpha = ent;
    // AUDIT K-04 — the cards used to end at y≈650, leaving a ~300px dead band
    // above the caption zone. Enlarged + dropped: they now carry down to 740,
    // inside the caption guard, so the composition fills the lower half.
    // FIX F6 — the non-narrated plate recedes via its OWN alpha (0.62): the
    // 0.8–1.0% / 2.3% values are never washed under a dim overlay.
    statCard(ctx, { x: c.x, y: 350, w: W * 0.30, h: 390, big: c.big, label: c.label, sub: c.sub, p: ent, tone: c.tone as any, bigSize: i === 0 ? 84 : 100, goldEdge: i === 0 || i === hotCard, alpha: dim ? RECEDE.cardGlass : 1 });
    ctx.restore();
    // U01c fix (panel review round 2) — a 56px ring ON the plate's top-left
    // corner: it marks the plate without any overlap with label or sub text
    // (the old 100px ring half-covered the plate edge and read as an artifact)
    if (i === hotCard) focusPing(ctx, c.x + 60, 350, g.sentenceT, 56);
  });

  // FIX G1 — bottom device (review fix #34 — the old line quoted a 9bps FEE
  // comparison the narration never makes on this beat; the replacement stays
  // inside the beat's own claim)
  // R6 (visual audit) — clearOf: the takeaway starts right of the figure span
  // so "Vendor" never renders behind the presenter's suit (the S9 class).
  takeaway(ctx, W * 0.165, 740, W * 0.80, 'Vendor alpha is a marketing number until it is audited after tax.', clamp01((t - 2400) / 600), 30, { clearOf: FIGURE_SPAN_PX });

  // UP-3 (review report) — the Principal presents the two plates: palm at the
  // hot plate's near edge per sentence (independent ↔ vendor).
  dataSceneFigure(g, 2.1, {
    seed: 36,
    mood: 'neutral',
    mode: 'present',
    focal: (si) => {
      const hot = si < 0 ? 0 : (si === 0 || si === 3 ? 1 : si === 2 || si === 5 ? 0 : Math.min(si % 2, 1)); // Q3 — capped
      return { x: (hot === 1 ? W * 0.60 : W * 0.245) - 6, y: 545 };
    },
  });
}

// ── Wealthfront production case ──────────────────────────────────────────────
export function wealthfrontCaseScene(g: SceneCtx): void {
  const { ctx, W, H, t } = g;
  paintStage(ctx, W, H, t, { keyLight: { x: W * 0.108, y: g.H * 0.55, r: W * 0.5 }, tone: 'gold' }); // U5 (audit) — gold key pool so the figure separates from the room
  goldDust(ctx, W, H, t, 33, 0.9);
  panelTitle(ctx, 'In production: the frequency argument in one number', W * 0.10, 210, W * 0.8, t / 2400, { kickerText: 'Lever 2 · Wealthfront, 2025' });
  // two stat plates (chart lives INSIDE the second card, below its label)
  // FIX F6 — the $161M plate recedes via its OWN alpha (0.62) when the tariff
  // card is narrated: the value text is never washed under a dim overlay.
  // A5/U-10 — the plate clears the figure silhouette; recede via its own alpha
  statCard(ctx, { x: W * 0.245, y: 330, w: 520, h: 300, big: '$161M', label: 'client tax savings, 2025', p: clamp01((t - 300) / 800), tone: 'gold', bigSize: 92, alpha: g.sentenceIdx != null && g.sentenceIdx >= 3 ? RECEDE.cardGlass : 1 });
  const ent2 = clamp01((t - 1400) / 700);
  if (ent2 > 0) {
    ctx.save();
    ctx.globalAlpha = ent2;
    const cardX = W * 0.54, cardY = 330, cardW = 560, cardH = 300;
    glassCard(ctx, cardX, cardY, cardW, cardH, { r: 22, alpha: g.sentenceIdx != null && g.sentenceIdx === 2 ? 0.55 : 1, border: rgba(PALETTE.up, 0.4) });
    setFont(ctx, 28, 700, FONT_UI);
    try { (ctx as any).letterSpacing = '4px'; } catch { /* noop */ }
    ctx.fillStyle = PALETTE.inkMuted;
    ctx.fillText('LOSSES HARVESTED IN 3 DAYS', cardX + 44, cardY + 62);
    try { (ctx as any).letterSpacing = '0px'; } catch { /* noop */ }
    goldFillText(ctx, '$100M', cardX + 44, cardY + 136, 80, 800, FONT_DISPLAY);
    // 3-day mini chart inside the card — AUDIT T-04: the tariff label used to
    // start at x+w2*0.24 with no wrap (~508px) and crossed the card border;
    // it now wraps to two lines inside the card above the shifted chart.
    const x = cardX + 44, y = cardY + 206, w2 = cardW - 90, h2 = 64;
    ctx.strokeStyle = rgba(PALETTE.inkSoft, 0.2);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= 3; i++) { const gy = y + (h2 / 3) * i; ctx.moveTo(x, gy); ctx.lineTo(x + w2, gy); }
    ctx.stroke();
    const path = (c: CanvasRenderingContext2D) => {
      c.moveTo(x, y + h2 * 0.2);
      c.lineTo(x + w2 * 0.35, y + h2 * 0.75);
      c.lineTo(x + w2 * 0.6, y + h2 * 0.9);
      c.lineTo(x + w2, y + h2 * 0.55);
    };
    glowLine(ctx, path, '#F08A8D', 3.2, 10);
    ctx.fillStyle = rgba(PALETTE.gold, 0.14);
    ctx.fillRect(x + w2 * 0.35, y, w2 * 0.25, h2);
    ctx.strokeStyle = rgba(PALETTE.gold, 0.6);
    ctx.strokeRect(x + w2 * 0.35, y, w2 * 0.25, h2);
    // AUDIT T-04 — wrapped inside the card; review fix #35 — one wrapText
    // pass drives the break so the label reads as ONE wrapped label rather
    // than two hand-split labels of unequal length.
    setFont(ctx, 26, 700, FONT_UI);
    ctx.fillStyle = PALETTE.goldBright;
    wrapText(ctx, 'APRIL TARIFF SELLOFF — THE 3 DAYS', w2, 26, 700, FONT_UI).forEach((ln, li) => {
      ctx.fillText(ln, x, cardY + 168 + li * 28);
    });
    ctx.restore();
  }

  // FIX G1 — bottom device: the beat's takeaway anchors the dead bottom band (baseline 740, inside CAPTION_SAFE_TOP 786)
  // R6 (visual audit) — clearOf: "Published" rendered BEHIND the presenter's
  // suit at 0.165W (S9, verified 722s); the line now starts right of the
  // figure span and reads whole.
  takeaway(ctx, W * 0.165, 740, W * 0.80, 'Published results are gross until taxed — ask for the after-tax column.', clamp01((t - 2400) / 600), 28, { clearOf: FIGURE_SPAN_PX });

  // UP-3 (review report) — the Principal presents the production case: palm at
  // the $161M plate's near edge, then the 3-day tariff card's edge.
  // S8 (visual audit) — this was the only plate scene with NO declared beam
  // obstacles, so the present palm entered the $161M card and sat ON the
  // hero numeral (verified 722s). Both cards are declared, and the si<2
  // focal aims at the PLATE's near edge — the old (W*0.10, 480) pointed the
  // palm at the figure's own chest, contradicting this block's own comment.
  dataSceneFigure(g, 2.1, {
    seed: 37,
    mood: 'neutral',
    mode: 'present',
    beamObstacles: [
      { x: W * 0.245, y: 330, w: 520, h: 300 },
      { x: W * 0.54, y: 330, w: 560, h: 300 },
    ],
    focal: (si) => (si >= 2
      ? { x: W * 0.54 - 6, y: 480 }
      : { x: W * 0.245 - 6, y: 480 }),
  });
}

// ── decay curve (tax alpha decays) ───────────────────────────────────────────
export function decayCurveScene(g: SceneCtx): void {
  const { ctx, W, t } = g;
  paintStage(ctx, W, g.H, t, { furnitureDim: true, keyLight: { x: W * 0.108, y: g.H * 0.55, r: W * 0.5 } }); // U5 (audit) — gold key pool so the figure separates from the room
  panelTitle(ctx, 'Tax alpha decays — deferral, not forgiveness', W * 0.10, 220, W * 0.8, t / 2400, { kickerText: 'Lever 2 · The catch' });
  // AUDIT R-02 — D17 sentence-cadence wiring, full walk: sentence 0 owns the
  // ~8% annotation, sentences 1-2 walk the decay curve itself (the ping
  // slides along the curve — a moving hot spot on the data), 3+ the deferral
  // truth card with headline ↔ gold-line alternating focus. The 38s hold
  // breathes with the sentences instead of freezing after one reveal.
  const siDC = g.sentenceIdx ?? -1;
  const hotZone = siDC < 0 ? -1 : siDC === 0 ? 0 : siDC <= 2 ? 1 : 2;
  const fresh = g.sentenceT != null ? clamp01(1 - g.sentenceT / 900) : 0;
  ctx.save();
  ctx.globalAlpha = hotZone === 2 ? RECEDE.cardGlass : 1;
  const pts: [number, number][] = [];
  for (let i = 0; i <= 30; i++) pts.push([i, 8 * Math.exp(-i / 6)]);
  lineChart(ctx, {
    // U6 (review fix #61) — the chart shifts right of the figure margin
    x: W * 0.30, y: 340, w: W * 0.44, h: 400,
    series: [{ tone: 'gold', points: pts, width: 5 }],
    p: clamp01(t / 2200), t,
    yMin: 0, yMax: 9, yFormat: (v) => `${v.toFixed(0)}%`,
    xLabels: ['new', 'yr 5', 'yr 15', 'yr 30'],
    gridLines: 3, fill: true,
    annotations: [{ at: 0.03, label: 'new accounts: ~8%', tone: 'gold' }],
  });
  ctx.restore();
  // the walking ping: sentence 0 at the ~8% annotation, sentence 1 a quarter
  // into the decay, sentence 2 at the tail the narration lands on
  const chartX = W * 0.30, chartW = W * 0.44, chartY = 340, chartH = 400;
  // U3/S2 (audit) — the clamped truth-card geometry, declared before both
  // the zone rect and the card block use it
  const dx3 = W * 0.72, dw3 = 380;
  const decayY = (frac: number) => {
    const v = 8 * Math.exp(-(30 * frac) / 6);
    return chartY + chartH * (1 - v / 9);
  };
  // S8 (audit) — the sentence-0 ping is gated on the curve draw-on: the old
  // ring fired on an EMPTY chart for the first ~1.4s (t=732s verified).
  if (hotZone === 0 && t > 600) focusPing(ctx, chartX + 0.03 * chartW, decayY(0.03), g.sentenceT, 104);
  if (hotZone === 1 && t > 600) focusPing(ctx, chartX + (siDC === 1 ? 0.25 : 0.55) * chartW, decayY(siDC === 1 ? 0.25 : 0.55), g.sentenceT, 104);
  if (hotZone >= 0) {
    // U3/S2 — the zone-2 edge wraps the CLAMPED card (W*0.72, 380 wide)
    const hx = hotZone === 2 ? dx3 - 12 : chartX - 12;
    const hy = hotZone === 2 ? 340 - 12 : chartY - 12;
    const hw = hotZone === 2 ? dw3 + 24 : chartW + 24;
    const hh = hotZone === 2 ? 424 : chartH + 24;
    ctx.save();
    ctx.globalAlpha = 0.22 + 0.5 * fresh;
    ctx.strokeStyle = PALETTE.goldBright;
    ctx.lineWidth = 2.2;
    roundRect(ctx, hx, hy, hw, hh, 16);
    ctx.stroke();
    ctx.restore();
  }
  // the deeper truth card
  // U3/S2 (BGA visual audit) — the card moves to W*0.72 (1382..1762) with a
  // 300px text budget so no line can reach the 1880 margin in the WIDE phase
  // (the close-up phase is protected by the director's payoff-rect clamp);
  // the old W*0.76 card put glyph pixels at x=1910-1919, cut mid-word.
  const ta = clamp01((t - 1800) / 600);
  if (ta > 0) {
    ctx.save();
    ctx.globalAlpha = ta * (hotZone < 2 ? RECEDE.cardGlass : 1);
    glassCard(ctx, dx3, 340, dw3, 400, { r: 16, alpha: hotZone === 2 ? 1 : RECEDE.cardGlass, goldEdge: true });
    setFont(ctx, 34, 700, FONT_DISPLAY);
    ctx.fillStyle = PALETTE.ink;
    wrapText(ctx, 'Every harvested loss lowers your basis — a bigger gain waiting later.', dw3 - 80, 34, 700, FONT_DISPLAY).forEach((ln, i) => {
      ctx.fillText(ln, dx3 + 40, 410 + i * 48);
    });
    setFont(ctx, 28, 600, FONT_UI);
    ctx.fillStyle = PALETTE.goldBright;
    wrapText(ctx, 'Permanent only if donated, or stepped up at death.', dw3 - 80, 26, 600, FONT_UI).forEach((ln, i) => {
      ctx.fillText(ln, dx3 + 40, 620 + i * 34);
    });
    ctx.restore();
    // R-02 + S8 (audit, review touch-up) — the card is already marked by its
    // fresh gold edge (the zone rect above); the border-hugging ping ring read
    // as clutter on the card edge, so the ping is retired here.
  }
  // U6 — the Principal presents the decay; the hand rides the walking ping's
  // position so the pointer tracks the sentence's datum.
  // FLAW A5 / UPG R4a (BGA visual review) — the beam used to terminate ON the
  // truth-card headline text ("a bigger gain", verified at t≈775s) because the
  // card was not a declared obstacle and the zone-2 datum sat inside it. The
  // datum moves to the card's near border and the card + chart are declared:
  // the beam can never cross either rect again. (U3/S2 — the obstacle rect
  // tracks the clamped card at W*0.72.)
  dataSceneFigure(g, 2.1, {
    seed: 36,
    mood: 'neutral',
    mode: 'point',
    beamObstacles: [
      { x: dx3, y: 340, w: dw3, h: 400 },
      { x: chartX, y: chartY, w: chartW, h: chartH },
    ],
    focal: (si) => {
      const zone = si < 0 ? 0 : si === 0 ? 0 : si <= 2 ? 1 : 2;
      if (zone === 0) return { x: chartX + 0.03 * chartW, y: decayY(0.03) };
      if (zone === 1) return { x: chartX + 0.4 * chartW, y: decayY(0.4) };
      return { x: dx3 - 10, y: 470 };
    },
  });
}

// ── the SEC case (score OUT — press-release aesthetic) ───────────────────────
export function secCaseScene(g: SceneCtx): void {
  const { ctx, W, H, t } = g;
  // dim the stage — the music is out; the room is quiet
  paintStage(ctx, W, H, t, { tone: 'down', grid: 0.4, sheen: 0.2 });
  ctx.fillStyle = rgba('#05080F', 0.35);
  ctx.fillRect(0, 0, W, H);
  // S-05 — the press-release card shifts right of the figure margin
  const x = W * 0.20, y = 220, w = W * 0.5, h = 560;
  const ent = springTo(0.92, 1, Math.min(800, t), 150, 15);
  // AUDIT R-02 — D17 sentence-cadence wiring: sentence 1 walks the $9M press
  // lines, 2-3 the stamp, 4 the verdict — the zones trade the spotlight so
  // the case file changes emphasis with the narration.
  const zi = g.sentenceIdx != null && g.sentenceIdx >= 0 ? (g.sentenceIdx <= 1 ? 0 : g.sentenceIdx <= 3 ? 1 : 2) : -1;
  ctx.save();
  ctx.globalAlpha = clamp01(t / 300) * (zi >= 1 ? 0.72 : 1);
  ctx.translate(x + w / 2, y + h / 2);
  // BP-2 (premium review) — the release is a DOCUMENT OBJECT, not a text card:
  // a −0.5° desk rotation and two backing sheets (offset +16/+32px) read as a
  // paper stack lifted off the desk, with the drop shadow carrying the depth.
  ctx.rotate(-0.008);
  for (const [off, al] of [[32, 0.05], [16, 0.09]] as const) {
    ctx.save();
    ctx.globalAlpha *= al / Math.max(0.0001, clamp01(t / 300));
    roundRect(ctx, -w / 2 + off, -h / 2 + off * 0.6, w, h, 8);
    ctx.fillStyle = 'rgba(232,226,210,0.5)';
    ctx.fill();
    ctx.restore();
  }
  ctx.scale(ent, ent);
  ctx.translate(-w / 2, -h / 2);
  glassCard(ctx, 0, 0, w, h, { r: 8, alpha: zi >= 1 ? 0.72 : 1, fill: 'rgba(232,226,210,0.10)', border: rgba(PALETTE.inkSoft, 0.3) });
  setFont(ctx, 28, 800, FONT_UI);
  try { (ctx as any).letterSpacing = '4px'; } catch { /* noop */ }
  ctx.fillStyle = PALETTE.inkFaint;
  ctx.fillText('SECURITIES AND EXCHANGE COMMISSION', 50, 70);
  try { (ctx as any).letterSpacing = '0px'; } catch { /* noop */ }
  setFont(ctx, 30, 800, FONT_UI);
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText('Press Release 2023-80 · April 18, 2023', 50, 120);
  // highlighted key lines
  const lines = [
    { text: 'Betterment paid $9 million', hot: true },
    { text: 'coding errors + undisclosed changes', hot: false },
    { text: '25,000+ client accounts affected', hot: false },
    { text: '≈ $4M in tax benefits lost', hot: true },
  ];
  lines.forEach((ln, i) => {
    // UP-V2r3 (AF-11) — the stagger tightens (600+480i → 260+240i): the
    // sourced document no longer opens under-constructed at the music-out cut
    const la = clamp01((t - 260 - i * 240) / 380);
    if (la <= 0) return;
    ctx.save();
    ctx.globalAlpha = la;
    if (ln.hot) {
      ctx.fillStyle = rgba(PALETTE.gold, 0.12);
      // H2 — the hot-row tile is the text's own backdrop (owned)
      tagGraphic('band', () => ctx.fillRect(40, 190 + i * 74, w - 90, 54));
      ctx.strokeStyle = rgba(PALETTE.gold, 0.5);
      ctx.lineWidth = 1.2;
      tagGraphic('band', () => ctx.strokeRect(40, 190 + i * 74, w - 90, 54));
    }
    setFont(ctx, 28, 600, FONT_UI);
    ctx.fillStyle = ln.hot ? PALETTE.goldBright : PALETTE.inkSoft;
    ctx.fillText(ln.text, 56, 190 + i * 74 + 37);
    ctx.restore();
  });
  // [C3 fix — STORY GRAMMAR] the enforcement story gets story devices: a
  // 448-dot grid under the key lines (each dot ≈ 56 accounts — the 25,000
  // victims become a SEEABLE count that lights up with the narration) and the
  // $9M penalty counts up beside it before the stamp slams. A document alone
  // is credible but static on the film's one narrative peak (review C3).
  {
    const dotA = clamp01((t - 1400) / 600);
    if (dotA > 0) {
      const cols = 64, rows = 7, pitch = 8.6;
      const litN = Math.floor(cols * rows * clamp01((t - 1500) / 2400));
      for (let d = 0; d < cols * rows; d++) {
        const dxc = 48 + (d % cols) * pitch;
        const dyc = 496 + Math.floor(d / cols) * 9.4;
        ctx.globalAlpha = dotA * (d < litN ? 0.9 : 0.20);
        ctx.fillStyle = d < litN ? '#F08A8D' : 'rgba(232,226,210,0.45)';
        ctx.beginPath();
        ctx.arc(dxc, dyc, 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = dotA;
      setFont(ctx, 22, 600, FONT_UI);
      ctx.fillStyle = PALETTE.inkSoft;
      ctx.fillText('each dot ≈ 56 accounts', 610, 512);
      ctx.fillStyle = PALETTE.inkMuted;
      ctx.fillText('25,000 affected', 610, 540);
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
  // [C3 fix] the penalty COUNTS UP before the stamp lands — the number is an
  // event, not a printed fact (benchmark: animated charts build in sync with
  // the narration, Part 3 research).
  {
    const cA = clamp01((t - 2500) / 700);
    if (cA > 0 && t < 3450) {
      const v = Math.round(9 * cA * 10) / 10;
      ctx.save();
      ctx.globalAlpha = clamp01((t - 2500) / 300);
      setFont(ctx, 40, 800, FONT_DISPLAY);
      ctx.fillStyle = '#F08A8D';
      ctx.textAlign = 'center';
      ctx.fillText(`$${v.toFixed(1)}M`, W * 0.78, H * 0.42 - 130);
      ctx.textAlign = 'left';
      ctx.restore();
    }
  }
  // the verdict stamp
  const stampT = t - 3200;
  if (stampT > 0) {
    const e = easeOutCubic(clamp01(stampT / 240));
    const shake = microShake(t, 3200, 8);
    ctx.save();
    ctx.globalAlpha = clamp01(t / 300);
    ctx.translate(W * 0.78 + shake.dx, H * 0.42 + shake.dy);
    ctx.rotate(-0.04);
    ctx.scale(e, e);
    setFont(ctx, 40, 800, FONT_UI);
    try { (ctx as any).letterSpacing = '6px'; } catch { /* noop */ }
    const label = 'SEC · $9M';
    const tw = ctx.measureText(label).width + 70;
    ctx.strokeStyle = rgba(PALETTE.down, 0.92);
    ctx.lineWidth = 4;
    roundRect(ctx, -tw / 2, -52, tw, 104, 12);
    ctx.stroke();
    ctx.fillStyle = rgba(PALETTE.down, 0.10);
    ctx.fill();
    ctx.fillStyle = '#F08A8D';
    ctx.textAlign = 'center';
    ctx.fillText(label, 0, 16);
    try { (ctx as any).letterSpacing = '0px'; } catch { /* noop */ }
    ctx.textAlign = 'left';
    ctx.restore();
    // P2e (BGA visual review) — the stamp's impact ring caps at 1.0 scale and
    // 170px radius: the old 200px ring at 1.2× momentarily circled the press
    // card itself (t=785s), reading as a UI ping stamped over the document.
    impactRing(ctx, W * 0.78, H * 0.42, t, 3200, 170, 1.0, PALETTE.down);
    // AUDIT §2.4 — the stamp SLAMS: gold puff + tightened shadow at contact
    impactPuff(ctx, W * 0.78, H * 0.42 + 58, t, 3200, { scale: 1.25 });
  }
  // closing line (right column, clear of captions)
  // AUDIT K-07 — the verdict wrapped 560px from x=1344 and ended ~1904, 16px
  // off the right edge (flush-to-edge text reads as accidentally cropped
  // beside the rotated stamp). Column moved to x=W*0.72 with a 376px wrap:
  // every line now ends ≤ 1760, with a gutter off the press card.
  const ca = clamp01((t - 4200) / 600);
  if (ca > 0) {
    ctx.save();
    ctx.globalAlpha = ca;
    setFont(ctx, 38, 600, FONT_DISPLAY);
    ctx.fillStyle = PALETTE.ink;
    wrapText(ctx, 'Tax alpha you can’t verify is just a brochure.', 376, 38, 600, FONT_DISPLAY).forEach((ln, i) => {
      ctx.fillText(ln, W * 0.72, 560 + i * 54);
    });
    ctx.restore();
  }
  // S-05 — the Principal stands in the case's left margin and DUCKS out of
  // the way when the SEC stamp slams in (report §6.4); before that he points
  // at the document's $4M hot line. M-03 — the stamp also lands ON the body:
  // a compress + spring recoil at t=3200.
  dataSceneFigure(g, 2.1, {
    seed: 34,
    mood: 'urgent',
    // U6 (frame-quality audit) — the duck holds through the stamp beats and
    // RELEASES at the verdict sentence (si 4): he stands back up and catches
    // the case's verdict plate — "SEC · $9M" — into the cupped palm. The
    // stamp's impact beat keeps the duck while it lands.
    avoid: t > 3200 && (g.sentenceIdx ?? 0) < 3, // U4 split — the release moves up one sentence with the verdict cut
    avoidSince: 3200, // FLAW B10 — keys the visible lean-away flinch
    impactT: 3200,
    flinch: 3200, // M5 (review fix) — the FACE startles at the stamp, not only the body
    // FLAW A5 / UPG R4a — the press card is a declared obstacle: the beam can
    // never cross the document before (or after) the duck.
    beamObstacles: [{ x, y, w, h }],
    // U2 re-aim — the aim was the card's LOCAL row-3 y (436); the card renders
    // through the spring transform (translate centre → scale → translate back),
    // which lands row 3's line end at screen y ≈ 656. The baton pointed 220px
    // above the datum. Aim now matches the transformed card at rest (ent→1):
    // x = card right edge − 110, y = y + h/2 + (rowY + 20 − h/2).
    focal: (si) => (si <= 3
      ? { x: x + w / 2 + (w - 110 - w / 2), y: y + h / 2 + (194 + 3 * 74 + 20 - h / 2) }
      : null),
    // U6 — the verdict plate caught at the final sentence (report U6: he
    // picks the verdict up; the case's payoff is IN his hand).
    hold: { size: 300, draw: (c, sz) => heroPlate(c, sz, 'SEC · $9M', 'BETTERMENT, 2023') },
    // U1-6 (visual review Part 3) — the caught plate landed while the press
    // card was still at full ink and its label row overlapped the card's
    // "25,000+ client accounts affected" line (baselines 17px apart, 126px
    // x-overlap, verified 790.3s — and invisible to the 5s QA grid). The catch
    // now starts AFTER the card recedes, and the plate rests deeper at belly
    // height so label and card text can never share a band. U4 split: the
    // verdict sentence ("Tax alpha you can't verify…") cuts to the face-cam,
    // so this beat speaks four sentences and the catch lands on the last.
    holdWhen: (si) => si >= 3, holdCatchSi: 3,
    holdRestDy: 220,
  });
}
