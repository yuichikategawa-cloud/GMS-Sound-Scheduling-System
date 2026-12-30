/// <reference lib="deno.ns" />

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

  for (const path of files) {
    const source = await Deno.readTextFile(path);
    const errors = cssStructureErrors(source);
    for (const error of errors) violations.push(path + ": " + error);

    const metrics = cssDiagnostics(source);
    important += metrics.important;
    hardCodedHexColors += metrics.hardCodedHexColors;
    duplicateSelectorGroups += metrics.duplicateSelectorGroups;
  }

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


Deno.test("GMS typography stays on the shared font families and heading scale", async () => {
  const [tokens, base, shared, appHeader, sidebar, mobileNavigation, scheduleTabs, coverage, requests, availability, servants, scheduleDisplay, statistics] = await Promise.all([
    Deno.readTextFile("src/styles/tokens.css"),
    Deno.readTextFile("src/styles/base.css"),
    Deno.readTextFile("src/styles/shared-components.css"),
    Deno.readTextFile("src/app/components/AppHeader.css"),
    Deno.readTextFile("src/app/components/Sidebar.css"),
    Deno.readTextFile("src/app/components/MobileNavigation.css"),
    Deno.readTextFile("src/features/schedule/components/ScheduleWorkspace-Tabs.css"),
    Deno.readTextFile("src/features/coverage/components/CoverageWorkspace.css"),
    Deno.readTextFile("src/features/requests/components/RequestsInbox.css"),
    Deno.readTextFile("src/features/availability/components/AvailabilityWorkspace.css"),
    Deno.readTextFile("src/features/servants/components/ServantInformationPanel.css"),
    Deno.readTextFile("src/features/schedule/components/ScheduleDisplayComponents.tsx"),
    Deno.readTextFile("src/features/statistics/components/StatisticsPanel.tsx"),
  ]);

  for (const token of [
    "--font-family-body: 'DM Sans'",
    "--font-family-heading: 'Manrope'",
    "--type-page-title: 20px",
    "--type-page-title-compact: 18px",
    "--type-panel-title: 18px",
    "--type-panel-title-compact: 16px",
    "--type-metric: 21px",
    "--type-metric-prominent: 25px",
  ]) assert(tokens.includes(token), "Missing shared typography token: " + token);

  assert(tokens.includes("font-family: var(--font-family-body)"), "Application body text must use the shared DM Sans token.");
  assert(shared.includes("var(--motion-ease-standard)") && scheduleTabs.includes("var(--motion-ease-standard)"), "Shared buttons and Schedule tabs must use the same easing token.");
  assert(base.includes("font-family:var(--font-family-heading)") && base.includes(".type-heading{font-family:var(--font-family-heading)}"), "Primary and semantic display headings must use the shared Manrope token.");
  assert(scheduleDisplay.includes('className="daily-date type-heading"') && scheduleDisplay.includes("service-title type-heading"), "Schedule date and service headings must use the shared display-font utility.");
  assert(statistics.includes('className="type-heading"'), "Prominent statistics values must use the shared display-font utility.");
  assert(shared.includes(".toolbar h2,.list-heading h2{font-size:var(--type-page-title)"), "Shared page headings must use the page-title token.");
  assert(shared.includes(".toolbar h2{font-size:var(--type-page-title-compact)}"), "Compact page headings must use the compact page-title token.");
  assert(appHeader.includes("font-size:var(--type-app-title)"), "Desktop app title must use the app-title token.");
  assert(appHeader.includes("font-size:var(--type-app-title-compact)"), "Mobile app title must use the compact app-title token.");
  assert(sidebar.includes("font-size:var(--type-body-small)"), "Desktop navigation labels must use the shared body-small token.");
  assert(mobileNavigation.includes("font-size:var(--type-micro)"), "Mobile bottom-navigation labels must use the compact navigation token.");
  assert(scheduleTabs.includes("font-size:var(--type-body-small)"), "Schedule tabs must use the shared body-small token.");
  assert(coverage.includes("font-size:var(--type-page-title)"), "Coverage page heading must use the page-title token.");
  assert(requests.includes("font-size:var(--type-page-title)"), "Requests page heading must use the page-title token.");
  assert(availability.includes(".availability-overview-heading h2{margin:0 0 4px;font-size:var(--type-panel-title)"), "Availability overview heading must use the panel-title token.");
  assert(availability.includes(".availability-form-panel h3{font-size:var(--type-section-title)"), "Availability form section headings must use the section-title token.");
  assert(servants.includes(".servant-directory-heading h3{margin:0 0 5px;font-size:var(--type-section-title)}"), "Servant directory section headings must use the section-title token.");
  for (const selector of [".availability-form-panel .availability-mode-switch button", ".availability-quick-nav button"]) {
    const rule = availability.split(selector + "{")[1]?.split("}")[0] ?? "";
    assert(rule.includes("font-size:var(--type-button)") && !/font-size:\s*\d+px/.test(rule), selector + " must use the shared button type token.");
  }

  const cssFiles = await collectCssFiles("src");
  const unexpectedFamilies: string[] = [];
  for (const path of cssFiles) {
    const source = await Deno.readTextFile(path);
    const cleanSource = stripCssComments(source);
    const values = [...cleanSource.matchAll(/font-family\s*:\s*([^;{}]+)/gi)]
      .map(match => match[1].trim())
      .filter(value => value.toLowerCase() !== "inherit");
    const hardcodedFontShorthands = [...cleanSource.matchAll(/\bfont\s*:\s*([^;{}]+)/gi)]
      .map(match => match[1].trim())
      .filter(value => !/^(inherit|initial|unset|revert)\b/i.test(value) && /(Manrope|DM Sans|Inter|Roboto|Arial|sans-serif|serif)/i.test(value));
    if (hardcodedFontShorthands.length) unexpectedFamilies.push(path + " uses hard-coded font shorthand: " + hardcodedFontShorthands.join(", "));
    if (!values.length) continue;
    const allowed =
      path === "src/styles/tokens.css" ||
      path === "src/styles/base.css" ||
      path === "src/features/auth/components/AuthScreens.css";
    if (!allowed) unexpectedFamilies.push(path + ": " + values.join(", "));
  }
  assert(
    unexpectedFamilies.length === 0,
    "Feature styles must inherit the shared typeface; only the foundation and decorative Auth signature may define a font family:\\n" + unexpectedFamilies.join("\\n"),
  );
});

Deno.test("GMS motion primitives share easing and honor reduced-motion preferences", async () => {
  const [tokens, base, main, workspace, numberSummary, overview, cardTypography, groupedSwap, motionConfig] = await Promise.all([
    Deno.readTextFile("src/styles/tokens.css"),
    Deno.readTextFile("src/styles/base.css"),
    Deno.readTextFile("src/main.tsx"),
    Deno.readTextFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
    Deno.readTextFile("src/features/schedule/components/ScheduleDisplayComponents.tsx"),
    Deno.readTextFile("src/features/schedule/components/ScheduleManagementPanels.tsx"),
    Deno.readTextFile("src/features/schedule/components/ScheduleWorkspace-DailyServiceCardTypography.css"),
    Deno.readTextFile("src/features/requests/components/GroupedSwapOffers.tsx"),
    Deno.readTextFile("src/shared/motion.ts"),
  ]);

  assert(tokens.includes("--motion-duration-fast: 140ms"), "Shared fast-motion duration token is missing.");
  assert(tokens.includes("--motion-duration-panel: 180ms"), "Shared panel-motion duration token is missing.");
  assert(tokens.includes("--motion-ease-standard: cubic-bezier(0.22, 1, 0.36, 1)"), "Shared easing token is missing.");
  assert(base.includes("@media(prefers-reduced-motion:reduce)"), "Global reduced-motion fallback is missing.");
  assert(main.includes("<MotionConfig reducedMotion=\"user\""), "MotionConfig must respect the user's reduced-motion preference.");
  assert(main.includes("<LazyMotion features={loadMotionFeatures}"), "Motion features must load lazily.");
  assert(workspace.includes("<AnimatePresence mode=\"wait\""), "Schedule tab content should animate its exit and entry.");
  assert(workspace.includes("transition={GMS_MOTION_TRANSITION}") && main.includes("transition={GMS_MOTION_TRANSITION}"), "App-wide and Schedule transitions must share one Motion configuration.");
  assert(motionConfig.includes("duration: 0.18") && motionConfig.includes("ease: [0.22, 1, 0.36, 1]"), "Shared Motion transition must define the approved duration and easing.");
  assert(numberSummary.includes('import NumberFlow from "@number-flow/react"'), "Personal serving-day count should use NumberFlow.");
  assert(overview.includes('import NumberFlow from "@number-flow/react"'), "Assignment overview metrics should use NumberFlow.");
  assert(!/fontSize\s*:/.test(groupedSwap) && !/fontFamily\s*:/.test(groupedSwap), "Grouped swap history must not hard-code inline typography.");
  assert(!cardTypography.includes("font-size:16px!important") && !cardTypography.includes("font-size:18px!important"), "Daily service card headings must not retain competing legacy font-size overrides.");
});
