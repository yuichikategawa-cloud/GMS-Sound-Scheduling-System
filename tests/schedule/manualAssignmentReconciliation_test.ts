import { reconcileAssignmentDraft } from "../../src/features/schedule/services/manualAssignmentReconciliation.ts";
import { assertEquals } from "jsr:@std/assert";
const row = (value: string) => ({ service: { FOH: value } });
Deno.test("refresh preserves an edit when persisted assignment is unchanged", () => {
  assertEquals(reconcileAssignmentDraft(row("a"), row("b"), row("a")), {draft:row("b"), conflicts:[]});
});
Deno.test("refresh adopts unrelated persisted changes", () => {
  assertEquals(reconcileAssignmentDraft(row("a"), row("a"), row("c")), {draft:row("c"), conflicts:[]});
});
Deno.test("refresh recognizes a successful save", () => {
  assertEquals(reconcileAssignmentDraft(row("a"), row("b"), row("b")), {draft:row("b"), conflicts:[]});
});
Deno.test("refresh detects concurrent edits", () => {
  assertEquals(reconcileAssignmentDraft(row("a"), row("b"), row("c")), {draft:row("b"), conflicts:["service"]});
});
Deno.test("refresh detects deletion of an edited service", () => {
  assertEquals(reconcileAssignmentDraft(row("a"), row("b"), {}), {draft:{}, conflicts:["service"]});
});
