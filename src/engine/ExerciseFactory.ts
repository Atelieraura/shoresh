import { LOOKALIKES } from "../content/alphabet.ts";
import { Hebrew } from "../core/Hebrew.ts";
import { Rng } from "../core/Rng.ts";
import type { FormSpec, Sentence, Word } from "../core/types.ts";
import { BuildExercise, ChoiceExercise, Exercise, FormExercise, IntroExercise, ListenExercise, MatchExercise, RootExercise, TypingExercise, type Face, type Option } from "./Exercise.ts";

export interface FactoryOptions { speech: boolean; fade: boolean }

/** Picks plausible wrong answers; for letters it prefers look-alikes, for words similar skeletons. */
export class DistractorPicker {
  constructor(private readonly rng: Rng) {}
  pick(target: Word, pool: readonly Word[], n: number, similar: boolean): Word[] {
    const cand = pool.filter((p) => p.id !== target.id && p.he !== target.he && p.tr !== target.tr && p.en !== target.en && p.letter === target.letter);
    const uniq = [...new Map(cand.map((c) => [c.he, c])).values()];
    if (!similar) return this.rng.sample(uniq, n);
    const t = Hebrew.key(target.he);
    const group = LOOKALIKES.find((g) => g.includes(target.he)) ?? "";
    const ranked = this.rng.shuffle(uniq).map((c) => ({ c, d: (target.letter ? (group.includes(c.he) ? 0 : 3) : 0) + Hebrew.distance(Hebrew.key(c.he), t) })).sort((a, b) => a.d - b.d).slice(0, Math.max(n * 2, n));
    return this.rng.sample(ranked.map((x) => x.c), n);
  }
}

/** Turns content into playable exercises, adapting form, difficulty and vowel points to the requested tier. */
export class ExerciseFactory {
  private seq = 0;
  private readonly picker: DistractorPicker;
  constructor(private readonly rng: Rng, private readonly opts: FactoryOptions = { speech: false, fade: true }) { this.picker = new DistractorPicker(rng); }
  private id(kind: string): string { return `${kind}-${this.seq++}`; }
  /** Vowel points fade at the top tier so the learner reads like a native reader, never for letters and vowel signs. */
  private he(w: { he: string; letter?: boolean }, tier: number): string { return this.opts.fade && tier >= 4 && !w.letter ? Hebrew.strip(w.he) : w.he; }
  private text(w: Word, face: Face, tier: number): string { return face === "he" ? this.he(w, tier) : face === "tr" ? w.tr : w.en; }

  intro(w: Word): IntroExercise { return new IntroExercise(this.id("intro"), { kind: "word", id: w.id }, w.he, w.tr, w.en, w.letter, w.say ?? w.he, w.hint, w.root); }

  word(w: Word, tier: number, pool: readonly Word[], produce: boolean): Exercise {
    const ref = { kind: "word" as const, id: w.id };
    if (!w.letter && w.root && tier >= 3 && this.rng.chance(0.4)) { const r = this.root(w, tier, pool); if (r) return r; }
    if (this.opts.speech && tier >= 2 && this.rng.chance(0.3)) return this.listen(w, tier, pool);
    if (produce && tier >= 3 && !w.letter) {
      if (tier >= 4 && this.rng.chance(0.5)) return new TypingExercise(this.id("type"), tier, ref, "write", "Type this in Hebrew", w.en, "en", w.he, w.tr, w.hint ?? "");
      return new TypingExercise(this.id("type"), tier, ref, "read", "Type how this is pronounced", this.he(w, tier), "he", w.tr, w.he, w.en);
    }
    const n = tier <= 1 ? 2 : 3;
    const dirs: [Face, Face, string][] = w.letter
      ? [["he", "tr", "What is this called?"], ["tr", "he", `Which one is \u201C${w.tr}\u201D?`]]
      : [["he", "en", "What does this mean?"], ["tr", "en", "What does this mean?"], ["he", "tr", "How is this read?"], ["en", "he", `Which one means \u201C${w.en}\u201D?`]];
    const idx = w.letter ? (tier <= 1 ? 0 : this.rng.int(2)) : tier <= 1 ? this.rng.int(2) : tier === 2 ? 2 * this.rng.int(2) : 2 + this.rng.int(2);
    const [pf, of, ins] = dirs[idx] as [Face, Face, string];
    const wrong = this.picker.pick(w, pool, n, tier >= 2);
    const opts: Option[] = this.rng.shuffle([w, ...wrong]).map((x) => ({ id: x.id, text: this.text(x, of, tier) }));
    return new ChoiceExercise(this.id("choice"), tier, ref, ins, this.text(w, pf, tier), pf, opts, of, w.id, pf === "he" && tier <= 1 && !w.letter ? w.tr : undefined);
  }

  listen(w: Word, tier: number, pool: readonly Word[]): ListenExercise {
    const of: Face = w.letter || tier >= 3 ? "he" : "en";
    const wrong = this.picker.pick(w, pool, tier <= 2 ? 2 : 3, tier >= 3);
    const opts = this.rng.shuffle([w, ...wrong]).map((x) => ({ id: x.id, text: this.text(x, of, tier) }));
    return new ListenExercise(this.id("listen"), tier, { kind: "word", id: w.id }, w.say ?? w.he, opts, of, w.id);
  }

  root(w: Word, tier: number, pool: readonly Word[]): RootExercise | null {
    if (!w.root) return null;
    const others = [...new Set(pool.map((p) => p.root).filter((r): r is string => !!r && r !== w.root))];
    if (others.length < 2) return null;
    const family = pool.filter((p) => p.root === w.root && p.id !== w.id).map((p) => `${p.he} ${p.en}`).slice(0, 3).join(" , ");
    const opts = this.rng.shuffle([w.root, ...this.rng.sample(others, Math.min(3, others.length))]).map((r) => ({ id: r, text: r }));
    return new RootExercise(this.id("root"), tier, { kind: "word", id: w.id }, this.he(w, tier), w.en, opts, w.root, family ? `Same root: ${family}` : "");
  }

  match(words: readonly Word[], tier: number): MatchExercise {
    const pairs = words.map((w) => ({ id: w.id, he: w.he, label: w.letter ? w.tr : w.en }));
    const left = this.rng.shuffle(pairs.map((p) => p.id));
    let right = this.rng.shuffle(pairs.map((p) => p.id));
    if (pairs.length > 2 && right.every((id, i) => id === left[i])) right = [...right.slice(1), right[0] as string];
    return new MatchExercise(this.id("match"), tier, words.map((w) => ({ kind: "word" as const, id: w.id })), pairs, left, right);
  }

  sentence(s: Sentence, tier: number, pool: readonly Sentence[]): BuildExercise {
    const show = (t: string) => (this.opts.fade && tier >= 4 ? Hebrew.strip(t) : t);
    const answer = Hebrew.tokens(s.he).map(show);
    const extra = tier <= 2 ? 0 : tier === 3 ? 2 : 3;
    const have = new Set(answer.map((t) => Hebrew.key(t)));
    const spare = [...new Set(pool.filter((p) => p.id !== s.id).flatMap((p) => Hebrew.tokens(p.he)).map(show).filter((t) => !have.has(Hebrew.key(t)) && Hebrew.key(t) !== ""))];
    const tiles = this.rng.shuffle([...answer, ...this.rng.sample(spare, extra)]).map((text, i) => ({ id: `t${i}`, text }));
    return new BuildExercise(this.id("build"), tier, { kind: "sentence", id: s.id }, s.en, answer, tiles);
  }

  drill(d: FormSpec, tier: number): FormExercise {
    const count = tier <= 2 ? 3 : 4;
    const options = this.rng.shuffle([d.answer, ...this.rng.sample(d.wrong, count - 1)]);
    return new FormExercise(this.id("form"), tier, { kind: "drill", id: d.id }, d.prompt, options, d.answer, d.why);
  }
}
