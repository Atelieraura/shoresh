import { Hebrew } from "../core/Hebrew.ts";

type Outcome = "started" | "blocked" | "error";
export type VoiceStatus = "off" | "unsupported" | "ready" | "unknown" | "missing" | "failed";

/**
 * Text to speech through the device's Hebrew voice (iPhone and Android ship one).
 *
 * Hard-won platform rules this class encodes:
 * - Voices load late. Chrome fires `voiceschanged`, iOS Safari often never does, and Android Chrome may list no voices at
 *   all while still speaking `he-IL`. So voices are re-read on an event, on a poll and on every gesture, and an empty
 *   voice list is treated as "unknown" (buttons stay), not as "no Hebrew voice".
 * - iOS only speaks after the page has spoken once from inside a real tap. A silent primer utterance does that on the
 *   first genuine gesture, and a real utterance never cancels a primer that is still queued (cancelling it left iOS
 *   locked forever, because the real utterance then ran from a timer, outside the tap).
 * - Chrome drops `speak()` right after `cancel()` (so we wait a beat) and garbage collects utterances that nothing
 *   references (so the current one is held), which silently kills playback and its events.
 * - Engines can stay paused or hang after the app is backgrounded, so speech is reset when the page hides or returns.
 * - A request that never starts, or errors, is retried without the explicit voice and then without vowel points. If
 *   every attempt fails the speaker buttons hide and Settings explains why, instead of buttons that do nothing.
 */
export class HebrewSpeech {
  private voice: SpeechSynthesisVoice | null = null;
  private voiceCount = 0;
  private listeners = new Set<() => void>();
  private unlocked = false;
  private primer: SpeechSynthesisUtterance | null = null;
  private current: SpeechSynthesisUtterance | null = null;
  private seq = 0;
  private failed = false;
  private readonly events = ["touchend", "pointerup", "click"] as const;
  private readonly onGesture = (): void => { this.refresh(); this.unlock(); };
  private readonly refresh = (): void => {
    if (!HebrewSpeech.supported) return;
    let all: SpeechSynthesisVoice[] = [];
    try { all = window.speechSynthesis.getVoices(); } catch { /* ignore */ }
    const score = (v: SpeechSynthesisVoice): number => (/^he[-_]IL$/i.test(v.lang) ? 2 : 0) + (v.localService ? 1 : 0);
    const found = all.filter((v) => /^(he|iw)([-_]|$)/i.test(v.lang)).sort((a, b) => score(b) - score(a))[0] ?? null;
    const changed = found !== this.voice || all.length !== this.voiceCount;
    if (found !== this.voice) this.failed = false;
    this.voice = found; this.voiceCount = all.length;
    if (changed) this.notify();
  };
  enabled = true;
  rate = 0.85;
  lastError = "";

  constructor() {
    if (!HebrewSpeech.supported) return;
    const synth = window.speechSynthesis;
    if (synth.addEventListener) synth.addEventListener("voiceschanged", this.refresh); else synth.onvoiceschanged = this.refresh;
    let polls = 0;
    const poll = (): void => { this.refresh(); if (!this.voice && ++polls < 24) window.setTimeout(poll, 500); };
    poll();
    for (const t of this.events) document.addEventListener(t, this.onGesture, { capture: true, passive: true });
    document.addEventListener("visibilitychange", () => { this.reset(); });
    window.addEventListener("pageshow", () => { this.reset(); this.refresh(); });
  }

  static get supported(): boolean { return typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window; }
  /** True when speaker buttons and listening exercises make sense: a Hebrew voice exists, or the device does not list voices at all. */
  get available(): boolean { return this.enabled && HebrewSpeech.supported && !this.failed && (!!this.voice || this.voiceCount === 0); }
  get status(): VoiceStatus {
    if (!HebrewSpeech.supported) return "unsupported";
    if (!this.enabled) return "off";
    if (this.failed) return "failed";
    if (this.voice) return "ready";
    return this.voiceCount === 0 ? "unknown" : "missing";
  }
  onChange(fn: () => void): () => void { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }
  private notify(): void { this.listeners.forEach((l) => l()); }

  private static get webkit(): boolean {
    const ua = navigator.userAgent;
    return /iP(hone|ad|od)/.test(ua) || (/Safari/.test(ua) && !/Chrome|Chromium|CriOS|FxiOS|Edg|Android/.test(ua));
  }

  private stopListening(): void { for (const t of this.events) document.removeEventListener(t, this.onGesture, { capture: true }); }
  private markUnlocked(): void { this.unlocked = true; this.stopListening(); }

  /** Primes iOS from inside a real gesture with a silent utterance. Never cancelled by a real utterance. */
  unlock(): void {
    if (this.unlocked || this.primer || !HebrewSpeech.supported) return;
    try {
      const u = new SpeechSynthesisUtterance(".");
      u.volume = 0;
      u.lang = this.voice?.lang ?? "he-IL";
      if (this.voice) u.voice = this.voice;
      u.onstart = () => this.markUnlocked();
      u.onend = () => { if (this.primer === u) this.primer = null; this.markUnlocked(); };
      u.onerror = () => { if (this.primer === u) this.primer = null; };
      this.primer = u;
      window.speechSynthesis.speak(u);
    } catch { this.primer = null; }
  }

  /** Stops anything playing and clears a stuck or paused engine. */
  private reset(): void {
    if (!HebrewSpeech.supported) return;
    try { const s = window.speechSynthesis; s.cancel(); if (s.paused) s.resume(); } catch { /* ignore */ }
    this.current = null; this.primer = null;
  }

  private plans(text: string): { text: string; voice: boolean }[] {
    const plain = Hebrew.strip(text);
    const out: { text: string; voice: boolean }[] = [];
    if (this.voice) out.push({ text, voice: true });
    out.push({ text, voice: false });
    if (plain && plain !== text) { if (this.voice) out.push({ text: plain, voice: true }); out.push({ text: plain, voice: false }); }
    return out;
  }

  /** Plays one utterance and resolves when it has started, been blocked (no user gesture yet) or failed. */
  private say(text: string, withVoice: boolean, slow: boolean): Promise<Outcome> {
    return new Promise((resolve) => {
      const synth = window.speechSynthesis;
      let settled = false;
      let timer = 0;
      const finish = (o: Outcome): void => { if (settled) return; settled = true; window.clearTimeout(timer); resolve(o); };
      try {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = this.voice?.lang ?? "he-IL";
        if (withVoice && this.voice) u.voice = this.voice;
        u.rate = slow ? this.rate * 0.6 : this.rate;
        u.volume = 1; u.pitch = 1;
        u.onstart = () => { this.markUnlocked(); finish("started"); };
        u.onend = () => { if (this.current === u) this.current = null; finish("started"); };
        u.onerror = (e) => {
          if (this.current === u) this.current = null;
          this.lastError = e.error || "error";
          finish(e.error === "not-allowed" ? "blocked" : "error");
        };
        timer = window.setTimeout(() => {
          if (synth.speaking && !synth.paused) { finish("started"); return; }
          this.lastError = "timeout";
          try { synth.cancel(); } catch { /* ignore */ }
          finish("error");
        }, 2500);
        this.current = u; // keep a strong reference, Chrome drops events of collected utterances
        synth.speak(u);
      } catch (err) {
        this.lastError = err instanceof Error ? err.name : "error";
        finish("error");
      }
    });
  }

  /** Speaks `text`. Resolves true once audio started. A newer call supersedes an older one. */
  speak(text: string, slow = false): Promise<boolean> {
    if (!this.enabled || !HebrewSpeech.supported || !text) return Promise.resolve(false);
    const synth = window.speechSynthesis;
    const id = ++this.seq;
    const plans = this.plans(text);
    return new Promise((resolve) => {
      const attempt = (i: number): void => {
        if (id !== this.seq) { resolve(false); return; }
        const p = plans[i];
        if (!p) { this.failed = true; this.notify(); resolve(false); return; }
        void this.say(p.text, p.voice, slow).then((o) => {
          if (id !== this.seq) { resolve(false); return; }
          if (o === "started") { if (this.failed) { this.failed = false; this.notify(); } resolve(true); return; }
          if (o === "blocked") { resolve(false); return; }
          window.setTimeout(() => attempt(i + 1), 120);
        });
      };
      try {
        if (synth.paused) synth.resume();
        const primerOnly = !!this.primer && !this.current;
        if ((synth.speaking || synth.pending) && !primerOnly) {
          synth.cancel(); this.current = null;
          if (HebrewSpeech.webkit) attempt(0); else window.setTimeout(() => attempt(0), 90);
        } else attempt(0);
      } catch { this.failed = true; this.notify(); resolve(false); }
    });
  }

  /** Settings button: clears a previous failure and tries again. */
  test(): Promise<boolean> {
    this.failed = false; this.refresh(); this.notify();
    return this.speak("שָׁלוֹם");
  }
}
