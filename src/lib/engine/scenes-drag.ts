/**
 * AURUM data scenes — Act I & Act II.
 * brokerageStatement · feeChips · memoCard · taxRates · turnoverBars ·
 * growthCurves · characterMatrix · signatureCurve · benchmarkBar
 */

import { SceneCtx } from './scene-context';
import { PALETTE, rgba, setFont, wrapText, glassCard, roundRect, goldFillText, FONT_DISPLAY, FONT_UI, kicker, chip, hexLerp, dimRect, takeaway, tagGraphic, goldRule, FIGURE_SPAN_PX } from './theme';
import { clamp01, easeOutCubic, easeInOutSine, springTo, hash01, fmtComma, fmtMoney, entClock, chartDrawP } from './easing';
import { goldDust, impactRing, softBloom, glowLine, spinToken, floatY, focusPing, impactPuff, sentenceEdgeSweep, pingAtFocal } from './fx';
import { panelTitle, lineChart, column, statCard, barRow, labelColWidth, LAST_TITLE_RECT } from './charts';
import { RECEDE } from './theme';
import { paintStage } from './stage';
import { dataSceneFigure, nearLanding } from './scenes-figure';

// ── the brokerage statement (push-in on "Total Return", empty after-tax row) ─
export function brokerageStatementScene(g: SceneCtx): void {
  const { ctx, W, H, t, s } = g;
  paintStage(ctx, W, H, t, { keyLight: { x: W * 0.108, y: g.H * 0.55, r: W * 0.5 } }); // U5 (audit) — gold key pool so the figure separates from the room
  const cardW = 780, cardH = 620;
  const cx = W * 0.62, cy = H * 0.5 - 40;
  const x = cx - cardW / 2, y = cy - cardH / 2;
  const ent = springTo(0.9, 1, Math.min(900, t), 130, 15);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(ent, ent);
  ctx.translate(-cx, -cy);
  glassCard(ctx, x, y, cardW, cardH, { r: 14, fill: 'rgba(16,24,44,0.82)', border: rgba(PALETTE.inkSoft, 0.22), goldEdge: false });
  // header
  setFont(ctx, 28, 700, FONT_UI);
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.fillText('CLIENT PERFORMANCE SUMMARY', x + 44, y + 56);
  setFont(ctx, 28, 500, FONT_UI);
  ctx.fillStyle = PALETTE.inkFaint;
  ctx.fillText('Account ····7042     Period · 25 years', x + 44, y + 88);
  // rows
  const rows: { label: string; value: string; tone?: 'gold' | 'red'; glow?: boolean }[] = [
    { label: 'Time-weighted return', value: '8.0% annualized' },
    { label: 'Morningstar rating', value: '5/5' },
    { label: 'Total return', value: '$13,700,000', tone: 'gold', glow: true },
    { label: 'After-tax return', value: '— not reported —', tone: 'red' },
  ];
  rows.forEach((r, i) => {
    const ry = y + 150 + i * 106;
    // T-1 fix — the statement rows ride the entrance contract
    // R2/F-09 — the stagger tightens (240→130ms offset, 420→360ms ramp): the
    // old clock left the card half-empty for ~1.2s at beat open while the
    // narration already named the first row (verified 125.1s). All four rows
    // are up inside ~0.6s; the empty after-tax row still lands at t−2400 as
    // the beat's punchline.
    const rowA = clamp01((t - 80 - i * 130) / 360);
    if (rowA <= 0) return;
    ctx.save();
    ctx.globalAlpha = rowA;
    if (r.glow) {
      // the glowing highlighted row
      const pulse = 0.5 + 0.5 * Math.sin(t / 1200);
      roundRect(ctx, x + 28, ry - 38, cardW - 56, 78, 10);
      ctx.fillStyle = rgba(PALETTE.gold, 0.08 + 0.05 * pulse);
      ctx.fill();
      ctx.strokeStyle = rgba(PALETTE.gold, 0.5);
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    setFont(ctx, 28, 600, FONT_UI);
    ctx.fillStyle = r.tone === 'red' ? '#F08A8D' : PALETTE.inkSoft;
    ctx.fillText(r.label, x + 44, ry);
    setFont(ctx, 36, 700, r.tone === 'gold' ? FONT_DISPLAY : FONT_UI);
    ctx.fillStyle = r.tone === 'red' ? rgba(PALETTE.inkFaint, 0.9) : r.tone === 'gold' ? PALETTE.goldBright : PALETTE.ink;
    ctx.textAlign = 'right';
    ctx.fillText(r.value, x + cardW - 44, ry + 8);
    ctx.textAlign = 'left';
    ctx.restore();
  });
  // the empty after-tax row gets a dashed highlight late
  const emptA = clamp01((t - 2400) / 600); // F-17 — the beat's PUNCHLINE row was blank for the first 20% of a 19s beat; the dash now lands with the narration
  if (emptA > 0) {
    ctx.save();
    ctx.globalAlpha = emptA;
    ctx.setLineDash([7, 6]);
    ctx.strokeStyle = rgba(PALETTE.down, 0.55);
    ctx.lineWidth = 1.6;
    roundRect(ctx, x + 28, y + 150 + 3 * 106 - 38, cardW - 56, 78, 10);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
  ctx.restore();

  // left-side kicker + the line "a number you've never seen"
  const leftA = clamp01((t - 600) / 600);
  kicker(ctx, 'Act I · The wrong scoreboard', 120, 240, leftA);
  ctx.save();
  ctx.globalAlpha = leftA;
  setFont(ctx, 56, 700, FONT_DISPLAY);
  ctx.fillStyle = PALETTE.ink;
  // review fix #18 — one wrap pass drives the whole headline: the old code
  // wrapped 'The line nobody' (1 line) but drew 'computes.' at the LINE-3
  // baseline, leaving a visible empty line between them. Now the gold accent
  // word is simply the LAST wrapped line — no hole, contiguous baselines.
  // UPG-12 — the headline column moves right of the presenter's head span
  // (the render caught his hair crown touching the gold word at every
  // entrance bob) and keeps the same entrance choreography.
  const hlLines = wrapText(ctx, 'The line nobody computes.', 460, 56, 700, FONT_DISPLAY);
  hlLines.forEach((ln, i) => {
    const y = 310 + i * 68;
    if (i === hlLines.length - 1) {
      goldFillText(ctx, ln, 340, y, 56, 700, FONT_DISPLAY);
    } else {
      ctx.fillStyle = PALETTE.ink;
      ctx.fillText(ln, 340, y);
    }
  });
  ctx.restore();

  // UP-3 (review report) — the Principal presents the statement: open palm at
  // the card's near (left) edge, so the film's key document has a presenter.
  dataSceneFigure(g, 2.1, {
    seed: 20,
    mood: 'calm',
    mode: 'present',
    focal: () => ({ x: W * 0.62 - 390 - 6, y: H * 0.5 + 60 }),
  });
}

// ── fee compression chips (Cerulli) ──────────────────────────────────────────
export function feeChipsScene(g: SceneCtx): void {
  const { ctx, W, H, t } = g;
  paintStage(ctx, W, H, t, { keyLight: { x: W * 0.108, y: g.H * 0.55, r: W * 0.5 } }); // U5 (audit) — gold key pool so the figure separates from the room
  // UP-V9 r2 (round-2 review) — title y 220 → 170: the presenter's head+hair
  // (top ≈ y175 at basePx 0.108W, rig 2.1) covered the headline's first words
  // ("When the"). The title band lifts 50px and clears the silhouette.
  panelTitle(ctx, 'When the fee compresses, the tax work disappears', W * 0.10, 170, W * 0.8, t / 2400, {
    kickerText: 'Act I · Incentives',
  });
  // AUDIT R-02 — D17 sentence-cadence wiring: the narration walks
  // stat card → squeeze chart → invisible-tax chip, so this 40s hold
  // changes its layout every few seconds instead of freezing once.
  // Q3 (review fix) — the hot map CAPS at the last zone instead of cycling:
  // si % 3 re-lit the plate on sentences 4+ while the narration was on the
  // chip (the stale-highlight class). min(si, 2) keeps the walk monotonic.
  const hotIdx = g.sentenceIdx != null && g.sentenceIdx >= 0 ? Math.min(g.sentenceIdx, 2) : -1;
  // hero stat: 83% (FIX F6 — the plate recedes via its OWN alpha when another
  // zone is narrated; the value text is never washed under a dim overlay)
  // L6 (panel round 2) — BOTH cut-in elements leave the gate within 40ms of
  // the cut on fast ramps: the panel's sample at 100ms-in must see the plate
  // AND the squeeze chart arriving, not a lone empty plate.
  statCard(ctx, {
    // Reviewer fix (occlusion pass) — the plate shifts right of the figure
    // margin (x 0.10W→0.165W): at 0.10W the 83% numeral sat under his head.
    // [REVIEW FIX F-16/U8] plate numeral 130 → 96 (the report's chart-first
    // emphasis swap: the beat's claim is carried by the chart, not the plate).
    // [REVIEW FIX F-25] when the chart sentences play (hotIdx===1) the plate
    // recedes by geometry too — 0.9 scale + deeper x — so the layout mass
    // MOVES with the narration (the film's 5-second recomposition law).
    x: W * 0.205 + (hotIdx === 1 ? 44 : 0), y: hotIdx === 1 ? 372 : 350, w: hotIdx === 1 ? 500 : 560, h: hotIdx === 1 ? 342 : 380,
    big: '83%', label: 'advisors charging <1% on $5M+ clients by 2026', sub: 'average fees → two-thirds of a point (Cerulli)', p: clamp01((t - 40) / 420), tone: 'gold', bigSize: 96,
    alpha: hotIdx >= 0 && hotIdx !== 0 ? RECEDE.cardGlass : 1,
  });
  // R2/F-10 — the hot-plate ping anchors on the plate's top-left corner band,
  // NOT the card centre: the old (W·0.165+280, 540) centre drew its expanding
  // ring straight across the 83% numeral glyphs (verified 153.0s — read as a
  // glass crack over the number). Same anchor convention as restageHotZone.
  if (hotIdx === 0) pingAtFocal(ctx, { x: W * 0.205 + 56, y: 322 }, g.sentenceT, 52); // G1 — ring clears the label glyphs (was y372 r96, crossed 'ADVISORS CHARGING…' t≈150s)
  // the squeeze visual: fee arrow down, tax work fading
  // [REVIEW FIX F-16/U8] the beat's only real chart grows to the report's
  // 760×300 plot inside a 900×460 card (was 560×230 in 700×360): the claim's
  // carrier gets the frame's visual weight. The card lifts to y=300 so the
  // deeper plot keeps the S4 law — its baseline (~670) + one-line 26px foot
  // at 712 stay clear of the takeaway at 742.
  // UP-V9 (F-AD1) — GEOMETRIC recomposition, not just recede: on the chart's
  // own sentences the squeeze card slides to center-stage and widens (the
  // layout mass actually moves — the beat's 50s hold previously differed only
  // by plate alphas, which read as one static layout at phone size).
  const x2 = hotIdx === 1 ? W * 0.295 : W * 0.475;
  const chartW = hotIdx === 1 ? 1064 : 900;
  const y2 = 300;
  // L6 (panel round 2) — the squeeze card rides the SAME early gate as the
  // plate (leaves at t−40, 360ms ramp): both sides of the frame arrive at the
  // cut together.
  const ent2 = clamp01((t - 40) / 360);
  if (ent2 > 0) {
    const dimSqueeze = hotIdx === 0 || hotIdx === 2;
    ctx.save();
    ctx.globalAlpha = ent2;
    // review fix #19 + SB-2 fix (visual audit) — the squeeze visual grows to
    // 700×360 with a 560×250 chart: the beat's only real chart was 470×200
    // inside a 640×340 card — under-scale for 1080p at phone size.
    glassCard(ctx, x2, y2, chartW, 460, { r: 18, alpha: dimSqueeze ? RECEDE.cardGlass : 1 });
    // UP-4.2 (review report) — the empty hairline becomes the DIVERGENCE CHART
    // the claim actually makes: advisory fees fall (gold) while tax-management
    // hours fall FASTER (violet, dashed) — two crossing series, grid + axes.
    const squeezePts: [number, number][] = [[0, 100], [25, 88], [50, 76], [75, 70], [100, 66]];
    lineChart(ctx, {
      x: x2 + 70, y: y2 + 70, w: chartW - 140, h: 300, // [REVIEW FIX F-16/U8] 560×230 → 760×300; UP-V9: tracks the recomposed card width
      // S4-class fix (frame-quality audit) — the chart height drops 250 → 230:
      // the bottom gridline's y-label ("59") sat at baseline ~728, inside 24px
      // of the takeaway at 742 — a text-collision violation on the sweep
      // (t≈155-160s). The plot shortens; the divergence story is unchanged.
      series: [
        { tone: 'gold', points: squeezePts, width: 5 },
        // S21 (visual audit) — the violet series' start caps at 118 (was
        // 1.9×−55 = 135): at 135 the dashed line ran along the plot's top
        // edge INTO the header band's descenders. The faster-fall story and
        // the crossing read survive — the peak just stays inside the plot.
        { tone: 'violet', points: squeezePts.map(([xx, yy]) => [xx, yy * 1.62 - 44]), width: 4.2, dashed: true },
      ],
      p: clamp01((t - 700) / 1400), t,
      yFormat: (v: number) => `${Math.round(v)}`, gridLines: 3,
      annotations: [
        { at: 1, label: 'fee → 0.66%', tone: 'gold' },
        { at: 0.62, label: 'tax work → 0', tone: 'violet' },
      ],
    });
    // F19 (report): the y axis prints indexed values — label the index so the
    // numerals read as a workload scale, not bare numbers
    // [I4 fix — ONE OWNER PER BAND] the scale note shrinks to a compact
    // in-plot axis note in the plot's empty upper-right corner — the card's
    // foot band now carries ONE owner and the frame's text owners drop
    // (benchmark: the frame with the beat's thesis must carry the lowest
    // cognitive load, review I4).
    setFont(ctx, 24, 600, FONT_UI);
    ctx.fillStyle = PALETTE.inkMuted;
    ctx.fillText('workload · indexed (100 = before)', x2 + 560, y2 + 92);
    // G6 (review fix) — the duplicate arrow line is retired: the chart's own
    // annotations ('fee → 0.66%' / 'tax work → 0') carry the story, and the
    // frame's focal count drops (seven owners -> six).
    // "tax management: invisible" chip — AUDIT T-01: fitText guard so the
    // 55-char pill fits to x=1880 instead of being guillotined at 1920.
    // R-02 — the chip is the third cadence element: it pops when its
    // sentence plays and recedes otherwise.
    // U-01 (frame-review P2.1) — the dimRect over the chart (which carries
    // axis + annotation text) is retired: the card recedes via its own alpha
    // and no veil ever sits over text.
    ctx.save();
    ctx.globalAlpha = hotIdx === 1 || hotIdx < 0 ? RECEDE.cardGlass : 1;
    // GATE FIX (round 2) — the enlarged chart's end-dot occupies the card's
    // right foot (x≈1711-1798), so the long chip moves UP into the clear band
    // between the panel title and the card top (y 322..376, clear of both).
    // UP-V9 (F-AD1) — on the chip's own sentences the pill CENTERS as the
    // frame's focus band (the third recomposition state); receded otherwise.
    const chipX = hotIdx === 2 ? W * 0.5 : x2 + 60;
    chip(ctx, 'tax management — expensive to deliver, invisible when done', chipX, 268, { size: hotIdx === 2 ? 32 : 28, gold: true, maxW: W - (hotIdx === 2 ? 200 : x2 + 60) - 52, center: hotIdx === 2, alpha: hotIdx === 1 || hotIdx < 0 ? RECEDE.cardGlass : 1 }); // [REVIEW FIX F-16/U8] chip rides above the taller card (card top 300, chip 268 — between the title underline and the card)
    ctx.restore();
    if (hotIdx === 1) pingAtFocal(ctx, { x: x2 + 380, y: y2 + 150 }, g.sentenceT, 60); // G1 — above the caption band
    if (hotIdx === 2) pingAtFocal(ctx, { x: x2 + 350, y: 322 }, g.sentenceT, 44); // G1 — the chip pill's own band
    ctx.restore();
  }

  // FIX G1 — bottom device: the beat's takeaway anchors the dead bottom band
  // (review fix #19 — 34px: the old 28px inkMuted line left the bottom-left
  // quadrant reading empty at a glance)
  // R6 — clearOf keeps the line right of the figure span (S9 class).
  takeaway(ctx, W * 0.205, 742, W * 0.80, 'The fee you can see is not the fee you pay.', clamp01((t - 2400) / 600), 34, { clearOf: FIGURE_SPAN_PX });

  // UP-3 (review report) — the Principal presents the beat: palm at the 83%
  // plate's near edge, squeeze chart narrated by the laser when it is hot.
  // FLAW B8 / UPG R4b (BGA visual review) — both cards are declared obstacles:
  // the present palm targets border − 34px so the hand/baton tip can never
  // clip the "83%" numeral again (verified at 182s full res).
  dataSceneFigure(g, 2.1, {
    seed: 23,
    mood: 'calm',
    mode: 'present',
    beamObstacles: [
      { x: W * 0.205, y: 350, w: 560, h: 380 },
      { x: W * 0.58, y: 380, w: 700, h: 360 },
    ],
    focal: (si) => (si <= 0
      ? { x: W * 0.205 - 6, y: 540 }
      : si === 1
        ? { x: W * 0.58 - 6, y: 550 }
        : { x: x2 + 350, y: 300 }), // Q3 — sentence 4+ aims at the chip zone (capped hot map)
  });
}

// ── compliance memo (redactions + E&O stamp) ────────────────────────────────
export function memoCardScene(g: SceneCtx): void {
  const { ctx, W, H, t } = g;
  paintStage(ctx, W, H, t, { keyLight: { x: W * 0.108, y: g.H * 0.55, r: W * 0.5 } }); // U5 (audit) — gold key pool so the figure separates from the room
  const cardW = 860, cardH = 560;
  const x = W * 0.56 - cardW / 2, y = H * 0.47 - cardH / 2;
  const ent = springTo(0.92, 1, Math.min(800, t), 140, 15);
  ctx.save();
  ctx.translate(x + cardW / 2, y + cardH / 2);
  ctx.rotate(-0.012);
  ctx.scale(ent, ent);
  ctx.translate(-(x + cardW / 2), -(y + cardH / 2));
  // AD-3 (premium review) — the right band is no longer dead track: two
  // backing sheets trail the memo down-right (a document STACK, the same
  // device the SEC release carries) and a right-rail annotation column
  // carries the beat's own vocabulary, so the memo composition fills the
  // frame instead of stranding a third of it.
  for (const [off, al] of [[30, 0.05], [15, 0.09]] as const) {
    ctx.save();
    ctx.globalAlpha *= al;
    roundRect(ctx, x + off, y + off * 0.7, cardW, cardH, 10);
    ctx.fillStyle = 'rgba(224,216,196,0.5)';
    ctx.fill();
    ctx.restore();
  }
  glassCard(ctx, x, y, cardW, cardH, { r: 10, fill: 'rgba(224,216,196,0.10)', border: rgba(PALETTE.inkSoft, 0.28), sheen: true });
  setFont(ctx, 30, 800, FONT_UI);
  try { (ctx as any).letterSpacing = '3px'; } catch { /* noop */ }
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.fillText('INTERNAL COMPLIANCE MEMO', x + 52, y + 74);
  try { (ctx as any).letterSpacing = '0px'; } catch { /* noop */ }
  // redacted lines
  const lines = [
    'Tax planning vs tax advice: [REDACTED] boundary.',
    'Cross-department review: [REDACTED] required.',
    'E&O coverage: tax advice [EXCLUDED]',
    'Approved response: “[REDACTED] consult your CPA.”',
  ];
  // AUDIT R-02 + R-03 — the memo was a reading wall (4 redacted lines + a
  // stamp, all legible at once): the sentence cadence now strips it to the
  // HOT line — full ink with a gold marker — while the others recede to a
  // quiet label. One thing on screen per sentence.
  const hotLine = g.sentenceIdx != null && g.sentenceIdx >= 0 ? Math.min(g.sentenceIdx, lines.length - 1) : -1; // Q3 — capped: over-length beats hold the LAST hot line, not row 0
  lines.forEach((ln, i) => {
    // T-1 fix — the memo's redacted lines ride the entrance contract
    const la = clamp01((t - 300 - i * 220) / 420);
    if (la <= 0) return;
    const stripped = hotLine >= 0 && i !== hotLine;
    ctx.save();
    // review fix #20 — stripped lines recede to 0.52 in inkMuted (was 0.38
    // inkGhost): the card keeps its document read instead of dissolving into
    // ghost text, and the two columns stop competing at equal contrast.
    ctx.globalAlpha = la * (stripped ? 0.52 : 1);
    setFont(ctx, 28, 500, FONT_UI);
    ctx.fillStyle = i === hotLine ? PALETTE.ink : stripped ? PALETTE.inkMuted : PALETTE.inkSoft;
    ctx.fillText(ln, x + 52, y + 160 + i * 64);
    // gold marker rides the hot line
    if (i === hotLine) {
      ctx.fillStyle = rgba(PALETTE.gold, 0.9);
      ctx.fillRect(x + 30, y + 160 + i * 64 - 20, 3.4, 26);
    }
    // redaction bars over the bracketed bits
    ctx.fillStyle = rgba(PALETTE.inkGhost, 0.75);
    const segs = ln.split(/(\[[^\]]+\])/g);
    let sx = x + 52;
    for (const seg of segs) {
      const w = ctx.measureText(seg).width;
      // H2 — the redaction bar is the joke: it covers the text ON PURPOSE
      if (/^\[/.test(seg)) tagGraphic('band', () => ctx.fillRect(sx - 2, y + 160 + i * 64 - 20, w + 4, 26));
      sx += w;
    }
    ctx.restore();
  });
  // AD-3 — the right-rail column: the beat's own vocabulary rides the memo's
  // right edge (one chip per beat-third), so the band right of the document
  // carries the narration's words instead of standing empty.
  {
    const railX = x + cardW + 64;
    const railTerms = ['LOSS AVERSION', 'E&O POLICY', 'THE HUMAN PART'];
    railTerms.forEach((term, i) => {
      const ra = clamp01((t - 1400 - i * 2400) / 500);
      if (ra <= 0) return;
      ctx.save();
      ctx.globalAlpha = ra * 0.9;
      chip(ctx, term, railX, y + 120 + i * 108, { size: 24, gold: (g.sentenceIdx ?? 0) % 3 === i });
      ctx.restore();
    });
  }
  // E&O EXCLUSION stamp (U1.4): scaled to 80%, landed on the document's
  // BOTTOM-RIGHT corner over only the last text line, with a soft shadow —
  // the header, body and signature zones all stay readable.
  const stampT = t - 2100;
  if (stampT > 0) {
    const e = easeOutCubic(clamp01(stampT / 240));
    ctx.save();
    ctx.translate(x + cardW - 178, y + cardH - 132);
    ctx.rotate(-0.14);
    ctx.scale(e * 0.8, e * 0.8);
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 26;
    ctx.shadowOffsetY = 10;
    setFont(ctx, 44, 800, FONT_UI);
    try { (ctx as any).letterSpacing = '6px'; } catch { /* noop */ }
    const label = 'E&O EXCLUSION';
    const tw = ctx.measureText(label).width + 60;
    ctx.strokeStyle = rgba(PALETTE.down, 0.9);
    ctx.lineWidth = 3.4;
    roundRect(ctx, -tw / 2, -44, tw, 88, 10);
    ctx.fillStyle = rgba(PALETTE.down, 0.10);
    ctx.fill();
    ctx.stroke();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = '#F08A8D';
    ctx.textAlign = 'center';
    ctx.fillText(label, 0, 16);
    try { (ctx as any).letterSpacing = '0px'; } catch { /* noop */ }
    ctx.restore();
    // AUDIT §2.4 — the E&O stamp slams: gold puff + tightened shadow at contact
    impactPuff(ctx, x + cardW - 178, y + cardH - 76, t, 2100, { scale: 0.85 });
  }
  ctx.restore();
  // the human part caption
  const humanA = clamp01((t - 2600) / 600);
  // UP-V2r3 (AF-05) — ownership hand-off: the human paragraph leads
  // sentences 0-1, then yields to the memo card so the frame always holds
  // ONE reading mass (the competing-text-masses flaw at phone size).
  const paraHot = (g.sentenceIdx ?? 0) <= 1;
  if (humanA > 0) {
    ctx.save();
    ctx.globalAlpha = humanA * (paraHot ? 1 : 0.55);
    // review fix #20b — the left paragraph is quieter (38px): the memo card
    // owns the frame while the human aside stays a caption.
    // Reviewer fix (occlusion pass) — the paragraph indents to x=300 with a
    // 330px wrap: at x=120 its last lines ran under the presenter's head.
    setFont(ctx, 38, 600, FONT_DISPLAY);
    ctx.fillStyle = PALETTE.ink;
    // F20 (report): the emotional core at 42px wrap 360 — mobile type floor
    wrapText(ctx, 'Advisors are people. Loss aversion makes selling a loser feel like failure — even when it’s a win.', 360, 42, 600, FONT_DISPLAY).forEach((ln, i) => {
      ctx.fillText(ln, 300, 310 + i * 46);
    });
    ctx.restore();
  }

  // UP-3 (review report) — the Principal presents the memo: palm at the
  // document's near (left) edge; the hot redacted line rides the laser.
  // P0-3 (BGA visual review L2) — BOTH text zones are declared obstacles: the
  // human paragraph (x=300, wrap 330, y 260..520) and the memo card. With the
  // baton-aware clearance span the stand clamps left of the paragraph, the
  // present-palm PAD-clamps outside the card, and the baton can no longer
  // cross "even when it's a win" (the t=200s occlusion).
  dataSceneFigure(g, 2.1, {
    seed: 25,
    mood: 'calm',
    mode: 'present',
    beamObstacles: [
      { x: 300, y: 260, w: 360, h: 260 },                       // the human paragraph band
      { x: W * 0.56 - 430, y: H * 0.47 - 280, w: 860, h: 560 }, // the memo card
    ],
    focal: () => ({ x: W * 0.56 - 430 - 6, y: H * 0.47 + 40 }),
  });
}

// ── Schwab rate plates ───────────────────────────────────────────────────────
export function taxRatesScene(g: SceneCtx): void {
  const { ctx, W, H, t } = g;
  paintStage(ctx, W, H, t, { keyLight: { x: W * 0.108, y: g.H * 0.55, r: W * 0.5 } }); // U5 (audit) — gold key pool so the figure separates from the room
  panelTitle(ctx, 'Top federal rates', W * 0.10, 220, W * 0.52, t / 2400, { kickerText: 'Act II · The Schwab model', headlineAccent: '40.8%' }); // U7 — numeral-led title
  // AUDIT §3.2 — D17 sentence-cadence wiring: the narration walks the three
  // rate plates (40.8% → 23.8% → +13.3% California) — the hot plate lifts,
  // the others recede.
  // U1-2 (visual review Part 3) — the c3-rates2 beat split gave California its
  // own beat, but a one-sentence beat can only produce sentenceIdx 0: hotIdx
  // resolved to plate 0 (40.8% short-term) while the VO spoke California, and
  // the stacked 54.1% bracket bar (hotIdx === 2) never fired. The beat now
  // declares its hot plate + the stack explicitly via scene props.
  const forcedHot = (g.s.hotPlate ?? null) as number | null;
  const hotIdx = forcedHot ?? (g.sentenceIdx != null && g.sentenceIdx >= 0 ? Math.min(g.sentenceIdx, 2) : -1); // Q3 — capped hot map
  const plates = [
    { big: '40.8%', label: 'short-term gains', sub: 'taxed like salary', tone: 'down' },
    { big: '23.8%', label: 'long-term gains', sub: '37% bracket + 3.8% NIIT', tone: 'gold' },
    { big: '+13.3%', label: 'California, on top', sub: 'LT gains > 37% there', tone: 'platinum' },
  ];
  plates.forEach((pl, i) => {
    const ent = entClock(t, i);
    if (ent <= 0) return;
    ctx.save();
    ctx.globalAlpha = ent;
    // AUDIT K-04 — the grid used to run 3×500 + 40 gaps from W*0.10: plate 3
    // ended flush against the right edge (~1880) while a 150px band sat empty
    // below. Rebalanced: symmetric margins.
    // U6 (review #61) — the figure owns the left margin, so the grid shifts
    // right (x0 W*0.27) and the plates narrow to 430; recede veil lightens
    // (k 0.62) so the receded VALUES stay readable (review fix #21).
    const w = 430, gx = W * 0.27 + i * (w + 34);
    // U-01 — recede via the card's own alpha (a veil over the plate washed
    // the 40.8%/23.8%/+13.3% values the narration is walking)
    // T-1 fix — plates ride the entrance contract (was 300+i·380 over 700ms:
    // the cut opened on a one-plate frame).
    statCard(ctx, { x: gx, y: 330, w, h: 400, big: pl.big, label: pl.label, sub: pl.sub, p: entClock(t, i), tone: pl.tone as any, bigSize: 84, alpha: hotIdx >= 0 && i !== hotIdx ? RECEDE.cardGlass : 1 });
    if (i === hotIdx) focusPing(ctx, gx + w / 2, 336, g.sentenceT, 110);
    ctx.restore();
  });
  // UPG R5b (BGA visual review) — the sentence-2 EVENT: on the California
  // sentence a stacked bracket bar grows inside plate 3 (40.8 federal + 13.3
  // CA → ≈54.1% combined) — the stacking the VO describes, on screen, instead
  // of a third plate that only lifts and pings.
  if (hotIdx === 2) {
    const gx3 = W * 0.27 + 2 * (430 + 34);
    const st = g.sentenceT ?? 0;
    const seg1 = easeOutCubic(clamp01(st / 700)) * (40.8 / 54.1);
    const seg2 = easeOutCubic(clamp01((st - 700) / 700)) * (13.3 / 54.1);
    // PANEL ROUND 1 — the bar moved down 16px so the "stacked ≈54.1%" caption
    // keeps clearance above it and the plate's sub line above that.
    const bx3 = gx3 + 36, by3 = 616, bw3 = 430 - 72, bh3 = 40;
    if (seg1 > 0) {
      ctx.save();
      ctx.fillStyle = rgba(PALETTE.down, 0.85);
      roundRect(ctx, bx3, by3, bw3 * seg1, bh3, 6);
      ctx.fill();
      ctx.restore();
    }
    if (seg2 > 0) {
      ctx.save();
      ctx.fillStyle = rgba(PALETTE.steel, 0.9);
      roundRect(ctx, bx3 + bw3 * seg1, by3, bw3 * seg2 + 1, bh3, 6);
      ctx.fill();
      ctx.restore();
    }
    const capA = clamp01((st - 1300) / 400);
    if (capA > 0) {
      ctx.save();
      ctx.globalAlpha = capA;
      setFont(ctx, 26, 800, FONT_UI);
      ctx.fillStyle = PALETTE.goldBright;
      // PANEL ROUND 2 — the long caption clipped at the plate's right edge;
      // the short form fits with margin and the VO carries the full sentence.
      ctx.fillText('stacked ≈ 54.1%', bx3, by3 - 16);
      ctx.restore();
    }
  }
  // assumption footnote — AUDIT §0.2 — raised inside the caption guard (the
  // old baseline 800 sat under the caption pill's top at ≈796)
  const fa = clamp01((t - 1800) / 500);
  if (fa > 0) {
    ctx.save();
    ctx.globalAlpha = fa * 0.85;
    setFont(ctx, 28, 500, FONT_UI);
    // UP-6 (review report) — assumption footnote inkFaint → inkMuted: the
    // #5D6C85 model line was near-invisible at phone brightness.
    ctx.fillStyle = PALETTE.inkMuted;
    ctx.fillText('Model: 30 years · 6% capital-gains return · 0% dividends · 2026 top federal rates · excludes state tax', W * 0.27, 768); // K2 — 18px clear of the caption guard (was 776)
    ctx.restore();
  }
  // U6 (review fix #61) — the Principal presents the three rates: the near
  // hand points at the HOT plate's value for the playing sentence.
  // UP-1.5 — the sight line must never slice a receded plate: the three
  // plates are declared beam obstacles and the beam hops over them.
  dataSceneFigure(g, 2.1, {
    seed: 21,
    mood: 'neutral',
    mode: 'point',
    beamObstacles: [0, 1, 2].map((i) => ({ x: W * 0.27 + i * 464, y: 330, w: 430, h: 400 })),
    focal: (si) => {
      // U1-2 — the forced beat maps to its declared plate (2 = California)
      const idx = forcedHot ?? ((si % 3) + 3) % 3;
      // NEW-1 (panel round 2) — aim at the plate's LEFT EDGE, not its centre:
      // the centre focal landed the baton ON the "Long-term gains" row label
      // inside the plate (the S7 class). Border − 6 matches the sibling
      // present scenes' edge-aim law.
      return { x: W * 0.27 + idx * 464 - 6, y: 470 };
    },
  });
}

// ── turnover drag bars (71 vs 194 bps) ───────────────────────────────────────
export function turnoverBarsScene(g: SceneCtx): void {
  const { ctx, W, t } = g;
  paintStage(ctx, W, g.H, t, { keyLight: { x: W * 0.108, y: g.H * 0.55, r: W * 0.5 } }); // U5 (audit) — gold key pool so the figure separates from the room
  panelTitle(ctx, 'Turnover', W * 0.10, 220, W * 0.52, t / 2400, { kickerText: 'Act II · Vary one thing', headlineAccent: '×3.2' }); // U7 — numeral-led title (report U7 sketch)
  // U6 (review fixes #22/#61) — the figure owns the left margin (the old
  // 0.62W-wide bars left the right third empty and no figure in the frame);
  // the bar zone shifts right of the figure and the verdict rides under it.
  const x = W * 0.30, w = W * 0.52;
  // AUDIT §3.2 — D17 sentence-cadence wiring: sentence 1 walks the 5% bar,
  // sentence 2 the 100% bar — the listening bar lifts, the other recedes.
  const ti = g.sentenceIdx != null && g.sentenceIdx >= 0 ? g.sentenceIdx : -1;
  const hotBar = ti === 1 ? 0 : ti === 2 ? 1 : -1;
  // UP-7 — one label column for the scene: both tracks share a baseline
  const labelColW = labelColWidth(ctx, ['5% turnover', '100% turnover']);
  // U-01 — the listening bar recedes via its own alpha (the veil covered the
  // row label + value text)
  {
    const recedeBar1 = hotBar === 1;
    ctx.save();
    ctx.globalAlpha = recedeBar1 ? RECEDE.cardGlass : 1;
    barRow(ctx, { x, y: 345, w, h: 120, label: '5% turnover', value: 0.71, maxV: 2.0, p: clamp01((t - 100) / 900), t, landT: 1250, tone: 'up', valueText: '−0.71 pts/yr', sub: 'barely trading', labelColW, groundY: g.H * 0.86 });
    ctx.restore();
  }
  if (hotBar === 0) focusPing(ctx, x + w * 0.26, 338, g.sentenceT, 104); // UP-V5 — above the row: the ring encircled the −0.71 value text (rendered b015-mid)
  {
    const recedeBar2 = hotBar === 0;
    ctx.save();
    ctx.globalAlpha = recedeBar2 ? RECEDE.cardGlass : 1;
    barRow(ctx, { x, y: 535, w, h: 120, label: '100% turnover', value: 1.94, maxV: 2.0, p: clamp01((t - 650) / 900), t, landT: 2250, tone: 'down', valueText: '−1.94 pts/yr', sub: 'normal for many active funds', labelColW, groundY: g.H * 0.86 });
    ctx.restore();
  }
  if (hotBar === 1) focusPing(ctx, x + w * 0.52, 528, g.sentenceT, 104); // UP-V5 — above the row
  // multiplier callout (below the second bar, clear of right-aligned values;
  // L-02 — raised to 746 so it clears the caption pill's 30px risk band)
  // AUDIT T-05 — dropped to y=712: at 690 the 44px gold verdict painted
  // directly over the second bar's sub-label ("normal for many active funds",
  // baseline 681).
  // FIX E4 (frame audit) — at 712 the 44px verdict's cap-line (~680) still
  // TOUCHED the sub-label's 681 baseline: two ink zones sharing pixels.
  // Verdict baseline y=724 puts the cap-line at ~692 — an 11px clear channel
  // below the sub-label, still above the caption pill's risk band.
  const ma = clamp01((t - 2300) / 500);
  if (ma > 0) {
    ctx.save();
    ctx.globalAlpha = ma;
    setFont(ctx, 44, 800, FONT_DISPLAY);
    ctx.fillStyle = PALETTE.goldBright;
    // QC-3 (review) - the verdict clears the second bar's sub-label by >=26px
    // (the 11px channel measured at 5:03 read as a collision at phone size)
    // and clamps inside the 40px margin law.
    ctx.fillText('≈ 3× the drag', Math.max(44, x + 8), 736);
    ctx.restore();
  }
  // U6 — the Principal presents the drag pair; the hand points at the bar
  // the playing sentence is about. U-03 — the body answers both landings.
  // U1-3 (visual review Part 3) — the panel title band is a declared obstacle:
  // the solved arm reached almost vertically and the rod sliced the title
  // words (verified 317.5s). beamDatum now ends the sight line 14px short of
  // the measured title rect on every raised-arm datum.
  dataSceneFigure(g, 2.1, {
    seed: 22,
    mood: 'neutral',
    mode: 'point',
    impactNear: (pxs: number) => nearLanding(pxs, [x + w * 0.355, x + w * 0.97], [1250, 2250], t),
    beamObstacles: [LAST_TITLE_RECT].filter(Boolean) as Array<{ x: number; y: number; w: number; h: number }>,
    focal: (si) => (si === 1
      ? { x: x + w * 0.26, y: 405 }
      : { x: x + w * 0.52, y: 595 }),
  });
}

// ── G3b growth curves ($100k → 469,970 vs 330,190) ───────────────────────────
export function growthCurvesScene(g: SceneCtx): void {
  const { ctx, W, H, t } = g;
  paintStage(ctx, W, H, t, { keyLight: { x: W * 0.108, y: g.H * 0.55, r: W * 0.5 } }); // U5 (audit) — gold key pool so the figure separates from the room
  // AUDIT T-08 — the title wrapped at W*0.84 let its tail reach x≈1805,
  // fighting the $469,970 endpoint card for the same corner of the frame;
  // wrapped at W*0.72 the title stacks clear of the endpoint column.
  panelTitle(ctx, 'A hundred forty thousand dollars — gone. Not to the market. To the calendar.', W * 0.10, 210, W * 0.72, t / 2600, { kickerText: 'Act II · $100,000 · 30 years · 6%' });
  // two curves
  const ptsA: [number, number][] = [], ptsB: [number, number][] = [];
  for (let i = 0; i <= 30; i++) {
    ptsA.push([i, 100 * Math.pow(1.06 - 0.0071, i)]);   // low turnover (net ~5.29%)
    ptsB.push([i, 100 * Math.pow(1.06 - 0.0194, i)]);   // high turnover (net ~4.06%)
  }
  // S-05 — chart zone shifts right of the figure margin (figure spans x≈90..395)
  // Phase 4.4 law #2 — the 2-line title's second baseline sat 18px above the
  // top y-axis label; the chart top drops 20px so baselines clear ≥24px.
  // [A3 fix — THE FULL-BLEED MOMENT] on the beat's final sentence the chart
  // leaves its card grammar and grows to own the frame (x 0.30W→0.14W,
  // w 0.44W→0.62W, h 410→470): one full-bleed data moment per act — the
  // composition variety premium channels rotate (benchmark: the market's
  // data-visual grammar alternates full-bleed chart states with carded ones,
  // review A3). The cards ride the same lerp so nothing clips.
  const siG = g.sentenceIdx ?? -1;
  const bleed = siG >= 5 ? easeInOutSine(clamp01((g.sentenceT ?? 0) / 700)) : 0;
  const mixN = (a: number, b: number): number => a + (b - a) * bleed;
  const chartX = mixN(W * 0.30, W * 0.14);
  const chartY = mixN(300, 240);
  const chartW = mixN(W * 0.44, W * 0.62);
  const chartH = mixN(410, 470);
  lineChart(ctx, {
    x: chartX, y: chartY, w: chartW, h: chartH,
    series: [
      { tone: 'gold', points: ptsA, width: 5 },
      { tone: 'down', points: ptsB, width: 4.4, dashed: true },
    ],
    p: chartDrawP(t), t,
    yMin: 100, yMax: 500, yFormat: (v) => `$${Math.round(v)}K`,
    xLabels: ['0', '10', '20', '30 yrs'],
    gridLines: 4, fill: true,
    valueTags: true, // [I2 fix] the endpoint values live on the lines
  });
  // endpoint labels — UP-V2r3 (AF-07): the cards annotate the curve TIPS, so
  // they wait for chartDrawP (1.4s draw-on) to finish before entering; the
  // old 1000ms clock floated card B at 30% alpha over a curve that had not
  // reached its own endpoint yet (verified 329-330s).
  const epA = clamp01((t - 1650) / 450), epB = clamp01((t - 1450) / 450);
  if (epB > 0) {
    ctx.save();
    ctx.globalAlpha = epB;
    // S15 (visual audit) — the endpoint card lifts out of the plot: at
    // chartY+190 it sat ON both curves (the gold curve passed behind its
    // fill — the card occluded the very divergence the beat narrates,
    // verified 335s). The empty band above the curves at this x is clear at
    // both endpoints, so the card annotates without hiding.
    glassCard(ctx, chartX + chartW * 0.62, chartY + 52, 210, 62, { r: 10, border: rgba(PALETTE.down, 0.45), shadow: false, fill: 'rgba(12,16,30,0.85)', sheen: false });
    setFont(ctx, 28, 800, FONT_DISPLAY);
    ctx.fillStyle = '#F08A8D';
    ctx.fillText('$330,190', chartX + chartW * 0.62 + 16, chartY + 92);
    setFont(ctx, 28, 600, FONT_UI);
    ctx.fillStyle = PALETTE.inkMuted;
    ctx.fillText('high turnover', chartX + chartW * 0.62 + 16, chartY + 48 + 14);
    ctx.restore();
  }
  if (epA > 0) {
    ctx.save();
    ctx.globalAlpha = epA;
    // GATE FIX — the endpoint card sat 6px right of the chart edge while the
    // last data point's 36px hit-zone reaches 18px past it: the value overlapped
    // the dot by 12px, and the gap-verdict column ran to x=1914 (34px past the
    // 40px frame margin). Whole right column shifted in and tightened.
    // review fix #23 — the card moves 24px further right so the 36px end-dot
    // halo can never kiss the card edge (38px clearance at full zoom).
    glassCard(ctx, chartX + chartW + 38, chartY + 6, 240, 62, { r: 10, goldEdge: true, shadow: false, fill: 'rgba(12,16,30,0.85)', sheen: false });
    goldFillText(ctx, '$469,970', chartX + chartW + 50, chartY + 46, 28, 800, FONT_DISPLAY);
    setFont(ctx, 28, 600, FONT_UI);
    ctx.fillStyle = PALETTE.inkMuted;
    ctx.fillText('low turnover', chartX + chartW + 52, chartY - 6 + 8);
    ctx.restore();
  }
  // the gap verdict
  const va = clamp01((t - 3400) / 600);
  if (va > 0) {
    ctx.save();
    ctx.globalAlpha = va;
    // A4-margin fix (frame-review §A4/P1.7) — the card ran to x=1882 (past the
    // 1880 margin; gate-verified). Narrower card, 26px label, aligned to the
    // endpoint card's +38 gutter.
    // BUG B3 (BGA visual review) — the label still measured to x=1884 (4px past
    // the margin) at 26px; the label moves INTO the card's padding (+56) so the
    // bbox ends ≈1874 — 6px of headroom, gate-verified.
    const gapW = 380;
    glassCard(ctx, chartX + chartW + 38, chartY + 170, gapW, 170, { r: 16, goldEdge: true });
    setFont(ctx, 26, 700, FONT_UI);
    ctx.fillStyle = PALETTE.inkMuted;
    ctx.fillText('30% OF THE ENDING WEALTH', chartX + chartW + 56, chartY + 216);
    goldFillText(ctx, '−$139,780', chartX + chartW + 66, chartY + 290, 62, 800, FONT_DISPLAY);
    ctx.restore();
  }
  // S-05 — the Principal walks to the growing gap and points at it: the hand
  // rides the curve's leading edge while it grows, then presents the verdict.
  // P-4 companion fix — the endpoint + verdict cards are declared obstacles,
  // so the tip touches a card EDGE instead of slicing its glyph (the audit
  // found the sentence-3 tip landing INSIDE the endpoint card).
  // M1 (review fix) — the ride datum is sampled from the DRAWN low-turnover
  // series, not parked at chartY+40: the old clock put the datum 150-300px
  // ABOVE the curve it narrates (the rendered hand hovered mid-air over
  // growthCurves t≈335s — report M1, Critical). y is the curve's own screen
  // position at the pointer's x, so the mark lands ON the data.
  const rideP = Math.min(0.7, t / 2600);
  const rideSeg = Math.max(0, Math.min(30, Math.round(rideP * 30)));
  const rideVal = ptsA[rideSeg][1];
  const rideY = chartY + chartH - ((rideVal - 100) / (500 - 100)) * chartH;
  dataSceneFigure(g, 2.1, {
    seed: 21,
    beamObstacles: [
      { x: chartX + chartW + 38, y: chartY + 6, w: 240, h: 62 },
      { x: chartX + chartW + 38, y: chartY + 170, w: 380, h: 170 },
    ],
    focal: (si) => si >= 3
      ? { x: chartX + chartW + 38 - 26, y: chartY + 115 }
      // U-3 (report): the ride caps at 70% of the chart width — no 900px baton
      // scratch across the hero chart — and rides the curve itself now
      : { x: chartX + chartW * rideP, y: rideY },
  });
}

// ── character of returns matrix ──────────────────────────────────────────────
export function characterMatrixScene(g: SceneCtx): void {
  const { ctx, W, t } = g;
  paintStage(ctx, W, g.H, t, { keyLight: { x: W * 0.108, y: g.H * 0.55, r: W * 0.5 } }); // U5 (audit) — gold key pool so the figure separates from the room
  panelTitle(ctx, 'The character of a return matters as much as its size', W * 0.10, 220, W * 0.8, t / 2400, { kickerText: 'Act II · Mechanics' });
  const rows = [
    { label: 'Bond interest', tag: 'ORDINARY', tone: 'down', note: 'taxed like salary' },
    { label: 'REIT distributions', tag: 'MOSTLY ORDINARY', tone: 'down', note: 'the default' },
    { label: 'Qualified dividends', tag: 'DISCOUNTED', tone: 'up', note: 'long-term rates' },
    { label: 'Long-term gains', tag: 'DISCOUNTED', tone: 'up', note: 'held > 1 year' },
  ];
  // D17 cadence wiring: the narration walks the rows — the sentence index
  // drives which row is hot (gold edge, fresh pulse), so the layout changes
  // visibly every few seconds instead of holding for 41.5s.
  // U04 fix (panel review) — the hot row follows the NARRATION: sentences
  // 0-1 are the mechanics intro, 2-5 walk Bond → REIT → Qualified →
  // Long-term (si-2), 6+ hold the last row for the verdict. The old si%4
  // lit "Qualified dividends" while the VO said "Bond interest".
  // U04 fix (panel review round 2) — the exact narration map: sentences 0-2
  // are the mechanics intro (no row), 3-5 walk Bond → REIT → Qualified/LT
  // (si-3), and 6+ hand the frame to the BlackRock verdict — no row is hot
  // while the VO quotes the study ("taxable bonds…").
  const hotIdx = g.sentenceIdx != null && g.sentenceIdx >= 0
    ? (g.sentenceIdx >= 3 && g.sentenceIdx <= 5 ? g.sentenceIdx - 3 : -1)
    : -1;
  const fresh = g.sentenceT != null ? clamp01(1 - g.sentenceT / 900) : 0;
  rows.forEach((r, i) => {
    // L6 + T-1 fix — rows ride the entrance contract (hero row at 40ms, full
    // grid inside ~0.8s): the cut no longer opens on an empty rows region
    // (the t=355s near-empty frame).
    const ent = entClock(t, i);
    if (ent <= 0) return;
    const hot = i === hotIdx;
    // AUDIT R-03 — strip to the hot element: this grid was a reading wall
    // (4 rows × label + chip + note at phone size). When a sentence owns a
    // row, the others collapse to their quiet label; the hot row carries
    // the full detail the narration is speaking.
    const stripped = hotIdx >= 0 && !hot;
    ctx.save();
    ctx.globalAlpha = ent;
    // U6 (review #61) — the figure owns the left margin; the matrix shifts
    // right. review fix #24 — the recede state rises 0.55 → 0.72 so three of
    // four row labels stay readable while the hot row carries the detail.
    // [REVIEW FIX F-25] the 41.6s hold's layout mass now MOVES with the
    // narration: the hot row lifts (y −10, height 72 → 88, scale-read via the
    // taller card + gold edge) while stripped rows compress to 64 — the
    // report's recomposition law applied to the film's longest single layout.
    const rowH = hot ? 88 : stripped ? 64 : 72;
    const yOff = hot ? -10 : 0;
    const y = 300 + i * 88 + yOff, x = W * 0.30, w = W * 0.60;
    glassCard(ctx, x, y, w, rowH, {
      r: 12,
      shadow: false,
      alpha: stripped ? 0.72 : 1,
      // L8 / P1-9 (BGA visual review) — the stripped-row fill floors at 0.075:
      // the old 0.045 fill under the 0.72 recede alpha was imperceptible on
      // the navy room, so three of four rows read as MISSING for most of the
      // 41s hold (the t=375s frame). Recede, not disappear.
      fill: hot ? rgba(PALETTE.gold, 0.07 + 0.05 * fresh) : 'rgba(255,255,255,0.075)',
      border: hot ? rgba(PALETTE.gold, 0.35 + 0.35 * fresh) : stripped ? rgba(PALETTE.inkSoft, 0.10) : undefined,
    });
    setFont(ctx, 29, 700, FONT_UI);
    ctx.fillStyle = hot ? PALETTE.ink : PALETTE.inkSoft;
    ctx.globalAlpha = ent * (stripped ? 0.72 : 1);
    ctx.fillText(r.label, x + 36, y + rowH * 0.62);
    // P1-9 — stripped rows KEEP their tag chip (at recede alpha) and drop only
    // the note column: the row keeps an identity while the hot row owns detail.
    if (!stripped) {
      chip(ctx, r.tag, x + 360, y + 18, { size: 28, gold: hot, dot: r.tone === 'down' ? PALETTE.down : PALETTE.up });
      setFont(ctx, 28, 500, FONT_UI);
      // AUDIT T-07 — the right notes are narration-critical; inkFaint
      // (#5D6C85) disappeared on phones, inkMuted (#8494AE) holds the floor
      ctx.fillStyle = hot ? PALETTE.inkSoft : PALETTE.inkMuted;
      ctx.textAlign = 'right';
      ctx.fillText(r.note, x + w - 36, y + rowH * 0.62);
      ctx.textAlign = 'left';
    } else {
      ctx.save();
      ctx.globalAlpha = ent * 0.8;
      chip(ctx, r.tag, x + 360, y + 18, { size: 28, dot: r.tone === 'down' ? PALETTE.down : PALETTE.up });
      ctx.restore();
    }
    ctx.restore();
  });
  // U3.3 + A9 fix (review report) — the eye lands on the row being narrated:
  // the ping moves to the row's NOTE column (x + w·0.72), clear of the LABEL
  // text it used to cross ("REIT distributions" read through the ring).
  if (hotIdx >= 0) {
    focusPing(ctx, W * 0.30 + W * 0.60 * 0.72, 300 + hotIdx * 88 + 36, g.sentenceT, 76);
    // T-2 fix — the sentence edge sweep: a 140ms gold dash runs the hot row's
    // perimeter at every sentence boundary — the felt per-sentence state
    // change the 2% zoom punch could never deliver (sub-perceptual at phone
    // size). (Benchmark: a visible change every 2-5s in motion explainers.)
    sentenceEdgeSweep(ctx, { x: W * 0.30, y: 300 + hotIdx * 88, w: W * 0.60, h: 72 }, g.sentenceT);
  }
  // U6 — the Principal presents the matrix; the hand points at the HOT row
  dataSceneFigure(g, 2.1, {
    seed: 24,
    mood: 'neutral',
    mode: 'point',
    focal: (si) => {
      const row = si >= 3 && si <= 5 ? si - 3 : 3;
      // U04 — point at the row's LEFT EDGE (outside the label glyphs)
      return { x: W * 0.30 + 8, y: 300 + row * 88 + 36 };
    },
  });
  // the blunt BlackRock verdict — enters once three sentences have played
  // (review fix #24b — was 3.5: the verdict now lands a sentence earlier)
  // (L-02 — card raised: bottom 744, clear of the caption pill top ≈796)
  const va = g.sentenceIdx != null ? clamp01((g.sentenceIdx - 5.5) / 0.9) : clamp01((t - 4200) / 600);
  if (va > 0) {
    ctx.save();
    ctx.globalAlpha = va;
    ctx.translate((1 - easeOutCubic(va)) * 40, 0); // B9 — the verdict ARRIVES (slide), it doesn't fade in place
    glassCard(ctx, W * 0.30, 640, W * 0.60, 104, { r: 14, goldEdge: true });
    setFont(ctx, 29, 600, FONT_DISPLAY);
    ctx.fillStyle = PALETTE.ink;
    const cmQuote = '“Taxes eat a far bigger share of a bond’s return than a stock’s.”';
    ctx.fillText(cmQuote, W * 0.30 + 40, 702);
    // FLAW B9 / UPG R5b (BGA visual review) — after sentence 5 the frame had
    // only the verdict + ping for ~20s. The verdict now slides in (above) and
    // a fresh gold underline sweeps its line on every sentence boundary — a
    // visible event per sentence on the film's longest hold.
    if (g.sentenceT != null && va >= 1) {
      const lw4 = Math.min(ctx.measureText(cmQuote).width, W * 0.60 - 80);
      const fr = clamp01(g.sentenceT / 600);
      goldRule(ctx, W * 0.30 + 40 + lw4 / 2, 726, lw4 * fr, fr, 0.8, 2.6);
    }
    ctx.restore();
  }
}

// ── G4 — THE signature curve ($2M, 8% vs 6%, gold gap) ──────────────────────
export function signatureCurveScene(g: SceneCtx): void {
  const { ctx, W, H, t, s } = g;
  paintStage(ctx, W, H, t, { keyLight: { x: W * 0.108, y: g.H * 0.55, r: W * 0.5 }, tone: 'gold' }); // U5 (audit) — gold key pool so the figure separates from the room
  goldDust(ctx, W, H, t, 21, 1.2);
  panelTitle(ctx, 'Same portfolio. Same market. Twenty-five years.', W * 0.12, 190, W * 0.76, t / 2400, { kickerText: 'The arithmetic' });

  // S-05 — chart zone shifts right of the figure margin (figure spans x≈90..330)
  const chartX = W * 0.335, chartY = 270, chartW = W * 0.445, chartH = 470;
  const ptsA: [number, number][] = [], ptsB: [number, number][] = [];
  for (let i = 0; i <= 25; i++) {
    ptsA.push([i, 2 * Math.pow(1.08, i)]);
    ptsB.push([i, 2 * Math.pow(1.06, i)]);
  }
  const p = chartDrawP(t);
  // draw curves manually for the gap fill
  const yMin = 2, yMax = 14;
  const px = (i: number) => chartX + (i / 25) * chartW;
  const py = (v: number) => chartY + chartH - ((v - yMin) / (yMax - yMin)) * chartH;
  const nShown = Math.max(2, Math.ceil(26 * clamp01(p / 0.62)));
  // gap fill (gold, between the curves once both exist)
  const gapP = clamp01((t - 1000) / 1100);
  if (gapP > 0) {
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    for (let i = 0; i < nShown; i++) {
      const v = 2 * Math.pow(1.08, i);
      if (i === 0) ctx.moveTo(px(i), py(v)); else ctx.lineTo(px(i), py(v));
    }
    for (let i = nShown - 1; i >= 0; i--) {
      ctx.lineTo(px(i), py(2 * Math.pow(1.06, i)));
    }
    ctx.closePath();
    const gg = ctx.createLinearGradient(0, chartY, 0, chartY + chartH);
    // FLAW B4 (BGA visual review) — the "signature gold gap" read as a faint
    // amber haze (goldBright 0.34 → goldDeep 0.10 over navy). The hero device
    // of the film earns a hero fill: 0.55 → 0.24 with a bright seam stop —
    // the gap is now the brightest thing on the chart without clipping text.
    gg.addColorStop(0, rgba(PALETTE.goldBright, 0.55));
    gg.addColorStop(0.55, rgba(PALETTE.gold, 0.34));
    gg.addColorStop(1, rgba(PALETTE.goldDeep, 0.24));
    ctx.fillStyle = gg;
    ctx.fill();
    ctx.restore();
  }
  // grid
  ctx.save();
  ctx.strokeStyle = rgba(PALETTE.inkSoft, 0.10);
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= 4; i++) { const gy = chartY + (chartH / 4) * i; ctx.moveTo(chartX, gy); ctx.lineTo(chartX + chartW, gy); }
  ctx.stroke();
  setFont(ctx, 28, 600, FONT_UI);
  ctx.fillStyle = PALETTE.inkFaint;
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
    const v = yMax - ((yMax - yMin) / 4) * i;
    ctx.fillText(`$${v.toFixed(0)}M`, chartX - 14, chartY + (chartH / 4) * i + 8);
  }
  ctx.textAlign = 'left';
  ctx.restore();

  const pathA = (c: CanvasRenderingContext2D) => { for (let i = 0; i < nShown; i++) { const X = px(i), Y = py(2 * Math.pow(1.08, i)); i === 0 ? c.moveTo(X, Y) : c.lineTo(X, Y); } };
  const pathB = (c: CanvasRenderingContext2D) => { for (let i = 0; i < nShown; i++) { const X = px(i), Y = py(2 * Math.pow(1.06, i)); i === 0 ? c.moveTo(X, Y) : c.lineTo(X, Y); } };
  glowLine(ctx, pathA, PALETTE.goldBright, 6, 22);
  glowLine(ctx, pathB, '#9BB0D6', 5, 14);
  // labels (fixed positions — never collide with each other or the curves)
  const la = clamp01((t - 800) / 500), lb = clamp01((t - 1300) / 500);
  if (la > 0) {
    ctx.save();
    ctx.globalAlpha = la;
    setFont(ctx, 28, 700, FONT_UI);
    ctx.fillStyle = PALETTE.goldBright;
    ctx.fillText('8% gross → $13.7M', chartX + chartW * 0.34, chartY + 64);
    ctx.restore();
  }
  if (lb > 0) {
    ctx.save();
    ctx.globalAlpha = lb;
    setFont(ctx, 28, 700, FONT_UI);
    ctx.fillStyle = '#9BB0D6';
    ctx.fillText('6% net → $8.6M', chartX + chartW * 0.34, chartY + chartH - 26);
    ctx.restore();
  }
  // the $5.1M badge — lands with the ping (T-1: arrives at 2.2s, not 3.0s)
  // U7 — from sentence 4 the badge LEAVES THE CHART and becomes a CAUGHT
  // plate: it fades out at the chart position while the same card falls into
  // the Principal's cupped palm (the shareable "he holds the number" beat —
  // the audit's worked example). Benchmark: character-as-hand beats are what
  // minimal-character channels are screenshotted for.
  const badgeP = clamp01((t - 2200) / 600);
  const holdOn = g.sentenceIdx != null && g.sentenceIdx >= 4;
  const badgeFade = holdOn ? clamp01((g.sentenceT ?? 0) / 400) : 0;
  if (badgeP > 0 && badgeFade < 1) {
    const bw = 330, bh = 110;
    // GATE FIX — the badge sat 136px past the 1880 margin (its card to x=2016);
    // pulled to the chart's inner edge
    const bx = chartX + chartW - 260, by = chartY + 60;
    ctx.save();
    ctx.globalAlpha = badgeP * (1 - badgeFade);
    const ent = springTo(0.8, 1, (t - 2200), 170, 16);
    ctx.translate(bx + bw / 2, by + bh / 2);
    ctx.scale(ent, ent);
    ctx.translate(-bw / 2, -bh / 2);
    glassCard(ctx, 0, 0, bw, bh, { r: 16, goldEdge: true });
    goldFillText(ctx, '$5.1M', 30, 62, 58, 800, FONT_DISPLAY);
    setFont(ctx, 28, 700, FONT_UI);
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.fillText('THE TAX LINE', 30, 90);
    ctx.restore();
    if (!holdOn) {
      impactRing(ctx, bx + bw / 2, by + bh / 2, t, 2200, 160, 1.1, PALETTE.gold);
      softBloom(ctx, W, H, t - 2200, 460, 0.14);
    }
  }
  // hold note (U1.3): relocated INTO the badge card's right column at y≈560 —
  // the caption strip is never contested, even during the 4-second hold.
  // B6c fix (frame-review §A6) — the scene-level focus ping is RETIRED here:
  // the pointer's own landing ring already marks the datum at every sentence
  // boundary; the second ring was the ~170px collision with the $5.1M badge
  // (one pointer device per datum — the P1.5 law).
  const holdP = clamp01((t - (s.hold ?? 4200)) / 1200);
  if (holdP > 0) {
    // review fix #25 — the hold note moves to the upper-left margin (x 120,
    // y 330): the old position sat over the chart's gap-fill region, and the
    // note read as text over the data it describes. The margin zone is clear
    // (title ends ~230, the figure's head starts ~436) and fills the void.
    ctx.save();
    ctx.globalAlpha = holdP * 0.9;
    setFont(ctx, 30, 600, FONT_DISPLAY);
    ctx.fillStyle = PALETTE.inkSoft;
    // U10 regression fix (panel review) — at rig 2.1 the head top reaches
    // ≈374px; the hold note lifts clear of it (lines at 300/340).
    // R3 correction — with faceScale 1.7 the head crown reaches ≈312px and
    // spans x 137-277, so the note lifts to 250/290 (rule at 226): clear of
    // the crown below, the title underline (y 239-242) above-left, and the
    // $14M axis label (y 320+, x 500+) to the right.
    wrapText(ctx, 'It isn’t a scare number. It’s arithmetic.', 400, 30, 600, FONT_DISPLAY).forEach((ln, i) => {
      ctx.fillText(ln, 120, 250 + i * 40);
    });
    ctx.strokeStyle = rgba(PALETTE.gold, 0.5);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(108, 238);
    ctx.lineTo(108, 262);
    ctx.stroke();
    ctx.restore();
  }
  // S-05 — the Principal walks to the signature curve and POINTS at the
  // growing gap (report §6.4): hand rides the curve's leading edge per
  // sentence, then CAUGHT the $5.1M tax-line plate from sentence 4 (U7).
  dataSceneFigure(g, 2.1, {
    seed: 22,
    // B6c fix (panel review) — the badge is a declared beam obstacle: the
    // pointer stops 14px short of its edge and never crosses "THE TAX LINE".
    beamObstacles: [{ x: chartX + chartW - 260, y: chartY + 60, w: 330, h: 110 }],
    // U7 — the catch: sentence 4 opens the palm, the plate falls in at +250ms
    // and stays held through the closing sentences.
    hold: {
      size: 300,
      draw: (c, sz, enter2, at) => {
        const h = sz * 0.36;
        // REVIEW FIX (CA-3) — the plate FLIES from the chart badge's position
        // to the palm: the old hand-off faded the badge in place and popped
        // the plate at the figure, so the film's hero number teleported
        // between alternation samples (verified t≈410→420s).
        if (enter2 < 1 && at) {
          const ease = easeOutCubic(clamp01(enter2));
          const bx0 = chartX + chartW - 260 + 165, by0 = chartY + 60 + 55; // the chart badge's centre
          c.translate((bx0 - at.x) * (1 - ease), (by0 - at.y) * (1 - ease));
          c.globalAlpha *= 0.25 + 0.75 * ease;
        }
        glassCard(c, -sz / 2, -h / 2, sz, h, { r: 14, goldEdge: true });
        goldFillText(c, '$5.1M', -sz / 2 + 26, 6, 44, 800, FONT_DISPLAY);
        setFont(c, 22, 700, FONT_UI);
        c.fillStyle = PALETTE.inkSoft;
        c.fillText('THE TAX LINE', -sz / 2 + 26, h / 2 - 16);
      },
    },
    // U4 split — the "It's arithmetic." + lever sentences cut to the face-cam,
    // so this beat speaks four sentences (0-3) and the $5.1M badge catch lands
    // on sentence 3 ("The five point one million … isn't a scare number") —
    // the catch now fires on the sentence that NAMES the number.
    holdWhen: (si) => si >= 3,
    holdCatchSi: 3,
    focal: (si) => si >= 3
      ? { x: chartX + chartW - 260 + 330 + 6, y: chartY + 115 }
      : { x: px(Math.max(0, nShown - 1)), y: py(2 * Math.pow(1.08, Math.max(0, nShown - 1))) },
  });
}

// ── the benchmark to beat (0.3%/yr) ──────────────────────────────────────────
export function benchmarkBarScene(g: SceneCtx): void {
  const { ctx, W, t } = g;
  paintStage(ctx, W, g.H, t, { keyLight: { x: W * 0.108, y: g.H * 0.55, r: W * 0.5 } }); // U5 (audit) — gold key pool so the figure separates from the room
  panelTitle(ctx, 'Before you buy complexity, beat this benchmark', W * 0.10, 220, W * 0.8, t / 2400, { kickerText: 'The floor' });
  // AUDIT R-02 — D17 sentence-cadence wiring: sentences 0-2 own the
  // benchmark bar ("beat that benchmark" is sentence 2), sentence 3+ the
  // "Most pitches can't." verdict — the bar recedes and the verdict carries
  // the frame, so the hold changes emphasis instead of freezing.
  const siBB = g.sentenceIdx ?? -1;
  const hotZone = siBB < 0 ? 0 : siBB <= 2 ? 0 : 1;
  const fresh = g.sentenceT != null ? clamp01(1 - g.sentenceT / 900) : 0;
  // review fix #53 — the emptiest long hold in the film gets a real frame:
  // the bar zone widens (0.56W right of the figure margin), the row grows to
  // 150px with a 44px value, and the verdict moves BELOW the bar with its own
  // gold-edged card — no more one-stub-bar-in-a-void composition, and no
  // 1,986px overflow from the old beside-the-track verdict.
  const x = W * 0.30, w = W * 0.56;
  // U1.4: maxV = 0.5 so the honest 0.3% stub fills ~60% of the track — the
  // bar reads as a measured floor, and the value rides the dark cap zone.
  // U-08 (frame-review §C2) — the stub bar finally has something to be
  // measured against: the active-fund drag (the 1.94 pts/yr from the turnover
  // beat) renders as a quiet ghost row above the floor, same proven barRow
  // component at recede alpha, so "beat this benchmark" has a visible
  // opponent instead of a slab in a void.
  // UP-7 — one label column for the scene: both tracks share a baseline
  const benchLabelW = labelColWidth(ctx, ['Active-fund drag (for scale)', 'Plain index ETF, held for decades']);
  ctx.save();
  ctx.globalAlpha = (hotZone === 1 ? RECEDE.cardGlass : 0.72) * clamp01((t - 800) / 600);
  barRow(ctx, {
    x, y: 248, w, h: 76, label: 'Active-fund drag (for scale)', value: 1.94, maxV: 2.0,
    p: clamp01((t - 900) / 900), t, tone: 'platinum', valueText: '≈ 1.94 pts/yr', valueSize: 30,
    labelColW: benchLabelW,
  });
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = hotZone === 1 ? RECEDE.cardGlass : 1;
  barRow(ctx, {
    x, y: 360, w, h: 150, label: 'Plain index ETF, held for decades', value: 0.3, maxV: 0.5,
    p: clamp01((t - 300) / 900), t, landT: 1250, tone: 'gold', valueText: '≈ 0.3%/yr', valueSize: 44,
    sub: 'roughly the tax on its dividends',
    labelColW: benchLabelW, groundY: g.H * 0.86,
  });
  ctx.restore();
  // U3.3 — focus ping ON the value the narration is talking about.
  // X-3 fix (visual audit) — the ping moved ONTO the fill tip (value 0.3 at
  // maxV 0.5 → the fill ends at 60% of the track); the old x+w·0.72 sat on
  // BARE TRACK past the fill — a ring in empty space (verified t=306s class).
  if (hotZone === 0) focusPing(ctx, x + w * 0.60 + 12, 435, g.sentenceT, 96);  // competing pitches fade below the line
  const compA = clamp01((t - 1100) / 600);
  if (compA > 0) {
    ctx.save();
    ctx.globalAlpha = compA; // F-12 — the payoff line was the dimmest text in its own scene (0.85 × inkMuted)
    setFont(ctx, 44, 600, FONT_DISPLAY);
    ctx.fillStyle = hotZone === 1 ? PALETTE.goldBright : PALETTE.ink;
    ctx.fillText('Most pitches can’t.', x + 8, 610);
    ctx.restore();
    // R-02 — the verdict is the hot zone from sentence 3: fresh gold edge.
    // REVIEW FIX (MG-5) — the ring/ping/sweep wait for the verdict card to
    // be fully entered (compA >= 1): the old gate fired the gold ring at
    // its left edge while the card was still fading in — a ring marking
    // empty space (verified t≈1290s on the shipped sweep).
    if (hotZone === 1 && compA >= 1) {
      ctx.save();
      ctx.globalAlpha = 0.22 + 0.5 * fresh;
      ctx.strokeStyle = PALETTE.goldBright;
      ctx.lineWidth = 2.2;
      roundRect(ctx, x - 16, 566, 420, 74, 14);
      ctx.stroke();
      ctx.restore();
      // X-3 fix — the verdict ping anchors on the verdict ring's LEFT EDGE,
      // never over the words ("Most pitches can't." read through the ring).
      focusPing(ctx, x - 30, 603, g.sentenceT, 72);
      sentenceEdgeSweep(ctx, { x: x - 16, y: 566, w: 420, h: 74 }, g.sentenceT);
    }
  }

  // FIX G1 — bottom device: the beat's takeaway anchors the dead bottom band (baseline 742, inside CAPTION_SAFE_TOP 786)
  takeaway(ctx, W * 0.30, 742, W * 0.60, 'The floor is after-tax: beat it before you buy complexity.', clamp01((t - 2400) / 600), 30, { clearOf: FIGURE_SPAN_PX });

  // UP-3 (review report) — the Principal presents the floor: index finger at
  // the benchmark bar's value zone, then the verdict card once it is hot.
  // U8 (audit) — CATCH-AND-HOLD clone #2: at the verdict sentence (si 3) the
  // near arm cups and the 0.3%/yr floor card falls INTO the palm — the bar
  // recedes to the cardGlass floor while the number lives in his hand.
  dataSceneFigure(g, 2.1, {
    seed: 44,
    mood: 'neutral',
    mode: 'point',
    hold: { size: 200, draw: (c, sz, enter2) => { // REVIEW FIX (MG-3) — 200px plate clears the figure
      const h = sz * 0.36;
      glassCard(c, -sz / 2, -h / 2, sz, h, { r: 14, goldEdge: true });
      goldFillText(c, '0.3%/yr', -sz / 2 + 26, 6, 44, 800, FONT_DISPLAY);
      setFont(c, 22, 700, FONT_UI);
      c.fillStyle = PALETTE.inkSoft;
      c.fillText('THE FLOOR', -sz / 2 + 26, h / 2 - 16);
      void enter2;
    } },
    holdWhen: (si2) => si2 >= 3,
    holdCatchSi: 3,
    holdRestDy: 60, // REVIEW FIX (MG-3) — with the figure-clear anchor the plate parks in the gutter, clear of row labels and the takeaway
    impactNear: (pxs: number) => nearLanding(pxs, [x + w * 0.60], [1250], t),
    // S3 (frame-quality audit) — both bar rows are DECLARED obstacles: the
    // gold laser sliced horizontally through the benchmark fill with the
    // landing dot stamped inside it (verified t≈1269s). The datum now sits
    // 8px ABOVE the row's top border at the fill tip: the beam ends at the
    // row's border (beamDatum) and the ring lands beside the fill tip — the
    // bar is marked, never sliced.
    beamObstacles: [
      { x, y: 248, w, h: 76 },
      { x, y: 360, w, h: 150 },
    ],
    focal: (si) => (si >= 3 ? null
      : si <= 2
        // F9 residual fix (round-2 render): the datum above the row put the
        // drawn ROD across the row label's tail ("held for decades"). The tip
        // now lands ON the benchmark fill's tip zone, below the label band —
        // contact with the data itself, no text crossing.
        ? { x: x + w * 0.30, y: 500 } // round-5: the palm parks a rod-length back from the datum — (770,490) put the mitt on the label; (899,500) sits ON the fill's lower tip with the palm clear of every text band
        : { x: x + 160, y: 596 }),
  });
}

export { spinToken, hash01, fmtComma, hexLerp, floatY };
