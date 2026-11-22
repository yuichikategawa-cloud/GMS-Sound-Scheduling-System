/// <reference lib="deno.ns" />
import {
  getInclusiveDateCount,
  validateServingPreferenceInput,
  isRecurringUnavailableOverride,
  validateBulkAvailabilityRows,
} from "../../src/features/availability/services/availabilityInputValidation.ts";

function assertEqual(actual: unknown, expected: unknown, message: string): void {
  if (actual !== expected) throw new Error(message + " Expected " + String(expected) + ", got " + String(actual));
}

Deno.test("serving preference validation returns actionable messages instead of silently ignoring invalid input", () => {
  const base = {
    servantSelected: true,
    ruleType: "allowed_time_window" as const,
    daysOfWeek: [0],
    startTime: "07:00",
    endTime: "11:00",
    locationId: "",
    serviceNames: [],
    specificDate: "2026-12-25",
  };
  assertEqual(validateServingPreferenceInput({ ...base, servantSelected: false }), "Select a servant before saving this serving preference.", "A missing servant needs feedback.");
  assertEqual(validateServingPreferenceInput({ ...base, daysOfWeek: [] }), "Select at least one allowed day.", "An empty weekday selection needs feedback.");
  assertEqual(validateServingPreferenceInput({ ...base, startTime: "11:00", endTime: "07:00" }), "Choose a valid time window. The end time must be later than the start time.", "A reversed time window needs feedback.");
  assertEqual(validateServingPreferenceInput({ ...base, startTime: "25:00" }), "Choose a valid time window. The end time must be later than the start time.", "An invalid time needs feedback.");
  assertEqual(validateServingPreferenceInput({ ...base, ruleType: "allowed_service_scope", locationId: "" }), "Choose a church location.", "A missing location needs feedback.");
  assertEqual(validateServingPreferenceInput({ ...base, ruleType: "allowed_service_scope", locationId: "loc-1", serviceNames: [] }), "Select at least one allowed service.", "An empty service selection needs feedback.");
  assertEqual(validateServingPreferenceInput(base), null, "A complete time preference should pass.");
  assertEqual(validateServingPreferenceInput({ ...base, ruleType: "allowed_specific_service_date", locationId: "loc-1", serviceNames: [], specificDate: "" }), "Select at least one allowed service.", "A specific-date rule needs at least one service.");
  assertEqual(validateServingPreferenceInput({ ...base, ruleType: "allowed_specific_service_date", locationId: "loc-1", serviceNames: ["Service 3"], specificDate: "2026-12-25" }), null, "A complete specific-date eligibility rule should pass.");
  assertEqual(validateServingPreferenceInput({ ...base, ruleType: "allowed_specific_service_date", locationId: "loc-1", serviceNames: ["Service 3"], specificDate: "2026-02-30" }), "Choose a valid specific service date.", "Impossible specific service dates must be rejected.");
});

Deno.test("bulk availability date range count is inclusive, rejects invalid ranges, and exposes the 370-day limit", () => {
  assertEqual(getInclusiveDateCount("2026-11-07", "2026-11-07"), 1, "A same-day range contains one day.");
  assertEqual(getInclusiveDateCount("2026-11-07", "2026-11-08"), 2, "End dates should be counted inclusively.");
  assertEqual(getInclusiveDateCount("2026-01-01", "2027-01-05"), 370, "A maximum supported range should count all dates.");
  assertEqual(getInclusiveDateCount("2026-01-01", "2027-01-06"), 371, "An overlong range must be detectable, not silently truncated.");
  assertEqual(getInclusiveDateCount("2026-02-30", "2026-03-01"), null, "Impossible calendar dates must be rejected.");
  assertEqual(getInclusiveDateCount("2026-11-08", "2026-11-07"), null, "Reversed date ranges must be rejected.");
});


Deno.test("bulk availability validation accepts valid ISO dates and rejects malformed dates", () => {
  const row = { servant_id: "servant-1", service_date: "2026-11-09", status: "available" };
  assertEqual(validateBulkAvailabilityRows([row]), null, "A valid YYYY-MM-DD date must pass the bulk validator.");
  assertEqual(validateBulkAvailabilityRows([{ ...row, service_date: "2026-2-09" }]) !== null, true, "Unpadded dates must be rejected.");
  assertEqual(validateBulkAvailabilityRows([{ ...row, service_date: "2026-02-30" }]) !== null, true, "Impossible calendar dates must be rejected.");
  assertEqual(validateBulkAvailabilityRows([{ ...row, service_date: "2026-11-09T00:00:00Z" }]) !== null, true, "Datetime strings must not be accepted as date-only values.");
});

Deno.test("bulk availability validation rejects duplicate servant/date keys", () => {
  const first = { servant_id: "servant-1", service_date: "2026-11-09", status: "available" };
  assertEqual(validateBulkAvailabilityRows([first, { ...first }]) !== null, true, "Identical duplicates must be rejected before a multi-row upsert.");
  assertEqual(validateBulkAvailabilityRows([first, { ...first, status: "unavailable" }]) !== null, true, "Contradictory duplicate statuses must be rejected.");
  assertEqual(validateBulkAvailabilityRows([first, { ...first, servant_id: "servant-2" }, { ...first, service_date: "2026-11-10" }]), null, "Different servant/date keys must remain valid.");
});


Deno.test("a one-day Available submission overrides only a recurring Unavailable row", () => {
  assertEqual(isRecurringUnavailableOverride("available", "unavailable", true), true, "A date-specific Available entry may override a recurring Unavailable rule.");
  assertEqual(isRecurringUnavailableOverride("available", "unavailable", false), false, "An explicit date-specific Unavailable row must not be treated as a recurring override.");
  assertEqual(isRecurringUnavailableOverride("unavailable", "available", true), false, "A recurring Available rule must not be overridden by this exception.");
  assertEqual(isRecurringUnavailableOverride("prefer_not", "unavailable", true), false, "Prefer-not must not override a recurring hard restriction.");
});
