/// <reference lib="deno.ns" />

import {
  countAssignedUniqueServingDaysForMonth,
  countUniqueServingDaysForMonth,
} from "../../src/features/schedule/services/servingDayWorkload.ts";
import { getMonthlyServingDayCarouselMonths } from "../../src/shared/scheduling/servingDayWorkload.ts";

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


Deno.test("monthly serving-day carousel spans every month through the last future published personal schedule", () => {
  const schedules = [
    { service_date: "2026-11-28", status: "published" as const },
    { service_date: "2026-12-25", status: "published" as const },
    { service_date: "2027-01-15", status: "draft" as const },
    { service_date: "2027-03-08", status: "published" as const },
    { service_date: "2027-12-01", status: "draft" as const },
  ];

  assertEqual(
    getMonthlyServingDayCarouselMonths(schedules, "2026-12-15"),
    ["2026-12", "2027-01", "2027-02", "2027-03"],
    "The carousel must start in the current month, retain empty intermediate months, and stop at the last future published personal schedule."
  );
});

Deno.test("monthly serving-day carousel stays on the current month when no future published schedule exists", () => {
  const schedules = [
    { service_date: "2026-12-10", status: "published" as const },
    { service_date: "2027-01-15", status: "draft" as const },
  ];

  assertEqual(
    getMonthlyServingDayCarouselMonths(schedules, "2026-12-15"),
    ["2026-12"],
    "Past published dates and future draft schedules must not extend the personal carousel."
  );
  assertEqual(
    getMonthlyServingDayCarouselMonths([], "2026-12-15"),
    ["2026-12"],
    "The current month remains visible even when the servant has no published schedules."
  );
});

Deno.test("monthly serving-day carousel handles year boundaries and malformed current dates", () => {
  assertEqual(
    getMonthlyServingDayCarouselMonths([
      { service_date: "2027-01-02", status: "published" as const },
    ], "2026-12-31"),
    ["2026-12", "2027-01"],
    "The carousel must cross a year boundary without skipping January."
  );
  assertEqual(
    getMonthlyServingDayCarouselMonths([], "not-a-date"),
    [],
    "Invalid current dates must not create malformed month keys."
  );
});
