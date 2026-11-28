import { assert, assertBalancedCss, readRepoFile } from "./helpers.ts";

Deno.test("Personal Schedule My Days card keeps its single-column layout without no-op positioning", async () => {
  const [summaryCss, myDaysCss, displayComponents] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalScheduleSummary.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalMyDaysCardResponsive.css"),
    readRepoFile("src/features/schedule/components/ScheduleDisplayComponents.tsx"),
  ]);

  assert(displayComponents.includes('className="my-days-card"'), "Personal Schedule must continue rendering the My Days card.");
  assert(summaryCss.includes("@media(max-width:600px){.my-schedule-summary{grid-template-columns:1fr}"),
    "The Personal Schedule summary must retain its active single-column mobile layout.");
  assert(myDaysCss.includes(".my-days-card{display:grid;grid-template-columns:1fr;align-content:center;"),
    "The My Days card must retain its active single-column vertical alignment.");
  assert(!myDaysCss.includes(".my-days-card .my-schedule-label{grid-column:auto}"),
    "A default grid-column:auto declaration must not be retained for the one-column card.");
  assert(!myDaysCss.includes(".my-days-card strong{grid-row:auto}"),
    "A default grid-row:auto declaration must not be retained for the one-column card.");
  assert(myDaysCss.includes(".my-days-card strong{font-size:48px!important;line-height:1!important;font-weight:900!important}"),
    "The active mobile number hierarchy must remain unchanged.");
  assert(myDaysCss.includes(".my-days-card .my-schedule-label{font-size:12px!important;"),
    "The active mobile label typography must remain unchanged.");
  assertBalancedCss(summaryCss, "ScheduleWorkspace-PersonalScheduleSummary.css");
  assertBalancedCss(myDaysCss, "ScheduleWorkspace-PersonalMyDaysCardResponsive.css");
});
