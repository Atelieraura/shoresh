import type { FormSpec, Lesson, LevelId, RawUnit, Sentence, Unit, Word } from "../core/types.ts";
import { LEVELS } from "../core/types.ts";
import { LETTERS } from "./alphabet.ts";
import { COURSE } from "./course.ts";

export interface LevelInfo { id: LevelId; title: string; blurb: string }
export const LEVEL_INFO: Record<LevelId, LevelInfo> = {
  A0: { id: "A0", title: "Alef-Bet", blurb: "Letters, final forms and vowel signs" },
  A1: { id: "A1", title: "First words", blurb: "Greetings, people, numbers, objects" },
  A2: { id: "A2", title: "Building blocks", blurb: "Present tense, plurals, adjectives" },
  B1: { id: "B1", title: "Roots", blurb: "The shoresh system and the past tense" },
  B2: { id: "B2", title: "Real Hebrew", blurb: "Reading without vowel points" },
};

/** Parses the compact course format into typed objects and indexes them. */
export class ContentLibrary {
  readonly units: Unit[] = [];
  private readonly lessonMap = new Map<string, Lesson>();
  private readonly wordMap = new Map<string, Word>();
  private readonly sentenceMap = new Map<string, Sentence>();
  private readonly drillMap = new Map<string, FormSpec>();

  constructor(raw: Record<LevelId, RawUnit[]> = COURSE) {
    for (const level of LEVELS) raw[level].forEach((u, i) => this.addUnit(level, i, u));
  }

  private addUnit(level: LevelId, index: number, raw: RawUnit): void {
    const lessons = raw.lessons.map((rl, li): Lesson => {
      const lessonId = `${raw.id}-${li + 1}`;
      const base = { unitId: raw.id, lessonId };
      const letters = (rl.letters ?? []).map((he, i): Word => {
        const l = LETTERS.find((x) => x.he === he);
        if (!l) throw new Error(`Unknown letter ${he}`);
        return { id: `${lessonId}-l${i + 1}`, he: l.he, tr: l.name, en: l.sound, say: l.say, letter: true, ...base };
      });
      const glyphs = (rl.glyphs ?? []).map((s, i): Word => {
        const [he = "", tr = "", en = ""] = s.split("|");
        return { id: `${lessonId}-g${i + 1}`, he: he.normalize("NFC"), tr, en, letter: true, ...base };
      });
      const words = (rl.words ?? []).map((s, i): Word => {
        const [he = "", tr = "", en = "", hint, root] = s.split("|");
        return { id: `${lessonId}-w${i + 1}`, he: he.normalize("NFC"), tr, en, hint: hint || undefined, root: root || undefined, letter: false, ...base };
      });
      const sentences = (rl.sentences ?? []).map((s, i): Sentence => {
        const [he = "", tr = "", en = ""] = s.split("|");
        return { id: `${lessonId}-s${i + 1}`, he: he.normalize("NFC"), tr, en, ...base };
      });
      const drills = (rl.drills ?? []).map((s, i): FormSpec => {
        const [prompt = "", answer = "", wrong = "", why = ""] = s.split("|");
        return { id: `${lessonId}-d${i + 1}`, prompt, answer: answer.normalize("NFC"), wrong: wrong.split(";").map((x) => x.normalize("NFC")), why, ...base };
      });
      const lesson: Lesson = { id: lessonId, unitId: raw.id, level, title: rl.title, goal: rl.goal, tip: rl.tip, words: [...letters, ...glyphs, ...words], sentences, drills };
      lesson.words.forEach((w) => this.wordMap.set(w.id, w));
      sentences.forEach((x) => this.sentenceMap.set(x.id, x));
      drills.forEach((d) => this.drillMap.set(d.id, d));
      this.lessonMap.set(lessonId, lesson);
      return lesson;
    });
    this.units.push({ id: raw.id, level, index, title: raw.title, summary: raw.summary, note: raw.note, lessons });
  }

  get lessons(): Lesson[] { return this.units.flatMap((u) => u.lessons); }
  get words(): Word[] { return [...this.wordMap.values()]; }
  get sentences(): Sentence[] { return [...this.sentenceMap.values()]; }
  get drills(): FormSpec[] { return [...this.drillMap.values()]; }
  get roots(): string[] { return [...new Set(this.words.map((w) => w.root).filter((r): r is string => !!r))]; }
  lesson(id: string): Lesson | undefined { return this.lessonMap.get(id); }
  unit(id: string): Unit | undefined { return this.units.find((u) => u.id === id); }
  word(id: string): Word | undefined { return this.wordMap.get(id); }
  sentence(id: string): Sentence | undefined { return this.sentenceMap.get(id); }
  drill(id: string): FormSpec | undefined { return this.drillMap.get(id); }
  lessonsOf(level: LevelId): Lesson[] { return this.units.filter((u) => u.level === level).flatMap((u) => u.lessons); }
  lessonsBefore(id: string): Lesson[] { const all = this.lessons; return all.slice(0, Math.max(0, all.findIndex((l) => l.id === id))); }
}

export const library = new ContentLibrary();
