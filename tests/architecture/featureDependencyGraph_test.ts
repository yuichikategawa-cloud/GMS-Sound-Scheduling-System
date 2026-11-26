/// <reference lib="deno.ns" />

type PathAlias = { pattern: string; targets: string[] };
type ImportEdge = { source: string; specifier: string; target: string };

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function collectTypeScriptFiles(directory: string): Promise<string[]> {
  const files: string[] = [];
  for await (const entry of Deno.readDir(directory)) {
    const path = directory + "/" + entry.name;
    if (entry.isDirectory) files.push(...await collectTypeScriptFiles(path));
    else if (entry.isFile && /\.tsx?$/.test(entry.name)) files.push(path);
  }
  return files.sort();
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

function stripComments(source: string): string {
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

    if (character === "/" && next === "/") {
      while (index < source.length && source[index] !== "\n") index++;
      result += "\n";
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

function importedSpecifiers(source: string): string[] {
  const code = stripComments(source);
  const patterns = [
    /\bimport\s+(?:type\s+)?(?:[\w$*{},\s]+\s+from\s*)?["']([^"']+)["']/g,
    /\bexport\s+(?:type\s+)?[\w$*{},\s]*?\sfrom\s*["']([^"']+)["']/g,
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
    /\bimport\s+[\w$]+\s*=\s*require\(\s*["']([^"']+)["']\s*\)/g,
  ];
  const specifiers = new Set<string>();
  for (const pattern of patterns) {
    for (const match of code.matchAll(pattern)) specifiers.add(match[1]);
  }
  return [...specifiers];
}

function resolveRelativeImport(sourcePath: string, specifier: string): string | null {
  if (!specifier.startsWith(".")) return null;
  return normalizeRepoPath(sourcePath.slice(0, sourcePath.lastIndexOf("/") + 1) + specifier);
}

function readPathAliases(config: Record<string, unknown>): { baseUrl: string; aliases: PathAlias[] } {
  const options = (config.compilerOptions ?? {}) as Record<string, unknown>;
  const baseUrl = typeof options.baseUrl === "string" ? options.baseUrl : ".";
  const paths = (options.paths ?? {}) as Record<string, unknown>;
  const aliases = Object.entries(paths).flatMap(([pattern, targets]) =>
    Array.isArray(targets)
      ? [{ pattern, targets: targets.filter((target): target is string => typeof target === "string") }]
      : []
  );
  return { baseUrl, aliases };
}

function matchAlias(pattern: string, specifier: string): string | null {
  const wildcard = pattern.indexOf("*");
  if (wildcard < 0) return pattern === specifier ? "" : null;
  const prefix = pattern.slice(0, wildcard);
  const suffix = pattern.slice(wildcard + 1);
  if (!specifier.startsWith(prefix) || !specifier.endsWith(suffix)) return null;
  const end = suffix.length > 0 ? specifier.length - suffix.length : specifier.length;
  if (end < prefix.length) return null;
  return specifier.slice(prefix.length, end);
}

function resolveAliasBases(
  specifier: string,
  baseUrl: string,
  aliases: PathAlias[],
): string[] {
  const matches: string[] = [];
  for (const alias of aliases) {
    const wildcard = matchAlias(alias.pattern, specifier);
    if (wildcard === null) continue;
    for (const target of alias.targets) {
      const mapped = target.replace("*", wildcard);
      matches.push(normalizeRepoPath(baseUrl + "/" + mapped));
    }
  }
  return matches;
}

function moduleCandidates(base: string): string[] {
  return /\.(?:[cm]?tsx?|jsx?)$/.test(base)
    ? [base]
    : [
      base + ".ts",
      base + ".tsx",
      base + ".js",
      base + ".jsx",
      base + ".mts",
      base + ".cts",
      base + "/index.ts",
      base + "/index.tsx",
      base + "/index.js",
      base + "/index.jsx",
    ];
}

function resolveKnownModule(
  sourcePath: string,
  specifier: string,
  knownFiles: ReadonlySet<string>,
  baseUrl: string,
  aliases: PathAlias[],
): string | null {
  const relativeBase = resolveRelativeImport(sourcePath, specifier);
  const bases = relativeBase ? [relativeBase] : resolveAliasBases(specifier, baseUrl, aliases);
  for (const base of bases) {
    const match = moduleCandidates(base).find(candidate => knownFiles.has(candidate));
    if (match) return match;
  }
  return null;
}

async function buildImportGraph(): Promise<{
  files: string[];
  graph: Map<string, string[]>;
  edges: ImportEdge[];
}> {
  const files = [
    ...await collectTypeScriptFiles("src/app"),
    ...await collectTypeScriptFiles("src/features"),
    ...await collectTypeScriptFiles("src/shared"),
  ];
  const knownFiles = new Set(files);
  const tsconfig = JSON.parse(await Deno.readTextFile("tsconfig.app.json")) as Record<string, unknown>;
  const { baseUrl, aliases } = readPathAliases(tsconfig);
  const graph = new Map<string, string[]>();
  const edges: ImportEdge[] = [];

  for (const sourcePath of files) {
    const source = await Deno.readTextFile(sourcePath);
    const targets: string[] = [];
    for (const specifier of importedSpecifiers(source)) {
      const target = resolveKnownModule(sourcePath, specifier, knownFiles, baseUrl, aliases);
      if (!target) continue;
      targets.push(target);
      edges.push({ source: sourcePath, specifier, target });
    }
    graph.set(sourcePath, targets);
  }

  return { files, graph, edges };
}

Deno.test("dependency scanner recognizes imports, re-exports, dynamic imports, and ignores comments", () => {
  const source = [
    'import "./sideEffect.ts";',
    'import type { Contract } from "./contract.ts";',
    'export { value } from "../shared/value.ts";',
    'export * as utilities from "../shared/utilities.ts";',
    'const lazy = import("../features/lazy.ts");',
    '// import "./commented.ts";',
    '/* export * from "./also-commented.ts"; */',
  ].join("\n");
  const found = importedSpecifiers(source).sort();
  const expected = [
    "./sideEffect.ts",
    "./contract.ts",
    "../shared/value.ts",
    "../shared/utilities.ts",
    "../features/lazy.ts",
  ].sort();
  assert(
    JSON.stringify(found) === JSON.stringify(expected),
    "Import scanner must cover all supported module forms without treating comments as dependencies. Found: " + found.join(", "),
  );
});

Deno.test("TypeScript path aliases resolve to local modules when configured", () => {
  const aliases: PathAlias[] = [{ pattern: "@/*", targets: ["src/*"] }];
  const bases = resolveAliasBases("@/features/schedule/example", ".", aliases);
  assert(
    bases.length === 1 && bases[0] === "src/features/schedule/example",
    "Configured TypeScript path aliases must map to repository-local module paths.",
  );
});

Deno.test("feature and shared modules do not depend on other feature implementations or app internals", async () => {
  const { edges } = await buildImportGraph();
  const violations: string[] = [];

  for (const edge of edges) {
    const sourceParts = edge.source.split("/");
    const targetParts = edge.target.split("/");
    const sourceLayer = sourceParts[1];
    const targetLayer = targetParts[1];

    if (sourceLayer === "features") {
      const sourceFeature = sourceParts[2];
      if (targetLayer === "features" && targetParts[2] !== sourceFeature) {
        violations.push(edge.source + " imports " + edge.specifier + " (" + targetParts[2] + " feature)");
      }
      if (targetLayer === "app") {
        violations.push(edge.source + " imports app implementation " + edge.specifier);
      }
    }

    if (sourceLayer === "shared" && (targetLayer === "features" || targetLayer === "app")) {
      violations.push(edge.source + " imports an upper-layer implementation " + edge.specifier);
    }
  }

  assert(
    violations.length === 0,
    "Dependency direction must flow through shared contracts and app composition, not feature-to-feature or shared-to-upper-layer imports:\n" +
      violations.join("\n"),
  );
});

Deno.test("app, feature, and shared module imports are acyclic", async () => {
  const { files, graph } = await buildImportGraph();
  const visited = new Set<string>();
  const visiting = new Set<string>();
  const stack: string[] = [];
  const cycles: string[] = [];

  function visit(modulePath: string): void {
    if (visiting.has(modulePath)) {
      const cycleStart = stack.indexOf(modulePath);
      cycles.push([...stack.slice(cycleStart), modulePath].join(" -> "));
      return;
    }
    if (visited.has(modulePath)) return;

    visiting.add(modulePath);
    stack.push(modulePath);
    for (const dependency of graph.get(modulePath) ?? []) visit(dependency);
    stack.pop();
    visiting.delete(modulePath);
    visited.add(modulePath);
  }

  for (const modulePath of files) visit(modulePath);
  assert(
    cycles.length === 0,
    "Application, feature, and shared modules must not contain circular import chains:\n" +
      [...new Set(cycles)].join("\n"),
  );
});
