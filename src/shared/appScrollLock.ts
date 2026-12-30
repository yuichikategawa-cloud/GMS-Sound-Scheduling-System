/// <reference lib="dom" />

let activeLocks = 0;
let lockedBody: HTMLElement | null = null;
let lockedContent: HTMLElement | null = null;
let previousBodyOverflow = "";
let previousContentOverflowY = "";

/**
 * Locks document scrolling and the app's inner mobile content scroller.
 * Overlapping modal surfaces share a reference count so the final release
 * restores the original inline styles exactly once.
 */
export function lockAppScroll(): () => void {
  if (typeof document === "undefined" || !document.body) return () => {};

  if (activeLocks === 0) {
    lockedBody = document.body;
    lockedContent = document.querySelector<HTMLElement>(".app-shell .content");
    previousBodyOverflow = lockedBody.style.overflow;
    previousContentOverflowY = lockedContent?.style.overflowY ?? "";
    lockedBody.style.overflow = "hidden";
    if (lockedContent) lockedContent.style.overflowY = "hidden";
  }

  activeLocks += 1;
  let released = false;

  return () => {
    if (released) return;
    released = true;
    activeLocks -= 1;
    if (activeLocks > 0) return;

    if (lockedBody) lockedBody.style.overflow = previousBodyOverflow;
    if (lockedContent) lockedContent.style.overflowY = previousContentOverflowY;
    lockedBody = null;
    lockedContent = null;
    previousBodyOverflow = "";
    previousContentOverflowY = "";
  };
}
