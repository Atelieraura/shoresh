import { describe, expect, it } from "vitest";
import { ContentLibrary } from "../content/Library.ts";
import { Hebrew } from "../core/Hebrew.ts";
import { Rng } from "../core/Rng.ts";
import { Content } from "./Content.ts";
import { DifficultyDirector } from "./Director.ts";
import { ExerciseFactory } from "./ExerciseFactory.ts";
import { PracticeSession } from "./PracticeSession.ts";
import { ReviewScheduler } from "./Scheduler.ts";
import { SessionPlanner } from "./SessionPlanner.ts";
import { StreakKeeper } from "./Streak.ts";

const lib = new ContentLibrary();

describe("hebrew", () => {
  it("strips niqqud but keeps the root joiner", () => {
    expect(Hebrew.strip("\u05E9\u05C1\u05B8\u05DC\u05D5\u05B9\u05DD")).toBe("\u05E9\u05DC\u05D5\u05DD");
    expect(Hebrew.strip("\u05DB\u05BE\u05EA")).toBe("\u05DB\u05BE\u05EA");
  });
  it("compares by key: points, final forms and punctuation are ignored", () => {
    expect(Hebrew.key("\u05E9\u05C1\u05B8\u05DC\u05D5\u05B9\u05DD,")).toBe(Hebrew.key("\u05E9\u05DC\u05D5\u05DE"));
  });
  it("folds transliteration leniently", () => {
    expect(Hebrew.foldTr("Chaver")).toBe(Hebrew.foldTr("khaver"));
  });
  it("isolates Hebrew runs in English text", () => {
    const segs = Hebrew.segments("Plural of \u05E1\u05B5\u05E4\u05B6\u05E8 (book)");
    expect(segs.filter((s) => s.he).map((s) => s.t)).toEqual(["\u05E1\u05B5\u05E4\u05B6\u05E8"]);
  });
});

describe("content", () => {
  it("has consistent sentences, drills and unique letter names", () => {
    for (const s of lib.sentences) expect(Hebrew.tokens(s.he).length, s.id).toBe(s.tr.split(/\s+/).length);
    for (const d of lib.drills) { expect(d.wrong.length, d.id).toBeGreaterThanOrEqual(3); expect(d.wrong).not.toContain(d.answer); }
    const names = lib.words.filter((w) => w.letter).map((w) => w.tr);
    expect(new Set(names).size).toBe(names.length);
  });
});

describe("scheduler and director", () => {
  it("promotes on success and demotes on a lapse", () => {
    const b = ReviewScheduler.grade(ReviewScheduler.grade(undefined, "correct", 0), "correct", 1);
    expect(b.box).toBe(2);
    expect(ReviewScheduler.grade({ ...b, box: 5 }, "wrong", 2).box).toBe(3);
  });
  it("eases after misses and stretches after streaks", () => {
    const d = new DifficultyDirector(2.5); d.record(false); d.record(false);
    expect(d.level).toBeLessThan(2.5);
    const e = new DifficultyDirector(2); for (let i = 0; i < 6; i++) e.record(true);
    expect(e.level).toBeGreaterThan(2);
  });
  it("bridges a missed day with a streak freeze", () => {
    expect(StreakKeeper.touch({ count: 3, best: 3, last: "2026-01-01", freezes: 1 }, "2026-01-03").state.count).toBe(4);
  });
});

describe("sessions", () => {
  it("plays every lesson to the end with and without speech", () => {
    for (const speech of [false, true]) {
      const rng = new Rng(11);
      const content = new Content(lib);
      for (const l of lib.lessons) {
        const planner = new SessionPlanner(lib, rng);
        const factory = new ExerciseFactory(rng, { speech, fade: true });
        const pool = [...l.words, ...lib.lessonsBefore(l.id).flatMap((x) => x.words)];
        const s = new PracticeSession({ mode: "lesson", title: l.title, slots: planner.lesson(l, {}, 0), factory, director: new DifficultyDirector(3.4), content, wordPool: pool, sentencePool: planner.sentencePool([l, ...lib.lessonsBefore(l.id)]), lessonId: l.id, level: l.level });
        let guard = 0;
        while (!s.finished && guard++ < 400) {
          const ex = s.current as any;
          if (!ex) break;
          const a: unknown = ex.kind === "choice" || ex.kind === "listen" || ex.kind === "root" ? ex.options[0].id : ex.kind === "match" ? { missedIds: [] } : ex.kind === "typing" ? "x" : ex.kind === "build" ? ex.answer : ex.kind === "form" ? ex.options[0] : undefined;
          s.submit(a); s.advance();
        }
        expect(s.finished, l.id).toBe(true);
      }
    }
  });
});
