/// <reference lib="deno.ns" />

export function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

export async function readRepoFile(path: string): Promise<string> {
  return (await Deno.readTextFile(new URL("../../../" + path, import.meta.url))).replace(/\r\n/g, "\n");
}

export async function readGlobalStyles(): Promise<string> {
  const [entry, shared, dark] = await Promise.all([
    readRepoFile("src/style.css"),
    readRepoFile("src/styles/shared-components.css"),
    readRepoFile("src/styles/dark-theme.css"),
  ]);
  return [entry, shared, dark].join("\n");
}

export function assertBalancedCss(source: string, path: string): void {
  const opens = (source.match(/{/g) ?? []).length;
  const closes = (source.match(/}/g) ?? []).length;
  assert(opens === closes, path + " has unbalanced CSS blocks: " + opens + " opening vs " + closes + " closing braces.");
}

 
export async function readScheduleStyles(): Promise<string> {
  const manifest = await readRepoFile("src/features/schedule/components/ScheduleWorkspace.css");
  const imports = [...manifest.matchAll(/@import\s+["']([^"']+)["']\s*;/g)]
    .map(match => match[1]);
  if (imports.length === 0) {
    throw new Error("ScheduleWorkspace.css must remain an explicit import manifest.");
  }
  const modules = await Promise.all(imports.map(specifier =>
    readRepoFile("src/features/schedule/components/" + specifier.replace(/^\.\//, ""))
  ));
  const dialogs = await readRepoFile("src/features/schedule/components/ScheduleDialogs.css");
  return modules.join("") + dialogs;
}
