/**
 * An app, not a web page: no pinch zoom and no double tap zoom. Safari ignores user-scalable=no, so this blocks the
 * gestures directly (the CSS touch-action rule in app.css does the same for browsers that honour it).
 */
export function lockZoom(): void {
  if (typeof document === "undefined") return;
  const stop = (e: Event): void => { e.preventDefault(); };
  // Safari pinch gestures.
  document.addEventListener("gesturestart", stop, { passive: false });
  document.addEventListener("gesturechange", stop, { passive: false });
  document.addEventListener("gestureend", stop, { passive: false });
  // Two finger pinch on engines that report it as a multi touch move.
  document.addEventListener("touchmove", (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  // Ctrl or Cmd + wheel and trackpad pinch on desktop.
  document.addEventListener("wheel", (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
}
