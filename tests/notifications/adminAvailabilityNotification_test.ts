/// <reference lib="deno.ns" />

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

Deno.test("servant availability changes notify every administrator through the Inbox notification pipeline", async () => {
  const migration = await Deno.readTextFile(new URL("../../supabase/migrations/20261125140000_gms_admin_availability_notifications.sql", import.meta.url));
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
});
