const baseSameDayMigration = await Deno.readTextFile(
  "supabase/migrations/20261203174346_gms_same_day_grouped_servant_swap.sql",
);
const relationshipGuard = await Deno.readTextFile(
  "supabase/migrations/20261104143030_gms_serving_request_relationship_guard.sql",
);
const guardFix = await Deno.readTextFile(
  "supabase/migrations/20261218184021_gms_grouped_same_day_swap_request_context.sql",
);
const requestRegression = await Deno.readTextFile(
  "supabase/tests/grouped_same_day_swap_request_guard.sql",
);
const workloadFix = await Deno.readTextFile(
  "supabase/migrations/20261218191232_gms_grouped_swap_same_day_workload_exclusions.sql",
);
const workloadRegression = await Deno.readTextFile(
  "supabase/tests/grouped_same_day_swap_workload_approval.sql",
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
  assert(
    requestRegression.includes("generate_series(current_date+8,current_date+180,interval '1 day')") &&
      requestRegression.includes("public.create_grouped_swap_offer("),
    "The SQL guard regression must create a fresh future-dated grouped request fixture.",
  );
  assert(
    requestRegression.includes("public.gms_availability_rule_matches(r,d::date)") &&
      requestRegression.includes("public.gms_servant_matches_preferences("),
    "The SQL guard fixture must respect recurring availability and service preferences.",
  );
  assert(
    !requestRegression.includes("DISABLE TRIGGER serving_requests_d3_cutoff") &&
      !requestRegression.includes("dc4b7d66-4581-45e0-9714-4ee6946c66db"),
    "The test must preserve the D-3 trigger and avoid shared seeded assignments.",
  );
});

Deno.test("grouped creator sets and clears context around only its serving-request insert", () => {
  assert(
    guardFix.includes("v_context_insert || v_insert_anchor"),
    "The grouped-offer function must inject the context before its serving-request INSERT.",
  );
  assert(
    guardFix.includes("v_returning_anchor || v_context_cleanup"),
    "The grouped-offer function must delete context immediately after the INSERT returns.",
  );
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

Deno.test("same-day grouped swap workload counts exclude each servant's outgoing block", () => {
  assert(
    workloadFix.includes("v_requester_new text := $requester_new$") &&
      workloadFix.includes("AND a.id<>ALL(v_source_ids)"),
    "Requester workload must exclude the requester’s outgoing source assignments.",
  );
  assert(
    workloadFix.includes("v_recipient_new text := $recipient_new$") &&
      workloadFix.includes("AND a.id<>ALL(v_offer.selected_assignment_ids)"),
    "Recipient workload must exclude the recipient’s outgoing selected assignments.",
  );
  assert(
    workloadFix.includes("ELSIF v_req_old_pos=0 AND v_rec_old_pos=0"),
    "The forward migration must be safe to execute again after its exact patch is installed.",
  );

  for (const fragment of [
    "public.create_grouped_swap_offer(",
    "public.respond_grouped_swap_offer(",
    "public.admin_execute_grouped_swap_offer(",
    "generate_series(current_date+8,current_date+180,interval '1 day')",
    "public.gms_availability_rule_matches(r,d::date)",
    "public.gms_servant_matches_preferences(",
    "Final active service workloads are not three for the requester and two for the recipient",
    "'grouped-swap-target:'||v_offer_id::text",
    "'grouped-swap-requester:'||v_offer_id::text",
    "gms_internal.grouped_swap_request_context",
    "gms_internal.assignment_operation_context",
  ]) {
    assert(
      workloadRegression.includes(fragment),
      "The rollback-only 2-to-3 approval regression must cover: " + fragment,
    );
  }
});
