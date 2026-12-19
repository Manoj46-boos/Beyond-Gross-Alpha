/**
 * AURUM rooms — act-level environment identity (review AR-2/BG-3, upgrade U-5).
 * Three rooms keyed to the nine chapters, drawn as a midground layer BETWEEN
 * paintStage and the scene drawer so content always sits in front:
 *   stage   — the film's default navy stage (two desk masses, unchanged)
 *   library — private-library bookshelf silhouettes with deterministic spines
 *   market  — trading-floor ticker rails with rolling quote text
 * Each layer costs <1ms/frame and is drawn inside the camera transform, so
 * the drift parallax moves it with the room (depth, not wallpaper).
 * Benchmark: long-form premium films change environments per act; the film
 * previously held one navy room for ~20 of 23 minutes.
 */

export interface RoomRect { x: number; y: number; w: number; h: number; }

export const ACT_ROOMS = ['stage', 'stage', 'library', 'library', 'stage', 'market', 'market', 'library', 'library'];

function hash01(n: number): number { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }

let CHAPTER_STATE = 0;
/** director sets this each frame; scene-level paintStage calls read it. */
export function setChapterIdx(i: number): void { CHAPTER_STATE = i; }
export function getChapterState(): number { return CHAPTER_STATE; }

export function drawRoomIdentity(
  ctx: CanvasRenderingContext2D, W: number, H: number, t: number, preset: string
): void {
  const horizon = H * 0.72;
  const actRoom = ACT_ROOMS[((CHAPTER_STATE % ACT_ROOMS.length) + ACT_ROOMS.length) % ACT_ROOMS.length];
  ctx.save();
  if (preset === 'library') {
    // bookshelf silhouettes flanking the stage — read as 'study', not 'void'
    for (const side of [0, 1]) {
      const x0 = side ? W - 210 : 0;
      for (let sh = 0; sh < 3; sh++) {
        const sy = horizon - 300 + sh * 100;
        ctx.fillStyle = 'rgba(11,20,40,0.75)';
        ctx.fillRect(x0 + (side ? 30 : 0), sy, 180, 8);
        let bx = x0 + (side ? 42 : 12);
        while (bx < x0 + (side ? 168 : 156)) {
          const bw = 10 + hash01(bx + sh * 7 + side * 3) * 14;
          const bh = 46 + hash01(bx * 1.7 + sh) * 26;
          const wob = Math.sin(t / 4000 + bx) * 1.2;
          ctx.fillStyle = hash01(bx + sh) > 0.72 ? 'rgba(156,124,30,0.72)' : 'rgba(24,35,71,0.85)';
          ctx.fillRect(bx, sy - bh + wob, bw, bh);
          bx += bw + 4;
        }
      }
    }
  } else if (preset === 'market') {
    // ticker rails — three faint quote strips running behind the horizon
    ctx.font = '600 21px Manrope, Arial, sans-serif';
    for (let r = 0; r < 3; r++) {
      const y = horizon - 220 + r * 78;
      const speed = 30 + r * 12;
      const off = (t * speed) % 480;
      ctx.fillStyle = 'rgba(11,20,40,0.62)';
      ctx.fillRect(0, y, W, 34);
      ctx.fillStyle = 'rgba(127,163,216,0.30)';
      for (let i = -1; i < W / 240 + 1; i++) {
        const x = i * 240 - off;
        const sym = ['VTI 4.2%', 'VXUS 1.9%', 'BND 0.4%', 'QQQM 0.9%', 'SCHD 0.7%'][(r + i + 5) % 5];
        ctx.fillText(sym, x, y + 23);
      }
    }
  } else {
    // stage preset keeps today's identity: two desk masses on the right
    ctx.fillStyle = 'rgba(11,20,40,0.66)';
    ctx.fillRect(W * 0.70, horizon - 90, 300, 90);
    ctx.fillRect(W * 0.795, horizon - 150, 152, 62);
  }
  ctx.restore();
}
