import { iosFallbackTick, isIOS } from "./IosHaptics.ts";

type Tone = { f: number; t: number; d: number; g?: number };

/** Tiny synthesized sound set (no audio files) and light haptics. Quiet by design. */
export class Feedback {
  soundOn = true;
  hapticsOn = true;
  private ctx: AudioContext | null = null;

  private context(): AudioContext | null {
    if (!this.soundOn) return null;
    try {
      const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!C) return null;
      this.ctx ??= new C();
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return this.ctx;
    } catch { return null; }
  }
  private play(tones: Tone[]): void {
    const ctx = this.context();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    for (const n of tones) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = n.f;
      g.gain.setValueAtTime(0.0001, t0 + n.t);
      g.gain.exponentialRampToValueAtTime(n.g ?? 0.05, t0 + n.t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.t + n.d);
      o.connect(g).connect(ctx.destination);
      o.start(t0 + n.t);
      o.stop(t0 + n.t + n.d + 0.05);
    }
  }
  private buzz(p: number | number[]): void {
    if (!this.hapticsOn) return;
    try {
      if ("vibrate" in navigator) navigator.vibrate(p);
      else if (isIOS) {
        // Safari has no Vibration API. The only Taptic hook is a native switch input (see IosHaptics.ts).
        iosFallbackTick();
        if (Array.isArray(p) && p.length > 2) window.setTimeout(iosFallbackTick, 90);
      }
    } catch { /* unsupported */ }
  }
  tap(): void { this.play([{ f: 440, t: 0, d: 0.06, g: 0.025 }]); this.buzz(8); }
  correct(): void { this.play([{ f: 523.25, t: 0, d: 0.16 }, { f: 659.25, t: 0.08, d: 0.22 }]); this.buzz(12); }
  near(): void { this.play([{ f: 440, t: 0, d: 0.2 }]); this.buzz(18); }
  wrong(): void { this.play([{ f: 196, t: 0, d: 0.22, g: 0.06 }]); this.buzz([22, 40, 22]); }
  complete(): void { this.play([523.25, 659.25, 783.99, 1046.5].map((f, i) => ({ f, t: i * 0.1, d: 0.35 }))); this.buzz([20, 30, 40]); }
}
