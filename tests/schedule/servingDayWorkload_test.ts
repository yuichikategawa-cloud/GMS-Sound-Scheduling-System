/// <reference lib="deno.ns" />

import { countUniqueServingDaysForMonth } from "../../src/features/schedule/services/servingDayWorkload.ts";

function assertEqual(actual: unknown, expected: unknown, message: string): void {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(message + "\\nExpected: " + JSON.stringify(expected) + "\\nActual: " + JSON.stringify(actual));
  }
}

Deno.test("monthly serving-day count includes later dates in the selected month", () => {
  assertEqual(countUniqueServingDaysForMonth(["2026-12-20", "2026-12-25", "2026-12-27"], "2026-12-06"), 4,
    "December 6 must count as the fourth unique day even when other dates are later in the month.");
});

Deno.test("monthly serving-day count deduplicates multiple services on one date", () => {
  assertEqual(countUniqueServingDaysForMonth(["2026-12-06", "2026-12-06", "2026-12-20", "2026-12-25"], "2026-12-06"), 3,
    "Multiple services on one date count as one unique serving day.");
});

Deno.test("monthly serving-day count excludes dates outside the selected month", () => {
  assertEqual(countUniqueServingDaysForMonth(["2026-11-30", "2026-12-20", "2027-01-01"], "2026-12-06"), 2,
    "Only December dates plus the proposed December 6 assignment count.");
});
