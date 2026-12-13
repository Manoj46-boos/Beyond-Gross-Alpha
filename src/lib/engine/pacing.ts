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
import { tagGraphic } from './theme';

/** Fallback content rect for beats that don't declare a closeup payoff
 * (the house-grid column the camera fallback already uses — K-01). */
export const RESTAGE_FALLBACK = { x: 140, y: 210, w: 1640, h: 620 } as const;

export interface RestageRect { x: number; y: number; w: number; h: number; }

/** The per-sentence hot-zone restage, v2 (S4/U4 — BGA visual audit): the
 *  140ms dash alone was an order of magnitude below the perception threshold
 *  the repo's own review set (the 2% zoom was already ruled invisible). The
 *  restage now fires a THREE-part felt event at every sentence boundary:
 *  (a) the sentenceEdgeSweep, (b) a 420ms triple-weight border flash, and
 *  (c) "n / m" progress ticks at the rect's top-right — a felt layout event
 *  per sentence on every long beat. (Benchmark: a felt change every 3-5s is
 *  the retention-editing norm; the repo's own 8s law is the hard floor.)
 *  Pure function of (sentenceT, sentenceIdx). */
export function restageHotZone(
  ctx: CanvasRenderingContext2D,
  bbox: RestageRect,
  sentenceT: number | null | undefined,
  opts: { ping?: boolean; sentenceIdx?: number; sentenceCount?: number } = {},
): void {
  sentenceEdgeSweep(ctx, bbox, sentenceT);
  if (opts.ping && sentenceT != null && sentenceT >= 0 && sentenceT < 340) {
    focusPing(ctx, bbox.x + Math.min(140, bbox.w * 0.2), bbox.y + 12, sentenceT, Math.min(96, bbox.h * 0.4));
  }
  // (b) — the boundary flash: a 3.5px gold frame around the hot zone that
  // fades over 420ms from the sentence onset. OWNED device (the same class
  // as impact rings — H2): untagged, the flash rect flagged against the
  // scene's own slide labels (pitchDeck t=990s in the QA gate).
  if (sentenceT != null && sentenceT < 420) {
    const p = sentenceT / 420;
    ctx.save();
    ctx.globalAlpha = 0.5 * (1 - p);
    ctx.strokeStyle = '#E9C766';
    ctx.lineWidth = 3.5;
    tagGraphic('ring', () => ctx.strokeRect(bbox.x - 8, bbox.y - 8, bbox.w + 16, bbox.h + 16));
    ctx.restore();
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
