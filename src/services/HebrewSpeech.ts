/**
 * Text to speech through the device's Hebrew voice (iPhone and Android ship one). Degrades gracefully when no voice
 * exists. iOS Safari starts speech only after the page has spoken once from inside a real tap, so the engine is primed
 * with a silent utterance on the first genuine touch (touchend, pointerup or click; not touchstart or pointerdown).
 */
export class HebrewSpeech {
  private voice: SpeechSynthesisVoice | null = null;
  private listeners = new Set<() => void>();
  private unlocked = false;
  private priming = false;
  private readonly events = ["touchend", "pointerup", "click"] as const;
  private readonly onGesture = (): void => this.unlock();
  enabled = true;
  rate = 0.85;

  constructor() {
    if (!HebrewSpeech.supported) return;
    const load = (): void => {
      const found = window.speechSynthesis.getVoices().find((v) => /^(he|iw)([-_]|$)/i.test(v.lang)) ?? null;
      if (found !== this.voice) { this.voice = found; this.listeners.forEach((l) => l()); }
    };
    load();
    window.speechSynthesis.addEventListener?.("voiceschanged", load);
    for (const t of this.events) document.addEventListener(t, this.onGesture, { capture: true, passive: true });
  }

  static get supported(): boolean { return typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window; }
  get available(): boolean { return this.enabled && !!this.voice; }
  onChange(fn: () => void): () => void { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }

  private markUnlocked(): void {
    this.unlocked = true; this.priming = false;
    for (const t of this.events) document.removeEventListener(t, this.onGesture, { capture: true });
  }
  unlock(): void {
    if (this.unlocked || this.priming || !HebrewSpeech.supported) return;
    this.priming = true;
    try {
      const u = new SpeechSynthesisUtterance(".");
      u.volume = 0;
      if (this.voice) { u.voice = this.voice; u.lang = this.voice.lang; }
      u.onstart = () => this.markUnlocked();
      u.onend = () => this.markUnlocked();
      u.onerror = () => { this.priming = false; };
      window.speechSynthesis.speak(u);
      window.setTimeout(() => { this.priming = false; }, 1500);
    } catch { this.priming = false; }
  }

  speak(text: string, slow = false): void {
    if (!this.enabled || !HebrewSpeech.supported || !text) return;
    const synth = window.speechSynthesis;
    const say = (): void => {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = this.voice?.lang ?? "he-IL";
      if (this.voice) u.voice = this.voice;
      u.rate = slow ? this.rate * 0.6 : this.rate;
      synth.speak(u);
    };
    try {
      if (synth.speaking || synth.pending) { synth.cancel(); window.setTimeout(say, 80); } else say();
    } catch { /* speech unavailable */ }
  }
}
