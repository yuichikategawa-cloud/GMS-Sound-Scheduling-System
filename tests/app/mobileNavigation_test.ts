/// <reference lib="deno.ns" />

import { lockAppScroll } from "../../src/shared/appScrollLock.ts";

const component = await Deno.readTextFile("src/app/components/MobileNavigation.tsx");
const scrollLock = await Deno.readTextFile("src/shared/appScrollLock.ts");

Deno.test("mobile More navigation supports dialog semantics, Escape and keyboard focus containment", () => {
  for (const fragment of [
    'role="dialog"',
    'aria-modal="true"',
    'aria-labelledby="mobile-more-heading"',
    'aria-controls="mobile-more-menu"',
    'event.key === "Escape"',
    'event.shiftKey && document.activeElement === first',
    'document.activeElement === last',
    'trigger?.focus()',
    'focusable()?.[0]?.focus()',
  ]) {
    if (!component.includes(fragment)) throw new Error("Mobile More menu is missing keyboard/accessibility behavior: " + fragment);
  }
});

Deno.test("mobile More sheet locks the underlying app content while open", () => {
  if (!component.includes('import { lockAppScroll } from "../../shared/appScrollLock";') ||
    !component.includes("const releaseScrollLock = lockAppScroll();") ||
    !scrollLock.includes('document.querySelector<HTMLElement>(".app-shell .content")')) {
    throw new Error("The More sheet must lock the underlying mobile content scroller while its modal is open.");
  }
});

Deno.test("app scroll locks are reference-counted and restore original overflow styles", () => {
  const root = globalThis as unknown as Record<string, unknown>;
  const originalDescriptor = Object.getOwnPropertyDescriptor(root, "document");
  const body = { style: { overflow: "auto" as string } };
  const content = { style: { overflowY: "scroll" as string } };
  const fakeDocument = {
    body,
    querySelector: (selector: string) => selector === ".app-shell .content" ? content : null,
  };
  Object.defineProperty(root, "document", { configurable: true, writable: true, value: fakeDocument });

  try {
    const releaseFirst = lockAppScroll();
    if (body.style.overflow !== "hidden" || content.style.overflowY !== "hidden") {
      throw new Error("The first lock must disable document and app-content scrolling.");
    }

    const releaseSecond = lockAppScroll();
    releaseFirst();
    if (body.style.overflow !== "hidden" || content.style.overflowY !== "hidden") {
      throw new Error("Releasing one of two locks must not unlock the remaining modal.");
    }

    releaseSecond();
    if (String(body.style.overflow) !== "auto" || String(content.style.overflowY) !== "scroll") {
      throw new Error("The final release must restore the exact original inline overflow styles.");
    }

    releaseSecond();
    if (String(body.style.overflow) !== "auto" || String(content.style.overflowY) !== "scroll") {
      throw new Error("A release callback must be idempotent.");
    }
  } finally {
    if (originalDescriptor) Object.defineProperty(root, "document", originalDescriptor);
    else Reflect.deleteProperty(root, "document");
  }
});
