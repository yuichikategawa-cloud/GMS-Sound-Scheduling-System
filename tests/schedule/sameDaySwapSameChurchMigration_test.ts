/// <reference lib="deno.ns" />

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const migration = await Deno.readTextFile(
  new URL("../../supabase/migrations/20261210025600_gms_same_day_swap_private_same_church_fix.sql", import.meta.url),
);

Deno.test("same-church swap correction is a single transactional migration", () => {
  assert(/^\\s*BEGIN;/m.test(migration), "The migration must start a transaction.");
  assert(/COMMIT;\\s*$/.test(migration), "The migration must commit as one unit.");
});

Deno.test("final private same-day swap function permits same-church blocks without weakening single-church invariants", () => {
  const start = migration.indexOf(
    "CREATE OR REPLACE FUNCTION gms_internal.admin_swap_same_day_assignments(",
  );
  const end = migration.indexOf("\n$function$;", start);
  assert(start >= 0 && end > start, "The final private same-day swap implementation must be replaced.");
  const body = migration.slice(start, end);

  assert(!body.includes("v_first_schedule.location_id = v_second_schedule.location_id"),
    "Seed services at the same church must be allowed.");
  assert(!body.includes("v_first_location_id = v_second_location_id"),
    "The two servants' blocks must not be required to belong to different churches.");
  assert(body.includes("v_first_location_count <> 1") && body.includes("v_second_location_count <> 1"),
    "Each servant must still have all same-day assignments at exactly one church.");
  assert(body.includes("v_first_location_id IS DISTINCT FROM v_first_schedule.location_id") &&
    body.includes("v_second_location_id IS DISTINCT FROM v_second_schedule.location_id"),
    "Each selected seed must still belong to that servant's complete same-day church block.");

  for (const fragment of [
    "gms_lock_assignment_conflict_keys",
    "gms_lock_availability_servants",
    "gms_servant_matches_preferences",
    "gms_availability_rule_matches",
    "gms_servant_has_specific_date_service_allowance",
    "servant_location_roles",
    "assignment_operation_context",
    "same-day-block-swap:",
    "no-consecutive-days",
  ]) {
    assert(body.includes(fragment), "The existing same-day swap guard is missing: " + fragment);
  }
});

Deno.test("same-day swap public RPC remains an invoker wrapper with restricted execution grants", () => {
  const start = migration.indexOf(
    "CREATE OR REPLACE FUNCTION public.admin_swap_same_day_assignments(",
  );
  const end = migration.indexOf("$wrapper$;", start);
  assert(start >= 0 && end > start, "The public same-day swap wrapper must be present.");
  const wrapper = migration.slice(start, end);

  assert(wrapper.includes("SECURITY INVOKER"),
    "The public RPC must remain SECURITY INVOKER.");
  assert(wrapper.includes("SELECT gms_internal.admin_swap_same_day_assignments($1, $2)"),
    "The public RPC must delegate to the private implementation.");
  assert(!wrapper.includes("SECURITY DEFINER"),
    "The public RPC must not execute as SECURITY DEFINER.");

  assert(migration.includes("REVOKE ALL ON FUNCTION gms_internal.admin_swap_same_day_assignments(uuid, uuid) FROM PUBLIC, anon, service_role"),
    "The private implementation must not be executable by PUBLIC, anon or service_role.");
  assert(migration.includes("GRANT EXECUTE ON FUNCTION gms_internal.admin_swap_same_day_assignments(uuid, uuid) TO authenticated"),
    "Authenticated users must retain execution of the private RPC.");
  assert(migration.includes("REVOKE ALL ON FUNCTION public.admin_swap_same_day_assignments(uuid, uuid) FROM PUBLIC, anon"),
    "The public wrapper must revoke default PUBLIC and anon execution.");
  assert(migration.includes("GRANT EXECUTE ON FUNCTION public.admin_swap_same_day_assignments(uuid, uuid) TO authenticated"),
    "Authenticated users must retain the public RPC entry point.");
});
