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

/** The per-sentence hot-zone restage: a 140ms pale-gold dash around the named
 * rect at every sentence boundary (sentenceEdgeSweep), optionally a focus
 * ping at the rect's top edge. Pure function of (sentenceT). */
export function restageHotZone(
  ctx: CanvasRenderingContext2D,
  bbox: RestageRect,
  sentenceT: number | null | undefined,
  opts: { ping?: boolean } = {},
): void {
  sentenceEdgeSweep(ctx, bbox, sentenceT);
  if (opts.ping && sentenceT != null && sentenceT >= 0 && sentenceT < 340) {
    focusPing(ctx, bbox.x + Math.min(140, bbox.w * 0.2), bbox.y + 12, sentenceT, Math.min(96, bbox.h * 0.4));
  }
}
