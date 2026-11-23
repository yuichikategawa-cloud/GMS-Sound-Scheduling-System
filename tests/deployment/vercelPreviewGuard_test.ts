/// <reference lib="deno.ns" />

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

Deno.test("Vercel Git deployments remain disabled until an explicit manual deployment", async () => {
  const source = await Deno.readTextFile(new URL("../../vercel.json", import.meta.url));
  const config = JSON.parse(source) as {
    ignoreCommand?: string;
    git?: { deploymentEnabled?: boolean | Record<string, boolean> };
  };
  const deploymentEnabled = config.git?.deploymentEnabled;

  assert(
    typeof deploymentEnabled === "object" && deploymentEnabled !== null,
    "Vercel Git deployment rules must use an explicit branch map.",
  );
  assert(
    deploymentEnabled["**"] === false,
    "All unlisted branches must have Git deployments disabled.",
  );
  assert(
    deploymentEnabled.main === false,
    "Production must not deploy automatically from Git.",
  );
  assert(
    deploymentEnabled.develop === false,
    "The develop branch must not create automatic Preview deployments.",
  );
  assert(
    config.ignoreCommand === "exit 0",
    "The ignore command must skip every Git-triggered deployment; manual deployments remain separate.",
  );
});
