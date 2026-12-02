const migration = await Deno.readTextFile("supabase/migrations/20261202162816_gms_serving_request_d3_calendar_cutoff.sql");

Deno.test("swap and replacement request D-3 migration guards inserts and relevant updates at the database boundary", () => {
  for (const fragment of [
    "CREATE OR REPLACE FUNCTION gms_internal.gms_enforce_serving_request_d3_cutoff()",
    "SECURITY DEFINER",
    "SET search_path TO ''",
    "IF NEW.request_type NOT IN ('swap', 'replacement') THEN",
    "FROM public.schedules s",
    "(clock_timestamp() AT TIME ZONE 'Asia/Jakarta')::date + 3",
    "BEFORE INSERT OR UPDATE OF request_type, schedule_id",
    "ON public.serving_requests",
    "EXECUTE FUNCTION gms_internal.gms_enforce_serving_request_d3_cutoff()",
    "REVOKE ALL ON FUNCTION gms_internal.gms_enforce_serving_request_d3_cutoff()",
    "FROM PUBLIC, anon, authenticated, service_role",
  ]) {
    if (!migration.includes(fragment)) throw new Error("Missing serving-request cutoff database safeguard: " + fragment);
  }
  if (migration.includes("(now() AT TIME ZONE 'Asia/Jakarta')::date + 3")) {
    throw new Error("The cutoff must use execution-time clock_timestamp(), not transaction-start now().");
  }
});

Deno.test("request cutoff migration excludes unrelated request types and leaves existing request status transitions alone", () => {
  if (!migration.includes("IF NEW.request_type NOT IN ('swap', 'replacement') THEN")) {
    throw new Error("The database guard must explicitly cover both supported request types.");
  }
  if (migration.includes("UPDATE public.serving_requests SET status")) {
    throw new Error("The cutoff migration must not rewrite existing requests.");
  }
});
