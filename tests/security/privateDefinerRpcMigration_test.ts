/// <reference lib="deno.ns" />

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

Deno.test("privileged RPC migration keeps public wrappers invoker-only and implementations private", async () => {
  const migration = await Deno.readTextFile(new URL(
    "../../supabase/migrations/20261123103000_gms_private_definer_rpc_wrappers.sql",
    import.meta.url,
  ));
  const sqlRegression = await Deno.readTextFile(new URL(
    "../../supabase/tests/public_security_definer_wrappers.sql",
    import.meta.url,
  ));

  for (const rpc of [
    "admin_apply_monthly_schedule_plan",
    "admin_bulk_assignments_grouped",
    "admin_execute_servant_swap",
    "admin_link_servant_account",
    "admin_publish_schedules_grouped",
    "admin_replace_generated_weekend_schedules",
    "admin_resolve_replacement",
    "admin_save_schedule_with_assignments",
    "admin_set_servant_location_roles",
    "admin_swap_same_day_assignments",
    "is_admin",
    "notify_admin_assignment_confirmation",
    "register_serving_push_subscription",
  ]) {
    assert(migration.includes(rpc), `Migration must preserve and privatize ${rpc}.`);
    assert(sqlRegression.includes(rpc), `SQL regression must verify ${rpc}.`);
  }

  assert(migration.includes("ALTER FUNCTION %s SET SCHEMA gms_internal"), "Existing function OIDs must move to the private schema.");
  assert(migration.includes("SECURITY INVOKER"), "Public wrappers must execute as the caller.");
  assert(migration.includes("SET search_path TO pg_catalog, public, pg_temp"), "Private implementations must use a pinned search path.");
  assert(migration.includes("REVOKE ALL ON FUNCTION public.%I"), "New wrappers must start with restrictive ACLs.");
  assert(migration.includes("NOTIFY pgrst, 'reload schema'"), "PostgREST must refresh its RPC schema cache.");
  assert(sqlRegression.includes("must be SECURITY INVOKER"), "Live SQL regression must assert invoker-only wrappers.");
  assert(sqlRegression.includes("Invoker wrapper cannot execute private implementation"), "Live SQL regression must assert private helper access.");
});
