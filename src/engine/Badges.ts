import type { ContentLibrary } from "../content/Library.ts";
import type { LevelId } from "../core/types.ts";
import type { SaveData } from "./SaveData.ts";
import { ReviewScheduler } from "./Scheduler.ts";

export interface BadgeCtx { save: SaveData; knownWords: number; lessonsDone: number; levelsDone: Set<LevelId> }
export interface BadgeDef { id: string; title: string; desc: string; test(c: BadgeCtx): boolean }
const def = (id: string, title: string, desc: string, test: (c: BadgeCtx) => boolean): BadgeDef => ({ id, title, desc, test });

export class BadgeBook {
  static readonly all: BadgeDef[] = [
    def("first-sprout", "First sprout", "Finish your first lesson.", (c) => c.lessonsDone >= 1),
    def("alef-bet", "Alef-Bet", "Finish the whole alphabet unit.", (c) => c.levelsDone.has("A0")),
    def("streak-3", "Three days", "Practise three days in a row.", (c) => c.save.streak.best >= 3),
    def("streak-7", "One week", "Practise seven days in a row.", (c) => c.save.streak.best >= 7),
    def("streak-30", "One month", "Practise thirty days in a row.", (c) => c.save.streak.best >= 30),
    def("words-25", "Small garden", "Learn 25 words or letters.", (c) => c.knownWords >= 25),
    def("words-100", "Growing garden", "Learn 100 words or letters.", (c) => c.knownWords >= 100),
    def("typist", "Hebrew typist", "Type 20 answers correctly.", (c) => c.save.stats.typing >= 20),
    def("grammar-25", "Grammarian", "Answer 25 grammar questions correctly.", (c) => c.save.stats.form >= 25),
    def("roots-10", "Root finder", "Find 10 roots correctly.", (c) => c.save.stats.root >= 10),
    def("ears-15", "Good ear", "Answer 15 listening questions correctly.", (c) => c.save.stats.listen >= 15),
    def("speed-20", "Quick hands", "Score 20 in a speed round.", (c) => c.save.stats.speedBest >= 20),
    def("clean-1", "Flawless", "Finish a lesson with no mistakes.", (c) => c.save.stats.perfect >= 1),
    def("goal-7", "On target", "Reach your daily goal seven times.", (c) => c.save.stats.goalDays >= 7),
    def("level-b2", "Real Hebrew", "Finish every level.", (c) => c.levelsDone.has("B2")),
  ];
  static byId(id: string): BadgeDef | undefined { return BadgeBook.all.find((b) => b.id === id); }
  static evaluate(c: BadgeCtx): string[] { return BadgeBook.all.filter((b) => !c.save.badges[b.id] && b.test(c)).map((b) => b.id); }
  static countKnown(save: SaveData, lib: ContentLibrary): number {
    return lib.words.filter((w) => { const m = ReviewScheduler.mastery(save.items[`word:${w.id}`]); return m === "known" || m === "mastered"; }).length;
  }
}
