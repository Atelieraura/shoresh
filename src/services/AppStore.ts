import { library, type ContentLibrary } from "../content/Library.ts";
import { Rng } from "../core/Rng.ts";
import { LEVELS, type Lesson, type LevelId, type Sentence, type Verdict, type Word } from "../core/types.ts";
import { BadgeBook } from "../engine/Badges.ts";
import { Clock } from "../engine/Clock.ts";
import { Content } from "../engine/Content.ts";
import { DifficultyDirector, EloRating } from "../engine/Director.ts";
import { ExerciseFactory } from "../engine/ExerciseFactory.ts";
import { PracticeSession, type SessionSummary, type Slot } from "../engine/PracticeSession.ts";
import { Levels, XpRules, type LevelProgress } from "../engine/Rewards.ts";
import { freshSave, migrate, type SaveData } from "../engine/SaveData.ts";
import { ReviewScheduler, type Mastery } from "../engine/Scheduler.ts";
import { SessionPlanner } from "../engine/SessionPlanner.ts";
import { StreakKeeper } from "../engine/Streak.ts";
import { HebrewSpeech } from "./HebrewSpeech.ts";
import { Feedback } from "./Feedback.ts";
import type { KeyValueStorage } from "./Storage.ts";

export type LessonStatus = "locked" | "open" | "done";
export type SessionSpec = { mode: "lesson"; lessonId: string } | { mode: "review" } | { mode: "speed" } | { mode: "gate"; level: LevelId };
export interface CommitResult {
  xp: number; repeatFactor: number; leveledUp: boolean; levelAfter: LevelProgress; newBadges: string[];
  streakExtended: boolean; streakCount: number; earnedFreeze: boolean; goalReached: boolean; passed: boolean; unlocked: LevelId | null;
}
const KEY = "shoresh.save.v1";

/** Single source of truth for progress. React views subscribe and re-render on every change. */
export class AppStore {
  private listeners = new Set<() => void>();
  private version = 0;
  private data: SaveData;
  readonly content: Content;
  readonly fx = new Feedback();
  readonly speech = new HebrewSpeech();

  constructor(private readonly storage: KeyValueStorage, readonly lib: ContentLibrary = library, private readonly clock = new Clock()) {
    this.content = new Content(lib);
    this.data = AppStore.load(storage);
    this.applySettings();
  }
  private static load(storage: KeyValueStorage): SaveData {
    try { const raw = storage.get(KEY); return raw ? migrate(JSON.parse(raw)) : freshSave(); } catch { return freshSave(); }
  }
  subscribe = (fn: () => void): (() => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  getVersion = (): number => this.version;
  private persist(): void {
    this.version += 1;
    try { this.storage.set(KEY, JSON.stringify(this.data)); } catch { /* storage full: keep running in memory */ }
    this.listeners.forEach((l) => l());
  }
  private applySettings(): void {
    const s = this.data.settings;
    this.fx.soundOn = s.sound;
    this.fx.hapticsOn = s.haptics;
    this.speech.enabled = s.sound;
    if (typeof document !== "undefined") {
      document.documentElement.dataset.motion = s.reduceMotion ? "reduced" : "full";
      document.documentElement.classList.toggle("haptics-off", !s.haptics);
    }
  }

  // ---- read model
  get save(): SaveData { return this.data; }
  get today(): string { return Clock.key(this.clock.now()); }
  get level(): LevelProgress { return Levels.info(this.data.xp); }
  get streak(): number { return StreakKeeper.live(this.data.streak, this.today); }
  get streakDoneToday(): boolean { return StreakKeeper.doneToday(this.data.streak, this.today); }
  get todayXp(): number { return this.data.days[this.today]?.xp ?? 0; }
  get dueCount(): number { return new SessionPlanner(this.lib, new Rng()).dueCount(this.data.items, this.clock.now()); }
  get seenWords(): Word[] { return this.lib.words.filter((w) => (this.data.items[`word:${w.id}`]?.seen ?? 0) > 0); }
  get knownCount(): number { return BadgeBook.countKnown(this.data, this.lib); }
  get band(): string { return EloRating.band(this.data.rating); }
  mastery(wordId: string): Mastery { return ReviewScheduler.mastery(this.data.items[`word:${wordId}`]); }
  stars(id: string): number { return this.data.lessons[id]?.stars ?? 0; }

  lessonStatus(id: string): LessonStatus {
    const all = this.lib.lessons;
    const i = all.findIndex((l) => l.id === id);
    const l = all[i];
    if (!l) return "locked";
    if (this.stars(id) >= 1) return "done";
    if (i === 0) return "open";
    if (this.stars((all[i - 1] as Lesson).id) >= 1) return "open";
    return this.lib.lessonsOf(l.level)[0]?.id === id && this.data.gates[l.level] ? "open" : "locked";
  }
  levelProgress(level: LevelId): { done: number; total: number; unlocked: boolean } {
    const ls = this.lib.lessonsOf(level);
    return { done: ls.filter((l) => this.stars(l.id) >= 1).length, total: ls.length, unlocked: !!ls[0] && this.lessonStatus((ls[0] as Lesson).id) !== "locked" };
  }
  get nextLesson(): Lesson | undefined { return this.lib.lessons.find((l) => this.lessonStatus(l.id) === "open"); }
  get currentLevel(): LevelId { return this.nextLesson?.level ?? "B2"; }
  get doneLessonIds(): string[] { return this.lib.lessons.filter((l) => this.stars(l.id) >= 1).map((l) => l.id); }
  weekActivity(): { key: string; xp: number }[] {
    return Array.from({ length: 28 }, (_, i) => { const key = Clock.addDays(this.today, i - 27); return { key, xp: this.data.days[key]?.xp ?? 0 }; });
  }
  canStart(spec: SessionSpec): boolean {
    if (spec.mode === "lesson") return this.lessonStatus(spec.lessonId) !== "locked";
    if (spec.mode === "review" || spec.mode === "speed") return this.seenWords.length >= 4;
    return true;
  }

  // ---- sessions
  createSession(spec: SessionSpec): PracticeSession {
    const rng = new Rng();
    const planner = new SessionPlanner(this.lib, rng);
    const factory = new ExerciseFactory(rng, { speech: this.speech.available, fade: this.data.settings.fade });
    const now = this.clock.now();
    const items = this.data.items;
    let level: LevelId = this.currentLevel;
    let lessonId: string | undefined;
    let title: string, slots: Slot[], wordPool: Word[], sentencePool: Sentence[];
    if (spec.mode === "lesson") {
      const l = this.lib.lesson(spec.lessonId) as Lesson;
      level = l.level; lessonId = l.id; title = l.title;
      slots = planner.lesson(l, items, now);
      wordPool = [...l.words, ...this.lib.lessonsBefore(l.id).flatMap((x) => x.words)];
      sentencePool = planner.sentencePool([l, ...this.lib.lessonsBefore(l.id)]);
    } else if (spec.mode === "speed") {
      title = "Speed round"; slots = planner.speed(items); wordPool = this.seenWords; sentencePool = [];
    } else if (spec.mode === "review") {
      title = "Review"; slots = planner.review(items, now); wordPool = this.seenWords; sentencePool = [];
    } else {
      level = spec.level; title = `Test out of ${spec.level}`; slots = planner.gate(spec.level);
      const before = LEVELS.slice(0, LEVELS.indexOf(spec.level)).flatMap((p) => this.lib.lessonsOf(p));
      wordPool = before.flatMap((l) => l.words); sentencePool = planner.sentencePool(before);
    }
    return new PracticeSession({ mode: spec.mode, title, slots, factory, director: new DifficultyDirector(this.data.skill[level]), content: this.content, wordPool, sentencePool, lessonId, level, now: () => this.clock.now() });
  }

  /** Apply a finished session to progress and return what changed so the UI can celebrate it. */
  commit(sum: SessionSummary): CommitResult {
    const d = this.data;
    const now = this.clock.now();
    const today = this.today;
    const levelBefore = Levels.info(d.xp);
    const goalBefore = (d.days[today]?.xp ?? 0) >= d.goal;
    for (const [key, verdict] of Object.entries(sum.results) as [string, Verdict][]) d.items[key] = ReviewScheduler.grade(d.items[key], verdict, now, Math.random());
    const day = d.days[today] ?? { xp: 0, sessions: 0 };
    const playKey = sum.mode === "review" || sum.mode === "speed" ? sum.mode : `${sum.mode}:${sum.lessonId ?? sum.level}`;
    const plays = day.plays ?? {};
    const repeatFactor = XpRules.repeatFactor(plays[playKey] ?? 0);
    const awarded = Math.round(sum.xp * repeatFactor);
    plays[playKey] = (plays[playKey] ?? 0) + 1;
    d.xp += awarded; day.xp += awarded; day.sessions += 1; day.plays = plays; d.days[today] = day;
    d.stats.answered += sum.scored; d.stats.right += sum.correct;
    d.stats.typing += sum.kindRight["typing"] ?? 0; d.stats.build += sum.kindRight["build"] ?? 0; d.stats.form += sum.kindRight["form"] ?? 0;
    d.stats.root += sum.kindRight["root"] ?? 0; d.stats.listen += sum.kindRight["listen"] ?? 0;
    if (sum.mode === "speed") d.stats.speedBest = Math.max(d.stats.speedBest, sum.correct);
    if (sum.scored && sum.mode !== "speed") d.rating = EloRating.update(d.rating, sum.tierSum / sum.scored, sum.accuracy, 24 + Math.min(sum.scored, 20));

    let passed = true;
    let unlocked: LevelId | null = null;
    if (sum.mode === "lesson" && sum.lessonId) {
      const prev = d.lessons[sum.lessonId] ?? { stars: 0, best: 0, plays: 0 };
      passed = sum.stars >= 1;
      d.lessons[sum.lessonId] = { stars: Math.max(prev.stars, sum.stars), best: Math.max(prev.best, sum.accuracy), plays: prev.plays + 1 };
      if (sum.perfect) d.stats.perfect += 1;
    }
    if (sum.mode === "gate" && sum.level) {
      passed = sum.accuracy >= 0.8;
      if (passed && !d.gates[sum.level as LevelId]) { d.gates[sum.level as LevelId] = true; unlocked = sum.level as LevelId; }
    }
    if (sum.level) { const p = sum.level as LevelId; d.skill[p] = DifficultyDirector.clamp(d.skill[p] * 0.6 + sum.skillAfter * 0.4); }

    let streakExtended = false, earnedFreeze = false;
    if (sum.scored >= 3 && sum.xp > 0) { const ch = StreakKeeper.touch(d.streak, today); d.streak = ch.state; streakExtended = ch.extended; earnedFreeze = ch.earnedFreeze; }
    const goalReached = !goalBefore && day.xp >= d.goal;
    if (goalReached) d.stats.goalDays += 1;

    const doneIds = new Set(this.doneLessonIds);
    const levelsDone = new Set(LEVELS.filter((p) => this.lib.lessonsOf(p).every((l) => doneIds.has(l.id))));
    const earned = BadgeBook.evaluate({ save: d, knownWords: BadgeBook.countKnown(d, this.lib), lessonsDone: doneIds.size, levelsDone });
    for (const id of earned) d.badges[id] = now;
    const levelAfter = Levels.info(d.xp);
    d.onboarded = true;
    this.persist();
    return { xp: awarded, repeatFactor, leveledUp: levelAfter.level > levelBefore.level, levelAfter, newBadges: earned, streakExtended, streakCount: d.streak.count, earnedFreeze, goalReached, passed, unlocked };
  }

  // ---- settings and data
  update(fn: (d: SaveData) => void): void { fn(this.data); this.applySettings(); this.persist(); }
  completeOnboarding(goal: number): void { this.update((d) => { d.onboarded = true; d.goal = goal; }); }
  exportCode(): string { return btoa(unescape(encodeURIComponent(JSON.stringify(this.data)))); }
  importCode(code: string): boolean {
    try {
      const parsed = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
      if (!parsed || typeof parsed !== "object" || parsed.v !== 1) return false;
      this.data = migrate(parsed); this.applySettings(); this.persist();
      return true;
    } catch { return false; }
  }
  reset(): void { this.data = freshSave(this.clock.now()); this.applySettings(); this.persist(); }
}
