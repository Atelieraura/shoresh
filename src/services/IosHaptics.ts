/**
 * iPhone haptics. Safari has no Vibration API. The only Taptic hook is a native <input type="checkbox" switch>.
 * Script-made clicks on it work on iOS 17.4 to 26.4 only; Apple closed that in 26.5, where the switch ticks only when
 * the user's own finger toggles it. So on current iOS a transparent native switch has to sit over each control.
 *
 * Why an overlay used to freeze the app, and what is different now:
 *  1. The old overlay was injected into every button by a MutationObserver that fought React's re-renders, and a
 *     drifting tap became a switch drag with no click. Here the switch is added once per button, only after React has
 *     finished a frame, and never to a control that is disabled or off-screen UI such as the keyboard keys of an input.
 *  2. The switch is a real, full-size, invisible control (opacity 0, not display/visibility hidden, not
 *     pointer-events none), the way iOS expects a switch to be, so WebKit can finish its touch tracking normally.
 *  3. Its click bubbles to the host button as the one normal click. The switch is reset to off each time, so the next
 *     tap is a fresh toggle.
 *  4. A watchdog: if taps stop producing clicks, the overlay is removed for good (saved in localStorage) and the app
 *     falls back to plain buttons. The app can never stay frozen because of haptics.
 */
const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
export const isIOS =
  /iP(hone|od|ad)/.test(ua) || (typeof navigator !== "undefined" && navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

const KILL_KEY = "shoresh.haptics.overlay.off";
const OVERLAY = "hx";

let fallback: HTMLLabelElement | null = null;
let lastFallback = 0;
/** Script tick for iOS 17.4 to 26.4 (moments without a tap, such as results). Ignored by newer iOS. */
export function iosFallbackTick(): void {
  if (typeof document === "undefined" || Date.now() - lastFallback < 80) return;
  lastFallback = Date.now();
  if (!fallback) {
    const label = document.createElement("label");
    label.setAttribute("aria-hidden", "true");
    label.style.display = "none";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.setAttribute("switch", "");
    label.appendChild(input);
    document.head.appendChild(label);
    fallback = label;
  }
  fallback.click();
}

const safeGet = (): string | null => { try { return window.localStorage.getItem(KILL_KEY); } catch { return null; } };
const safeSet = (): void => { try { window.localStorage.setItem(KILL_KEY, "1"); } catch { /* private mode */ } };

const isOff = (host: HTMLElement): boolean => (host as HTMLButtonElement).disabled === true || host.getAttribute("aria-disabled") === "true";

export function mountIosHaptics(): void {
  if (typeof document === "undefined" || !isIOS || "vibrate" in navigator) return;
  // Clear any overlay left by an older build still in memory.
  document.querySelectorAll("." + OVERLAY).forEach((o) => o.remove());
  document.documentElement.classList.add("ios");

  // Script tick for older iOS; on 26.5+ it does nothing, and the overlay below provides the haptic.
  let overlayOn = safeGet() !== "1";
  document.addEventListener("click", (event) => {
    if (document.documentElement.classList.contains("haptics-off")) return;
    const t = event.target as Element | null;
    if (t instanceof HTMLElement && t.classList.contains(OVERLAY)) return;
    if (t?.closest?.("button:not(:disabled), a[href]")) iosFallbackTick();
  }, { passive: true });

  if (!overlayOn) return;

  const disableOverlay = (): void => {
    overlayOn = false;
    safeSet();
    observer.disconnect();
    document.documentElement.classList.add("hx-dead");
    document.querySelectorAll("." + OVERLAY).forEach((o) => o.remove());
  };

  // Watchdog: a quick, still tap that lands on an overlay must produce a click on its host. Two misses in a row and the
  // overlay is dropped, so a stuck touch state can never trap the user.
  let misses = 0;
  let pending: { x: number; y: number; t: number; moved: boolean; timer: number } | null = null;
  document.addEventListener("click", () => { misses = 0; if (pending) { window.clearTimeout(pending.timer); pending = null; } }, true);
  document.addEventListener("touchstart", (e) => {
    const target = e.target as Element | null;
    if (!overlayOn || e.touches.length !== 1 || !target?.classList?.contains(OVERLAY)) return;
    const p = e.touches[0]!;
    if (pending) window.clearTimeout(pending.timer);
    pending = { x: p.clientX, y: p.clientY, t: Date.now(), moved: false, timer: 0 };
  }, { passive: true, capture: true });
  document.addEventListener("touchmove", (e) => {
    const p = e.touches[0];
    if (pending && p && Math.hypot(p.clientX - pending.x, p.clientY - pending.y) > 8) pending.moved = true;
  }, { passive: true, capture: true });
  document.addEventListener("touchend", () => {
    const cur = pending;
    if (!cur || cur.moved || Date.now() - cur.t > 450) { pending = null; return; }
    cur.timer = window.setTimeout(() => {
      if (pending !== cur) return;
      pending = null;
      misses += 1;
      if (misses >= 2) disableOverlay();
    }, 700);
  }, { passive: true, capture: true });
  document.addEventListener("touchcancel", () => { if (pending) window.clearTimeout(pending.timer); pending = null; }, { passive: true, capture: true });

  let queued = false;
  const decorate = (): void => {
    queued = false;
    if (!overlayOn) return;
    document.querySelectorAll<HTMLElement>("." + OVERLAY).forEach((o) => {
      const host = o.parentElement;
      if (!host || isOff(host)) o.remove();
    });
    document.querySelectorAll<HTMLElement>("button, a[href]").forEach((host) => {
      if (host.querySelector(":scope > ." + OVERLAY) || isOff(host) || host.closest("[data-no-hx]")) return;
      const sw = document.createElement("input");
      sw.type = "checkbox";
      sw.setAttribute("switch", "");
      sw.className = OVERLAY;
      sw.tabIndex = -1;
      sw.setAttribute("aria-hidden", "true");
      // Stay a single click on the host; reset so every tap is a fresh toggle.
      sw.addEventListener("click", () => { window.setTimeout(() => { sw.checked = false; }, 0); lastTick = Date.now(); });
      host.append(sw);
    });
  };
  let lastTick = 0;
  void lastTick;
  const queue = (): void => {
    if (queued || !overlayOn) return;
    queued = true;
    // Two frames: let React finish committing before touching its DOM.
    requestAnimationFrame(() => requestAnimationFrame(decorate));
  };
  const observer = new MutationObserver((records) => {
    // Ignore our own insertions so we never loop.
    if (records.every((r) => [...r.addedNodes, ...r.removedNodes].every((n) => n instanceof HTMLElement && n.classList.contains(OVERLAY)))) return;
    queue();
  });
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled", "aria-disabled"] });
  decorate();
}
