/// <reference lib="deno.ns" />

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

Deno.test("Vercel Git deployments are disabled while manual CLI deployment remains available", async () => {
  const source = await Deno.readTextFile(new URL("../../vercel.json", import.meta.url));
  const config = JSON.parse(source) as {
    ignoreCommand?: string;
    git?: { deploymentEnabled?: boolean | Record<string, boolean> };
  };

  assert(
    config.git?.deploymentEnabled === false,
    "Vercel Git integration deployments must be globally disabled.",
  );
  assert(
    config.ignoreCommand === undefined,
    "Do not use ignoreCommand: it can skip manual deployments as well as Git-triggered deployments.",
  );
});
