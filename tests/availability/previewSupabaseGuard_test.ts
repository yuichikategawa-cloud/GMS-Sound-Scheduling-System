import { assertPreviewSupabaseTarget, STAGING_SUPABASE_URL } from "../../scripts/preview-supabase-guard.mjs";

Deno.test("Preview requires the exact Staging Supabase URL", () => {
  assertPreviewSupabaseTarget("preview", STAGING_SUPABASE_URL);
  for (const url of [undefined, "", "https://zqpmzvhudxprzdfijrtu.supabase.co", STAGING_SUPABASE_URL + ".example.com", STAGING_SUPABASE_URL + "/"]) {
    let rejected = false;
    try { assertPreviewSupabaseTarget("preview", url); } catch { rejected = true; }
    if (!rejected) throw new Error("Unsafe Preview target accepted");
  }
});
Deno.test("Non-Preview builds retain existing environment behavior", () => {
  for (const env of [undefined, "production", "development"]) {
    assertPreviewSupabaseTarget(env, undefined);
    assertPreviewSupabaseTarget(env, "https://zqpmzvhudxprzdfijrtu.supabase.co");
  }
});
