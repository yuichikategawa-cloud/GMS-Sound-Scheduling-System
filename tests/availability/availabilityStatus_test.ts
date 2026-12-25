/// <reference lib="deno.ns" />

import {
  buildAvailabilityStatusIndex,
  getAvailabilityStatusForDate,
  getAvailabilityStatusForDateFromIndex,
  type AvailabilityServiceScope,
  type AvailabilityStatusEntry,
  type AvailabilityStatusPreference,
} from "../../src/shared/scheduling/availabilityStatus.ts";

function assertEqual(actual: unknown, expected: unknown, message: string): void {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(
      message + "\nExpected: " + JSON.stringify(expected) + "\nActual: " + JSON.stringify(actual),
    );
  }
}

function scope(
  serviceName: string,
  locationId = "loc-as",
  preferences: AvailabilityStatusPreference[] = [],
): AvailabilityServiceScope {
  return { serviceName, locationId, preferences };
}

Deno.test("indexed availability lookup matches the linear resolver for recurring scopes and dated precedence", () => {
  const date = "2026-12-27";
  const availability: AvailabilityStatusEntry[] = [
    { servant_id: "all", service_date: date, status: "unavailable", is_recurring: true },
    {
      servant_id: "only",
      service_date: date,
      status: "unavailable",
      is_recurring: true,
      service_scope_mode: "only",
      service_names: ["Evening"],
    },
    {
      servant_id: "except",
      service_date: date,
      status: "unavailable",
      is_recurring: true,
      service_scope_mode: "except",
      service_names: ["Evening"],
    },
    { servant_id: "prefer", service_date: date, status: "prefer_not", is_recurring: true },
    { servant_id: "dated-available", service_date: date, status: "unavailable", is_recurring: true },
    { servant_id: "dated-available", service_date: date, status: "available" },
    { servant_id: "dated-unavailable", service_date: date, status: "available", is_recurring: true },
    { servant_id: "dated-unavailable", service_date: date, status: "unavailable" },
    { servant_id: "precedence", service_date: date, status: "unavailable" },
    { servant_id: "precedence", service_date: date, status: "available" },
    { servant_id: "other-date", service_date: "2026-12-28", status: "unavailable" },
  ];

  const index = buildAvailabilityStatusIndex(availability);
  const cases: Array<{
    servantId: string;
    serviceDate: string;
    serviceScope?: AvailabilityServiceScope;
    expected: "available" | "unavailable" | "prefer_not" | "unknown";
    description: string;
  }> = [
    { servantId: "all", serviceDate: date, serviceScope: scope("Evening"), expected: "unavailable", description: "all-service recurring restriction" },
    { servantId: "only", serviceDate: date, serviceScope: scope("Evening"), expected: "unavailable", description: "only-scope matching service" },
    { servantId: "only", serviceDate: date, serviceScope: scope("Morning"), expected: "unknown", description: "only-scope nonmatching service" },
    { servantId: "only", serviceDate: date, expected: "unknown", description: "only-scope without service context" },
    { servantId: "except", serviceDate: date, serviceScope: scope("Evening"), expected: "unknown", description: "except-scope matching service" },
    { servantId: "except", serviceDate: date, serviceScope: scope("Morning"), expected: "unavailable", description: "except-scope nonmatching service" },
    { servantId: "except", serviceDate: date, expected: "unavailable", description: "except-scope without service context" },
    { servantId: "prefer", serviceDate: date, serviceScope: scope("Evening"), expected: "prefer_not", description: "recurring Prefer Not status" },
    { servantId: "dated-available", serviceDate: date, serviceScope: scope("Evening"), expected: "available", description: "dated Available overrides recurring Unavailable" },
    { servantId: "dated-unavailable", serviceDate: date, serviceScope: scope("Evening"), expected: "unavailable", description: "dated Unavailable overrides recurring Available" },
    { servantId: "precedence", serviceDate: date, serviceScope: scope("Evening"), expected: "available", description: "dated Available takes precedence when both dated statuses exist" },
    { servantId: "missing", serviceDate: date, serviceScope: scope("Evening"), expected: "unknown", description: "missing availability remains eligible/unknown" },
    { servantId: "other-date", serviceDate: date, serviceScope: scope("Evening"), expected: "unknown", description: "another date cannot leak into this lookup" },
  ];

  for (const testCase of cases) {
    const linear = getAvailabilityStatusForDate(
      testCase.servantId,
      testCase.serviceDate,
      availability,
      testCase.serviceScope,
    );
    const indexed = getAvailabilityStatusForDateFromIndex(
      testCase.servantId,
      testCase.serviceDate,
      index,
      testCase.serviceScope,
    );
    assertEqual(linear, testCase.expected, "The linear resolver baseline changed for " + testCase.description + ".");
    assertEqual(indexed, linear, "Indexed lookup must match the linear resolver for " + testCase.description + ".");
  }
});

Deno.test("indexed availability lookup preserves exact-service exceptions and Prefer Not precedence", () => {
  const date = "2026-12-27";
  const availability: AvailabilityStatusEntry[] = [
    { servant_id: "prefer-exception", service_date: date, status: "unavailable", is_recurring: true },
    { servant_id: "prefer-exception", service_date: date, status: "prefer_not" },
    { servant_id: "available-exception", service_date: date, status: "unavailable", is_recurring: true },
    { servant_id: "wrong-date", service_date: date, status: "unavailable", is_recurring: true },
    { servant_id: "wrong-location", service_date: date, status: "unavailable", is_recurring: true },
    { servant_id: "wrong-service", service_date: date, status: "unavailable", is_recurring: true },
  ];
  const preferences: AvailabilityStatusPreference[] = [
    {
      servant_id: "prefer-exception",
      active: true,
      rule_type: "allowed_specific_service_date",
      specific_service_date: date,
      location_id: "loc-as",
      service_names: ["AOG"],
    },
    {
      servant_id: "available-exception",
      active: true,
      rule_type: "allowed_specific_service_date",
      specific_service_date: date,
      location_id: "loc-as",
      service_names: ["AOG"],
    },
    {
      servant_id: "wrong-date",
      active: true,
      rule_type: "allowed_specific_service_date",
      specific_service_date: "2026-12-28",
      location_id: "loc-as",
      service_names: ["AOG"],
    },
    {
      servant_id: "wrong-location",
      active: true,
      rule_type: "allowed_specific_service_date",
      specific_service_date: date,
      location_id: "loc-bsd",
      service_names: ["AOG"],
    },
    {
      servant_id: "wrong-service",
      active: true,
      rule_type: "allowed_specific_service_date",
      specific_service_date: date,
      location_id: "loc-as",
      service_names: ["Service 1"],
    },
  ];
  const index = buildAvailabilityStatusIndex(availability);
  const cases = [
    { servantId: "prefer-exception", name: "AOG", locationId: "loc-as", expected: "prefer_not" },
    { servantId: "prefer-exception", name: "Service 1", locationId: "loc-as", expected: "unavailable" },
    { servantId: "available-exception", name: "AOG", locationId: "loc-as", expected: "available" },
    { servantId: "wrong-date", name: "AOG", locationId: "loc-as", expected: "unavailable" },
    { servantId: "wrong-location", name: "AOG", locationId: "loc-as", expected: "unavailable" },
    { servantId: "wrong-service", name: "AOG", locationId: "loc-as", expected: "unavailable" },
  ] as const;

  for (const testCase of cases) {
    const serviceScope = scope(testCase.name, testCase.locationId, preferences);
    const linear = getAvailabilityStatusForDate(testCase.servantId, date, availability, serviceScope);
    const indexed = getAvailabilityStatusForDateFromIndex(testCase.servantId, date, index, serviceScope);
    assertEqual(linear, testCase.expected, "The linear resolver baseline changed for " + testCase.servantId + ".");
    assertEqual(indexed, linear, "Indexed lookup must preserve exception behavior for " + testCase.servantId + ".");
  }
});

Deno.test("availability index preserves source order and isolates servant/date keys", () => {
  const date = "2026-12-27";
  const availability: AvailabilityStatusEntry[] = [
    { servant_id: "servant-a", service_date: date, status: "unavailable" },
    { servant_id: "servant-b", service_date: date, status: "available" },
    { servant_id: "servant-a", service_date: date, status: "prefer_not" },
    { servant_id: "servant-a", service_date: "2026-12-28", status: "available" },
  ];
  const index = buildAvailabilityStatusIndex(availability);

  assertEqual(
    index.get("servant-a")?.get(date)?.map((entry) => entry.status),
    ["unavailable", "prefer_not"],
    "All rows for one servant/date must be retained in original order.",
  );
  assertEqual(
    index.get("servant-b")?.get(date)?.map((entry) => entry.status),
    ["available"],
    "A different servant must have an independent index entry.",
  );
  assertEqual(
    index.get("servant-a")?.get("2026-12-28")?.map((entry) => entry.status),
    ["available"],
    "A different date must have an independent index entry.",
  );
  assertEqual(availability.length, 4, "Building the index must not mutate the source array.");
});
