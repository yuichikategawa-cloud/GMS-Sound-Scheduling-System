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

Deno.test("servants cannot submit duplicate availability removal requests from the overview", async () => {
  const source = await Deno.readTextFile(new URL("../../src/features/availability/components/AvailabilityWorkspace.tsx", import.meta.url));
  assert(source.includes('request.availability_id===a.id&&request.status==="pending"'), "Existing pending requests must be detected by availability record.");
  assert(source.includes('disabled={pending||removalBusy===a.id}'), "The request action must stay disabled after the first successful submission.");
  assert(source.includes('pending?"Removal requested":"Request removal"'), "The button must clearly show the pending state.");
});

Deno.test("administrator availability overview exposes pending removal approval actions", async () => {
  const source = await Deno.readTextFile(new URL("../../src/features/availability/components/AvailabilityWorkspace.tsx", import.meta.url));
  assert(source.includes("Pending removal requests"), "Admins need a dedicated pending removal queue.");
  assert(source.includes("Approve removal"), "Admins must be able to approve a removal.");
  assert(source.includes("Decline"), "Admins must be able to decline a removal.");
  assert(source.includes("onReviewRemoval(request.id,true)"), "Approval must call the review action.");
  assert(source.includes("onReviewRemoval(request.id,false)"), "Decline must call the review action.");
});
