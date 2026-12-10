/**
 * Hash router with a real in-app history index, so Back always returns to the previous screen (also in the installed
 * app, where there is no browser button) and scroll position is restored. Tabs use replace so they do not pile up.
 */
export class Router {
  private listeners = new Set<() => void>();
  private scrolls = new Map<string, number>();
  private idx = 0;
  private current = "/";
  private popped = false;

  constructor() {
    if (typeof window === "undefined") return;
    try { window.history.scrollRestoration = "manual"; } catch { /* unsupported */ }
    const st = window.history.state as { i?: number } | null;
    this.idx = st?.i ?? 0;
    window.history.replaceState({ i: this.idx }, "");
    this.current = this.read();
    window.addEventListener("popstate", () => this.onPop());
  }

  private read(): string { return decodeURIComponent(window.location.hash.replace(/^#/, "")) || "/"; }
  private remember(): void { this.scrolls.set(this.current, window.scrollY); }
  private emit(): void { this.listeners.forEach((l) => l()); }

  private onPop(): void {
    this.remember();
    const st = window.history.state as { i?: number } | null;
    if (st?.i === undefined) { window.history.replaceState({ i: this.idx }, ""); } else this.idx = st.i;
    this.current = this.read();
    this.popped = true;
    this.emit();
  }

  get path(): string { return this.current; }
  get parts(): string[] { return this.current.split("/").filter(Boolean); }
  get canGoBack(): boolean { return this.idx > 0; }

  go(path: string, replace = false): void {
    if (path === this.current) return;
    this.remember();
    if (replace) window.history.replaceState({ i: this.idx }, "", "#" + path);
    else { this.idx += 1; window.history.pushState({ i: this.idx }, "", "#" + path); }
    this.current = this.read();
    this.popped = false;
    this.emit();
  }

  back(fallback = "/"): void {
    if (this.idx > 0) window.history.back();
    else this.go(fallback, true);
  }

  /** Scroll offset for the screen that was just shown: restored on Back, zero on a new screen. */
  consumeScroll(): number {
    const y = this.popped ? this.scrolls.get(this.current) ?? 0 : 0;
    this.popped = false;
    return y;
  }

  subscribe = (fn: () => void): (() => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
}
