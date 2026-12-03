/// <reference lib="deno.ns" />

import {
  dayNameForTemplate,
  displayList,
  errorText,
  fmtDate,
  fmtDateTime,
  localDateKey,
  isScheduleUpcoming,
  isServingRequestWithinCutoff,
  isSwapRequestWithinCutoff,
  servingRequestDeadlineDate,
  shortTime,
  today,
  todayInJakarta,
} from "../../src/shared/formatters.ts";

function assertEqual(actual: unknown, expected: unknown, message: string): void {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(
      message + "\nExpected: " + JSON.stringify(expected) + "\nActual: " + JSON.stringify(actual),
    );
  }
}

Deno.test("localDateKey formats local calendar components consistently", () => {
  assertEqual(localDateKey(new Date(2024, 1, 29, 12)), "2024-02-29", "Leap days must retain their local calendar date.");
  assertEqual(localDateKey(new Date(2027, 0, 1, 0)), "2027-01-01", "Year boundaries must use padded year-month-day output.");
  assertEqual(localDateKey(new Date(2026, 10, 7, 23, 59)), "2026-11-07", "Late-evening values must retain their local date.");
});

Deno.test("shared date helpers use local calendar dates without UTC midnight shifts", () => {
  const currentDate = today();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(currentDate)) {
    throw new Error("today() must return a YYYY-MM-DD local date.");
  }

  assertEqual(fmtDate("2026-11-20"), "Fri, Nov 20, 2026", "Shared date display must match the schedule date format.");
  assertEqual(fmtDate("2026-12-25"), "Fri, Dec 25, 2026", "Christmas dates must use the same abbreviated weekday and month format.");
  assertEqual(fmtDate("invalid"), "invalid", "Invalid date values must remain unchanged.");
});

Deno.test("shared time helper truncates seconds and safely handles empty input", () => {
  assertEqual(shortTime("09:30:45"), "09:30", "Time display should retain hour and minute only.");
  assertEqual(shortTime("7:05"), "7:05", "Short time strings should remain unchanged.");
  assertEqual(shortTime(""), "", "An empty time should remain empty.");
  assertEqual(shortTime(undefined as unknown as string), "", "A missing time should use the empty fallback.");
});

Deno.test("template day labels distinguish Saturday and Sunday", () => {
  assertEqual(dayNameForTemplate(6), "Saturday", "Day six is Saturday.");
  assertEqual(dayNameForTemplate(0), "Sunday", "Day zero is Sunday.");
  assertEqual(dayNameForTemplate(1), "Sunday", "Unexpected day values retain the established Sunday fallback.");
});

Deno.test("errorText returns native Error messages", () => {
  assertEqual(errorText(new Error("network unavailable")), "network unavailable", "Native Error messages must be preserved.");
});

Deno.test("errorText combines structured database error fields and ignores non-string values", () => {
  assertEqual(
    errorText({ message: "permission denied", details: "row policy", hint: "contact admin", code: "42501", extra: 42 }),
    "permission denied · row policy · contact admin · 42501",
    "Structured database error fields must be presented in stable order.",
  );
});

Deno.test("errorText serializes plain objects and safely handles circular values", () => {
  assertEqual(errorText({ status: 409 }), '{"status":409}', "Plain error objects should use JSON serialization.");
  const circular: Record<string, unknown> = {};
  circular.self = circular;
  assertEqual(errorText(circular), "An unknown error occurred.", "Circular error objects must use the fallback message.");
});

Deno.test("errorText stringifies primitive and null values", () => {
  assertEqual(errorText("offline"), "offline", "String errors should pass through.");
  assertEqual(errorText(503), "503", "Numeric errors should be stringified.");
  assertEqual(errorText(null), "null", "Null should be stringified consistently.");
});

Deno.test("displayList formats arrays and JSON-encoded arrays", () => {
  assertEqual(displayList(["FOH", "", null, "Monitor"]), "FOH, Monitor", "Array display should filter empty values.");
  assertEqual(displayList('["FOH",null,"Monitor",""]'), "FOH, Monitor", "JSON arrays should use the same display format.");
  assertEqual(displayList("[]"), "", "An empty JSON array should become an empty string.");
});

Deno.test("displayList preserves plain strings and safely handles unsupported values", () => {
  assertEqual(displayList("not-json"), "not-json", "Plain text should not be modified.");
  assertEqual(displayList(null), "", "Null values should display as empty.");
  assertEqual(displayList({ label: "FOH" }), "", "Objects should not be stringified as list values.");
});

Deno.test("schedule upcoming helper compares Asia/Jakarta service time against the current instant", () => {
  assertEqual(isScheduleUpcoming("2026-11-08", "19:00:00", new Date("2026-11-08T11:59:00Z")), true, "A service one minute in the future in Jakarta must remain upcoming.");
  assertEqual(isScheduleUpcoming("2026-11-08", "19:00:00", new Date("2026-11-08T12:00:00Z")), false, "A service is no longer actionable at its Jakarta start time.");
  assertEqual(isScheduleUpcoming("2026-11-08", "11:00:00", new Date("2026-11-08T11:42:00Z")), false, "Earlier Jakarta services must be excluded.");
  assertEqual(isScheduleUpcoming("2026-11-09", "07:00:00", new Date("2026-11-08T16:59:00Z")), true, "A future Jakarta calendar date remains upcoming.");
  assertEqual(isScheduleUpcoming("2026-11-08", "19:00:00", new Date("2026-11-08T12:01:00Z")), false, "A service that has started in Jakarta must stay expired regardless of browser timezone.");
  assertEqual(isScheduleUpcoming("invalid", "09:00", new Date(2026, 10, 8, 8, 0)), false, "Invalid dates must fail closed.");
  assertEqual(isScheduleUpcoming("2026-02-30", "09:00", new Date(2026, 1, 1)), false, "Impossible calendar dates must fail closed.");
  assertEqual(isScheduleUpcoming("2026-11-08", "24:00", new Date(2026, 10, 8, 8, 0)), false, "Invalid hours must fail closed.");
  assertEqual(isScheduleUpcoming("2026-11-08", "09:60", new Date(2026, 10, 8, 8, 0)), false, "Invalid minutes must fail closed.");
});


Deno.test("Jakarta date helper follows the service timezone independently of device timezone", () => {
  assertEqual(todayInJakarta(new Date("2026-11-08T16:59:00Z")), "2026-11-08", "The helper must return the Jakarta date before its midnight boundary.");
  assertEqual(todayInJakarta(new Date("2026-11-08T17:00:00Z")), "2026-11-09", "The helper must roll over at midnight in Jakarta.");
});

Deno.test("shared timestamp formatter keeps the shared date style and preserves local time", () => {
  const value = "2026-11-20T13:15:00.000Z";
  const date = new Date(value);
  const expected = fmtDate(localDateKey(date)) + " · " + date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  assertEqual(fmtDateTime(value), expected, "Timestamps should use the same date style and retain their time.");
  assertEqual(fmtDateTime("invalid"), "invalid", "Invalid timestamps should remain unchanged.");
});


Deno.test("swap request D-3 cutoff uses Jakarta calendar dates and keeps all of D-3 eligible", () => {
  // Jakarta midnight is 17:00 UTC on the previous date.
  assertEqual(isSwapRequestWithinCutoff("2026-11-12", new Date("2026-11-07T17:00:00Z")), true, "D-4 must be eligible.");
  assertEqual(isSwapRequestWithinCutoff("2026-11-11", new Date("2026-11-07T17:00:00Z")), true, "D-3 must be eligible at the start of the Jakarta day.");
  assertEqual(isSwapRequestWithinCutoff("2026-11-11", new Date("2026-11-08T16:59:59Z")), true, "D-3 must remain eligible through 23:59:59 WIB.");
  assertEqual(isSwapRequestWithinCutoff("2026-11-11", new Date("2026-11-08T17:00:00Z")), false, "D-2 must be blocked starting at 00:00 WIB.");
  assertEqual(isSwapRequestWithinCutoff("2026-11-10", new Date("2026-11-08T17:00:00Z")), false, "D-2 must be blocked.");
  assertEqual(isSwapRequestWithinCutoff("2026-11-09", new Date("2026-11-08T17:00:00Z")), false, "D-1 must be blocked.");
  assertEqual(isSwapRequestWithinCutoff("2026-11-08", new Date("2026-11-08T17:00:00Z")), false, "Service day must be blocked.");
  assertEqual(isSwapRequestWithinCutoff("invalid", new Date("2026-11-08T17:00:00Z")), false, "Invalid service dates must fail closed.");
  assertEqual(isSwapRequestWithinCutoff("2026-02-30", new Date("2026-02-01T00:00:00Z")), false, "Impossible service dates must fail closed.");
});

Deno.test("swap request cutoff is independent of the device timezone", () => {
  assertEqual(isSwapRequestWithinCutoff("2026-11-11", new Date("2026-11-08T16:59:59Z")), true, "The cutoff uses the Jakarta date even if the device is in another timezone.");
  assertEqual(isSwapRequestWithinCutoff("2026-11-11", new Date("2026-11-08T17:00:00Z")), false, "The Jakarta midnight boundary must be exact.");
});

Deno.test("serving request deadline helper returns the actual D-3 calendar date", () => {
  assertEqual(servingRequestDeadlineDate("2026-12-01"), "2026-11-28", "December service dates must roll back into November correctly.");
  assertEqual(servingRequestDeadlineDate("2027-01-02"), "2026-12-30", "Year boundaries must be handled correctly.");
  assertEqual(servingRequestDeadlineDate("2026-03-01"), "2026-02-26", "Month boundaries must be handled correctly.");
  assertEqual(servingRequestDeadlineDate("2026-02-30"), "2026-02-30", "Invalid dates must be returned unchanged for safe display.");
  assertEqual(servingRequestDeadlineDate("invalid"), "invalid", "Malformed dates must be returned unchanged.");
});