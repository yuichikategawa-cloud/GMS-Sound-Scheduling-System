import { assert, assertBalancedCss, readRepoFile } from "./helpers.ts";

Deno.test("Personal Schedule My Days card keeps its single-column layout without no-op positioning", async () => {
  const [summaryCss, myDaysCss, displayComponents] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalScheduleSummary.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalMyDaysCardResponsive.css"),
    readRepoFile("src/features/schedule/components/ScheduleDisplayComponents.tsx"),
  ]);

  assert(displayComponents.includes('className="my-days-card"'), "Personal Schedule must continue rendering the My Days card.");
  assert(summaryCss.includes("grid-template-columns: minmax(0, 1fr)") && summaryCss.includes("--space-3"),
    "The Personal Schedule summary must retain its single-column mobile layout and use shared spacing tokens.");
  assert(myDaysCss.includes("display: grid;") && myDaysCss.includes("grid-template-columns: minmax(0, 1fr)") && myDaysCss.includes("align-content: center;"),
    "The My Days card must retain its single-column vertical alignment using the shared layout rules.");
  assert(!myDaysCss.includes(".my-days-card .my-schedule-label{grid-column:auto}"),
    "A default grid-column:auto declaration must not be retained for the one-column card.");
  assert(!myDaysCss.includes(".my-days-card strong{grid-row:auto}"),
    "A default grid-row:auto declaration must not be retained for the one-column card.");
  assert(myDaysCss.includes("font-size: var(--type-schedule-metric-prominent)") && !myDaysCss.includes("48px"),
    "The My Days metric must use its Schedule-scoped semantic token without a viewport-specific override.");
  assert(summaryCss.includes("--type-label") && !myDaysCss.includes("!important"),
    "The My Days label must inherit the shared semantic label scale without override stacking.");
  assertBalancedCss(summaryCss, "ScheduleWorkspace-PersonalScheduleSummary.css");
  assertBalancedCss(myDaysCss, "ScheduleWorkspace-PersonalMyDaysCardResponsive.css");
});
