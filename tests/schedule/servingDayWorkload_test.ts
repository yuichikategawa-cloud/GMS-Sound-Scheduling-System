/// <reference lib="deno.ns" />

import {
  countAssignedUniqueServingDaysForMonth,
  countUniqueServingDaysForMonth,
} from "../../src/features/schedule/services/servingDayWorkload.ts";

function assertEqual(actual: unknown, expected: unknown, message: string): void {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(message + "\\nExpected: " + JSON.stringify(expected) + "\\nActual: " + JSON.stringify(actual));
  }
}

Deno.test("monthly serving-day count distinguishes existing from projected days", () => {
  const existingDates = ["2026-12-05", "2026-12-12", "2026-12-19"];
  assertEqual(countAssignedUniqueServingDaysForMonth(existingDates, "2026-12-27"), 3,
    "The current count must report only already-assigned dates.");
  assertEqual(countUniqueServingDaysForMonth(existingDates, "2026-12-27"), 4,
    "The projected count must include the proposed December 27 assignment.");
});

Deno.test("monthly serving-day count deduplicates multiple services on one date", () => {
  const assignedDates = ["2026-12-06", "2026-12-06", "2026-12-20", "2026-12-25"];
  assertEqual(countAssignedUniqueServingDaysForMonth(assignedDates, "2026-12-06"), 3,
    "Multiple services on one date count as one unique serving day.");
  assertEqual(countUniqueServingDaysForMonth(assignedDates, "2026-12-06"), 3,
    "Proposing an assignment on an already-served date must not add another day.");
});

Deno.test("monthly serving-day count excludes dates outside the selected month", () => {
  const assignedDates = ["2026-11-30", "2026-12-20", "2027-01-01"];
  assertEqual(countAssignedUniqueServingDaysForMonth(assignedDates, "2026-12-06"), 1,
    "Only already-assigned December dates count.");
  assertEqual(countUniqueServingDaysForMonth(assignedDates, "2026-12-06"), 2,
    "The proposed December 6 date is added to December's existing assignments.");
});
