/// <reference lib="deno.ns" />

const migration = await Deno.readTextFile(
  "supabase/migrations/20261125220000_gms_production_drift_only_promotion_20261125.sql",
);

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

Deno.test("Production drift-only migration preserves legacy recurrence patterns and adds the missing week patterns", () => {
  for (const pattern of [
    "weekday", "saturday", "sunday", "first_week", "second_week", "third_week",
    "last_week", "nth_weekday", "month_edges", "custom_weekly", "weekend_occurrence",
  ]) {
    assert(migration.includes(`'${pattern}'::text`), `Production migration is missing ${pattern}.`);
  }
});

Deno.test("Production drift-only migration updates both recurrence matcher overloads", () => {
  const definitions = migration.match(/CREATE OR REPLACE FUNCTION public\\.gms_availability_rule_matches\\(/g) ?? [];
  assert(definitions.length === 2, "Both composite-row and legacy scalar matcher overloads must be replaced.");
  for (const pattern of ["first_week", "third_week", "last_week", "weekend_occurrence"]) {
    assert(migration.includes(`WHEN '${pattern}' THEN`), `Database matcher is missing ${pattern}.`);
  }
  assert(migration.includes("REVOKE ALL ON FUNCTION public.gms_availability_rule_matches(public.servant_availability_rules,date)"),
    "Composite matcher privileges must remain restricted.");
  assert(migration.includes("REVOKE ALL ON FUNCTION public.gms_availability_rule_matches(text,date,smallint,smallint)"),
    "Legacy matcher privileges must remain restricted.");
});
