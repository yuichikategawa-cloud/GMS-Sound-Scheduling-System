/// <reference lib="deno.ns" />

import {
  filterManualAssignmentSchedulesByServantName,
  MANUAL_SERVICE_ELIGIBILITY_OVERRIDE_WARNING,
  requiresManualAssignmentWarningAcknowledgement,
} from "../../src/features/schedule/services/manualAssignmentFilters.ts";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

Deno.test("Schedule feature owns its workspace, actions, and presentation modules", async () => {
  const paths = [
    "src/features/schedule/hooks/useScheduleWorkspace.ts",
    "src/features/schedule/hooks/useScheduleActions.ts",
    "src/features/schedule/components/ScheduleWorkspace.tsx",
    "src/features/schedule/components/ScheduleManagementPanels.tsx",
    "src/features/schedule/components/ScheduleDisplayComponents.tsx",
    "src/features/schedule/components/ScheduleDialogs.tsx",
    "src/features/schedule/services/schedulePersistence.ts",
    "src/features/schedule/services/scheduleData.ts",
    "src/features/schedule/services/scheduleCsv.ts",
    "src/features/schedule/services/scheduleExport.ts",
    "src/features/schedule/hooks/useScheduleExportActions.ts",
  ];
  const sources = await Promise.all(paths.map(path =>
    Deno.readTextFile(new URL("../../" + path, import.meta.url))
  ));
  for (let index = 0; index < paths.length; index++) {
    assert(!/from\s+["'][^"']*features\/(availability|requests|notifications|auth|statistics|audit|servants)\//.test(sources[index]),
      paths[index] + " must not import implementation details from another feature.");
    assert(!/from\s+["'][^"']*\/App["']/.test(sources[index]),
      paths[index] + " must not depend on the App composition root.");
  }

  assert(sources[3].includes("const filteredUpcoming = filterManualAssignmentSchedulesByServantName(upcoming,servants,draft,servantSearch);") &&
    sources[3].includes("const listedUpcoming = filteredUpcoming.slice(0, visibleLimit);") &&
    sources[3].includes("Search assigned servant") &&
    sources[3].includes("filteredUpcoming.length,current+60") &&
    sources[3].includes("setSelected(listedUpcoming.map(s=>s.id))") &&
    sources[3].includes("const services=listedUpcoming.filter(s=>s.location_id===group.id)") &&
    sources[3].includes("Showing {listedUpcoming.length} of {filteredUpcoming.length}"),
    "Bulk Assignment Center must expose incremental pagination and keep row selection aligned with the visible service set.");
  assert(sources[6].includes("admin_publish_schedules_grouped") && sources[6].includes("admin_bulk_assignments_grouped"),
    "Schedule persistence must keep the existing admin publication and bulk-assignment RPC contracts.");
  assert(sources[1].includes("validateScheduleAssignment") && sources[1].includes("highWorkload"),
    "Schedule actions must retain assignment validation and workload safeguards.");
  assert(!/client\.(?:rpc|from)\(/.test(sources[1]),
    "Schedule action orchestration must delegate persistence to Schedule-owned services.");
  
  const [app, dashboard, dashboardLoader] = await Promise.all([
    Deno.readTextFile(new URL("../../src/App.tsx", import.meta.url)),
    Deno.readTextFile(new URL("../../src/app/services/dashboardData.ts", import.meta.url)),
    Deno.readTextFile(new URL("../../src/app/hooks/useDashboardLoader.ts", import.meta.url)),
  ]);
  assert(app.includes('from "./app/hooks/useDashboardLoader"') &&
    dashboardLoader.includes('from "../services/dashboardData"'),
    "App must compose dashboard data through its application-owned loading boundary.");
  assert(dashboard.includes("loadScheduleWorkspaceData"),
    "The app-owned dashboard service must compose the Schedule-owned dashboard data service.");
  assert(!app.includes("supabase.from(") && !app.includes("supabase.rpc("),
    "App must not issue direct database reads or RPC calls outside feature-owned services.");

  const exportHook = await Deno.readTextFile(new URL("../../src/features/schedule/hooks/useScheduleExportActions.ts", import.meta.url));
  const exportService = await Deno.readTextFile(new URL("../../src/features/schedule/services/scheduleExport.ts", import.meta.url));
  assert(app.includes('from "./features/schedule/hooks/useScheduleExportActions"'),
    "App must compose Schedule downloads through the Schedule feature hook.");
  assert(!app.includes("async function exportScheduleHistory(") && !app.includes("function exportCsv("),
    "Schedule CSV download orchestration must not remain in App.");
  assert(app.includes("onExportCsv={scheduleExportActions.exportCsv}") &&
    app.includes("onExportScheduleHistory={scheduleExportActions.exportScheduleHistory}"),
    "ScheduleWorkspace must receive both exports through the feature hook.");
  assert(!/client\.(?:rpc|from)\(/.test(exportHook),
    "Schedule export orchestration must delegate historical data access to Schedule services.");
  assert(exportHook.includes("isAdmin") && exportHook.includes("prepareHistoricalScheduleCsv") &&
    exportHook.includes("downloadCsv") && exportHook.includes("setMessage(error.message)"),
    "Schedule export hook must retain admin protection, own browser downloads, and surface query errors through App feedback.");
  assert(exportService.includes("loadHistoricalScheduleData") && exportService.includes("buildScheduleCsv"),
    "Schedule export service must use the existing historical query and CSV builder.");
});

Deno.test("weekend-template Replace remains gated until its production rollout is approved", async () => {
  const [actions, persistence, panels] = await Promise.all([
    Deno.readTextFile(new URL("../../src/features/schedule/hooks/useScheduleActions.ts", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/schedule/services/schedulePersistence.ts", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleManagementPanels.tsx", import.meta.url)),
  ]);

  assert(actions.includes('if(mode==="replace"){') &&
    actions.includes("temporarily disabled") &&
    actions.includes("servant reconfirmation"),
    "Schedule actions must refuse Replace until the database migration is approved for production.");
  assert(persistence.includes('if (mode === "replace")') &&
    persistence.includes("temporarily disabled") &&
    persistence.includes("replaceGeneratedSchedulesAtomically") &&
    persistence.includes("admin_replace_generated_weekend_schedules"),
    "Persistence must block direct-upsert Replace callers while retaining the dedicated atomic RPC adapter.");
  assert(panels.includes('<option value="replace" disabled>'),
    "The Replace option must remain disabled in the Schedule generation UI before rollout approval.");
});

Deno.test("Published calendar excludes drafts and explains empty published results", async () => {
  const [workspaceHook, workspaceUi] = await Promise.all([
    Deno.readTextFile(new URL("../../src/features/schedule/hooks/useScheduleWorkspace.ts", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleWorkspace.tsx", import.meta.url)),
  ]);
  assert(workspaceHook.includes("schedule.status === \"published\""),
    "The schedule calendar must contain published services only, including for administrators.");
  assert(!workspaceHook.includes("(isAdmin || schedule.status === \"published\")"),
    "Administrator calendar access must not reintroduce unpublished drafts.");
  assert(workspaceUi.includes("No published schedules match these filters.") &&
    workspaceUi.includes("Draft and unpublished schedules remain available in Assignment management."),
    "An empty published calendar must explain where draft schedules remain available.");
});

Deno.test("Bulk assignment review explains empty selection and church-wide deletion instructions apply to every scope", async () => {
  const [panels, actions] = await Promise.all([
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleManagementPanels.tsx", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/schedule/hooks/useScheduleActions.ts", import.meta.url)),
  ]);
  assert(panels.includes('const [selectionError,setSelectionError]=useState("");') &&
    panels.includes("Select at least one service before reviewing assignments.") &&
    panels.includes('disabled={disabled} onClick={()=>{if(!selected.length)'),
    "Review assignments must remain actionable when empty and show an explicit selection message.");
  assert(panels.includes("Permanent deletion for one church or all churches requires typing") &&
    !panels.includes("{allChurches&&<small className=\"church-bulk-safety-note\""),
    "The deletion safety instruction must be visible for both single-church and all-church deletion.");
  assert(actions.includes("To change a service's publication status, use its Publish/Unpublish action."),
    "A no-op bulk assignment save must clarify that publication status is managed separately.");
});


Deno.test("Monthly Smart Scheduler creates special and one-off services inline", async () => {
  const [workspace, monthlyScheduler, composer] = await Promise.all([
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleWorkspace.tsx", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/schedule/components/MonthlySmartScheduler.tsx", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/schedule/components/MonthlySpecialServiceComposer.tsx", import.meta.url)),
  ]);
  const setupIndex = workspace.indexOf('adminScheduleView === "setup"');
  const specialServiceIndex = workspace.indexOf("Add special service", setupIndex);
  const recurringServiceIndex = workspace.indexOf("Add recurring service", setupIndex);
  const generatorIndex = workspace.indexOf("<GeneratePanel", setupIndex);
  assert(setupIndex >= 0 && specialServiceIndex > setupIndex && recurringServiceIndex > setupIndex && generatorIndex > setupIndex,
    "The standalone Service Setup editor and recurring template tools must remain available.");

  assert(monthlyScheduler.includes('import MonthlySpecialServiceComposer from "./MonthlySpecialServiceComposer";') &&
    monthlyScheduler.includes("<MonthlySpecialServiceComposer") &&
    monthlyScheduler.includes("specialServices,") &&
    monthlyScheduler.includes('expected_status: slot.schedule_id ? "draft" : slot.status === "new_special" ? "new_special" : "new"'),
    "Build Schedule must compose the one-off service editor and pass those services into monthly generation and draft application.");
  assert(composer.includes("Add special / one-off service") &&
    composer.includes("Single service") &&
    composer.includes("Generate full church lineup") &&
    composer.includes("same name already exists on that date") &&
    composer.includes("setServices"),
    "The inline monthly service editor must support one-off entry, lineup generation, duplicate protection, and removal.");

  assert(monthlyScheduler.includes("const containsNewSpecialService") &&
    monthlyScheduler.includes("candidateSlots.filter((slot) => slot.status === \"new_special\")") &&
    monthlyScheduler.includes("Save special service draft"),
    "A special-only save must create only explicitly added special slots instead of empty recurring weekend drafts.");
  assert(monthlyScheduler.includes("existingSchedules: schedules"),
    "The monthly generator must continue to include already-saved one-off services supplied as existing schedules.");
});


Deno.test("Per-row Save persists assignment edits without publishing the service", async () => {
  const panels = await Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleManagementPanels.tsx", import.meta.url));
  const start = panels.indexOf("const handleRowSave=async(schedule:ScheduleView)=>{");
  const end = panels.indexOf("const handleRowPublish=", start);
  assert(start >= 0 && end > start, "The row-level Save action must have its own handler.");
  const handler = panels.slice(start, end);
  assert(handler.includes("await onApply(serviceRows)"), "The row Save action must persist its assignment values.");
  assert(!handler.includes("onPublishSchedule") && !handler.includes("handleRowPublish"),
    "The row Save action must not publish or unpublish the service as a side effect.");
  assert(panels.includes('title="Save assignment changes"') && panels.includes("onClick={()=>void handleRowSave(s)}"),
    "Each editable row must expose a direct Save action.");
});


Deno.test("Weekly and monthly calendar periods group services by church without day accordions", async () => {
  const [workspace, display] = await Promise.all([
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleWorkspace.tsx", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleDisplayComponents.tsx", import.meta.url)),
  ]);
  assert((workspace.match(/calendarView==="week" \?/g) ?? []).length === 2,
    "Admin and servant calendars must each provide a weekly branch and a monthly branch.");
  assert((workspace.match(/<MonthlyChurchOverview groups={section.groups}/g) ?? []).length === 4,
    "Admin and servant calendars must both use church tabs in their weekly and monthly periods.");
  assert(!workspace.includes("section.groups.map(group => <DailySummary"),
    "Weekly and monthly periods must not introduce nested day-level collapsibles.");
  assert(!workspace.includes('const DailySummary = lazy('),
    "The calendar workspace must not retain an unused per-day summary dependency.");
  const start = display.indexOf("export function MonthlyChurchOverview");
  const end = display.indexOf("\nexport function ScheduleCard", start);
  assert(start >= 0 && end > start, "The monthly church overview component must exist as a bounded module component.");
  const overview = display.slice(start, end);
  assert(overview.includes('role="tablist" aria-label="Church locations"') &&
    overview.includes('role="tab" aria-selected={activeLocation?.id===location.id}') &&
    overview.includes('role="tabpanel" aria-label={activeLocation.name+" monthly schedule"}'),
    "Church navigation must expose accessible text tabs and only one selected church panel.");
  assert(!overview.includes("<details") && !overview.includes("<Church"),
    "Church tabs must be text-only and service dates must not become additional collapsible sections.");
});


Deno.test("Service setup uses the requested church-building icon and concise description", async () => {
  const workspace = await Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleWorkspace.tsx", import.meta.url));
  assert(workspace.includes("function ChurchServiceIcon(") && workspace.includes("<ChurchServiceIcon size={20}/> Service setup"),
    "Service setup must use the recognizable church-building icon from the approved reference.");
  assert(!workspace.includes("This workspace is separate from servant assignment planning."),
    "The redundant underlined explanatory sentence must be removed.");
});

Deno.test("Monthly planning month input remains contained on narrow mobile screens", async () => {
  const styles = await Deno.readTextFile(new URL("../../src/features/schedule/components/MonthlySmartScheduler.css", import.meta.url));
  assert(styles.includes(".monthly-smart-month-field input[type=\"month\"]") &&
    styles.includes(".monthly-smart-month-control") &&
    styles.includes("grid-template-columns:minmax(0,1fr)") &&
    !styles.includes(".monthly-smart-controls > label:first-child > input[type=\"month\"]"),
    "The native month picker must be constrained through its actual wrapper, not an unmatched direct-child selector.");
});


Deno.test("Monthly AI usage allowance is a separate presentation module", async () => {
  const [scheduler, allowance] = await Promise.all([
    Deno.readTextFile(new URL("../../src/features/schedule/components/MonthlySmartScheduler.tsx", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/schedule/components/MonthlyAiUsageAllowanceNote.tsx", import.meta.url)),
  ]);
  assert(scheduler.includes('import { MonthlyAiUsageAllowanceNote } from "./MonthlyAiUsageAllowanceNote";') &&
    scheduler.includes("<MonthlyAiUsageAllowanceNote") &&
    !scheduler.includes("function AiUsageAllowanceNote("),
    "The scheduler must compose its AI usage presentation through the dedicated component module.");
  assert(allowance.includes("export function MonthlyAiUsageAllowanceNote(") &&
    allowance.includes("workersAiNeuronsDailySafety") &&
    allowance.includes("workersRequestsDailySafety") &&
    allowance.includes("workersObservabilityEventsDaily"),
    "The extracted presentation must retain all three Cloudflare usage metrics and their safety ceilings.");
});


Deno.test("Monthly AI usage request lifecycle is owned by a Schedule hook", async () => {
  const [scheduler, usageHook] = await Promise.all([
    Deno.readTextFile(new URL("../../src/features/schedule/components/MonthlySmartScheduler.tsx", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/schedule/hooks/useMonthlyAiUsage.ts", import.meta.url)),
  ]);
  assert(scheduler.includes('import { useMonthlyAiUsage } from "../hooks/useMonthlyAiUsage";') &&
    scheduler.includes("useMonthlyAiUsage(aiWorkerUrl, aiAccessToken)") &&
    !scheduler.includes("async function loadAiUsage()") &&
    !scheduler.includes("aiUsageCooldownUntil"),
    "The scheduler must compose AI usage through its feature hook rather than owning request lifecycle state.");
  assert(usageHook.includes("export function useMonthlyAiUsage(") &&
    usageHook.includes('kind: "usage_report"') &&
    usageHook.includes("response.status === 429") &&
    usageHook.includes("retryAfterSeconds") &&
    usageHook.includes("window.setTimeout") &&
    usageHook.includes("resolveAiWorkerEndpoint"),
    "The hook must retain the read-only usage endpoint, provider retry handling, endpoint normalization, and cooldown timer.");
});


Deno.test("Monthly scheduler delegates role rendering to a presentation module", async () => {
  const [scheduler, presentation] = await Promise.all([
    Deno.readTextFile(new URL("../../src/features/schedule/components/MonthlySmartScheduler.tsx", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/schedule/components/MonthlySchedulerPresentation.tsx", import.meta.url)),
  ]);
  assert(scheduler.includes('import { GeneratedOrExistingRole, reasonLabel } from "./MonthlySchedulerPresentation";') &&
    scheduler.includes("<GeneratedOrExistingRole") &&
    !scheduler.includes("function GeneratedOrExistingRole(") &&
    !scheduler.includes("function reasonLabel("),
    "The scheduler must compose role and vacancy presentation through its dedicated component module.");
  assert(presentation.includes("export function GeneratedOrExistingRole(") &&
    presentation.includes("export function reasonLabel(") &&
    presentation.includes("preview_manual") &&
    presentation.includes("preview_team") &&
    presentation.includes("role_not_qualified"),
    "The presentation module must preserve locked, manual, team, generated, and vacancy-reason display behavior.");
});


Deno.test("Bulk assignment matrix columns and monthly workload editor keep balanced desktop layouts", async () => {
  const [panels, scheduleCss, servantPanel, servantCss] = await Promise.all([
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleManagementPanels.tsx", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleWorkspace.css", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/servants/components/ServantInformationPanel.tsx", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/servants/components/ServantInformationPanel.css", import.meta.url)),
  ]);

  assert(panels.includes('<colgroup><col className="bulk-col-select"/>') &&
    panels.includes('<col className="bulk-col-actions"/>'),
    "Bulk assignment columns must be explicitly defined instead of relying on content-driven auto sizing.");
  assert(scheduleCss.includes("table-layout:fixed!important") &&
    scheduleCss.includes(".bulk-matrix col.bulk-col-service{width:13%}") &&
    scheduleCss.includes(".bulk-matrix col.bulk-col-role{width:18%"),
    "The bulk assignment table must retain balanced fixed widths for service, date and role columns.");

  assert(servantPanel.includes('className="servant-monthly-serving-limit-save"') &&
    servantPanel.includes('className="servant-monthly-serving-limit-controls"'),
    "The monthly workload editor must keep the limit input and save action in separate layout regions.");
  assert(servantCss.includes("grid-template-columns:minmax(0,1.22fr) minmax(320px,1fr) minmax(190px,.55fr)!important") &&
    servantCss.includes(".servant-monthly-serving-limit-save{") &&
    servantCss.includes("@media(max-width:900px)"),
    "The monthly workload card must use three balanced desktop columns and a compact responsive layout.");
});

Deno.test("Schedule calendar filters reset when the authenticated account or role changes", async () => {
  const [workspaceHook, app] = await Promise.all([
    Deno.readTextFile(new URL("../../src/features/schedule/hooks/useScheduleWorkspace.ts", import.meta.url)),
    Deno.readTextFile(new URL("../../src/App.tsx", import.meta.url)),
  ]);

  assert(workspaceHook.includes("sessionUserId") &&
    workspaceHook.includes("setPersonFilter(\"\");") &&
    workspaceHook.includes("setLocationFilter(\"\");") &&
    workspaceHook.includes("setServiceFilter(\"\");") &&
    workspaceHook.includes("setFromDate(\"\");") &&
    workspaceHook.includes("setToDate(\"\");") &&
    workspaceHook.includes("}, [sessionUserId, isAdmin]);"),
    "All schedule filters must reset when the authenticated account or role changes.");

  assert(app.includes("sessionUserId: session?.user?.id"),
    "The schedule workspace must receive the current authenticated user ID to isolate filter state.");
});

Deno.test("Servant-facing mobile schedule typography is prominent and readable", async () => {
  const styles = await Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleWorkspace.css", import.meta.url));

  assert(styles.includes("@media(max-width:600px)") &&
    styles.includes(".my-days-card strong{font-size:48px!important") &&
    styles.includes(".my-days-card small{font-size:14px!important") &&
    styles.includes(".my-next-service>b{font-size:19px!important") &&
    styles.includes(".my-upcoming-info b{font-size:18px!important") &&
    styles.includes(".my-upcoming-info span,.my-upcoming-info small{font-size:14px!important") &&
    styles.includes(".daily-service-role>b{font-size:15px!important"),
    "Mobile servant schedule summaries, upcoming assignments, and calendar assignee names must use the larger phone typography.");
});

Deno.test("Calendar date headers stay distinct and next-service titles are prominent at every breakpoint", async () => {
  const styles = await Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleWorkspace.css", import.meta.url));

  const dateStyle = styles.slice(styles.lastIndexOf("/* Calendar date headers should read as distinct day markers"));
  assert(dateStyle.includes(".monthly-church-date>h4,") &&
    dateStyle.includes(".daily-card>.daily-head{") &&
    dateStyle.includes("background:#eef0ff!important") &&
    dateStyle.includes("border-left:5px solid #7772df!important") &&
    dateStyle.includes(":root[data-theme=\"dark\"] .monthly-church-date>h4") &&
    dateStyle.includes("background:linear-gradient(105deg,#34365f 0%,#293b55 100%)!important"),
    "Calendar date headers must have a clearly contrasting treatment in both light and dark themes.");

  assert(dateStyle.includes(".my-next-service>b{\n  font-size:20px!important") &&
    dateStyle.includes("@media(max-width:600px){\n  .my-next-service>b{\n    font-size:21px!important"),
    "Next serving service titles must be larger on desktop and slightly larger again on mobile.");
});


Deno.test("Calendar date headers have clear visual hierarchy in both themes", async () => {
  const styles = await Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleWorkspace.css", import.meta.url));
  assert(styles.includes(".monthly-church-date>h4{\n  font-size:18px!important;") &&
    styles.includes(".daily-card>.daily-head .daily-date,") &&
    styles.includes("font-size:18px!important;"),
    "Calendar dates must be enlarged and visually prioritized.");
  assert(styles.includes("color:#f4d58a!important;") &&
    styles.includes("color:#cbd8eb!important;"),
    "Dark-mode date text must use contrasting champagne gold while service counts stay secondary.");
});


Deno.test("personal serving-day summary uses an accessible vertical month stack without changing assignment details", async () => {
  const [display, hook, workspace, carouselStyles, summaryStyles] = await Promise.all([
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleDisplayComponents.tsx", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/schedule/hooks/useScheduleWorkspace.ts", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleWorkspace.tsx", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleWorkspace-MyDaysCarousel.css", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleWorkspace.css", import.meta.url)),
  ]);

  const summaryStart = display.indexOf("export function MyScheduleSummary(");
  const summaryEnd = display.indexOf("\nexport function DailySummary", summaryStart);
  const summary = display.slice(summaryStart, summaryEnd);
  assert(display.includes("getMonthlyServingDayCarouselMonths(publishedSchedules, currentJakartaDate)") &&
    display.includes("countUpcomingUniqueServingDaysForMonth(") &&
    display.includes("onTouchStart=") && display.includes("onTouchEnd=") &&
    display.includes("const deltaY = start.y - touch.clientY") &&
    display.includes("Math.abs(deltaY) < Math.abs(deltaX) * 1.2") &&
    display.includes("moveMonth(deltaY > 0 ? 1 : -1, true)") &&
    display.includes("Swipe up for the next month or down for the previous month.") &&
    display.includes("my-days-slide-stage"),
    "The personal summary must preserve monthly unique-day counting and use a vertical, direction-aware touch gesture.");

  assert(summary.includes("my-days-swipe-indicator") &&
    summary.includes("showMonthSwipeIndicator") &&
    summary.includes("onTouchMove=") &&
    summary.includes("setShowMonthSwipeIndicator(true)") &&
    summary.includes("window.clearTimeout(indicatorHideTimer.current)") &&
    summary.includes('event.key === "ArrowUp"') &&
    summary.includes('event.key === "ArrowDown"') &&
    summary.includes("tabIndex={0}") &&
    summary.includes("window.setTimeout(() =>") &&
    summary.includes("}, 900);") &&
    summary.includes("hideMonthSwipeIndicator()") &&
    summary.includes('aria-hidden="true"') &&
    !summary.includes("my-days-month-pagination") &&
    !summary.includes("<nav"),
    "The month position dots must be decorative, appear during a vertical swipe, and hide automatically after the gesture finishes.");

  assert(hook.includes("getMyPublishedSchedules(schedules, myServantId)") &&
    hook.includes("currentJakartaDate, nextMySchedule") &&
    workspace.includes("publishedSchedules={myPublishedSchedules}") &&
    workspace.includes("currentJakartaDate={currentJakartaDate}") &&
    workspace.includes('import "./ScheduleWorkspace-MyDaysCarousel.css";'),
    "The summary must use only the signed-in servant's published schedules and the current Jakarta date.");

  assert(summary.includes('className="my-days-desktop-controls"') &&
    summary.includes('role="group" aria-label="Browse months"') &&
    summary.includes('aria-label="Next month"') &&
    summary.includes('aria-label="Previous month"') &&
    summary.includes("disabled={activeMonthIndex >= availableMonths.length - 1}") &&
    summary.includes("disabled={activeMonthIndex === 0}"),
    "Desktop users must have visible, accessible month controls with correct first/last-month disabled states.");

  assert(summary.includes('<div className="my-next-card"') &&
    summary.includes('className="my-next-card-header"') &&
    summary.includes('className="my-next-heading"') &&
    summary.includes('className="my-next-date"') &&
    summary.includes('className="my-next-services-grid"') &&
    summary.includes('className="my-next-location-label church-identity-label"') &&
    summary.includes("upcoming.filter(item=>item.location_id===location.id)") &&
    summary.includes("Your role:") &&
    summary.includes("shortTime(item.start_time)") &&
    summary.includes("shortTime(item.end_time)"),
    "The redesigned next-assignment panel must retain its date, church, service, time, and role details in a responsive service grid.");


  const cardRule = carouselStyles.match(/\.my-days-card\{([^}]*)\}/)?.[1] ?? "";
  assert(cardRule.includes("position:relative") && cardRule.includes("touch-action:pan-x") &&
    !/padding|margin|grid-template|align-content|gap/.test(cardRule),
    "The swipe surface must capture vertical gestures without changing the summary card's spacing or dimensions.");

  assert(carouselStyles.includes(".my-days-desktop-controls{") &&
    carouselStyles.includes(".my-days-desktop-controls>span{") &&
    carouselStyles.includes(".my-days-desktop-controls button{") &&
    carouselStyles.includes("display:flex") &&
    carouselStyles.includes("button:focus-visible") &&
    carouselStyles.includes("button:disabled") &&
    carouselStyles.includes("@media(max-width:600px)") &&
    carouselStyles.includes("display:none"),
    "Visible desktop month controls must be keyboard accessible, show disabled boundaries, and stay out of the mobile swipe design.");


  assert(carouselStyles.includes(".my-days-swipe-indicator{") &&
    carouselStyles.includes("position:absolute") &&
    carouselStyles.includes("right:12px") &&
    carouselStyles.includes("flex-direction:column") &&
    carouselStyles.includes("pointer-events:none") &&
    carouselStyles.includes("opacity:0") &&
    carouselStyles.includes("visibility:hidden") &&
    carouselStyles.includes(".my-days-swipe-indicator.visible{") &&
    carouselStyles.includes("opacity:1") &&
    carouselStyles.includes(".my-days-swipe-dot.active{"),
    "The two-dot stack indicator must sit vertically at the card right edge, remain non-interactive, and be hidden when idle.");

  assert(carouselStyles.includes("grid-column:1 / -1") &&
    carouselStyles.includes("overflow-wrap:break-word") &&
    carouselStyles.includes("white-space:normal") &&
    carouselStyles.includes("padding-right:20px"),
    "The month label must wrap naturally with right-side space reserved so transient dots never cover the text.");

  assert(summaryStyles.includes("@media(min-width:601px)") &&
    summaryStyles.includes("grid-template-columns:minmax(260px,.9fr) minmax(0,2.1fr)") &&
    summaryStyles.includes(".my-next-card-header{") &&
    summaryStyles.includes(".my-next-services-grid{") &&
    summaryStyles.includes("grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr))") &&
    summaryStyles.includes("@media(max-width:600px)") &&
    summaryStyles.includes("grid-template-columns:minmax(0,1fr)"),
    "Desktop summary cards must use balanced proportions, compact multi-column services and a stacked mobile fallback.");
});


Deno.test("servant schedule cards disable swap and replacement after the D-3 deadline", async () => {
  const [display, requestActions] = await Promise.all([
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleDisplayComponents.tsx", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/requests/hooks/useRequestActions.ts", import.meta.url)),
  ]);

  const cardStart = display.indexOf("export function ScheduleCard(");
  const cardEnd = display.indexOf("\n}", cardStart);
  assert(cardStart >= 0 && cardEnd > cardStart, "The shared ScheduleCard component must remain present.");
  const card = display.slice(cardStart, cardEnd);

  assert(card.includes("const serviceUpcoming=isScheduleUpcoming(item.service_date,item.start_time)") &&
    card.includes("const requestWindowOpen=isServingRequestWithinCutoff(item.service_date)"),
    "ScheduleCard must evaluate both the actual Jakarta service start and the D-3 request cutoff.");
  assert(card.includes("serviceUpcoming&&") &&
    (card.match(/disabled={!requestWindowOpen}/g) ?? []).length === 2 &&
    card.includes("Request window closed · Deadline:") &&
    card.includes("servingRequestDeadlineDate(item.service_date)"),
    "Future schedule cards must disable both request actions after D-3 and show the exact deadline instead of leaving misleading active controls.");

  assert(requestActions.includes("if (!isScheduleUpcoming(schedule.service_date, schedule.start_time))") &&
    requestActions.includes("if (!isServingRequestWithinCutoff(schedule.service_date))"),
    "The action handler must continue to reject stale requests independently of the disabled UI controls.");
});


Deno.test("service-template save validates input, preserves admin authorization, and reports persistence outcomes", async () => {
  const [panels, actions, persistence, styles] = await Promise.all([
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleManagementPanels.tsx", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/schedule/hooks/useScheduleActions.ts", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/schedule/services/schedulePersistence.ts", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleWorkspace.css", import.meta.url)),
  ]);

  const formStart = panels.indexOf('<form className="new-template-form"');
  const formEnd = panels.indexOf("</form>", formStart);
  assert(formStart >= 0 && formEnd > formStart, "The schedule setup must retain its dedicated service-template form.");
  const form = panels.slice(formStart, formEnd);

  for (const fragment of [
    "if(!newName.trim())",
    "if(!newLocation)",
    "if(newStart>=newEnd)",
    "setSavingTemplate(true)",
    "await onAddTemplate(newLocation,newDay,newName.trim(),newStart,newEnd)",
    "catch(error)",
    "setFormError(error instanceof Error?",
    "finally{",
    "setSavingTemplate(false)",
    'role="alert"',
  ]) {
    assert(form.includes(fragment), "The service-template form must retain its validation and feedback contract: " + fragment);
  }

  assert(actions.includes('if (!client || !isAdmin) throw new Error("Only an administrator with an active session can save service templates.")') &&
    actions.includes("!Number.isInteger(day) || ![0, 6].includes(day)") &&
    actions.includes("if (error) throw error;") &&
    actions.includes("await loadData();") &&
    actions.includes("template saved. Select it above to generate future weekends."),
    "The Schedule action hook must enforce admin-only writes, validate weekend/time payloads, surface errors, and refresh after success.");

  assert(persistence.includes('client.from("service_templates").upsert(payload, {') &&
    persistence.includes('onConflict: "location_id,day_of_week,service_name"'),
    "Service-template persistence must preserve the existing table and conflict-key contract.");

  const mobile = styles.slice(styles.indexOf("/* Final mobile layout: keep the two selection actions side by side"));
  assert(mobile.includes("@media (max-width: 760px)") &&
    mobile.includes("grid-template-columns: repeat(2, minmax(0, 1fr))") &&
    mobile.includes(".template-picker-head > .clear-btn") &&
    mobile.includes("min-height: 48px") &&
    mobile.includes("text-align: center") &&
    mobile.includes(':root[data-theme="dark"] .template-picker-head > .clear-btn'),
    "The mobile template selection actions must remain side by side, touch-sized, outlined, centered, and readable in dark mode.");
});


Deno.test("Manual Assignment servant search finds saved and staged assignments across all roles", () => {
  const schedules = [
    { id: "foh-service", assignments: [{ role: "FOH", servant_id: "david" }] },
    { id: "monitor-service", assignments: [{ role: "Monitor", servant_id: "david" }] },
    { id: "assistant-service", assignments: [{ role: "Assistant", servant_id: "david" }] },
    { id: "other-service", assignments: [{ role: "Monitor", servant_id: "other" }] },
    { id: "staged-service", assignments: [{ role: "FOH", servant_id: "other" }] },
  ];
  const servants = [
    { id: "david", full_name: "David Lifen" },
    { id: "other", full_name: "Meidy Safitri" },
  ];
  const draft = { "staged-service": { FOH: "david" } };
  const matches = filterManualAssignmentSchedulesByServantName(schedules, servants, draft, "  dAvId LiF  ");
  assert(matches.map(schedule => schedule.id).join(",") === "foh-service,monitor-service,assistant-service,staged-service",
    "Search must match case-insensitively across FOH, Monitor and Assistant and use the staged value when edited.");
  assert(filterManualAssignmentSchedulesByServantName(schedules, servants, draft, "").length === schedules.length,
    "An empty search must preserve the complete upcoming service list.");
  assert(filterManualAssignmentSchedulesByServantName(schedules, servants, draft, "not a servant").length === 0,
    "A non-matching servant name must return no services.");
});

Deno.test("Manual Assignment row save treats only the service-eligibility override warning as non-blocking", async () => {
  const panels = await Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleManagementPanels.tsx", import.meta.url));
  const start = panels.indexOf("const handleRowSave=async(schedule:ScheduleView)=>{");
  const end = panels.indexOf("const handleRowPublish=", start);
  const handler = panels.slice(start, end);
  assert(handler.includes("requiresManualAssignmentWarningAcknowledgement(caution)") &&
    handler.includes("if(blocking.length||(requiresAcknowledgement&&!acceptWorkload))"),
    "The row Save handler must bypass review only for the assignment-scoped service warning while retaining hard blockers and acknowledgement for other warnings.");
  assert(!requiresManualAssignmentWarningAcknowledgement([MANUAL_SERVICE_ELIGIBILITY_OVERRIDE_WARNING]),
    "The assignment-scoped saved-service eligibility override alone must permit direct row Save.");
  assert(requiresManualAssignmentWarningAcknowledgement(["Prefers not to serve on this date"]),
    "Other warnings must continue to require the existing review acknowledgement.");
  assert(requiresManualAssignmentWarningAcknowledgement([
    MANUAL_SERVICE_ELIGIBILITY_OVERRIDE_WARNING,
    "High workload: 6 serving days in the previous 30 days",
  ]), "The service override must not bypass acknowledgement for an additional workload warning.");
});
