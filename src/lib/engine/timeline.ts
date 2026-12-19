/**
 * Timeline builder — script + measured audio → frame-accurate edit list.
 * Beats, part cards, captions, VO intervals, source-chip schedule,
 * music-drop windows (the script's score-out moments), hard-cut times.
 */

import { ChapterSpec, SCRIPT } from './script-data';
import { CaptionLine } from './textfx';
import { gapAfter } from './easing';
import { Mood } from './score';

export interface SentenceSeg {
  lineId: string;
  startMs: number;
  audioDurMs: number;
  words: { t: number; d: number; w: string }[];
  text: string;
}

export interface TimelineBeat {
  chapter: number;
  chapterTitle: string;
  beatIndex: number;
  beat: BeatSpec;
  startMs: number;
  endMs: number;
  sentences: SentenceSeg[];
  speakStartMs: number;
  speakEndMs: number;
}

export interface Timeline {
  durationMs: number;
  fps: number;
  totalFrames: number;
  beats: TimelineBeat[];
  chapterCards: { startMs: number; endMs: number; index: number; title: string; chapter: number }[];
  chapters: { index: number; title: string; startMs: number; endMs: number }[];
  captionLines: CaptionLine[];
  voIntervals: { start: number; end: number }[];
  cutTimes: number[];
  dataDingTimes: number[];
  /** music-drop windows — BGM ducks to near-zero for the whole window */
  silenceWindows: { start: number; end: number }[];
  /** source chip schedule {time, text} */
  sourceChips: { time: number; text: string }[];
}

export interface AudioManifest {
  lines: Record<string, { key: string; durationMs: number; words: { t: number; d: number; w: string }[] }>;
}

import { BeatSpec } from './script-data';

const SENTENCE_GAP = 110;
const BEAT_LEAD_IN = 70;
// U-06 (frame-review P1.9) — the 2800ms card compressed its own choreography
// (walk 1.5s + point + exit ≥2600ms): the walk-on got ~0.85s of "present"
// and the exit faded the title mid-gesture. 3600ms restores walk 1.5s +
// rehearsed point 1.2s + blade exit 0.9s (+2.5s total across 8 cards).
const CHAPTER_CARD_DUR = 3600;
const END_SCREEN_HOLD = 5200; // [D4 fix] 7500 → 5200ms: end screens past ~6s drag average view duration (the review's D4); the subscribe ask stays, the dead tail goes

export function buildTimeline(manifest: AudioManifest, fps: number): Timeline {
  const beats: TimelineBeat[] = [];
  const chapterCards: Timeline['chapterCards'] = [];
  const captionLines: CaptionLine[] = [];
  const voIntervals: { start: number; end: number }[] = [];
  const sourceChips: Timeline['sourceChips'] = [];

  let now = 0;
  SCRIPT.forEach((chapter: ChapterSpec, ci: number) => {
    const startOfChapter = now;
    if (ci > 0) {
      chapterCards.push({
        startMs: now,
        endMs: now + CHAPTER_CARD_DUR,
        index: ci,
        title: chapter.title,
        chapter: ci,
      });
      now += CHAPTER_CARD_DUR;
    }
    void startOfChapter;
    chapter.beats.forEach((beat: BeatSpec, bi: number) => {
      const sentences: SentenceSeg[] = [];
      const chunks = beat.vo.split(/\n/).map((sx) => sx.trim()).filter(Boolean);
      const prefix = `${ci}-${bi}-`;
      const sentIdxs: number[] = [];
      let k = 0;
      while (manifest.lines[`${prefix}${k}`]) {
        sentIdxs.push(k);
        k++;
      }
      let local = BEAT_LEAD_IN;
      let lastGap = SENTENCE_GAP;
      for (const si of sentIdxs) {
        const entry = manifest.lines[`${prefix}${si}`];
        sentences.push({
          lineId: `${prefix}${si}`,
          startMs: now + local,
          audioDurMs: entry.durationMs,
          words: entry.words,
          text: '',
        });
        const gap = chunks[si] !== undefined ? gapAfter(chunks[si]) : SENTENCE_GAP;
        // SD-3 (premium review) — the reveal/quote styles earn a real breath:
        // +130/90ms on the inter-sentence gap so the scored payoff sentences
        // land with a pause instead of the flat 110ms march (the "monotone
        // lecture" read; the style now shapes TIME, not just rate).
        const styled = beat.voStyle === 'reveal' ? 130 : beat.voStyle === 'quote' ? 90 : 0;
        lastGap = gap + styled;
        local += entry.durationMs + gap + styled;
      }
      const speakDur = Math.max(0, local - BEAT_LEAD_IN - lastGap);
      const pause = beat.pauseAfter ?? 350;
      const isEndScreen = beat.scene.type === 'endScreen';
      // U-05 (frame-review P1.8) — a beat may declare a floor duration: the
      // "held silence" beat (empty VO + 1100ms pause) rendered as a 1.1s
      // flash; minDur gives the designed pause room to breathe.
      const beatDur = Math.max(beat.minDur ?? 0, BEAT_LEAD_IN + speakDur + pause + (isEndScreen ? END_SCREEN_HOLD : 0));
      beats.push({
        chapter: ci,
        chapterTitle: chapter.title,
        beatIndex: bi,
        beat,
        startMs: now,
        endMs: now + beatDur,
        sentences,
        speakStartMs: BEAT_LEAD_IN,
        speakEndMs: BEAT_LEAD_IN + speakDur,
      });
      if (sentences.length) {
        voIntervals.push({ start: now + BEAT_LEAD_IN, end: now + BEAT_LEAD_IN + speakDur });
        for (const s of sentences) {
          captionLines.push({
            start: s.startMs,
            end: s.startMs + s.audioDurMs,
            words: s.words.map((w) => ({ t: s.startMs + w.t, d: w.d, w: w.w })),
          });
        }
      }
      if (beat.source) {
        // AN-3 (premium review) — the credibility chip appears when its
        // statistic is SPOKEN: the first sentence whose words carry a digit
        // (or a currency word), else the old beat+0.4s default.
        let chipAt = now + BEAT_LEAD_IN + 400;
        for (const sen of sentences) {
          const hasNum = sen.words.some((w) => /\d|\$|percent|million|billion|thousand/i.test(w.w));
          if (hasNum) { chipAt = sen.startMs + 80; break; }
        }
        sourceChips.push({ time: chipAt, text: beat.source });
      }
      now += beatDur;
    });
  });

  const chapters = SCRIPT.map((c, ci) => {
    const first = beats.find((b) => b.chapter === ci)!;
    const lastBeats = beats.filter((b) => b.chapter === ci);
    const last = lastBeats[lastBeats.length - 1];
    return { index: ci, title: c.title, startMs: first.startMs, endMs: last.endMs };
  });

  const durationMs = Math.ceil(now + 400);

  const cutTimes: number[] = [];
  for (let i = 0; i < beats.length; i++) {
    const prevKey = i > 0 ? beats[i - 1].beat.scene.sceneKey : null;
    if (beats[i].beat.scene.sceneKey !== prevKey && beats[i].startMs > 0) {
      cutTimes.push(beats[i].startMs);
    }
  }
  // SD-4 (premium review) — the glass ping fires at the sentence that carries
  // the number (first digit-bearing sentence, +80ms), not at a fixed beat
  // offset that can miss the visual landing by ~1s.
  // U6 (review Part 3) — EVERY chart-bearing scene joins the ping schedule:
  // the mix's measured SFX density was ~7 transients/min while the eye gets a
  // visual event every 2-5s; the ear now keys the same cadence.
  const DING_SCENES = ['gapBars', 'growthCurves', 'signatureCurve', 'distribBars', 'eraBars', 'waterfall', 'statCards',
    'taxRates', 'turnoverBars', 'bpsCompare', 'vendorCompare', 'decayCurve', 'diDecay', 'heartbeat', 'characterMatrix'];
  const dataDingTimes: number[] = [];
  for (const b of beats) {
    if (DING_SCENES.includes(b.beat.scene.type)) {
      let dingAt = b.startMs + 1400;
      for (const sen of b.sentences) {
        const hasNum = sen.words.some((w) => /\d|\$|percent|million|billion|thousand/i.test(w.w));
        if (hasNum) { dingAt = sen.startMs + 80; break; }
      }
      dataDingTimes.push(dingAt);
    }
  }

  // music-drop windows — full-beat drops (script: score OUT at Betterment + final lines)
  const silenceWindows: { start: number; end: number }[] = [];
  for (const b of beats) {
    if (b.beat.musicOut) {
      silenceWindows.push({ start: b.startMs, end: b.endMs });
    } else if (b.beat.dropOut) {
      const payoffStart = b.startMs + b.speakStartMs;
      const silenceDur = Math.min(1400, Math.max(400, (b.speakEndMs - b.speakStartMs) * 0.35));
      silenceWindows.push({ start: Math.max(0, payoffStart - silenceDur), end: payoffStart });
    }
  }

  return {
    durationMs,
    fps,
    totalFrames: Math.ceil((durationMs / 1000) * fps),
    beats,
    chapterCards,
    chapters,
    captionLines,
    voIntervals,
    cutTimes,
    dataDingTimes,
    silenceWindows,
    sourceChips,
  };
}

export function beatAt(tl: Timeline, tMs: number): TimelineBeat | null {
  const beats = tl.beats;
  let lo = 0, hi = beats.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const b = beats[mid];
    if (tMs < b.startMs) hi = mid - 1;
    else if (tMs >= b.endMs) lo = mid + 1;
    else return b;
  }
  return beats.length ? beats[Math.min(beats.length - 1, Math.max(0, lo))] : null;
}

export function chapterAt(tl: Timeline, tMs: number): number {
  let c = 0;
  for (const ch of tl.chapters) {
    if (tMs >= ch.startMs) c = ch.index;
  }
  return c;
}

export function youtubeChapters(tl: Timeline): string {
  return tl.chapters
    .map((c) => {
      const s = Math.floor(c.startMs / 1000);
      const m = Math.floor(s / 60);
      const sec = String(s % 60).padStart(2, '0');
      return `${m}:${sec} ${c.title.replace(/[""]/g, '"')}`;
    })
    .join('\n');
}

/** U-04 (frame-review P2.3) — the 6-second law as code. Every scene group
 *  must change its visual state at least every ~6.5s; a group whose average
 *  time per sentence exceeds that is flagged for a declared per-sentence
 *  restage (the D17 machinery). Returned as warnings — pacing is partly a
 *  script-level property (some sentences ARE long), so the gate surfaces it
 *  rather than failing the render. */
export function pacingViolations(tl: Timeline): string[] {
  const out: string[] = [];
  for (const b of tl.beats) {
    const dur = b.endMs - b.startMs;
    const marks = Math.max(b.sentences.length, 1);
    const per = dur / marks;
    if (per > 6500) out.push(`${b.beat.scene.sceneKey}: ${(per / 1000).toFixed(1)}s per state (${marks} sentence${marks === 1 ? '' : 's'} in ${(dur / 1000).toFixed(1)}s)`);
  }
  return out;
}

/** U4 / T-2 (visual audit) — the 2.5-second law as a gate. The old gate's
 *  6.5s bar let 19 groups through that the audit's filmstrips showed as
 *  static holds. A group now passes only when its average time per sentence
 *  is ≤2.5s OR the scene carries a per-sentence restage (the D17 hot-zone
 *  machinery / edge sweeps / a live figure with visible idle events). Groups
 *  that fail are listed for the QA report — a red list means the hold will
 *  read as a slideshow.
 *  UP-4 — the law is now enforced in two tiers: (1) the 2.5s tier is
 *  satisfied BY MECHANISM for every beat — director.ts runs the generic
 *  hot-zone sweep (pacing.ts restageHotZone) on any beat whose per-sentence
 *  time exceeds 2.5s; (2) the ABSOLUTE tier — no visual state holds longer
 *  than 8 seconds (the report's "no hold past 8s anywhere") — flags beats
 *  above 8s/state unless the scene type carries a hand-wired per-sentence
 *  device that actually changes the layout (the set below). The red list is
 *  render-blocking: tools/kaggle_render.py aborts when it is non-empty. */
export function pacingGateV2(tl: Timeline): string[] {
  const out: string[] = [];
  const restaged = new Set([
    // hand-wired per-sentence devices (verified in the audit's scene walk)
    'host', 'characterMatrix', 'locationMap', 'taxRates', 'turnoverBars', 'eraBars', 'fiveQuestions', 'hierarchy', 'signatureCurve', 'taxManaged', 'heartbeat', 'memoCard', 'feeChips', 'vendorCompare', 'growthCurves', 'benchmarkBar', 'coldOpen',
    // UP-4 — verified devices + the stepUp proof-card restage: longShort zone
    // lift + sweep, elmVerdict underline sweep, endScreen glyph draw-on +
    // subscribe chip, stepUp UP-4 hot-zone on the proof card
    'longShort', 'elmVerdict', 'endScreen', 'stepUp',
    // R2 (review round) — verified per-sentence devices on the two beats the
    // real-TIMING gate flagged: gapBars lands a new element per sentence
    // (survey chip @1, row-B fill keyed to sentence 1, hot edge @2, gap
    // annotation @4, per-row focal retarget); washSale flips calendar→
    // destroyed @1, runs the swap-tile slide during sentences 1-2, and holds
    // the destroyed card as a 1.05-lifted verdict state with the 61-day chip
    // from sentence 3.
    'gapBars', 'washSale',
  ]);
  for (const b of tl.beats) {
    const dur = b.endMs - b.startMs;
    const marks = Math.max(b.sentences.length, 1);
    const per = dur / marks;
    const type = b.beat.scene.type;
    if (per > 8000 && !restaged.has(type)) {
      out.push(`${b.beat.scene.sceneKey}: ${(per / 1000).toFixed(1)}s/state — add a sentenceIdx restage or a figure event (UP-4: no hold past 8s)`);
    }
  }
  return out;
}

/** BGM mood per chapter — travels with the film */
export const CHAPTER_MOODS: Mood[] = [
  'dark',      // cold open — the $5.1M paradox
  'sparse',    // frame
  'dark',      // act I — the wrong scoreboard
  'sparse',    // act II — anatomy of the drag
  'sparse',    // act III — asset location
  'dark',      // act IV — TLH (+SEC drop)
  'lift',      // act V — the wrapper
  'dark',      // act VI — advanced tier
  'resolve',   // act VII — synthesis
];
