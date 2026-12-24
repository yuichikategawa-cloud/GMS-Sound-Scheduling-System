const migration = await Deno.readTextFile("supabase/migrations/20261126090000_gms_grouped_cross_date_swap_offers.sql");

Deno.test("grouped swap offers are private to participants and administrators", () => {
  for (const fragment of [
    "ALTER TABLE public.grouped_swap_offers ENABLE ROW LEVEL SECURITY",
    "ALTER TABLE public.grouped_swap_offer_items ENABLE ROW LEVEL SECURITY",
    "public.is_admin()",
    "s.auth_user_id = (SELECT auth.uid())",
    "CREATE OR REPLACE FUNCTION public.respond_grouped_swap_offer",
  ]) {
    if (!migration.includes(fragment)) throw new Error(`Missing grouped offer security contract: ${fragment}`);
  }
});

Deno.test("recipient can accept a subset or decline without mutating assignments", () => {
  const respond = migration.slice(migration.indexOf("CREATE OR REPLACE FUNCTION public.respond_grouped_swap_offer"), migration.indexOf("CREATE OR REPLACE FUNCTION public.admin_execute_grouped_swap_offer"));
  for (const fragment of [
    "p_selected_assignment_ids uuid[]",
    "v_offer.target_servant_id IS DISTINCT FROM v_servant_id",
    "response_status='declined'",
    "response_status='accepted'",
    "Select one or more services from this offer",
  ]) {
    if (!respond.includes(fragment)) throw new Error(`Missing recipient response behavior: ${fragment}`);
  }
  if (respond.includes("UPDATE public.assignments")) throw new Error("Recipient response must not directly mutate assignments.");
});

Deno.test("admin grouped swap execution validates acceptance and performs one atomic assignment exchange", () => {
  const execute = migration.slice(migration.indexOf("CREATE OR REPLACE FUNCTION public.admin_execute_grouped_swap_offer"));
  for (const fragment of [
    "IF NOT public.is_admin()",
    "v_offer.response_status <> 'accepted'",
    "a.servant_id IS DISTINCT FROM v_offer.target_servant_id",
    "UPDATE public.assignments SET servant_id=v_req.requester_servant_id",
    "UPDATE public.assignments SET servant_id=v_offer.target_servant_id",
    "confirmation_status='pending'",
    "UPDATE public.serving_requests SET status='approved'",
  ]) {
    if (!execute.includes(fragment)) throw new Error(`Missing atomic execution safeguard: ${fragment}`);
  }
});

const sameDayGroupedSwapMigration = await Deno.readTextFile("supabase/migrations/20261203174346_gms_same_day_grouped_servant_swap.sql");

Deno.test("servant grouped swap creation accepts the same date while excluding only the exchanged blocks from church conflicts", () => {
  const creatorStart = sameDayGroupedSwapMigration.indexOf("CREATE OR REPLACE FUNCTION gms_internal.create_grouped_swap_offer(");
  const creatorEnd = sameDayGroupedSwapMigration.indexOf("$function$;", creatorStart);
  const creator = sameDayGroupedSwapMigration.slice(creatorStart, creatorEnd);
  for (const fragment of [
    "p_target_servant_id = v_requester_id",
    "s.service_date=p_target_service_date",
    "a.id=ANY(p_source_assignment_ids)",
    "s.location_id=p_target_location_id",
    "The selected servant has another assignment at a different church",
    "Your offer must include all your upcoming services at this church on this date",
    "AND s.service_date=v_source_schedule.service_date",
  ]) {
    if (!creator.includes(fragment)) throw new Error("Same-day grouped swap creation is missing " + fragment);
  }
  if (creator.includes("Choose a different service date")) {
    throw new Error("Grouped swap creation must no longer reject the source service date.");
  }
});

Deno.test("same-day grouped swap execution exchanges both blocks atomically and retains the existing guardrails", () => {
  const executorStart = sameDayGroupedSwapMigration.indexOf("CREATE OR REPLACE FUNCTION gms_internal.admin_execute_grouped_swap_offer(");
  const executorEnd = sameDayGroupedSwapMigration.indexOf("$function$;", executorStart);
  const executor = sameDayGroupedSwapMigration.slice(executorStart, executorEnd);
  for (const fragment of [
    "a.id<>ALL(v_source_ids)",
    "a.id<>ALL(v_offer.selected_assignment_ids)",
    "The same-day swap would create an overlapping service",
    "gms_internal.assignment_operation_context",
    "allow_same_day_swap",
    "WHEN a.id=ANY(v_source_ids) THEN v_offer.target_servant_id",
    "WHEN a.id=ANY(v_offer.selected_assignment_ids) THEN v_req.requester_servant_id",
    "v_offer.target_service_date=v_source_schedule.service_date",
    "no-consecutive-days",
    "gms_lock_assignment_conflict_keys",
    "gms_lock_availability_servants",
    "v_expected_source_ids IS DISTINCT FROM v_source_ids",
  ]) {
    if (!executor.includes(fragment)) throw new Error("Same-day grouped swap executor is missing " + fragment);
  }
  if (!executor.includes("v_selected_count NOT BETWEEN 1 AND 4") || !executor.includes("cardinality(v_source_ids) NOT BETWEEN 1 AND 4") || !executor.includes(")+v_selected_count>4") || !executor.includes(")+cardinality(v_source_ids)>4")) {
    throw new Error("Same-day grouped swaps must retain the four-service daily limit.");
  }
});

const wrappers = await Deno.readTextFile("supabase/migrations/20261126093000_gms_grouped_swap_private_rpc_wrappers.sql");

Deno.test("grouped swap privileged implementations remain private behind invoker RPC wrappers", () => {
  for (const name of [
    "create_grouped_swap_offer",
    "respond_grouped_swap_offer",
    "admin_execute_grouped_swap_offer",
  ]) {
    if (!wrappers.includes(`ALTER FUNCTION public.${name}`)) {
      throw new Error(`Missing private-schema move for ${name}`);
    }
    if (!wrappers.includes(`SECURITY INVOKER`)) {
      throw new Error("Public grouped swap wrappers must execute as invokers.");
    }
    if (!wrappers.includes(`gms_internal.${name}`)) {
      throw new Error(`Missing private implementation call for ${name}`);
    }
  }
});

const executorRewrap = await Deno.readTextFile("supabase/migrations/20261126096000_gms_grouped_swap_executor_private_rewrap.sql");

Deno.test("final grouped swap executor hardening preserves private implementation and invoker wrapper", () => {
  for (const fragment of [
    "ALTER FUNCTION public.admin_execute_grouped_swap_offer(uuid) SET SCHEMA gms_internal",
    "SECURITY INVOKER",
    "gms_internal.admin_execute_grouped_swap_offer($1)",
    "GRANT EXECUTE ON FUNCTION public.admin_execute_grouped_swap_offer(uuid)",
  ]) {
    if (!executorRewrap.includes(fragment)) {
      throw new Error(`Final executor rewrap is missing: ${fragment}`);
    }
  }
});

const recipientNotification = await Deno.readTextFile("supabase/migrations/20261126097000_gms_grouped_swap_recipient_notification.sql");

Deno.test("grouped swap offer creation notifies the recipient with the service count and Inbox action", () => {
  for (const fragment of [
    "GET DIAGNOSTICS v_target_count = ROW_COUNT",
    "Grouped swap offer received",
    "gms_emit_serving_notification",
    "grouped-swap-offer:",
    "accept all services, choose individual services, or decline",
  ]) {
    if (!recipientNotification.includes(fragment)) {
      throw new Error(`Recipient offer notification is missing: ${fragment}`);
    }
  }
});


Deno.test("grouped swap legacy request target is selected only from the valid published future group", async () => {
  for (const migrationPath of [
    "supabase/migrations/20261126090000_gms_grouped_cross_date_swap_offers.sql",
    "supabase/migrations/20261126097000_gms_grouped_swap_recipient_notification.sql",
  ]) {
    const source = await Deno.readTextFile(migrationPath);
    const insertStart = source.indexOf("INSERT INTO public.serving_requests");
    const insertEnd = source.indexOf("RETURNING id INTO v_request_id", insertStart);
    if (insertStart < 0 || insertEnd < 0) throw new Error(`Missing grouped request insert in ${migrationPath}`);
    const insert = source.slice(insertStart, insertEnd);
    for (const fragment of [
      "s.status='published'",
      "(s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta' > now()",
      "ORDER BY s.start_time, a.id",
    ]) {
      if (!insert.includes(fragment)) {
        throw new Error(`Legacy request target selection in ${migrationPath} is missing ${fragment}`);
      }
    }
  }
});



const multiServiceWrapper = await Deno.readTextFile("supabase/migrations/20261127113000_gms_grouped_swap_multi_service_invoker_wrapper.sql");

Deno.test("multi-service grouped swap RPC remains an invoker wrapper over the private implementation", () => {
  for (const fragment of [
    "CREATE OR REPLACE FUNCTION public.create_grouped_swap_offer(",
    "p_source_assignment_ids uuid[]",
    "SECURITY INVOKER",
    "gms_internal.create_grouped_swap_offer($1,$2,$3,$4,$5)",
    "REVOKE ALL ON FUNCTION public.create_grouped_swap_offer(uuid[],uuid,date,uuid,text)",
    "GRANT EXECUTE ON FUNCTION gms_internal.create_grouped_swap_offer(uuid[],uuid,date,uuid,text)",
  ]) {
    if (!multiServiceWrapper.includes(fragment)) {
      throw new Error(`Multi-service invoker wrapper is missing ${fragment}`);
    }
  }
});

Deno.test("grouped swap administrator executor exposes only an invoker wrapper", () => {
  for (const fragment of [
    "CREATE OR REPLACE FUNCTION public.admin_execute_grouped_swap_offer(p_offer_id uuid)",
    "SECURITY INVOKER",
    "gms_internal.admin_execute_grouped_swap_offer($1)",
    "REVOKE ALL ON FUNCTION public.admin_execute_grouped_swap_offer(uuid)",
    "GRANT EXECUTE ON FUNCTION gms_internal.admin_execute_grouped_swap_offer(uuid)",
  ]) {
    if (!multiServiceWrapper.includes(fragment)) {
      throw new Error(`Grouped swap executor wrapper is missing ${fragment}`);
    }
  }
});


Deno.test("grouped swap migrations are ordered after their prerequisite schema and implementations", () => {
  const orderedVersions = [
    "20261126090000_gms_grouped_cross_date_swap_offers.sql",
    "20261127090000_gms_multi_service_grouped_swap_sources.sql",
    "20261127093000_gms_block_invalid_grouped_swap_creation.sql",
    "20261127094000_gms_notify_multi_service_swap_recipient.sql",
    "20261127094500_gms_validate_grouped_swap_destination_dates.sql",
    "20261127110000_gms_require_full_requester_swap_bundle.sql",
    "20261127111000_gms_grouped_swap_immutable_history.sql",
    "20261127112000_gms_grouped_swap_notifications_and_history_backfill.sql",
    "20261127113000_gms_grouped_swap_multi_service_invoker_wrapper.sql",
    "20261127114000_gms_grouped_swap_offer_creation_guard_and_notification.sql",
    "20261203174346_gms_same_day_grouped_servant_swap.sql",
    "20261216092829_gms_grouped_swap_recipient_expiry_guard.sql",
  ];
  const versions = orderedVersions.map((name) => Number(name.slice(0, 14)));
  for (let i = 1; i < versions.length; i++) {
    if (versions[i] <= versions[i - 1]) {
      throw new Error("Grouped swap migration dependencies must be applied in ascending version order.");
    }
  }
});


const multiServiceInvalidGuard = await Deno.readTextFile("supabase/migrations/20261127093000_gms_block_invalid_grouped_swap_creation.sql");
const multiServiceNotification = await Deno.readTextFile("supabase/migrations/20261127094000_gms_notify_multi_service_swap_recipient.sql");
const finalDestinationValidation = await Deno.readTextFile("supabase/migrations/20261127094500_gms_validate_grouped_swap_destination_dates.sql");

Deno.test("multi-service grouped swap migration sequence separates guard, notification, and destination validation", () => {
  for (const fragment of [
    "date you would receive this swap",
    "date they would receive your service",
  ]) {
    if (!finalDestinationValidation.includes(fragment)) {
      throw new Error(`Destination validation migration is missing ${fragment}`);
    }
  }
  if (!multiServiceInvalidGuard.includes("already have an assignment at another church on the source date")) {
    throw new Error("The invalid-creation migration must guard the requester's source date.");
  }
  if (!multiServiceNotification.includes("PERFORM public.gms_emit_serving_notification(")) {
    throw new Error("The multi-service notification migration must notify the recipient.");
  }
});


const finalGroupedSwapCreation = await Deno.readTextFile("supabase/migrations/20261127114000_gms_grouped_swap_offer_creation_guard_and_notification.sql");

Deno.test("final grouped swap offer creation retains every cross-church guard and recipient notification", () => {
  for (const fragment of [
    "already have an assignment at another church on the source date",
    "already has an assignment at another church on the target date",
    "date you would receive this swap",
    "date they would receive your service",
    "PERFORM public.gms_emit_serving_notification(",
    "'Grouped swap offer received'",
    "'grouped-swap-offer:'||v_offer_id::text",
  ]) {
    if (!finalGroupedSwapCreation.includes(fragment)) {
      throw new Error(`Final grouped swap creation migration is missing ${fragment}`);
    }
  }
  const notifyAt = finalGroupedSwapCreation.indexOf("PERFORM public.gms_emit_serving_notification(");
  const returnAt = finalGroupedSwapCreation.indexOf("RETURN v_offer_id;", notifyAt);
  if (notifyAt < 0 || returnAt < notifyAt) {
    throw new Error("The final grouped swap creation function must notify the recipient before returning.");
  }
});


const groupedSwapRecipientExpiryGuard = await Deno.readTextFile(
  "supabase/migrations/20261216092829_gms_grouped_swap_recipient_expiry_guard.sql",
);

Deno.test("grouped swap recipient response rejects resolved requests and any expired or unavailable source or target service", () => {
  const functionStart = groupedSwapRecipientExpiryGuard.indexOf(
    "CREATE OR REPLACE FUNCTION gms_internal.respond_grouped_swap_offer(",
  );
  const functionEnd = groupedSwapRecipientExpiryGuard.indexOf("$function$;", functionStart);
  if (functionStart < 0 || functionEnd <= functionStart) {
    throw new Error("The grouped swap recipient expiry migration must replace the private response RPC.");
  }
  const response = groupedSwapRecipientExpiryGuard.slice(functionStart, functionEnd);

  for (const fragment of [
    "SECURITY DEFINER",
    "SET search_path TO 'pg_catalog', 'public', 'pg_temp'",
    "PERFORM gms_internal.acquire_scheduling_write_mutex()",
    "FROM public.grouped_swap_offers",
    "FOR UPDATE",
    "FROM public.serving_requests",
    "v_request.status IS DISTINCT FROM 'pending'",
    "source_assignment_ids",
    "ARRAY[v_request.assignment_id]::uuid[]",
    "grouped_swap_offer_items",
    "v_valid_source_count <> v_source_count",
    "v_valid_target_count <> v_target_count",
    "a.servant_id = v_offer.target_servant_id",
    "s.service_date = v_offer.target_service_date",
    "s.location_id = v_offer.target_location_id",
    "s.status = 'published'",
    "AT TIME ZONE 'Asia/Jakarta' > v_checked_at",
    "v_checked_at := clock_timestamp()",
    "responded_at = v_checked_at",
  ]) {
    if (!response.includes(fragment)) {
      throw new Error("Grouped swap recipient expiry guard is missing " + fragment);
    }
  }

  const declineIndex = response.indexOf("IF NOT p_accept THEN");
  const parentRequestGuardIndex = response.indexOf("v_request.status IS DISTINCT FROM 'pending'");
  if (declineIndex < 0 || parentRequestGuardIndex <= declineIndex) {
    throw new Error("Declining must remain available before the parent-request acceptance guard.");
  }
  if (response.includes("UPDATE public.assignments")) {
    throw new Error("Recipient response must not directly mutate assignment rows.");
  }
});



const declinedGroupedSwapMigration = await Deno.readTextFile("supabase/migrations/20261223090000_gms_grouped_swap_declined_assignment_exclusion.sql");

Deno.test("grouped same-day swap creation and approval exclude declined assignments from both bundles", () => {
  for (const fragment of [
    "gms_internal.create_grouped_swap_offer(uuid[],uuid,date,uuid,text)",
    "gms_internal.admin_execute_grouped_swap_offer(uuid)",
    "a.confirmation_status IS DISTINCT FROM ''declined''",
    "a.confirmation_status = ''declined''",
    "Unexpected grouped swap final source-bundle revalidation",
    "grouped swap target-offer integrity guard",
  ]) {
    if (!declinedGroupedSwapMigration.includes(fragment)) {
      throw new Error("Declined-assignment grouped swap migration is missing " + fragment);
    }
  }
});
