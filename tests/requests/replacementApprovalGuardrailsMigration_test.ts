/// <reference lib="deno.ns" />

const migration = await Deno.readTextFile(
  "supabase/migrations/20261210025545_gms_replacement_approval_guardrails.sql",
);

Deno.test("final replacement approval migration preserves all bundle guardrails", () => {
  const start = migration.indexOf(
    "CREATE OR REPLACE FUNCTION gms_internal.admin_resolve_replacement(",
  );
  const end = migration.indexOf("$function$;", start);
  if (start < 0 || end <= start) {
    throw new Error("The final private replacement resolver is missing.");
  }
  const body = migration.slice(start, end);

  for (const fragment of [
    "req.assignment_ids",
    "v_assignment_ids",
    "v_expected_ids IS DISTINCT FROM v_assignment_ids",
    "gms_servant_matches_preferences",
    "gms_availability_rule_matches",
    "servant_location_roles",
    "servant_availability",
    "no-consecutive-days",
    "v_bundle_schedule_count",
    "UPDATE public.assignments",
    "WHERE id = ANY(v_assignment_ids)",
    "'Replacement found'",
    "'New serving assignment'",
  ]) {
    if (!body.includes(fragment)) {
      throw new Error("Final replacement approval guardrail is missing: " + fragment);
    }
  }

  if (!migration.includes("SECURITY DEFINER")) {
    throw new Error("The private replacement implementation must remain SECURITY DEFINER.");
  }
  if (!migration.includes("SECURITY INVOKER")) {
    throw new Error("The public replacement endpoint must remain SECURITY INVOKER.");
  }
  if (!migration.includes("REVOKE ALL ON FUNCTION gms_internal.admin_resolve_replacement")) {
    throw new Error("The private replacement resolver must have explicit privilege revocation.");
  }
  if (!migration.includes("GRANT EXECUTE ON FUNCTION public.admin_resolve_replacement")) {
    throw new Error("Authenticated administrators must retain the public RPC entry point.");
  }
});


const serializedMigration = await Deno.readTextFile(
  "supabase/migrations/20261210135219_gms_replacement_approval_serialized_revalidation.sql",
);

Deno.test("replacement approval takes conflict and availability locks before protected validation", () => {
  const start = serializedMigration.indexOf(
    "CREATE OR REPLACE FUNCTION gms_internal.admin_resolve_replacement(",
  );
  const end = serializedMigration.indexOf("$function$;", start);
  if (start < 0 || end <= start) {
    throw new Error("The serialized replacement resolver is missing.");
  }
  const body = serializedMigration.slice(start, end);

  const orderedFragments = [
    "FOR v_lock_key IN",
    "pg_catalog.pg_advisory_xact_lock(v_lock_key)",
    "gms_lock_availability_servants",
    "FOR UPDATE OF s",
    "FOR UPDATE OF a",
    "The original assignment changed while preparing replacement approval",
    "The original schedule changed while preparing replacement approval",
    "v_expected_ids IS DISTINCT FROM v_assignment_ids",
    "SELECT count(DISTINCT s.id)",
    "s.service_date IN (v_seed_schedule.service_date - 1, v_seed_schedule.service_date + 1)",
  ];
  let previous = -1;
  for (const fragment of orderedFragments) {
    const index = body.indexOf(fragment);
    if (index <= previous) {
      throw new Error("Replacement approval lock/revalidation order is invalid at: " + fragment);
    }
    previous = index;
  }

  for (const fragment of [
    "v_seed_service_date - 1",
    "v_seed_service_date + 1",
    "ORDER BY lock_key",
    "gms_servant_matches_preferences",
    "gms_availability_rule_matches",
    "servant_location_roles",
    "v_bundle_schedule_count",
    "UPDATE public.assignments",
    "WHERE id = ANY(v_assignment_ids)",
  ]) {
    if (!body.includes(fragment)) {
      throw new Error("Serialized replacement guardrail is missing: " + fragment);
    }
  }

  if (!serializedMigration.includes("SECURITY DEFINER")) {
    throw new Error("Private resolver must remain SECURITY DEFINER.");
  }
  if (!serializedMigration.includes("GRANT EXECUTE ON FUNCTION gms_internal.admin_resolve_replacement")) {
    throw new Error("Authenticated execution grant is missing.");
  }
});
