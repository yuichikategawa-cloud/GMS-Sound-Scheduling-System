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
  assert(footer.includes("admin-swap-response-note") && footer.includes("Awaiting recipient") &&
    footer.includes("Recipient declined") && !footer.includes("Recipient: {groupedOffer.response_status}") &&
    footer.indexOf("admin-swap-response-note") < footer.indexOf('className="request-actions"') &&
    footer.includes('(!groupedOffer || groupedOffer.response_status === "accepted")') &&
    footer.includes("disabled={!targetIsReviewable}") && footer.includes("onReview(request, false)"),
    "Grouped swap approval must remain gated by recipient acceptance, with inline feedback and a decline action.");
  assert(inboxStyles.includes(".admin-swap-response-note.admin-swap-response-declined") &&
    inboxStyles.includes("color:var(--text-secondary)") && inboxStyles.includes("color:var(--status-danger-text)") &&
    inboxStyles.includes("width:auto;flex:0 1 auto;max-width:100%;padding:0;border:0") &&
    footer.includes('className="admin-swap-status"') && inboxStyles.includes("font-size:var(--type-button, 12px);min-height:44px") &&
    inboxStyles.includes("font-size:var(--type-compact, 11px)") && inboxStyles.includes("gap:var(--space-2, 8px)") &&
    inboxStyles.includes(".admin-swap-footer .request-actions .btn.secondary{color:var(--status-danger-text)"),
    "Inline recipient status must use semantic colors and compact mobile actions.");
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
  const [app, scheduleWorkspace, scheduleDisplay, migration, reminderMigration] = await Promise.all([
    readRepoFile("src/App.tsx"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
    readRepoFile("src/features/schedule/components/ScheduleDisplayComponents.tsx"),
    readRepoFile("supabase/migrations/20261123091740_gms_production_parity_release_bundle_20261123.sql"),
    readRepoFile("supabase/migrations/20261121190000_gms_scheduling_experience_overhaul.sql"),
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
  assert(scheduleDisplay.includes("automatically confirmed at the D-1 checkpoint, the day before service"),
    "Servants must be told that assignments are automatically confirmed at D-1.");

  const d1FunctionStart = migration.indexOf("CREATE OR REPLACE FUNCTION public.auto_confirm_d1_assignments()");
  const d1FunctionEnd = migration.indexOf("$function$;", d1FunctionStart);
  const d1Function = migration.slice(d1FunctionStart, d1FunctionEnd);
  assert(d1FunctionStart >= 0 && d1FunctionEnd > d1FunctionStart &&
    d1Function.includes("gms_internal.assignment_operation_context") &&
    d1Function.includes("allow_d1_confirmation") &&
    !d1Function.includes("set_config"),
    "The D-1 function must use its private transaction context without exposing a client-settable bypass.");
  assert(migration.includes("'gms-auto-confirm-d1'") &&
    migration.includes("'0 17 * * *'") &&
    !migration.includes("CREATE OR REPLACE FUNCTION public.auto_confirm_h7_assignments()"),
    "The final database migration must schedule only D-1 automatic confirmation.");
  assert(migration.includes("Assignments are automatically confirmed at D-1; manual servant confirmation is disabled.") &&
    migration.includes("ctx.allow_d1_confirmation") &&
    migration.includes("IF pg_catalog.to_regprocedure('public.auto_confirm_h7_assignments()') IS NOT NULL"),
    "The database trigger must reject manual status changes, trust only the private D-1 job context, and fail if obsolete H-7 remains.");
  assert(migration.includes("'gms-auto-confirm-d1'") &&
    migration.includes("REVOKE ALL ON FUNCTION public.auto_confirm_d1_assignments()") &&
    !migration.includes("GRANT EXECUTE ON FUNCTION public.auto_confirm_d1_assignments()"),
    "The D-1 confirmation routine must be unavailable to client roles.");
  assert(reminderMigration.includes("CREATE OR REPLACE FUNCTION public.gms_generate_daily_serving_reminders()") &&
    !reminderMigration.includes("confirmation_reminder") &&
    !reminderMigration.includes("Please confirm tomorrow"),
    "Daily reminders must not ask servants to confirm tomorrow's assignment.");
  assert(reminderMigration.includes("'profile_verification_reminder'") &&
    reminderMigration.includes("'availability_deadline'") &&
    reminderMigration.includes("interval '30 days'"),
    "Daily reminder migration must preserve profile, availability deadline, and notification retention behavior.");
  assert(migration.includes("ALTER FUNCTION public.auto_confirm_d1_assignments() OWNER TO postgres") &&
    migration.includes("REVOKE ALL ON FUNCTION public.auto_confirm_d1_assignments()") &&
    !migration.includes("GRANT EXECUTE ON FUNCTION public.auto_confirm_d1_assignments() TO anon") &&
    !migration.includes("GRANT EXECUTE ON FUNCTION public.auto_confirm_d1_assignments() TO authenticated") &&
    !migration.includes("GRANT EXECUTE ON FUNCTION public.auto_confirm_d1_assignments() TO service_role"),
    "The D-1 job function must remain postgres-owned and unavailable to API roles.");
});


Deno.test("recipient grouped swap offers cannot be accepted after any source or target service has started", async () => {
  const [offers, styles] = await Promise.all([
    readRepoFile("src/features/requests/components/GroupedSwapOffers.tsx"),
    readRepoFile("src/features/requests/components/RequestsInbox.css"),
  ]);

  assert(offers.includes('import { fmtDate, isScheduleUpcoming } from "../../../shared/formatters";') &&
    offers.includes("function isOfferStillUpcoming(offer: GroupedSwapOffer): boolean") &&
    offers.includes("sourceRows.some(schedule => !schedule)") &&
    offers.includes("targetRows.some(schedule => !schedule)") &&
    offers.includes("isScheduleUpcoming(schedule.service_date, schedule.start_time)"),
    "The recipient must have every original and offered assignment resolved and still upcoming before accepting the grouped swap.");

  assert(offers.includes("if (accept && !isOfferStillUpcoming(offer))") &&
    offers.includes('disabled={busy === offer.id || !isOfferStillUpcoming(offer)}') &&
    offers.includes('role="status"') &&
    offers.includes("one or more services have already started or are unavailable"),
    "Expired or incomplete offers must show an explanation and block acceptance before the response RPC is called.");

  assert(offers.includes('className="btn danger grouped-swap-decline" disabled={busy === offer.id}'),
    "Recipients must still be able to decline an expired offer.");
  assert(styles.includes(".grouped-swap-expired-note{") &&
    styles.includes(':root[data-theme="dark"] .grouped-swap-expired-note'),
    "The expired-offer explanation must remain readable in light and dark themes.");
});


Deno.test("administrator swap approval is disabled after any source or recipient service starts", async () => {
  const panel = await readRepoFile("src/features/requests/components/RequestsPanel.tsx");

  assert(panel.includes('import { fmtDate, fmtDateTime, isScheduleUpcoming } from "../../../shared/formatters";'),
    "The administrator Requests panel must use the shared Jakarta-aware service-start helper.");

  assert(panel.includes("const legacySwapServicesUpcoming = Boolean(") &&
    panel.includes("isScheduleUpcoming(sourceSchedule.service_date, sourceSchedule.start_time)") &&
    panel.includes("isScheduleUpcoming(targetSchedule.service_date, targetSchedule.start_time)") &&
    panel.includes("legacySwapServicesUpcoming && targetAssignment"),
    "Legacy swap approval must require both original and recipient services to remain upcoming.");

  assert(panel.includes("const groupedSourceServicesUpcoming = sourceRows.length === sourceIds.length") &&
    panel.includes("row.assignment?.servant_id === request.requester_servant_id") &&
    panel.includes("isScheduleUpcoming(row.schedule.service_date, row.schedule.start_time)") &&
    panel.includes("isScheduleUpcoming(item.schedule.service_date, item.schedule.start_time)") &&
    panel.includes("const swapServicesUpcoming = groupedOffer ? groupedSwapServicesUpcoming : legacySwapServicesUpcoming"),
    "Grouped swap approval must resolve every source and recipient assignment and verify every service start time.");

  assert(panel.includes("? sourceSchedule?.status === \"published\" && groupedOffer.response_status === \"accepted\" && groupedItemsValid && groupedSourceServicesUpcoming && !groupedCrossChurchConflict") &&
    panel.includes("disabled={!targetIsReviewable}"),
    "The administrator approval control must remain disabled unless the complete exchange is reviewable.");

  assert(panel.includes("!swapServicesUpcoming") &&
    panel.includes("one or more source or recipient services have already started or are unavailable") &&
    panel.includes('onClick={() => onReview(request, false)}'),
    "Expired swap approval must display an explanation while retaining the independent Decline request action.");
});
