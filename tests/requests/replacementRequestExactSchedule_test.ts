/// <reference lib="deno.ns" />

async function readRepoFile(path: string): Promise<string> {
  return Deno.readTextFile(new URL("../../" + path, import.meta.url));
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

Deno.test("replacement requests bind the clicked schedule to the requester's assignment block", async () => {
  const [actions, coverage, persistence, migration, adminWrapper, bundleWrapper, dialog, dialogStyles, app] = await Promise.all([
    readRepoFile("src/features/requests/hooks/useRequestActions.ts"),
    readRepoFile("src/features/coverage/components/CoverageWorkspace.tsx"),
    readRepoFile("src/features/requests/services/requestPersistence.ts"),
    readRepoFile("supabase/migrations/20261204100000_gms_replacement_request_exact_schedule_guard.sql"),
    readRepoFile("supabase/migrations/20261204110000_gms_replacement_rpc_invoker_wrappers.sql"),
    readRepoFile("supabase/migrations/20261204120000_gms_replacement_bundle_invoker_wrapper.sql"),
  ]);

  assert(actions.includes("scheduleId: schedule.id"),
    "The UI must send the exact schedule whose replacement button was clicked.");
  assert(coverage.includes("Services included in this request") &&
    coverage.includes("item.service_name") && coverage.includes("source.role"),
    "The admin coverage card must always identify every included service, role and time.");
  assert(persistence.includes("p_schedule_id: payload.scheduleId"),
    "The persistence boundary must forward the selected schedule ID to the database.");
  assert(migration.includes("selected.schedule_id = p_schedule_id"),
    "The database must verify that the clicked schedule is represented by one of the submitted assignments.");
  assert(migration.includes("selected.servant_id = v_requester_id"),
    "The database must verify that the selected assignment belongs to the signed-in servant.");
  assert(migration.includes("v_schedule.service_date IS DISTINCT FROM"),
    "The database must reject assignment groups spanning a different service date.");
  assert(migration.includes("v_schedule.location_id IS DISTINCT FROM"),
    "The database must reject assignment groups spanning a different church.");
  assert(migration.includes("serving_requests_guard_replacement_assignment"),
    "Admin approval must run the replacement assignment consistency guard.");
  assert(migration.includes("selected.servant_id = v_requester_id"),
    "Request creation must reject assignments that do not belong to the signed-in requester.");
  assert(migration.includes("v_schedule.id IS DISTINCT FROM NEW.schedule_id"),
    "Admin approval must reject a request whose schedule ID differs from the original assignment schedule.");
  assert(adminWrapper.includes("SECURITY INVOKER") &&
    adminWrapper.includes("gms_internal.admin_resolve_replacement"),
    "The public admin replacement RPC must be an invoker wrapper around the private implementation.");
  assert(bundleWrapper.includes("ALTER FUNCTION public.create_replacement_request_bundle(uuid, uuid[], text) SECURITY INVOKER"),
    "The schedule-bound public replacement RPC must remain SECURITY INVOKER.");
  assert(actions.includes("Please review the exact services included in this request.") &&
    actions.includes("explanation: \"Tell the administrator why you need a replacement.\"") &&
    actions.includes("startTime: item.start_time.slice(0, 5)") && actions.includes("endTime: item.end_time.slice(0, 5)"),
    "The replacement dialog must pass structured service details without changing the submitted assignment bundle.");
  assert(dialog.includes("action-dialog-summary") && dialog.includes("dialog.summary.services.map") &&
    dialog.includes("dialog.summary.church") && dialog.includes("dialog.summary.date"),
    "The dialog must render date, church and each service as structured summary content.");
  assert(dialog.includes("CalendarDays size={18}") && dialog.includes("MapPin size={18}") &&
    dialog.includes('import { CalendarDays, MapPin, X } from "lucide-react"'),
    "The replacement summary must use consistent calendar and map-pin icons instead of text glyphs.");
  assert(dialogStyles.includes(".action-dialog-summary-icon svg") &&
    dialogStyles.includes("width:18px") && dialogStyles.includes("height:18px") &&
    dialogStyles.includes("stroke-width:1.8"),
    "The summary icon SVGs must have explicit, consistent sizing and stroke weight.");
  assert(dialogStyles.includes(".action-dialog .action-dialog-input{margin-top:22px") &&
    dialogStyles.includes(":root[data-theme=\"dark\"] .action-dialog-summary"),
    "The reason field must have clear separation and the summary must support dark mode.");
  assert(app.includes("summary?:ActionDialogState[\"summary\"]") && app.includes("summary});"),
    "The shared dialog state must carry optional structured summary data.");
});
