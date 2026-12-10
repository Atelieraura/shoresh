export type LevelId = "A0" | "A1" | "A2" | "B1" | "B2";
export const LEVELS: readonly LevelId[] = ["A0", "A1", "A2", "B1", "B2"];

export interface Word { id: string; he: string; tr: string; en: string; hint?: string; root?: string; say?: string; letter: boolean; unitId: string; lessonId: string }
export interface Sentence { id: string; he: string; tr: string; en: string; unitId: string; lessonId: string }
export interface FormSpec { id: string; prompt: string; answer: string; wrong: string[]; why: string; unitId: string; lessonId: string }
export interface Note { title: string; paragraphs: string[]; table?: { head: string[]; rows: string[][] } }
export interface Lesson { id: string; unitId: string; level: LevelId; title: string; goal: string; tip: string; words: Word[]; sentences: Sentence[]; drills: FormSpec[] }
export interface Unit { id: string; level: LevelId; index: number; title: string; summary: string; note: Note; lessons: Lesson[] }

export interface RawLesson { title: string; goal: string; tip: string; letters?: string[]; glyphs?: string[]; words?: string[]; sentences?: string[]; drills?: string[] }
export interface RawUnit { id: string; title: string; summary: string; note: Note; lessons: RawLesson[] }

export type Verdict = "correct" | "near" | "wrong";
export type ItemKind = "word" | "sentence" | "drill";
export interface ItemRef { kind: ItemKind; id: string }
