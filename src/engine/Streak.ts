import { Clock } from "./Clock.ts";
import type { StreakState } from "./SaveData.ts";

export interface StreakChange { state: StreakState; extended: boolean; earnedFreeze: boolean }
/** Daily streak with forgiveness: freezes bridge missed days; one is earned every 7 days (max 2). */
export class StreakKeeper {
  static readonly MAX_FREEZES = 2;
  static touch(s: StreakState, today: string): StreakChange {
    const st = { ...s };
    if (st.last === today) return { state: st, extended: false, earnedFreeze: false };
    if (st.last === null) st.count = 1;
    else {
      const missed = Clock.diffDays(st.last, today) - 1;
      if (missed <= 0) st.count += 1;
      else if (missed <= st.freezes) { st.freezes -= missed; st.count += 1; }
      else st.count = 1;
    }
    st.last = today;
    st.best = Math.max(st.best, st.count);
    let earned = false;
    if (st.count % 7 === 0 && st.freezes < StreakKeeper.MAX_FREEZES) { st.freezes += 1; earned = true; }
    return { state: st, extended: true, earnedFreeze: earned };
  }
  static live(s: StreakState, today: string): number {
    if (!s.last) return 0;
    return Clock.diffDays(s.last, today) - 1 > s.freezes ? 0 : s.count;
  }
  static doneToday(s: StreakState, today: string): boolean { return s.last === today; }
}
