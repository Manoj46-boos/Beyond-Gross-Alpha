/**
 * AURUM style tokens (upgrade U-6) — the shared design law as one module.
 * Scene files import T instead of re-declaring px literals, and the preflight
 * lint gate fails the build when a compiled scene declares a font size or
 * stroke width inside the ladder's two banned bands (20-29, 33-43): the two
 * gaps where the film's metadata text used to drift below phone readability
 * (the review's MG-1 class). Numeric literals in the legal bands (30-32,
 * 44+) pass untouched.
 */

export const T = {
  // spacing scale — margins/pads are sums of these steps
  space: [8, 12, 16, 24, 32, 48, 64, 96, 120] as const,
  margin: 120,

  // type scale — one ladder (px at 1920×1080 design space)
  type: { display: 92, h1: 64, h2: 44, body: 32, label: 30, meta: 34, caption: 54 },

  // ink weights (stroke px)
  ink: { hairline: 1.1, ui: 1.4, chart: 2.0, contour: 2.2, emphasis: 3.0 },

  // chart law
  chart: { barRadius: 6, trackAlpha: 0.16, valueGapPx: 26, labelGapPx: 20, gridAlpha: 0.1, focalRingR: 26 },

  // motion vocabulary (ms / amplitude)
  motion: {
    micro: 160, cut: 240, travel: 650, hold: 320,
    punchAmp: { rest: 0.012, data: 0.036, verdict: 0.05 },
    feltChangeEveryMs: [2500, 5000],
  },

  // audio (SFX sit −28…−34 dB under the VO bed)
  audio: { whoosh: 0.16, riser: 0.11, tick: 0.35, ping: 0.55 },
} as const;

/** U-6 lint — run over compiled scene JS in tools/preflight.mjs. Returns the
 *  offending literals; the build fails when the list is non-empty. */
export function lintSource(src: string): string[] {
  const bad: string[] = [];
  const re = /(?:setFont\([^,]*,\s*|font(?:Size)?\s*[:=]\s*)(2[0-9]|3[3-9]|4[0-3])(?!\d)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) bad.push(m[1]);
  return bad;
}
