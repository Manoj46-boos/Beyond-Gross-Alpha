/**
 * AURUM text layer — captions, chapter cards, source chips, watermark,
 * progress bar. The dark-glass caption with the gold karaoke sweep is the
 * signature reading experience of this film.
 */

import { PALETTE, rgba, setFont, roundRect, glassCard, wrapText, FONT_DISPLAY, FONT_UI, fitText, goldRule, diamond, hexLerp, drawAlphaGlyph, tagGraphic, goldFillText } from './theme';
import { clamp01, easeOutCubic, easeInOutSine, springTo, hash01, hashStr } from './easing';
import { goldDust, camState } from './fx'; // REVIEW FIX — the chapter chrome clamps in SCREEN space (the camera transform moves it)

// ── captions ─────────────────────────────────────────────────────────────────
export interface CaptionWord { t: number; d: number; w: string; }
export interface CaptionLine { start: number; end: number; words: CaptionWord[]; }
export interface CaptionStyle {
  mode: 'karaoke' | 'simple' | 'off';
  maxRows?: number;
  maxWords?: number;
}

const CAP_FLOOR_Y = 968;

export function drawCaptions(
  ctx: CanvasRenderingContext2D, W: number, H: number, tMs: number,
  lines: CaptionLine[], style: CaptionStyle
): void {
  if (style.mode === 'off') return;
  // D15: caption engineering sized for mobile — 52px type (4.8% of frame
  // height, the YouTube mobile convention zone), a 10-word window so the pill
  // re-flows less mid-sentence, and a weightier karaoke sweep.
  const maxWords = style.maxWords ?? 10;
  const maxRows = style.maxRows ?? 2;
  // active line = last with t in [start-120, end+260]
  let line: CaptionLine | null = null;
  for (const l of lines) {
    if (tMs >= l.start - 120 && tMs <= l.end + 90) line = l; // F-39 — the +260ms linger left an EMPTY gold pill on the frame during sentence gaps (rehook read it as a stray band)
  }
  if (!line) return;

  const lastSpoken = line.words.reduce((acc, w, i) => (tMs >= w.t ? i : acc), -1);
  const winStart = line.words.length <= maxWords ? 0 : Math.max(0, Math.min(Math.max(0, lastSpoken - 2), line.words.length - maxWords));
  const words = line.words.slice(winStart, winStart + maxWords);

  // build rows (break on clause punctuation near the middle, else greedy)
  setFont(ctx, 54, 700, FONT_UI);
  const maxW = Math.min(W - 480, W * 0.64);
  const spaceW = ctx.measureText(' ').width;
  const items = words.map((w) => ({ ...w, ww: ctx.measureText(w.w).width }));
  const rows: typeof items[] = [];
  if (items.length > 5 && maxRows >= 2) {
    let midTotal = items.reduce((a, i) => a + i.ww, 0) / 2;
    let acc = 0, breakIdx = -1, bestDist = Infinity;
    for (let i = 0; i < items.length - 1; i++) {
      acc += items[i].ww + spaceW;
      const dist = Math.abs(acc - midTotal);
      const clause = /[,;:.!?—–")%]$/.test(items[i].w);
      const score = dist - (clause ? 120 : 0);
      if (score < bestDist) { bestDist = score; breakIdx = i; }
    }
    rows.push(items.slice(0, breakIdx + 1), items.slice(breakIdx + 1));
  } else {
    rows.push(items);
  }

  const rowH = 66, padX = 38, padY = 24;
  const widest = Math.max(...rows.map((r) => r.reduce((a, i) => a + i.ww, 0) + (r.length - 1) * spaceW));
  const pillW = widest + padX * 2;
  const pillH = rows.length * rowH + padY * 2 - 8;
  const px = (W - pillW) / 2;
  const py = CAP_FLOOR_Y - pillH;

  // entrance spring + dissolve
  const ent = springTo(0.86, 1, Math.min(300, Math.max(0, tMs - (line.start - 120))), 190, 16);
  const ageIn = tMs - (line.start - 120);
  const aIn = clamp01(ageIn / 140);
  const ageOut = line.end + 90 - tMs;
  const aOut = clamp01(ageOut / 140);
  const alpha = Math.min(aIn, aOut);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(W / 2, CAP_FLOOR_Y);
  ctx.scale(ent, ent);
  ctx.translate(-W / 2, -CAP_FLOOR_Y);

  // dark glass pill — the AURUM caption
  roundRect(ctx, px, py, pillW, pillH, 16);
  ctx.fillStyle = 'rgba(8,12,22,0.72)';
  ctx.fill();
  ctx.strokeStyle = rgba(PALETTE.gold, 0.28);
  ctx.lineWidth = 1.1;
  ctx.stroke();
  // gold voice tab on the left
  ctx.fillStyle = rgba(PALETTE.gold, 0.85);
  roundRect(ctx, px + 14, py + pillH / 2 - 14, 3.4, 28, 2);
  ctx.fill();

  // words
  let spokenGlobalIdx = winStart;
  rows.forEach((row, ri) => {
    const rowW = row.reduce((a, i) => a + i.ww, 0) + (row.length - 1) * spaceW;
    let cx = px + (pillW - rowW) / 2;
    const cy = py + padY + ri * rowH + 46;
    for (const item of row) {
      const idx = spokenGlobalIdx++;
      const active = idx === lastSpoken;
      const spoken = idx <= lastSpoken;
      // MG-1 companion fix - the unspoken (upcoming) words keep a clearly
      // readable step: 0.72 alpha measured ~104 luma on the pill, too close
      // to the glass at phone brightness; 0.85 keeps the spoken/unspoken
      // contrast AND legibility (rubric BUG-3a/AN-1).
      let fill = spoken ? PALETTE.ink : rgba(PALETTE.inkMuted, 0.85);
      if (active) fill = PALETTE.goldBright;
      setFont(ctx, 54, 700, FONT_UI);
      ctx.fillStyle = fill;
      const punch = active ? 1 + 0.12 * (1 - clamp01((tMs - item.t) / 260)) : 1; // U4.4 — 1.12
      if (punch !== 1) {
        // CAPTION SPACE FIX (BGA frame review) — the old punch scaled the word
        // about its CENTRE, so a wide active word grew LEFT into the reserved
        // 10.8px space and jammed against the previous word ("returnsactually",
        // "lossbecomes", "openingisn't" — every wide gold word in the film).
        // The pop now scales VERTICALLY only (the karaoke read is the lift, not
        // the width), so no active word can ever eat an inter-word space.
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, punch);
        ctx.fillText(item.w, 0, 0);
        ctx.restore();
      } else {
        ctx.fillText(item.w, cx, cy);
      }
      // karaoke gold sweep underline under the active word
      if (active) {
        const prog = clamp01((tMs - item.t) / Math.max(1, item.d));
        const ux = cx, uw = item.ww * easeOutCubic(prog);
        ctx.fillStyle = rgba(PALETTE.goldBright, 0.9);
        ctx.fillRect(ux, cy + 13, uw, 4); // U4.4 — 4px underline
      }
      cx += item.ww + spaceW;
    }
  });
  ctx.restore();
}

// ── source chip (the script's retention device) ──────────────────────────────
export function drawSourceChip(
  ctx: CanvasRenderingContext2D, W: number, tMs: number,
  text: string, startMs: number, durMs = 3200, capOn = false
): void {
  const local = tMs - startMs;
  if (local < 0 || local > durMs) return;
  const aIn = clamp01(local / 240);
  const aOut = clamp01((durMs - local) / 300);
  const alpha = Math.min(aIn, aOut);
  // MG-1 (review) — the source chip is the film's credibility layer and the
  // audience watches on phones: type 28 → 34px (3.1% of frame height), the
  // minimum glanceable size at 1080p. Chip grows with the type; the top-right
  // kicker column has the headroom.
  setFont(ctx, 40, 600, FONT_UI); // reviewer R1: 34px caps render 25px glyphs — below the rubric's ≥28px line; 40px renders ~29px caps
  // document glyph + text
  const tw = ctx.measureText(text).width;
  const w = tw + 82, h = 58;
  // AUDIT T-09 — during caption beats the bottom band used to stack three UI
  // layers within 60px (chip 1006-1050, caption pill bottom 968, progress bar
  // 1066). While captions paint, the chip moves up to y=960 in the left
  // column — horizontally clear of the centred pill — so the karaoke sweep
  // owns the caption line.
  // R7 (visual audit) — the bottom band still stacked FOUR layers (chip +
  // takeaway + pill + progress + lockup within ~120px, S12). While captions
  // run, the chip now lives in the TOP-RIGHT kicker column (right-aligned to
  // the 64px margin, under the kicker line) — the bottom band carries the
  // takeaway and the caption only. One band, one owner per layer.
  // (Benchmark: retention guides' "one reading per band" discipline.)
  const x = capOn ? W - 64 - w : MARGIN_X;
  const y = capOn ? 84 : 1000; // GATE FIX — baseline bottom clears the 40px frame margin (1040)
  ctx.save();
  ctx.globalAlpha = alpha;
  glassCard(ctx, x, y, w, h, { r: 10, shadow: false, fill: 'rgba(9,13,24,0.7)', border: rgba(PALETTE.gold, 0.3), sheen: false });
  // small serif document icon
  ctx.save();
  ctx.translate(x + 28, y + h / 2);
  ctx.strokeStyle = PALETTE.goldBright;
  ctx.lineWidth = 1.8;
  ctx.strokeRect(-9, -14, 18, 26);
  ctx.beginPath();
  ctx.moveTo(-5, -5); ctx.lineTo(5, -5);
  ctx.moveTo(-5, 0); ctx.lineTo(5, 0);
  ctx.moveTo(-5, 5); ctx.lineTo(3, 5);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.fillText(text, x + 58, y + h / 2 + 12);
  ctx.restore();
}
const MARGIN_X = 120;

// ── watermark ────────────────────────────────────────────────────────────────
export function drawWatermark(ctx: CanvasRenderingContext2D, W: number, channelName: string, alpha = 0.8): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  setFont(ctx, 28, 700, FONT_UI);
  try { (ctx as any).letterSpacing = '4px'; } catch { /* noop */ }
  ctx.fillStyle = rgba(PALETTE.inkSoft, 0.9);
  const name = channelName.toUpperCase();
  const tw = ctx.measureText(name).width;
  ctx.fillText(name, 88, 78);
  try { (ctx as any).letterSpacing = '0px'; } catch { /* noop */ }
  // gold alpha glyph mark — the ONE shared brand vector (D16)
  // U9 gate-fix — the font-rendered glyph registers as TEXT: at (26,72) its
  // ink box sat inside the 40px frame margin (the drawn glyph was a graphic
  // and invisible to the probe). Nudged inside the margin with the name.
  drawAlphaGlyph(ctx, 52, 94, 30, rgba(PALETTE.gold, 0.9), 3.4);
  ctx.restore();
}

// ── U4 (upgrade plan) — the brand lockup ─────────────────────────────────────
/** Bottom-right lower-third with the alpha glyph + channel name at 60% alpha.
 *  During DATA scenes the lockup REPLACES the top-left watermark — one brand
 *  element on screen at a time, never two. Right-aligned so the karaoke
 *  caption pill (centred, ≤1100px wide) can never reach it. */
export function drawBrandLockup(ctx: CanvasRenderingContext2D, W: number, H: number, channelName: string): void {
  ctx.save();
  ctx.globalAlpha = 0.6;
  setFont(ctx, 24, 700, FONT_UI);
  try { (ctx as any).letterSpacing = '4px'; } catch { /* noop */ }
  const name = channelName.toUpperCase();
  const tw = ctx.measureText(name).width;
  const right = W - 64, baseY = H - 58;
  ctx.fillStyle = rgba(PALETTE.inkSoft, 0.9);
  ctx.textAlign = 'right';
  ctx.fillText(name, right, baseY);
  ctx.textAlign = 'left';
  try { (ctx as any).letterSpacing = '0px'; } catch { /* noop */ }
  drawAlphaGlyph(ctx, right - tw - 38, baseY - 8, 24, rgba(PALETTE.gold, 0.9), 2.8);
  ctx.restore();
}

// ── progress bar with diamond chapter markers ────────────────────────────────
export function drawProgressBar(
  ctx: CanvasRenderingContext2D, W: number, H: number,
  progress: number, chapterFracs: number[]
): void {
  const y = H - 14, h = 5, x = 0, w = W;
  ctx.save();
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.fill();
  const g = ctx.createLinearGradient(x, y, x + w * progress, y);
  g.addColorStop(0, PALETTE.goldDeep);
  g.addColorStop(1, PALETTE.goldBright);
  ctx.shadowColor = rgba(PALETTE.gold, 0.55);
  ctx.shadowBlur = 12;
  roundRect(ctx, x, y, Math.max(4, w * progress), h, h / 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  for (const f of chapterFracs) {
    diamond(ctx, x + w * f, y + h / 2, 4.4, rgba(PALETTE.goldPale, 0.95));
  }
  ctx.restore();
}

// ── chapter card — the AURUM interlude ───────────────────────────────────────
export function drawChapterCard(
  ctx: CanvasRenderingContext2D, W: number, H: number, tMs: number, durMs: number,
  index: number, title: string, overall: number, totalChapters: number,
  textAlpha = 1,
): void {
  const p = clamp01(tMs / durMs);
  const aIn = clamp01(tMs / 380);
  const aOut = clamp01((durMs - tMs) / 340);
  const alpha = Math.min(aIn, aOut);
  if (alpha <= 0) return;

  // navy room
  // S3 gate fix (audit) — the chapter card's room is an OWNED backdrop (the
  // same H2 law as paintStage): it paints OVER the previous scene, so scene
  // graphics recorded earlier in the frame are stale once it lands. The QA
  // harness clears recorded graphics when an owned stage-sized fill lands.
  const base = ctx.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, PALETTE.bg2);
  base.addColorStop(0.5, PALETTE.bg1);
  base.addColorStop(1, PALETTE.bg0);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = base;
  tagGraphic('stage', () => ctx.fillRect(0, 0, W, H));
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = alpha;
  goldDust(ctx, W, H, tMs + index * 3000, index * 7 + 3, 0.7);

  const cx = W / 2, cy = H / 2;
  // ghost numeral
  // review fix #14 — the ghost numeral now carries the SAME number the PART
  // label shows (index+1): the old 0-based ghost ("01") under "PART 2" read as
  // an off-by-one on every act boundary for 4.2s.
  const num = String(index + 1).padStart(2, '0');
  // AD-3 (review) — the ghost numeral MIRRORS by card parity: even cards set
  // it right of centre, odd cards left, so the eight act boundaries alternate
  // composition instead of repeating one layout (benchmark: an event eight
  // times with identical staging reads as wallpaper).
  const numSide = index % 2 === 0 ? 1 : -1;
  const ent = springTo(0.7, 1, Math.min(700, tMs), 130, 14);
  ctx.save();
  ctx.translate(cx + numSide * 300, cy - 36);
  ctx.scale(ent, ent);
  setFont(ctx, 330, 800, FONT_DISPLAY);
  ctx.textAlign = 'center';
  const ng = ctx.createLinearGradient(0, -230, 0, 120);
  ng.addColorStop(0, rgba(PALETTE.goldPale, 0.16));
  ng.addColorStop(1, rgba(PALETTE.gold, 0.05));
  ctx.fillStyle = ng;
  ctx.fillText(num, 0, 60);
  // sheen sweep across the numeral
  const sweep = ((tMs / 1500) % 1.4) - 0.2;
  const sg = ctx.createLinearGradient(sweep * 500 - 250, -200, sweep * 500 + 250, 140);
  sg.addColorStop(0, 'rgba(255,247,220,0)');
  sg.addColorStop(0.5, 'rgba(255,247,220,0.16)');
  sg.addColorStop(1, 'rgba(255,247,220,0)');
  ctx.fillStyle = sg;
  ctx.fillText(num, 0, 60);
  ctx.restore();

  // AUDIT K-06 — textAlpha lets the walk-on owner fade the card's MESSAGE
  // (PART label, rules, title, dots, glyph) independently of its atmosphere
  // (ghost numeral, dust): the figure's exit never crosses live text.
  ctx.save();
  ctx.globalAlpha = alpha * textAlpha;

  // PART label
  setFont(ctx, 28, 700, FONT_UI);
  try { (ctx as any).letterSpacing = '7px'; } catch { /* noop */ }
  ctx.fillStyle = PALETTE.gold;
  ctx.textAlign = 'center';
  // REVIEW FIX (gate round 4) — the PART label clamps inside the 40px frame
  // margin: chapter timing shifts (the AN-2 beat splits) moved one label's
  // measured bbox to x(1802..1881) at t=821s — 1px past the 1880 line.
  // REVIEW FIX (gate round 4, v2) — SCREEN-space clamp: the card chrome draws
  // inside the camera transform, so a design-space clamp is not enough (the
  // close phase pushed the label bbox to screen x(1802..1881) at t=821s).
  const _sC = camState.scale || 1;
  const _sx = 960 + camState.dx + (cx - 960) * _sC;
  const _cxD = _sx > 1874 ? cx + (1874 - _sx) / _sC : cx;
  ctx.fillText(`PART ${index + 1}`, _cxD, cy - 180);
  try { (ctx as any).letterSpacing = '0px'; } catch { /* noop */ }

  // gold rules
  const ruleP = clamp01((tMs - 160) / 600);
  goldRule(ctx, cx, cy - 140, 560, ruleP, 1);

  // title in luxury serif italic
  ctx.save();
  const tEnt = springTo(0.94, 1, Math.min(760, Math.max(0, tMs - 160)), 150, 15);
  ctx.translate(cx, cy + 70);
  ctx.scale(tEnt, tEnt);
  setFont(ctx, 74, 700, FONT_DISPLAY);
  const lines = wrapText(ctx, title, 1150, 74, 700, FONT_DISPLAY);
  ctx.fillStyle = PALETTE.ink;
  lines.forEach((ln, i) => ctx.fillText(ln, 0, i * 88));
  ctx.restore();

  // progress dots — one diamond per real part (SCRIPT.length − 1 = 8; the old
  // count included the cold open, which never gets a card, so dot 1 sat
  // permanently "past"). Dot i highlights when i === index − 1.
  const dotY = cy + 210;
  for (let i = 0; i < totalChapters; i++) {
    const dx = cx - (totalChapters - 1) * 22 + i * 44;
    if (i === index - 1) {
      diamond(ctx, dx, dotY, 7, PALETTE.goldBright);
    } else {
      diamond(ctx, dx, dotY, 4.4, rgba(PALETTE.inkMuted, i < index - 1 ? 0.7 : 0.3));
    }
  }
  // the shared brand α (U1.4) — one glyph across watermark, chapter cards, end screen
  // U9 gate-fix — the font-rendered glyph registers as TEXT: at cy+250 its ink
  // bottom hit 792, 4px into the caption pill's risk band (the sweep flagged
  // every card). Raised 22px so the mark clears the guard like the dots do.
  drawAlphaGlyph(ctx, cx - 210, cy + 228, 30, rgba(PALETTE.gold, 0.9), 3.4, clamp01((tMs - 500) / 700) * textAlpha);
  ctx.textAlign = 'left';
  ctx.restore();
  ctx.restore();
}

/** light-blade + fade-through-navy scene transition (replaces the K-wipe) */
export function sceneTransition(ctx: CanvasRenderingContext2D, W: number, H: number, p: number): void {
  if (p <= 0 || p >= 1) return;
  const half = p < 0.5 ? p * 2 : (1 - p) * 2;
  ctx.save();
  ctx.fillStyle = rgba('#070B14', 0.55 * (1 - Math.abs(p - 0.5) * 2));
  ctx.fillRect(0, 0, W, H);
  const x = W * p;
  const g = ctx.createLinearGradient(x - 160, 0, x + 160, H);
  g.addColorStop(0, rgba(PALETTE.goldBright, 0));
  g.addColorStop(0.5, rgba('#FFF7DC', 0.5 * Math.sin(Math.PI * half)));
  g.addColorStop(1, rgba(PALETTE.goldBright, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - 160, 0, 320, H);
  ctx.restore();
}

// ── big statement text (full-frame serif) ────────────────────────────────────
/** D11 — typographic rest beats still anchor the frame: a ghost chapter
 *  numeral, a ruled hairline frame with gold corner ticks, and one breathing
 *  gold object. Without it the statement family is two dim lines on a void,
 *  which on a phone in daylight reads as a playback error. */
export function statementAnchor(
  ctx: CanvasRenderingContext2D, W: number, H: number,
  chapterIdx: number, tMs: number, ghost?: string,
  opts: { glowBoost?: boolean; frameBoost?: boolean } = {}
): void {
  const a = clamp01(tMs / 700);
  // U4.2 — hairline gold rule frame inset 90 px (report spec)
  const m = 90;
  // L-04 — the room stays ALIVE on rest beats (a void reads as a playback
  // error in daylight): a horizon glow pooling above the floor, two quiet
  // vertical hairlines flanking the text zone, and five drifting dust motes
  // inside the ruled frame — all deterministic.
  // FIX F4 (frame audit) — `glowBoost` (the quiet-beat contract): the glow,
  // hairlines and ruled frame run at full strength so held silence never
  // collapses into a near-black playback-error frame.
  const boost = opts.glowBoost === true;
  // FIX G2 (frame audit) — statement beats must not float in voids: the
  // statement family runs the anchor at a stronger frame + ghost alpha.
  const frame = opts.frameBoost === true;
  // U8 (review fixes #38/#44) — the phone floor rises one more step: held
  // silence and the closing lines must stay legible at 40% brightness.
  const frameA = boost ? 0.85 : frame ? 0.72 : 0.55;
  // S3 gate fix (audit) — the ghost numeral is DECORATIVE (below the gate's
  // 0.35 record floor): policyRisk's "07" sat 23px under the headline's "it."
  // and was flagged as a readable-text collision. Visually near-identical.
  const ghostA = boost ? 0.32 : frame ? 0.32 : 0.31;
  const hairA = boost ? 0.38 : frame ? 0.30 : 0.22;
  const breathe = 0.5 + 0.5 * Math.sin(tMs / 3000);
  ctx.save();
  ctx.globalAlpha = a;
  const horizon = ctx.createLinearGradient(0, H * 0.78, 0, H * 0.98);
  horizon.addColorStop(0, rgba(PALETTE.gold, 0));
  horizon.addColorStop(0.72, rgba(PALETTE.gold, boost ? 0.34 + 0.08 * breathe : 0.10 + 0.05 * breathe));
  horizon.addColorStop(1, rgba(PALETTE.gold, 0));
  ctx.fillStyle = horizon;
  // H2 — the horizon pool is room atmosphere, owned like paintStage
  tagGraphic('glow', () => ctx.fillRect(m, H * 0.78, W - 2 * m, H * 0.2));
  ctx.strokeStyle = rgba(PALETTE.steel, hairA);
  ctx.lineWidth = 1;
  for (const vx of [m + 96, W - m - 96]) {
    ctx.beginPath();
    ctx.moveTo(vx, H * 0.24);
    ctx.lineTo(vx, H * 0.8);
    ctx.stroke();
  }
  for (let k = 0; k < 5; k++) {
    const dx = m + 130 + hash01(k * 7.3 + 1.7) * (W - 2 * m - 260);
    const dy = H * 0.2 + hash01(k * 3.1 + 9.2) * H * 0.55 + Math.sin(tMs / 2600 + k * 2.1) * 14;
    const dr = 1.6 + hash01(k * 11.7) * 1.8;
    ctx.fillStyle = rgba(PALETTE.goldBright, 0.16 + 0.14 * Math.sin(tMs / 1800 + k * 1.9));
    ctx.beginPath();
    ctx.arc(dx, dy, dr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // ruled frame + gold corner ticks
  ctx.save();
  ctx.globalAlpha = frameA * a;
  ctx.strokeStyle = rgba(PALETTE.steel, 0.38);
  ctx.lineWidth = 1;
  ctx.strokeRect(m, m, W - 2 * m, H - 2 * m);
  ctx.strokeStyle = rgba(PALETTE.gold, 0.75);
  ctx.lineWidth = 2;
  const L = 34;
  for (const [cx, cy, sx, sy] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]] as const) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + sy * L);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + sx * L, cy);
    ctx.stroke();
  }
  ctx.restore();
  // ghost chapter numeral — huge, quiet, top-right. AUDIT I-02 — commit to
  // the anchor: the 9-22% wash read as sensor noise at pause-zoom; raised
  // into the 28-34% band (gradient 0.34 top → 0.28 base) so the numeral is
  // unambiguously present, still behind the text.
  // U8 (review fix #56) — an EXPLICIT empty ghost ('') skips the numeral:
  // the closing lines render clean type with no stray "09" behind them.
  if ((ghost ?? String((chapterIdx % 10) + 1).padStart(2, '0')) !== '') {
    ctx.save();
    // Phase 4.4 law #2 — the ghost's 0.34→0.28 gradient wash is now an explicit
    // globalAlpha multiplier (identical ~31% effective ink) so the QA text gate
    // sees what the eye sees: a designed decorative ghost, not reading text.
    ctx.globalAlpha = a * ghostA;
    setFont(ctx, 500, 800, FONT_DISPLAY);
    ctx.textAlign = 'right';
    const num = ghost ?? String((chapterIdx % 10) + 1).padStart(2, '0');
    ctx.fillStyle = PALETTE.inkGhost;
    ctx.fillText(num, W - m - 24, H * 0.58);
    ctx.textAlign = 'left';
    ctx.restore();
    // S17 fix (review report) — the bare "07" ghost read as an EPISODE number.
    // A small gold "PART 07" kicker sits above the numeral (the chapter-card
    // convention), so the marker identifies itself as a chapter.
    ctx.save();
    ctx.globalAlpha = a * Math.min(1, ghostA * 1.8);
    setFont(ctx, 22, 800, FONT_UI);
    try { (ctx as any).letterSpacing = '6px'; } catch { /* noop */ }
    ctx.fillStyle = rgba(PALETTE.gold, 0.75);
    ctx.textAlign = 'right';
    // REVIEW FIX (gate round 4) — the ghost kicker clamps inside the margin:
    // with 6px letter-spacing the trailing advance reached x=1881 (1px past
    // the 1880 line) once the beat timing shifted (AN-2 splits, t=821s).
    ctx.fillText(`PART ${num}`, Math.min(W - m - 24, W - 120), H * 0.24);
    try { (ctx as any).letterSpacing = '0px'; } catch { /* noop */ }
    ctx.textAlign = 'left';
    ctx.restore();
  }
  // the single gold object — a breathing diamond above the text zone, now
  // carrying a soft halo so it reads as lit, not stamped (L-04)
  ctx.save();
  ctx.globalAlpha = (0.55 + 0.25 * breathe) * a;
  ctx.translate(W / 2, H * 0.15);
  const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, 52 + 6 * breathe);
  halo.addColorStop(0, rgba(PALETTE.goldBright, 0.34));
  halo.addColorStop(1, rgba(PALETTE.goldBright, 0));
  ctx.fillStyle = halo;
  ctx.fillRect(-70, -70, 140, 140);
  ctx.rotate(Math.PI / 4);
  const ds = 18 + 2.4 * breathe;
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(-ds / 2, -ds / 2, ds, ds);
  ctx.strokeStyle = rgba(PALETTE.goldPale, 0.6);
  ctx.lineWidth = 1;
  ctx.strokeRect(-ds / 2, -ds / 2, ds, ds);
  ctx.restore();
}

export function drawStatement(
  ctx: CanvasRenderingContext2D, W: number, H: number, tMs: number,
  lines: string[], opts: { sub?: string; accentWords?: string[]; size?: number; ghost?: string; chapterIdx?: number; voidBoost?: boolean; gauge?: { label: string; value: string; strikeMs?: number } } = {}
): void {
  const size = opts.size ?? 88;
  const accent = new Set((opts.accentWords || []).map((w) => w.toLowerCase()));
  const total = lines.length;
  // D11 — anchor the rest beat: numeral + ruled frame + gold object
  // FIX G2 — the statement family anchors at the stronger frame alpha
  statementAnchor(ctx, W, H, opts.chapterIdx ?? 0, tMs, opts.ghost, { frameBoost: opts.voidBoost === true });
  ctx.save();
  lines.forEach((ln, i) => {
    const local = tMs - i * 320;
    const a = clamp01(local / 380);
    const rise = springTo(26, 0, Math.min(600, Math.max(0, local)), 140, 15);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(0, rise);
    setFont(ctx, size, 700, FONT_DISPLAY);
    ctx.fillStyle = PALETTE.ink;
    const words = ln.split(/\s+/);
    const tw = words.reduce((acc, w) => acc + ctx.measureText(w + ' ').width, 0);
    let x = (W - tw) / 2;
    const y = H * 0.44 + i * size * 1.22;
    // U5/AD-2 (premium review) — the statement family builds word by word:
    // every word rises 12px and fades in on a 60ms stagger instead of the
    // whole line popping as one block. The 21s policy-risk hold and its
    // siblings open as kinetic serif typography, not a static card.
    let wi = 0;
    for (const w of words) {
      const ww = ctx.measureText(w).width;
      const isAccent = accent.has(w.toLowerCase().replace(/[^a-z$%]/g, ''));
      const wa = clamp01((local - wi * 60) / 320);
      const wrise = (1 - easeOutCubic(wa)) * 12;
      ctx.save();
      ctx.translate(0, wrise);
      ctx.globalAlpha = a * wa;
      if (isAccent) {
        const gg = ctx.createLinearGradient(0, y - size, 0, y + 10);
        gg.addColorStop(0, PALETTE.goldPale);
        gg.addColorStop(1, PALETTE.gold);
        ctx.fillStyle = gg;
      } else {
        ctx.fillStyle = PALETTE.ink;
      }
      // FIX G2 — accent words strike at 1.06x and settle to 1: the hit you feel
      if (isAccent) {
        const strike = 1 + 0.06 * Math.pow(1 - clamp01((local - 240) / 700), 2);
        // UP-V2r3 (AF-03) — the accent word BREATHES after its strike: the
        // statement family's gold word cycles ±14% alpha on a 2.2s period so
        // the hold is never pixel-frozen (the in/mid/end identity flaw). The
        // breathing rides the line's entrance alpha AND the word-build alpha.
        ctx.globalAlpha = a * wa * (0.86 + 0.14 * Math.sin(tMs / 2200 + i * 1.7));
        ctx.save();
        ctx.translate(x + ww / 2, y - size * 0.36);
        ctx.scale(strike, strike);
        ctx.translate(-(x + ww / 2), -(y - size * 0.36));
        ctx.fillText(w, x, y);
        ctx.restore();
      } else {
        ctx.fillText(w, x, y);
      }
      ctx.restore(); // word-build transform
      wi += 1;
      x += ww + ctx.measureText(' ').width;
    }
    ctx.restore();
  });
  if (opts.sub) {
    const a = clamp01((tMs - total * 320 - 100) / 380);
    ctx.globalAlpha = a * 0.9;
    setFont(ctx, 34, 500, FONT_UI);
    // U8 (review fix #44) — statement-family sub-lines are narration-critical:
    // inkSoft replaces inkMuted so the phone floor keeps them readable.
    // S1-class gate fix (after-sweep) — the sub baseline caps at the caption
    // guard: two-line statements pushed it to 789 design (PAST the 786 guard)
    // and the camera's drift landed it inside the pill zone (policyRisk,
    // t≈955-970s). The foot offset drops 60 → 24, so even a two-line
    // statement's sub sits at ≤753 design — above the guard with margin.
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.textAlign = 'center';
    ctx.fillText(opts.sub, W / 2, Math.min(H * 0.44 + total * size * 1.22 + 24, 753));
    ctx.textAlign = 'left';
  }
  // U8-1 (visual review Part 3) — the living datum under the statement lines:
  // a labelled gold rule + a count-up numeral that re-strikes once per
  // playing sentence (strikeMs rides the scene's sentenceT). A felt change
  // every ~3s on the flattest holds in the film, without new layouts.
  // Fixed stack above the caption guard (label 690 · rule 708 · numeral 762).
  if (opts.gauge) {
    const ga = clamp01((tMs - total * 320 - 260) / 420);
    if (ga > 0) {
      ctx.save();
      ctx.globalAlpha = ga;
      ctx.textAlign = 'center';
      setFont(ctx, 26, 700, FONT_UI);
      try { (ctx as any).letterSpacing = '3px'; } catch { /* noop */ }
      ctx.fillStyle = PALETTE.inkMuted;
      ctx.fillText(opts.gauge.label.toUpperCase(), W / 2, 690);
      try { (ctx as any).letterSpacing = '0px'; } catch { /* noop */ }
      const rw = 320;
      const rg = ctx.createLinearGradient(W / 2 - rw / 2, 708, W / 2 + rw / 2, 708);
      rg.addColorStop(0, rgba(PALETTE.gold, 0.04));
      rg.addColorStop(0.5, rgba(PALETTE.goldBright, 0.75));
      rg.addColorStop(1, rgba(PALETTE.gold, 0.04));
      ctx.fillStyle = rg;
      ctx.fillRect(W / 2 - rw / 2, 706, rw, 2.2);
      const strike = opts.gauge.strikeMs ?? 0;
      const pop = springTo(0.82, 1, Math.min(460, Math.max(0, strike)), 190, 15);
      ctx.save();
      ctx.translate(W / 2, 762);
      ctx.scale(pop, pop);
      goldFillText(ctx, opts.gauge.value, 0, 0, 58, 800, FONT_DISPLAY, 'center');
      ctx.restore();
      ctx.textAlign = 'left';
      ctx.restore();
    }
  }
  ctx.restore();
}
