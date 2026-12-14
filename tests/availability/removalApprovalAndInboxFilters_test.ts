/// <reference lib="deno.ns" />

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

Deno.test("servant Inbox provides category filters and paginates the filtered history", async () => {
  const source = await Deno.readTextFile(new URL("../../src/features/requests/components/ServantInbox.tsx", import.meta.url));
  for (const category of ['"assignment"','"swap"','"replacement"','"request"','"availability"','"other"']) {
    assert(source.includes(category), "Missing Inbox category " + category);
  }
  assert(source.includes("filteredItems.slice"), "Pagination must be applied after category filtering.");
  assert(source.includes("setHistoryPage(1)"), "Changing a category must reset pagination.");
});

Deno.test("availability creator tracking and removal approvals are protected by database functions", async () => {
  const migration = await Deno.readTextFile(new URL("../../supabase/migrations/20261125150000_gms_availability_creator_and_removal_approval.sql", import.meta.url));
  assert(migration.includes("ADD COLUMN IF NOT EXISTS created_by"), "Availability creator must be stored.");
  assert(migration.includes("NEW.created_by := auth.uid()"), "New records must capture the authenticated creator.");
  assert(migration.includes("OLD.created_by IS DISTINCT FROM auth.uid()"), "Servants must not edit administrator-created entries.");
  assert(migration.includes("CREATE POLICY \"servants delete own availability records\""), "Only self-created availability may be deleted by servants.");
  assert(migration.includes("request_availability_removal"), "Servants must be able to request removal.");
  assert(migration.includes("admin_review_availability_removal"), "Removal must require administrator review.");
  assert(migration.includes("DELETE FROM public.servant_availability"), "Approved requests must delete the original record.");
  assert(migration.includes("Availability removal requested"), "Administrators must be notified of removal requests.");
});

Deno.test("servants cannot submit duplicate availability removal requests from the overview", async () => {
  const source = await Deno.readTextFile(new URL("../../src/features/availability/components/AvailabilityWorkspace.tsx", import.meta.url));
  assert(source.includes('request.availability_id===record.id&&request.status==="pending"'), "Existing pending requests must be detected by availability record.");
  assert(source.includes('disabled={pending||removalBusy===record.id}'), "The request action must stay disabled after the first successful submission.");
  assert(source.includes('pending?"Removal requested":"Request removal"'), "The button must clearly show the pending state.");
});
Deno.test("servant receives an Inbox notification after availability removal approval or decline", async () => {
  const migration = await Deno.readTextFile(new URL("../../supabase/migrations/20261125170000_gms_availability_removal_decision_notifications.sql", import.meta.url));
  assert(migration.includes("AFTER UPDATE OF status ON public.availability_removal_requests"), "Decision notification must run after request review.");
  assert(migration.includes("OLD.status = 'pending'"), "Only pending requests transitioning to a decision should notify.");
  assert(migration.includes("NEW.requested_by"), "Notification must be delivered to the requesting servant.");
  assert(migration.includes("Availability removal approved"), "Approval notification title must be clear.");
  assert(migration.includes("Availability removal declined"), "Decline notification title must be clear.");
  assert(migration.includes("public.gms_emit_serving_notification"), "Decision must create an in-app Inbox notification.");
});

Deno.test("availability removal RPC hardening preserves public invoker wrappers and private definer implementations", async () => {
  const migration = await Deno.readTextFile(new URL("../../supabase/migrations/20261214043447_availability_removal_security_definer_hardening.sql", import.meta.url));
  const required = [
    "CREATE OR REPLACE FUNCTION gms_internal.request_availability_removal",
    "CREATE OR REPLACE FUNCTION gms_internal.admin_review_availability_removal",
    "SECURITY DEFINER",
    "SET search_path TO pg_catalog",
    "PERFORM gms_internal.acquire_scheduling_write_mutex();",
    "CREATE OR REPLACE FUNCTION public.request_availability_removal",
    "CREATE OR REPLACE FUNCTION public.admin_review_availability_removal",
    "SECURITY INVOKER",
    "REVOKE ALL ON FUNCTION gms_internal.request_availability_removal(uuid)",
    "REVOKE ALL ON FUNCTION gms_internal.admin_review_availability_removal(uuid, boolean)",
    "GRANT EXECUTE ON FUNCTION gms_internal.request_availability_removal(uuid)",
    "GRANT EXECUTE ON FUNCTION gms_internal.admin_review_availability_removal(uuid, boolean)",
    "GRANT EXECUTE ON FUNCTION public.request_availability_removal(uuid)",
    "GRANT EXECUTE ON FUNCTION public.admin_review_availability_removal(uuid, boolean)",
    "NOTIFY pgrst, 'reload schema'",
  ];
  for (const fragment of required) {
    assert(migration.includes(fragment), "Availability-removal hardening migration is missing: " + fragment);
  }
});
