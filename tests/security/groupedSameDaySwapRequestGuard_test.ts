const baseSameDayMigration = await Deno.readTextFile(
  "supabase/migrations/20261203174346_gms_same_day_grouped_servant_swap.sql",
);
const relationshipGuard = await Deno.readTextFile(
  "supabase/migrations/20261104143030_gms_serving_request_relationship_guard.sql",
);
const guardFix = await Deno.readTextFile(
  "supabase/migrations/20261218171000_gms_grouped_same_day_swap_request_context.sql",
);

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function count(source: string, needle: string): number {
  return source.split(needle).length - 1;
}

function extractFunction(source: string, signature: string, nextSignature: string): string {
  const start = source.indexOf(signature);
  const end = source.indexOf(nextSignature, start + signature.length);
  assert(start >= 0 && end > start, "Could not isolate function " + signature);
  return source.slice(start, end);
}

Deno.test("same-day grouped swap execution is already supported by the release migration", () => {
  const creator = extractFunction(
    baseSameDayMigration,
    "CREATE OR REPLACE FUNCTION gms_internal.create_grouped_swap_offer(",
    "CREATE OR REPLACE FUNCTION gms_internal.admin_execute_grouped_swap_offer(",
  );
  assert(
    creator.includes("The swap may target the same service date."),
    "Grouped swap creation must retain the explicit same-day contract.",
  );
  assert(
    !creator.includes("Choose a different service date"),
    "The grouped offer creator must not impose the legacy cross-date-only restriction.",
  );
  assert(
    baseSameDayMigration.includes("IF v_offer.target_service_date=v_source_schedule.service_date THEN"),
    "The grouped executor must retain its atomic same-day execution path.",
  );
});

Deno.test("same-day request exception is limited to the trusted grouped-offer transaction context", () => {
  assert(
    relationshipGuard.includes("A swap request must target a different service date."),
    "The original generic relationship guard must be covered by this regression.",
  );
  assert(
    guardFix.includes("CREATE TABLE IF NOT EXISTS gms_internal.grouped_swap_request_context"),
    "The migration must create its private transaction context table.",
  );
  assert(
    guardFix.includes("REVOKE ALL ON TABLE gms_internal.grouped_swap_request_context"),
    "Authenticated clients must not be able to write the bypass context.",
  );

  for (const fragment of [
    "pg_catalog.txid_current()",
    "swap_context.requester_servant_id = NEW.requester_servant_id",
    "swap_context.source_schedule_id = NEW.schedule_id",
    "swap_context.source_assignment_ids[1] = NEW.assignment_id",
    "swap_context.target_servant_id = NEW.target_servant_id",
    "swap_context.target_service_date = v_target_schedule.service_date",
    "swap_context.target_location_id = v_target_schedule.location_id",
    "Same-day swap requests must use the validated grouped swap offer flow.",
    "IF v_target_schedule.id = v_source_schedule.id THEN",
  ]) {
    assert(guardFix.includes(fragment), "Missing guarded same-day invariant: " + fragment);
  }
});

Deno.test("grouped creator sets and clears context around only its serving-request insert", () => {
  const contextInsert = guardFix.indexOf("INSERT INTO gms_internal.grouped_swap_request_context");
  const requestInsert = guardFix.indexOf("INSERT INTO public.serving_requests");
  const contextDelete = guardFix.indexOf("DELETE FROM gms_internal.grouped_swap_request_context");
  assert(contextInsert >= 0 && requestInsert > contextInsert, "Context must be created before the request trigger fires.");
  assert(contextDelete > requestInsert, "Context must be removed immediately after the request insert.");
  assert(
    guardFix.includes("IF p_target_service_date = v_source_schedule.service_date THEN"),
    "Context creation and cleanup must be restricted to same-day offers.",
  );
  assert(
    guardFix.includes("v_has_insert_context AND v_has_cleanup_context"),
    "The migration must skip a complete reapplication safely.",
  );
  assert(
    guardFix.includes("v_has_insert_context OR v_has_cleanup_context"),
    "The migration must fail closed on a partial context patch.",
  );
});
