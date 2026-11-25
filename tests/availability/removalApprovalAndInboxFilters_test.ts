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
