/// <reference lib="deno.ns" />

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function readRepoFile(path: string): Promise<string> {
  return Deno.readTextFile(new URL("../../" + path, import.meta.url));
}

Deno.test("Availability owns its workspace UI, orchestration, and read boundary", async () => {
  const [app, workspace, actions, data, dashboard, dashboardLoader] = await Promise.all([
    readRepoFile("src/App.tsx"),
    readRepoFile("src/features/availability/components/AvailabilityWorkspace.tsx"),
    readRepoFile("src/features/availability/hooks/useAvailabilityActions.ts"),
    readRepoFile("src/features/availability/services/availabilityData.ts"),
    readRepoFile("src/app/services/dashboardData.ts"),
    readRepoFile("src/app/hooks/useDashboardLoader.ts"),
  ]);
  assert(
    app.includes('const AvailabilityWorkspace = lazy(() => import("./features/availability/components/AvailabilityWorkspace"));'),
    "App should lazy-compose the Availability-owned workspace component through its app boundary.",
  );
  assert(app.includes("useAvailabilityActions("), "App should compose Availability actions through the feature hook.");
  assert(app.includes('from "./app/hooks/useDashboardLoader"') &&
    dashboardLoader.includes('from "../services/dashboardData"'),
    "App should load shared dashboard data through its app-owned loading boundary.");
  assert(dashboard.includes("loadAvailabilityWorkspaceData"), "The app dashboard composition should load Availability through its feature service.");
  assert(!app.includes("function AvailabilityPanel("), "Availability presentation should not remain embedded in App.");
  assert(!app.includes("async function saveAvailability("), "Availability mutation orchestration should not remain embedded in App.");
  assert(workspace.includes("export default function AvailabilityWorkspace("), "Availability should own the extracted workspace UI.");
  assert(workspace.includes('import type { Location, ScheduleView, Servant, ServiceTemplate } from "../../../types";'),
    "Availability must consume shared domain types rather than importing Schedule implementation details.");
  assert(!workspace.includes('from "../../schedule/'),
    "Availability must not depend on relative imports from the Schedule feature.");
  assert(!/client\.(?:rpc|from)\(/.test(workspace), "Availability presentation must not access Supabase directly.");
  assert(!/client\.(?:rpc|from)\(/.test(actions), "Availability action orchestration must delegate persistence to Availability services.");
  assert(data.includes('from("servant_availability")') && data.includes('from("servant_availability_rules")') &&
    data.includes('from("servant_serving_preferences")') && data.includes('from("system_settings")'),
    "The Availability data service should own its four existing reads.");
  for (const [path, source] of [
    ["Availability workspace", workspace],
    ["Availability actions", actions],
    ["Availability data", data],
  ] as const) {
    assert(!/from\s+["'][^"']*features\/(requests|notifications|auth|statistics|audit|servants|schedule)\//.test(source),
      path + " must not import another feature's implementation.");
    assert(!/from\s+["'][^"']*\/App["']/.test(source),
      path + " must not depend on the app composition root.");
  }
});

Deno.test("Requests and Inbox accept Notifications through app composition, not feature imports", async () => {
  const [app, requests, inbox] = await Promise.all([
    readRepoFile("src/App.tsx"),
    readRepoFile("src/features/requests/components/RequestsPanel.tsx"),
    readRepoFile("src/features/requests/components/ServantInbox.tsx"),
  ]);
  for (const [path, source] of [
    ["RequestsPanel", requests],
    ["ServantInbox", inbox],
  ] as const) {
    assert(!/from\s+["'][^"']*features\/notifications\//.test(source),
      path + " must not import the Notifications feature implementation.");
    assert(/notificationSettings\s*:\s*ReactNode/.test(source) && source.includes("{notificationSettings}"),
      path + " must render notification settings through its composition slot.");
  }
  assert(
    app.includes('const PushNotificationSettings = lazy(() => import("./features/notifications/components/PushNotificationSettings"));'),
    "App should lazy-compose the Notifications presentation component through its app boundary.",
  );
  assert((app.match(/notificationSettings=\{/g) ?? []).length === 2,
    "App should supply settings to admin Requests and member Inbox.");
});

Deno.test("Availability overview presents date records, recurring restrictions, and serving preferences separately", async () => {
  const workspace = await readRepoFile("src/features/availability/components/AvailabilityWorkspace.tsx");
  const styles = await readRepoFile("src/features/availability/components/AvailabilityWorkspace.css");
  assert(workspace.includes('aria-labelledby="availability-overview-title"'),
    "The consolidated overview should have an accessible heading.");
  assert(workspace.includes("<h3>Date-specific records</h3>") &&
    workspace.includes('dateFilter?"Recurring restrictions on "+fmtDate(dateFilter):"Recurring restrictions"') &&
    workspace.includes("<h3>Serving preferences & eligibility</h3>"),
    "The overview must show all three availability data categories separately.");
  assert(workspace.includes("{overviewGroups.length}") && workspace.includes("{visibleRules.length}") &&
    workspace.includes("{visiblePreferences.length}"),
    "The overview must show independent counts for all three categories.");
  assert(workspace.includes('dateFilter?"No date-specific submissions for "+fmtDate(dateFilter)+".":"No upcoming date-specific submissions yet."') &&
    workspace.includes("No recurring restrictions saved.") &&
    workspace.includes("No serving preferences saved."),
    "Each category must have its own accurate empty state.");
  assert(workspace.includes("paginatedRecurringRules.map(rule=>") && workspace.includes("paginatedPreferences.map(rule=>"),
    "Saved recurring restrictions and preferences must be rendered from their existing loaded data.");
  assert(styles.includes(".availability-overview-counts") &&
    styles.includes("@media (max-width: 600px)"),
    "The consolidated overview must have responsive count and mobile layouts.");
});

Deno.test("Availability date filter scopes date submissions and recurring rules while showing deadline errors below the form controls", async () => {
  const [workspace, styles] = await Promise.all([
    readRepoFile("src/features/availability/components/AvailabilityWorkspace.tsx"),
    readRepoFile("src/features/availability/components/AvailabilityWorkspace.css"),
  ]);
  assert(workspace.includes('a.is_recurring&&a.service_date===dateFilter') &&
    workspace.includes('const visibleRules=ownRules.filter(rule=>!dateFilter'),
    "A selected date must filter recurring restrictions to rules that apply on that date.");
  assert(workspace.includes("(dateFilter||a.service_date>=today())") &&
    workspace.includes("groupAvailabilityOverviewRows(eligibleRows,dateFilter)"),
    "A selected date must include its exact-date submission groups, including past dates, while retaining all other dates within a matching bulk submission.");
  assert(workspace.includes("Serving preferences remain visible as general eligibility rules."),
    "The date filter must explain why general serving preferences remain visible.");
  assert(workspace.includes("availability-deadline-error") &&
    styles.includes(".availability-form .availability-deadline-error") &&
    styles.includes("grid-column: 1 / -1"),
    "Deadline validation must occupy a full-width row below the form controls.");
});

Deno.test("Availability workspace cannot expand the mobile document beyond the viewport", async () => {
  const [workspace, styles, shellStyles] = await Promise.all([
    readRepoFile("src/features/availability/components/AvailabilityWorkspace.tsx"),
    readRepoFile("src/features/availability/components/AvailabilityWorkspace.css"),
    readRepoFile("src/app/components/AppShell.css"),
  ]);
  assert(workspace.includes('return <div className="availability-workspace">') &&
    workspace.includes(" </div>;"),
    "Availability must have a dedicated width-constrained root container.");
  assert(styles.includes(".availability-workspace {") &&
    styles.includes("width: 100%;") &&
    styles.includes("max-width: 100%;") &&
    styles.includes("overflow-x: clip;"),
    "The Availability feature root must clip horizontal overflow within the viewport.");
  assert(styles.includes(".availability-workspace .availability-row {") &&
    styles.includes("grid-template-columns: minmax(0, 1fr) auto;") &&
    styles.includes(".availability-workspace .availability-date"),
    "Mobile availability records must use shrinkable columns instead of percentage minimum widths.");
  assert(shellStyles.includes("overflow-x:clip;"),
    "The application shell must continue to prevent document-level horizontal scrolling.");
});


Deno.test("Serving eligibility is admin-only and is removed from the servant Availability menu", async () => {
  const workspace = await readRepoFile("src/features/availability/components/AvailabilityWorkspace.tsx");
  assert(workspace.includes('section === "deadline" || section === "preferences" ? isAdmin : isAdmin || hasServantProfile'),
    "Direct hashes to serving eligibility must be rejected for servant accounts.");
  assert(workspace.includes('...(isAdmin?[{section:"preferences" as const,label:"Serving eligibility"},{section:"deadline" as const,label:"Submission deadline"}]:[])'),
    "Serving eligibility must only be included in the administrator navigation.");
  assert(workspace.includes('{isAdmin&&<section hidden={activeSection!=="preferences"}'),
    "The serving preference editor must only render for administrators.");
  assert(workspace.includes('{isAdmin&&<section className="availability-overview-group"><div className="availability-overview-group-heading"><h3>Serving preferences & eligibility</h3>'),
    "Serving preference summaries must not appear in the servant Availability Overview.");
  assert(workspace.includes('const visiblePreferences=isAdmin?preferences.filter') && workspace.includes(':[];'),
    "Servant accounts must not receive visible preference records in the overview model.");
});

Deno.test("Bulk availability preview uses shared semantic theme tokens", async () => {
  const styles=await readRepoFile("src/features/availability/components/AvailabilityWorkspace.css");
  for(const token of ["var(--surface-muted)","var(--text-primary)","var(--status-success-text)","var(--status-danger-text)","var(--status-warning-text)"]) assert(styles.slice(styles.indexOf(".bulk-preview-card{"),styles.indexOf("/* Shared restrained destructive action")).includes(token), "Preview must use "+token);
});

Deno.test("All Availability delete actions use the consistent red danger treatment", async () => {
  const [workspace, styles] = await Promise.all([
    readRepoFile("src/features/availability/components/AvailabilityWorkspace.tsx"),
    readRepoFile("src/features/availability/components/AvailabilityWorkspace.css"),
  ]);
  assert((workspace.match(/availability-delete-button/g) ?? []).length >= 3,
    "Date-specific records, recurring restrictions and serving preferences must all use the shared delete action class.");
  const rule = styles.match(/\.availability-workspace \.availability-delete-button\{([^}]+)\}/g)?.find(rule => rule.includes("display:inline-flex"));
  assert(rule?.includes("background:transparent!important;") &&
    rule.includes("color:var(--status-danger-text)!important;") &&
    rule.includes("min-width:44px;") && rule.includes("min-height:44px;"),
    "Inline delete actions must use restrained semantic danger and accessible targets.");
  assert(styles.includes("background:var(--status-danger-bg)!important;") &&
    styles.includes(".availability-delete-button:focus-visible") &&
    styles.includes(".availability-delete-button{transition:none}"),
    "Delete actions must provide semantic hover, keyboard focus and reduced-motion support.");
});


Deno.test("Availability entry mode switch stays content-sized on mobile", async () => {
  const styles = await readRepoFile("src/features/availability/components/AvailabilityWorkspace.css");
  assert(styles.includes(".availability-form-panel .availability-mode-switch{") &&
    styles.includes("width:max-content;") &&
    styles.includes("display:inline-flex;"),
    "Availability mode choices must remain grouped instead of stretching across the mobile form.");
  assert(styles.includes("@media(max-width:760px)") &&
    styles.includes(".availability-form-panel .availability-mode-switch button{") &&
    styles.includes("white-space:nowrap;"),
    "Mobile mode labels must remain on one line with touch-sized controls.");
});

Deno.test("Bulk preview groups preserve all records and conflicts", async () => {
 const workspace=await readRepoFile("src/features/availability/components/AvailabilityWorkspace.tsx");
 const styles=await readRepoFile("src/features/availability/components/AvailabilityWorkspace.css");
 assert(workspace.includes("for(const row of previewRows??[])") && workspace.includes("group.push(row)") && workspace.includes("rows.map((r,i)=>") && workspace.includes('className="bulk-preview-group"'), "Every generated record must be inspectable in its group.");
 assert(workspace.includes("previewConflicts.map") && !workspace.includes("previewConflicts.slice") && workspace.includes("disabled={previewConflicts.length>0} onClick={savePreview}") && workspace.includes("Confirm and save {previewRows.length} records"), "All conflicts and original save gate must remain.");
 assert(styles.includes("max-height:min(42vh,320px)") && styles.includes("white-space:nowrap") && styles.includes(".bulk-preview-mobile-label{display:inline}"), "Preview must remain scrollable with responsive status labels.");
});

Deno.test("Recurring restrictions use independent pagination matching date-specific records", async () => {
  const [workspace, styles] = await Promise.all([
    readRepoFile("src/features/availability/components/AvailabilityWorkspace.tsx"),
    readRepoFile("src/features/availability/components/AvailabilityWorkspace.css"),
  ]);
  assert(workspace.includes("const [recurringPage,setRecurringPage]=useState(1);") &&
    workspace.includes("const recurringPageSize=10;") &&
    workspace.includes("const recurringPageCount=Math.max(1,Math.ceil(visibleRules.length/recurringPageSize));") &&
    workspace.includes("const paginatedRecurringRules=visibleRules.slice("),
    "Recurring restrictions must page independently in groups of ten.");
  assert(workspace.includes('label="Recurring restrictions pages"') &&
    workspace.includes("page={currentRecurringPage}") &&
    workspace.includes("pageCount={recurringPageCount}") &&
    workspace.includes("paginatedRecurringRules.map(rule=>"),
    "The recurring section must use the shared pagination controls and render only its current page.");
  assert((workspace.match(/setRecurringPage\(1\)/g) ?? []).length === 3,
    "Changing either overview filter or clearing filters must reset recurring pagination to the first page.");
  assert(styles.includes(".availability-record-pagination") &&
    styles.includes(":root[data-theme=\"dark\"] .availability-record-pagination"),
    "Recurring pagination must reuse the existing responsive and dark-theme date-record pagination styling.");
});


Deno.test("Availability navigation and entry mode use semantic controls and reduced motion", async () => {
  const [workspace, styles] = await Promise.all([readRepoFile("src/features/availability/components/AvailabilityWorkspace.tsx"), readRepoFile("src/features/availability/components/AvailabilityWorkspace.css")]);
  assert(["single","person","day"].every(mode => workspace.includes('aria-pressed={entryMode==="'+mode+'"}')), "Each entry mode must expose its selected state.");
  for (const selector of [".availability-form-panel .availability-mode-switch button", ".availability-quick-nav button"]) {
    const rule = styles.split(selector + "{")[1]?.split("}")[0] ?? "";
    assert(rule.includes("min-height:44px"), selector + " must retain a 44px minimum touch target.");
  }
  const active = styles.split(".availability-form-panel .availability-mode-switch button.active{")[1]?.split("}")[0] ?? "";
  assert(active.includes("background:var(--surface)") && active.includes("color:var(--accent-primary)"), "Selected entry mode must use the approved solid semantic surface.");
  assert(styles.includes("@media(prefers-reduced-motion:reduce)") && styles.includes("transition:none;transform:none"), "Reduced motion must disable control transitions and transforms.");
  const track = styles.split(".availability-form-panel .availability-mode-switch{")[1]?.split("}")[0] ?? "";
  assert(track.includes("width:max-content;") && track.includes("display:inline-flex;") && !track.includes("!important"), "Mode track must use natural sizing without forced overrides.");
});

Deno.test("Availability form focus uses shared motion without layout movement", async () => {
  const styles = await readRepoFile("src/features/availability/components/AvailabilityWorkspace.css");
  const selector = '.availability-workspace :is(.availability-form-panel,.availability-filter) :is(input:not([type="checkbox"]):not([type="radio"]),select,textarea)';
  const transition = styles.split(selector + "{")[1]?.split("}")[0] ?? "";
  const focus = styles.split(selector + ":focus{")[1]?.split("}")[0] ?? "";
  assert(transition.includes("border-color var(--motion-duration-fast) var(--motion-ease-standard)") && transition.includes("box-shadow var(--motion-duration-fast) var(--motion-ease-standard)") && !transition.includes("transform"), "Focus transitions must use shared motion without moving fields.");
  assert(focus.includes("outline:2px solid var(--focus-border)") && focus.includes("var(--focus-ring)"), "Focus must remain visible with shared semantic colors.");
  assert(styles.includes("@media(prefers-reduced-motion:reduce){\n  " + selector + "{transition:none}"), "Reduced motion must disable form focus transitions.");
});

Deno.test("Availability record hierarchy uses shared semantic tokens", async () => {
  const styles = await readRepoFile("src/features/availability/components/AvailabilityWorkspace.css");
  assert(styles.includes(".availability-date{font-size:var(--type-body-small);font-weight:600;color:var(--text-secondary)"), "Dates should use secondary typography.");
  assert(styles.includes(".availability-person b{font-size:var(--type-body);font-weight:600}"), "Names should use shared body typography.");
  assert(styles.includes(".availability-status.prefer_not{color:var(--status-warning-text);background:var(--status-warning-bg)}"), "Prefer not should use semantic warning colors.");
  assert(!styles.includes(".availability-status.unavailable{background:#492727"), "Dark status should inherit semantic danger colors.");
});

Deno.test("Bulk preview totals and conflict disclosure remain complete", async () => {
 const workspace=await readRepoFile("src/features/availability/components/AvailabilityWorkspace.tsx");
 const styles=await readRepoFile("src/features/availability/components/AvailabilityWorkspace.css");
 assert(workspace.includes("new Set(previewRows.map(r=>r.servant_id)).size") && workspace.includes("new Set(previewRows.map(r=>r.service_date)).size"), "Summary counts must derive from actual generated rows.");
 assert(workspace.includes("Review all {previewConflicts.length} conflicts") && workspace.includes("previewConflicts.map"), "Conflict disclosure must expose all conflicts.");
 assert(styles.includes("@container(max-width:480px)") && styles.includes("container-type:inline-size"), "Narrow preview panels must adapt independently of viewport width.");
});

Deno.test("Recurring and preference records share compact responsive hierarchy", async()=>{
 const workspace=await readRepoFile("src/features/availability/components/AvailabilityWorkspace.tsx");
 const css=await readRepoFile("src/features/availability/components/AvailabilityWorkspace.css");
 assert(workspace.includes("availability-rule-record")&&workspace.includes("<Repeat size={14}")&&workspace.includes("<CalendarRange size={14}")&&workspace.includes("<ChapelIcon size={16}"),"Approved semantic icons and shared rule layout must remain.");
 assert(css.includes("grid-template-columns:minmax(0,1fr) 44px")&&css.includes("min-height:44px"),"Mobile rules must retain action target.");
});

Deno.test("Serving preferences use independent bounded pagination",async()=>{
 const workspace=await readRepoFile("src/features/availability/components/AvailabilityWorkspace.tsx");
 assert(workspace.includes("const preferencePageSize=10;")&&workspace.includes("Math.min(preferencePage,preferencePageCount)")&&workspace.includes("visiblePreferences.slice((currentPreferencePage-1)*preferencePageSize,currentPreferencePage*preferencePageSize)"),"Preference pages must be independently bounded.");
 assert(workspace.includes("onPageChange={setPreferencePage}")&&(workspace.match(/setPreferencePage\(1\)/g)??[]).length===3,"Preference pagination must reset with all filters.");
});

Deno.test("Availability pagination keeps touch targets and conflict warning uses semantic colors",async()=>{
 const css=await readRepoFile("src/features/availability/components/AvailabilityWorkspace.css");
 assert(css.includes(".availability-record-pagination button{\n  min-height:44px!important;")&&css.includes(".pagination-jump input{min-height:44px"),"Pagination controls must have 44px targets.");
 assert(css.includes(".bulk-conflict-warning small{color:inherit}")&&!css.includes(':root[data-theme="dark"] .bulk-conflict-warning{'),"Conflict warning must inherit shared semantic colors.");
});
