import { assert, assertBalancedCss, readGlobalStyles, readRepoFile } from "./helpers.ts";

Deno.test("Availability owns its component and dark-mode rules", async () => {
  const [component, globalCss, sharedCss, availabilityCss, ...scheduleSources] = await Promise.all([
    readRepoFile("src/features/availability/components/AvailabilityWorkspace.tsx"),
    readGlobalStyles(),
    readRepoFile("src/styles/shared-components.css"),
    readRepoFile("src/features/availability/components/AvailabilityWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
    readRepoFile("src/features/schedule/components/ScheduleManagementPanels.tsx"),
    readRepoFile("src/features/schedule/components/ScheduleDialogs.tsx"),
    readRepoFile("src/features/schedule/components/ScheduleDisplayComponents.tsx"),
    readRepoFile("src/features/schedule/components/MonthlySmartScheduler.tsx"),
    readRepoFile("src/features/schedule/components/MonthlySchedulerPresentation.tsx"),
    readRepoFile("src/features/schedule/components/MonthlySpecialServiceComposer.tsx"),
    readRepoFile("src/features/schedule/components/MonthlyAiUsageAllowanceNote.tsx"),
  ]);

  assert(component.includes('import "./AvailabilityWorkspace.css";'),
    "AvailabilityWorkspace must import its feature-owned stylesheet.");

  for (const selector of [
    ".availability-form-panel",
    ".availability-form",
    ".availability-filter",
    ".availability-row",
    ".availability-status",
    ".availability-mode-switch",
    ".availability-self-name",
  ]) {
    const escaped = selector.split(".").join("\\.");
    const pattern = new RegExp("(^|[\\n}])\\s*" + escaped + "\\s*\\{");
    assert(!pattern.test(globalCss), selector + " must no longer have a bare global rule.");
  }

  assert(availabilityCss.includes(".availability-form-panel{"), "Availability's workspace card styles must live with the component.");
  assert(component.includes('className="people-list"'), "Availability records must continue using the shared people-list primitive.");
  assert(globalCss.includes(':root[data-theme="dark"] .people-list{'), "Availability must receive the shared people-list dark surface.");
  for (const selector of [
    ".bulk-availability-form{", ".bulk-form-grid>label", ".bulk-form-grid input:not([type=checkbox])",
    ".bulk-servant-picker{", ".bulk-weekdays{", ".recurring-rule-panel>p{",
    ".rule-inline{", ".saved-rules-list{", ".saved-rule-row{",
    ".serving-preference-form{", ".preference-weekday-picker", ".preference-service-picker{",
  ]) {
    assert(availabilityCss.includes(selector),
      "AvailabilityWorkspace.css must own its form base style " + selector + ".");
  }
  for (const selector of [
    ".bulk-availability-form{", ".bulk-form-grid{", ".bulk-servant-picker{",
    ".bulk-weekdays{", ".recurring-rule-panel>p{", ".rule-inline{",
    ".saved-rules-list{", ".saved-rule-row{", ".serving-preference-form{",
    ".preference-service-picker{",
  ]) {
    assert(!sharedCss.includes(selector),
      "Shared CSS must not retain Availability-owned selector " + selector + ".");
  }
  assert(component.includes('className="bulk-servant-list"'),
    "Availability must continue rendering its bulk servant list.");
  assert(availabilityCss.includes(".bulk-servant-list{") && availabilityCss.includes(".bulk-servant-list label{"),
    "AvailabilityWorkspace.css must own the bulk servant list base and label styles.");
  assert(!sharedCss.includes(".bulk-servant-list{") && !sharedCss.includes(".bulk-servant-list label{"),
    "The Availability-only bulk servant list must not remain in shared-components.css.");
  assert(scheduleSources.every((source) => !source.includes("bulk-servant-list")),
    "Schedule components must not acquire an accidental dependency on the Availability bulk servant list.");
  assert(!sharedCss.includes(".offline-status-banner"),
    "The app-level offline status banner must not remain in shared CSS.");
  assert(availabilityCss.includes("@media(max-width:1050px)"), "The existing tablet form breakpoint must be preserved.");
  assert(availabilityCss.includes("@media(max-width:760px)"), "The existing mobile form breakpoint must be preserved.");
  assert(availabilityCss.includes("@media(max-width:600px)"), "The existing filter breakpoint must be preserved.");
  assert(availabilityCss.includes("@media(max-width:430px)"), "Availability must retain its compact-phone servant-list layout.");
  assert(availabilityCss.includes(".availability-status.available{color:var(--status-success-text);background:var(--status-success-bg)}"), "Availability must own its theme-aware semantic success status.");
  assert(availabilityCss.includes(':root[data-theme="dark"] .availability-filter .clear-btn'), "Availability must own its dark filter action.");
  assert(availabilityCss.includes(':root[data-theme="dark"] .availability-form input'), "Availability must own its dark form-control styling.");
  assert(availabilityCss.includes(':root[data-theme="dark"] .serving-preference-form'), "Availability must own its dark preference form styling.");
  assert(component.includes('className="bulk-conflict-warning"'), "Availability must render its bulk conflict preview surface.");
  assert(availabilityCss.includes(".bulk-conflict-warning{"), "AvailabilityWorkspace.css must own the bulk conflict preview base style.");
  assert(availabilityCss.includes(':root[data-theme="dark"] .bulk-conflict-warning{'), "AvailabilityWorkspace.css must own the bulk conflict preview dark surface.");
  assert(availabilityCss.includes(':root[data-theme="dark"] .bulk-conflict-warning small{'), "Conflict preview detail text must remain readable in dark mode.");
  assert(!sharedCss.includes(".bulk-conflict-warning"), "Shared CSS must not own Availability's bulk conflict preview.");
  assert(!globalCss.includes(".bulk-conflict-warning"), "Global CSS must not retain Availability's bulk conflict preview.");
  const globalAvailabilityThemeRule = /:root\[data-theme="dark"\][^{]*\.(?:availability[\w-]*|recurring-rule-form|rule-inline|saved-rule-row|bulk-form-grid|bulk-servant-picker|bulk-availability-form|serving-preference-form|preference-weekday-picker|preference-service-picker)[^{]*\{/s;
  assert(!globalAvailabilityThemeRule.test(globalCss), "Global styles must not retain Availability-specific dark-theme selectors.");


});

Deno.test("Availability recurring-form CSS has one responsive rule set", async () => {
  const css = await readRepoFile("src/features/availability/components/AvailabilityWorkspace.css");
  const uniqueRules = [
    ".availability-form-panel .recurring-rule-form > .rule-field-servant,.availability-form-panel .recurring-rule-form > .rule-field-pattern{\n  grid-column: auto !important;\n}",
    ".availability-form-panel .recurring-rule-form > .rule-field-dates{\n  display: grid !important;\n  grid-template-columns: repeat(2, minmax(0, 1fr)) !important;\n  gap: 13px !important;\n}",
    "@media (max-width: 760px) {\n.availability-form-panel .bulk-form-grid.is-person,.availability-form-panel .bulk-form-grid.is-day,.availability-form-panel .recurring-rule-form{\n    grid-template-columns: minmax(0, 1fr) !important;\n  }\n}",
    "@media (max-width: 760px) {\n.availability-form-panel .bulk-form-grid.is-person > *,.availability-form-panel .bulk-form-grid.is-day > *,.availability-form-panel .recurring-rule-form > *{\n    grid-column: 1 / -1 !important;\n  }\n}",
    "@media (max-width: 760px) {\n.availability-form-panel .recurring-rule-form > .rule-field-dates{\n    grid-template-columns: minmax(0, 1fr) !important;\n  }\n}",
  ];

  for (const rule of uniqueRules) {
    assert(css.split(rule).length - 1 === 1,
      "Availability recurring-form rules must be defined once per responsive context.");
  }
  assert(css.includes("@media (max-width: 760px)"),
    "The recurring form must retain its mobile single-column breakpoint.");
  assertBalancedCss(css, "AvailabilityWorkspace.css");
});

Deno.test("Availability deadline form is synchronized and blocks empty or unchanged submissions", async () => {
  const [workspace, actions] = await Promise.all([
    readRepoFile("src/features/availability/components/AvailabilityWorkspace.tsx"),
    readRepoFile("src/features/availability/hooks/useAvailabilityActions.ts"),
  ]);

  assert(workspace.includes("const [deadlineInput,setDeadlineInput]=useState(deadline);"),
    "The deadline input must initialize from the current deadline.");
  assert(workspace.includes("useEffect(()=>{setDeadlineInput(deadline);setDeadlineError(\"\");},[deadline]);"),
    "The deadline input must synchronize and clear stale validation when the asynchronously loaded deadline changes.");
  assert(workspace.includes('noValidate onSubmit={event=>{if(!deadlineInput)') &&
    workspace.includes('setDeadlineError("Choose a submission deadline before saving.")'),
    "An empty deadline submission must show an inline required-field message.");
  assert(workspace.includes('deadlineInput===deadline') &&
    workspace.includes('setDeadlineError("Choose a different deadline to save changes.")'),
    "An unchanged deadline submission must explain why no save is needed.");
  assert(workspace.includes('aria-invalid={!!deadlineError}') &&
    workspace.includes('role="alert">{deadlineError}</p>'),
    "Deadline validation must be associated with the field and announced accessibly.");
  assert(actions.includes('if (!value) {') && actions.includes('if (value === deadline) return;'),
    "The action handler must reject empty deadlines and ignore no-op submissions.");
});
