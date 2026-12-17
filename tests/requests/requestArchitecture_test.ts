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


Deno.test("Scheduling eligibility is checked with a post-lock wall-clock timestamp", async () => {
  const migration = await readRepoFile("supabase/migrations/20261217010822_gms_post_lock_scheduling_eligibility_clock.sql");

  function definition(name: string): string {
    const start = migration.indexOf("CREATE OR REPLACE FUNCTION " + name + "(");
    assert(start >= 0, "Post-lock timing migration must define " + name + ".");
    const end = migration.indexOf("$function$;", start);
    assert(end > start, "Post-lock timing function must have a complete function body: " + name + ".");
    return migration.slice(start, end + "$function$;".length);
  }

  const checks: Array<[string, string, string]> = [
    ["gms_internal.create_grouped_swap_offer", "WHERE id=v_source.schedule_id FOR UPDATE;", "v_checked_at := pg_catalog.clock_timestamp();"],
    ["gms_internal.admin_execute_grouped_swap_offer", "FOR UPDATE OF a;", "v_checked_at := pg_catalog.clock_timestamp();"],
    ["gms_internal.create_replacement_request_bundle", "FOR UPDATE OF a;", "v_checked_at := pg_catalog.clock_timestamp();"],
    ["gms_internal.admin_resolve_replacement", "PERFORM pg_catalog.pg_advisory_xact_lock(v_lock_key);", "v_checked_at := pg_catalog.clock_timestamp();"],
    ["gms_internal.admin_execute_servant_swap", "FOR UPDATE OF a;", "v_checked_at := pg_catalog.clock_timestamp();"],
    ["gms_internal.admin_swap_same_day_assignments", "FOR UPDATE OF a;", "v_checked_at := pg_catalog.clock_timestamp();"],
    ["public.gms_validate_serving_request_insert", "FOR UPDATE OF a;", "v_checked_at := pg_catalog.clock_timestamp();"],
    ["public.gms_guard_dated_availability_write", "PERFORM public.gms_lock_availability_servants(v_old_servant_id, NEW.servant_id);", "v_checked_at := pg_catalog.clock_timestamp();"],
    ["public.gms_guard_recurring_availability_write", "PERFORM public.gms_lock_availability_servants(v_old_servant_id, NEW.servant_id);", "v_checked_at := pg_catalog.clock_timestamp();"],
  ];

  for (const [name, lockAnchor, clockAnchor] of checks) {
    const body = definition(name);
    const lockPosition = body.indexOf(lockAnchor);
    const clockPosition = body.indexOf(clockAnchor);
    assert(lockPosition >= 0 && clockPosition > lockPosition,
      name + " must capture wall-clock time after its relevant lock.");
  }

  const confirmationGuard = definition("public.guard_servant_assignment_update");
  assert(confirmationGuard.includes("v_checked_at := pg_catalog.clock_timestamp();") &&
    confirmationGuard.includes("(v_checked_at AT TIME ZONE 'Asia/Jakarta')::date + 1") &&
    confirmationGuard.includes("<= v_checked_at"),
    "D-1 assignment confirmation must use one wall-clock value for the Jakarta date and service-start gate.");

  const d1Worker = definition("public.auto_confirm_d1_assignments");
  const mutexPosition = d1Worker.indexOf("gms_internal.acquire_scheduling_write_mutex()");
  const firstClockPosition = d1Worker.indexOf("v_checked_at := pg_catalog.clock_timestamp();");
  const rowLockPosition = d1Worker.indexOf("FOR UPDATE OF a");
  const secondClockPosition = d1Worker.indexOf("v_checked_at := pg_catalog.clock_timestamp();", firstClockPosition + 1);
  assert(mutexPosition >= 0 && firstClockPosition > mutexPosition &&
    rowLockPosition > firstClockPosition && secondClockPosition > rowLockPosition &&
    d1Worker.includes("EXIT WHEN v_next_due_date = v_due_date") &&
    d1Worker.includes("> v_checked_at"),
    "The D-1 worker must lock the due assignments, refresh the Jakarta date after any wait, and use the refreshed wall clock.");

  const groupedExecution = definition("gms_internal.admin_execute_grouped_swap_offer");
  const replacementApproval = definition("gms_internal.admin_resolve_replacement");
  const crossDateSwap = definition("gms_internal.admin_execute_servant_swap");
  assert(groupedExecution.includes("reviewed_at=now()") &&
    replacementApproval.includes("reviewed_at = pg_catalog.now()") &&
    crossDateSwap.includes("reviewed_at = pg_catalog.now()"),
    "Audit timestamps must retain transaction-time semantics; do not globally replace now().");
});
