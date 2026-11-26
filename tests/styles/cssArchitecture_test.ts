/// <reference lib="deno.ns" />

import { readScheduleStyles } from "./styleOwnership/helpers.ts";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function collectCssFiles(directory: string): Promise<string[]> {
  const files: string[] = [];
  for await (const entry of Deno.readDir(directory)) {
    const path = directory + "/" + entry.name;
    if (entry.isDirectory) files.push(...await collectCssFiles(path));
    else if (entry.isFile && entry.name.endsWith(".css")) files.push(path);
  }
  return files.sort();
}

function stripCssComments(source: string): string {
  let result = "";
  let quote = "";
  let escaped = false;
  for (let index = 0; index < source.length; index++) {
    const character = source[index];
    const next = source[index + 1];

    if (quote) {
      result += character;
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === quote) quote = "";
      continue;
    }

    if (character === "'" || character === '"' || character === "\u0060") {
      quote = character;
      result += character;
      continue;
    }

    if (character === "/" && next === "*") {
      index += 2;
      while (index < source.length && !(source[index] === "*" && source[index + 1] === "/")) index++;
      if (index < source.length) index++;
      result += " ";
      continue;
    }

    result += character;
  }
  return result;
}

function cssStructureErrors(source: string): string[] {
  const errors: string[] = [];
  const stack: Array<{ character: string; index: number }> = [];
  let quote = "";
  let escaped = false;
  let comment = false;

  for (let index = 0; index < source.length; index++) {
    const character = source[index];
    const next = source[index + 1];

    if (comment) {
      if (character === "*" && next === "/") {
        comment = false;
        index++;
      }
      continue;
    }

    if (quote) {
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === quote) quote = "";
      continue;
    }

    if (character === "/" && next === "*") {
      comment = true;
      index++;
      continue;
    }

    if (character === "'" || character === '"') {
      quote = character;
      continue;
    }

    if (character === "{" || character === "(" || character === "[") {
      stack.push({ character, index });
      continue;
    }

    if (character === "}" || character === ")" || character === "]") {
      const expected = character === "}" ? "{" : character === ")" ? "(" : "[";
      const opening = stack.pop();
      if (!opening || opening.character !== expected) {
        errors.push("Unexpected " + character + " at character " + index + ".");
      }
    }
  }

  if (comment) errors.push("Unterminated CSS comment.");
  if (quote) errors.push("Unterminated CSS string.");
  for (const opening of stack) {
    errors.push("Unclosed " + opening.character + " at character " + opening.index + ".");
  }
  return errors;
}

function normalizeRepoPath(path: string): string {
  const parts: string[] = [];
  for (const segment of path.replace(/\\/g, "/").split("/")) {
    if (!segment || segment === ".") continue;
    if (segment === "..") parts.pop();
    else parts.push(segment);
  }
  return parts.join("/");
}

function importedCssPaths(source: string): string[] {
  const clean = stripCssComments(source);
  return [...clean.matchAll(/@import\s+(?:url\(\s*)?["']([^"']+)["']/gi)]
    .map(match => match[1]);
}

function cssDiagnostics(source: string): {
  important: number;
  hardCodedHexColors: number;
  duplicateSelectorGroups: number;
} {
  const clean = stripCssComments(source);
  const important = (clean.match(/!important\b/gi) ?? []).length;
  const hardCodedHexColors = [...clean.matchAll(
    /(?:^|[;{]\s*)(?:color|background(?:-color)?|border(?:-[\w-]+)?-color|outline-color|fill|stroke)\s*:\s*([^;{}]+)/gim,
  )].reduce((total, match) => total + (match[1].match(/#[0-9a-f]{3,8}\b/gi) ?? []).length, 0);

  const selectors = new Map<string, number>();
  const ruleHeads = [...clean.matchAll(/(?:^|[{}])\s*([^{}]+)\{/g)]
    .map(match => match[1].trim())
    .filter(header => header.length > 0 && !header.startsWith("@"));
  for (const selector of ruleHeads) selectors.set(selector, (selectors.get(selector) ?? 0) + 1);

  return {
    important,
    hardCodedHexColors,
    duplicateSelectorGroups: [...selectors.values()].filter(count => count > 1).length,
  };
}

Deno.test("all application stylesheets have balanced CSS structure", async () => {
  const files = await collectCssFiles("src");
  assert(files.length > 0, "Expected application CSS files under src.");

  const violations: string[] = [];
  let important = 0;
  let hardCodedHexColors = 0;
  let duplicateSelectorGroups = 0;
  const scheduleManifest = await Deno.readTextFile("src/features/schedule/components/ScheduleWorkspace.css");
  const scheduleModules = new Set(importedCssPaths(scheduleManifest).map(specifier =>
    normalizeRepoPath("src/features/schedule/components/" + specifier)
  ));

  for (const path of files) {
    const source = await Deno.readTextFile(path);
    const errors = cssStructureErrors(source);
    for (const error of errors) violations.push(path + ": " + error);

    const metrics = cssDiagnostics(source);
    important += metrics.important;
    hardCodedHexColors += metrics.hardCodedHexColors;
    if (!scheduleModules.has(path)) duplicateSelectorGroups += metrics.duplicateSelectorGroups;
  }

  // Count Schedule diagnostics across the complete manifest, not only within
  // each transitional file, so splitting the stylesheet cannot hide duplicates.
  const scheduleMetrics = cssDiagnostics(await readScheduleStyles());
  duplicateSelectorGroups += scheduleMetrics.duplicateSelectorGroups;
  console.info(
    "[css-architecture] Schedule: " + scheduleMetrics.important + " !important declarations; " +
      scheduleMetrics.hardCodedHexColors + " hard-coded hex color values; " +
      scheduleMetrics.duplicateSelectorGroups + " repeated selector groups (diagnostic only).",
  );

  console.info(
    "[css-architecture] " + files.length + " stylesheets; " +
      important + " !important declarations; " +
      hardCodedHexColors + " hard-coded hex color values; " +
      duplicateSelectorGroups + " repeated selector groups (diagnostic only).",
  );

  assert(
    violations.length === 0,
    "Application stylesheets contain unbalanced CSS structure:\n" + violations.join("\n"),
  );
});

Deno.test("ScheduleWorkspace CSS manifest preserves the legacy cascade import order", async () => {
  const manifest = await Deno.readTextFile("src/features/schedule/components/ScheduleWorkspace.css");
  const expected = [
    "./schedule-workspace/01-workspace-controls.css",
    "./schedule-workspace/02-dark-theme-overrides.css",
    "./schedule-workspace/03-daily-overview-foundation.css",
    "./schedule-workspace/04-calendar-and-personal-schedule.css",
    "./schedule-workspace/05-generation-and-location-controls.css",
    "./schedule-workspace/06-bulk-assignment-center.css",
    "./schedule-workspace/07-assignment-overview.css",
    "./schedule-workspace/08-schedule-workspace-and-matrix.css",
    "./schedule-workspace/09-assignment-matrix-refinements.css",
    "./schedule-workspace/10-daily-overview-and-schedule-cards.css",
    "./schedule-workspace/11-assignment-dark-theme.css",
    "./schedule-workspace/12-responsive-controls-and-manual-tools.css",
    "./schedule-workspace/13-calendar-agenda-and-church-identity.css",
    "./schedule-workspace/14-assignment-selectors-and-feedback.css",
    "./schedule-workspace/15-schedule-typography.css",
  ];
  const actual = importedCssPaths(manifest);
  assert(
    JSON.stringify(actual) === JSON.stringify(expected),
    "ScheduleWorkspace.css must import all extracted modules in their original cascade order.",
  );
  for (const specifier of actual) {
    const path = normalizeRepoPath("src/features/schedule/components/" + specifier);
    const source = await Deno.readTextFile(path);
    assert(source.trim().length > 0, "Schedule CSS module must exist and contain styles: " + path);
  }
});


Deno.test("Schedule dialog styles are owned by the ScheduleDialogs component", async () => {
  const component = await Deno.readTextFile("src/features/schedule/components/ScheduleDialogs.tsx");
  assert(
    component.includes('import "./ScheduleDialogs.css";'),
    "ScheduleDialogs.tsx must import its component-owned stylesheet.",
  );
  const stylesheet = await Deno.readTextFile("src/features/schedule/components/ScheduleDialogs.css");
  assert(stylesheet.trim().length > 0, "ScheduleDialogs.css must contain the extracted dialog rules.");
});

Deno.test("Schedule management pagination styles are owned by ScheduleManagementPanels", async () => {
  const component = await Deno.readTextFile("src/features/schedule/components/ScheduleManagementPanels.tsx");
  assert(
    component.includes('import "./ScheduleManagementPanels.css";'),
    "ScheduleManagementPanels.tsx must import its component-owned stylesheet.",
  );
  const stylesheet = await Deno.readTextFile("src/features/schedule/components/ScheduleManagementPanels.css");
  assert(
    stylesheet.includes(".bulk-pagination{") &&
      stylesheet.includes("@media(max-width:520px)") &&
      stylesheet.includes(".bulk-pagination .btn{"),
    "ScheduleManagementPanels.css must retain the desktop and mobile pagination rule group.",
  );
});

Deno.test("ScheduleWorkspace component owns its calendar grouping stylesheet", async () => {
  const component = await Deno.readTextFile("src/features/schedule/components/ScheduleWorkspace.tsx");
  const stylesheet = await Deno.readTextFile("src/features/schedule/components/ScheduleWorkspaceComponent.css");
  assert(component.includes('import "./ScheduleWorkspaceComponent.css";'), "ScheduleWorkspace.tsx must import its component-owned calendar stylesheet.");
  assert(stylesheet.includes(".servant-calendar-switch{") && stylesheet.includes("@media (max-width: 600px){.servant-calendar-switch{") && stylesheet.includes(':root[data-theme="dark"] .calendar-switch{background:#202c42'), "ScheduleWorkspaceComponent.css must retain calendar grouping base, responsive and dark-theme variants.");
});

Deno.test("ScheduleManagementPanels component owns its matrix status stylesheet", async () => {
  const component = await Deno.readTextFile("src/features/schedule/components/ScheduleManagementPanels.tsx");
  const stylesheet = await Deno.readTextFile("src/features/schedule/components/ScheduleManagementMatrixStatus.css");
  assert(component.includes('import "./ScheduleManagementMatrixStatus.css";'), "ScheduleManagementPanels.tsx must import its matrix status stylesheet.");
  assert(stylesheet.includes(".bulk-matrix-status{") && stylesheet.includes(":root[data-theme=\"dark\"] .bulk-matrix-status.is-published{") && stylesheet.includes(":root[data-theme=\"dark\"] .bulk-matrix-status.is-draft{") && stylesheet.includes(".bulk-matrix-pending{") && stylesheet.includes(":root[data-theme=\"dark\"] .bulk-matrix-pending{"), "The matrix status stylesheet must retain base and dark-theme variants.");
});

Deno.test("ScheduleManagementPanels component owns its matrix header stylesheet", async () => {
  const component = await Deno.readTextFile("src/features/schedule/components/ScheduleManagementPanels.tsx");
  const stylesheet = await Deno.readTextFile("src/features/schedule/components/ScheduleManagementMatrix.css");
  assert(component.includes('import "./ScheduleManagementMatrix.css";'), "ScheduleManagementPanels.tsx must import its matrix stylesheet.");
  assert(stylesheet.includes(".bulk-matrix-toolbar{") && stylesheet.includes("@media(max-width:700px){.bulk-matrix-toolbar{align-items:flex-start;flex-direction:column}}") && stylesheet.includes(".bulk-matrix-heading-copy{") && stylesheet.includes(":root[data-theme=\"dark\"] .bulk-matrix-heading-copy small{"), "The component matrix stylesheet must retain toolbar, heading and dark-theme styles.");
});

Deno.test("Schedule CSS modules reconstruct the original Git blob byte-for-byte", async () => {
  const source = await readScheduleStyles();
  const encoder = new TextEncoder();
  const content = encoder.encode(source);
  const header = encoder.encode("blob " + content.length + "\0");
  const blob = new Uint8Array(header.length + content.length);
  blob.set(header, 0);
  blob.set(content, header.length);
  const digest = await crypto.subtle.digest("SHA-1", blob);
  const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  assert(
    hash === "a1456a13c19c5be9bb08853a2e8208df1d830b61",
    "The Schedule CSS modules and component-owned stylesheets must reconstruct the pre-split stylesheet exactly; received Git blob " + hash,
  );
});

Deno.test("Schedule selector diagnostics aggregate across the complete CSS manifest", async () => {
  const metrics = cssDiagnostics(await readScheduleStyles());
  assert(
    metrics.duplicateSelectorGroups > 0,
    "The aggregate Schedule stylesheet must report repeated selector groups across the full import graph.",
  );
});

Deno.test("feature stylesheets do not import another feature's stylesheet", async () => {
  const files = await collectCssFiles("src/features");
  const violations: string[] = [];

  for (const sourcePath of files) {
    const sourceFeature = sourcePath.split("/")[2];
    const source = await Deno.readTextFile(sourcePath);
    for (const specifier of importedCssPaths(source)) {
      if (/^(?:[a-z]+:|\/\/|#)/i.test(specifier)) continue;
      const targetPath = normalizeRepoPath(sourcePath.slice(0, sourcePath.lastIndexOf("/") + 1) + specifier);
      const targetParts = targetPath.split("/");
      if (targetParts[0] === "src" && targetParts[1] === "features" && targetParts[2] !== sourceFeature) {
        violations.push(sourcePath + " imports " + specifier + " from the " + targetParts[2] + " feature.");
      }
    }
  }

  assert(
    violations.length === 0,
    "Feature stylesheets must not depend on another feature's stylesheet:\n" + violations.join("\n"),
  );
});

Deno.test("CSS structure scanner ignores braces inside comments and strings", () => {
  const valid = [
    '.example::before { content: "}"; }',
    "/* a comment containing { [ ( */",
    ".url { background-image: url(\"https://example.test/image.svg\"); }",
    '.escaped { content: "a \\" { }"; }',
  ].join("\n");
  assert(cssStructureErrors(valid).length === 0, "CSS braces inside comments and strings must not be treated as block delimiters.");

  const invalid = ".broken { content: \"unterminated; }";
  assert(cssStructureErrors(invalid).some(error => error.includes("Unterminated CSS string.")),
    "Unterminated CSS strings must be reported.");
});

Deno.test("Schedule church-group selection actions are owned by ScheduleManagementPanels", async () => {
  const component = await Deno.readTextFile("src/features/schedule/components/ScheduleManagementPanels.tsx");
  assert(
    component.includes('import "./ScheduleManagementGroupActions.css";'),
    "ScheduleManagementPanels.tsx must import its church-group action stylesheet.",
  );
  const stylesheet = await Deno.readTextFile("src/features/schedule/components/ScheduleManagementGroupActions.css");
  assert(
    stylesheet.includes(".bulk-group-selection-actions{") &&
      stylesheet.includes(".bulk-group-selection-actions .link-btn:disabled{") &&
      stylesheet.includes("@media (max-width: 520px)"),
    "The component-owned stylesheet must retain desktop, disabled and mobile church-group selection rules.",
  );
});
