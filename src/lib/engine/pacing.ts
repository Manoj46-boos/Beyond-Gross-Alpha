/**
 * UP-4 — the pacing contract (report §3.2 UP-4).
 * Every beat whose average time per sentence exceeds 2.5s carries a per-
 * sentence restage: the D17 hot-zone sweep marks the beat's content rect at
 * every sentence boundary, so no layout holds as a slideshow. The generic
 * sweep runs in director.ts for flagged beats; scenes with hand-wired
 * per-sentence devices (the RESTAGED set below) satisfy the law themselves.
 * tools/kaggle_render.py aborts when pacingGateV2 still lists beats.
 */
import { sentenceEdgeSweep, focusPing } from './fx';

/** Fallback content rect for beats that don't declare a closeup payoff
 * (the house-grid column the camera fallback already uses — K-01). */
export const RESTAGE_FALLBACK = { x: 140, y: 210, w: 1640, h: 620 } as const;

export interface RestageRect { x: number; y: number; w: number; h: number; }

/** The per-sentence hot-zone restage, v3 (R9/S11 — BGA visual audit): the
 *  420ms full-frame gold border flash is DELETED. On scenes without a
 *  declared closeup it bordered the WHOLE content column — a full-frame gold
 *  box strobing in on every sentence boundary (verified 1050s diDecay), the
 *  exact automated-explainer tell the premium tier is defined against. The
 *  felt event is now (a) the element-local sentenceEdgeSweep, (b) the focus
 *  ping, and (c) the "n / m" progress ticks; scenes that need a bigger
 *  per-sentence change declare an editMap (real recompositions, not strobes).
 *  (Benchmark: a felt change every 3-5s — through edits, not frame-wide
 *  flashes.) Pure function of (sentenceT, sentenceIdx). */
/** U5 (frame-quality audit) — the reusable three-stage recomposition driver.
 *  Maps the playing sentence onto 0|1|2 through the beat's declared editMap
 *  bands, so a long hold renders as three DIFFERENT compositions (which
 *  element is hot, which recedes, where the verdict sits) instead of one
 *  layout with a 140ms edge flick. Scenes pair this with real layout deltas.
 *  (Benchmark: a felt change every 3-8s — the working editing norm.) */
export function stage3(sentenceIdx: number | null | undefined, bands: [number, number]): 0 | 1 | 2 {
  const si = sentenceIdx ?? -1;
  if (si < 0) return 0;
  return si >= bands[1] ? 2 : si >= bands[0] ? 1 : 0;
}

export function restageHotZone(
  ctx: CanvasRenderingContext2D,
  bbox: RestageRect,
  sentenceT: number | null | undefined,
  opts: { ping?: boolean; sentenceIdx?: number; sentenceCount?: number } = {},
): void {
  // STRAY-LINE FIX (BGA frame review): scenes without a declared closeup
  // inherit RESTAGE_FALLBACK (bottom edge y=830), and the edge sweep then drew
  // a gold dash ACROSS THE FLOOR at shin height beside the figure — on the
  // render it reads as a stray pointer line (verified t≈575s/750s crops).
  // The swept rect is clamped above the floor band (H·0.72 = 777) and the
  // dash runs at half alpha so the mark never reads as a chart scratch.
  const FLOOR_TOP = 777;
  const rect: RestageRect = bbox.y + bbox.h > FLOOR_TOP
    ? { x: bbox.x, y: bbox.y, w: bbox.w, h: Math.max(80, FLOOR_TOP - bbox.y) }
    : bbox;
  sentenceEdgeSweep(ctx, rect, sentenceT);
  if (opts.ping && sentenceT != null && sentenceT >= 0 && sentenceT < 340) {
    focusPing(ctx, bbox.x + Math.min(140, bbox.w * 0.2), bbox.y + 12, sentenceT, Math.min(96, bbox.h * 0.4));
  }
  // (c) — progress ticks: one gold square per playing sentence, the rest
  // quiet — the "point n of m" read at phone size
  if (opts.sentenceIdx != null && opts.sentenceCount && opts.sentenceCount > 1) {
    const n = Math.min(opts.sentenceIdx + 1, opts.sentenceCount);
    ctx.save();
    ctx.globalAlpha = 0.85;
    for (let i = 0; i < opts.sentenceCount; i++) {
      ctx.fillStyle = i < n ? 'rgba(233,199,102,0.95)' : 'rgba(132,148,174,0.35)';
      ctx.fillRect(bbox.x + bbox.w - opts.sentenceCount * 14 + i * 14, bbox.y - 26, 8, 8);
    }
    ctx.restore();
  }
}
