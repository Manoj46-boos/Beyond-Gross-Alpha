/**
 * AURUM design system — "Midnight Ledger".
 * A private-bank cinematic look: deep navy (never pure black), champagne gold,
 * platinum type, glass panels, one warm key-light. Built for the After-Tax
 * Returns episode — deliberately unlike the ivory/teal K-Shaped identity.
 */

import { clamp01, easeOutCubic, hash01 } from './easing';

// ── FIX H2 (frame audit) — graphic ownership probe ───────────────────────────
// While the engine draws INTENTIONAL backdrops (dim veils, bar tracks/fills,
// impact rings) it sets GRAPHIC_PROBE.tag; the QA text harness (tools/
// render-frames.mjs) reads it per graphic draw, so text overlapping an
// UNTAGGED graphic (bare diamonds, dots, tiles, props) is a violation while
// text on a card/veil/track stays legal. Zero cost in the browser build.
export const GRAPHIC_PROBE = { tag: 'none' };
export function tagGraphic<T>(tag: string, fn: () => T): T {
  const prev = GRAPHIC_PROBE.tag;
  GRAPHIC_PROBE.tag = tag;
  try { return fn(); } finally { GRAPHIC_PROBE.tag = prev; }
}

// ── palette ──────────────────────────────────────────────────────────────────
export const PALETTE = {
  // the room (rich navy — never pure black)
  bg0: '#070B14',
  bg1: '#0B1120',
  bg2: '#101A30',
  bg3: '#16223A',
  horizon: '#0E1730',
  glowIndigo: '#2A4470',
  glowGold: '#8A6D1F',

  // gold family
  gold: '#D4AF37',
  goldBright: '#E9C766',
  goldDeep: '#9C7C1E',
  goldPale: '#F4E5BF',
  goldDim: '#6E5716',

  // platinum ink family
  ink: '#F2F5FA',
  inkSoft: '#B9C4D8',
  inkMuted: '#8494AE',
  inkFaint: '#5D6C85',
  inkGhost: '#3A4860',

  // data tones
  up: '#35C48D',
  upDeep: '#1E8A63',
  down: '#E5484D',
  downDeep: '#8F2E33',
  steel: '#7FA3D8',
  violet: '#9B8CFF',

  // materials
  glass: 'rgba(255,255,255,0.05)',
  glassStrong: 'rgba(255,255,255,0.085)',
  glassBorder: 'rgba(185,196,216,0.16)',
  glassBorderGold: 'rgba(212,175,55,0.30)',
  shadow: 'rgba(3,6,14,0.62)',
} as const;

export const FONT_DISPLAY = '"Playfair Display", Georgia, "Times New Roman", serif';
export const FONT_UI = '"Manrope", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

// ── layout law (1920×1080 design grid) ───────────────────────────────────────
export const M = {
  x: 120,
  top: 110,
  titleY: 176,
  horizonY: 0.72, // floor line (fraction of H)
  captionZoneTop: 812, // scene content stays above this
  captionY: 966,
  sourceY: 1030,
} as const;

export const W_REF = 1920;
export const H_REF = 1080;

// ── color utilities ──────────────────────────────────────────────────────────
// R0 (visual audit) — node-canvas parses e-notation alphas ("8.6e-18") as
// FULLY OPAQUE while Chromium parses them as transparent, so any alpha that
// underflows below ~1e-6 white-flashes the frame in the Kaggle/YouTube render
// but not in the studio preview (the verified S1 root cause). Snap tiny
// alphas to a literal 0 — "0" serializes as a plain decimal and parses
// identically in both renderers — and clamp the range. (Benchmark: one
// emitter, one law — no call site can ever re-introduce the class.)
export function rgba(hex: string, a: number): string {
  let aa: number;
  if (!Number.isFinite(a) || a < 1e-4) aa = 0;
  else aa = Math.min(1, a);
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${aa})`;
}
export function hexLerp(a: string, b: string, t: number): string {
  const pa = parseInt(a.replace('#', ''), 16);
  const pb = parseInt(b.replace('#', ''), 16);
  const ar = (pa >> 16) & 255, ag = (pa >> 8) & 255, ab = pa & 255;
  const br = (pb >> 16) & 255, bg = (pb >> 8) & 255, bb = pb & 255;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return `#${((r << 16) | (g << 8) | bl).toString(16).padStart(6, '0')}`;
}
export const mixHex = hexLerp;

// ── text ─────────────────────────────────────────────────────────────────────
export function setFont(ctx: CanvasRenderingContext2D, size: number, weight: number, family: string = FONT_UI): void {
  ctx.font = `${weight} ${size}px ${family}`;
}
export function fontStr(size: number, weight: number, family: string = FONT_UI): string {
  return `${weight} ${size}px ${family}`;
}

/** auto-fit a single line by shrinking; returns final size */
export function fitText(
  ctx: CanvasRenderingContext2D, text: string, x: number, y: number,
  maxW: number, size: number, weight: number, family = FONT_UI,
  fill: string = PALETTE.ink, floor = 30, letterSpacing = ''
): number {
  let s = size;
  setFont(ctx, s, weight, family);
  while (ctx.measureText(text).width > maxW && s > floor) {
    s -= 2;
    setFont(ctx, s, weight, family);
  }
  if (letterSpacing) (ctx as any).letterSpacing = letterSpacing;
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  if (letterSpacing) (ctx as any).letterSpacing = '0px';
  return s;
}

/** multi-line wrap; returns the lines */
export function wrapText(ctx: CanvasRenderingContext2D, text: string, maxW: number, size: number, weight: number, family = FONT_UI): string[] {
  setFont(ctx, size, weight, family);
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = test;
  }
  if (cur) lines.push(cur);
  return lines;
}

// ── primitives ───────────────────────────────────────────────────────────────
export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** soft ambient disc */
export function glowBlob(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(0.55, rgba(color, alpha * 0.4));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  // H2 — glow is room atmosphere, owned like the veil (text sits over it by design)
  tagGraphic('glow', () => ctx.fillRect(x - r, y - r, r * 2, r * 2));
}

/**
 * AURUM glass panel: navy glass fill, hairline border, gold top-edge option,
 * a long soft drop shadow and a faint inner sheen. The material every card,
 * statement and data plate sits on.
 */
export function glassCard(
  ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number,
  opts: { r?: number; alpha?: number; border?: string; goldEdge?: boolean; fill?: string; sheen?: boolean; shadow?: boolean } = {}
): void {
  const { r = 18, alpha = 1, border = PALETTE.glassBorder, goldEdge = false, fill = PALETTE.glass, sheen = true, shadow = true } = opts;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (shadow) {
    ctx.shadowColor = PALETTE.shadow;
    ctx.shadowBlur = 46;
    ctx.shadowOffsetY = 16;
    // S3 gate fix (audit) — glass cards are OWNED backdrops (the H2 law names
    // cards among the graphics that own their overlaps): text sitting on its
    // own card's glass is by design, not a collision.
    tagGraphic('card', () => {
      roundRect(ctx, x, y, w, h, r);
      ctx.fillStyle = fill;
      ctx.fill();
    });
    ctx.shadowColor = 'transparent';
  } else {
    roundRect(ctx, x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (sheen) {
    const sg = ctx.createLinearGradient(x, y, x + w * 0.6, y + h);
    sg.addColorStop(0, 'rgba(255,255,255,0.055)');
    sg.addColorStop(0.35, 'rgba(255,255,255,0.015)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    roundRect(ctx, x, y, w, h, r);
    ctx.fillStyle = sg;
    ctx.fill();
  }
  roundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, r);
  ctx.strokeStyle = border;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  if (goldEdge) {
    ctx.save();
    roundRect(ctx, x + 1, y + 1, w - 2, h - 2, r);
    ctx.clip();
    const eg = ctx.createLinearGradient(x, y, x + w, y);
    eg.addColorStop(0, rgba(PALETTE.gold, 0));
    eg.addColorStop(0.5, rgba(PALETTE.goldBright, 0.5));
    eg.addColorStop(1, rgba(PALETTE.gold, 0));
    ctx.fillStyle = eg;
    ctx.fillRect(x, y, w, 1.6);
    ctx.restore();
  }
  ctx.restore();
}

/** vertical gradient fill for bars/columns (steel→deep or gold) */
export function gradientFill(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, top: string, bottom: string, r = 6): void {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = g;
  ctx.fill();
}

/** gold text with a subtle vertical sheen (for hero numerals) */
export function goldFillText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, weight = 700, family = FONT_DISPLAY, align: CanvasTextAlign = 'left'): void {
  setFont(ctx, size, weight, family);
  ctx.textAlign = align;
  const g = ctx.createLinearGradient(0, y - size * 0.8, 0, y + size * 0.15);
  g.addColorStop(0, PALETTE.goldPale);
  g.addColorStop(0.45, PALETTE.goldBright);
  g.addColorStop(1, PALETTE.gold);
  ctx.fillStyle = g;
  ctx.fillText(text, x, y);
  ctx.textAlign = 'left';
}

/** thin horizontal gold rule that draws outward from a centre */
export function goldRule(ctx: CanvasRenderingContext2D, cx: number, y: number, w: number, grow: number, alpha = 1, weight = 2.4): void {
  const e = clamp01(grow);
  if (e <= 0.01) return;
  const hw = (w / 2) * easeOutCubic(e);
  const g = ctx.createLinearGradient(cx - hw, y, cx + hw, y);
  g.addColorStop(0, rgba(PALETTE.gold, 0));
  g.addColorStop(0.5, rgba(PALETTE.goldBright, alpha));
  g.addColorStop(1, rgba(PALETTE.gold, 0));
  ctx.fillStyle = g;
  ctx.fillRect(cx - hw, y, hw * 2, weight);
}

/** pill chip — used for kickers, tags and data labels */
export function chip(
  ctx: CanvasRenderingContext2D, text: string, x: number, y: number,
  opts: { size?: number; padX?: number; padY?: number; bg?: string; fg?: string; border?: string; weight?: number; dot?: string; gold?: boolean; alpha?: number; center?: boolean; maxW?: number } = {}
): number {
  const { size = 30, padX = 24, padY = 13, bg = 'rgba(255,255,255,0.055)', fg = PALETTE.inkSoft, border = PALETTE.glassBorder, weight = 600, dot = null as any, gold = false, alpha = 1, center = false, maxW = 0 } = opts;
  // AUDIT T-01 — fitText guard: a chip may never run past the frame edge
  // ("tax management — expensive to deliver, invisible when done" measured
  // ~770px and was guillotined at x=1920). With maxW set, the font shrinks
  // until the pill fits the budget; without it, behaviour is unchanged.
  let sz = size;
  setFont(ctx, sz, weight, FONT_UI);
  let tw = ctx.measureText(text).width;
  let w = tw + padX * 2 + (dot ? 30 : 0);
  if (maxW > 0) {
    while (w > maxW && sz > 14) {
      sz -= 1;
      setFont(ctx, sz, weight, FONT_UI);
      tw = ctx.measureText(text).width;
      w = tw + padX * 2 + (dot ? 30 : 0);
    }
  }
  const h = sz + padY * 2;
  const px = center ? x - w / 2 : x;
  ctx.save();
  ctx.globalAlpha = alpha;
  roundRect(ctx, px, y, w, h, h / 2);
  ctx.fillStyle = gold ? rgba(PALETTE.gold, 0.10) : bg;
  ctx.fill();
  ctx.strokeStyle = gold ? PALETTE.glassBorderGold : border;
  ctx.lineWidth = 1.1;
  ctx.stroke();
  if (dot) {
    ctx.beginPath();
    ctx.arc(px + padX + 7, y + h / 2, 6, 0, Math.PI * 2);
    ctx.fillStyle = dot;
    ctx.fill();
  }
  ctx.fillStyle = gold ? PALETTE.goldBright : fg;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, px + padX + (dot ? 30 : 0), y + h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
  ctx.restore();
  return w;
}

/** AUDIT R-02 — spotlight dim for self-managing components (statCard,
 *  barRow, lineChart, … set their own globalAlpha, so an inherited dim
 *  cannot reach them). Painting the room colour back over the element's
 *  bbox recedes it — the same device as the cold open's stage-2 dim.
 *  FIX F6 — the wash floors at 0.30 (was 0.52): dimmed bar values and
 *  sub-labels stay above the phone-contrast floor. NEVER lay this over a
 *  card's own value text — recede the card via its alpha instead. */
export function dimRect(
  ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, k = 1
): void {
  ctx.save();
  // FIX F1 (frame audit) — the old veil multiplied alpha toward BLACK
  // (rgba(5,8,15,0.30)): on the navy room the receded element read as
  // missing, not receded. The veil now shifts toward the ROOM HUE (bg2,
  // #101A30) at a matching strength — elements sink INTO the room and stay
  // visibly present, exactly the recede state the design calls for.
  ctx.fillStyle = rgba(PALETTE.bg2, 0.38 * Math.min(1, Math.max(0, k)));
  // H2 — the veil is an owned backdrop: text under it is intentional.
  tagGraphic('veil', () => ctx.fillRect(x, y, w, h));
  ctx.restore();
}

export function chipWidth(ctx: CanvasRenderingContext2D, text: string, size = 30, padX = 24, dot = false): number {
  setFont(ctx, size, 600, FONT_UI);
  return ctx.measureText(text).width + padX * 2 + (dot ? 30 : 0);
}

// ── U-01 (frame-review P2.1) — the ONE recede state ──────────────────────────
// Every "the narration is not talking about this right now" element recedes
// through exactly one of these values. No stacked veils: dimRect is reserved
// for BARE graphics (tracks, tiles) — never over text-bearing cards, which
// recede via their own alpha. Text inside a receded card draws at full alpha
// of its (already quiet) colour, so the phone contrast floor survives.
export const RECEDE = {
  // R-1 fix (visual audit) — the card floor rises 0.72 → 0.82: at 0.72 the
  // glass fills of 4-9% white computed below the phone contrast floor, so
  // receded context read as MISSING rather than quiet (eraBars' dimmed
  // columns, hierarchy's benchmark tiers, heartbeat's hidden $48B card).
  // Quiet must still be present — the viewer glances back at it.
  cardGlass: 0.82, // text-bearing cards / plates / legends
  cardText: 1.0,   // text drawn INSIDE a receded card
  graphic: 0.62,   // bare graphics with no text on them (0.5 → 0.62, same law)
} as const;

// ── U-02 (frame-review P2.4) — the contrast floor, as code ───────────────────
// WCAG-style relative luminance ratio; the QA harness flags any
// narration-critical text whose pair is below 3.0 (large-text floor).
export function relLumHex(hex: string): number {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16) / 255;
  const g = parseInt(h.slice(2, 4), 16) / 255;
  const b = parseInt(h.slice(4, 6), 16) / 255;
  const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
export function contrastRatio(a: string, b: string): number {
  const la = relLumHex(a), lb = relLumHex(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
/** The floor pair the audit measured at 2.6:1 — inkFaint on the navy room.
 *  Narration-critical text must use inkMuted (4.6:1) or brighter. */
export const CONTRAST_FLOOR = 3.0;
export const CONTRAST_FAIL_PAIR = { fg: PALETTE.inkFaint, bg: PALETTE.bg1 };

/** kicker — the small letterspaced gold label above headlines */
// review fix #63 — letterSpacing feature-detect: Firefox <125 silently ignores
// the property, collapsing the letterspaced kickers into unspaced text. When
// unsupported, kicker falls back to a manual per-character draw.
function letterSpacingSupported(ctx: CanvasRenderingContext2D): boolean {
  const anyCtx = ctx as any;
  try {
    anyCtx.letterSpacing = '4px';
    const ok = anyCtx.letterSpacing === '4px';
    anyCtx.letterSpacing = '0px';
    return ok;
  } catch {
    return false;
  }
}
function drawSpaced(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number): void {
  let cx = x;
  for (const ch of text) {
    ctx.fillText(ch, cx, y);
    cx += ctx.measureText(ch).width + spacing;
  }
}

export function kicker(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, alpha = 1, size = 28): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  setFont(ctx, size, 700, FONT_UI);
  ctx.fillStyle = PALETTE.gold;
  const spaced = letterSpacingSupported(ctx);
  if (spaced) {
    try { (ctx as any).letterSpacing = '6px'; } catch { /* not supported */ }
    ctx.fillText(text.toUpperCase(), x, y);
    try { (ctx as any).letterSpacing = '0px'; } catch { /* noop */ }
  } else {
    drawSpaced(ctx, text.toUpperCase(), x, y, 6);
  }
  ctx.restore();
}

// ── FIX G1 (frame audit) — the bottom device ─────────────────────────────────
/** R6 (visual audit) — the data-scene figure span (rig 2.1-2.35 silhouette +
 *  baton), measured. takeaway() clamps its left edge to this span so the
 *  bottom device can never start behind the presenter's suit (the S9
 *  "…ublished results" read). Scenes that move the figure pass their own
 *  clearOf instead. */
export const FIGURE_SPAN_PX = 560;
/** A gold rule with the beat's takeaway, anchored at the bottom band
 *  (baseline ≈ 740 — inside CAPTION_SAFE_TOP 786, clear of the caption pill).
 *  Eight scenes ended their content between y=600 and 700, leaving a 200-300px
 *  empty band above the caption zone; this device anchors the bottom third so
 *  the frame answers "what changed in the last 5 seconds?" to the last pixel. */
export function takeaway(
  ctx: CanvasRenderingContext2D, x: number, y: number, w: number,
  text: string, alpha: number, size = 28,
  opts: { clearOf?: number } = {}
): void {
  if (alpha <= 0.01) return;
  // R6 — the text and its rule start RIGHT of the figure span, never behind it
  const x0 = Math.max(x, opts.clearOf ?? 0);
  w -= x0 - x;
  ctx.save();
  setFont(ctx, size, 600, FONT_UI);
  const tw = Math.min(ctx.measureText(text).width, w);
  // the rule draws outward from the left edge as the line fades in
  goldRule(ctx, x0 + tw / 2, y + 18, tw * Math.min(1, alpha * 1.4), alpha, 0.85, 2.2);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = PALETTE.inkMuted;
  ctx.fillText(text, x0, y);
  ctx.restore();
}

/** serif scene headline (the AURUM editorial headline) */
export function headline(
  ctx: CanvasRenderingContext2D, text: string, x: number, y: number,
  maxW: number, size: number, alpha: number, color = PALETTE.ink, weight = 700, family = FONT_DISPLAY
): number {
  const lines = wrapText(ctx, text, maxW, size, weight, family);
  ctx.save();
  ctx.globalAlpha = alpha;
  setFont(ctx, size, weight, family);
  ctx.fillStyle = color;
  lines.forEach((ln, i) => ctx.fillText(ln, x, y + i * size * 1.18));
  ctx.restore();
  return lines.length;
}

/** diamond marker (progress bar / list bullets) */
export function diamond(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, fill: string): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = fill;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
}

// ── alpha helpers used everywhere ────────────────────────────────────────────
export const fadeIn = (t: number, dur = 420): number => clamp01(t / dur);
export const fadeOut = (t: number, end: number, dur = 420): number => clamp01((end - t) / dur);

/** deterministic seed per scene/beat */
export const seedOf = (key: string, extra = 0): number => Math.floor(hash01(key.length * 131 + extra * 17 + (key.charCodeAt(0) || 7)) * 1e6);

/** the brand α glyph (U1.4 → R8 v2) — ONE vector, defined once, used by the
 *  watermark, chapter cards and end screen. The audit found the old
 *  loop+tail build read as an ambiguous curl at the end screen's 104px size
 *  (S13), so the glyph is rebuilt as the actual letterform in three strokes:
 *  (1) a near-full circular bowl (draw-on 0..0.62);
 *  (2) a leg that enters over the bowl's top-right, dives through the bowl's
 *      right side and kicks out to the baseline (draw-on 0.62..1);
 *  (3) a short foot serif at the baseline (the calligraphic accent). */
export function drawAlphaGlyph(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string = PALETTE.gold, lineWidth = 7, grow = 1): void {
  // UP-7 (report) — glyph v3: the lens read is killed structurally, not by
  // nudging anchors. The bowl draws 300° (a real aperture), the leg starts ON
  // the crown, dives THROUGH the bowl and exits at its bottom-centre, and the
  // baseline foot serif is GONE — the horizontal stroke past the bowl was the
  // lens's handle. Verified at 104px (end screen) and 30px (watermark).
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const g = clamp01(grow);
  const cx = x + s * 0.32, cy = y - s * 0.34, r = s * 0.30;
  ctx.lineWidth = lineWidth;                                  // 1) the bowl
  ctx.beginPath();
  // F-14 review round 2 — the 291° bowl closed the right side and read as a
  // "D" behind the leg. The arc now ends at 55°, just past the leg's
  // crossing: the loop OPENS toward lower-right like a true α.
  ctx.ellipse(cx, cy, r, r * 0.94, 0, -Math.PI * 0.75,
              -Math.PI * 0.75 + (55 - (-135)) * Math.PI / 180 * Math.min(1, g / 0.6));
  ctx.stroke();
  if (g > 0.6) {                                              // 2) the leg —
    // U-16 (audit report Part 3 upgrade d) — glyph v4: the leg anchors to
    // PARAMETRIC ELLIPSE POINTS so it touches the bowl stroke exactly
    // where it starts (v3's (0.55r, −0.85r) start sat ~6% outside the
    // ellipse and the strokes separated at pause zoom). Stroke 3 adds the
    // right limb from the same crown point — the α's second descent.
    const q = clamp01((g - 0.6) / 0.4);
    const onBowl = (angDeg: number) => ({
      x: cx + r * Math.cos(angDeg * Math.PI / 180),
      y: cy + r * 0.94 * Math.sin(angDeg * Math.PI / 180),
    });
    const s1 = onBowl(-60);                                   // crown contact
    const ex = cx + r * 0.30, ey = y;                         // baseline exit
    ctx.beginPath();
    ctx.moveTo(s1.x, s1.y);
    ctx.quadraticCurveTo(s1.x + (ex - s1.x) * q * 0.6,
                         s1.y + (ey - s1.y) * q * 0.7,
                         s1.x + (ex - s1.x) * q, s1.y + (ey - s1.y) * q);
    ctx.stroke();
    const s3 = onBowl(-25);                                   // right limb root
    ctx.beginPath();
    ctx.moveTo(s3.x, s3.y);
    ctx.quadraticCurveTo(s3.x + r * 0.52 * q, s3.y - r * 0.08 * q,
                         s3.x + r * 0.36 * q, s3.y + r * 1.02 * q);
    ctx.stroke();                                             // 4) NO foot serif
  }
  ctx.restore();
}
