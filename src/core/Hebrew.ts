export interface Segment { t: string; he: boolean }

/**
 * Hebrew text helpers. Niqqud (vowel points) are stripped for real-world reading practice and lenient answer checks.
 * The maqaf (U+05BE) is kept because it joins the letters of a root.
 */
export class Hebrew {
  private static readonly NIQQUD = /[\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4-\u05C7]/g;
  private static readonly FINALS: Record<string, string> = { "\u05DA": "\u05DB", "\u05DD": "\u05DE", "\u05DF": "\u05E0", "\u05E3": "\u05E4", "\u05E5": "\u05E6" };
  private static readonly H = "\\u0590-\\u05FF\\uFB1D-\\uFB4F";
  private static readonly RUN = new RegExp(`[${Hebrew.H}][${Hebrew.H}"'\u05F3\u05F4]*(?:[ ,.?!:;]{1,2}(?=[${Hebrew.H}])[${Hebrew.H}"'\u05F3\u05F4]*)*`, "g");

  static norm(s: string): string { return s.normalize("NFC").trim(); }
  static strip(s: string): string { return s.normalize("NFD").replace(Hebrew.NIQQUD, "").normalize("NFC"); }
  static has(s: string): boolean { return new RegExp(`[${Hebrew.H}]`).test(s); }

  /** Comparison key: no points, no final forms, no punctuation or spaces. */
  static key(s: string): string {
    return Hebrew.strip(s).replace(/[\u05DA\u05DD\u05DF\u05E3\u05E5]/g, (c) => Hebrew.FINALS[c] as string).replace(/[^\u05D0-\u05EA\u05BE]/g, "");
  }
  static tokens(s: string): string[] { return s.split(/\s+/).filter(Boolean); }

  /** Forgiving comparison for typed transliteration: case, apostrophes, ch/kh, doubled letters and spaces are ignored. */
  static foldTr(s: string): string {
    return s.toLowerCase().replace(/[\u2019'`\-\s,.?!]/g, "").replace(/ch/g, "kh").replace(/(.)\1+/g, "$1").replace(/ee/g, "i").replace(/ay/g, "ai").replace(/ei/g, "ai");
  }

  static distance(a: string, b: string): number {
    const m = a.length, n = b.length;
    const d: number[][] = Array.from({ length: m + 1 }, (_, i) => [i, ...Array<number>(n).fill(0)]);
    for (let j = 1; j <= n; j++) (d[0] as number[])[j] = j;
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
      (d[i] as number[])[j] = Math.min((d[i - 1] as number[])[j] as number + 1, (d[i] as number[])[j - 1] as number + 1, (d[i - 1] as number[])[j - 1] as number + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    return (d[m] as number[])[n] as number;
  }

  /** Splits mixed English and Hebrew text so every Hebrew run can be isolated from the left to right text around it. */
  static segments(text: string): Segment[] {
    const out: Segment[] = [];
    let last = 0;
    for (const m of text.matchAll(new RegExp(Hebrew.RUN.source, "g"))) {
      const i = m.index ?? 0;
      if (i > last) out.push({ t: text.slice(last, i), he: false });
      out.push({ t: m[0], he: true });
      last = i + m[0].length;
    }
    if (last < text.length) out.push({ t: text.slice(last), he: false });
    return out;
  }
}
