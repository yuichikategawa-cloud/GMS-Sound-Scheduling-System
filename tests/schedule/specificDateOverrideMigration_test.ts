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
