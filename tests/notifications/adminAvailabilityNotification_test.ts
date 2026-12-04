/// <reference lib="deno.ns" />

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

Deno.test("servant availability changes notify every administrator through the Inbox notification pipeline", async () => {
  const [migration, bulkMigration] = await Promise.all([
    Deno.readTextFile(new URL("../../supabase/migrations/20261125140000_gms_admin_availability_notifications.sql", import.meta.url)),
    Deno.readTextFile(new URL("../../supabase/migrations/20261203171000_gms_bulk_availability_submission_groups.sql", import.meta.url)),
  ]);
  assert(migration.includes("AFTER INSERT OR UPDATE OF servant_id, service_date, status, notes"),
    "The notification trigger must cover new and changed dated availability.");
  assert(migration.includes("FROM public.profiles p") && migration.includes("p.role = 'admin'"),
    "Every admin profile must receive the notification.");
  assert(migration.includes("public.gms_emit_serving_notification("),
    "Admin alerts must use the standard notification pipeline and queue.");
  assert(migration.includes("'availability'"),
    "Availability alerts must have a dedicated notification type for filtering.");
  assert(migration.includes("availability-submission:"),
    "Each availability change must use an idempotency key.");
  assert(migration.includes("OLD.status IS NOT DISTINCT FROM NEW.status"),
    "No-op upserts must not generate duplicate notifications.");
  assert(bulkMigration.includes("submission_group_id uuid"),
    "Dated availability rows must share a bulk submission identifier.");
  assert(bulkMigration.includes("availability-bulk-submission:"),
    "A bulk availability action must use one idempotency key for its notification.");
  assert(bulkMigration.includes("count(DISTINCT av.servant_id)") &&
    bulkMigration.includes("count(DISTINCT av.service_date)"),
    "The bulk summary must aggregate the whole submission across servants and distinct dates.");
  assert(bulkMigration.includes("v_group.submission_group_id::text;") &&
    !bulkMigration.includes("NEW.servant_id::text"),
    "The bulk idempotency key must represent the submission, not create one notification per servant.");
  assert(bulkMigration.includes("Bulk availability submitted"),
    "Administrators should receive one bulk summary notification instead of one alert per date.");
  assert(bulkMigration.includes("min(av.service_date)") && bulkMigration.includes("max(av.service_date)"),
    "The bulk notification must summarize the submitted date range.");
  assert(bulkMigration.includes("REFERENCING NEW TABLE AS new_rows") &&
    bulkMigration.includes("FOR EACH STATEMENT") &&
    bulkMigration.includes("FROM public.servant_availability av"),
    "Bulk notifications must aggregate after the full INSERT or UPDATE statement so the complete submitted date range is visible.");
  assert(bulkMigration.includes("NEW.submission_group_id IS NOT NULL") &&
    bulkMigration.includes("RETURN NEW"),
    "Grouped rows must bypass the single-row trigger to prevent notification bursts.");
});

Deno.test("admin notification history exposes separate category filters and paginates the filtered result", async () => {
  const [panel, types] = await Promise.all([
    Deno.readTextFile(new URL("../../src/features/requests/components/RequestsPanel.tsx", import.meta.url)),
    Deno.readTextFile(new URL("../../src/types.ts", import.meta.url)),
  ]);
  for (const category of ['"all"','"availability"','"replacement"','"swap"','"other"']) {
    assert(panel.includes(category), "Admin history must expose the " + category + " notification filter.");
  }
  assert(panel.includes("filteredNotifications.slice"), "Pagination must apply after category filtering.");
  assert(panel.includes("setNotificationPage(1)"), "Changing a category must return history to its first page.");
  assert(types.includes("notification_type?: string"), "Notification records must retain the database notification type.");
  assert(panel.includes("getNotificationKind(notification)"), "Category detection must inspect the structured notification record.");
});
