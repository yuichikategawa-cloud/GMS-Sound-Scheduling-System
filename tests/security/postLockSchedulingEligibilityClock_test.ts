/// <reference lib="deno.ns" />

const migration11 = await Deno.readTextFile(
  "supabase/migrations/20261210135219_gms_replacement_approval_serialized_revalidation.sql",
);
const clockMigration = await Deno.readTextFile(
  "supabase/migrations/20261218014500_gms_post_lock_scheduling_eligibility_clock.sql",
);

function resolverBody(source: string): string {
  const start = source.indexOf(
    "CREATE OR REPLACE FUNCTION gms_internal.admin_resolve_replacement(",
  );
  const end = source.indexOf("$function$;", start);
  if (start < 0 || end <= start) {
    throw new Error("The private replacement resolver definition is missing.");
  }
  return source.slice(start, end);
}

function occurrences(source: string, fragment: string): number {
  return source.split(fragment).length - 1;
}

Deno.test("release migration 11 contains only one complete replacement deadline guard", () => {
  const body = resolverBody(migration11);
  const guardMessage =
    "One or more services in the replacement request are no longer published or upcoming";
  if (occurrences(body, guardMessage) !== 1) {
    throw new Error("The duplicate replacement deadline guard was not removed from migration 11.");
  }
  if (occurrences(body, "<= pg_catalog.now()") !== 1) {
    throw new Error("Migration 11 must retain exactly one transaction-time deadline guard before migration 16.");
  }
  if (!body.includes("reviewed_at = pg_catalog.now()")) {
    throw new Error("The replacement approval audit timestamp must remain transaction-time based.");
  }
});

Deno.test("release clock migration reconciles the release-specific two-check resolver", () => {
  const planStart = clockMigration.indexOf(
    "'gms_internal.admin_resolve_replacement(uuid,uuid)'",
  );
  const planEnd = clockMigration.indexOf(
    "),\n(\n  'gms_internal.admin_execute_servant_swap",
    planStart,
  );
  const planRow = clockMigration.slice(planStart, planEnd);
  if (planStart < 0 || planEnd <= planStart || !/\n\s*2,\s*\n\s*NULL\s*$/.test(planRow)) {
    throw new Error("The release resolver must expect exactly two post-lock temporal checks.");
  }

  for (const fragment of [
    "pg_catalog.pg_get_functiondef(v_oid)",
    "v_now_guard text",
    "v_checked_guard text",
    "v_now_count = 2",
    "v_checked_count = 2",
    "Expected one or two identical replacement deadline guards",
    "EXECUTE v_definition",
    "v_checked_at := pg_catalog.clock_timestamp();",
    "v_checked_at timestamptz;",
    "pg_catalog.now()",
  ]) {
    if (!clockMigration.includes(fragment)) {
      throw new Error("The portable, fail-closed clock migration is missing: " + fragment);
    }
  }
  if (!clockMigration.includes("reviewed_at")) {
    throw new Error("The clock migration must document preservation of transaction-time audit metadata.");
  }
  if (clockMigration.includes("replace(v_definition, 'reviewed_at")) {
    throw new Error("The clock migration must not rewrite reviewed_at audit metadata.");
  }
});

Deno.test("clock migration retains every intended scheduling and D-1 patch target", () => {
  for (const signature of [
    "gms_internal.create_grouped_swap_offer(uuid[],uuid,date,uuid,text)",
    "gms_internal.admin_execute_grouped_swap_offer(uuid)",
    "gms_internal.create_replacement_request_bundle(uuid[],text)",
    "gms_internal.admin_resolve_replacement(uuid,uuid)",
    "gms_internal.admin_execute_servant_swap(uuid)",
    "gms_internal.admin_swap_same_day_assignments(uuid,uuid)",
    "public.gms_validate_serving_request_insert()",
    "public.guard_servant_assignment_update()",
    "public.gms_guard_dated_availability_write()",
    "public.gms_guard_recurring_availability_write()",
    "public.auto_confirm_d1_assignments()",
  ]) {
    if (!clockMigration.includes(signature)) {
      throw new Error("The post-lock clock migration target is missing: " + signature);
    }
  }

  for (const fragment of [
    "FOR UPDATE OF a",
    "EXIT WHEN v_next_due_date = v_due_date",
    "v_next_due_date := v_jakarta_today + 1",
    "v_checked_at := pg_catalog.clock_timestamp();",
    "DROP TABLE _gms_post_lock_clock_patch_plan;",
  ]) {
    if (!clockMigration.includes(fragment)) {
      throw new Error("The D-1 or patch-plan safety invariant is missing: " + fragment);
    }
  }
});
