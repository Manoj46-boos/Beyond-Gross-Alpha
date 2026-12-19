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

// S9 (audit) — per-frame content-box registry: glassCard / panelTitle record
// their SCREEN rects each frame; director transforms them out of camera space
// and flags any card that sits under the caption pill (the harness fails on
// flags). This is the automated caption-pill contract (U5).
export interface ContentBox { x: number; y: number; w: number; h: number; }
export const FRAME_BOXES: ContentBox[] = [];
export function resetFrameBoxes(): void { FRAME_BOXES.length = 0; }
// BUG-1 fix — the ACTIVE canvas context, set once per frame by the director;
// recordBox maps rects through the live transform so panels drawn under
// translate/scale (coldOpen restage, secCase card, elm verdict) land in the
// registry at their TRUE design-space position instead of raw local coords.
let ACTIVE_CTX: CanvasRenderingContext2D | null = null;
export function setActiveCtx(ctx: CanvasRenderingContext2D | null): void { ACTIVE_CTX = ctx; }
export function recordBox(x: number, y: number, w: number, h: number): void {
  if (w <= 4 || h <= 4) return;
  let bx = x, by = y, bw = w, bh = h;
  const m = ACTIVE_CTX?.getTransform?.();
  if (m && (m.a !== 1 || m.b !== 0 || m.c !== 0 || m.d !== 1 || m.e !== 0 || m.f !== 0)) {
    const x0 = m.a * x + m.c * y + m.e, y0 = m.b * x + m.d * y + m.f;
    const x1 = m.a * (x + w) + m.c * (y + h) + m.e, y1 = m.b * (x + w) + m.d * (y + h) + m.f;
    bx = Math.min(x0, x1); by = Math.min(y0, y1);
    bw = Math.abs(x1 - x0); bh = Math.abs(y1 - y0);
  }
  FRAME_BOXES.push({ x: bx, y: by, w: bw, h: bh });
}
export function tagGraphic<T>(tag: string, fn: () => T): T {
  const prev = GRAPHIC_PROBE.tag;
  GRAPHIC_PROBE.tag = tag;
  try { return fn(); } finally { GRAPHIC_PROBE.tag = prev; }
}

// ── palette ──────────────────────────────────────────────────────────────────
export const PALETTE = {
  // the room (rich navy — never pure black)
  // [REVIEW FIX F-05/U3 — gate-driven second pass] the report's two-step
  // raise landed 30% of chart frames at 33-40 mean luma (floor 40, law 45);
  // the base carries another half step so chart scenes clear the floor
  // WITHOUT per-scene lists (the report's "raise the base, once" law).
  bg0: '#14243F',
  bg1: '#1A2E4F',
  bg2: '#213858',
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
// [REVIEW FIX F-03/U2 — ALPHA HYGIENE AT THE SOURCE] node-canvas (the Kaggle
// render path) parses e-notation and out-of-range alphas as fully opaque
// while Chromium clamps them invisible — the measured full-frame cream flash
// at t≈385s was a denormal sin() zero-crossing emitting alpha `5.9e-18`.
// Every alpha in the film now goes through this hygiene clamp: negative or
// sub-visible (|a| < 0.004) snaps to a literal 0, over-driven clamps to 1.
// The string never carries e-notation, on any renderer.
export function rgba(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  const aa = a !== a ? 0 : a < 0.004 ? 0 : a > 1 ? 1 : Math.round(a * 1000) / 1000;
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
  recordBox(x, y, w, h); // S9 — caption-pill contract registry
  const { r = 18, alpha = 1, border = PALETTE.glassBorder, goldEdge = false, fill = PALETTE.glass, sheen = true, shadow = true } = opts;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (shadow) {
    ctx.shadowColor = PALETTE.shadow;
    ctx.shadowBlur = 46;
    ctx.shadowOffsetY = 16;
    roundRect(ctx, x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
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
  // UP-V9 r2 (F-CP1/U-06) — display-size gold text joins the headline registry:
  // the camera guard then holds its LEFT and TOP margins at any zoom (the
  // fiveQuestions headline "Ask whoever manages your money." was clipped at
  // the frame edge during close phases because this path never registered).
  if (size >= 44) {
    const wG = ctx.measureText(text).width;
    const xG = align === 'center' ? x - wG / 2 : align === 'right' ? x - wG : x;
    HEADLINE_RECTS.cur.push({ x: Math.max(8, xG - 6), y: Math.max(8, y - size), w: wG + 12, h: size * 1.2 + 8 });
  }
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

/** kicker — the small letterspaced gold label above headlines */
export function kicker(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, alpha = 1, size = 28): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  setFont(ctx, size, 700, FONT_UI);
  // UP-V9 r2 (F-CP1/U-06) — kickers register as well: the t≈365s top clip cut
  // "ACT II · MECHANICS" mid-word because the camera guard never saw this rect.
  {
    try { (ctx as any).letterSpacing = '6px'; } catch { /* noop */ }
    const wK = ctx.measureText(text.toUpperCase()).width + text.length * 6;
    try { (ctx as any).letterSpacing = '0px'; } catch { /* noop */ }
    HEADLINE_RECTS.cur.push({ x: Math.max(8, x - 6), y: Math.max(8, y - size), w: wK + 12, h: size * 1.25 + 8 });
  }
  try { (ctx as any).letterSpacing = '6px'; } catch { /* not supported */ }
  ctx.fillStyle = PALETTE.goldBright; // [B5 fix] kickers move gold → goldBright: #D4AF37 at 26-28px on the navy room measured ≈4:1 (below the AA small-text bar the film otherwise respects); #E9C766 measures ≈7:1 — the label survives phone brightness (benchmark: all text readable on a phone)
  ctx.fillText(text.toUpperCase(), x, y);
  try { (ctx as any).letterSpacing = '0px'; } catch { /* noop */ }
  ctx.restore();
}

// ── FIX G1 (frame audit) — the bottom device ─────────────────────────────────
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
  // [REVIEW-HARNESS compat] main's scenes pass { clearOf: FIGURE_SPAN_PX } —
  // the takeaway starts right of the presenter's silhouette.
  if (opts.clearOf && x < opts.clearOf) {
    const shift = opts.clearOf - x;
    x = opts.clearOf;
    w = Math.max(240, w - shift);
  }
  ctx.save();
  setFont(ctx, size, 600, FONT_UI);
  const tw = Math.min(ctx.measureText(text).width, w);
  // the rule draws outward from the left edge as the line fades in
  goldRule(ctx, x + tw / 2, y + 18, tw * Math.min(1, alpha * 1.4), alpha, 0.85, 2.2);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = PALETTE.inkMuted;
  ctx.fillText(text, x, y);
  ctx.restore();
}

// UP-V9 (premium pack) — headline rect registry: every serif headline records
// its design-space rect each frame; the director's camera guard keeps the
// leftmost/topmost registered text inside the frame margin at any zoom. (The
// t≈365 "ACT II" top clip and the t≈1305 "Ask" left clip were this class.)
export const HEADLINE_RECTS = { prev: [] as ContentBox[], cur: [] as ContentBox[] };

/** serif scene headline (the AURUM editorial headline) */
export function headline(
  ctx: CanvasRenderingContext2D, text: string, x: number, y: number,
  maxW: number, size: number, alpha: number, color = PALETTE.ink, weight = 700, family = FONT_DISPLAY
): number {
  const lines = wrapText(ctx, text, maxW, size, weight, family);
  if (alpha > 0.3) {
    setFont(ctx, size, weight, family);
    const wMax = Math.max(...lines.map((ln) => ctx.measureText(ln).width));
    HEADLINE_RECTS.cur.push({ x: Math.max(8, x - 6), y: Math.max(8, y - size), w: wMax + 12, h: lines.length * size * 1.18 + 8 });
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  setFont(ctx, size, weight, family);
  ctx.fillStyle = color;
  lines.forEach((ln, i) => ctx.fillText(ln, x, y + i * size * 1.18));
  ctx.restore();
  return lines.length;
}

// [REVIEW-HARNESS compat] recede-state law constants referenced by main's
// scene files (values from the audit comments: "the law's floor is 0.82",
// receded graphics at 0.5) and the figure-span clearance constant.
export const RECEDE = { cardGlass: 0.82, graphic: 0.62 } as const; // MG-2 - dimmed values stay readable under the spotlight (was 0.5)

/** MG-3 - per-frame focal-device arbitration: when the director's spotlight
 *  owns the datum, data scenes suppress their own landing ring, so the frame
 *  carries ONE attention instruction instead of three competing ones. */
export const FOCAL_STATE = { spot: false };
export const FIGURE_SPAN_PX = 440;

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

/** the brand α glyph (U1.4) — ONE vector, defined once, used by the watermark,
 *  chapter cards and end screen. Two-stroke calligraphic construction:
 *  (1) a 300-degree ellipse loop with its opening at the upper right;
 *  (2) a TAPERING tail that dives through the loop's right side and kicks out
 *  to the baseline, with a small serif wedge at the entry. Replaces the three
 *  per-site parametric approximations (one of which read as 'Q'). */
export function drawAlphaGlyph(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string = PALETTE.gold, lineWidth = 7, grow = 1): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const g = clamp01(grow);
  const cx = x + s * 0.36;       // loop centre
  const cy = y - s * 0.44;       // loop centre above the baseline
  const rl = s * 0.335;          // loop radius
  // stroke 1 — the 300° ellipse loop (draw-on over the first 78% of grow)
  const sweep = (Math.PI * 2 * (300 / 360)) * Math.min(1, g / 0.78);
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rl, rl * 0.94, 0, -Math.PI * 0.615, -Math.PI * 0.615 + sweep);
  ctx.stroke();
  // stroke 2 — the tapering tail (last 22% of the draw-on)
  if (g > 0.78) {
    const q = clamp01((g - 0.78) / 0.22);
    const sx = cx + rl * 1.02, sy = cy - rl * 1.28;              // entry (top right)
    const mx = cx + rl * (0.05 + 0.42 * q), my = cy - rl * (0.27 - 1.05 * q);
    const ex = cx + rl * (1.02 + 1.16 * q), ey = cy + rl * (1.13 - 0.05 * q);
    // serif wedge at the entry — the calligraphic entry accent
    ctx.beginPath();
    ctx.moveTo(sx - lineWidth * 0.55, sy - lineWidth * 0.30);
    ctx.lineTo(sx + lineWidth * 0.75, sy + lineWidth * 0.18);
    ctx.lineTo(sx + lineWidth * 0.10, sy + lineWidth * 0.62);
    ctx.closePath();
    ctx.fill();
    // tapering tail: a thin filled crescent — wide at the entry, needle at the tip
    const steps = 14;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      // quadratic through (mx,my) from (sx,sy) to (ex,ey)
      const bxp = (1 - t) * (1 - t) * sx + 2 * (1 - t) * t * mx + t * t * ex;
      const byp = (1 - t) * (1 - t) * sy + 2 * (1 - t) * t * my + t * t * ey;
      const w = lineWidth * 0.42 * (1 - t) + lineWidth * 0.10;
      // normal of the curve direction
      const tx = 2 * (1 - t) * (mx - sx) + 2 * t * (ex - mx);
      const ty = 2 * (1 - t) * (my - sy) + 2 * t * (ey - my);
      const tl = Math.hypot(tx, ty) || 1;
      if (i === 0) ctx.moveTo(bxp - (-ty / tl) * w, byp - (tx / tl) * w);
      else ctx.lineTo(bxp - (-ty / tl) * w, byp - (tx / tl) * w);
    }
    for (let i = steps; i >= 0; i--) {
      const t = i / steps;
      const bxp = (1 - t) * (1 - t) * sx + 2 * (1 - t) * t * mx + t * t * ex;
      const byp = (1 - t) * (1 - t) * sy + 2 * (1 - t) * t * my + t * t * ey;
      const w = lineWidth * 0.42 * (1 - t) + lineWidth * 0.10;
      const tx = 2 * (1 - t) * (mx - sx) + 2 * t * (ex - mx);
      const ty = 2 * (1 - t) * (my - sy) + 2 * t * (ey - my);
      const tl = Math.hypot(tx, ty) || 1;
      ctx.lineTo(bxp + (-ty / tl) * w, byp + (tx / tl) * w);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
