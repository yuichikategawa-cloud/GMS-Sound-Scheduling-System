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
    ".escaped { content: \"a \\\\\" { } \\\\\" b\"; }",
  ].join("\n");
  assert(cssStructureErrors(valid).length === 0, "CSS braces inside comments and strings must not be treated as block delimiters.");

  const invalid = ".broken { content: \"unterminated; }";
  assert(cssStructureErrors(invalid).some(error => error.includes("Unterminated CSS string.")),
    "Unterminated CSS strings must be reported.");
});
