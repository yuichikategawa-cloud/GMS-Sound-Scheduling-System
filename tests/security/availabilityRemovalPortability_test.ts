/// <reference lib="deno.ns" />

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

Deno.test("availability-removal portability and future public function defaults", async () => {
  const [migration, priorHardening] = await Promise.all([
    Deno.readTextFile(new URL(
      "../../supabase/migrations/20261217020000_gms_availability_removal_portability_and_function_acl_defaults.sql",
      import.meta.url,
    )),
    Deno.readTextFile(new URL(
      "../../supabase/migrations/20261214043447_availability_removal_security_definer_hardening.sql",
      import.meta.url,
    )),
  ]);

  const targets = [
    "gms_internal.request_availability_removal",
    "gms_internal.admin_review_availability_removal",
  ];
  for (const functionName of targets) {
    assert(priorHardening.includes("CREATE OR REPLACE FUNCTION " + functionName + "("),
      "Prior migration must create " + functionName);
    assert(migration.includes(functionName + "("),
      "Portability migration must target " + functionName);
  }

  assert(migration.includes("\\nBEGIN;"), "Migration must start a transaction after its explanatory header.");
  assert(migration.trimEnd().endsWith("COMMIT;"), "Migration must commit only after validation.");
  assert(priorHardening.includes("PERFORM gms_internal.acquire_scheduling_write_mutex();"),
    "Prior migration must provide the mutex call anchor where the release mutex exists.");
  assert(migration.includes("v_original_call text := 'PERFORM gms_internal.acquire_scheduling_write_mutex();'"),
    "Expected mutex source anchor must be explicit.");
  assert(migration.includes("pg_catalog.to_regprocedure(''gms_internal.acquire_scheduling_write_mutex()'')"),
    "Mutex must be checked through the catalog at runtime.");
  assert(migration.includes("EXECUTE ''SELECT gms_internal.acquire_scheduling_write_mutex()''"),
    "Mutex must be dynamically invoked only when present.");
  assert(migration.includes("IF v_occurrences <> 1 THEN"),
    "Migration must fail closed if the expected source anchor is absent or duplicated.");
  assert(migration.includes("v_security_definer IS DISTINCT FROM true"),
    "Private implementations must remain SECURITY DEFINER.");
  assert(migration.includes("Required private availability-removal function is missing"),
    "Migration must fail closed when a private implementation is absent.");

  assert(migration.includes("ALTER DEFAULT PRIVILEGES FOR ROLE postgres"),
    "Default privilege changes must be scoped to postgres-owned future functions.");
  assert(migration.includes("REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC"),
    "New postgres-owned functions must not inherit PUBLIC EXECUTE.");
  assert(migration.includes("REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated"),
    "New public-schema functions must require explicit client-role grants.");
  assert(!migration.includes("REVOKE EXECUTE ON FUNCTIONS FROM service_role"),
    "Existing service_role defaults must be retained.");
  assert(!migration.includes("REVOKE ALL ON FUNCTION"),
    "Existing function ACLs must not be rewritten.");
  assert(!migration.includes("ALTER SCHEMA"),
    "Schema exposure and schema grants must remain outside this migration.");
});
