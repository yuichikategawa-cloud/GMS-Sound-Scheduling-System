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


const eligibilityEditMigration = await Deno.readTextFile(
  "supabase/migrations/20261210153100_gms_replacement_eligibility_edit_serialization.sql",
);

Deno.test("all scheduling writes acquire a transaction mutex before row-level work", () => {
  for (const fragment of [
    "CREATE OR REPLACE FUNCTION gms_internal.acquire_scheduling_write_mutex()",
    "pg_catalog.pg_advisory_xact_lock(6172028, 1)",
    "GRANT EXECUTE ON FUNCTION gms_internal.acquire_scheduling_write_mutex()",
    "TO authenticated, service_role",
    "CREATE OR REPLACE FUNCTION gms_internal.serialize_scheduling_table_write()",
    "BEFORE INSERT OR UPDATE OR DELETE ON public.%I",
    "FOR EACH STATEMENT",
    "PERFORM gms_internal.acquire_scheduling_write_mutex()",
    "pg_catalog.replace(",
    "pg_catalog.chr(13) || pg_catalog.chr(10)",
    "pg_catalog.regexp_replace",
    "pg_catalog.chr(10) || '([[:blank:]]*BEGIN[[:blank:]]*)' || pg_catalog.chr(10)",
    "E'\\\\1  PERFORM gms_internal.acquire_scheduling_write_mutex();'",
    "v_signatures text[] := ARRAY[",
    "v_optional_signatures text[] := ARRAY[",
    "IF v_signature = ANY(v_optional_signatures)",
    "gms_internal.admin_apply_monthly_schedule_plan(date,jsonb,jsonb,boolean)",
    "gms_internal.admin_bulk_assignments_grouped(jsonb,text)",
    "gms_internal.admin_replace_weekend_schedules_atomic(jsonb)",
    "gms_internal.create_replacement_request_bundle(uuid[],text)",
    "public.create_replacement_request_bundle(uuid,uuid[],text)",
    "gms_internal.admin_publish_schedules_grouped(uuid,uuid[],text)",
    "gms_internal.admin_replace_generated_weekend_schedules(jsonb)",
    "gms_internal.admin_save_schedule_with_assignments(uuid,jsonb,jsonb)",
    "gms_internal.admin_resolve_replacement(uuid,uuid)",
    "gms_internal.admin_execute_servant_swap(uuid)",
    "gms_internal.admin_execute_grouped_swap_offer(uuid)",
    "gms_internal.admin_swap_same_day_assignments(uuid,uuid)",
    "gms_internal.admin_merge_servant_records(uuid,uuid,boolean,jsonb,boolean)",
    "gms_internal.admin_link_servant_account(uuid,uuid,text)",
    "gms_internal.admin_delete_servant_record(uuid,boolean)",
    "gms_internal.admin_set_servant_location_roles(uuid,jsonb)",
    "gms_internal.create_grouped_swap_offer(uuid[],uuid,date,uuid,text)",
    "gms_internal.respond_grouped_swap_offer(uuid,boolean,uuid[])",
    "public.request_availability_removal(uuid)",
    "public.admin_review_availability_removal(uuid,boolean)",
    "public.auto_confirm_d1_assignments()",
    "public.cleanup_expired_servant_availability()",
    "public.handle_new_user()",
    "public.sync_member_profile_name()",
    "v_anchor text := $anchor$  SELECT role",
    "WHERE id = p_user_id",
    "FOR SHARE;$replacement$",
  ]) {
    if (!eligibilityEditMigration.includes(fragment)) {
      throw new Error("Transaction-wide scheduling serialization is missing: " + fragment);
    }
  }

  for (const table of [
    "assignments",
    "schedules",
    "servants",
    "servant_availability",
    "servant_availability_rules",
    "servant_serving_preferences",
    "servant_location_roles",
    "serving_requests",
    "grouped_swap_offers",
    "grouped_swap_offer_items",
    "availability_removal_requests",
    "service_templates",
    "locations",
    "member_profiles",
    "profiles",
  ]) {
    if (!eligibilityEditMigration.includes("'" + table + "'")) {
      throw new Error("The transaction mutex must cover public." + table);
    }
  }

  if (!eligibilityEditMigration.includes("Skipping environment-specific scheduling RPC")) {
    throw new Error("Environment-specific RPC differences must be handled explicitly.");
  }

  // Preference and role edits retain their per-servant guard in addition to the
  // global statement-level mutex, so existing assignment/availability checks
  // continue using the same eligibility-lock namespace.
  for (const fragment of [
    "CREATE OR REPLACE FUNCTION gms_internal.lock_servant_eligibility_config_write()",
    "CREATE TRIGGER gms_lock_serving_preferences_before_write",
    "CREATE TRIGGER gms_lock_servant_location_roles_before_write",
    "PERFORM public.gms_lock_availability_servants(",
    "Inactive servants cannot receive assignments",
    "FOR SHARE",
  ]) {
    if (!eligibilityEditMigration.includes(fragment)) {
      throw new Error("Eligibility edit serialization is missing: " + fragment);
    }
  }

  const monthlyLockPatchStart = eligibilityEditMigration.indexOf(
    "v_anchor text := $anchor$  LOCK TABLE public.servant_serving_preferences IN SHARE MODE;",
  );
  const monthlyLockPatchEnd = eligibilityEditMigration.indexOf("$monthly_lock$;", monthlyLockPatchStart);
  const monthlyLockPatch = eligibilityEditMigration.slice(monthlyLockPatchStart, monthlyLockPatchEnd);
  if (
    monthlyLockPatchStart < 0 ||
    monthlyLockPatchEnd < 0 ||
    !monthlyLockPatch.includes("pg_catalog.replace(v_definition, v_anchor, '')") ||
    monthlyLockPatch.includes("v_replacement text")
  ) {
    throw new Error("The monthly preference table-lock patch must remove the original SHARE lock.");
  }
});
