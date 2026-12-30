/// <reference lib="deno.ns" />

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function readRepoFile(path: string): Promise<string> {
  return Deno.readTextFile(new URL("../../" + path, import.meta.url));
}

Deno.test("Requests workflow orchestration is owned by its feature hook", async () => {
  const [app, actions, persistence, swapValidation, panel, swapDialog] = await Promise.all([
    readRepoFile("src/App.tsx"),
    readRepoFile("src/features/requests/hooks/useRequestActions.ts"),
    readRepoFile("src/features/requests/services/requestPersistence.ts"),
    readRepoFile("src/features/requests/services/swapValidation.ts"),
    readRepoFile("src/features/requests/components/RequestsPanel.tsx"),
    readRepoFile("src/features/schedule/components/ScheduleDialogs.tsx"),
  ]);

  assert(app.includes('import { useRequestActions } from "./features/requests/hooks/useRequestActions";'),
    "App must compose the Requests-owned action hook.");
  assert(app.includes("const requestActions = useRequestActions({"),
    "App must supply shared session, dialog, data, and UI state dependencies.");

  const handlers = ["submitServingRequest", "submitDirectSwap", "markRequestRead", "reviewRequest", "resolveReplacement"];
  for (const handler of handlers) {
    assert(!app.includes("async function " + handler + "("), "App must not retain the Requests workflow handler " + handler + ".");
    assert(actions.includes("async function " + handler + "("), "The Requests action hook must own " + handler + ".");
  }

  assert(!actions.includes("client.from(") && !actions.includes("client.rpc("), "Requests workflow orchestration must delegate database operations to Requests services.");
  for (const operation of ["createReplacementRequestBundle", "executeServingRequestSwap", "markServingRequestRead", "updateServingRequestReview", "resolveServingRequestReplacement"]) {
    assert(actions.includes(operation), "The Requests hook must delegate " + operation + " to the persistence boundary.");
  }
  assert(swapValidation.includes("findCrossLocationAssignmentConflict"), "Swap revalidation must remain in the Requests validation service.");
  assert(swapDialog.includes('schedule.id!==source.id') &&
    !swapDialog.includes('schedule.service_date!==source.service_date'),
    "The servant grouped swap dialog must allow a published target service on the same date.");
  assert(swapDialog.includes("sourceBlockScheduleIds") &&
    swapDialog.includes("targetBlockScheduleIds"),
    "Same-day swap destination checks must exclude the exchanged blocks but retain unrelated cross-church conflicts.");
  assert(swapValidation.includes("isCrossDateSwap") && actions.includes("Swap cannot be approved because its target details are incomplete"),
    "Swap approval must reject incomplete targets instead of falling through to a generic request review update.");

  const [inbox, inboxStyles] = await Promise.all([
    readRepoFile("src/features/requests/components/ServantInbox.tsx"),
    readRepoFile("src/features/requests/components/RequestsInbox.css"),
  ]);
  assert(panel.includes('role="button"') && panel.includes("tabIndex={0}") &&
    panel.includes('event.key === "Enter"') && panel.includes('event.key === " "'),
    "Administrator notification history cards must support keyboard activation.");
  assert((inbox.match(/role="button"/g) ?? []).length === 2 &&
    inbox.includes('event.key === "Enter"') && inbox.includes('event.key === " "'),
    "Servant notification and request history cards must support keyboard activation.");
  assert(inboxStyles.includes('.inbox-item[role="button"]:focus-visible'),
    "Interactive inbox cards must have a visible keyboard focus indicator.");

  assert(panel.includes("onReview(request, true)") && panel.includes("Approve swap"),
    "Administrators must be able to approve valid swap requests from the Requests panel.");
  assert(panel.includes("target_schedule_id") && panel.includes("target_assignment_id") &&
    panel.includes("target_servant_id") && panel.includes("Recipient gives") && panel.includes("admin-swap-service"),
    "The Requests panel must show the recipient's proposed services and assignments in the exchange card before approval.");
  assert(panel.includes("disabled={!targetIsReviewable}"),
    "Swap approval must be disabled when the source or target assignment is no longer reviewable.");
  const footer = panel.slice(panel.indexOf('<div className="admin-swap-footer">'), panel.indexOf("Past swap requests"));
  assert(footer.includes('className="admin-swap-status"') && footer.includes("onReview(request, false)") && footer.includes(">Decline</button>") && footer.includes('(!groupedOffer || groupedOffer.response_status === "accepted")') && footer.includes("disabled={!targetIsReviewable}"), "Approved compact footer must preserve independent decline and guarded approval.");
  assert(inboxStyles.includes("font-size:var(--type-button);min-height:44px") && inboxStyles.includes(".admin-swap-footer .request-actions .btn.secondary{color:var(--status-danger-text)") && inboxStyles.includes(".admin-swap-status{display:flex;align-items:center;gap:var(--space-2)"), "Approved footer must retain shared typography, spacing, semantic danger and touch target.");
  const responseNoteIndex = panel.indexOf("admin-swap-response-note");
  const requestActionsIndex = panel.indexOf('className="request-actions"', responseNoteIndex);
  assert(panel.includes('groupedOffer && groupedOffer.response_status !== "accepted"') &&
    panel.includes("Awaiting recipient") &&
    panel.includes("Recipient declined") &&
    panel.includes('role="status"') &&
    responseNoteIndex >= 0 && requestActionsIndex > responseNoteIndex &&
    !panel.includes("Recipient: {groupedOffer.response_status}") &&
    !panel.includes("The recipient must accept the offer before administrator approval is available."),
    "Grouped-swap recipient feedback must sit inline in the request status row, before actions, without duplicate pending copy.");
  assert(inboxStyles.includes(".servant-requests-section .admin-swap-response-note") &&
    inboxStyles.includes(".admin-swap-response-note.admin-swap-response-declined") &&
    inboxStyles.includes(".servant-requests-section .request-actions .btn:disabled") &&
    inboxStyles.includes("color:var(--text-secondary)") &&
    inboxStyles.includes("color:var(--status-danger-text)") &&
    !inboxStyles.includes(".admin-swap-response-state"),
    "Inline recipient feedback must use shared compact/theme tokens without creating a second card; blocked approval controls remain explicit.");
  assert(persistence.includes('from("serving_requests")') && persistence.includes("function createServingRequest(") && persistence.includes("admin_execute_servant_swap") && persistence.includes("admin_resolve_replacement"),
    "Request inserts, review writes, and guarded admin RPCs must remain in the Requests persistence service.");

  const forbiddenFeatureImports = ["features/availability/", "features/notifications/", "features/auth/", "features/statistics/", "features/audit/", "features/servants/", "features/schedule/"];
  for (const [path, source] of [["Requests action hook", actions], ["Requests persistence", persistence], ["Requests swap validation", swapValidation]] as const) {
    for (const forbidden of forbiddenFeatureImports) {
      assert(!source.includes(forbidden), path + " must not import another feature's implementation: " + forbidden);
    }
    assert(!source.includes('/App"') && !source.includes("/App'"), path + " must not depend on the App composition root.");
  }
});

Deno.test("Requests and Inbox reuse the exchange, history and pagination presentation", async () => {
  const [panel, inbox, offers, pagination, css] = await Promise.all([
    readRepoFile("src/features/requests/components/RequestsPanel.tsx"),
    readRepoFile("src/features/requests/components/ServantInbox.tsx"),
    readRepoFile("src/features/requests/components/GroupedSwapOffers.tsx"),
    readRepoFile("src/shared/components/PaginationControls.tsx"),
    readRepoFile("src/features/requests/components/RequestsInbox.css"),
  ]);
  assert(panel.includes('className="notification-kind-filters"') && inbox.includes('className="servant-inbox-filters"') &&
    panel.includes("aria-pressed={notificationFilter===filter}") && inbox.includes("aria-pressed={historyFilter===filter}"),
    "Both notification category navigations must retain accessible selected state.");
  for (const component of [panel, inbox]) {
    assert(component.includes('<PaginationControls className="notification-pagination notification-pagination-top"'),
      "Both histories must keep the shared pagination component.");
  }
  assert(pagination.includes('className="pagination-actions"') && pagination.includes('className="pagination-jump"') &&
    css.includes(".notification-pagination .pagination-actions") && css.includes(".notification-pagination .pagination-jump input") &&
    !css.includes(".notification-page-indicator"),
    "History pagination CSS must target the current shared controls, not obsolete indicator markup.");
  assert(offers.includes('className="grouped-swap-offer"') && offers.includes('className="grouped-swap-side"') &&
    panel.includes('className="admin-swap-side"') && css.includes(".grouped-swap-side,.admin-swap-side"),
    "The servant and admin exchange sides must share the same stylesheet rule.");
  assert((css.match(/\.grouped-swap-offer\s*\{/g) ?? []).length === 1,
    "Grouped swap offers must have one base card rule, not competing overrides.");
  assert(offers.includes('<summary>Past offers <span className="grouped-swap-history-count">') &&
    offers.includes('className="grouped-swap-history-participants"') && !offers.includes("style={{"),
    "History summary and participant presentation must remain in the feature stylesheet.");
});

Deno.test("Assignment confirmation is owned by the server-side D-1 workflow", async () => {
  const [app, scheduleWorkspace, scheduleDisplay, historicalH7Migration, d1Migration, hardeningMigration] = await Promise.all([
    readRepoFile("src/App.tsx"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
    readRepoFile("src/features/schedule/components/ScheduleDisplayComponents.tsx"),
    readRepoFile("supabase/migrations/20261121190000_gms_scheduling_experience_overhaul.sql"),
    readRepoFile("supabase/migrations/20261123081507_gms_restore_d1_automatic_assignment_confirmation.sql"),
    readRepoFile("supabase/migrations/20261123083654_gms_harden_d1_confirmation_context_and_admin_notifications.sql"),
  ]);

  assert(!app.includes("useAssignmentConfirmationActions") &&
    !app.includes("onConfirmAssignment"),
    "App must not compose the retired manual servant confirmation workflow.");
  assert(!scheduleWorkspace.includes("onConfirmAssignment") &&
    !scheduleWorkspace.includes("onConfirm="),
    "Schedule workspace must not expose a manual confirmation callback.");
  assert(!scheduleDisplay.includes("onConfirm") &&
    !scheduleDisplay.includes(">Accept</button>") &&
    !scheduleDisplay.includes(">Decline</button>"),
    "Servant-facing schedules must not render manual Accept or Decline actions.");
  assert(scheduleDisplay.includes("automatically confirmed one calendar day before service"),
    "Servants must be told that assignments are automatically confirmed one calendar day before service.");

  assert(historicalH7Migration.includes("CREATE OR REPLACE FUNCTION public.auto_confirm_h7_assignments()") &&
    historicalH7Migration.includes("'gms-auto-confirm-h7'"),
    "The historical H-7 migration must remain available as migration history; it must not be treated as the active policy.");

  assert(d1Migration.includes("CREATE OR REPLACE FUNCTION public.auto_confirm_d1_assignments()") &&
    d1Migration.includes("'gms-auto-confirm-d1'") &&
    d1Migration.includes("'0 17 * * *'") &&
    d1Migration.includes("allow_d1_confirmation") &&
    d1Migration.includes("Assignments are automatically confirmed at D-1; manual servant confirmation is disabled."),
    "The current policy must be server-side D-1 confirmation under the private scheduled-job context.");

  assert(d1Migration.includes("to_regprocedure('public.auto_confirm_h7_assignments()')") &&
    d1Migration.includes("DROP FUNCTION public.auto_confirm_h7_assignments()") &&
    d1Migration.includes("DROP COLUMN IF EXISTS allow_h7_confirmation"),
    "The D-1 migration must retire the obsolete H-7 job, routine and private capability.");

  assert(d1Migration.includes("REVOKE ALL ON FUNCTION public.auto_confirm_d1_assignments()") &&
    !d1Migration.includes("GRANT EXECUTE ON FUNCTION public.auto_confirm_d1_assignments()"),
    "The D-1 confirmation routine must remain unavailable to API roles.");

  assert(hardeningMigration.includes("'d1-admin-summary:' || v_due_date::text || ':' || p.id::text") &&
    !hardeningMigration.includes("cron.schedule(") &&
    !hardeningMigration.includes("auto_confirm_h7_assignments"),
    "The D-1 hardening migration must retain per-admin idempotency without replaying scheduling or H-7 retirement.");

  assert(historicalH7Migration.includes("CREATE OR REPLACE FUNCTION public.gms_generate_daily_serving_reminders()") &&
    !historicalH7Migration.includes("confirmation_reminder") &&
    !historicalH7Migration.includes("Please confirm tomorrow") &&
    historicalH7Migration.includes("'profile_verification_reminder'") &&
    historicalH7Migration.includes("'availability_deadline'") &&
    historicalH7Migration.includes("interval '30 days'"),
    "The historical workflow transition must retain unrelated profile, availability and notification-retention behavior.");
});


Deno.test("Scheduling eligibility migration patches the existing environment-specific function bodies", async () => {
  const migration = await readRepoFile("supabase/migrations/20261217010822_gms_post_lock_scheduling_eligibility_clock.sql");
  const stagingFollowup = await readRepoFile("supabase/migrations/20261217013303_gms_post_lock_scheduling_eligibility_portable_followup.sql");

  const requiredSignatures = [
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
  ];

  assert(migration.includes("pg_catalog.pg_get_functiondef(v_oid)"),
    "The migration must patch the current database function definitions rather than install a copied Staging snapshot.");
  assert(migration.includes("CREATE TEMP TABLE _gms_post_lock_clock_patch_plan"),
    "The migration must keep its explicit per-function lock, anchor, stop-boundary and expected-check plan.");
  assert(migration.includes("v_checked_at := pg_catalog.clock_timestamp();"),
    "Eligibility must use an actual wall-clock timestamp captured after the lock anchor.");
  assert(migration.includes("v_patch.expected_temporal_checks") &&
    migration.includes("Expected exactly one lock/revalidation anchor"),
    "The migration must fail closed if a function's lock anchors or temporal check counts drift.");
  assert(migration.includes("v_patch.stop_anchor") &&
    migration.includes("v_patched_segment := pg_catalog.replace(v_segment, 'pg_catalog.now()', 'v_checked_at')"),
    "Only the post-lock eligibility region before the write boundary may have its time checks changed.");

  for (const signature of requiredSignatures) {
    assert(migration.includes("'" + signature + "'"),
      "The post-lock timing patch must explicitly cover " + signature + ".");
  }

  assert(migration.includes("v_jakarta_today date;") &&
    migration.includes("v_next_due_date date;") &&
    migration.includes("EXIT WHEN v_next_due_date = v_due_date") &&
    migration.includes("FOR UPDATE OF a") &&
    migration.includes("v_jakarta_today := (v_checked_at AT TIME ZONE ''Asia/Jakarta'')::date"),
    "The D-1 worker must lock due assignments and refresh its Jakarta date after any lock wait.");

  assert(!migration.includes("gms_internal.acquire_scheduling_write_mutex()"),
    "The migration must not introduce a release-candidate-only mutex dependency into develop.");
  assert(migration.includes("Audit metadata such as reviewed_at") &&
    migration.includes("pg_catalog.pg_get_functiondef"),
    "The migration must preserve transaction-time audit metadata and operate on the existing function bodies.");

  assert(stagingFollowup.includes("CONTINUE;") &&
    stagingFollowup.includes("Previously patched function is missing expected wall-clock references") &&
    stagingFollowup.includes("Previously patched D-1 worker is missing its post-lock validation markers"),
    "The Staging follow-up must verify and skip already patched functions safely.");
});

Deno.test("Portable migration anchors and temporal counts match the clean develop migration history", async () => {
  const [
    groupedSwap,
    replacement,
    replacementApproval,
    sameDaySwap,
    expiredActions,
    d1Policy,
    d1Hardening,
    datedAvailability,
    recurringAvailability,
    privateWrappers,
  ] = await Promise.all([
    readRepoFile("supabase/migrations/20261203172000_gms_same_day_grouped_servant_swap.sql"),
    readRepoFile("supabase/migrations/20261203170000_gms_grouped_replacement_same_day_swap.sql"),
    readRepoFile("supabase/migrations/20261204130000_gms_replacement_approval_full_bundle.sql"),
    readRepoFile("supabase/migrations/20261122160000_gms_atomic_same_day_assignment_group_swap.sql"),
    readRepoFile("supabase/migrations/20261108010000_gms_enforce_expired_serving_actions.sql"),
    readRepoFile("supabase/migrations/20261123081507_gms_restore_d1_automatic_assignment_confirmation.sql"),
    readRepoFile("supabase/migrations/20261123083654_gms_harden_d1_confirmation_context_and_admin_notifications.sql"),
    readRepoFile("supabase/migrations/20261109010000_gms_enforce_availability_delete_deadline.sql"),
    readRepoFile("supabase/migrations/20261124190000_recurring_availability_service_scope_db_guard.sql"),
    readRepoFile("supabase/migrations/20261123103000_gms_private_definer_rpc_wrappers.sql"),
  ]);

  function definition(source: string, name: string): string {
    const start = source.indexOf("CREATE OR REPLACE FUNCTION " + name + "(");
    assert(start >= 0, "Clean develop migration history must define " + name + ".");
    const end = source.indexOf("$function$;", start);
    assert(end > start, "Clean develop function body must be complete for " + name + ".");
    return source.slice(start, end + "$function$;".length);
  }

  function temporalCountBetween(body: string, startAnchor: string, stopAnchor: string): number {
    const start = body.indexOf(startAnchor);
    assert(start >= 0, "Expected post-lock anchor is missing: " + startAnchor);
    const contentStart = start + startAnchor.length;
    const end = body.indexOf(stopAnchor, contentStart);
    assert(end > contentStart, "Expected write boundary is missing: " + stopAnchor);
    return (body.slice(contentStart, end).match(/(?:pg_catalog\.)?now\(\)/g) || []).length;
  }

  const cases: Array<[string, string, string, string, number]> = [
    [
      definition(groupedSwap, "gms_internal.create_grouped_swap_offer"),
      "source grouped-swap creation",
      "WHERE id=v_source.schedule_id FOR UPDATE;",
      "  RETURN v_offer_id;",
      6,
    ],
    [
      definition(groupedSwap, "gms_internal.admin_execute_grouped_swap_offer"),
      "administrator grouped-swap execution",
      "  SELECT array_agg(a.id ORDER BY s.start_time,a.id)\n    INTO v_expected_source_ids",
      "  UPDATE public.serving_requests SET status='approved'",
      3,
    ],
    [
      definition(replacement, "gms_internal.create_replacement_request_bundle"),
      "replacement bundle creation",
      "  ORDER BY a.id\n  FOR UPDATE OF a;",
      "  INSERT INTO public.serving_requests",
      1,
    ],
    [
      definition(replacementApproval, "gms_internal.admin_resolve_replacement"),
      "replacement approval",
      "  SELECT array_agg(a.id ORDER BY s.start_time, a.id)\n    INTO v_expected_ids",
      "  UPDATE public.assignments",
      1,
    ],
    [
      definition(expiredActions, "public.admin_execute_servant_swap"),
      "cross-date swap execution",
      "  IF src.id IS NULL OR dst.id IS NULL OR src_assignment.id IS NULL OR dst_assignment.id IS NULL THEN",
      "  UPDATE public.assignments SET servant_id = dst_assignment.servant_id",
      2,
    ],
    [
      definition(sameDaySwap, "public.admin_swap_same_day_assignments"),
      "same-day assignment block swap",
      "  IF v_first_schedule.service_date IS DISTINCT FROM v_service_date",
      "  INSERT INTO gms_internal.assignment_operation_context",
      3,
    ],
    [
      definition(expiredActions, "public.gms_validate_serving_request_insert"),
      "serving-request insert validation",
      "  IF NOT FOUND OR v_source_assignment.servant_id IS DISTINCT FROM NEW.requester_servant_id THEN\n    RAISE EXCEPTION 'The original assignment must belong to the requester and the selected service.';\n  END IF;",
      "  RETURN NEW;",
      1,
    ],
    [
      definition(d1Policy, "public.guard_servant_assignment_update"),
      "D-1 assignment confirmation guard",
      "WHERE s.id = OLD.schedule_id;",
      "  RETURN NEW;",
      2,
    ],
    [
      definition(datedAvailability, "public.gms_guard_dated_availability_write"),
      "dated availability deadline guard",
      "  IF NOT public.is_admin() THEN",
      "  IF TG_OP = 'DELETE' THEN\n    RETURN OLD;\n  END IF;",
      1,
    ],
    [
      definition(recurringAvailability, "public.gms_guard_recurring_availability_write"),
      "recurring availability deadline guard",
      "  IF NOT public.is_admin() THEN",
      "  IF TG_OP = 'DELETE' THEN\n    RETURN OLD;\n  END IF;",
      1,
    ],
  ];

  for (const [body, label, startAnchor, stopAnchor, expected] of cases) {
    assert(temporalCountBetween(body, startAnchor, stopAnchor) === expected,
      label + " must have exactly " + expected + " time-dependent eligibility check(s) after its lock anchor.");
  }

  const d1Worker = definition(d1Hardening, "public.auto_confirm_d1_assignments");
  assert(d1Worker.includes("v_jakarta_today date := (pg_catalog.now() AT TIME ZONE 'Asia/Jakarta')::date;") &&
    d1Worker.includes("  v_due_date := v_jakarta_today + 1;") &&
    d1Worker.includes("d1-admin-summary:") &&
    d1Worker.includes("p.id::text"),
    "The D-1 patch must preserve the latest develop worker, including per-admin notification idempotency.");

  assert(privateWrappers.includes("'public.admin_execute_servant_swap(uuid)'") &&
    privateWrappers.includes("'public.admin_swap_same_day_assignments(uuid,uuid)'"),
    "The clean develop migration sequence must move the two public implementations to the private gms_internal schema before this clock patch runs.");
});
