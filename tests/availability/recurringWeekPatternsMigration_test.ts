/// <reference lib="deno.ns" />

const migration = await Deno.readTextFile(
  "supabase/migrations/20261125021000_gms_recurring_availability_week_patterns.sql",
);

Deno.test("recurring week migration expands the database pattern constraint without dropping legacy patterns", () => {
  for (const pattern of [
    "weekday",
    "saturday",
    "sunday",
    "first_week",
    "second_week",
    "third_week",
    "last_week",
    "nth_weekday",
    "month_edges",
    "custom_weekly",
  ]) {
    if (!migration.includes(`'${pattern}'::text`)) {
      throw new Error(`Migration is missing the ${pattern} recurrence pattern.`);
    }
  }
});

Deno.test("recurring week migration updates both database matcher overloads", () => {
  const definitions = migration.match(/CREATE OR REPLACE FUNCTION public\.gms_availability_rule_matches\(/g) ?? [];
  if (definitions.length !== 2) {
    throw new Error("Both composite-row and legacy scalar matcher overloads must be replaced.");
  }
  for (const pattern of ["first_week", "third_week", "last_week"]) {
    if (!migration.includes(`WHEN '${pattern}' THEN`)) {
      throw new Error(`Database matcher is missing ${pattern}.`);
    }
  }
  if (!migration.includes("REVOKE ALL ON FUNCTION public.gms_availability_rule_matches(public.servant_availability_rules, date)")) {
    throw new Error("Composite matcher privileges must remain restricted.");
  }
  if (!migration.includes("REVOKE ALL ON FUNCTION public.gms_availability_rule_matches(text, date, smallint, smallint)")) {
    throw new Error("Legacy matcher privileges must remain restricted.");
  }
});

Deno.test("weekend occurrence migration includes both matcher overloads and last-weekend handling", async () => {
 const source = await Deno.readTextFile("supabase/migrations/20261127091000_gms_recurring_availability_weekend_occurrence.sql");
 for (const fragment of ["'weekend_occurrence'::text", "WHEN 'weekend_occurrence' THEN", "p_ordinal=5"]) if (!source.includes(fragment)) throw new Error(`Missing weekend recurrence SQL fragment: ${fragment}`);
});


Deno.test("weekend month-boundary migration prevents a Saturday from crossing into the next month's occurrence", async () => {
  const source = await Deno.readTextFile("supabase/migrations/20261127092000_gms_weekend_recurrence_month_boundary.sql");
  for (const fragment of ["WHEN 'weekend_occurrence' THEN", "extract(month FROM p_service_date)", "extract(year FROM p_service_date)", "p_ordinal=5"]) {
    if (!source.includes(fragment)) throw new Error(`Missing weekend month-boundary SQL fragment: ${fragment}`);
  }
  const definitions = source.match(/CREATE OR REPLACE FUNCTION public\\.gms_availability_rule_matches\\(/g) ?? [];
  if (definitions.length !== 2) throw new Error("Both database matcher overloads must enforce the month boundary.");
});
