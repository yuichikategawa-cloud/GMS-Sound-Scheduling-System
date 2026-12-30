/// <reference lib="deno.ns" />

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

Deno.test("availability-removal hardening is portable and future public function defaults are restricted", async () => {
  const [migration, localPrerequisites, replayVerifier] = await Promise.all([
    Deno.readTextFile(new URL(
      "../../supabase/migrations/20261217020000_gms_availability_removal_portability_and_function_acl_defaults.sql",
      import.meta.url,
    )),
    Deno.readTextFile(new URL(
      "../../supabase/bootstrap/local_replay_prerequisites.sql",
      import.meta.url,
    )),
    Deno.readTextFile(new URL(
      "../../supabase/bootstrap/verify_clean_replay.sql",
      import.meta.url,
    )),
  ]);

  for (const signature of [
    "gms_internal.request_availability_removal(uuid)",
    "gms_internal.admin_review_availability_removal(uuid,boolean)",
  ]) {
    assert(migration.includes(signature), `Migration must patch ${signature}.`);
  }

  assert(migration.includes("pg_catalog.to_regprocedure(''gms_internal.acquire_scheduling_write_mutex()'')"),
    "The optional Staging mutex must be detected at runtime rather than assumed to exist.");
  assert(migration.includes("EXECUTE ''SELECT gms_internal.acquire_scheduling_write_mutex()''"),
    "The optional mutex call must be dynamically executed only when its function exists.");
  assert(migration.includes("Expected exactly one legacy optional-mutex call"),
    "The migration must fail closed if the expected function-body anchor drifts.");
  assert(migration.includes("ALTER DEFAULT PRIVILEGES FOR ROLE postgres\n  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC"),
    "New postgres-owned functions must not inherit PUBLIC EXECUTE.");
  assert(migration.includes("REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated"),
    "New public functions must opt in explicitly for client-role execution.");
  assert(!migration.includes("REVOKE EXECUTE ON FUNCTIONS FROM service_role"),
    "Existing service_role default behavior must be preserved.");

  assert(localPrerequisites.includes("ALTER DEFAULT PRIVILEGES FOR ROLE postgres\n  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC"),
    "The local replay baseline must model the global PUBLIC default revocation.");
  assert(localPrerequisites.includes("REVOKE EXECUTE ON FUNCTIONS FROM anon"),
    "The local replay baseline must revoke the public-schema anon default.");

  assert(replayVerifier.includes("Availability-removal request failed before its expected missing-row guard"),
    "The clean replay must invoke the request RPC and prove it reaches its expected validation guard.");
  assert(replayVerifier.includes("Availability-removal review failed before its expected admin guard"),
    "The clean replay must invoke the review RPC and prove it reaches its expected admin guard.");
  assert(replayVerifier.includes("__gms_clean_replay_acl_probe"),
    "The clean replay must create a probe function and verify future function ACL defaults at runtime.");
  assert(replayVerifier.includes("has_function_privilege('authenticated', v_oid, 'EXECUTE')"),
    "The clean replay must assert authenticated access is absent from newly created public functions.");
});
