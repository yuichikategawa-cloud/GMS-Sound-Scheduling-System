/// <reference lib="deno.ns" />

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const migrationPath = new URL(
  "../../supabase/migrations/20261122171000_gms_specific_service_date_overrides_recurring_unavailability.sql",
  import.meta.url,
);

Deno.test("specific-date migration skips only the absent legacy weekend replacement RPC", async () => {
  const migration = await Deno.readTextFile(migrationPath);
  const loopStart = migration.indexOf("FOR v_target IN");
  const loopEnd = migration.indexOf("\n  LOOP", loopStart);
  assert(loopStart >= 0 && loopEnd > loopStart, "The guarded scheduling-function target loop must exist.");

  const targetQuery = migration.slice(loopStart, loopEnd);
  const optionalSignature = "public.admin_replace_weekend_schedules_atomic(jsonb)";
  assert(
    targetQuery.includes(optionalSignature),
    "The legacy atomic weekend replacement function must remain covered when present.",
  );
  assert(
    /WHERE\s+targets\.signature\s*<>\s*'public\.admin_replace_weekend_schedules_atomic\(jsonb\)'\s+OR\s+pg_catalog\.to_regprocedure\(targets\.signature\)\s+IS\s+NOT\s+NULL/s.test(targetQuery),
    "The legacy atomic weekend RPC must be filtered using to_regprocedure so Production can omit it safely.",
  );

  const requiredSignatures = [
    "public.admin_save_schedule_with_assignments(uuid,jsonb,jsonb)",
    "public.admin_apply_monthly_schedule_plan(date,jsonb,jsonb,boolean)",
    "public.admin_publish_schedules_grouped(uuid,uuid[],text)",
    "public.admin_replace_generated_weekend_schedules(jsonb)",
    "public.gms_guard_assignment_preferences()",
  ];
  for (const signature of requiredSignatures) {
    assert(targetQuery.includes(signature), `Required Production scheduling target is missing: ${signature}`);
  }
});

Deno.test("specific-date migration keeps same-day swap validation required and fail-closed", async () => {
  const migration = await Deno.readTextFile(migrationPath);
  assert(
    migration.includes("'public.admin_swap_same_day_assignments(uuid,uuid)'::regprocedure"),
    "The same-day block-swap function must remain a required migration target.",
  );
  assert(
    migration.includes("Expected exactly one recurring-availability block in admin_swap_same_day_assignments"),
    "The same-day block-swap patch must retain its exact-match fail-closed assertion.",
  );
  assert(
    migration.includes("public.gms_servant_has_specific_date_service_allowance("),
    "The narrow exact-date church/service allowance must remain enforced.",
  );
});


Deno.test("latest specific-service override migration preserves hard blocks and exact scope", async () => {
  const latestMigration = await Deno.readTextFile(new URL(
    "../../supabase/migrations/20261123121000_gms_specific_service_override_recurring_unavailability.sql",
    import.meta.url,
  ));

  assert(
    latestMigration.includes("CREATE OR REPLACE FUNCTION public.admin_save_schedule_with_assignments"),
    "The latest migration must update the final schedule-save RPC definition.",
  );
  assert(
    latestMigration.includes("JOIN public.servant_availability av"),
    "Explicit dated Unavailable records must remain a hard block.",
  );
  assert(
    latestMigration.includes("av.status = 'unavailable'"),
    "The explicit dated Unavailable guard must remain active.",
  );
  assert(
    latestMigration.includes("public.gms_availability_rule_matches(r, v_service_date)"),
    "Recurring unavailability must still be evaluated for the service date.",
  );
  assert(
    latestMigration.includes("p.rule_type = 'allowed_specific_service_date'") &&
      latestMigration.includes("p.specific_service_date = v_service_date") &&
      latestMigration.includes("p.location_id = v_location_id") &&
      latestMigration.includes("v_service_name = ANY(p.service_names)"),
    "The exception must match the exact date, church and service name.",
  );
  assert(
    latestMigration.includes("IF v_metadata_changed THEN") &&
      latestMigration.includes("SET confirmation_status = 'pending'"),
    "Material schedule edits must still reset affected confirmations to pending.",
  );
});

Deno.test("D-1 confirmation migrations enforce Jakarta D-1 and per-admin idempotency", async () => {
  const baseMigration = await Deno.readTextFile(new URL(
    "../../supabase/migrations/20261123081507_gms_restore_d1_automatic_assignment_confirmation.sql",
    import.meta.url,
  ));
  const hardeningMigration = await Deno.readTextFile(new URL(
    "../../supabase/migrations/20261123083654_gms_harden_d1_confirmation_context_and_admin_notifications.sql",
    import.meta.url,
  ));

  assert(
    baseMigration.includes("v_due_date := v_jakarta_today + 1;") &&
      baseMigration.includes("s.service_date = v_due_date"),
    "Only services scheduled for tomorrow in Jakarta may be automatically confirmed.",
  );
  assert(
    baseMigration.includes("allow_d1_confirmation") &&
      baseMigration.includes("Assignments are automatically confirmed at D-1; manual servant confirmation is disabled."),
    "The database trigger must authorize only the private D-1 confirmation routine.",
  );
  assert(
    baseMigration.includes("gms-auto-confirm-d1") &&
      baseMigration.includes("'0 17 * * *'") &&
      baseMigration.includes("SELECT public.auto_confirm_d1_assignments();"),
    "The D-1 job must be scheduled at midnight Asia/Jakarta (17:00 UTC).",
  );
  assert(
    baseMigration.includes("to_regprocedure('public.auto_confirm_h7_assignments()')") &&
      baseMigration.includes("DROP FUNCTION public.auto_confirm_h7_assignments()"),
    "The obsolete H-7 routine must be retired safely when it exists.",
  );
  assert(
    baseMigration.includes("DROP COLUMN IF EXISTS allow_h7_confirmation"),
    "The obsolete H-7-only private capability must be removed.",
  );
  assert(
    baseMigration.includes("CREATE SCHEMA IF NOT EXISTS gms_internal") &&
      baseMigration.includes("CREATE TABLE IF NOT EXISTS gms_internal.assignment_operation_context") &&
      baseMigration.includes("ENABLE ROW LEVEL SECURITY") &&
      baseMigration.includes("REVOKE ALL ON TABLE gms_internal.assignment_operation_context"),
    "The base D-1 migration must bootstrap the private transaction context safely when Production lacks it.",
  );
  assert(
    hardeningMigration.includes("'d1-admin-summary:' || v_due_date::text || ':' || p.id::text"),
    "Each administrator must receive an independently idempotent D-1 summary notification.",
  );
  assert(
    !hardeningMigration.includes("cron.schedule(") &&
      !hardeningMigration.includes("auto_confirm_h7_assignments"),
    "The follow-up migration must not replay cron scheduling or H-7 retirement from the base migration.",
  );
});


Deno.test("recurring service-scope migration preserves legacy all-service behavior and validates scoped selections", async () => {
  const migration = await Deno.readTextFile(new URL(
    "../../supabase/migrations/20261124173000_recurring_availability_service_scope.sql",
    import.meta.url,
  ));
  assert(migration.includes("ADD COLUMN IF NOT EXISTS service_scope_mode text NOT NULL DEFAULT 'all'"),
    "Existing recurring rules must default to applying to all services.");
  assert(migration.includes("ADD COLUMN IF NOT EXISTS service_names text[] NOT NULL DEFAULT '{}'"),
    "Existing recurring rules must receive an empty service-name list.");
  assert(migration.includes("CHECK (service_scope_mode IN ('all', 'only', 'except'))"),
    "Only supported recurring service-scope modes may be stored.");
  assert(migration.includes("service_scope_mode IN ('only', 'except') AND cardinality(service_names) > 0"),
    "Scoped rules must name at least one service.");
});


Deno.test("database recurring availability guards enforce the selected service scope", async () => {
  const migration = await Deno.readTextFile(new URL(
    "../../supabase/migrations/20261124190000_recurring_availability_service_scope_db_guard.sql",
    import.meta.url,
  ));

  const assignmentGuardStart = migration.indexOf("CREATE OR REPLACE FUNCTION public.gms_guard_assignment_preferences()");
  const recurringGuardStart = migration.indexOf("CREATE OR REPLACE FUNCTION public.gms_guard_recurring_availability_write()");
  const triggerStart = migration.indexOf("CREATE TRIGGER gms_guard_recurring_availability_write_trigger");
  assert(assignmentGuardStart >= 0 && recurringGuardStart > assignmentGuardStart && triggerStart > recurringGuardStart,
    "Both database guards and the refreshed trigger must be present.");

  const assignmentGuard = migration.slice(assignmentGuardStart, recurringGuardStart);
  const recurringGuard = migration.slice(recurringGuardStart, triggerStart);
  for (const mode of ["all", "only", "except"]) {
    assert(assignmentGuard.includes(`service_scope_mode = '${mode}'`),
      `Assignment guard must explicitly support the ${mode} service-scope mode.`);
    assert(recurringGuard.includes(`service_scope_mode = '${mode}'`),
      `Recurring-rule conflict guard must explicitly support the ${mode} service-scope mode.`);
  }
  assert(assignmentGuard.includes("sc.service_name = ANY(r.service_names)") &&
    assignmentGuard.includes("NOT (sc.service_name = ANY(r.service_names))"),
    "Assignment guard must match and exclude the selected service names.");
  assert(recurringGuard.includes("s.service_name = ANY(NEW.service_names)") &&
    recurringGuard.includes("NOT (s.service_name = ANY(NEW.service_names))"),
    "Recurring-rule write guard must scope existing-assignment conflict checks.");
  assert(triggerStart > 0 &&
    migration.slice(triggerStart).includes("service_scope_mode, service_names"),
    "Changing either service-scope field must re-run the recurring-rule write guard.");
});
