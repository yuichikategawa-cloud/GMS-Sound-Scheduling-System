/// <reference lib="deno.ns" />

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const component = await Deno.readTextFile(
  new URL("../../src/features/requests/components/GroupedSwapOffers.tsx", import.meta.url),
);
const service = await Deno.readTextFile(
  new URL("../../src/features/requests/services/groupedSwapOffers.ts", import.meta.url),
);

Deno.test("grouped-swap recipient UI follows the approved whole-bundle design", () => {
  for (const fragment of [
    "async function respond(offer: GroupedSwapOffer, accept: boolean) {",
    "const assignmentIds = accept ? offer.grouped_swap_offer_items.map(item => item.target_assignment_id) : [];",
    "This offer includes the complete service group shown above. Accept the entire exchange or decline it.",
    "onClick={() => void respond(offer, true)}",
    "onClick={() => void respond(offer, false)}",
    "Accept offer",
    "Decline offer",
  ]) {
    assert(component.includes(fragment), `Approved whole-bundle behavior is missing: ${fragment}`);
  }
  assert(
    !component.includes("selectedAssignments") && !component.includes("selectedIds"),
    "Recipient UI must not introduce per-service selection state.",
  );
  assert(
    !component.includes('type="checkbox"'),
    "Recipient UI must retain the approved accept-all / decline-all interaction.",
  );
});

Deno.test("grouped-swap recipient display omits target services without loaded schedule and assignment data", () => {
  assert(
    component.includes(".filter(row => row.schedule && row.assignment)"),
    "Only service rows with both a loaded schedule and assignment should be displayed.",
  );
});

Deno.test("grouped-swap recipient sends the complete offer ID list to the existing RPC", () => {
  assert(
    component.includes("const assignmentIds = accept ? offer.grouped_swap_offer_items.map(item => item.target_assignment_id) : [];"),
    "Accepting must send the complete offered service group; declining must send an empty ID list.",
  );
  assert(
    component.includes("respondToGroupedSwapOffer(client, offer.id, accept, assignmentIds)"),
    "The response handler must pass the whole-bundle action and IDs to the Requests service.",
  );
  assert(
    service.includes("p_selected_assignment_ids: assignmentIds"),
    "The Requests service must map the ID list to the database RPC argument.",
  );
  assert(
    component.includes("The administrator can now review the swap."),
    "Recipient acceptance must remain pending administrator review.",
  );
});
