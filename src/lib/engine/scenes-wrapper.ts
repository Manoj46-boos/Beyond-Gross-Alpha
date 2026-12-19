/**
 * AURUM data scenes — The Wrapper + The Advanced Tier.
 * plumbing · heartbeat · distribBars · taxManaged · pitchDeck · diMosaic ·
 * diDecay · exchangeFund · longShort · elmVerdict
 */

import { SceneCtx } from './scene-context';
import { PALETTE, rgba, setFont, wrapText, glassCard, roundRect, goldFillText, FONT_DISPLAY, FONT_UI, kicker, chip, hexLerp, fitText, dimRect, tagGraphic, goldRule } from './theme';
import { clamp01, clamp, easeOutCubic, easeInOutCubic, springTo, hash01, entClock, chartDrawP } from './easing';
import { goldDust, impactRing, softBloom, glowLine, spinToken, floatY, microShake, focusPing, sentenceEdgeSweep, pingAtFocal } from './fx';
import { panelTitle, barRow, statCard, lineChart, labelColWidth, LAST_TITLE_RECT } from './charts';
import { RECEDE } from './theme';
import { paintStage } from './stage';
import { stage3 } from './pacing';
import { dataSceneFigure, nearLanding, heroPlate } from './scenes-figure';

// ── plumbing: mutual fund redemption vs ETF in-kind ──────────────────────────
/** quadratic point (UP-4.5 spray arcs) */
function quadPt2(a: number, c: number, b: number, t: number): number {
  const mt = 1 - t;
  return mt * mt * a + 2 * mt * t * c + t * t * b;
}
export function plumbingScene(g: SceneCtx): void {
  const { ctx, W, H, t, s } = g;
  paintStage(ctx, W, H, t, { keyLight: { x: W * 0.108, y: g.H * 0.55, r: W * 0.5 } }); // U5 (audit) — gold key pool so the figure separates from the room
  // A3 companion fix (frame-review, plumbing evidence crop) — the re-hook
  // ribbon (x ≥ 1344) clipped the title's tail; the title wraps at 0.56W so
  // the two devices own separate columns.
  panelTitle(ctx, 'Same index, same stocks — different tax outcome', W * 0.10, 210, W * 0.56, t / 2400, { kickerText: 'Lever 3 · The wrapper' });
  const showMutual = (s.mode ?? 'mutual') === 'mutual';
  // S8 (frame-quality audit) — the diagram card grows 380 → 440 and the
  // December trap line drops into the card's foot: the mutual branch used to
  // leave a dead band under the diagram for ~17s (verified t≈831s). Same
  // content, deeper card — the composition fills to the caption guard.
  const x = W * 0.10, w = W * 0.80, y = 330, h = 440;
  const ent = clamp01(t / 500);
  ctx.save();
  ctx.globalAlpha = ent;
  if (showMutual) {
    // MUTUAL FUND: redemption → manager sells → gains spray
    glassCard(ctx, x, y, w, h, { r: 18, border: rgba(PALETTE.down, 0.35) });
    setFont(ctx, 28, 800, FONT_UI);
    try { (ctx as any).letterSpacing = '3px'; } catch { /* noop */ }
    ctx.fillStyle = '#F08A8D';
    // F-40 — the header started at x+40, inside the presenter's head span:
    // the head covered "MU" on every mutual-phase frame. x+200 clears the
    // silhouette (figure span ends ~x395 at rig 2.1; the card runs to 1730).
    ctx.fillText('MUTUAL FUND', x + 200, y + 56);
    try { (ctx as any).letterSpacing = '0px'; } catch { /* noop */ }
    // flow boxes
    // BUG-1 (user report) - the first flow box sat at x+60, INSIDE the
    // presenter's standing zone (body spans ~25-400 at rig 2.1): he rendered
    // standing on the 'You redeem' tile for the whole beat. All three boxes
    // now start right of the figure zone (x+280 = 472+).
    const boxes = [
      { label: 'You redeem', x: x + 280 },
      { label: 'Manager sells holdings', x: x + w * 0.46 },
      { label: 'Gains sprayed to ALL holders', x: x + w * 0.72 },
    ];
    boxes.forEach((b, i) => {
      // UP-V2r3 (AF-13) — the flow boxes land inside the first second
      // (500+450i → 260+240i): the diagram card no longer opens
      // under-constructed at the cut (verified 815.2s)
      const ba = clamp01((t - 260 - i * 240) / 380);
      if (ba <= 0) return;
      ctx.save();
      ctx.globalAlpha = ba;
      glassCard(ctx, b.x, y + 120, 340, 100, { r: 12, shadow: false, border: i === 2 ? rgba(PALETTE.down, 0.5) : undefined });
      setFont(ctx, 28, 700, FONT_UI);
      ctx.fillStyle = i === 2 ? '#F08A8D' : PALETTE.ink;
      wrapText(ctx, b.label, 300, 26, 700, FONT_UI).forEach((ln, li) => ctx.fillText(ln, b.x + 24, y + 158 + li * 32));
      ctx.restore();
      if (i < 2) {
        const aa = clamp01((t - 800 - i * 450) / 300);
        ctx.save();
        ctx.globalAlpha = aa;
        ctx.beginPath();
        ctx.moveTo(b.x + 306, y + 165);
        ctx.lineTo(b.x + 352, y + 165);
        ctx.strokeStyle = rgba(PALETTE.down, 0.7);
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(b.x + 344, y + 158);
        ctx.lineTo(b.x + 354, y + 165);
        ctx.lineTo(b.x + 344, y + 172);
        ctx.fillStyle = rgba(PALETTE.down, 0.7);
        ctx.fill();
        ctx.restore();
      }
    });
    // the December/March trap line
    const ta = clamp01((t - 2400) / 500);
    if (ta > 0) {
      ctx.save();
      ctx.globalAlpha = ta;
      setFont(ctx, 28, 600, FONT_DISPLAY);
      ctx.fillStyle = PALETTE.ink;
      ctx.fillText('Buy in December → owe taxes on gains realized in March, before you owned a share.', x + 170, y + 390); // R2 (reviewer round 2): +130px — the footnote clears the presenter's trouser line
      ctx.restore();
    }
    // UP-4.5 (review report) — the spray is an EVENT: 8 gold motes fly from the
    // last box to a fan of holder dots along the card's right edge, staggered
    // 60ms, so the "gains sprayed to ALL holders" trap happens on screen.
    const sa = clamp01((t - 1900) / 400);
    if (sa > 0) {
      const sprayX = x + w * 0.66 + 170, sprayY = y + 165;
      for (let k = 0; k < 8; k++) {
        const ka = clamp01((t - 1900 - k * 60) / 420);
        if (ka <= 0) continue;
        const holderY = y + 90 + k * 28;
        const holderX = x + w - 28;
        const pxk = quadPt2(sprayX, sprayX + 60, holderX, ka);
        const pyk = quadPt2(sprayY, sprayY - 46, holderY, ka);
        ctx.save();
        ctx.globalAlpha = sa * Math.sin(Math.PI * clamp01(ka)) * 0.9;
        ctx.beginPath();
        ctx.arc(pxk, pyk, 3.4, 0, Math.PI * 2);
        ctx.fillStyle = rgba(PALETTE.goldBright, 0.9);
        ctx.fill();
        ctx.restore();
        if (ka >= 1) {
          ctx.save();
          ctx.globalAlpha = 0.8;
          ctx.beginPath();
          ctx.arc(holderX, holderY, 5, 0, Math.PI * 2);
          ctx.fillStyle = rgba(PALETTE.gold, 0.7);
          ctx.fill();
          ctx.restore();
        }
      }
    }
  } else {
    // ETF: in-kind basket swap — no sale
    glassCard(ctx, x, y, w, h, { r: 18, goldEdge: true });
    setFont(ctx, 28, 800, FONT_UI);
    try { (ctx as any).letterSpacing = '3px'; } catch { /* noop */ }
    ctx.fillStyle = PALETTE.goldBright;
    ctx.fillText('ETF', x + 200, y + 56); // F-40 — same head clearance
    try { (ctx as any).letterSpacing = '0px'; } catch { /* noop */ }
    const boxes = [
      { label: 'You redeem', x: x + 60 },
      { label: 'In-kind basket swap', x: x + w * 0.38 },
      { label: 'No sale. No realized gain.', x: x + w * 0.66 },
    ];
    boxes.forEach((b, i) => {
      const ba = clamp01((t - 400 - i * 450) / 400);
      if (ba <= 0) return;
      ctx.save();
      ctx.globalAlpha = ba;
      glassCard(ctx, b.x, y + 120, 340, 100, { r: 12, shadow: false, goldEdge: i === 2, border: i === 2 ? rgba(PALETTE.gold, 0.4) : undefined });
      setFont(ctx, 28, 700, FONT_UI);
      ctx.fillStyle = i === 2 ? PALETTE.goldBright : PALETTE.ink;
      wrapText(ctx, b.label, 300, 26, 700, FONT_UI).forEach((ln, li) => ctx.fillText(ln, b.x + 24, y + 158 + li * 32));
      ctx.restore();
    });
  }
  ctx.restore();
  // AUDIT R-06 — the mid-roll promise: the intro's "stay to the end" gets a
  // re-hook at the Lever-3 boundary. A gold ribbon rides the re-hook
  // sentence ("keep watching — the five questions…"), top-right, clear of
  // the diagram, the title block and the caption band.
  const rehook = g.sentenceIdx != null && g.sentenceCount != null && g.sentenceCount > 1 && g.sentenceIdx === g.sentenceCount - 1
    ? clamp01((g.sentenceT ?? 0) / 400)
    : 0;
  if (rehook > 0) {
    ctx.save();
    ctx.globalAlpha = rehook;
    const rx = W * 0.70, ry = 108, rw = 460, rh = 96;
    glassCard(ctx, rx, ry, rw, rh, { r: 14, goldEdge: true });
    setFont(ctx, 26, 800, FONT_UI);
    try { (ctx as any).letterSpacing = '4px'; } catch { /* noop */ }
    ctx.fillStyle = PALETTE.goldBright;
    ctx.fillText('LATER IN THIS VIDEO', rx + 32, ry + 38);
    try { (ctx as any).letterSpacing = '0px'; } catch { /* noop */ }
    setFont(ctx, 28, 600, FONT_UI);
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText('The five questions — ready to send.', rx + 32, ry + 70);
    ctx.restore();
  }

  // UP-3 (review report) — the Principal presents the wrapper diagram: palm at
  // the flow band's near edge (the sentence's box) in either branch.
  // P0-3 (BGA visual review L4) — the three flow boxes are declared obstacles
  // and the focal drops BELOW the box band (y=670): the old focal sat inside
  // the "You redeem" box's band, so the figure stood over the box and the
  // baton crossed its label (verified t=835-865s). With the obstacles the
  // stand clamps clear and the palm presents from under the diagram.
  dataSceneFigure(g, 2.1, {
    seed: 45,
    mood: 'neutral',
    mode: 'present',
    beamObstacles: [0, 1, 2].map((i) => ({
      x: x + [60, w * 0.38, w * 0.66][i], y: y + 120, w: 360, h: 110,
    })),
    focal: (si) => {
      const step = ((si % 3) + 3) % 3;
      return { x: x + [60, w * 0.38, w * 0.66][step] - 8, y: 670 };
    },
  });
}

// ── heartbeat + $48B token ───────────────────────────────────────────────────
export function heartbeatScene(g: SceneCtx): void {
  const { ctx, W, H, t } = g;
  paintStage(ctx, W, H, t, { keyLight: { x: W * 0.108, y: g.H * 0.55, r: W * 0.5 }, tone: 'gold' }); // U5 (audit) — gold key pool so the figure separates from the room
  goldDust(ctx, W, H, t, 41, 1);
  panelTitle(ctx, 'Heartbeat trades: the quiet machinery', W * 0.10, 210, W * 0.8, t / 2400, { kickerText: 'Lever 3 · In-kind' });
  // AUDIT R-02 — D17 sentence-cadence wiring: the narration walks the
  // pulse/token → the $48B card → the file-it-away line; the active zone
  // lifts, the others recede, so the 42s hold changes with the sentences.
  const hi = g.sentenceIdx != null && g.sentenceIdx >= 0 ? (g.sentenceIdx <= 2 ? 0 : g.sentenceIdx <= 4 ? 1 : 2) : -1;
  // FIX F7 — the left half is never a void: the ETF token and its label chip
  // stay on-frame for the WHOLE beat (receded to 0.5 when another zone is
  // narrated), and the pulse ring floors at 0.30 instead of washing out.
  const pulse = (t / 1100) % 1;
  // U6 (review fix #61) — the figure owns the left margin; the token zone and
  // the $48B card shift right so the composition carries a presenter.
  // R9 — editMap recomposition: at the catch sentence (editIdx 1) the token
  // column migrates to the RIGHT while the $48B plate lives in his palm, so
  // the stage re-arranges around the held number — a real cut-to-new-layout
  // (the pacing-v3 law) instead of a frame-wide flash. The blend is a pure
  // function of (sentenceIdx, sentenceT): scrub-exact.
  const editSwap = (g.editIdx ?? 0) >= 1 ? clamp01((g.sentenceT ?? 0) / 500) : 0;
  const TOKEN_X = W * (0.42 + 0.30 * editSwap), CARD_X = W * 0.62;
  ctx.save();
  ctx.globalAlpha = Math.max(0.30, 0.5 * (1 - pulse)) * (hi === 0 || hi < 0 ? 1 : RECEDE.graphic);
  // H2 — the pulse ring is owned room atmosphere (the same class as the
  // landing ring in scenes-figure); tagging it keeps the gate's graphic law
  // consistent instead of flagging the token chip that sits inside its reach.
  tagGraphic('ring', () => {
    ctx.beginPath();
    ctx.arc(TOKEN_X, H * 0.52, 90 + pulse * 160, 0, Math.PI * 2);
    ctx.strokeStyle = rgba(PALETTE.gold, 0.5);
    ctx.lineWidth = 3;
    ctx.stroke();
  });
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = hi === 0 || hi < 0 ? 1 : RECEDE.graphic;
  // S-11 — spin period 1500ms → 2600ms: the ETF face is now legible for most
  // of each cycle and the rotation no longer strobes beside an otherwise calm
  // scene (the token is the act's mascot; a flickering symbol reads as a
  // glitch, not machinery — benchmark: symbol legibility at every phase).
  spinToken(ctx, TOKEN_X, H * 0.52, 64, t, PALETTE.goldBright, PALETTE.gold, 'ETF', 2600);
  ctx.restore();
  // the anchor's label — a quiet gold chip that keeps the zone NAMED even
  // while the $48B card holds the spotlight
  const la = clamp01((t - 800) / 500);
  if (la > 0) {
    ctx.save();
    ctx.globalAlpha = la * (hi === 0 || hi < 0 ? 1 : RECEDE.cardGlass);
    chip(ctx, 'IN-KIND SWAP · NO SALE', TOKEN_X, H * 0.52 + 118, { size: 28, gold: true });
    ctx.restore();
  }
  // S4/U4 (audit) — the heartbeat ticker: from sentence 2 a live 2-digit
  // pulse counter runs under the token chip (pure function of the 1100ms
  // pulse clock), giving the token zone a numeral the narration's "file
  // that away" sentence can point at on the 36s hold.
  // S4/U4 (audit) — the heartbeat ticker: from sentence 2 a live 2-digit
  // pulse counter runs under the token chip (pure function of the 1100ms
  // pulse clock), giving the token zone a numeral the narration's "file
  // that away" sentence can point at on the 36s hold.
  // S13 (frame-quality audit) — the counter now DECODES: the old mod-100
  // tick ("18 · IN-KIND PULSE") read as a random two-digit countdown with no
  // meaning. It is a labelled, monotone count of in-kind rebalances inside
  // the beat ("18 REBALANCES · NO SALE") — the numeral carries the token's
  // actual story instead of decorating it.
  if ((g.sentenceIdx ?? -1) >= 2) {
    const swaps = 12 + Math.min(8, Math.floor(t / 2400));
    ctx.save();
    ctx.globalAlpha = 0.9;
    setFont(ctx, 30, 800, FONT_UI);
    ctx.fillStyle = PALETTE.goldBright;
    ctx.textAlign = 'center';
    // anchor sits right of the token centre but INSIDE the frame margin at
    // both editSwap positions (the old +340 anchor pushed the label to
    // x=2005 at editSwap 1 — gate-caught in the after-sweep)
    ctx.fillText(`${swaps} REBALANCES`, TOKEN_X + 150, H * 0.52 + 206);
    ctx.textAlign = 'left';
    ctx.restore();
  }
  // the $48B counter
  // R-1c fix (visual audit) — the card arrives at 0.7s (was 1.6s): sentences
  // 0-2 used to play on token + floating ring only, the $48B card invisible
  // under its recede alpha — the beat's first third on a near-empty frame.
  // U8 (audit) — from sentence 4 the card is CATCH-AND-HOLD: the scene draws
  // nothing at the datum (the hold law — the number lives in his hand) and
  // dataSceneFigure's hold callback renders it in the cupped palm.
  const held48 = (g.sentenceIdx ?? -1) >= 4;
  const ca = clamp01((t - 700) / 600);
  if (ca > 0 && !held48) {
    ctx.save();
    ctx.globalAlpha = ca * (hi === 1 || hi < 0 ? 1 : RECEDE.cardGlass);
    glassCard(ctx, CARD_X, 310, 640, 260, { r: 18, alpha: hi === 1 || hi < 0 ? 1 : RECEDE.cardGlass, goldEdge: true });
    // AUDIT T-02 — the provenance label measured ~836px and ran past both the
    // card and the frame edge; fitText keeps it inside the card interior
    // (560px) instead.
    fitText(ctx, 'US TREASURY COST, PER YEAR (BLOOMBERG EST.)', CARD_X + 40, 370, 560, 28, 700, FONT_UI, PALETTE.inkMuted, 18);
    goldFillText(ctx, '$48,000,000,000', CARD_X + 40, 470, 68, 800, FONT_DISPLAY);
    setFont(ctx, 28, 600, FONT_UI);
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.fillText('the top 1% collect most of the benefit', CARD_X + 40, 525);
    // P1-9 (BGA visual review L7) — per-sentence event on the 42s hold: a
    // fresh gold rule re-sweeps under the $48B numeral at every sentence
    // boundary while this zone is hot (the same device longShort/elm use).
    if (hi === 1 && g.sentenceT != null) {
      const fr = clamp01(g.sentenceT / 600);
      goldRule(ctx, CARD_X + 40 + 300, 500, 560 * fr, fr, 0.85, 2.6);
    }
    ctx.restore();
    if (hi === 1) focusPing(ctx, CARD_X + 320, 470, g.sentenceT, 110);
    // A9 fix (review report) — the impact ring moves to the card's TOP EDGE
    // (the side facing the figure): it used to park ON the $48B numeral.
    impactRing(ctx, CARD_X + 320, 310, t, 1600, 150, 1, PALETTE.gold);
  }
  // L-02 — "File that away…" renders INSIDE the $48B card (was baseline
  // y=800, half-hidden under the caption pill whose top sits at ≈796)
  // R9 — during the catch recomposition the line re-anchors left of the
  // migrated token so it never shares pixels with it.
  const fa = clamp01((t - 3400) / 500);
  if (fa > 0) {
    const faX = editSwap > 0 ? TOKEN_X - 320 : CARD_X + 320;
    ctx.save();
    ctx.globalAlpha = fa * (hi === 2 || hi < 0 ? 1 : RECEDE.cardGlass);
    setFont(ctx, 28, 600, FONT_DISPLAY);
    ctx.fillStyle = PALETTE.goldBright;
    ctx.textAlign = 'center';
    ctx.fillText('File that away. We\'ll come back to it.', faX, 648); // Q4 (review fix) — the card foot band: clear of the $48B value (535) and the PER YEAR sub (569) by ≥70px, still 138px above the caption guard
    ctx.textAlign = 'left';
    ctx.restore();
  }
  // U6 — the Principal presents the quiet machinery: palm open at the token
  // during the pulse sentences, at the $48B card afterwards.
  // UP-1.5 — the $48B hero card is a beam obstacle: the sight line hops OVER
  // the card instead of slicing the numeral it protects.
  // U8 (audit) — the CATCH-AND-HOLD clone: at sentence 4 the near arm cups,
  // the $48B card falls the last 28px INTO the palm (settle bounce + contact
  // shadow + body squash) and stays held — the film's signature beat grammar
  // (signatureCurve's $5.1M) applied to this beat's own payoff number.
  dataSceneFigure(g, 2.1, {
    seed: 41,
    mood: 'neutral',
    mode: 'present',
    hold: { size: 300, draw: (c, sz, enter2) => {
      const h = sz * 0.36;
      glassCard(c, -sz / 2, -h / 2, sz, h, { r: 14, goldEdge: true });
      goldFillText(c, '$48B', -sz / 2 + 26, 6, 44, 800, FONT_DISPLAY);
      setFont(c, 26, 700, FONT_UI); // G3 — phone text floor 26px
      c.fillStyle = PALETTE.inkSoft;
      c.fillText('PER YEAR', -sz / 2 + 26, h / 2 - 16);
      void enter2;
    } },
    holdWhen: (si2) => si2 >= 4,
    holdRestDy: 180, // F23/U-5 (report): the caught $48B plate lands at belly height, clear of the collar/face
    holdCatchSi: 4,
    beamObstacles: [{ x: W * 0.62, y: 310, w: 640, h: 260 }],
    focal: (si) => (si <= 2 ? { x: TOKEN_X - 40, y: H * 0.52 - 60 } : { x: CARD_X + 320, y: 470 }),
  });
}

// ── G7 — distributions scoreboard (57% vs 6%) ────────────────────────────────
export function distribBarsScene(g: SceneCtx): void {
  const { ctx, W, t } = g;
  paintStage(ctx, W, g.H, t, { keyLight: { x: W * 0.108, y: g.H * 0.55, r: W * 0.5 } }); // U5 (audit) — gold key pool so the figure separates from the room
  panelTitle(ctx, 'The scoreboard: capital-gains distributions, 2025', W * 0.10, 220, W * 0.8, t / 2400, { kickerText: 'Lever 3 · State Street' });
  // AUDIT R-02 — D17 sentence-cadence wiring: sentence 0 owns the 57%
  // mutual-fund bar, sentence 1 the 6% ETF bar, 2 holds both in overview,
  // 3+ the "structural moat" punchline with the bars receding — the frame's
  // emphasis changes with every sentence of the 40s scoreboard.
  const siDB = g.sentenceIdx ?? -1;
  const hotZone = siDB < 0 ? -1 : siDB === 0 ? 0 : siDB === 1 ? 1 : siDB === 2 ? 3 : 2;
  const fresh = g.sentenceT != null ? clamp01(1 - g.sentenceT / 900) : 0;
  // S-05 — bars shift right of the figure margin (figure spans x≈90..330)
  // UP-6 (review report) — the track WIDENS back to 0.42W (the 0.30W narrow
  // track was the 6%-stub-in-a-void read) and the verdict moves UNDER the ETF
  // bar in its own gold-edged card, killing the dead right half.
  // S8 (frame-quality audit) — and to 0.50W: the right half still sat empty
  // for the 30s hold (verified t≈906s). The bars own the frame's width.
  const x = W * 0.30, w = W * 0.50;
  ctx.save();
  ctx.globalAlpha = hotZone === 1 || hotZone === 2 ? RECEDE.cardGlass : 1;
  // UP-7 — one label column for the scene: both tracks share a baseline
  const distribLabelW = labelColWidth(ctx, ['Equity mutual funds', 'Equity ETFs']);
  barRow(ctx, { x, y: 345, w, h: 120, label: 'Equity mutual funds', value: 57, maxV: 100, p: clamp01((t - 100) / 900), t, landT: 1250, tone: 'down', valueText: '57%', labelColW: distribLabelW, groundY: g.H * 0.86 });
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = hotZone === 0 || hotZone === 2 ? RECEDE.cardGlass : 1;
  // FIX F3 — barRow returns the ETF row's FILLED TIP: the punchline's contact
  // devices anchor to it instead of painting over the verdict text.
  const tipEtf = barRow(ctx, { x, y: 535, w, h: 120, label: 'Equity ETFs', value: 6, maxV: 100, p: clamp01((t - 650) / 900), t, landT: 2250, tone: 'up', valueText: '6%', labelColW: distribLabelW, groundY: g.H * 0.86 });
  ctx.restore();
  // U-01 — the dimRect veils over the labeled rows are retired (the rows
  // recede via their own alpha); nothing sits over text.
  if (hotZone === 0) focusPing(ctx, x + w * 0.5, 405, g.sentenceT, 100);
  if (hotZone === 1) focusPing(ctx, x + w * 0.5, 595, g.sentenceT, 100);
  const ma = clamp01((t - 2200) / 500);
  if (ma > 0) {
    ctx.save();
    ctx.globalAlpha = ma * (hotZone === 0 || hotZone === 1 ? 0.55 : 1);
    // UP-6 — the verdict sits in a gold-edged card UNDER the ETF bar (was a
    // dim line floating in the dead right half of the frame).
    glassCard(ctx, x - 16, 668, w + 32, 76, { r: 14, goldEdge: true, alpha: 1 });
    setFont(ctx, 34, 800, FONT_DISPLAY);
    ctx.fillStyle = PALETTE.goldBright;
    ctx.fillText('A structural moat.', x + 24, 716);
    ctx.restore();
    // FIX F3 — the eye-landing ring frames the 6% BAR TIP (the datum the
    // moat is made of), never the middle of the verdict words it points at.
    if (hotZone === 2 && ma >= 1) {
      focusPing(ctx, tipEtf + 6, 595, g.sentenceT, 96);
    }
  }
  // S-05 — the Principal leans on the 57%/6% bars (report §6.4): open palm
  // presented at the bar being narrated, per sentence. M-03 — his body
  // answers each bar landing (landT 1250 / 2250 in barRow).
  // FIX F3 — during the punchline sentences the focal moves OFF the "A
  // structural moat." block onto the empty track beside the 6% tip: the
  // pointing arm marks the datum instead of crossing the words.
  // UP-5.5 (review report) — the body answers a bar landing ONLY when it
  // stands within 140px of the landing tip (the honest-impact rule).
  {
    const ROD_PX = 216; // ROD_LEN_LOCAL 120 × rigScale 1.8
    const labelW = 286;
    const tipMut = x + labelW + (w - labelW) * 0.57;
    const tipE = x + labelW + (w - labelW) * 0.06;
    dataSceneFigure(g, 2.1, {
      seed: 41,
      mode: 'present',
      beamObstacles: [{ x, y: 345, w, h: 120 }, { x, y: 535, w, h: 120 }],
      impactNear: (px: number) => {
        const near = Math.min(Math.abs(px + ROD_PX - tipMut), Math.abs(px + ROD_PX - tipE)) < 140;
        return near ? (t >= 2250 ? 2250 : t >= 1250 ? 1250 : undefined) : undefined;
      },
      // REVIEW FIX (MG-3) — the verdict sentences need no pointer: the plate
      // IS the datum (caught, in-hand). A null focal keeps the stance in the
      // left gutter so the caught plate never reaches the row labels.
      focal: (si) => (si <= 1 ? { x: x + w - 70, y: si === 0 ? 460 : 650 } : null),
      // U6 (frame-quality audit) — the scoreboard's hero pair is CAUGHT: at
      // the "structural moat" sentence (si 3) the 57% vs 6% plate falls into
      // the cupped palm and holds for the rest of the beat.
      // [I3 fix — VALUE REPETITION] the caught plate's label no longer prints
      // "DISTRIBUTIONS, 2025" (the title + kicker already carry it — the same
      // figure printed 3-4× per beat read as padding). The plate now carries
      // the punchline itself (benchmark: repetition aids retention to a point;
      // past it, triple-printing steals frame area from new information).
      hold: { size: 200, draw: (c, sz) => heroPlate(c, sz, '57% vs 6%', 'THE GAP') },
      holdWhen: (si) => si >= 3, holdCatchSi: 3,
      // REVIEW FIX (MG-3) — plate 200px at hip height: the old 320px plate
      // rendered ON the presenter's chest (verified t≈920s). The smaller
      // plate clears torso, both bar rows and the verdict card.
      holdRestDy: 150,
    });
  }
}

// ── tax-managed funds (7.16 vs 6.76) ─────────────────────────────────────────
export function taxManagedScene(g: SceneCtx): void {
  const { ctx, W, t, s } = g;
  paintStage(ctx, W, g.H, t, { keyLight: { x: W * 0.108, y: g.H * 0.55, r: W * 0.5 } }); // U5 (audit) — gold key pool so the figure separates from the room
  panelTitle(ctx, 'The label matters less than the turnover', W * 0.10, 220, W * 0.8, t / 2400, { kickerText: 'Lever 3 · Tax-managed funds' });
  // U6 (review fixes #43/#61) — the figure owns the left margin; the bar zone
  // shifts right of it and the verdict card pulls in to stay inside the frame.
  // S5 (frame-quality audit) — the track narrows 0.40W → 0.36W: the verdict
  // card's left edge (x+w+40 = 1384) clipped the 7.16%/6.76% values that
  // right-align at the track's end (verified t≈935s). Track now ends at 1267
  // and the card starts at x+w+56 = 1400 — a 133px clear value column.
  const x = W * 0.30, w = W * 0.36;
  // AUDIT R-02 — D17 sentence-cadence wiring, full rotation: sentence 0 owns
  // the tax-managed bar, sentence 1 the plain index bar, 2+ the verdict card
  // — and inside the verdict the focus ping alternates headline ↔ 0.40%/yr
  // punchline per sentence, so the 47s hold changes emphasis with the
  // narration instead of freezing after one reveal.
  const siTM = g.sentenceIdx ?? -1;
  // U11 — the split phases pin the cadence: 'bars' plays the two-bar walk,
  // 'verdict' opens directly on the verdict card.
  const phaseTM = ((s as any).phase ?? 'both') as 'bars' | 'verdict' | 'both';
  const hotZone = phaseTM === 'verdict' ? 2
    : siTM < 0 ? -1 : siTM === 0 ? 0 : siTM === 1 ? 1 : 2;
  const fresh = g.sentenceT != null ? clamp01(1 - g.sentenceT / 900) : 0;
  // AUDIT K-04 — bars h 120→150 and the verdict card h 310→380: content used
  // to end at y≈650 leaving a ~300px dead band; now it carries to 730 with
  // the scene's punchline (7.16 − 6.76 = 0.40%/yr) inside the card.
  ctx.save();
  ctx.globalAlpha = hotZone === 1 ? RECEDE.cardGlass : 1;
  // UP-7 — one label column for the scene: both tracks share a baseline
  const tmLabelW = labelColWidth(ctx, ['Tax-managed small-cap', 'Plain small-cap index']);
  barRow(ctx, { x, y: 345, w, h: 150, label: 'Tax-managed small-cap', value: 7.16, maxV: 8, p: clamp01((t - 100) / 900), t, landT: 1250, tone: 'gold', valueText: '7.16%', sub: '10-yr after-tax return', labelColW: tmLabelW, groundY: g.H * 0.86, clampValueToTrack: true }); // U3a — value stays inside the track (G2 jam)
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = hotZone === 0 ? RECEDE.cardGlass : 1;
  barRow(ctx, { x, y: 555, w, h: 150, label: 'Plain small-cap index', value: 6.76, maxV: 8, p: clamp01((t - 650) / 900), t, landT: 2250, tone: 'platinum', valueText: '6.76%', sub: '10-yr after-tax return', labelColW: tmLabelW, groundY: g.H * 0.86, clampValueToTrack: true }); // U3a — value stays inside the track (G2 jam)
  ctx.restore();
  // the zone a sentence does NOT own recedes; the hot zone gets a fresh gold
  // edge pulse on every sentence boundary (barRow manages its own alpha)
  // U-01 — veils over the labeled rows retired (rows recede via own alpha)
  // U3b/G1 (review fix) — pings land on the AIM DATUM (the point the pointer
  // targets), parked above the value band so the ring never crosses glyphs:
  // the old corner pings at row-centre y crossed '7.16%'/'6.76%' (t≈940s).
  const TM_AIM0 = { x: x + tmLabelW + 260, y: 384 };
  const TM_AIM1 = { x: x + tmLabelW + 260, y: 594 };
  if (hotZone === 0) {
    pingAtFocal(ctx, TM_AIM0, g.sentenceT);
    sentenceEdgeSweep(ctx, { x: x - 12, y: 345, w: w + 24, h: 174 }, g.sentenceT);
  }
  if (hotZone === 1) {
    pingAtFocal(ctx, TM_AIM1, g.sentenceT);
    sentenceEdgeSweep(ctx, { x: x - 12, y: 555, w: w + 24, h: 174 }, g.sentenceT);
  }
  if (hotZone >= 0) {
    const hy = hotZone === 0 ? 345 : hotZone === 1 ? 555 : 350;
    const hx = hotZone === 2 ? x + w + 28 : x - 12;
    const hw = hotZone === 2 ? 484 : w + 24;
    const hh = hotZone === 2 ? 404 : 174;
    ctx.save();
    ctx.globalAlpha = 0.22 + 0.5 * fresh;
    ctx.strokeStyle = PALETTE.goldBright;
    ctx.lineWidth = 2.2;
    roundRect(ctx, hx, hy, hw, hh, 16);
    ctx.stroke();
    ctx.restore();
  }
  const la = clamp01((t - 2200) / 600);
  if (la > 0) {
    ctx.save();
    ctx.globalAlpha = la * (hotZone < 2 ? RECEDE.cardGlass : 1);
    glassCard(ctx, x + w + 40, 350, 460, 380, { r: 16, alpha: hotZone === 2 ? 1 : RECEDE.cardGlass });
    setFont(ctx, 30, 700, FONT_DISPLAY);
    ctx.fillStyle = PALETTE.ink;
    wrapText(ctx, 'A low-turnover index fund is already a tax-managed fund.', 380, 30, 700, FONT_DISPLAY).forEach((ln, i) => {
      ctx.fillText(ln, x + w + 78, 424 + i * 46);
    });
    setFont(ctx, 28, 600, FONT_UI);
    ctx.fillStyle = PALETTE.inkSoft;
    wrapText(ctx, 'The edge mostly came from a different index.', 400, 26, 600, FONT_UI).forEach((ln, i) => {
      ctx.fillText(ln, x + w + 78, 556 + i * 36);
    });
    // the punchline, composed as a stat (AUDIT K-04 — fills the card's foot)
    goldFillText(ctx, '0.40%/yr', x + w + 78, 668, 46, 800, FONT_DISPLAY);
    setFont(ctx, 26, 600, FONT_UI); // G3 — phone text floor 26px
    ctx.fillStyle = PALETTE.goldBright;
    ctx.fillText('the entire after-tax edge', x + w + 78, 700);
    ctx.restore();
    // R-02 — inside the verdict, the eye alternates headline ↔ punchline
    if (hotZone === 2 && la >= 1) {
      pingAtFocal(ctx, { x: x + w + 210, y: 372 }, g.sentenceT, 52); // G1 — ring clears the 424-baseline headline
    }
  }
  // U6 — the Principal presents the pair; the hand points at the bar the
  // sentence owns, then at the verdict card's punchline.
  // S3/S5 (frame-quality audit) — the obstacles become the LABEL COLUMNS (the
  // words the tip must never touch — verified ON "Plain small-cap index",
  // t≈935s) plus the verdict card. The focal now sits on the bar's FILL
  // (pointing at the bar itself is the intended interaction), and the verdict
  // datum still snaps at the card's border via beamDatum.
  dataSceneFigure(g, 2.1, {
    seed: 43,
    mood: 'neutral',
    mode: 'point',
    // U-03 — the body answers both bar landings (honest-impact rule)
    impactNear: (pxs: number) => nearLanding(pxs, [x + w * 0.895, x + w * 0.845], [1250, 2250], t),
    beamObstacles: [
      { x, y: 345, w: tmLabelW + 10, h: 150 },
      { x, y: 555, w: tmLabelW + 10, h: 150 },
      { x: x + w + 40, y: 350, w: 460, h: 380 }, // Q3 (review fix) — the obstacle IS the drawn card rect (was +96, 56px off the glass)
    ],
    focal: (si) => {
      const zone = si < 0 ? 0 : si === 0 ? 0 : si === 1 ? 1 : 2;
      // F25 (reviewer round 2): +130 → +260 — the measured label column ran
      // narrower than the drawn one, dropping the tip into the empty gap;
      // +260 lands mid-fill at any font metric
      if (zone === 0) return TM_AIM0; // U3b — aim = ping datum, clear of the value band
      if (zone === 1) return TM_AIM1;
      return { x: x + w + 200, y: 560 };
    },
  });
}

// ── private-bank pitch deck intro ────────────────────────────────────────────
export function pitchDeckScene(g: SceneCtx): void {
  const { ctx, W, H, t } = g;
  paintStage(ctx, W, H, t, { keyLight: { x: W * 0.108, y: g.H * 0.55, r: W * 0.5 } }); // U5 (audit) — gold key pool so the figure separates from the room
  // [H1 fix — ACT ROOM VARIANT] the private-bank pitch plays in a BOARDROOM:
  // a long table plane and chair backs on the horizon behind the deck tiles —
  // the act gets its own environment instead of the generic navy stage
  // (benchmark: long-form premium films change rooms per act, review H1).
  {
    const hy = H * 0.72;
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#2A3C64';
    // chair backs — three silhouettes behind the table's far edge
    for (const [cx2, cw2] of [[W * 0.36, 96], [W * 0.52, 96], [W * 0.68, 96]] as const) {
      roundRect(ctx, cx2 - cw2 / 2, hy - 58, cw2, 58, 10);
      ctx.fill();
    }
    ctx.globalAlpha = 0.20;
    // the table plane — a perspective trapezoid toward the viewer
    ctx.beginPath();
    ctx.moveTo(W * 0.40, hy + 4);
    ctx.lineTo(W * 0.64, hy + 4);
    ctx.lineTo(W * 0.86, hy + 92);
    ctx.lineTo(W * 0.18, hy + 92);
    ctx.closePath();
    const tg2 = ctx.createLinearGradient(0, hy, 0, hy + 92);
    tg2.addColorStop(0, '#33487A');
    tg2.addColorStop(1, '#1A2544');
    ctx.fillStyle = tg2;
    ctx.fill();
    ctx.restore();
  }
  panelTitle(ctx, 'Where the private banks live', W * 0.10, 210, W * 0.7, t / 2400, { kickerText: 'Lever 4 · Net worth > $5M' });
  const items = ['Direct indexing', 'Exchange funds', 'Tax-aware long-short'];
  items.forEach((it, i) => {
    // T-1 fix — the deck tiles ride the entrance contract
    const ent = entClock(t, i);
    if (ent <= 0) return;
    ctx.save();
    ctx.globalAlpha = ent;
    // A5/U-10 — the tile row clears the figure silhouette (rig 2.1 span ≈430)
    const w = 440, x = W * 0.24 + i * (w + 36), y = 350;
    // slightly over-designed "deck" slide
    glassCard(ctx, x, y, w, 300, { r: 18, goldEdge: true });
    ctx.save();
    ctx.translate(x + 24, y + 24);
    ctx.globalAlpha *= 0.9;
    ctx.strokeStyle = rgba(PALETTE.gold, 0.4);
    ctx.lineWidth = 1.4;
    // H2 — the deck-mock frame is the tile title's own backdrop (owned)
    tagGraphic('band', () => ctx.strokeRect(8, 8, w - 64, 240));
    ctx.restore();
    ctx.fillStyle = PALETTE.ink;
    // A5 follow-up — the narrowed tiles (440px) let 'Tax-aware long-short'
    // cross the right margin (gate: ended x=1900); shrink-to-fit steps down
    // only where the 40px scale would overflow.
    fitText(ctx, it, x + 48, y + 130, w - 96, 40, 700, FONT_DISPLAY, PALETTE.ink, 30);
    // UP-4.4 (review report) — the tiles carry the three REAL deck claims the
    // narration debunks, each struck through as its sentence lands: the stub
    // slide becomes an argument the viewer watches lose.
    const claims = ['harvest 50 losers/yr', 'no tax event ever', '2× alpha, small fee'];
    const struck = (g.sentenceIdx ?? -1) >= i + 1;
    ctx.globalAlpha = ent;
    setFont(ctx, 28, 600, FONT_UI);
    ctx.fillStyle = PALETTE.inkFaint;
    ctx.fillStyle = PALETTE.inkMuted;
    ctx.fillText(['screenshot slide 04', 'slide 11 · confidential', 'slide 17 · draft'][i], x + 48, y + 180);
    const claimY = y + 226;
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.fillText(claims[i], x + 48, claimY);
    if (struck) {
      const cw = ctx.measureText(claims[i]).width;
      ctx.strokeStyle = rgba(PALETTE.down, 0.9);
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(x + 44, claimY - 9);
      ctx.lineTo(x + 52 + cw, claimY - 3);
      ctx.stroke();
    }
    ctx.restore();
  });
  // red pen swoosh (U1.4): routed BENEATH the cards, curving through the
  // labels row — the annotation rides the curve and the stroke passes just
  // under the words, so nothing crosses a card interior.
  // S10 (frame-quality audit) — the swoosh re-routed into the band BETWEEN
  // the tiles' bottom (650) and the annotation: the old 718-730 curve crossed
  // the annotation's own glyphs (verified t≈984s). Curve now 666-678, the
  // annotation line moves BELOW the stroke (baseline 738, inside the guard).
  const pa = clamp01((t - 2100) / 600);
  if (pa > 0) {
    ctx.save();
    ctx.globalAlpha = pa;
    setFont(ctx, 28, 700, FONT_UI);
    ctx.fillStyle = '#F08A8D';
    ctx.fillText('separate the engineering from the sales deck', W * 0.30, 738);
    ctx.beginPath();
    const startX = W * 0.10 + 20, startY = 678;
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(W * 0.5, 666, W * 0.86, 676);
    ctx.strokeStyle = rgba(PALETTE.down, 0.85);
    ctx.lineWidth = 4.4;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  }

  // UP-3 + UP-4.4 (review report) — the Principal WALKS the deck tile-to-tile
  // as the narration debunks each claim (planStandPx's ≤260px walks).
  dataSceneFigure(g, 2.1, {
    seed: 46,
    mood: 'neutral',
    mode: 'point',
    // B5d follow-up (panel review) — the focal is each tile's NEAR EDGE and
    // the tiles are declared text rects: the enlarged hand stops at the tile
    // instead of clipping "screenshot slide 04" / the claims row.
    beamObstacles: [0, 1, 2].map((i) => ({ x: W * 0.24 + i * 476, y: 350, w: 440, h: 300 })),
    focal: (si) => {
      const tile = clamp(si, 0, 2);
      // B5d fix (panel review round 2) — the rod tip lands on the focal, so
      // the focal sits OUTSIDE the tile's text column: 26px left of the edge
      return { x: W * 0.24 + tile * 476 - 26, y: 560 };
    },
  });
}

// ── direct indexing mosaic (one block → hundreds of stocks) ──────────────────
export function diMosaicScene(g: SceneCtx): void {
  const { ctx, W, H, t } = g;
  paintStage(ctx, W, H, t, { keyLight: { x: W * 0.108, y: g.H * 0.55, r: W * 0.5 } }); // U5 (audit) — gold key pool so the figure separates from the room
  panelTitle(ctx, 'Direct indexing: harvest the fifty that are down', W * 0.10, 210, W * 0.8, t / 2400, { kickerText: 'Lever 4 · Direct indexing' });
  const shatter = clamp01((t - 300) / 1000);
  // A5/U-10 — clears the figure silhouette
  const bx = W * 0.245, by = 350, bw = 240, bh = 300;
  // the single ETF block dissolving into shards — L-05: presence floors at
  // 0.42 with a readable caption (the old 1 − shatter·0.9 left a 10% washed
  // ghost occupying the left third of the frame)
  // review fix #46 — the floor rises to 0.72: the figure still POINTS at this
  // block in the back half of the beat, so the pointer's target must stay a
  // readable card, not a ghost.
  ctx.save();
  ctx.globalAlpha = 1 - shatter * 0.28;
  glassCard(ctx, bx, by, bw, bh, { r: 16, fill: 'rgba(127,163,216,0.12)', border: rgba(PALETTE.steel, 0.5) });
  setFont(ctx, 28, 700, FONT_UI);
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.textAlign = 'center';
  ctx.fillText('ONE ETF', bx + bw / 2, by + bh / 2 - 10);
  setFont(ctx, 28, 500, FONT_UI);
  ctx.fillStyle = PALETTE.inkMuted;
  ctx.fillText('dissolved into 80', bx + bw / 2, by + bh / 2 + 34);
  ctx.fillText('direct positions', bx + bw / 2, by + bh / 2 + 68);
  ctx.textAlign = 'left';
  ctx.restore();
  // mosaic of small tiles — U1.4: plain colour tiles, with 3-character ticker
  // chips stamped on 10 deterministic-random tiles
  const cols = 10, rows = 8;
  const mx = W * 0.44, my = 330;
  const tw = 44, th = 40;
  const CHIPS = ['IBM', 'GE', 'CAT', 'KO', 'HD', 'BA', 'GM', 'JPM', 'DIS', 'NKE'];
  const chipOn = new Map<number, string>();
  for (let k = 0; k < CHIPS.length; k++) {
    // deterministic "random" tiles, spread across the grid; a chip never sits
    // beside another (54px boxes on a 50px pitch would merge — L-03)
    let idx = Math.floor(hash01(k * 13.7 + 3.1) * cols * rows);
    const near = (i2: number) => chipOn.has(i2) || chipOn.has(i2 - 1) || chipOn.has(i2 + 1) ||
      chipOn.has(i2 - cols) || chipOn.has(i2 + cols);
    while (near(idx)) idx = (idx + 7) % (cols * rows);
    chipOn.set(idx, CHIPS[k]);
  }
  for (let i = 0; i < cols * rows; i++) {
    const c = i % cols, r = Math.floor(i / cols);
    const ent = clamp01((shatter * cols * rows - i) / 3);
    if (ent <= 0) continue;
    const down = i % 7 === 3; // ~50 down stocks
    const px = mx + c * (tw + 6) + hash01(i) * 2 * shatter;
    const py = my + r * (th + 6) + hash01(i * 3.7) * 2 * shatter;
    ctx.save();
    ctx.globalAlpha = ent;
    ctx.translate(px + tw / 2, py + th / 2);
    ctx.rotate((hash01(i * 1.3) - 0.5) * 0.12 * shatter);
    ctx.fillStyle = down ? rgba(PALETTE.down, 0.75) : rgba(PALETTE.up, 0.55);
    roundRect(ctx, -tw / 2, -th / 2, tw, th, 6);
    ctx.fill();
    if (down) {
      ctx.strokeStyle = rgba(PALETTE.gold, 0.85 * clamp01((t - 1900 - (i % 30) * 40) / 300));
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.restore();
    // 3-character ticker chip stamped over the tile (L-03 — 26px floor: the
    // chip box grows with the type)
    const ticker = chipOn.get(i);
    if (ticker) {
      ctx.save();
      ctx.globalAlpha = ent * clamp01((t - 1900) / 500);
      ctx.translate(px + tw / 2, py + th / 2);
      ctx.rotate((hash01(i * 1.3) - 0.5) * 0.12 * shatter);
      roundRect(ctx, -27, -15, 54, 30, 6);
      ctx.fillStyle = 'rgba(8,12,22,0.88)';
      ctx.fill();
      ctx.strokeStyle = rgba(PALETTE.gold, 0.55);
      ctx.lineWidth = 1;
      ctx.stroke();
      setFont(ctx, 28, 800, FONT_UI);
      ctx.fillStyle = 'rgba(246,241,230,0.95)';
      ctx.textAlign = 'center';
      ctx.fillText(ticker, 0, 10);
      ctx.textAlign = 'left';
      ctx.restore();
    }
  }
  // legend
  const la = clamp01((t - 2000) / 500);
  // U3.3 — focus ping on the harvest callout at its sentence boundary
  if (la >= 1 && (g.sentenceT ?? 9999) < 340 && (g.sentenceIdx ?? 0) >= 1) {
    focusPing(ctx, W * 0.44 + 40, 754, g.sentenceT, 90);
  }
  if (la > 0) {
    ctx.save();
    ctx.globalAlpha = la;
    chip(ctx, 'red = harvestable losses, harvested individually', W * 0.44, 742, { size: 28, dot: PALETTE.down });
    ctx.restore();
  }
  // S-05 — the Principal points at the ONE ETF block, then at the harvest
  // mosaic as it shatters (report §6.4), sentence-driven
  dataSceneFigure(g, 2.1, {
    seed: 42,
    // review round 2 (U-01 residual) — the ONE ETF dissolve card is declared:
    // the beam lands on its border instead of crossing "Dissolve into 500
    // positions" on the way to the mosaic datum.
    beamObstacles: [{ x: W * 0.245, y: 350, w: 240, h: 300 }],
    focal: (si) => (si === 0 ? { x: W * 0.245 + 120, y: 550 } : { x: W * 0.44 + 200, y: 520 }),
  });
}

// ── direct indexing decay (69 → 9 bps) ───────────────────────────────────────
export function diDecayScene(g: SceneCtx): void {
  const { ctx, W, t } = g;
  paintStage(ctx, W, g.H, t, { keyLight: { x: W * 0.108, y: g.H * 0.55, r: W * 0.5 } }); // U5 (audit) — gold key pool so the figure separates from the room
  panelTitle(ctx, 'Pay 40 bps forever', W * 0.10, 220, W * 0.46, t / 2400, { kickerText: 'Lever 4 · The trade', headlineAccent: '40→9' }); // U7 — numeral-led title
  // U6 (review fix #61) — the figure owns the left margin; the bar zone shifts
  const x = W * 0.30, w = W * 0.44;
  // AUDIT R-02 — D17 sentence-cadence wiring, full walk: sentences 0-1 own
  // the cost line (30-40 bps forever), 2-3 hold both bars in overview, 4 the
  // 69 bps bar, 5 the 9 bps bar, 6+ back to the cost line — the frame's
  // emphasis moves with the narration across the 40s hold.
  const siDD = g.sentenceIdx ?? -1;
  const hotZone = siDD < 0 ? -1 : siDD <= 1 ? 2 : siDD <= 3 ? 3 : siDD === 4 ? 0 : siDD === 5 ? 1 : 2;
  const fresh = g.sentenceT != null ? clamp01(1 - g.sentenceT / 900) : 0;
  // U5/P1 (frame-quality audit) — from editIdx 1 (editMap [3]) the bar group
  // scales 1.05 about its centre: the decay payoff renders as a real
  // recomposition (bars fill the frame), not just the cost-band backdrop.
  const ddScale = (g.editIdx ?? 0) >= 1 ? 1.05 : 1;
  ctx.save();
  if (ddScale !== 1) {
    // UP-V2r3 (AF-16) — the payoff zoom anchors at the group's TOP: scaling
    // about the bottom pushed the Years 1–5 cap up into the "your cost" band
    // at 1.05 (the 8px-crowding flaw). Top-anchored, the cap never rises.
    ctx.translate(x + w / 2, 345);
    ctx.scale(ddScale, ddScale);
    ctx.translate(-(x + w / 2), -345); // UP-V2r3 — inverse matches the top anchor
  }
  ctx.save();
  ctx.globalAlpha = hotZone === 1 || hotZone === 2 ? RECEDE.cardGlass : 1;
  // UP-7 — one label column for the scene: both tracks share a baseline
  const ddLabelW = labelColWidth(ctx, ['Years 1–5', 'Years 6–10']);
  // U1-5 (visual review Part 3) — barRow returns the FILL TIP x; the pings
  // anchor on the measured tip instead of the track midpoint, so a ring can
  // never pulse on bare track again (the verified ring-on-nothing at 1070.7s,
  // where the 9 bps fill ended ~11% into the track).
  const tip1 = barRow(ctx, { x, y: 345, w, h: 120, label: 'Years 1–5', value: 69, maxV: 80, p: clamp01((t - 100) / 900), t, landT: 1250, tone: 'up', valueText: '69 bps/yr', sub: 'average tax benefit', labelColW: ddLabelW, groundY: g.H * 0.86 });
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = hotZone === 0 || hotZone === 2 ? RECEDE.cardGlass : 1;
  const tip2 = barRow(ctx, { x, y: 590, w, h: 120, label: 'Years 6–10', value: 9, maxV: 80, p: clamp01((t - 650) / 900), t, landT: 2250, tone: 'down', valueText: '9 bps/yr', sub: 'as the portfolio appreciates', labelColW: ddLabelW, groundY: g.H * 0.86 });
  ctx.restore();
  ctx.restore(); // U5/P1 decay payoff scale
  // U-01 — veils over the labeled rows retired (rows recede via own alpha)
  // UP-V2r3 (AF-06 class) — the pings anchor on the rows' top edges, clear
  // of the value text they highlight (the same law turnoverBars runs)
  if (hotZone === 0) focusPing(ctx, tip1 + 10, 337, g.sentenceT, 100);
  if (hotZone === 1) focusPing(ctx, tip2 + 10, 582, g.sentenceT, 100);
  // cost line — AUDIT T-06: at y=400 the dashed "your cost" line cut straight
  // through the first bar (69 bps, y 345-465) and its value label — a
  // comparison device crossing the thing it compares. Re-routed ABOVE both
  // bars: the line now runs at y=320, its label above it at 304, so the
  // gold dashed rule reads as a threshold the bars answer to.
  const ca = clamp01((t - 2200) / 500);
  if (ca > 0) {
    ctx.save();
    ctx.globalAlpha = ca * (hotZone === 0 || hotZone === 1 ? 0.4 : 1);
    ctx.beginPath();
    ctx.moveTo(x + 40, 320);
    ctx.lineTo(x + w, 320);
    ctx.strokeStyle = rgba(PALETTE.gold, 0.8);
    ctx.setLineDash([12, 8]);
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.setLineDash([]);
    setFont(ctx, 28, 700, FONT_UI);
    ctx.fillStyle = PALETTE.goldBright;
    ctx.fillText('your cost: 30–40 bps — forever', x + w - 380, 304);
    ctx.restore();
    // R-02 — when a sentence owns the cost line it gets the fresh gold edge
    // and the ping; the overview sentences alternate bars ↔ cost line
    if (hotZone === 2) {
      // R9 — editMap emphasis: from editIdx 1 the cost band carries a gold
      // glass backdrop — the recomposition reads as a cut to the cost story,
      // not a strobe.
      if ((g.editIdx ?? 0) >= 1) {
        glassCard(ctx, x + 24, 278, w - 24, 58, { r: 12, goldEdge: true, fill: 'rgba(212,175,55,0.10)' });
      }
      ctx.save();
      ctx.globalAlpha = 0.22 + 0.5 * fresh;
      ctx.strokeStyle = PALETTE.goldBright;
      ctx.lineWidth = 2.2;
      roundRect(ctx, x + 24, 278, w - 24, 58, 12);
      ctx.stroke();
      ctx.restore();
      // S8 (audit) — the ping anchors on the COST LINE's right end (the
      // datum), not the Years 1–5 label the old x+60 ring encircled.
      // R5/S7 (visual audit) — the ring was still ON the label's tail (the
      // label ends AT x+w, so any ring at the line's right end overlapped
      // glyphs — verified 1050s). It now anchors on the line 60px LEFT of
      // the label's start: same datum, zero glyph overlap.
      focusPing(ctx, x + w - 440, 320, g.sentenceT, 44);
    }
    if (hotZone === 3 && ca >= 1) {
      focusPing(ctx, x + w * 0.5, siDD % 2 === 0 ? 320 : 470, g.sentenceT, 84);
    }
  }
  // U6 — the Principal presents the decay trade; the hand points at the bar
  // or cost line the sentence owns.
  dataSceneFigure(g, 2.1, {
    seed: 44,
    mood: 'neutral',
    mode: 'point',
    // U-03 — the body answers both bar landings
    impactNear: (pxs: number) => nearLanding(pxs, [x + w * 0.8625, x + w * 0.1125], [1250, 2250], t),
    focal: (si) => {
      const zone = si < 0 ? 2 : si <= 1 ? 2 : si <= 3 ? 3 : si === 4 ? 0 : si === 5 ? 1 : 2;
      if (zone === 0) return { x: tip1 + 10, y: 405 };
      // U1-5 — the Years 6–10 datum rides the measured fill tip (was x+w*0.18,
      // bare track left of the 9 bps fill)
      if (zone === 1) return { x: tip2 + 10, y: 650 };
      // S3/U1 follow-up (panel review) — the cost-line datum moves to the
      // line's LEFT END: the old far-right datum (x+w−190, 304) put the sight
      // line on a diagonal THROUGH the 69 bps bar's fill (the panel's S3
      // failure, verified t≈1056s). From the line's left end the sight line
      // stays above/left of both bars — the beam marks the line, never the fill.
      return { x: x + 60, y: 320 };
    },
    // U1-3 — the measured title band is a declared obstacle (the raised-arm
    // sight line used to slice the title words on this scene)
    beamObstacles: [LAST_TITLE_RECT].filter(Boolean) as Array<{ x: number; y: number; w: number; h: number }>,
  });
}

// ── exchange fund (pool + 7-year padlock) ────────────────────────────────────
export function exchangeFundScene(g: SceneCtx): void {
  const { ctx, W, H, t, s } = g;
  paintStage(ctx, W, H, t, { keyLight: { x: W * 0.108, y: g.H * 0.55, r: W * 0.5 } }); // U5 (audit) — gold key pool so the figure separates from the room
  panelTitle(ctx, 'Deferral with handcuffs', W * 0.10, 210, W * 0.52, t / 2400, { kickerText: 'Lever 4 · Exchange funds', headlineAccent: '7yr' }); // U7 — numeral-led title
  // U11 (review fix #60) — the 49.3s hold splits into a pool phase and a
  // lockup phase (script-data sceneKeys 'c7-xfund-pool' / 'c7-xfund-lock'):
  // each phase is a hard cut with a fresh entrance clock.
  const phaseXF = (s.phase ?? 'both') as 'pool' | 'lock' | 'both';
  // S39 fix (review report) — the lock phase is a FRESH composition: the $1T
  // stat card no longer re-enters behind the padlock (the old lock phase
  // re-showed phase 1's card, so the "fresh cut" was not fresh).
  const sa = phaseXF === 'lock' ? 0 : entClock(t, 0);
  // $1T stat (S-05 — shifted right of the figure margin). X-2 fix (visual
  // audit): statCard's measured stack keeps the 88px '$1T+' clear of its
  // 2-line label (it used to print over 'SINGLE STOCK', verified t=1090s).
  if (sa > 0) {
    ctx.save();
    ctx.globalAlpha = sa;
    // A5/U-10 — clears the figure silhouette
    statCard(ctx, { x: W * 0.24, y: 300, w: 460, h: 250, big: '$1T+', label: 'US wealth in low-basis single stock (BlackRock)', p: sa, tone: 'gold', bigSize: 88 });
    ctx.restore();
  }
  // pool diagram: concentrated shares in → diversified basket out
  const pa = clamp01((t - (phaseXF === 'lock' ? 200 : 500)) / 600);
  if (pa > 0 && phaseXF !== 'lock') {
    ctx.save();
    ctx.globalAlpha = pa;
    const poolX = W * 0.50, poolY = 340, poolW = 540, poolH = 250;
    glassCard(ctx, poolX, poolY, poolW, poolH, { r: 20, goldEdge: true });
    setFont(ctx, 28, 700, FONT_UI);
    ctx.fillStyle = PALETTE.inkFaint;
    ctx.textAlign = 'center';
    ctx.fillText('THE PRIVATE POOL', poolX + poolW / 2, poolY + 44);
    ctx.textAlign = 'left';
    // contributing blocks — FIX D3 (frame audit): "STOCK" at 28px measured
    // ~88px inside 76px tiles, so five labels merged into one unreadable
    // strip. Tiles widen 76→88 on a centred 13px gutter and the label drops
    // to 20px (~63px wide) — every label fits its tile with margin.
    for (let i = 0; i < 5; i++) {
      const ba = clamp01((t - 1300 - i * 180) / 300);
      if (ba <= 0) continue;
      ctx.save();
      ctx.globalAlpha = ba;
      const bx2 = poolX + 34 + i * 101, by2 = poolY + 80;
      ctx.fillStyle = rgba(PALETTE.steel, 0.55);
      roundRect(ctx, bx2, by2, 88, 88, 10);
      ctx.fill();
      ctx.fillStyle = PALETTE.inkSoft;
      // review fix #48 — the STOCK tile label rises to 22px (the old 20px was
      // the film's smallest tile text)
      setFont(ctx, 26, 700, FONT_UI); // G3 — phone text floor 26px (was 22px, the film's smallest tile text)
      ctx.textAlign = 'center';
      ctx.fillText('STOCK', bx2 + 44, by2 + 52);
      ctx.textAlign = 'left';
      ctx.restore();
    }
    // diversified basket out
    const oa = clamp01((t - 2400) / 500);
    if (oa > 0) {
      ctx.save();
      ctx.globalAlpha = oa;
      setFont(ctx, 28, 600, FONT_UI);
      ctx.fillStyle = PALETTE.up;
      ctx.textAlign = 'center';
      ctx.fillText('→ diversified basket, your old basis', poolX + poolW / 2, poolY + 200);
      ctx.textAlign = 'left';
      ctx.restore();
    }
    ctx.restore();
  }
  // FLAW B2 / UPG R5a (BGA visual review) — the 'lock' phase was ~20s of
  // near-empty frame (figure + a 68px padlock in a void, verified at 1153/
  // 1160s). The beat's VO lists the handcuffs, so the phase now draws its own
  // composition: a lockup-cost ladder the narration walks, with the padlock
  // kept as the endpoint marker on the right.
  if (phaseXF === 'lock') {
    const bars = [
      { label: '7-year lockup — no exit, no exception', tone: 'down', w: 0.46 },
      { label: 'qualified-purchaser gate · $5M net worth', tone: 'down', w: 0.34 },
      { label: 'illiquid sleeve (real estate · PE) inside', tone: 'platinum', w: 0.30 },
      { label: 'fees on top of the fund\'s own fees', tone: 'platinum', w: 0.24 },
    ];
    const bx = W * 0.285, by = 356, bw = W * 0.50, bh = 58;
    bars.forEach((b, i) => {
      // T-1 fix — the lock ladder rides the entrance contract (was 500+i·900:
      // the exchange-fund lock phase opened on ~1s of figure + title only).
      const bEnt = entClock(t, i);
      if (bEnt <= 0) return;
      const y = by + i * 92;
      ctx.save();
      ctx.globalAlpha = bEnt;
      setFont(ctx, 28, 600, FONT_UI);
      ctx.fillStyle = PALETTE.inkSoft;
      ctx.fillText(b.label, bx, y - 12);
      roundRect(ctx, bx, y, bw * b.w * easeOutCubic(bEnt), bh, 10);
      ctx.fillStyle = rgba(b.tone === 'down' ? PALETTE.down : PALETTE.steel, 0.75);
      ctx.fill();
      ctx.restore();
    });
    const capA = clamp01((t - 4200) / 600);
    if (capA > 0) {
      ctx.save();
      ctx.globalAlpha = capA;
      goldFillText(ctx, 'deferral with handcuffs', bx, by + 4 * 92 + 14, 40, 800, FONT_DISPLAY);
      ctx.restore();
    }
  }
  // the 7-year padlock closes over it
  // U11 — in the 'lock' phase the padlock is the beat's opening event (t−400);
  // in 'pool'/'both' phases it lands at t−3600 as before.
  const lockT = t - (phaseXF === 'lock' ? 400 : 3600);
  if (lockT > 0 && phaseXF !== 'pool') {
    const e = easeOutCubic(clamp01(lockT / 500));
    ctx.save();
    ctx.globalAlpha = clamp01(t / 300);
    ctx.translate(W * 0.845, 460);
    ctx.scale(e, e);
    // BP-2 (premium review) — the padlock is a METAL OBJECT, not a flat glyph:
    // a drop shadow lifts it off the room, a specular streak reads as polished
    // brass, and a contact shadow anchors it in space.
    ctx.save();
    ctx.fillStyle = 'rgba(2,4,9,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 52, 44, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // padlock
    ctx.strokeStyle = PALETTE.goldBright;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, -18, 26, Math.PI, 0);
    ctx.stroke();
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;
    roundRect(ctx, -34, -18, 68, 58, 10);
    const g2 = ctx.createLinearGradient(-34, -18, 34, 40);
    g2.addColorStop(0, '#F6E7BD');
    g2.addColorStop(1, PALETTE.goldDeep);
    ctx.fillStyle = g2;
    ctx.fill();
    ctx.restore();
    // specular streak (polished-brass read)
    roundRect(ctx, -26, -12, 14, 46, 7);
    ctx.fillStyle = 'rgba(255,248,225,0.30)';
    ctx.fill();
    ctx.fillStyle = '#5A4512';
    ctx.beginPath();
    ctx.arc(0, 6, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-3, 6, 6, 16);
    setFont(ctx, 28, 800, FONT_UI);
    // UP-11 — inkFaint → inkMuted: the lockup label is narration-critical and
    // was below the film's own phone-contrast floor next to the padlock gold.
    ctx.fillStyle = PALETTE.inkMuted;
    ctx.textAlign = 'center';
    ctx.fillText('7-YEAR LOCKUP', 0, 86);
    ctx.textAlign = 'left';
    ctx.restore();
    impactRing(ctx, W * 0.845, 460, t, 3600, 130, 0.9, PALETTE.gold);
  }
  // S-05 — the Principal presents the $1T fact, the pool, then the padlock
  // (report §6.4), sentence-driven.
  // FIX F9 — every focal sits on the element's NEAR BORDER (the side facing
  // the figure), never its interior: the contact device terminates ON the
  // edge instead of entering the $1T+ card / pool / padlock graphic.
  // U11 — in the 'lock' phase the padlock IS the datum from the first sentence.
  // UPG R5a (BGA visual review) — in the lock phase the figure walks the cost
  // ladder: the focal tracks the current bar's tip per sentence, then presents
  // the padlock (endpoint marker) at the close.
  dataSceneFigure(g, 2.1, {
    seed: 43,
    mode: 'present',
    // X-2 companion fix (visual audit) — the $1T card is a declared obstacle
    // in the pool phase too, so the present palm stops at its border instead
    // of touching the '$1T+' glyph (verified on the after-render crop).
    beamObstacles: phaseXF === 'lock'
      ? [{ x: W * 0.285, y: 300, w: W * 0.50, h: 430 }, { x: W * 0.845 - 44, y: 400, w: 88, h: 140 }]
      : [{ x: W * 0.24, y: 300, w: 460, h: 250 }],
    focal: (si) => (phaseXF === 'lock'
      ? (si <= 3
        ? { x: W * 0.285 - 34, y: 356 + Math.min(3, si) * 92 + 16 }
        : { x: W * 0.845 - 56, y: 460 })
      : si === 0
        ? { x: W * 0.24 - 34, y: 425 }
        : si <= 2 ? { x: W * 0.50 - 30, y: 465 } : { x: W * 0.845 - 56, y: 460 }),
  });
}

// ── tax-aware long-short ─────────────────────────────────────────────────────
export function longShortScene(g: SceneCtx): void {
  const { ctx, W, t } = g;
  paintStage(ctx, W, g.H, t, { keyLight: { x: W * 0.108, y: g.H * 0.55, r: W * 0.5 }, furnitureDim: true }); // U5 + UP-V9 (F-MG1) — key pool; furniture dims under the side panel
  panelTitle(ctx, 'Tax-aware long-short: harvest from both sides', W * 0.10, 220, W * 0.8, t / 2400, { kickerText: 'Lever 4 · The exotic one' });
  // A5/U-10 — the chart clears the figure silhouette
  const x = W * 0.30, w = W * 0.42;
  // AUDIT R-02 — D17 sentence-cadence wiring, full rotation: sentence 0 owns
  // the LONG line, sentence 1 the SHORT line, 2+ the FAJ verdict card — the
  // two series trade the spotlight sentence by sentence (drawn as separate
  // passes so each can recede independently), and the verdict's ping
  // alternates headline ↔ benefit line so the 30s hold keeps breathing.
  const siLS = g.sentenceIdx ?? -1;
  // U8-2 (visual review Part 3) — the ls2 hold splits into two beats: the
  // evidence sentence (sceneKey c7-ls2, stage 0) and the verdict sentence
  // (c7-ls2b, forced stage 2 = verdict-full composition from sentence 0).
  const phaseLS = (g.s.phaseLS ?? null) as number | null;
  const hotZone = phaseLS ?? (siLS < 0 ? -1 : siLS === 0 ? 0 : siLS === 1 ? 1 : 2);
  const fresh = g.sentenceT != null ? clamp01(1 - g.sentenceT / 900) : 0;
  // U5/P1 (frame-quality audit) — THREE-STAGE recomposition (stage3 + the
  // beat's editMap [1,2] — the beat speaks three sentences, so the bands are
  // [1,2]): stage 0 wide (both series full, verdict ghost), stage 1 the LONG
  // close (chart scales 1.06, short series recedes harder), stage 2 the
  // verdict full (charts recede to 0.45, the card scales 1.06). The 30s hold
  // now renders three DIFFERENT compositions instead of one layout with a
  // flick. (Benchmark: a felt change every 3-8s.)
  // U-15 (audit report Part 3 upgrade c) — the ls2 beat speaks ONE sentence
  // over 20.4s: sentenceIdx is stuck at 0, so stage3([1,2]) never left
  // stage 0 and the 20s hold rendered ONE composition (audit F-49b). When
  // the group holds a single long sentence, the stage clock falls back to
  // GROUP-TIME thirds — three different compositions over the hold.
  // U8-2 — the split verdict beat (c7-ls2b) forces stage 2: a REAL
  // recomposition per beat (charts recede, verdict card owns the frame)
  // instead of a 20s hold with one composition or an alpha flick.
  const stLS = (g.s.stageLS === 2)
    ? 2
    // UP-V2r3 (AF-25) — the threshold drops 15s → 11s so the 12.1s c7-ls2
    // hold is covered by the group-time thirds (it previously slipped through)
    : (g.sentenceCount === 1 && g.d > 11000)
      ? (g.t < g.d / 3 ? 0 : g.t < (2 * g.d) / 3 ? 1 : 2)
      : stage3(g.sentenceIdx, [1, 2]);
  const chartScale = stLS === 1 ? 1.06 : 1;
  // long basket rises, short basket falls — both harvestable
  const ptsL: [number, number][] = [], ptsS: [number, number][] = [];
  for (let i = 0; i <= 12; i++) {
    ptsL.push([i, 100 + i * 2.2 + Math.sin(i) * 4]);
    ptsS.push([i, 100 - i * 1.8 - Math.sin(i * 1.3) * 4]);
  }
  // the two series drawn as separate passes: the line a sentence owns runs
  // at full ink while the other recedes (grid/axis only on the first pass)
  // U5/P1 — the outer transform carries the stage-1 close-up (chart 1.06).
  ctx.save();
  if (chartScale !== 1) {
    ctx.translate(x + w / 2, 360 + 316 / 2);
    ctx.scale(chartScale, chartScale);
    ctx.translate(-(x + w / 2), -(360 + 316 / 2));
  }
  ctx.save();
  // U5/P1 panel round 2 — stage 2 deepens: the charts recede to 0.18 (the
  // 0.45 recede measured as a caption-only 6.5% diff — the panel could not
  // SEE the recomposition) and the verdict card scales 1.10. Same mechanism
  // the report specified, film-visible amplitudes: the verdict owns the frame.
  ctx.globalAlpha = stLS === 2 ? 0.45 : hotZone === 2 ? 0.7 : hotZone === 1 ? 0.65 : 1; // UP-V2r3 (AF-17) — 0.18 erased the evidence half of the frame for the whole verdict stage; 0.45 keeps the charts present while the card owns the frame (the felt recomposition still reads via the 1.10 card scale + gold edge)
  lineChart(ctx, {
    x, y: 360, w, h: 316,
    series: [{ tone: 'up', points: ptsL, width: 4.6 }],
    p: chartDrawP(t), t,
    // review fix #49 — the chart carries axis values: indexed to the 100
    // starting level so the shapes read as numbers, not decoration.
    yMin: 60, yMax: 140, yFormat: (v) => `${Math.round(v) - 100 >= 0 ? '+' : ''}${Math.round(v) - 100}%`,
    xLabels: ['now', 'yr 3', 'yr 6', 'yr 12'],
    gridLines: 4, showAxis: true,
  });
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = stLS === 2 ? 0.45 : hotZone === 2 ? 0.7 : hotZone === 0 ? 0.65 : stLS === 1 ? 0.4 : 1; // UP-V2r3 (AF-17) — see above
  lineChart(ctx, {
    x, y: 360, w, h: 316,
    series: [{ tone: 'down', points: ptsS, width: 4.6 }],
    p: chartDrawP(t), t,
    yMin: 60, yMax: 140, yFormat: (v) => `${Math.round(v) - 100 >= 0 ? '+' : ''}${Math.round(v) - 100}%`,
    xLabels: ['', '', '', ''],
    gridLines: 0, showAxis: false,
  });
  ctx.restore();
  ctx.restore(); // U5/P1 stage-1 close-up transform
  setFont(ctx, 28, 700, FONT_UI);
  ctx.fillStyle = PALETTE.up;
  ctx.globalAlpha = hotZone === 2 ? 0.55 : hotZone === 1 ? 0.45 : 1;
  ctx.fillText('LONG basket — losses to harvest', x + 20, 344);
  ctx.fillStyle = '#F08A8D';
  ctx.globalAlpha = hotZone === 2 ? 0.55 : hotZone === 0 ? 0.45 : 1;
  // SB-6 fix (visual audit) — the SHORT legend drops 8px clear of the x-label
  // row (the chart foot was the frame's most crowded band).
  ctx.fillText('SHORT basket — losses to harvest', x + 20, 756);
  ctx.globalAlpha = 1;
  if (hotZone === 0) focusPing(ctx, x + w - 16, 424, g.sentenceT, 100);
  if (hotZone === 1) focusPing(ctx, x + w - 16, 640, g.sentenceT, 100);
  // fresh gold edge on the zone the sentence owns
  if (hotZone >= 0) {
    // U3/S2 (audit) — the zone-2 edge wraps the CLAMPED verdict card
    // (1416..1844): the old x+w+38 + 584 rect crossed the frame edge at 2004.
    const hx = hotZone === 2 ? x + w + 22 : x - 12;
    const hy = hotZone === 2 ? 368 : 348;
    const hw = hotZone === 2 ? 452 : w + 24;
    const hh = hotZone === 2 ? 344 : 412;
    ctx.save();
    ctx.globalAlpha = 0.22 + 0.5 * fresh;
    ctx.strokeStyle = PALETTE.goldBright;
    ctx.lineWidth = 2.2;
    roundRect(ctx, hx, hy, hw, hh, 16);
    ctx.stroke();
    ctx.restore();
  }
  // FAJ verdict
  // U3/S2 (BGA visual audit) — the card moves inside the 40px design margin
  // and the wrap budgets shrink so the text physically cannot reach x=1880
  // in the WIDE phase (the close-up phase is protected by the director's
  // payoff-rect clamp): card 1416..1844, text budget 332.
  const va = clamp01((t - 1600) / 600);
  if (va > 0) {
    const vx = x + w + 34, vw2 = 428;
    ctx.save();
    // U5/P1 — stage 2: the verdict card scales 1.06 about its centre — the
    // payoff composition, visibly different from the wide phase.
    if (stLS === 2) {
      ctx.translate(vx + vw2 / 2, 540);
      ctx.scale(1.10, 1.10);
      ctx.translate(-(vx + vw2 / 2), -540);
    }
    ctx.globalAlpha = va * (hotZone < 2 ? 0.55 : 1);
    glassCard(ctx, vx, 380, vw2, 320, { r: 16, alpha: hotZone === 2 ? 1 : RECEDE.cardGlass, goldEdge: true });
    setFont(ctx, 30, 700, FONT_DISPLAY);
    ctx.fillStyle = PALETTE.ink;
    const lsHl = wrapText(ctx, 'The engineering is real — peer-reviewed, 2020.', vw2 - 96, 30, 700, FONT_DISPLAY);
    lsHl.forEach((ln, i) => ctx.fillText(ln, vx + 48, 440 + i * 46));
    // UPG R5b (BGA visual review) — per-sentence gold underline sweep on the
    // verdict headline: the card re-answers the narration instead of holding
    // one state (the scene's 9.9s/state pacing flag).
    if (g.sentenceT != null && lsHl.length) {
      const lw3 = Math.min(ctx.measureText(lsHl[0]).width, vw2 - 96);
      const fr = clamp01(g.sentenceT / 600);
      goldRule(ctx, vx + 48 + lw3 / 2, 456, lw3 * fr, fr, 0.8, 2.6);
    }
    setFont(ctx, 28, 600, FONT_UI);
    ctx.fillStyle = PALETTE.goldBright;
    wrapText(ctx, 'Tax benefit: up to 2× the pre-tax return it sacrifices.', vw2 - 96, 26, 600, FONT_UI).forEach((ln, i) => {
      ctx.fillText(ln, vx + 48, 600 + i * 36);
    });
    ctx.restore();
    // R-02 — inside the verdict, the eye alternates headline ↔ benefit line
    if (hotZone === 2 && va >= 1) {
      focusPing(ctx, vx + 48 + 170, siLS % 2 === 0 ? 470 : 636, g.sentenceT, 88);
    }
  }

  // UP-3 (review report) — the Principal presents the pair: palm at the hot
  // chart's edge, then the FAJ verdict card once it is the hot zone.
  dataSceneFigure(g, 2.1, {
    seed: 47,
    mood: 'neutral',
    mode: 'present',
    focal: (si) => (si >= 3
      ? { x: x + w + 50 - 6, y: 540 }
      : { x: x + w - 16, y: si % 2 === 0 ? 424 : 640 }),
  });
}

// ── Elm Wealth verdict (the strongest counterpoint) ──────────────────────────
export function elmVerdictScene(g: SceneCtx): void {
  const { ctx, W, H, t } = g;
  // somber room — this is the turn
  paintStage(ctx, W, H, t, { keyLight: { x: W * 0.108, y: g.H * 0.55, r: W * 0.5 }, tone: 'down' }); // U5 (audit) — gold key pool so the figure separates from the room
  panelTitle(ctx, 'The strongest counterpoint in this video', W * 0.10, 210, W * 0.8, t / 2400, { kickerText: 'Lever 4 · Elm Wealth, Apr 2026' });
  // A5/U-10 — the panel clears the figure silhouette
  const x = W * 0.26, y = 330, w = W * 0.62, h = 420;
  // D17 cadence wiring: the narration walks the panel — headline → mechanics →
  // verdict — so the emphasis moves with the sentence index instead of the
  // layout holding static for 34.9s.
  // U8-2 — the split verdict beat (c7-elm-b) forces the verdict stage (panel
  // + flipping coin from sentence 0) via the stageElm prop.
  // UP-V7 — the single-sentence 12-15.8s holds (c7-elm / c7-elm-b) re-compose
  // by group-time thirds: the verdict panel carries the first third, the coin
  // zoom + payoff emphasis owns the rest — two real states, not one layout
  // with an underline re-sweep (the same fallback law longShort already runs).
  const longSolo = g.sentenceCount === 1 && g.d > 11000;
  const stage = longSolo
    ? (g.t < g.d * 0.36 ? 1 : 2)
    : ((g.s.stageElm as number | undefined) ?? (g.sentenceIdx != null
      ? (g.sentenceIdx >= 4 ? 2 : g.sentenceIdx >= 2 ? 1 : 0)
      : (t < 8000 ? 0 : t < 16000 ? 1 : 2)));
  // U-01 — recede floor (0.42 dissolved the non-narrated paragraphs)
  const emA = (st: number) => 1 - (st === stage ? 0 : 1 - RECEDE.cardGlass);
  // UP-V2r3 round 2 (AF-18 panel note) — the stage flip must be FILM-visible:
  // a 0.82-vs-1.0 paragraph recede measured ~6% (the same delta the longShort
  // panel round rejected), so the stage-2 payoff scales the whole verdict
  // panel 1.05 about its centre and pulses a gold edge — a real recomposition
  // at the thirds flip, the same amplitude language as stepUp's stage-2 zoom.
  const elmZ = stage >= 2 ? 1.05 : 1;
  const ent = springTo(0.92, 1, Math.min(800, t), 150, 15);
  ctx.save();
  ctx.globalAlpha = clamp01(t / 300);
  ctx.translate(x + w / 2, y + h / 2);
  ctx.scale(ent * elmZ, ent * elmZ);
  ctx.translate(-w / 2, -h / 2);
  glassCard(ctx, 0, 0, w, h, { r: 20, border: rgba(PALETTE.down, 0.4) });
  if (elmZ > 1) {
    ctx.save();
    ctx.globalAlpha = 0.30 + 0.25 * Math.sin(t / 700);
    ctx.strokeStyle = PALETTE.goldBright;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 24, -h / 2 + 16);
    ctx.lineTo(-w / 2 + 92, -h / 2 + 16);
    ctx.stroke();
    ctx.restore();
  }
  setFont(ctx, 36, 700, FONT_DISPLAY);
  ctx.save();
  ctx.globalAlpha *= emA(0);
  ctx.fillStyle = PALETTE.ink;
  const elmHl = wrapText(ctx, 'Fees consumed more than half the tax benefit.', w - 120, 36, 700, FONT_DISPLAY);
  elmHl.forEach((ln, i) => {
    ctx.fillText(ln, 60, 110 + i * 52);
  });
  // UPG R5b (BGA visual review) — the verdict headline re-strikes per
  // sentence: a fresh gold rule sweeps the line on every sentence boundary,
  // so the counterpoint panel answers the narration instead of holding one
  // state for 11.6s (the scene's pacing violation).
  if (g.sentenceT != null && elmHl.length) {
    const lw2 = Math.min(ctx.measureText(elmHl[0] || '').width, w - 120);
    const fr = clamp01(g.sentenceT / 600);
    goldRule(ctx, 60 + lw2 / 2, 128, lw2 * fr, fr, 0.8, 3);
  }
  ctx.restore();
  setFont(ctx, 30, 600, FONT_UI);
  ctx.save();
  ctx.globalAlpha *= emA(1);
  ctx.fillStyle = PALETTE.inkSoft;
  wrapText(ctx, 'The investor ended with a lower after-tax expected return than if she had just sold the stock, paid the tax, and bought an index fund.', w - 120, 30, 600, FONT_UI).forEach((ln, i) => {
    ctx.fillText(ln, 60, 230 + i * 44);
  });
  ctx.restore();
  // coin flip verdict — emphasized in the final stage
  // UP-4.3 (review report) — the coin FLIPS: the medallion alternates the
  // SELL/FUND faces every half-spin (the metaphor becomes legible motion, not
  // an unlabeled gold ball), and a small label names the two faces.
  const ca = clamp01((t - 2200) / 600) * emA(2);
  if (ca > 0) {
    ctx.save();
    ctx.globalAlpha *= ca;
    // U5/P1 (frame-quality audit) — stage 1+ (the verdict sentence onward,
    // editMap [2]): the verdict line + flipping coin scale 1.06 inside the
    // card — the counterpoint's payoff composition is a real layout delta,
    // not a recede flick (the 11.6s/state pacing flag).
    if (stage >= 1) {
      ctx.translate(w / 2, h / 2 + 60);
      ctx.scale(1.06, 1.06);
      ctx.translate(-w / 2, -(h / 2 + 60));
    }
    const coinX = w - 170, coinY = 356; const CR = 64; // F28 (report): 44px pea → 64px coin — the metaphor must read at phone size
    const spin = (t / 900) % 2; // full cycle: front→back→front
    const squash = Math.abs(Math.cos(spin * Math.PI)); // 1 at face-on, 0 edge-on
    const face = Math.floor(spin) % 2 === 0 ? 'SELL' : 'FUND';
    // B6b follow-up (panel review) — the edge-on sliver read as a stray thin
    // gold line on the panel; the disc floors at 14px so it always reads as
    // the flipping coin, not a scratch
    // BUG B1 (BGA visual review) — the coin MUST own its path: the panel's
    // glassCard round-rect is still the current path here, and the fill below
    // painted PANEL + COIN with the coin gradient (the whole verdict card
    // turned beige and its text became unreadable for ~26s of the beat).
    tagGraphic('band', () => {
      ctx.beginPath();
      ctx.ellipse(coinX, coinY, Math.max(20, CR * squash), CR, 0, 0, Math.PI * 2);
    });
    const cg = ctx.createLinearGradient(coinX - 44, coinY - 44, coinX + 44, coinY + 44);
    cg.addColorStop(0, '#F6E7BD');
    cg.addColorStop(1, PALETTE.goldDeep);
    ctx.fillStyle = cg;
    ctx.fill();
    ctx.strokeStyle = rgba(PALETTE.gold, 0.9);
    ctx.lineWidth = 3;
    ctx.stroke();
    if (squash > 0.34) {
      ctx.fillStyle = '#5A4512';
      setFont(ctx, 22, 800, FONT_UI);
      ctx.textAlign = 'center';
      ctx.save();
      ctx.translate(coinX, coinY + 1);
      ctx.scale(Math.max(0.12, squash), 1);
      ctx.fillText(face, 0, 8);
      ctx.restore();
      ctx.textAlign = 'left';
    }
    setFont(ctx, 34, 700, FONT_UI);
    ctx.fillStyle = PALETTE.goldBright;
    ctx.fillText('Even granting 0.5% of alpha: roughly a coin flip.', 60, 380);
    ctx.restore();
  }
  ctx.restore();

  // UP-3 (review report) — the Principal presents the counterpoint: palm at
  // the card's near edge, laser bridging to the coin once it lands.
  dataSceneFigure(g, 2.1, {
    seed: 48,
    mood: 'calm',
    mode: 'present',
    focal: (si) => (si >= 2
      ? { x: x + w - 216, y: 368 }
      : { x: x - 6, y: 460 }),
  });
}
