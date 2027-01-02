/// <reference lib="deno.ns" />
import { formatNotificationBody, formatNotificationTitle } from "../../src/shared/utils/notificationPresentation.ts";
Deno.test("legacy notification copy preserves facts and unknown messages", () => {
  const fmt = (date: string) => "[" + date + "]";
  const cases = [
    ["Your serving assignments were updated across the selected services. 0 service(s) currently include you. Open GMS to review your roles and confirm.", "No remaining assignments in the affected services."],
    ["Your serving schedule has been published with 1 service assignment(s). Open GMS to review all dates, locations and roles.", "1 serving assignment."],
    ["Your serving schedule has been published with 3 service assignment(s). Open GMS to review all dates, locations and roles.", "3 serving assignments."],
    ["Your swap request for Service 3 on 2026-12-27 was approved by the administrator.", "Service 3 · [2026-12-27]. Approved by administrator."],
    ["Your accepted swap was completed. Review all updated assignments in your schedule.", "Your schedule has been updated."],
    ["You have been assigned to Service 2 at 2026-12-27 (13:00–15:00). Please review and confirm.", "Service 2 · [2026-12-27] · 13:00–15:00. Review and confirm."],
    ["Your assignment for Service 1 at 2027-01-05 has been covered by Mike Satoshi.", "Service 1 · [2027-01-05]. Covered by Mike Satoshi."],
    ["You have been assigned as replacement for Mike Satoshi in Service 2 at 2027-01-05. Please confirm your assignment.", "Service 2 · [2027-01-05]. Replacing Mike Satoshi. Please confirm."],
    ["The availability submission deadline is in 1 day(s). Please update your availability if needed.", "Availability deadline in 1 day. Update if needed."],
    ["The availability submission deadline is in 3 day(s). Please update your availability if needed.", "Availability deadline in 3 days. Update if needed."],
    ["The schedule for Service 1 at 2027-01-05 has been moved back to draft and is no longer final.", "Service 1 · [2027-01-05]. Schedule returned to draft."],
    ["Mike Satoshi submitted a swap request for Breakfast With God on 2027-01-05.", "Mike Satoshi · Breakfast With God · [2027-01-05]"],
    ["Michael submitted Unavailable for 31 dates from 01 Jan 2027 to 31 Jan 2027.", "Michael · Unavailable · 31 dates · 01 Jan 2027 – 31 Jan 2027"],
    ["Custom message: retain 2026-12-27 and all original details.", "Custom message: retain 2026-12-27 and all original details."],
  ];
  for (const [input, expected] of cases) {
    const actual = formatNotificationBody(input, fmt);
    if (actual !== expected) throw new Error(JSON.stringify({input, expected, actual}));
  }
});

Deno.test("notification titles preserve category and plurality", () => {
  for (const [title, kind, count, expected] of [
    ["Request approved", "swap", 1, "Swap approved"],
    ["Request declined", "replacement", 1, "Replacement declined"],
    ["Request approved", "other", 1, "Request approved"],
    ["Assignment automatically confirmed", "assignment", 1, "Auto-confirmed assignment"],
    ["Assignment automatically confirmed", "assignment", 3, "Auto-confirmed assignments"],
    ["Custom title", "other", 1, "Custom title"],
  ] as const) {
    if (formatNotificationTitle(title, kind, count) !== expected) throw new Error(title);
  }
});
