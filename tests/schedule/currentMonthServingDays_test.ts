/// <reference lib="deno.ns" />

import { countUpcomingUniqueServingDaysForMonth } from "../../src/features/schedule/services/servingDayWorkload.ts";

const now = new Date("2026-12-03T10:00:00.000Z"); // 5:00 PM in Asia/Jakarta

Deno.test("upcoming serving-day summary counts distinct dates in the current month, not the next month", () => {
  const schedules = [
    { service_date: "2026-12-03", start_time: "18:00", status: "published" as const },
    { service_date: "2026-12-03", start_time: "19:00", status: "published" as const },
    { service_date: "2026-12-10", start_time: "10:00", status: "published" as const },
    { service_date: "2026-12-20", start_time: "08:00", status: "published" as const },
    { service_date: "2027-01-02", start_time: "08:00", status: "published" as const },
    { service_date: "2026-12-25", start_time: "08:00", status: "draft" as const },
  ];
  const count = countUpcomingUniqueServingDaysForMonth(schedules, "2026-12-03", now);
  if (count !== 3) {
    throw new Error("Expected three distinct upcoming December service dates and no January or draft dates; received " + count);
  }
});

Deno.test("upcoming serving-day summary excludes services that have already started in Jakarta time", () => {
  const schedules = [
    { service_date: "2026-12-03", start_time: "16:59", status: "published" as const },
    { service_date: "2026-12-03", start_time: "17:00", status: "published" as const },
    { service_date: "2026-12-03", start_time: "17:01", status: "published" as const },
  ];
  const count = countUpcomingUniqueServingDaysForMonth(schedules, "2026-12-03", now);
  if (count !== 1) {
    throw new Error("Only the service starting after the current Jakarta time should count as upcoming; received " + count);
  }
});
