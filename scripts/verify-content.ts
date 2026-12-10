// Run with: npm run verify (Node 22.7+). Sanity checks for the course data.
import { ContentLibrary } from "../src/content/Library.ts";
import { Hebrew } from "../src/core/Hebrew.ts";

const lib = new ContentLibrary();
let bad = 0;
const fail = (m: string) => { bad++; console.error("PROBLEM", m); };
for (const w of lib.words) {
  if (!Hebrew.has(w.he)) fail(`${w.id} has no Hebrew`);
  if (!w.tr || !w.en) fail(`${w.id} missing tr or en`);
  if (w.root && Hebrew.key(w.root).length < 3) fail(`${w.id} root too short`);
}
for (const s of lib.sentences) {
  if (Hebrew.tokens(s.he).length !== s.tr.split(/\s+/).length) fail(`${s.id} token count differs between Hebrew and transliteration`);
}
for (const d of lib.drills) {
  if (d.wrong.length < 3) fail(`${d.id} needs three wrong answers`);
  if (d.wrong.includes(d.answer)) fail(`${d.id} answer repeated among wrong ones`);
  if (new Set([d.answer, ...d.wrong]).size !== d.wrong.length + 1) fail(`${d.id} duplicate options`);
}
const ids = [...lib.words.map((w) => w.id), ...lib.sentences.map((s) => s.id), ...lib.drills.map((d) => d.id)];
if (new Set(ids).size !== ids.length) fail("duplicate ids");
const letterTr = lib.words.filter((w) => w.letter).map((w) => w.tr);
const dup = letterTr.filter((t, i) => letterTr.indexOf(t) !== i);
if (dup.length) fail("letter names must be unique per lesson, repeated: " + dup.join(", "));
console.log(`${lib.units.length} units, ${lib.lessons.length} lessons, ${lib.words.length} words and glyphs, ${lib.sentences.length} sentences, ${lib.drills.length} drills, ${lib.roots.length} roots`);
console.log("sample:", lib.word("a1-1-w1")?.he, "->", Hebrew.strip(lib.word("a1-1-w1")?.he ?? ""));
if (bad) process.exit(1);
console.log("content ok");
