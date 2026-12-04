/// <reference lib="deno.ns" />

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

Deno.test("same-day swap migration accepts same-church blocks but keeps one church per servant", async () => {
  const migration = await Deno.readTextFile(new URL("../../supabase/migrations/20261203170000_gms_grouped_replacement_same_day_swap.sql", import.meta.url));
  const rpcStart = migration.indexOf("CREATE OR REPLACE FUNCTION public.admin_swap_same_day_assignments(");
  const rpcEnd = migration.indexOf("$function$;", rpcStart);
  assert(rpcStart >= 0 && rpcEnd > rpcStart, "The atomic same-day swap RPC must be replaced by the migration.");
  const rpc = migration.slice(rpcStart, rpcEnd);

  assert(!rpc.includes("v_first_schedule.location_id = v_second_schedule.location_id"),
    "Seed assignments must not be rejected only because they share a church.");
  assert(!rpc.includes("v_first_location_id = v_second_location_id"),
    "Complete source and target blocks may be at the same church.");
  assert(rpc.includes("v_first_location_count <> 1") && rpc.includes("v_second_location_count <> 1"),
    "Each servant must still have all same-day assignments at exactly one church.");
  assert(rpc.includes("gms_servant_matches_preferences"),
    "Church, service and time preference checks must remain active.");
  assert(rpc.includes("servant_location_roles"),
    "Role qualification checks must remain active.");
});

Deno.test("replacement bundle migration creates and resolves one request for all same-day assignments", async () => {
  const migration = await Deno.readTextFile(new URL("../../supabase/migrations/20261203170000_gms_grouped_replacement_same_day_swap.sql", import.meta.url));
  assert(migration.includes("assignment_ids uuid[] NOT NULL DEFAULT '{}'"),
    "Serving requests must persist the complete set of replacement assignment IDs.");
  assert(migration.includes("CREATE OR REPLACE FUNCTION gms_internal.create_replacement_request_bundle"),
    "The private creator must validate the requester-owned same-day bundle.");
  assert(migration.includes("v_expected_ids IS DISTINCT FROM p_assignment_ids"),
    "The creator must reject an incomplete or changed same-day bundle.");
  assert(migration.includes("CREATE OR REPLACE FUNCTION public.admin_resolve_replacement"),
    "The existing replacement resolver must process grouped requests.");
  assert(migration.includes("UPDATE public.assignments"),
    "All bundle assignments must be changed through one guarded database update.");
  assert(migration.includes("string_agg(s.service_name"),
    "Replacement notifications must summarize the service group in one message.");
  assert(migration.includes("v_bundle_schedule_count") &&
    migration.includes("v_schedule_count + v_bundle_schedule_count > 4"),
    "Replacement daily workload must count distinct service schedules rather than assignment-role rows.");
});