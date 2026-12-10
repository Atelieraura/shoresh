export const MAX_TIER = 4;

/**
 * Dynamic difficulty adjustment. A proportional controller (Lexera) plus an integral term and a flow target
 * (Noctiluca) keep success near 0.82, close to the ~85% optimum for error-driven learning (Wilson et al., 2019).
 * Level is a float in [1, 4]; the exercise tier is its rounded value.
 */
export class DifficultyDirector {
  static readonly TARGET = 0.82;
  private history: boolean[] = [];
  private _level: number;
  private misses = 0;
  private hits = 0;
  private integral = 0;
  constructor(startLevel = 1.5, private readonly windowSize = 8) { this._level = DifficultyDirector.clamp(startLevel); }

  static clamp(v: number): number { return Math.min(MAX_TIER, Math.max(1, v)); }
  get level(): number { return this._level; }
  get tier(): number { return Math.round(this._level); }
  get accuracy(): number { return this.history.length ? this.history.filter(Boolean).length / this.history.length : DifficultyDirector.TARGET; }
  get choiceCount(): number { return this.tier <= 1 ? 3 : 4; }

  record(ok: boolean): void {
    this.history.push(ok);
    if (this.history.length > this.windowSize) this.history.shift();
    this.misses = ok ? 0 : this.misses + 1;
    this.hits = ok ? this.hits + 1 : 0;
    const err = (ok ? 1 : 0) - DifficultyDirector.TARGET;
    this.integral = Math.max(-1, Math.min(1, this.integral + err * 0.1));
    let delta = err * 0.18 + this.integral * 0.04;
    if (this.misses >= 2) delta -= 0.35; // mercy rule
    if (this.hits >= 5) { delta += 0.25; this.hits = 0; } // stretch rule
    this._level = DifficultyDirector.clamp(this._level + delta);
  }
}

/** Elo style learner rating: tier 1 to 4 maps to item ratings. Shown on the profile as the learner's standing. */
export class EloRating {
  static readonly ITEM = [0, 900, 1050, 1200, 1350];
  static expected(r: number, d: number): number { return 1 / (1 + Math.pow(10, (d - r) / 400)); }
  static update(r: number, tier: number, score: number, k = 24): number {
    const d = EloRating.ITEM[Math.min(4, Math.max(1, Math.round(tier)))] as number;
    return Math.max(600, Math.min(2000, r + k * (score - EloRating.expected(r, d))));
  }
  static band(r: number): string {
    return r >= 1350 ? "B2" : r >= 1200 ? "B1" : r >= 1050 ? "A2" : r >= 900 ? "A1" : "A0";
  }
}
