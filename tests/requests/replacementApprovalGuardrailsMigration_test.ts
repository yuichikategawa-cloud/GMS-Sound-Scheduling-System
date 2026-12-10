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

Deno.test("preference and church-role edits share replacement eligibility locks", () => {
  const required = [
    "CREATE OR REPLACE FUNCTION gms_internal.lock_servant_eligibility_config_write()",
    "PERFORM public.gms_lock_availability_servants(",
    "CREATE TRIGGER gms_lock_serving_preferences_before_write",
    "CREATE TRIGGER gms_lock_servant_location_roles_before_write",
    "BEFORE INSERT OR UPDATE OR DELETE ON public.servant_serving_preferences",
    "BEFORE INSERT OR UPDATE OR DELETE ON public.servant_location_roles",
    "v_source_servant_id, p_servant_id",
    "PERFORM public.gms_lock_availability_servants(NULL, p_servant_id)",
    "PERFORM public.gms_lock_availability_servants(NULL, NEW.servant_id)",
    "pg_catalog.pg_advisory_xact_lock(v_lock_key)",
    "ORDER BY lock_key",
    "gms_internal.admin_merge_servant_records(uuid,uuid,boolean,jsonb,boolean)",
    "gms_internal.admin_apply_monthly_schedule_plan(date,jsonb,jsonb,boolean)",
    "LOCK TABLE public.servant_serving_preferences IN SHARE MODE",
  ];
  for (const fragment of required) {
    if (!eligibilityEditMigration.includes(fragment)) {
      throw new Error("Eligibility serialization migration is missing: " + fragment);
    }
  }

  // Account linking and inactive-servant deletion must acquire the shared
  // eligibility lock before taking servant row locks.
  const deleteStart = eligibilityEditMigration.indexOf(
    "v_replacement text := $replacement$  IF p_execute THEN",
  );
  const deleteEnd = eligibilityEditMigration.indexOf("$replacement$;", deleteStart);
  const deleteBody = eligibilityEditMigration.slice(deleteStart, deleteEnd);
  if (
    deleteStart < 0 || deleteEnd < 0 ||
    deleteBody.indexOf("gms_lock_availability_servants") < 0 ||
    deleteBody.indexOf("gms_lock_availability_servants") >
      deleteBody.indexOf("FOR UPDATE")
  ) {
    throw new Error("Inactive servant deletion must take the eligibility lock before the servant row lock.");
  }

  const linkPatchStart = eligibilityEditMigration.indexOf(
    "v_decl_anchor text := $decl_anchor$  v_lock record;",
  );
  const linkStart = eligibilityEditMigration.indexOf(
    "v_row_replacement text := $row_replacement$",
    linkPatchStart,
  );
  const linkEnd = eligibilityEditMigration.indexOf("$row_replacement$;", linkStart);
  const linkBody = eligibilityEditMigration.slice(linkStart, linkEnd);
  if (
    linkPatchStart < 0 || linkStart < 0 || linkEnd < 0 ||
    linkBody.indexOf("gms_lock_availability_servants") < 0 ||
    linkBody.indexOf("gms_lock_availability_servants") >
      linkBody.indexOf("FOR UPDATE")
  ) {
    throw new Error("Account linking must take eligibility locks before servant row locks.");
  }

  // Servant merge takes the complete set of assignment conflict keys in one
  // global order, then availability locks, rechecks the scope, and only then
  // locks servant rows. This prevents lock-order inversion with schedule writes.
  const mergePatchStart = eligibilityEditMigration.indexOf(
    "v_decl_anchor text := $decl_anchor$  v_future_preferences",
  );
  const mergeStart = eligibilityEditMigration.indexOf(
    "v_row_replacement text := $row_replacement$  IF p_execute THEN",
    mergePatchStart,
  );
  const mergeEnd = eligibilityEditMigration.indexOf("$row_replacement$;", mergeStart);
  const mergeBody = eligibilityEditMigration.slice(mergeStart, mergeEnd);
  const conflictLock = mergeBody.indexOf("FOR v_lock_key IN");
  const availabilityLock = mergeBody.indexOf("gms_lock_availability_servants");
  const servantRowLock = mergeBody.lastIndexOf("FOR UPDATE");
  if (
    mergePatchStart < 0 || mergeStart < 0 || mergeEnd < 0 ||
    conflictLock < 0 || availabilityLock <= conflictLock ||
    servantRowLock <= availabilityLock ||
    !mergeBody.includes("v_rechecked_dates IS DISTINCT FROM v_assignment_dates")
  ) {
    throw new Error("Servant merge must globally order and revalidate locks before servant row locks.");
  }

  // Monthly plan also acquires each complete lock set globally: conflict first,
  // then availability, and never waits on a table-wide preference SHARE lock.
  const monthlyStart = eligibilityEditMigration.indexOf(
    "v_lock_replacement text := $lock_replacement$",
  );
  const monthlyEnd = eligibilityEditMigration.indexOf("END;\n$patch$;", monthlyStart);
  const monthlyBody = eligibilityEditMigration.slice(monthlyStart, monthlyEnd);
  const monthlyConflictLock = monthlyBody.indexOf("FOR v_conflict_lock_key IN");
  const monthlyAvailabilityLock = monthlyBody.indexOf("FOR v_availability_lock_key IN");
  if (
    monthlyStart < 0 || monthlyEnd < 0 ||
    !eligibilityEditMigration.includes("v_conflict_lock_key bigint") ||
    !eligibilityEditMigration.includes("v_availability_lock_key integer") ||
    monthlyConflictLock < 0 ||
    monthlyAvailabilityLock <= monthlyConflictLock ||
    !monthlyBody.includes("ORDER BY lock_key") ||
    !monthlyBody.includes("pg_advisory_xact_lock(6172027, v_availability_lock_key)")
  ) {
    throw new Error("Monthly plan must acquire all conflict keys, then availability keys, in global lock-key order.");
  }

  const tableLockReplacementStart = eligibilityEditMigration.indexOf(
    "v_table_replacement text := $table_replacement$",
  );
  const tableLockReplacementEnd = eligibilityEditMigration.indexOf(
    "$table_replacement$;",
    tableLockReplacementStart,
  );
  const tableLockReplacement = eligibilityEditMigration.slice(
    tableLockReplacementStart,
    tableLockReplacementEnd,
  );
  if (
    tableLockReplacementStart < 0 ||
    tableLockReplacementEnd < 0 ||
    tableLockReplacement.includes("LOCK TABLE")
  ) {
    throw new Error("Monthly plan must remove the table-wide preference lock.");
  }

  // The assignment role guard obtains the same lock, then share-locks and
  // confirms servant activity before reading the church-specific role matrix.
  const roleStart = eligibilityEditMigration.indexOf(
    "v_replacement text := $replacement$BEGIN\n  -- The cross-location and overlap guards",
  );
  const roleEnd = eligibilityEditMigration.indexOf("$replacement$;", roleStart);
  const roleBody = eligibilityEditMigration.slice(roleStart, roleEnd);
  if (
    roleStart < 0 || roleEnd < 0 ||
    roleBody.indexOf("gms_lock_availability_servants") > roleBody.indexOf("SELECT sv.active") ||
    !roleBody.includes("FOR SHARE") ||
    !roleBody.includes("Inactive servants cannot receive assignments") ||
    roleBody.indexOf("SELECT sv.active") < 0 ||
    roleBody.indexOf("SELECT sv.active") > roleBody.indexOf("SELECT s.location_id")
  ) {
    throw new Error("The role guard must serialize role reads and reject inactive servants.");
  }
});

