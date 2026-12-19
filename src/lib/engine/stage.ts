/**
 * AURUM stage — the room every scene plays in.
 * Deep navy gradient (never pure black), two breathing ambient glows (indigo +
 * gold), a faint blueprint lattice above the horizon and a perspective floor
 * grid below it, a glowing gold horizon hairline and a slow diagonal "sheen"
 * band that drifts across like light off polished marble.
 */

import { drawRoomIdentity, ACT_ROOMS, getChapterState } from './roompresets';
import { PALETTE, rgba, glowBlob, tagGraphic } from './theme';
import { clamp01, easeInOutSine, hash01, drift } from './easing';

export interface StageOpts {
  tone?: 'neutral' | 'gold' | 'down' | 'up';
  grid?: number;         // lattice strength 0..1
  floor?: boolean;       // perspective floor
  sheen?: number;        // marble sheen strength 0..1
  /** dim the horizon hairline behind a standing figure (D2) — the line stops
   *  reading as a 'skateboard' he straddles and reads as depth behind him */
  horizonFade?: { x: number; r: number };
  /** large soft key-light pool behind the figure (D13) — separates the
   *  character from the room so the frame never reads as figures on a void */
  keyLight?: { x: number; y: number; r: number };
  /** U-5 — the chapter index keys the act room (library/market/stage). */
  chapterIdx?: number;
  /** U-5 — set false to keep a clean slab (title cards). */
  room?: boolean;
  /** UP-4 (report) — the light floor: a measured navy lift so held statement
   *  beats keep ≥45/255 mean luma on phones (the veil-stacking law is
   *  exhausted; the room itself gets brighter, text contrast untouched). */
  lift?: boolean;
}

/** The room. H2 — everything the stage draws (base, floor, glows, lattice,
 *  sheen) is OWNED backdrop: scenes and captions sit on it by design, so the
 *  text harness treats all of it as one owned surface. */
export function paintStage(
  ctx: CanvasRenderingContext2D, W: number, H: number, t: number,
  opts: StageOpts = {}
): void {
  return tagGraphic('stage', () => paintStageRoom(ctx, W, H, t, opts));
}

function paintStageRoom(
  ctx: CanvasRenderingContext2D, W: number, H: number, t: number,
  opts: StageOpts = {}
): void {
  const { tone = 'neutral', grid = 1, floor = true, sheen = 0.8 } = opts;


  // 1. vertical navy gradient — the "never pure black" base
  const base = ctx.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, PALETTE.bg2);
  base.addColorStop(0.42, PALETTE.bg1);
  base.addColorStop(0.82, PALETTE.bg0);
  base.addColorStop(1, '#101A30');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);

  // 1.5 UP-4 — the light floor (report): the base gradient rises one value
  // step on statement-family beats; measured on the render sweep, not guessed.
  if (opts.lift) {
    const l = ctx.createLinearGradient(0, 0, 0, H);
    l.addColorStop(0, 'rgba(22,34,58,0.5)');
    l.addColorStop(1, 'rgba(11,17,32,0.2)');
    ctx.fillStyle = l;
    ctx.fillRect(0, 0, W, H);
  }

  // 2. breathing ambient glows — FIX C12 (one-light discipline): the whole
  // room now agrees with the character's key L = (−0.55, −0.85) upper-LEFT.
  // The indigo key glow anchors upper-left, the gold counter-glow sits
  // lower-RIGHT; the old upper-right indigo pool contradicted the figure's
  // shading in every frame (the classic two-sun read).
  const breathe = 0.5 + 0.5 * Math.sin(t / 5200);
  const breathe2 = 0.5 + 0.5 * Math.sin(t / 7100 + 2.1);
  const toneTint = tone === 'gold' ? '#B08A28' : tone === 'down' ? '#5A2A32' : tone === 'up' ? '#1F5A4C' : '#2A4470';
  glowBlob(ctx, W * 0.16, H * 0.14, W * 0.55, toneTint, 0.115 + 0.028 * breathe);
  glowBlob(ctx, W * 0.90, H * 0.88, W * 0.42, tone === 'down' ? '#3A1A22' : '#8A6D1F', 0.075 + 0.022 * breathe2);
  // U1.5: the key-light pool — one radial GOLD pool (alpha ≈ 0.10, radius
  // ≈ 45% of width) centred behind the figure so he separates from the room
  if (opts.keyLight) {
    const k = opts.keyLight;
    glowBlob(ctx, k.x, k.y, k.r, '#C8A94E', 0.10);
  }

  // 3. blueprint lattice (above horizon) — dots + hairlines.
  // D13: raised from 0.05 to 0.10 — the old alpha was sub-perceptual at 12
  // Mbps, so the 'Midnight Ledger' identity paid a complexity cost for nothing.
  if (grid > 0) {
    const step = 96;
    ctx.save();
    // FIX F12 — lattice raised 0.10 → 0.16: the 'Midnight Ledger' identity
    // layer is now visible at viewing distance.
    ctx.globalAlpha = 0.16 * grid;
    ctx.strokeStyle = PALETTE.inkSoft;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = step / 2; x < W; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, H * 0.73); }
    for (let y = step / 2; y < H * 0.73; y += step) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();
    ctx.restore();

    // faint node diamonds at some intersections (deterministic)
    ctx.save();
    for (let i = 0; i < 26; i++) {
      const gx = Math.floor(hash01(i * 7.3 + 11) * (W / step)) * step + step / 2;
      const gy = Math.floor(hash01(i * 3.1 + 5) * 7) * step + step / 2;
      const a = 0.16 + 0.14 * Math.sin(t / 1800 + i * 2.1);
      if (a <= 0) continue;
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = rgba(i % 3 === 0 ? PALETTE.gold : PALETTE.inkMuted, a);
      ctx.fillRect(-2.4, -2.4, 4.8, 4.8);
      ctx.restore();
    }
    ctx.restore();
  }

  // 4. perspective floor grid below the horizon
  const hy = H * 0.72;
  if (floor) {
    ctx.save();
    // floor darkening
    const fg = ctx.createLinearGradient(0, hy, 0, H);
    fg.addColorStop(0, 'rgba(16,26,48,0.85)');
    fg.addColorStop(1, 'rgba(6,10,20,0.95)');
    ctx.fillStyle = fg;
    ctx.fillRect(0, hy, W, H - hy);

    const vpX = W * 0.5 + drift(t / 1000, 3) * 20;
    // D13: floor grid raised from 0.075 to 0.14 — the room must be felt in one glance
    ctx.strokeStyle = rgba(PALETTE.steel, 0.20); // FIX F12 — floor grid 0.14 → 0.20
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = -8; i <= 8; i++) {
      const xEnd = W / 2 + i * (W / 7);
      ctx.moveTo(vpX + (xEnd - vpX) * 0.12, hy);
      ctx.lineTo(xEnd, H);
    }
    // horizontal depth lines with perspective spacing
    const rows = 7;
    for (let i = 1; i <= rows; i++) {
      const p = i / rows;
      const y = hy + (H - hy) * p * p;
      // U1.5: rows fade 0.10 → 0.05 effective (globalAlpha scales the 0.14
      // strokeStyle — 0.72→0.36 keeps the far rows at perception threshold)
      ctx.globalAlpha = 0.72 - p * 0.36;
      ctx.moveTo(0, y); ctx.lineTo(W, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // 4.5 BP-1 (premium review) — mid-ground furniture: a console + monitor +
  // shelf silhouette on the right third gives every host/data scene physical
  // depth (the report BP-1: "the room has no mid-ground objects; depth is
  // faked with gradients"). Owned room atmosphere, drawn before the horizon
  // hairline so the furniture sits BEHIND it — the world reads occupied.
  {
    // [REVIEW FIX F-17] the mid-ground layer sat at alpha 0.30 — below
    // perception at viewing distance. The report measured it invisible in
    // every one of 273 sampled frames, so the depth layer cost draw time for
    // 43,000 frames and returned nothing. The silhouettes now draw at 0.55
    // with a 1.8px edge — visible at one-third scale (the phone proxy),
    // still behind the horizon hairline and every scene content.
    // UP-V9 (F-MG1) — furnitureDim: scenes whose side panels occupy the right
    // third pass furnitureDim so the console/rack silhouettes drop to 0.30 —
    // the depth hint survives, the LED-dot box no longer eats the panel text
    // (decayCurve t≈710s, longShort t≈1090s: the rack crossed "stepped up at
    // death" / "pre-tax return it sacrifices"). Readability beats decoration.
    const mgA = opts.furnitureDim ? 0.30 : 0.55;
    ctx.save();
    ctx.fillStyle = rgba('#0A1224', mgA);
    // console table (right third, standing on the horizon)
    // REVIEW FIX (BP-2) — the silhouettes gain a hairline edge + a top-light
    // gradient so they respond to the room's key (the flat slab read as a
    // dark patch at phone brightness). Edge = the shared glassBorder ink.
    const consoleY = hy - 116;
    const cg = ctx.createLinearGradient(0, consoleY, 0, hy);
    cg.addColorStop(0, rgba('#0A1224', Math.min(0.85, mgA + 0.10)));
    cg.addColorStop(1, rgba('#0A1224', mgA - 0.08));
    ctx.fillStyle = cg;
    ctx.fillRect(W * 0.795, consoleY, W * 0.16, 116);
    ctx.strokeStyle = 'rgba(185,196,216,0.42)';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(W * 0.795, consoleY, W * 0.16, 116);
    // [H2 fix — REAL OBJECTS, NOT SLABS] the monitor slab read as placeholder
    // geometry once the eye found it (review H2). The console now carries a
    // SERVER RACK with two rows of LED dots (amber/green, deterministic) and
    // a potted plant stands beside the book shelf — objects that match the
    // finance world, drawn like props, not gray boxes.
    // monitor → server rack on the console
    ctx.fillStyle = rgba('#0A1224', mgA);
    const rackX = W * 0.822, rackY = hy - 210, rackW = W * 0.108, rackH = 92;
    ctx.fillRect(rackX, rackY, rackW, rackH);
    ctx.strokeStyle = 'rgba(185,196,216,0.42)';
    ctx.strokeRect(rackX, rackY, rackW, rackH);
    for (let row = 0; row < 3; row++) {
      const ly = rackY + 18 + row * 28;
      ctx.strokeStyle = 'rgba(185,196,216,0.22)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(rackX + 8, ly);
      ctx.lineTo(rackX + rackW - 8, ly);
      ctx.stroke();
      for (let d = 0; d < 6; d++) {
        const on = hash01(row * 7.3 + d * 2.9) > 0.45;
        ctx.beginPath();
        ctx.arc(rackX + 16 + d * 16, ly + 8, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = on ? (hash01(row + d) > 0.5 ? 'rgba(233,196,106,0.75)' : 'rgba(53,196,141,0.65)') : 'rgba(90,104,134,0.35)';
        ctx.fill();
      }
    }
    // plant beside the shelf — stem + leaf pairs
    const plantX = W * 0.672, plantBase = hy - 6;
    ctx.strokeStyle = 'rgba(10,18,36,0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(plantX, plantBase);
    ctx.quadraticCurveTo(plantX - 6, plantBase - 34, plantX - 2, plantBase - 62);
    ctx.stroke();
    for (const [ang, len] of [[-0.9, 26], [0.7, 24], [-1.8, 20], [2.3, 18]] as const) {
      const lx = plantX - 2 + Math.sin(ang) * len * 0.8;
      const ly2 = plantBase - 34 + Math.cos(ang) * len * -0.5;
      ctx.beginPath();
      ctx.ellipse(lx, ly2, 12, 5.5, ang * 0.6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(14,26,20,0.6)';
      ctx.fill();
    }
    // shelf with book spines, left of the console
    ctx.fillStyle = rgba('#0A1224', mgA);
    ctx.fillRect(W * 0.700, hy - 170, W * 0.085, 9);
    ctx.strokeRect(W * 0.700, hy - 170, W * 0.085, 9);
    for (let i = 0; i < 5; i++) {
      const bw = 9 + hash01(i * 3.3) * 9;
      ctx.fillRect(W * 0.704 + i * 21, hy - 206, bw, 36);
    }
    ctx.restore();
  }

  // 5. gold horizon hairline with glow — dimmed behind the figure when
  // horizonFade is set (D2): the hairline dips to near-zero around him
  const fade = opts.horizonFade;
  const fm = fade ? clamp01(fade.x / W) : 0.5;
  const f0 = fade ? clamp01((fade.x - fade.r) / W) : 0.28;
  const f1 = fade ? clamp01((fade.x + fade.r) / W) : 0.72;
  const hg = ctx.createLinearGradient(0, hy, W, hy);
  hg.addColorStop(0, rgba(PALETTE.gold, 0));
  hg.addColorStop(Math.max(0.02, f0 * 0.82), rgba(PALETTE.gold, 0.34));
  if (fade) {
    // ensure monotonic stop order even when the figure sits near an edge
    const a = Math.min(f0, Math.max(0.02, fm - 0.055));
    const b = Math.max(a + 0.001, fm);
    const c = Math.min(0.98, Math.max(b + 0.001, fm + 0.055));
    const d = Math.min(0.99, Math.max(c + 0.001, f1));
    hg.addColorStop(a, rgba(PALETTE.gold, 0.26));
    hg.addColorStop(b, rgba(PALETTE.gold, 0.02)); // C-10 — deeper dip: no hairline under the feet
    hg.addColorStop(c, rgba(PALETTE.gold, 0.02));
    hg.addColorStop(d, rgba(PALETTE.gold, 0.26));
  }
  hg.addColorStop(0.72 + (1 - 0.72) * 0.25, rgba(PALETTE.gold, 0.34));
  hg.addColorStop(1, rgba(PALETTE.gold, 0));
  ctx.fillStyle = hg;
  ctx.fillRect(0, hy - 0.8, W, 1.6);
  glowBlob(ctx, W * 0.5, hy, W * 0.5, '#D4AF37', fade ? 0.03 : 0.045);

  // 6. drifting marble sheen
  if (sheen > 0) {
    const cycle = ((t / 24000) % 1.6) - 0.3;
    const sx = cycle * W * 1.3 - W * 0.15;
    ctx.save();
    ctx.globalAlpha = 0.5 * sheen;
    const sg = ctx.createLinearGradient(sx - 260, 0, sx + 260, H);
    sg.addColorStop(0, 'rgba(210,225,255,0)');
    sg.addColorStop(0.5, 'rgba(210,225,255,0.045)');
    sg.addColorStop(1, 'rgba(210,225,255,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  // U-5 (review AR-2/BG-3) — the act-room identity paints LAST inside the
  // stage (above the gradient/floor, below everything the scene draws), so
  // scenes that re-paint their own stage still carry the act room.
  if (opts.room !== false && floor !== false) {
    const chapterIdx = opts.chapterIdx ?? getChapterState();
    const room = ACT_ROOMS[((chapterIdx % ACT_ROOMS.length) + ACT_ROOMS.length) % ACT_ROOMS.length];
    drawRoomIdentity(ctx, W, H, t, room);
  }
}

/** chapter-tinted variant — a soft tone wash that travels through the film */
export function toneWash(ctx: CanvasRenderingContext2D, W: number, H: number, tone: string, alpha: number): void {
  if (alpha <= 0.01) return;
  const map: Record<string, [string, string]> = {
    gold: ['#8A6D1F', '#120E04'],
    down: ['#4A1F28', '#12060A'],
    up: ['#1F4A3E', '#06120E'],
    neutral: ['#1B2A4A', '#0A0F1D'],
  };
  const [top, bottom] = map[tone] ?? map.neutral;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, rgba(top, alpha));
  g.addColorStop(1, rgba(bottom, alpha * 0.7));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

/** eased chapter tone lookup */
export function toneOf(chapterIdx: number): 'neutral' | 'gold' | 'down' | 'up' {
  const seq: Array<'neutral' | 'gold' | 'down' | 'up'> = [
    'neutral', 'neutral', 'down', 'gold', 'down', 'up', 'gold', 'down', 'up', 'gold',
  ];
  return seq[chapterIdx % seq.length];
}

/** floor reflection helper — the premium mirror the old identity never had */
export function reflectionAlpha(t: number): number {
  return 0.075 + 0.02 * easeInOutSine((t % 3000) / 3000);
}


// ── U6 (review fix) — the LEDGER DESK room (B1/B2/B4) ────────────────────────
// The statement family (statement / turnCard / policyRisk / quietBeat /
// finalLines / rehook) spent ~20% of the runtime in the same navy room as the
// data acts — the flattest frames of the film. This second environment gives
// those beats a physical world: a warm-lit desk plane, the ledger ruling (the
// identity motif, close up), and a still life (paper stack, envelope,
// fountain pen) so hero cards sit in a scene instead of on a slide.
// (Benchmark: long-form premium films change rooms per act; the envelope and
// pen are the narrated objects of the statement beats.)
export function paintLedgerDesk(
  ctx: CanvasRenderingContext2D, W: number, H: number, t: number,
  opts: { lift?: boolean } = {},
): void {
  paintStageRoom(ctx, W, H, t, { tone: 'gold', grid: 0.4, floor: false, sheen: 0.6, lift: opts.lift });
  const y = H * 0.68;
  // the desk plane — a warm-lit surface low in frame
  // [B1/J1 fix — ONE STEP OF LIGHT] the desk wash bottom 0.92 → 0.80 and the
  // mid stop lifts: the ledger room's dark floor was crushing the statement
  // family into the bottom luma decile on phones (review B1). Same hue, one
  // value step — the mood keeps, the tax stops.
  const g = ctx.createLinearGradient(0, y, 0, H);
  g.addColorStop(0, 'rgba(38,30,14,0)');
  g.addColorStop(0.25, 'rgba(74,58,26,0.5)');
  g.addColorStop(1, 'rgba(32,25,12,0.80)');
  ctx.fillStyle = g;
  ctx.fillRect(0, y, W, H - y);
  // pool of warm key light over the desk, centre-left (the reading spot)
  glowBlob(ctx, W * 0.32, y + 20, W * 0.34, '#C8A94E', 0.17); // [B1] 0.12 → 0.17
  // ledger ruling on the desk — the film's identity motif, close up
  ctx.save();
  ctx.strokeStyle = rgba(PALETTE.gold, 0.19); // [B1] 0.14 → 0.19
  ctx.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    const ly = y + 26 + i * 34;
    ctx.beginPath();
    ctx.moveTo(W * 0.12, ly);
    ctx.lineTo(W * 0.88, ly);
    ctx.stroke();
  }
  ctx.restore();
  // still life — paper stack + envelope + fountain pen (left third, beside the
  // figure, under the hero card zone). All owned backdrop (H2 law).
  tagGraphic('stage', () => {
    const sx = W * 0.085, sy = y + 58;
    // [REVIEW FIX F-18] the still life rendered as a pale smear at phone size
    // (the t=920s frame): the whole group scales 1.5x so the paper, envelope
    // and pen read as OBJECTS at one-third scale, and the outlines deepen
    // (0.55 → 0.75 alpha) so the sheet edges survive the dark desk wash.
    // (Report Part 2 F-18: readable envelope and pen at phone size.)
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(1.5, 1.5);
    ctx.translate(-sx, -sy);
    // paper stack: three offset sheets
    // REVIEW FIX (BP-1/U8) — draw OBJECTS, not washes: three real sheet
    // values with a dark outline (the report's spec) replace the washed
    // white rectangles that read as smears at 100% (verified t=150s).
    const paper = ['#E8E2D4', '#DCD5C4', '#CFC8B6'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = paper[i];
      roundRectLocal(ctx, sx + i * 7, sy + i * 9, 178, 108 - i * 6, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(90,80,60,0.75)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // ruled ledger lines on the top sheet — paper reads as a LEDGER page
      if (i === 2) {
        ctx.strokeStyle = 'rgba(90,80,60,0.35)';
        ctx.lineWidth = 1.2;
        for (let r = 0; r < 4; r++) {
          ctx.beginPath();
          ctx.moveTo(sx + 16, sy + 26 + r * 20);
          ctx.lineTo(sx + 160, sy + 26 + r * 20);
          ctx.stroke();
        }
      }
    }
    // envelope: the statement's delivery — the narrated object
    ctx.save();
    ctx.translate(sx + 250, sy + 66);
    ctx.rotate(-0.05);
    ctx.fillStyle = '#DCD5C4';
    roundRectLocal(ctx, -66, -40, 132, 80, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,80,60,0.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // the flap, shaded one value darker + address lines (the report's spec)
    ctx.fillStyle = '#CFC8B6';
    ctx.beginPath();
    ctx.moveTo(-66, -40);
    ctx.lineTo(0, 8);
    ctx.lineTo(66, -40);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,80,60,0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(90,80,60,0.35)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-44, 26); ctx.lineTo(44, 26);
    ctx.moveTo(-44, 16); ctx.lineTo(20, 16);
    ctx.stroke();
    ctx.restore();
    // fountain pen on the desk edge
    ctx.save();
    ctx.translate(sx + 96, sy + 148);
    ctx.rotate(0.12);
    const pg = ctx.createLinearGradient(-70, 0, 70, 0);
    pg.addColorStop(0, PALETTE.goldDeep);
    pg.addColorStop(0.5, PALETTE.goldBright);
    pg.addColorStop(1, PALETTE.goldDeep);
    ctx.fillStyle = pg;
    roundRectLocal(ctx, -70, -4, 140, 8, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,30,10,0.75)'; // the report's 1.4px dark outline — metal, not a gold stick
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#F6E7BD';
    ctx.beginPath();
    ctx.moveTo(70, -4);
    ctx.lineTo(86, 0);
    ctx.lineTo(70, 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,30,10,0.75)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
    ctx.restore(); // [REVIEW FIX F-18] close the 1.5x still-life scale
  });
}

function roundRectLocal(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export const stageTone = toneOf;
export { clamp01, hash01 };
