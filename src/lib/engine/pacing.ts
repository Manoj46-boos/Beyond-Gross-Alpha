/**
 * pacing.ts — RECONSTRUCTION (review harness): the only engine module main/ and
 * premium-upgrade/ both omit. The three exports below are rebuilt from their
 * call sites in main's director.ts / scenes-wrapper.ts; the drawn behaviour
 * (per-sentence boundary flash + progress ticks) follows the descriptions in
 * main's own comments. Everything else in the render is the author's code.
 */
import { rgba, PALETTE, setFont, FONT_UI } from './theme';

/** House fallback rect for beats that declare no closeup (matches
 *  director.ts DEFAULT_CLOSEUP). */
export const RESTAGE_FALLBACK = { x: 140, y: 210, w: 1640, h: 620 };

/** pacing-v3 edit index — how many thresholds the playing sentence passed. */
export function stage3(sentenceIdx: number | null | undefined, thresholds: number[]): number {
  const si = sentenceIdx ?? 0;
  let n = 0;
  for (const m of thresholds) if (si >= m) n++;
  return n;
}

const FLASH_MS = 420;

/** UP-4 pacing contract — per-sentence restage: a short gold dash runs the
 *  content rect's perimeter at every sentence boundary. [B4/L2 fix] the
 *  PERSISTENT progress ticks are retired: the settled state draws NOTHING
 *  (the "n/m" counter was engine telemetry on a premium frame — review B4/L2),
 *  and the ticks exist only while the 420ms boundary flash runs, then vanish
 *  with it. One owner per band, transient only. */
export function restageHotZone(
  ctx: CanvasRenderingContext2D,
  rect: { x: number; y: number; w: number; h: number },
  sentenceT: number,
  meta: { sentenceIdx: number; sentenceCount: number },
): void {
  if (sentenceT == null || sentenceT > FLASH_MS) {
    return; // [B4/L2] settled state: quiet. No permanent chrome.
  }
  const k = 1 - sentenceT / FLASH_MS; // 1 → 0 across the flash
  ctx.save();
  ctx.globalAlpha = 0.55 * k;
  ctx.strokeStyle = rgba(PALETTE.goldBright, 0.8);
  ctx.lineWidth = 2;
  ctx.setLineDash([26, 18]);
  ctx.lineDashOffset = -sentenceT * 0.09;
  ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
  ctx.setLineDash([]);
  ctx.restore();
  drawTicks(ctx, rect, meta, 0.35 + 0.65 * k);
}

function drawTicks(
  ctx: CanvasRenderingContext2D,
  rect: { x: number; y: number; w: number; h: number },
  meta: { sentenceIdx: number; sentenceCount: number },
  alpha: number,
): void {
  if (meta.sentenceCount <= 1) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  const x0 = rect.x + rect.w - 20 - meta.sentenceCount * 18;
  const y0 = rect.y - 18;
  for (let i = 0; i < meta.sentenceCount; i++) {
    ctx.beginPath();
    ctx.arc(x0 + i * 18, y0, 4, 0, Math.PI * 2);
    ctx.fillStyle = i <= meta.sentenceIdx ? rgba(PALETTE.goldBright, 0.95) : rgba(PALETTE.inkMuted, 0.5);
    ctx.fill();
  }
  setFont(ctx, 20, 700, FONT_UI);
  ctx.fillStyle = rgba(PALETTE.inkMuted, 0.75);
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.min(meta.sentenceIdx + 1, meta.sentenceCount)}/${meta.sentenceCount}`, x0 - 14, y0 + 7);
  ctx.textAlign = 'left';
  ctx.restore();
}
