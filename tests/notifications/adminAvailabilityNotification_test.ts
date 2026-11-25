/// <reference lib="deno.ns" />

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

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
