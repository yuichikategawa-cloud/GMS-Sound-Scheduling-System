/// <reference lib="deno.ns" />

const [workspaceCss, swapDialogCss] = await Promise.all([
  Deno.readTextFile(
    new URL("../../src/features/schedule/components/ScheduleWorkspace.css", import.meta.url),
  ),
  Deno.readTextFile(
    new URL("../../src/features/schedule/components/ScheduleWorkspace-SwapDialog.css", import.meta.url),
  ),
]);
const css = workspaceCss + "\\n" + swapDialogCss;

Deno.test("direct swap modal styles its destination flow and validation state responsively", () => {
  for (const fragment of [
    ".swap-modal .swap-flow-fields{",
    ".swap-modal .swap-flow-fields select{",
    ".swap-modal .swap-flow-service,",
    ".swap-modal .swap-validation-message{",
    ':root[data-theme="dark"] .swap-modal .swap-validation-message{',
    "@media(max-width:520px){.swap-modal .swap-exchange-preview",
  ]) {
    if (!css.includes(fragment)) {
      throw new Error("Missing responsive direct-swap style: " + fragment);
    }
  }
});
