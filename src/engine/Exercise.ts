import { Hebrew } from "../core/Hebrew.ts";
import type { ItemRef, Verdict } from "../core/types.ts";

export type ExerciseKind = "intro" | "choice" | "match" | "typing" | "build" | "form" | "listen" | "root";
export type Face = "he" | "tr" | "en";
export interface Outcome { verdict: Verdict; correct: string; notes: string[]; perRef?: Record<string, Verdict> }
export interface Option { id: string; text: string }
export const refKey = (r: ItemRef): string => `${r.kind}:${r.id}`;

export abstract class Exercise<A = unknown> {
  abstract readonly kind: ExerciseKind;
  constructor(readonly id: string, readonly tier: number, readonly refs: ItemRef[]) {}
  abstract check(answer: A): Outcome;
  get scored(): boolean { return true; }
  protected simple(ok: boolean, correct: string, notes: string[] = []): Outcome {
    const verdict: Verdict = ok ? "correct" : "wrong";
    return { verdict, correct, notes, perRef: Object.fromEntries(this.refs.map((r) => [refKey(r), verdict])) };
  }
}

export class IntroExercise extends Exercise<void> {
  readonly kind = "intro" as const;
  constructor(id: string, ref: ItemRef, readonly he: string, readonly tr: string, readonly en: string, readonly letter: boolean, readonly say: string, readonly hint?: string, readonly root?: string) { super(id, 1, [ref]); }
  get scored(): boolean { return false; }
  check(): Outcome { return { verdict: "correct", correct: this.he, notes: [] }; }
}

/** One question, one tap. Prompt and options each show a face: Hebrew, transliteration or English. */
export class ChoiceExercise extends Exercise<string> {
  readonly kind = "choice" as const;
  constructor(id: string, tier: number, ref: ItemRef, readonly instruction: string, readonly prompt: string, readonly promptFace: Face,
    readonly options: Option[], readonly optionFace: Face, readonly answerId: string, readonly show?: string) { super(id, tier, [ref]); }
  check(answer: string): Outcome { return this.simple(answer === this.answerId, this.options.find((o) => o.id === this.answerId)?.text ?? ""); }
}

/** Hear a word, pick what you heard. */
export class ListenExercise extends Exercise<string> {
  readonly kind = "listen" as const;
  constructor(id: string, tier: number, ref: ItemRef, readonly say: string, readonly options: Option[], readonly optionFace: Face, readonly answerId: string) { super(id, tier, [ref]); }
  check(answer: string): Outcome { return this.simple(answer === this.answerId, this.options.find((o) => o.id === this.answerId)?.text ?? ""); }
}

/** Which three-letter root is hiding in this word? */
export class RootExercise extends Exercise<string> {
  readonly kind = "root" as const;
  constructor(id: string, tier: number, ref: ItemRef, readonly word: string, readonly gloss: string, readonly options: Option[], readonly answerId: string, readonly family: string) { super(id, tier, [ref]); }
  check(answer: string): Outcome { return this.simple(answer === this.answerId, this.options.find((o) => o.id === this.answerId)?.text ?? "", [this.family]); }
}

export interface MatchPair { id: string; he: string; label: string }
export class MatchExercise extends Exercise<{ missedIds: string[] }> {
  readonly kind = "match" as const;
  constructor(id: string, tier: number, refs: ItemRef[], readonly pairs: MatchPair[], readonly leftOrder: string[], readonly rightOrder: string[]) { super(id, tier, refs); }
  check(a: { missedIds: string[] }): Outcome {
    const perRef: Record<string, Verdict> = {};
    for (const r of this.refs) perRef[refKey(r)] = a.missedIds.includes(r.id) ? "wrong" : "correct";
    const verdict: Verdict = a.missedIds.length === 0 ? "correct" : a.missedIds.length <= 2 ? "near" : "wrong";
    return { verdict, correct: this.pairs.map((p) => `${p.he} = ${p.label}`).join("\n"), notes: [], perRef };
  }
}

/** read: see Hebrew, type the transliteration. write: see English, type Hebrew on the Hebrew keyboard (points are optional). */
export class TypingExercise extends Exercise<string> {
  readonly kind = "typing" as const;
  constructor(id: string, tier: number, ref: ItemRef, readonly mode: "read" | "write", readonly instruction: string, readonly prompt: string, readonly promptFace: Face, readonly answer: string, readonly shown: string, readonly gloss: string) { super(id, tier, [ref]); }
  check(input: string): Outcome {
    if (this.mode === "read") {
      const a = Hebrew.foldTr(input), b = Hebrew.foldTr(this.answer);
      if (a !== "" && a === b) return this.simple(true, this.answer);
      if (a !== "" && b.length > 4 && Hebrew.distance(a, b) <= 1) { const o = this.simple(true, this.answer, ["Almost: check the spelling."]); this.soften(o); return o; }
      return this.simple(false, this.answer);
    }
    const a = Hebrew.key(input), b = Hebrew.key(this.answer);
    if (a !== "" && a === b) return this.simple(true, this.answer);
    if (a !== "" && b.length > 3 && Hebrew.distance(a, b) <= 1) { const o = this.simple(true, this.answer, ["Almost: one letter is off."]); this.soften(o); return o; }
    return this.simple(false, this.answer);
  }
  private soften(o: Outcome): void { o.verdict = "near"; if (o.perRef) for (const k of Object.keys(o.perRef)) o.perRef[k] = "near"; }
}

export class BuildExercise extends Exercise<string[]> {
  readonly kind = "build" as const;
  constructor(id: string, tier: number, ref: ItemRef, readonly prompt: string, readonly answer: string[], readonly tiles: { id: string; text: string }[]) { super(id, tier, [ref]); }
  check(tokens: string[]): Outcome {
    const ok = tokens.length === this.answer.length && tokens.every((t, i) => Hebrew.key(t) === Hebrew.key(this.answer[i] as string));
    return this.simple(ok, this.answer.join(" "));
  }
}

/** Pick the right inflected form: plural, gender, tense. */
export class FormExercise extends Exercise<string> {
  readonly kind = "form" as const;
  constructor(id: string, tier: number, ref: ItemRef, readonly prompt: string, readonly options: string[], readonly answer: string, readonly why: string) { super(id, tier, [ref]); }
  check(pick: string): Outcome { return this.simple(pick === this.answer, this.answer, [this.why]); }
}
