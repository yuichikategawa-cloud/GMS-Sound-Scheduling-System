/// <reference lib="deno.ns" />

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const component = await Deno.readTextFile(
  "src/features/requests/components/GroupedSwapOffers.tsx",
);
const service = await Deno.readTextFile(
  "src/features/requests/services/groupedSwapOffers.ts",
);

Deno.test("grouped-swap recipient UI follows the approved develop partial-selection design", () => {
  for (const fragment of [
    "const [selectedAssignments, setSelectedAssignments] = useState<Record<string, string[]>>({});",
    "const availableIds = itemRows.filter(row => row.schedule && row.assignment).map(row => row.id);",
    "const selectedIds = selectedAssignments[offer.id] ?? (pending ? availableIds : offer.selected_assignment_ids ?? []);",
    "const toggleSelected = (id: string) => setSelectedAssignments(current =>",
    "checked={Boolean(schedule&&assignment&&selectedIds.includes(id))}",
    "onClick={() => void respond(offer, true, selectedIds)}",
    "selectedIds.length === 0",
    "Select one or more services you want to exchange.",
  ]) {
    assert(component.includes(fragment), `Approved grouped-swap selection behavior is missing: ${fragment}`);
  }
});

Deno.test("grouped-swap recipient UI does not offer unavailable schedule/assignment rows", () => {
  assert(
    component.includes(".filter(row => row.schedule && row.assignment)"),
    "Rows without both a loaded schedule and assignment must not appear in the selectable offer list.",
  );
  assert(
    component.includes("You accepted ${assignmentIds.length} service(s). The administrator can now review the swap."),
    "The recipient response must make clear that administrator review is still required.",
  );
});

Deno.test("grouped-swap recipient submits only selected assignment IDs to the RPC", () => {
  assert(
    component.includes("const assignmentIds = accept ? selectedIds : [];"),
    "Accepting an offer must submit the recipient's selected IDs, not the entire bundle.",
  );
  assert(
    service.includes("p_selected_assignment_ids: assignmentIds"),
    "The Requests service must map the selected IDs to the database RPC argument.",
  );
});
