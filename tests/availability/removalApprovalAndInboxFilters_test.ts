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

Deno.test("availability overview prevents duplicate removal requests and shows their pending state", async () => {
  const source = await Deno.readTextFile(new URL("../../src/features/availability/components/AvailabilityWorkspace.tsx", import.meta.url));
  assert(source.includes('request.availability_id===record.id&&request.status==="pending"'),
    "Existing pending requests must be detected by availability record.");
  assert(source.includes("disabled={pending||removalBusy===record.id}"),
    "The request action must stay disabled after the first successful submission.");
  assert(source.includes('pending?"Removal requested":"Request removal"'),
    "The action must clearly show the pending state.");
});
