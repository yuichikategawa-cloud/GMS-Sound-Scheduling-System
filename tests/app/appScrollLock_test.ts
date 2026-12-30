import { lockAppScroll } from "../../src/shared/appScrollLock.ts";

Deno.test("app scroll locks are reference-counted and restore original overflow styles", () => {
  const root = globalThis as unknown as Record<string, unknown>;
  const originalDescriptor = Object.getOwnPropertyDescriptor(root, "document");
  const body = { style: { overflow: "auto" } };
  const content = { style: { overflowY: "scroll" } };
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
    if (body.style.overflow !== "auto" || content.style.overflowY !== "scroll") {
      throw new Error("The final release must restore the exact original inline overflow styles.");
    }

    releaseSecond();
    if (body.style.overflow !== "auto" || content.style.overflowY !== "scroll") {
      throw new Error("A release callback must be idempotent.");
    }
  } finally {
    if (originalDescriptor) Object.defineProperty(root, "document", originalDescriptor);
    else Reflect.deleteProperty(root, "document");
  }
});
