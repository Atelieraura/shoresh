/**
 * iPhone haptics. Safari has no Vibration API; the only Taptic hook is a native <input type="checkbox" switch>, which
 * ticks when it is toggled. This is a best effort script tick that works on iOS 17.4 to 26.4 and is silently ignored
 * by newer iOS.
 *
 * Why this file no longer injects anything into the page: an earlier version laid a switch (later a label wrapping a
 * switch) over every button. On iOS that overlay swallowed the touch, so after the first tap the whole screen froze:
 * the match exercise could not pick a second item, the close button and the tab bar stopped responding. Nothing is
 * added to the page DOM any more. The only element created is one hidden label in <head>, never touched by the user.
 */
const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
export const isIOS =
  /iP(hone|od|ad)/.test(ua) || (typeof navigator !== "undefined" && navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

let fallback: HTMLLabelElement | null = null;
/** Works on iOS 17.4 to 26.4 for moments with no tap (results, errors). Ignored by newer iOS. */
let lastFallback = 0;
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


export function mountIosHaptics(): void {
  if (typeof document === "undefined" || !isIOS || "vibrate" in navigator) return;
  // Remove overlays left behind by an older build that is still in memory, so no stale layer can block taps.
  document.querySelectorAll(".hx").forEach((o) => o.remove());
  // Passive and capture-free: a tick after any tap on a button or link. It never touches the event or the target.
  document.addEventListener("click", (event) => {
    if (document.documentElement.classList.contains("haptics-off")) return;
    const t = event.target as Element | null;
    if (t?.closest?.("button:not(:disabled), a[href]")) iosFallbackTick();
  }, { passive: true });
}
