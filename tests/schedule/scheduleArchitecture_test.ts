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
    sources[3].includes("Search by servant name") &&
    sources[3].includes("filteredUpcoming.length,current+60"),
    "Manual servant search must filter the complete upcoming list before pagination.");
  assert(sources[3].includes("setSelected(current=>[...new Set([...current,...listedUpcoming.map(s=>s.id)])])") &&
    sources[3].includes("const services=listedUpcoming.filter(s=>s.location_id===group.id)") &&
    sources[3].includes("current+60") &&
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
    workspaceUi.includes("Draft and unpublished schedules are available in Build schedule."),
    "An empty published calendar must explain where draft schedules remain available.");
});

Deno.test("Bulk assignment review explains empty selection and church-wide deletion instructions apply to every scope", async () => {
  const [panels, actions] = await Promise.all([
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleManagementPanels.tsx", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/schedule/hooks/useScheduleActions.ts", import.meta.url)),
  ]);
  assert(panels.includes('const [selectionError,setSelectionError]=useState("");') &&
    panels.includes("Select at least one service before reviewing assignments.") &&
    panels.includes('disabled={disabled||refreshConflicts.length>0} onClick={()=>{if(!selected.length)'),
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
  const managementPanels = await Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleManagementPanels.tsx", import.meta.url));
  const recurringPanel = managementPanels.slice(managementPanels.indexOf("export function GeneratePanel"));
  assert(recurringPanel.includes("Add recurring service") && recurringPanel.includes("await onAddTemplate("), "Recurring creation must remain available through the validated inline form.");
  assert(!workspace.includes("onAddRecurringTemplate"), "Do not expose the duplicate legacy prompt workflow.");
  const generatorIndex = workspace.indexOf("<GeneratePanel", setupIndex);
  assert(setupIndex >= 0 && specialServiceIndex > setupIndex && generatorIndex > setupIndex,
    "The standalone Service Setup editor and recurring template tools must remain available.");

  assert(monthlyScheduler.includes('import MonthlySpecialServiceComposer from "./MonthlySpecialServiceComposer";') &&
    monthlyScheduler.includes("<MonthlySpecialServiceComposer") &&
    monthlyScheduler.includes("specialServices,") &&
    monthlyScheduler.includes('expected_status: slot.schedule_id ? "draft" : slot.status === "new_special" ? "new_special" : "new"'),
    "Build Schedule must compose the one-off service editor and pass those services into monthly generation and draft application.");
  assert(composer.includes("Add special services") &&
    composer.includes("Single service") &&
    composer.includes("Copy church lineup") &&
    composer.includes("same name already exists on that date") &&
    composer.includes("setServices") &&
    composer.includes("current.filter((_, currentIndex) => currentIndex !== index)") &&
    composer.indexOf("</details>") < composer.indexOf("{services.length > 0 && ("),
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
  assert(workspace.includes('aria-pressed={calendarView==="week"}') && workspace.includes('aria-pressed={calendarView==="month"}') && !workspace.includes('servant-calendar-switch'),
    "Admin retains weekly and monthly modes; servant calendar uses unified navigation.");
  assert((workspace.match(/renderPublishedCalendar\(\)/g) ?? []).length === 2 && workspace.includes("services this month") &&
    workspace.includes('<MonthlyChurchOverview groups={selectedWeek.groups} churchLocations={locations} isAdmin={isAdmin} preferredLocationId={publishedChurch}'),
    "Admin and servant calendars retain the shared church overview and servant church preference.");
  assert(display.includes("churchLocations??") && display.includes("a.name.localeCompare(b.name)||a.id.localeCompare(b.id)"), "Published church tabs use stable master-list ordering independent of service order.");
  assert(workspace.includes('aria-label="Select week"') && workspace.includes('aria-pressed={section.key===selectedWeek?.key}') &&
    workspace.includes('aria-label="Previous month"') && workspace.includes('aria-label="Next month"') &&
    workspace.includes('monthWeeks.map(section=>') && !workspace.includes('<h3>{weekRange(selectedWeek.key)}</h3>'),
    "Servant navigation must be month-scoped and avoid repeating the selected week.");
  assert((workspace.match(/className="calendar-period-accordion"/g) ?? []).length === 0,
    "Neither shared calendar view may retain weekly accordions.");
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
  assert(workspace.includes('import ChapelIcon from "../../../shared/components/ChapelIcon";') && workspace.includes("<ChapelIcon size={20}/> Service setup"),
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
  const [panels, matrixCss, servantPanel, servantCss] = await Promise.all([
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleManagementPanels.tsx", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleWorkspace-BulkAssignmentMatrixSizing.css", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/servants/components/ServantInformationPanel.tsx", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/servants/components/ServantInformationPanel.css", import.meta.url)),
  ]);

  assert(panels.includes('<colgroup><col className="bulk-col-select"/>') &&
    panels.includes('<col className="bulk-col-actions"/>'),
    "Bulk assignment columns must be explicitly defined instead of relying on content-driven auto sizing.");
  assert(matrixCss.includes("table-layout:fixed!important") &&
    matrixCss.includes(".bulk-matrix col.bulk-col-select{width:6.5%}") &&
    matrixCss.includes(".bulk-matrix col.bulk-col-service{width:12%}") &&
    matrixCss.includes(".bulk-matrix col.bulk-col-date{width:10%}") &&
    matrixCss.includes(".bulk-matrix col.bulk-col-role{width:17%") &&
    matrixCss.includes(".bulk-matrix col.bulk-col-actions{width:18.5%}"),
    "The bulk assignment table must retain balanced fixed widths, including a readable Select header column.");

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
  const [styles, roleTypography, upcomingTypography, nextServiceStyles, myDaysStyles, tokens] = await Promise.all([
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleWorkspace.css", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleWorkspace-DailyServiceRoleTypography.css", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleWorkspace-PersonalUpcomingAssignmentsTypography.css", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleWorkspace-MyNextServiceCards.css", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleWorkspace-PersonalMyDaysCardResponsive.css", import.meta.url)),
    Deno.readTextFile(new URL("../../src/styles/tokens.css", import.meta.url)),
  ]);

  assert(styles.includes("@media(max-width:600px)") &&
    myDaysStyles.includes("font-size: var(--type-schedule-metric-prominent)") &&
    tokens.includes("--type-schedule-metric-prominent: 32px") &&
    nextServiceStyles.includes("font-size: var(--type-card-title)") &&
    upcomingTypography.includes("font-size: var(--type-card-title);") &&
    upcomingTypography.includes("font-size: var(--type-card-title-compact);") &&
    upcomingTypography.includes("font-size: var(--type-body-small);") &&
    tokens.includes("--type-card-title: 18px") &&
    tokens.includes("--type-card-title-compact: 18px") &&
    tokens.includes("--type-role-title-compact: 16px") &&
    roleTypography.includes(".daily-service-role>b{font-size:var(--type-role-title-compact);line-height:1.4"),
    "Servant Schedule metrics, assignment titles, service names and role labels must use the shared type scale, with a feature-scoped 32px summary metric.");
});


Deno.test("Calendar date headers stay distinct and next-service titles are prominent at every breakpoint", async () => {
  const [styles, nextServiceStyles, monthlyHeaderStyles] = await Promise.all([
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleWorkspace.css", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleWorkspace-MyNextServiceCards.css", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleWorkspace-MonthlyChurchDateHeader.css", import.meta.url)),
  ]);

  const dateStyle = styles.slice(styles.lastIndexOf("/* Calendar date headers should read as distinct day markers"));
  assert(monthlyHeaderStyles.includes(".monthly-church-date>h4{") &&
    dateStyle.includes(".daily-card>.daily-head{") &&
    monthlyHeaderStyles.includes("background:var(--surface-muted)") &&
    monthlyHeaderStyles.includes("border-left:4px solid var(--focus-border)") &&
    !monthlyHeaderStyles.includes(":root[data-theme=\"dark\"] .monthly-church-date>h4") &&
    monthlyHeaderStyles.includes("background:var(--surface-muted)"),
    "Calendar date headers must have a clearly contrasting treatment in both light and dark themes.");

  assert(nextServiceStyles.includes(".my-next-service-copy>b { font-size: var(--type-card-title)") &&
    nextServiceStyles.includes("grid-template-columns:minmax(0,1fr)") && nextServiceStyles.includes(".my-next-metadata {") && nextServiceStyles.includes("flex-wrap:wrap") && !nextServiceStyles.includes("!important"),
    "Next serving titles must use shared card typography and reflow on narrow screens.");
});


Deno.test("Calendar date headers have clear visual hierarchy in both themes", async () => {
  const [styles, monthlyHeaderStyles] = await Promise.all([
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleWorkspace.css", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleWorkspace-MonthlyChurchDateHeader.css", import.meta.url)),
  ]);
  assert(monthlyHeaderStyles.includes(".monthly-church-date>h4{") &&
    styles.includes(".daily-card>.daily-head .daily-date,") &&
    monthlyHeaderStyles.includes("font-size:var(--type-card-title);"),
    "Calendar dates must be enlarged and visually prioritized.");
  assert(monthlyHeaderStyles.includes("color:var(--text-primary)") &&
    monthlyHeaderStyles.includes("color:var(--text-secondary)"),
    "Calendar date text must use semantic primary color while service counts stay secondary.");
});


Deno.test("My Next panel church rail and mobile title hierarchy remain explicit", async () => {
  const [panelCss, summaryThemeCss, tokens] = await Promise.all([
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleWorkspace-PersonalMyNextPanel.css", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleWorkspace-PersonalScheduleSummaryTheme.css", import.meta.url)),
    Deno.readTextFile(new URL("../../src/styles/tokens.css", import.meta.url)),
  ]);
  assert(panelCss.includes(".my-next-card { border-left: 4px solid var(--church-band, var(--border-strong)); }") &&
    panelCss.includes("@media (max-width: 760px)") &&
    panelCss.includes(".my-next-heading { font-size: var(--type-panel-title-compact); }") &&
    panelCss.includes(".my-next-date-tile strong { font-size:var(--type-schedule-metric-prominent)") &&
    tokens.includes("--type-panel-title-compact: 18px") &&
    tokens.includes("--type-metric: 21px"),
    "My Next panel must retain its restrained church identity rail and responsive shared-token heading/date hierarchy.");
  assert(summaryThemeCss.includes(':root[data-theme="dark"] .my-next-card'), "My Next surface remains in the Personal Schedule theme stylesheet.");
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


Deno.test("personal serving-day summary uses an accessible vertical month carousel and shared motion tokens", async () => {
  const [display, hook, workspace, carouselStyles, mobileStyles, tokens] = await Promise.all([
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleDisplayComponents.tsx", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/schedule/hooks/useScheduleWorkspace.ts", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleWorkspace.tsx", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleWorkspace-MyDaysCarousel.css", import.meta.url)),
    Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleWorkspace-PersonalMyDaysCardResponsive.css", import.meta.url)),
    Deno.readTextFile(new URL("../../src/styles/tokens.css", import.meta.url)),
  ]);

  const summaryStart = display.indexOf("export function MyScheduleSummary(");
  const summaryEnd = display.indexOf("\nexport function DailySummary", summaryStart);
  const summary = display.slice(summaryStart, summaryEnd);
  assert(summaryStart >= 0 && summaryEnd > summaryStart,
    "The personal schedule summary must remain a bounded component.");
  assert(display.includes("getMonthlyServingDayCarouselMonths(publishedSchedules, currentJakartaDate)") &&
    display.includes("countUpcomingUniqueServingDaysForMonth(") &&
    display.includes("onTouchStart=") && display.includes("onTouchEnd=") &&
    display.includes("const deltaY = start.y - touch.clientY") &&
    display.includes("Math.abs(deltaY) < Math.abs(deltaX) * 1.2") &&
    display.includes("moveMonth(deltaY > 0 ? 1 : -1)") &&
    display.includes("Swipe up for the next month or down for the previous month.") &&
    display.includes("my-days-slide-stage"),
    "The personal summary must use a vertical, direction-aware touch gesture to navigate month slides.");

  assert(summary.includes("my-days-position") && summary.includes("indicatorStart + 5") &&
    summary.includes('event.key === "ArrowDown" ? 1 : -1') && summary.includes("tabIndex={0}"),
    "Month position must be bounded and keyboard direction chronological.");
  assert(summary.includes('className="my-days-month-controls"') &&
    summary.includes('role="group" aria-label="Browse months"') &&
    summary.includes('aria-label="Previous month" title="Previous month" disabled={activeMonthIndex === 0} onClick={() => moveMonth(-1)}><ChevronUp size={16}') &&
    summary.includes('aria-label="Next month" title="Next month" disabled={activeMonthIndex >= availableMonths.length - 1} onClick={() => moveMonth(1)}><ChevronDown size={16}'),
    "Visible controls must use chronological direction and disable range boundaries.");

  assert(summary.includes('className="my-next-card"') && summary.includes("<ServingRoleIcon role={role}/>") && summary.includes('role??"Assigned"') && !summary.includes("Your role:") &&
    summary.includes("shortTime(item.start_time)") && summary.includes("shortTime(item.end_time)") &&
    workspace.includes('publishedSchedules={myPublishedSchedules}') &&
    workspace.includes("currentJakartaDate={currentJakartaDate}") && hook.includes("currentJakartaDate, nextMySchedule"),
    "Carousel data must stay scoped to the signed-in servant without changing the My Next schedule details.");

  assert(mobileStyles.includes(".my-days-card {") &&
    mobileStyles.includes("font-size: var(--type-schedule-metric-prominent)") &&
    carouselStyles.includes("touch-action:pan-x;") && carouselStyles.includes("touch-action: auto;") &&
    carouselStyles.includes("grid-template-rows:44px 44px") && carouselStyles.includes("inset:6px") &&
    carouselStyles.includes("width:3px; height:3px") && carouselStyles.includes("height:12px") &&
    carouselStyles.includes("overflow-wrap:break-word;") &&
    tokens.includes("--type-schedule-metric-prominent: 32px") && tokens.includes("--space-6: 24px"),
    "The summary must retain its 32px metric, compact capsule, 44px controls and nonoverlapping bounded position indicator.");

  assert(carouselStyles.includes("var(--motion-duration-panel)") &&
    carouselStyles.includes("var(--motion-ease-standard)") &&
    carouselStyles.includes("@media (prefers-reduced-motion: reduce)") &&
    carouselStyles.includes("animation: none") &&
    tokens.includes("--motion-duration-fast: 140ms") && tokens.includes("--motion-duration-panel: 180ms"),
    "Carousel transitions must use the shared GMS motion tokens and respect reduced-motion preferences.");
});



Deno.test("Upcoming assignments keeps policy available without a persistent explanatory paragraph", async () => {
 const source = await Deno.readTextFile("src/features/schedule/components/ScheduleDisplayComponents.tsx");
 if (!source.includes("<h3>Upcoming assignments</h3>") || !source.includes('<details className="my-upcoming-policy">') || !source.includes('aria-label="Assignment information"') || !source.includes("Assignments are automatically confirmed one calendar day before service.") || !source.includes("Swap and replacement requests close three days before service at 11:59 PM WIB.") || !source.includes("Request window closed · Deadline:")) throw new Error("Upcoming assignment heading, accessible policy disclosure and cutoff information must be preserved.");
});

Deno.test("Upcoming assignment metadata preserves role and request actions", async () => {
  const display = await Deno.readTextFile(new URL("../../src/features/schedule/components/ScheduleDisplayComponents.tsx", import.meta.url));
  const upcoming = display.slice(display.indexOf("export function MyUpcomingAssignments"), display.indexOf("export function MyScheduleSummary"));
  assert(upcoming.includes('className="my-upcoming-metadata"') && upcoming.includes('<ServingRoleIcon role={own?.role}/>') && !upcoming.includes("Your role:"),
    "Upcoming metadata must retain role icon and text without redundant wording.");
  assert(upcoming.includes('onRequest(s,"swap")') && upcoming.includes('onRequest(s,"replacement")') && upcoming.includes('disabled={!requestWindowOpen(s)}'),
    "Request callbacks and cutoff enforcement must remain intact.");
});


Deno.test("Published calendar retains consistent week labels and accessible navigation", async () => {
  const [workspace, controls, display, header] = await Promise.all([
    Deno.readTextFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
    Deno.readTextFile("src/features/schedule/components/ScheduleWorkspace-Controls.css"),
    Deno.readTextFile("src/features/schedule/components/ScheduleDisplayComponents.tsx"),
    Deno.readTextFile("src/app/components/AppHeader.tsx"),
  ]);
  assert(workspace.includes("<b>{weekRange(section.key).days}</b><small>{weekRange(section.key).months}</small>") &&
    workspace.includes("aria-label={weekRange(section.key).label}") &&
    workspace.includes("aria-pressed={section.key===selectedWeek?.key}"),
    "All week choices must share date and month anatomy with full accessible labels.");
  assert(workspace.includes('aria-label="Previous month"') && workspace.includes('aria-label="Next month"') &&
    workspace.includes("Filter schedule, filters active") && workspace.includes("hidden={!publishedFilterOpen}"),
    "Calendar navigation and filter disclosure must remain accessible.");
  assert(controls.includes("grid-template-columns:44px minmax(0,1fr) 44px") &&
    controls.includes("var(--motion-duration-fast)") && controls.includes("var(--motion-ease-standard)") &&
    controls.includes("prefers-reduced-motion:no-preference"),
    "Month controls must retain balanced alignment and shared motion preferences.");
  assert(display.includes("published-church-overview") && display.includes("preferredLocationId||activeLocationId") &&
    display.includes("isAdmin&&activeLocation&&churchItems.length>0") && !display.includes("{isAdmin&&<span>{items.length} services"),
    "Shared church navigation retains selection and shows selected church counts outside tabs for admins.");
  assert(display.includes("missingRequiredRoles(item)") && display.includes("All roles assigned") && display.includes("roles\"} unassigned") && display.includes("calendar-row-coverage"), "Admin coverage uses required-role assignment semantics and explicit exceptions.");
  assert(header.includes('schedule: "Schedule"') && !header.includes("GMS • SOUND SERVING") &&
    header.includes('aria-label="Display preferences"'),
    "Shared header must remain concise without removing display preferences.");
});
