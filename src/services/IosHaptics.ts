/**
 * iPhone haptics. Safari has no Vibration API; the only Taptic hook is a native <input type="checkbox" switch>, which
 * ticks when the user's own tap toggles it. Since iOS 26.5 a script-made click on such a switch no longer ticks.
 *
 * Why taps used to lock up: the old overlay was the switch itself, laid over each control. WebKit marks a touch that
 * starts on a native switch as handled (it tracks the finger to drag the thumb), so the touch could not scroll, a tap
 * that drifted a few pixels became a thumb drag with no click, and the gesture state could stay stuck, leaving the tab
 * bar and the page unresponsive. The fix: the overlay is now a plain transparent <label> that wraps a hidden switch.
 * A label has no touch handling of its own, so scrolling and taps behave normally; iOS turns a tap into a trusted
 * click on the label, which activates the switch (the haptic) and bubbles to the real control as its normal click.
 */
const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
export const isIOS =
  /iP(hone|od|ad)/.test(ua) || (typeof navigator !== "undefined" && navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

let lastOverlayTick = 0;
/** True just after an overlay switch ticked, so the script fallback stays quiet instead of doubling up. */
export const overlayTickedRecently = (): boolean => Date.now() - lastOverlayTick < 300;

let fallback: HTMLLabelElement | null = null;
/** Works on iOS 17.4 to 26.4 for moments with no tap (results, errors). Ignored by newer iOS. */
let lastFallback = 0;
export function iosFallbackTick(): void {
  if (typeof document === "undefined" || overlayTickedRecently() || Date.now() - lastFallback < 80) return;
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

const HOSTS = "button, a[href]";
const SKIP = "[data-no-hx]";

const isOff = (host: HTMLElement): boolean => (host as HTMLButtonElement).disabled === true || host.getAttribute("aria-disabled") === "true";

export function mountIosHaptics(): void {
  if (typeof document === "undefined" || !isIOS || "vibrate" in navigator) return;
  // Controls without an overlay still get the script tick (iOS 17.4 to 26.4; newer iOS ignores it).
  document.addEventListener("click", (event) => {
    if (document.documentElement.classList.contains("haptics-off")) return;
    const t = event.target as Element | null;
    if (t?.closest?.(".hx")) return;
    if (t?.closest?.("button, a[href]")) iosFallbackTick();
  });
  let queued = false;
  const decorate = (): void => {
    queued = false;
    // Remove overlays that no longer belong: disabled hosts, and strays whose host is gone.
    document.querySelectorAll<HTMLElement>(".hx").forEach((o) => {
      const host = o.parentElement;
      if (!host || isOff(host)) o.remove();
    });
    document.querySelectorAll<HTMLElement>(HOSTS).forEach((host) => {
      if (host.querySelector(":scope > .hx") || host.closest(SKIP) || isOff(host)) return;
      if (getComputedStyle(host).position === "static") host.classList.add("hx-host");
      const label = document.createElement("label");
      label.className = "hx";
      label.setAttribute("aria-hidden", "true");
      const sw = document.createElement("input");
      sw.type = "checkbox";
      sw.tabIndex = -1;
      sw.setAttribute("switch", "");
      // The label's own click already reaches the host; stop the switch's follow-up click so the host fires once.
      sw.addEventListener("click", (event) => {
        event.stopPropagation();
        lastOverlayTick = Date.now();
      });
      label.append(sw);
      host.append(label);
    });
  };
  const queue = (): void => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(decorate);
  };
  new MutationObserver(queue).observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["disabled", "aria-disabled"],
  });
  decorate();
}
