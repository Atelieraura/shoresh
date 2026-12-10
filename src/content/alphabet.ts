export interface Letter { he: string; name: string; say: string; sound: string; final: boolean }
const L = (he: string, name: string, say: string, sound: string, final = false): Letter => ({ he, name, say, sound, final });

/** The 22 letters plus the 5 final forms. `say` is the Hebrew spelling of the letter name, which text to speech reads cleanly. */
export const LETTERS: Letter[] = [
  L("\u05D0", "alef", "\u05D0\u05DC\u05E3", "Silent. It only carries a vowel, like the pause in uh-oh."),
  L("\u05D1", "bet", "\u05D1\u05D9\u05EA", "b as in boy. Without the dot it says v."),
  L("\u05D2", "gimel", "\u05D2\u05D9\u05DE\u05DC", "g as in go."),
  L("\u05D3", "dalet", "\u05D3\u05DC\u05EA", "d as in dog."),
  L("\u05D4", "he", "\u05D4\u05D0", "h as in hat. At the end of a word it is often silent."),
  L("\u05D5", "vav", "\u05D5\u05D0\u05D5", "v as in van. It also writes the vowels o and u."),
  L("\u05D6", "zayin", "\u05D6\u05D9\u05DF", "z as in zoo."),
  L("\u05D7", "chet", "\u05D7\u05D9\u05EA", "A throat sound like ch in Bach."),
  L("\u05D8", "tet", "\u05D8\u05D9\u05EA", "t as in top."),
  L("\u05D9", "yod", "\u05D9\u05D5\u05D3", "y as in yes. It also writes the vowel i."),
  L("\u05DB", "kaf", "\u05DB\u05E3", "k as in key. Without the dot it says kh."),
  L("\u05DC", "lamed", "\u05DC\u05DE\u05D3", "l as in love."),
  L("\u05DE", "mem", "\u05DE\u05DD", "m as in moon."),
  L("\u05E0", "nun", "\u05E0\u05D5\u05DF", "n as in now."),
  L("\u05E1", "samech", "\u05E1\u05DE\u05DA", "s as in sun."),
  L("\u05E2", "ayin", "\u05E2\u05D9\u05DF", "Silent in most speech, or a soft throat sound."),
  L("\u05E4", "pe", "\u05E4\u05D0", "p as in pen. Without the dot it says f."),
  L("\u05E6", "tsadi", "\u05E6\u05D3\u05D9", "ts as in cats."),
  L("\u05E7", "kuf", "\u05E7\u05D5\u05E3", "k as in key."),
  L("\u05E8", "resh", "\u05E8\u05D9\u05E9", "r, made in the throat like French r."),
  L("\u05E9", "shin", "\u05E9\u05D9\u05DF", "sh as in shop. A dot on the left makes it s."),
  L("\u05EA", "tav", "\u05EA\u05D5", "t as in top."),
  L("\u05DA", "final kaf", "\u05DB\u05E3", "kh. Kaf shape used at the end of a word.", true),
  L("\u05DD", "final mem", "\u05DE\u05DD", "m. Mem shape used at the end of a word.", true),
  L("\u05DF", "final nun", "\u05E0\u05D5\u05DF", "n. Nun shape used at the end of a word.", true),
  L("\u05E3", "final pe", "\u05E4\u05D0", "f. Pe shape used at the end of a word.", true),
  L("\u05E5", "final tsadi", "\u05E6\u05D3\u05D9", "ts. Tsadi shape used at the end of a word.", true),
];

/** Letters that look alike. Used to pick convincing wrong answers at higher difficulty. */
export const LOOKALIKES: string[] = ["\u05D1\u05DB\u05E4", "\u05D3\u05E8\u05DA", "\u05D4\u05D7\u05EA", "\u05D5\u05D6\u05DF\u05D9", "\u05D2\u05E0", "\u05D8\u05DE\u05E1\u05DD", "\u05E2\u05E6\u05E5", "\u05DB\u05DA\u05E3\u05E4"];
