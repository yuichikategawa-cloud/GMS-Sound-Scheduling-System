/// <reference lib="deno.ns" />
import { findSameDaySwapGroup } from "../../src/features/schedule/services/sameDaySwapGroup.ts";
import type { ScheduleView, Servant } from "../../src/types.ts";

const date = "2026-12-05";
function schedule(id: string, locationId: string, locationName: string, serviceName: string, start: string, end: string, servantId: string, servantName: string): ScheduleView {
  return {
    id, service_date: date, location_id: locationId, location_name: locationName,
    service_name: serviceName, start_time: start, end_time: end, status: "published",
    assignments: [{ id: `${id}-assignment`, role: "FOH", servant_id: servantId, servant_name: servantName, confirmation_status: "confirmed" }],
  };
}
const servants: Servant[] = [
  { id: "michael", full_name: "Michael", active: true, auth_user_id: null, qualified_roles_by_location: { karawaci: ["FOH"], alam: ["FOH"] } },
  { id: "alvino", full_name: "Alvino", active: true, auth_user_id: null, qualified_roles_by_location: { karawaci: ["FOH"], alam: ["FOH"] } },
];
const schedules: ScheduleView[] = [
  schedule("k1", "karawaci", "GMS Karawaci", "Service 1", "07:00", "09:00", "michael", "Michael"),
  schedule("k2", "karawaci", "GMS Karawaci", "Service 2", "09:00", "11:00", "michael", "Michael"),
  schedule("k3", "karawaci", "GMS Karawaci", "Service 3", "11:00", "13:00", "michael", "Michael"),
  schedule("a3", "alam", "GMS Alam Sutera", "Service 3", "11:00", "13:00", "alvino", "Alvino"),
  schedule("a4", "alam", "GMS Alam Sutera", "Service 4", "13:00", "15:00", "alvino", "Alvino"),
  schedule("a5", "alam", "GMS Alam Sutera", "Service 5", "15:00", "17:00", "alvino", "Alvino"),
];
const base = {
  schedules, sourceScheduleId: "k1", sourceAssignmentId: "k1-assignment", targetServantId: "alvino",
  servants, availability: [], preferences: [], now: new Date("2026-11-22T12:00:00+07:00"),
};

Deno.test("suggests a complete three-service block exchange across two churches", () => {
  const result = findSameDaySwapGroup(base);
  if (!result) throw new Error("The complete valid swap should be offered.");
  if (result.sourceEntries.length !== 3 || result.targetEntries.length !== 3) throw new Error("All six assignment rows must be represented.");
  if (result.sourceLocationName !== "GMS Karawaci" || result.targetLocationName !== "GMS Alam Sutera") throw new Error("Swap church labels must match the assignment blocks.");
});

Deno.test("does not suggest a swap when the incoming servant is explicitly unavailable", () => {
  const result = findSameDaySwapGroup({
    ...base,
    availability: [{ servant_id: "michael", service_date: date, status: "unavailable" }],
  });
  if (result) throw new Error("Explicit unavailability must suppress the swap suggestion.");
});

Deno.test("does not suggest a swap when the incoming servant has a church/service eligibility restriction", () => {
  const result = findSameDaySwapGroup({
    ...base,
    preferences: [{
      servant_id: "michael", active: true, rule_type: "allowed_service_scope",
      location_id: "karawaci", service_names: ["Service 1", "Service 2", "Service 3"],
    }],
  });
  if (result) throw new Error("A restriction excluding the destination church must suppress the swap suggestion.");
});

Deno.test("does not suggest a swap when any service is unpublished", () => {
  const changed = schedules.map(item => item.id === "a4" ? { ...item, status: "draft" as const } : item);
  const result = findSameDaySwapGroup({ ...base, schedules: changed });
  if (result) throw new Error("Every service in both blocks must be published.");
});

Deno.test("does not suggest a swap when a pending request touches any affected service", () => {
  const result = findSameDaySwapGroup({
    ...base,
    requests: [{ status: "pending", schedule_id: "a5" }],
  });
  if (result) throw new Error("A pending request on any affected service must suppress the swap suggestion.");
});

Deno.test("does not suggest a swap when an incoming service would overlap another service in the block", () => {
  const changed = schedules.map(item => item.id === "a4" ? { ...item, start_time: "12:00" } : item);
  const result = findSameDaySwapGroup({ ...base, schedules: changed });
  if (result) throw new Error("An overlapping service block must not be offered.");
});
