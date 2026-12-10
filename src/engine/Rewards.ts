import type { Verdict } from "../core/types.ts";

export type XpMode = "lesson" | "review" | "gate" | "speed";
export interface DailyGoal { xp: number; name: string; note: string }
export const DAILY_GOALS: DailyGoal[] = [
  { xp: 40, name: "Relaxed", note: "About one lesson a day" },
  { xp: 80, name: "Steady", note: "About two lessons a day" },
  { xp: 140, name: "Driven", note: "Three or four lessons a day" },
];
export const DEFAULT_GOAL = 80;

export interface SessionTally { mode: XpMode; points: number; scored: number; accuracy: number; stars: number; perfect: boolean }

/** A lesson played well is worth about 40 XP. Repeating the same session on one day pays less, so grinding cannot fill the goal. */
export class XpRules {
  private static readonly BASE = [0, 0.8, 1, 1.3, 1.6];
  private static readonly MODE: Record<XpMode, number> = { lesson: 1, review: 0.7, gate: 0.6, speed: 0.6 };
  private static readonly STAR_BONUS = [0, 3, 6, 10];
  private static readonly REPEAT = [1, 0.5, 0.25, 0.1];

  static forAnswer(v: Verdict, tier: number, combo: number): number {
    if (v === "wrong") return 0;
    const base = XpRules.BASE[Math.min(4, Math.max(1, Math.round(tier)))] as number;
    return v === "near" ? base / 2 : base + Math.min(0.4, Math.max(0, combo - 2) * 0.1);
  }
  static modeWeight(m: XpMode): number { return XpRules.MODE[m]; }
  static session(t: SessionTally): { xp: number; bonus: number } {
    if (t.scored < 3) return { xp: 0, bonus: 0 };
    const earned = t.points * XpRules.MODE[t.mode];
    let bonus = 0;
    if (t.mode === "lesson") bonus = XpRules.STAR_BONUS[t.stars] as number;
    else if (t.mode === "gate") bonus = t.accuracy >= 0.8 ? 8 : 0;
    else if (t.mode === "review") bonus = t.scored >= 8 && t.accuracy >= 0.9 ? 3 : 0;
    const total = Math.round(earned + bonus);
    return { xp: total, bonus: Math.min(total, bonus) };
  }
  static repeatFactor(plays: number): number { return XpRules.REPEAT[Math.min(XpRules.REPEAT.length - 1, Math.max(0, plays))] as number; }
  static stars(acc: number): 0 | 1 | 2 | 3 { return acc >= 0.9 ? 3 : acc >= 0.75 ? 2 : acc >= 0.55 ? 1 : 0; }
}

export interface LevelProgress { level: number; title: string; into: number; span: number; progress: number }
export class Levels {
  static xpFor(level: number): number { return Math.round(60 * Math.pow(Math.max(0, level - 1), 1.5)); }
  static titleFor(level: number): string {
    return level >= 20 ? "Sage" : level >= 15 ? "Scholar" : level >= 10 ? "Reader" : level >= 5 ? "Apprentice" : "Seedling";
  }
  static info(xp: number): LevelProgress {
    let level = 1;
    while (Levels.xpFor(level + 1) <= xp) level++;
    const base = Levels.xpFor(level), next = Levels.xpFor(level + 1);
    return { level, title: Levels.titleFor(level), into: xp - base, span: next - base, progress: (xp - base) / (next - base) };
  }
}
