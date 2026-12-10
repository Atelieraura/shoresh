import type { ContentLibrary } from "../content/Library.ts";
import { Rng } from "../core/Rng.ts";
import { LEVELS, type Lesson, type LevelId, type Sentence, type Word } from "../core/types.ts";
import type { Slot } from "./PracticeSession.ts";
import { ReviewScheduler, type ItemState } from "./Scheduler.ts";

type States = Record<string, ItemState>;
const wref = (id: string) => [{ kind: "word" as const, id }];

function interleave<T>(...lists: T[][]): T[] {
  const out: T[] = [];
  const max = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < max; i++) for (const l of lists) if (i < l.length) out.push(l[i] as T);
  return out;
}

/**
 * Shapes each session as an arc: warm-up (easy wins), build (mixed formats with interleaved review), peak (hardest
 * production), cool-down (finish on a strong item). Peak-end rule: people judge an experience by its peak and its end
 * (Kahneman et al., 1993).
 */
export class SessionPlanner {
  constructor(private readonly lib: ContentLibrary, private readonly rng: Rng) {}

  lesson(l: Lesson, states: States, now: number): Slot[] {
    const slots: Slot[] = [];
    const words = l.words;
    words.forEach((w, i) => {
      slots.push({ type: "intro", stage: "warm", refs: wref(w.id) });
      if (i % 2 === 1) for (const p of [words[i - 1] as Word, w]) slots.push({ type: "word", stage: "warm", refs: wref(p.id) });
    });
    const earlier = this.lib.lessonsBefore(l.id).flatMap((x) => x.words);
    const due = earlier.filter((w) => ReviewScheduler.isDue(states[`word:${w.id}`], now))
      .sort((a, b) => ReviewScheduler.urgency(states[`word:${b.id}`] as ItemState, now) - ReviewScheduler.urgency(states[`word:${a.id}`] as ItemState, now));
    const prev = this.lib.lessonsBefore(l.id).slice(-1)[0];
    const reviewWords = (due.length ? due : prev ? this.rng.sample(prev.words, 2) : []).slice(0, 3);
    const reviews: Slot[] = reviewWords.map((w) => ({ type: "word", stage: "build", refs: wref(w.id) }));
    const sentences: Slot[] = this.rng.shuffle(l.sentences).map((s) => ({ type: "sentence", stage: "build", refs: [{ kind: "sentence", id: s.id }] }));
    const drills: Slot[] = this.rng.sample(l.drills, 6).map((d) => ({ type: "drill", stage: "build", refs: [{ kind: "drill", id: d.id }] }));
    const peakWords: Slot[] = this.rng.sample(words, Math.min(4, words.length)).map((w) => ({ type: "word", stage: "peak", refs: wref(w.id), produce: true }));
    const matchWords = this.rng.sample(words, Math.min(5, words.length));
    const mid = interleave(sentences, drills, reviews);
    const half = Math.ceil(mid.length / 2);
    mid.forEach((s, i) => { if (i >= half) s.stage = "peak"; });
    if (matchWords.length >= 3) slots.push({ type: "match", stage: "build", refs: matchWords.flatMap((w) => wref(w.id)) });
    slots.push(...interleave(mid, peakWords));
    const strong = [...words].sort((a, b) => (states[`word:${b.id}`]?.box ?? 0) - (states[`word:${a.id}`]?.box ?? 0)).slice(0, 2);
    for (const w of strong) slots.push({ type: "word", stage: "cool", refs: wref(w.id) });
    return slots;
  }

  /** Spaced review: the most overdue items first, with production for well known ones. */
  review(states: States, now: number, count = 10): Slot[] {
    const seen = this.lib.words.filter((w) => (states[`word:${w.id}`]?.seen ?? 0) > 0);
    const ranked = seen.map((w) => ({ w, s: states[`word:${w.id}`] as ItemState }))
      .sort((a, b) => ReviewScheduler.urgency(b.s, now) - ReviewScheduler.urgency(a.s, now)).slice(0, count);
    return this.rng.shuffle(ranked).map(({ w, s }, i): Slot => ({
      type: "word", stage: i < 2 ? "warm" : i >= ranked.length - 2 ? "cool" : s.box >= 3 ? "peak" : "build", refs: wref(w.id), produce: s.box >= 3,
    }));
  }

  dueCount(states: States, now: number): number { return this.lib.words.filter((w) => ReviewScheduler.isDue(states[`word:${w.id}`], now)).length; }

  /** Speed round: quick recognition of words and letters already seen. */
  speed(states: States, count = 40): Slot[] {
    const seen = this.lib.words.filter((w) => (states[`word:${w.id}`]?.seen ?? 0) > 0);
    return this.rng.shuffle(seen).slice(0, count).map((w): Slot => ({ type: "word", stage: "build", refs: wref(w.id) }));
  }

  /** Test-out exam for a level: draws from every lesson before it. */
  gate(level: LevelId): Slot[] {
    const before = LEVELS.slice(0, LEVELS.indexOf(level));
    const lessons = before.flatMap((p) => this.lib.lessonsOf(p));
    const words = this.rng.sample(lessons.flatMap((l) => l.words), 8);
    const sentences = this.rng.sample(lessons.flatMap((l) => l.sentences), 3);
    const drills = this.rng.sample(lessons.flatMap((l) => l.drills), 3);
    return [
      ...words.slice(0, 2).map((w): Slot => ({ type: "word", stage: "warm", refs: wref(w.id) })),
      ...interleave(
        words.slice(2).map((w): Slot => ({ type: "word", stage: "build", refs: wref(w.id), produce: true })),
        sentences.map((s): Slot => ({ type: "sentence", stage: "build", refs: [{ kind: "sentence", id: s.id }] })),
        drills.map((d): Slot => ({ type: "drill", stage: "peak", refs: [{ kind: "drill", id: d.id }] })),
      ),
    ];
  }

  sentencePool(lessons: Lesson[]): Sentence[] { return lessons.flatMap((l) => l.sentences); }
}
