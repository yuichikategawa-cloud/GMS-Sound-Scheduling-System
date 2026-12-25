/// <reference lib="deno.ns" />

import { groupAvailabilityOverviewRows } from "../../src/features/availability/services/availabilityOverviewGroups.ts";
import type { AvailabilityRecord } from "../../src/shared/contracts/scheduling.ts";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const bulkId = "bulk-submission-1";
const records: AvailabilityRecord[] = [
  { id: "a1", servant_id: "jhon", service_date: "2026-12-01", status: "unavailable", notes: "Family", submission_group_id: bulkId },
  { id: "a2", servant_id: "jhon", service_date: "2026-12-15", status: "unavailable", notes: "Family", submission_group_id: bulkId },
  { id: "a3", servant_id: "jhon", service_date: "2027-01-31", status: "unavailable", notes: "Family", submission_group_id: bulkId },
  { id: "other-servant", servant_id: "anna", service_date: "2026-12-20", status: "unavailable", notes: "Family", submission_group_id: bulkId },
  { id: "single", servant_id: "mike", service_date: "2026-12-03", status: "prefer_not", notes: "Travel" },
];

Deno.test("a multi-date, multi-servant availability action is one overview row with expandable records", () => {
  const groups = groupAvailabilityOverviewRows(records);
  assert(groups.length === 2, "One bulk action across two servants must appear once, beside the independent single row.");
  const bulk = groups.find(group => group.submissionGroupId === bulkId);
  assert(bulk?.records.length === 4, "Every date-level row for every selected servant must remain inside the one grouped overview entry.");
  assert(new Set(bulk.records.map(record => record.servant_id)).size === 2, "The expanded group must preserve both selected servants.");
  assert(new Set(bulk.records.map(record => record.service_date)).size === 4, "The group must count distinct dates, not person/date rows.");
  assert(bulk.startDate === "2026-12-01" && bulk.endDate === "2027-01-31", "The compact overview entry must summarize the complete date range.");
});

Deno.test("a date filter selects the matching bulk submission but keeps all servants and its full range", () => {
  const groups = groupAvailabilityOverviewRows(records, "2026-12-15");
  assert(groups.length === 1, "A date filter should return the one submission containing that date.");
  assert(groups[0].records.length === 4, "Filtering must not discard other dates or servants belonging to the selected bulk submission.");
});
