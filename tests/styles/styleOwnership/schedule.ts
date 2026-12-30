import { assert, assertBalancedCss, readGlobalStyles, readRepoFile } from "./helpers.ts";

async function readScheduleStyles() {
  const [assignmentOverviewCss, workspaceCss, workspaceTabsCss, bulkAssignmentRowActionsCss, churchBulkActionsCss, dailyServiceCardTypographyCss, monthlyChurchDateHeaderCss, myNextServiceCss, personalMyDaysCss, personalMyNextPanelCss, controlsCss, dailyServiceCardsCss, dailyServiceCardCategoriesCss, bulkAssignmentSelectCss, bulkAssignmentCenterCss, generationGuidanceCss, templatePickerCss, templatePickerOptionsCss, newTemplateFormCss, bulkApplyFooterCss, recurringGenerationFooterCss, recurringGenerationPanelCss, dailyOverviewHeaderCss, bulkAssignmentMatrixSizingCss, bulkAssignmentMatrixStickyActionsCss, bulkAssignmentMatrixResponsiveCss, bulkAssignmentGroupResponsiveCss, bulkAssignmentMatrixThemeCss, bulkAssignmentCellThemeCss, swapDialogHeaderCss, swapDialogCss, personalScheduleSummaryCss, personalUpcomingCss, personalUpcomingThemeCss, personalUpcomingAccentsCss, personalUpcomingTypographyCss, templatePickerResponsiveCss, dailyServiceCardsResponsiveCss, dailyServiceRoleTypographyCss, bulkAssignmentFeedbackCss, swapDialogFoundationCss, personalScheduleSummaryResponsiveCss] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleManagementPanels-AssignmentOverview.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-Tabs.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-BulkAssignmentRowActions.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-ChurchBulkActions.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-DailyServiceCardTypography.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-MonthlyChurchDateHeader.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-MyNextServiceCards.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalMyDaysCardResponsive.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalMyNextPanel.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-Controls.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-DailyServiceCards.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-DailyServiceCardCategories.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-BulkAssignmentSelect.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-BulkAssignmentCenter.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-GenerationGuidance.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-TemplatePicker.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-TemplatePickerOptions.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-NewTemplateForm.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-BulkApplyFooter.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-RecurringGenerationFooter.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-RecurringGenerationPanel.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-DailyOverviewHeader.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-BulkAssignmentMatrixSizing.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-BulkAssignmentMatrixStickyActions.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-BulkAssignmentMatrixResponsive.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-BulkAssignmentGroupResponsive.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-BulkAssignmentMatrixTheme.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-BulkAssignmentCellTheme.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-SwapDialogHeader.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-SwapDialog.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalScheduleSummary.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalUpcomingAssignments.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalUpcomingAssignmentsDarkTheme.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalUpcomingAssignmentsAccents.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalUpcomingAssignmentsTypography.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-TemplatePickerResponsive.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-DailyServiceCardsResponsive.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-DailyServiceRoleTypography.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-BulkAssignmentFeedback.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-SwapDialogFoundation.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalScheduleSummaryResponsive.css"),
  ]);
  return controlsCss + "\n" + dailyServiceCardsCss + "\n" + dailyServiceCardCategoriesCss + "\n" + bulkAssignmentSelectCss + "\n" + bulkAssignmentCenterCss + "\n" + generationGuidanceCss + "\n" + templatePickerCss + "\n" + templatePickerOptionsCss + "\n" + newTemplateFormCss + "\n" + bulkApplyFooterCss + "\n" + recurringGenerationFooterCss + "\n" + bulkAssignmentMatrixStickyActionsCss + "\n" + bulkAssignmentMatrixResponsiveCss + "\n" + bulkAssignmentGroupResponsiveCss + "\n" + assignmentOverviewCss + "\n" + personalScheduleSummaryCss + "\n" + personalUpcomingCss + "\n" + workspaceCss + "\n" + recurringGenerationPanelCss + "\n" + dailyServiceCardTypographyCss + "\n" + monthlyChurchDateHeaderCss + "\n" + myNextServiceCss + "\n" + personalMyDaysCss + "\n" + personalMyNextPanelCss + "\n" + personalUpcomingThemeCss + "\n" + personalUpcomingAccentsCss + "\n" + personalUpcomingTypographyCss + "\n" + dailyOverviewHeaderCss + "\n" + bulkAssignmentMatrixSizingCss + "\n" + bulkAssignmentMatrixThemeCss + "\n" + bulkAssignmentCellThemeCss + "\n" + swapDialogHeaderCss + "\n" + swapDialogCss + "\n" + templatePickerResponsiveCss + "\n" + dailyServiceCardsResponsiveCss + "\n" + dailyServiceRoleTypographyCss + "\n" + bulkAssignmentFeedbackCss + "\n" + swapDialogFoundationCss + personalScheduleSummaryResponsiveCss + "\n" + workspaceTabsCss + "\n" + bulkAssignmentRowActionsCss + "\n" + churchBulkActionsCss;
}

Deno.test("Assignment Overview component foundation has dedicated Schedule management stylesheet ownership", async () => {
  const [overviewCss, workspaceCss, scheduleComponent] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleManagementPanels-AssignmentOverview.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
  ]);

  const foundationDeclarations = [
    [".assignment-overview-card{", ".assignment-overview-card{background:#fff;border:1px solid #dfe5f2"],
    [".assignment-overview-heading{", ".assignment-overview-heading{display:flex;align-items:center;justify-content:space-between;gap:14px;margin-bottom:14px"],
    [".assignment-overview-heading h2{", ".assignment-overview-heading h2{font-size:var(--type-panel-title);margin:0 0 4px}"],
    [".assignment-overview-stats{", ".assignment-overview-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px"],
    [".assignment-overview-locations{", ".assignment-overview-locations{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px"],
    [".assignment-overview-ops{", ".assignment-overview-ops{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:12px"],
    [".assignment-overview-alerts{", ".assignment-overview-alerts{display:grid;gap:7px;margin-top:12px"],
    [".assignment-workload-detail{", ".assignment-workload-detail{margin-top:13px;border:1px solid #e7ebf3"],
  ];
  for (const [selector, declaration] of foundationDeclarations) {
    assert(overviewCss.includes(declaration), "Assignment Overview foundation must retain " + selector);
    assert(!workspaceCss.includes(declaration), "Extracted Assignment Overview foundation declaration must not remain in ScheduleWorkspace.css: " + selector);
  }
  assert(overviewCss.includes(':root[data-theme="dark"] .assignment-overview-cover-queue{'), "The extracted foundation must retain its original dark-theme cover-queue treatment.");
  assert(workspaceCss.includes("@media(max-width:760px){.assignment-overview-card{"), "The original responsive refinement must remain in its source cascade position.");
  assert(!workspaceCss.includes(".assignment-overview-heading h2{"), "Assignment Overview heading typography must not be duplicated in the broad workspace stylesheet.");
  assert(workspaceCss.includes(':root[data-theme="dark"] .assignment-overview-card'), "Later Assignment Overview dark-theme overrides must remain in the main stylesheet.");
  assert(
    scheduleComponent.indexOf('import "./ScheduleManagementPanels-AssignmentOverview.css";') < scheduleComponent.indexOf('import "./ScheduleWorkspace.css";'),
    "Assignment Overview foundation must load before the main workspace stylesheet so later responsive and theme overrides retain precedence.",
  );
  assertBalancedCss(overviewCss, "ScheduleManagementPanels-AssignmentOverview.css");
});

Deno.test("Bulk Assignment mobile matrix overflow has a dedicated Schedule stylesheet", async () => {
  const [responsiveCss, workspaceCss, scheduleComponent] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-BulkAssignmentMatrixResponsive.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
  ]);
  assert(responsiveCss.includes("@media (max-width: 760px){.bulk-church-group .bulk-matrix-wrap{"), "Grouped matrix mobile overflow must retain its 760px breakpoint.");
  assert(responsiveCss.includes("max-width: 100% !important;"), "Grouped matrix must fit its mobile container.");
  assert(responsiveCss.includes("overflow-x: auto !important;"), "Grouped matrix must preserve horizontal scrolling on mobile.");
  assert(responsiveCss.includes("-webkit-overflow-scrolling: touch;"), "Grouped matrix must preserve touch scrolling momentum.");
  assert(!workspaceCss.includes("@media (max-width: 760px){.bulk-church-group .bulk-matrix-wrap{"), "The extracted mobile overflow rule must not remain duplicated in ScheduleWorkspace.css.");
  assert(workspaceCss.includes(".bulk-church-group .bulk-matrix{min-width:850px}"), "The more-specific church-group matrix minimum width must remain in the main cascade.");
  const responsiveStylesIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-BulkAssignmentMatrixResponsive.css";');
  const workspaceStylesIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace.css";');
  assert(responsiveStylesIndex >= 0 && workspaceStylesIndex > responsiveStylesIndex, "Mobile overflow must load before the main workspace cascade.");
  assertBalancedCss(responsiveCss, "ScheduleWorkspace-BulkAssignmentMatrixResponsive.css");
});

Deno.test("Bulk Assignment sticky Actions column positioning has a dedicated Schedule stylesheet", async () => {
  const [stickyCss, workspaceCss, scheduleComponent] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-BulkAssignmentMatrixStickyActions.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
  ]);
  assert(stickyCss.includes(".bulk-row-actions{position:sticky;right:0}"), "Bulk row actions must retain sticky positioning.");
  assert(stickyCss.includes(".bulk-matrix th:last-child,.bulk-matrix td:last-child{position:sticky;right:0;z-index:1}"), "The Actions column must remain pinned at the right edge.");
  assert(stickyCss.includes(".bulk-matrix th:last-child{z-index:2}"), "The sticky Actions header must retain its higher stacking order.");
  assert(!workspaceCss.includes(".bulk-row-actions{position:sticky;right:0}"), "Sticky row-action positioning must not remain duplicated in the main stylesheet.");
  assert(!workspaceCss.includes(".bulk-matrix th:last-child,.bulk-matrix td:last-child{position:sticky"), "Sticky cell positioning must not remain duplicated in the main stylesheet.");
  assert(workspaceCss.includes(".bulk-matrix th:last-child,.bulk-matrix td:last-child{background:#fff;box-shadow"), "Light-theme sticky cell surfaces must remain in the main cascade.");
  assert(workspaceCss.includes(':root[data-theme="dark"] .bulk-matrix th:last-child,:root[data-theme="dark"] .bulk-matrix td:last-child{'), "Dark-theme sticky cell surfaces must remain in the main cascade.");
  const stickyStylesIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-BulkAssignmentMatrixStickyActions.css";');
  const workspaceStylesIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace.css";');
  assert(stickyStylesIndex >= 0 && workspaceStylesIndex > stickyStylesIndex, "Sticky positioning must load before the main matrix surface/theme rules.");
  assertBalancedCss(stickyCss, "ScheduleWorkspace-BulkAssignmentMatrixStickyActions.css");
});

Deno.test("Bulk Assignment matrix sizing has a dedicated Schedule stylesheet", async () => {
  const [matrixCss, workspaceCss, scheduleComponent] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-BulkAssignmentMatrixSizing.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
  ]);
  for (const declaration of [
    ".bulk-matrix{min-width:1010px}",
    "table-layout:fixed!important",
    ".bulk-matrix col.bulk-col-select{width:6.5%}",
    ".bulk-matrix col.bulk-col-service{width:12%}",
    ".bulk-matrix col.bulk-col-date{width:10%}",
    ".bulk-matrix col.bulk-col-role{width:17%}",
    ".bulk-matrix col.bulk-col-role:nth-of-type(5){width:18%}",
    ".bulk-matrix col.bulk-col-role:nth-of-type(6){width:18%}",
    ".bulk-matrix col.bulk-col-actions{width:18.5%}",
    "max-width:356px",
    ".bulk-matrix td .bulk-servant-select-display",
  ]) {
    assert(matrixCss.includes(declaration), "Matrix sizing stylesheet must own " + declaration);
  }
  assert(!workspaceCss.includes(".bulk-matrix{min-width:1010px}"), "Matrix minimum width must not remain duplicated.");
  assert(!workspaceCss.includes("table-layout:fixed!important"), "Fixed table layout must not remain duplicated.");
  assert(!workspaceCss.includes(".bulk-matrix col.bulk-col-select{width:5.5%}"), "Matrix column sizing must not remain duplicated.");
  assert(workspaceCss.includes(".bulk-church-group .bulk-matrix{min-width:850px}"), "The more-specific church-group minimum width must remain in the main cascade.");
  assert(workspaceCss.includes(".bulk-matrix th:last-child,.bulk-matrix td:last-child{background:#fff;box-shadow"), "Sticky Actions-column surface colors and shadows must remain in the main stylesheet.");
  assert(!workspaceCss.includes(':root[data-theme="dark"] .bulk-matrix th{'), "Dark-theme matrix heading rules must not remain duplicated in the main stylesheet.");
  const workspaceStylesIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace.css";');
  const matrixStylesIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-BulkAssignmentMatrixSizing.css";');
  assert(workspaceStylesIndex >= 0 && matrixStylesIndex > workspaceStylesIndex, "Matrix sizing must load after the workspace cascade.");
  assertBalancedCss(matrixCss, "ScheduleWorkspace-BulkAssignmentMatrixSizing.css");
});


Deno.test("Bulk Assignment matrix dark-theme headings have a dedicated Schedule stylesheet", async () => {
  const [themeCss, workspaceCss, scheduleComponent] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-BulkAssignmentMatrixTheme.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
  ]);
  const headingRule = ':root[data-theme="dark"] .bulk-matrix th{';
  const lastHeaderRule = ':root[data-theme="dark"] .bulk-matrix th:last-child{';
  assert(themeCss.split(headingRule).length - 1 === 1,
    "The general dark-theme matrix heading rule must be consolidated to one final-value rule.");
  assert(themeCss.split(lastHeaderRule).length - 1 === 1,
    "The sticky Actions heading must keep one higher-specificity surface override.");
  for (const declaration of [
    'background: #293951 !important;',
    'color: #edf3fc !important;',
    'border-color: #4c607d !important;',
    'font-weight: 850 !important;',
  ]) {
    assert(themeCss.includes(declaration), "Dark-theme matrix heading stylesheet must preserve the final computed declaration " + declaration);
  }
  const stickyHeaderStart = themeCss.indexOf(lastHeaderRule);
  const stickyHeaderEnd = themeCss.indexOf("}", stickyHeaderStart);
  const stickyHeaderCss = themeCss.slice(stickyHeaderStart, stickyHeaderEnd + 1);
  for (const declaration of [
    'background: #33445f !important;',
    'color: #f4f7fc !important;',
    'border-color: #5b6d88 !important;',
  ]) {
    assert(stickyHeaderCss.includes(declaration),
      "The sticky Actions heading must preserve its stronger final surface declaration " + declaration);
  }
  assert(!workspaceCss.includes(':root[data-theme="dark"] .bulk-matrix th{'), "Dark-theme matrix heading rules must be owned by the dedicated stylesheet.");
  const workspaceStylesIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace.css";');
  const matrixSizingStylesIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-BulkAssignmentMatrixSizing.css";');
  const matrixThemeStylesIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-BulkAssignmentMatrixTheme.css";');
  assert(workspaceStylesIndex >= 0 && matrixSizingStylesIndex > workspaceStylesIndex && matrixThemeStylesIndex > matrixSizingStylesIndex, "Dark-theme matrix heading overrides must load after workspace and matrix sizing styles.");
  assertBalancedCss(themeCss, "ScheduleWorkspace-BulkAssignmentMatrixTheme.css");
});


Deno.test("Bulk Assignment matrix cell dark theme has a dedicated Schedule stylesheet", async () => {
  const [themeCss, workspaceCss, scheduleComponent] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-BulkAssignmentCellTheme.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
  ]);
  for (const declaration of [
    'background: #111c2e !important;',
    'border-color: #465873 !important;',
    'color: #f0f4fb !important;',
  ]) {
    assert(themeCss.includes(declaration), "Bulk Assignment cell theme stylesheet must preserve " + declaration);
  }
  assert(themeCss.includes(':root[data-theme="dark"] .bulk-assignment-cell > select{'),
    "The native matrix selector must retain its dark-theme surface and text treatment.");
  assert(!workspaceCss.includes(':root[data-theme="dark"] .bulk-assignment-cell > select{'),
    "Bulk Assignment cell dark-theme styling must not remain in ScheduleWorkspace.css.");
  assert(workspaceCss.includes(".bulk-assignment-cell > select{"),
    "Base selector sizing remains in the shared Schedule cascade.");
  assert(workspaceCss.includes("@media (max-width: 760px){.bulk-assignment-cell > select{"),
    "Responsive selector sizing remains in the shared Schedule cascade.");
  const workspaceIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace.css";');
  const matrixThemeIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-BulkAssignmentMatrixTheme.css";');
  const cellThemeIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-BulkAssignmentCellTheme.css";');
  const feedbackIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-BulkAssignmentFeedback.css";');
  assert(workspaceIndex >= 0 && matrixThemeIndex > workspaceIndex && cellThemeIndex > matrixThemeIndex && feedbackIndex > cellThemeIndex,
    "Bulk Assignment cell theme must load after the workspace and matrix theme, before feedback refinements.");
  assertBalancedCss(themeCss, "ScheduleWorkspace-BulkAssignmentCellTheme.css");
});


Deno.test("Swap dialog header layout has a dedicated Schedule stylesheet", async () => {
  const [dialogCss, workspaceCss, scheduleComponent] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-SwapDialogHeader.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
  ]);
  for (const selector of [
    ".swap-modal .modal-head{",
    ".swap-modal .modal-head > div{",
    ".swap-modal .modal-head > button{",
    "@media (max-width: 760px){.swap-modal .modal-head{",
  ]) {
    assert(dialogCss.includes(selector), "Swap dialog header stylesheet must own " + selector);
  }
  assert(!workspaceCss.includes("/* The swap dialog's close control belongs in the header's top-right corner. */"), "The extracted dialog header block must not remain in the main stylesheet.");
  const workspaceStylesIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace.css";');
  const themeStylesIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-BulkAssignmentMatrixTheme.css";');
  const dialogStylesIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-SwapDialogHeader.css";');
  assert(workspaceStylesIndex >= 0 && themeStylesIndex > workspaceStylesIndex && dialogStylesIndex > themeStylesIndex, "Swap dialog header styles must load after the workspace and matrix theme styles.");
  assertBalancedCss(dialogCss, "ScheduleWorkspace-SwapDialogHeader.css");
});

Deno.test("Obsolete Daily Overview table styles are removed after the card migration", async () => {
  const [workspaceCss, scheduleComponent, displayComponents] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
    readRepoFile("src/features/schedule/components/ScheduleDisplayComponents.tsx"),
  ]);
  for (const selector of [
    ".daily-service-table",
    ".daily-service-table-head",
    ".daily-service-row",
    ".daily-service-identity",
    ".daily-assignee-cell",
    ".daily-location-name",
    ".daily-role-cells",
  ]) {
    assert(!workspaceCss.includes(selector), "Obsolete Daily Overview table selector must be removed: " + selector);
  }
  for (const stylesheet of [
    "ScheduleWorkspace-DailyOverviewCellPresentation.css",
    "ScheduleWorkspace-DailyOverviewRoleGrid.css",
    "ScheduleWorkspace-DailyOverviewRoleCellTypography.css",
  ]) {
    assert(!scheduleComponent.includes(stylesheet), "Obsolete Daily Overview stylesheet import must be removed: " + stylesheet);
  }
  assert(displayComponents.includes('className="daily-service-cards"'), "The active Daily Overview card layout must remain in place.");
  assert(displayComponents.includes("daily-service-role-grid"), "The active Daily Overview role grid must remain in place.");
});

Deno.test("Daily Overview mobile header styles are isolated after the workspace cascade", async () => {
  const [headerCss, workspaceCss, scheduleComponent] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-DailyOverviewHeader.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
  ]);
  assert(headerCss.includes("@media (max-width: 760px)"), "Daily Overview header must retain its 760px mobile breakpoint.");
  assert(headerCss.includes(".daily-date-compact{"), "Compact mobile date presentation must be owned by the dedicated stylesheet.");
  assert(headerCss.includes(".daily-head-right .coverage-pill{"), "Coverage indicator sizing must remain with the mobile header layout.");
  assert(!workspaceCss.includes("The mobile daily overview date stays on one clear line beside its coverage pill."), "The extracted header block must not remain duplicated in ScheduleWorkspace.css.");
  assert(
    scheduleComponent.indexOf('import "./ScheduleWorkspace.css";') < scheduleComponent.indexOf('import "./ScheduleWorkspace-DailyOverviewHeader.css";'),
    "Daily Overview header refinements must load after the main workspace stylesheet to preserve cascade order.",
  );
  assertBalancedCss(headerCss, "ScheduleWorkspace-DailyOverviewHeader.css");
});

Deno.test("Legacy Daily Overview grid selectors are removed while active card presentation remains", async () => {
  const [workspaceCss, displayComponents, managementPanels] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleDisplayComponents.tsx"),
    readRepoFile("src/features/schedule/components/ScheduleManagementPanels.tsx"),
  ]);
  for (const obsoleteClass of [
    "daily-locations", "generate-controls", "daily-services", "daily-service-top",
    "daily-roles", "role-missing", "schedule-list-heading", "schedule-grid",
    "daily-role-row", "schedule-location-groups", "schedule-location-group",
    "workload-preview", "workload-copy", "schedule-overview-shortcuts",
    "church-schedule-groups", "church-schedule-group", "church-schedule-heading",
    "daily-date-divider", "daily-service",
  ]) {
    const selector = new RegExp("(^|[^A-Za-z0-9_-])\." + obsoleteClass + "(?![A-Za-z0-9_-])");
    assert(!selector.test(workspaceCss), "Obsolete Daily Overview selector must be removed: ." + obsoleteClass);
  }
  assert(displayComponents.includes('className="daily-card"'), "The active Daily Overview disclosure card must remain.");
  assert(displayComponents.includes('className="daily-head"'), "The active Daily Overview header must remain.");
  assert(displayComponents.includes('className="daily-date type-heading"'), "The active Daily Overview date label must remain.");
  assert(displayComponents.includes("daily-service-card category-"), "The active category-aware service cards must remain.");
  assert(displayComponents.includes("daily-service-role-grid"), "The active service role grid must remain.");
  assert(displayComponents.includes('className="schedule-card"'), "The individual schedule card presentation must remain.");
  assert(displayComponents.includes("role-box"), "The individual schedule role presentation must remain.");
  assert(managementPanels.includes('className="workload-status"'), "The active workload status message must remain.");
  assert(workspaceCss.includes(':root[data-theme="dark"] .daily-head'), "The active Daily Overview header must retain its dark-theme treatment.");
  assert(workspaceCss.includes(':root[data-theme="dark"] .role-box'), "The active schedule role boxes must retain their dark-theme treatment.");
  assertBalancedCss(workspaceCss, "ScheduleWorkspace.css");
});

Deno.test("Schedule owns its layout, responsive presentation and dark-mode overrides", async () => {
  const [globalCss, scheduleCss] = await Promise.all([
    readGlobalStyles(),
    readScheduleStyles(),
  ]);

  for (const selector of [
    ".schedule-card",
    ".daily-overview",
    ".daily-card",
    ".assignment-overview-card",
    ".bulk-assignment-center",
    ".template-picker",
    ".my-upcoming-panel",
    ".swap-modal",
    ".filters",
    ".collapsible-panel",
  ]) {
    const escaped = selector.split(".").join("\.");
    const pattern = new RegExp("(^|[\\n}])\\s*" + escaped + "\\s*\{");
    assert(!pattern.test(globalCss), selector + " base presentation must be owned by ScheduleWorkspace.css.");
  }
  assert(!globalCss.includes(".filters"), "Global styles must not retain Schedule-owned filter selectors.");
  assert(!globalCss.includes(".collapsible-panel"), "Global styles must not retain Schedule-owned disclosure selectors.");
  assert(!globalCss.includes(".toolbar.serving-toolbar .toolbar-actions"), "Global styles must not retain Schedule-only toolbar sizing.");
  assert(scheduleCss.includes(".toolbar.serving-toolbar .toolbar-actions"), "ScheduleWorkspace.css must own tablet toolbar action sizing.");

  assert(scheduleCss.includes(".filters{display:grid;"), "Schedule filter grid styles must live with the Schedule feature.");
  assert(scheduleCss.includes("@media(max-width:760px){.filters{grid-template-columns:repeat(2,minmax(0,1fr));}"), "Schedule tablet filter layout must remain feature-owned.");
  assert(scheduleCss.includes("@media(max-width:520px){.filters{grid-template-columns:minmax(0,1fr);"), "Schedule narrow-phone filter layout must remain feature-owned.");
  assert(scheduleCss.includes(':root[data-theme="dark"] .filters label{'), "Schedule filter labels must retain dark-mode contrast in the feature stylesheet.");
  assert(scheduleCss.includes(".collapsible-panel>summary{"), "Schedule disclosure summary styling must remain feature-owned.");
  assert(scheduleCss.includes(".assignment-overview-card{"), "Assignment Overview styles must remain Schedule-feature-owned through the dedicated management stylesheet.");
  assert(scheduleCss.includes(".bulk-assignment-center{"), "Bulk assignment styles must live with the Schedule feature.");
  assert(scheduleCss.includes(".generate-panel{"), "Recurring generation panel styles must remain Schedule-owned through their dedicated stylesheet.");
  assert(scheduleCss.includes(".daily-service-card.category-vss{"), "Daily service category variants must remain Schedule-owned.");
  assert(scheduleCss.includes(":root[data-theme=\"dark\"] .daily-service-card.category-aog{"), "Daily service category variants must retain dark-theme styling.");
  assert(scheduleCss.includes(".service-category-label{"), "Daily service category labels must remain Schedule-owned.");
  assert(scheduleCss.includes(".bulk-servant-select-wrap{"), "The custom bulk servant selector wrapper must remain Schedule-owned.");
  assert(scheduleCss.includes(".bulk-servant-select-display{"), "The visible selected-value layer must remain Schedule-owned.");
  assert(scheduleCss.includes(".bulk-apply-footer{"), "ScheduleWorkspace.css must own the bulk action footer base layout.");
  assert(scheduleCss.includes("@media(max-width:700px)"), "ScheduleWorkspace.css must own the bulk action footer mobile layout.");
  assert(scheduleCss.includes("@media (min-width: 701px)"), "ScheduleWorkspace.css must own the desktop generation guidance layout.");
  assert(scheduleCss.includes(".template-picker-head > .clear-btn{"), "ScheduleWorkspace.css must own the desktop template action controls.");
  for (const selector of [".bulk-apply-footer", ".generate-note", ".template-picker-head"]) {
    assert(!globalCss.includes(selector), "Global styles must not retain Schedule-owned selector " + selector + ".");
  }
  assert(scheduleCss.includes("@media(min-width:761px) and (max-width:1100px)"), "The active desktop/tablet Schedule breakpoint must be preserved.");
  assert(scheduleCss.includes("@media(max-width:760px)"), "The existing mobile Schedule breakpoint must be preserved.");
  assert(scheduleCss.includes("@media(max-width:430px)"), "The existing compact-phone Schedule breakpoint must be preserved.");
  assert(scheduleCss.includes(':root[data-theme="dark"] .calendar-switch'), "Schedule must own its calendar grouping switch dark-mode surface.");
  assert(scheduleCss.includes(':root[data-theme="dark"] .calendar-switch button.selected'), "Schedule must own its selected calendar switch dark-mode state.");
  assert(scheduleCss.includes(':root[data-theme="dark"] .calendar-switch span'), "Schedule must own its calendar switch label contrast.");
  assert(!globalCss.includes(".calendar-switch"), "Global styles must not retain Schedule calendar switch selectors.");

  assert(scheduleCss.includes(':root[data-theme="dark"] .schedule-workspace-tabs'), "Schedule tabs must own their dark-mode presentation.");
  assert(!globalCss.includes(".church-schedule-heading{"), "Global styles must not retain the Schedule church heading base selector.");
  assert(!globalCss.includes(".church-schedule-group{"), "Global styles must not retain the Schedule church group base selector.");
  assert(scheduleCss.includes(':root[data-theme="dark"] .role-box'), "Schedule role boxes must use feature-owned dark styling.");
  const hasGlobalScheduleDailyThemeRule = globalCss.split("{").some(rule => {
    const selector = rule.slice(rule.lastIndexOf("}") + 1);
    return selector.includes(':root[data-theme="dark"]') && [
      ".daily-", ".schedule-card", ".schedule-location-group", ".church-schedule-",
      ".role-box", ".role-missing", ".coverage-pill", ".service-title",
    ].some(target => selector.includes(target));
  });
  assert(!hasGlobalScheduleDailyThemeRule, "Global styles must not retain Schedule daily-overview dark selectors.");
  assert(scheduleCss.includes(':root[data-theme="dark"] .bulk-assignment-center'), "Schedule bulk assignment must own its dark-mode presentation.");
  assert(scheduleCss.includes(':root[data-theme="dark"] .assignment-overview-card'), "Schedule assignment overview cards must own their dark-mode presentation.");
  assert(scheduleCss.includes(':root[data-theme="dark"] .my-upcoming-item'), "Personal upcoming schedule cards must own their dark-mode presentation.");
  const scheduleAssignmentTargets = [
    ".schedule-workspace-tabs", ".church-bulk-actions", ".assignment-overview",
    ".assignment-workload-detail", ".bulk-assignment", ".bulk-church-group",
    ".bulk-copy", ".bulk-preview", ".bulk-matrix", ".workload-", ".generate-",
    ".template-", ".swap-source", ".my-upcoming", ".my-days-card", ".my-next-",
    ".my-schedule-summary", ".calendar-workspace-heading",
  ];
  const hasGlobalScheduleAssignmentThemeRule = globalCss.split("{").some(rule => {
    const selector = rule.slice(rule.lastIndexOf("}") + 1);
    const themed = selector.includes(':root[data-theme="dark"]') || selector.includes('.app-shell[data-theme="dark"]');
    return themed && scheduleAssignmentTargets.some(target => selector.includes(target));
  });
  assert(!hasGlobalScheduleAssignmentThemeRule, "Global styles must not retain Schedule assignment-management dark selectors.");
});

Deno.test("Schedule owns its remaining dark-theme and responsive presentation rules", async () => {
  const [globalCss, scheduleCss, sharedCss, darkThemeCss] = await Promise.all([
    readGlobalStyles(),
    readScheduleStyles(),
    readRepoFile("src/styles/shared-components.css"),
    readRepoFile("src/styles/dark-theme.css"),
  ]);
  const globalRules = globalCss.replace(/\/\*[\s\S]*?\*\//g, "");
  const darkThemeRules = darkThemeCss.replace(/\/\*[\s\S]*?\*\//g, "");
  const ownedSelectors = [
    ':root[data-theme="dark"] .schedule-workspace-panel',
    ':root[data-theme="dark"] .assignment-workspace-heading h2',
    ':root[data-theme="dark"] .assignment-workspace-heading .subtle',
    ':root[data-theme="dark"] .calendar-period',
    ':root[data-theme="dark"] .filter-panel-collapsible > .filter-title',
    ':root[data-theme="dark"] .assignment-coverage-pill',
    ':root[data-theme="dark"] .bulk-selected-count',
    ':root[data-theme="dark"] .schedule-error',
    ':root[data-theme="dark"] .assignment-field-feedback.blocked',
    ':root[data-theme="dark"] .assignment-field-feedback.warning',
    ':root[data-theme="dark"] .assignment-field-feedback.clear',
    ':root[data-theme="dark"] .role-assignment-field',
    '.daily-card > .daily-head',
    '.bulk-group-selection-actions .link-btn',
    '.bulk-church-group > summary',
    ':root[data-theme="dark"] .bulk-apply-footer',
    ':root[data-theme="dark"] .new-template-form',
    ':root[data-theme="dark"] .new-template-form input',
    ':root[data-theme="dark"] .new-template-form select',
    ':root[data-theme="dark"] .new-template-help',
    ':root[data-theme="dark"] .control-center-alert',
    ':root[data-theme="dark"] .location-text',
    ':root[data-theme="dark"] .time-text',
    ':root[data-theme="dark"] .date-text',
    ':root[data-theme="dark"] .collapsible-panel>summary',
    ':root[data-theme="dark"] .collapsible-panel>summary b',
    ':root[data-theme="dark"] .collapsible-panel>summary small',
  ];
  for (const selector of ownedSelectors) {
    const ownerCss = scheduleCss;
    assert(ownerCss.includes(selector), "The dedicated Schedule stylesheet must own " + selector);
    assert(!globalRules.includes(selector), "Global dark-theme CSS must not retain Schedule-owned selector " + selector);
  }

  assert(!scheduleCss.includes(".bulk-servant-list"), "Schedule must not retain unrendered Availability bulk servant list rules.");
  assert(!sharedCss.includes(".bulk-servant-list"), "Shared CSS must not retain Availability-only bulk servant list rules.");
  assert(!darkThemeRules.includes(".bulk-servant-list"), "The global dark-theme module must not own Schedule's bulk servant layout.");

  assert(globalRules.includes(':root[data-theme="dark"] .message-banner'),
    "Shared message-banner dark presentation must remain global.");
  assert(scheduleCss.includes(':root[data-theme="dark"] .bulk-row-action'),
    "Bulk Assignment row-action dark presentation must remain in its Schedule-owned stylesheet.");
  assert(!darkThemeRules.includes(".bulk-row-action"),
    "The Schedule-only row-action dark theme must not remain in the global dark-theme module.");
  assert(scheduleCss.includes("@media (max-width: 760px)"), "Schedule mobile overrides must retain the 760px breakpoint.");
  assertBalancedCss(scheduleCss, "ScheduleWorkspace.css");
  assertBalancedCss(globalCss, "src/styles/dark-theme.css");
});

Deno.test("Recurring-generation desktop guidance has a dedicated Schedule stylesheet", async () => {
  const [guidanceCss, workspaceCss] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-GenerationGuidance.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
  ]);
  assert(guidanceCss.includes("@media (min-width: 701px)"), "Generation guidance desktop layout must retain its original breakpoint.");
  assert(guidanceCss.includes(".generate-note{"), "The generation guidance container layout must be owned by its dedicated stylesheet.");
  assert(guidanceCss.includes(".generate-note-title{"), "The guidance title must span both desktop columns.");
  assert(guidanceCss.includes(".generate-note p{"), "Guidance paragraphs must retain their compact desktop grid layout.");
  assert(!workspaceCss.includes("/* Requested desktop-only recurring generation guidance layout."), "The extracted desktop guidance block must not remain duplicated in ScheduleWorkspace.css.");
  assertBalancedCss(guidanceCss, "ScheduleWorkspace-GenerationGuidance.css");
});

Deno.test("Bulk assignment apply footer has a dedicated Schedule stylesheet", async () => {
  const [footerCss, workspaceCss] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-BulkApplyFooter.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
  ]);
  assert(footerCss.includes(".bulk-apply-footer{"), "Bulk apply footer base layout must live in its dedicated stylesheet.");
  assert(footerCss.includes("@media(max-width:700px)"), "Bulk apply footer mobile stacking must stay with its foundation.");
  assert(footerCss.includes(".bulk-apply-footer .btn{width:100%}"), "Mobile apply action must remain full-width.");
  assert(!workspaceCss.includes(".bulk-apply-footer{display:flex;"), "Extracted footer foundation must not remain duplicated in ScheduleWorkspace.css.");
  assert(workspaceCss.includes(':root[data-theme="dark"] .bulk-apply-footer{'), "The later dark-theme footer refinement must remain in the main stylesheet.");
  assertBalancedCss(footerCss, "ScheduleWorkspace-BulkApplyFooter.css");
});

Deno.test("Recurring-generation footer foundation has a dedicated Schedule stylesheet", async () => {
  const [footerCss, workspaceCss, scheduleComponent] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-RecurringGenerationFooter.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
  ]);
  assert(footerCss.includes(".generate-footer{display:flex;align-items:end;"), "Recurring-generation footer base layout must live in its dedicated stylesheet.");
  assert(footerCss.includes(".generate-footer label{display:grid;"), "Recurring-generation footer field labels must live with the footer foundation.");
  assert(footerCss.includes(".generate-footer input,.generate-footer select{min-height:39px;"), "Recurring-generation footer controls must retain their foundational control styling.");
  assert(footerCss.includes("@media(max-width:700px)"), "Recurring-generation footer mobile stacking must stay with its foundation.");
  assert(footerCss.includes(".generate-footer label,.generate-footer input,.generate-footer select,.generate-footer button{width:100%}"), "Mobile generation footer controls must remain full-width.");
  assert(!workspaceCss.includes(".generate-footer{display:flex;align-items:end;"), "Extracted footer foundation must not remain duplicated in ScheduleWorkspace.css.");
  assert(!workspaceCss.includes(".generate-footer label{display:grid;gap:5px;"), "Extracted footer label foundation must not remain duplicated in ScheduleWorkspace.css.");
  assert(!workspaceCss.includes("@media(max-width:700px){.template-options{grid-template-columns:1fr}.generate-footer"), "Extracted footer mobile rules must not remain in the main stylesheet.");
  assert(workspaceCss.includes(".generate-footer{gap:13px 14px;margin-top:17px;padding:2px 0 5px}"), "Later generation footer spacing refinements must remain in the main cascade.");
  assert(workspaceCss.includes(':root[data-theme="dark"] .generate-footer input'), "Later dark-theme generation footer control refinements must remain in the main cascade.");
  const footerIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-RecurringGenerationFooter.css";');
  const workspaceIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace.css";');
  assert(footerIndex >= 0 && workspaceIndex > footerIndex, "Generation footer foundation must load immediately before the main Schedule cascade.");
  assertBalancedCss(footerCss, "ScheduleWorkspace-RecurringGenerationFooter.css");
});

Deno.test("Template picker responsive and theme refinements have a dedicated Schedule stylesheet", async () => {
  const [templateCss, responsiveCss, workspaceCss, scheduleComponent] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-TemplatePicker.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-TemplatePickerResponsive.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
  ]);
  assert(templateCss.includes("@media (min-width: 761px)"), "Template picker desktop toolbar must retain its original breakpoint.");
  for (const selector of [
    ".template-picker-head{",
    ".template-picker-head > b{",
    ".template-picker-head > span{",
    ".template-picker-head > .clear-btn{",
    ".template-picker-head > .template-add-btn{",
  ]) {
    assert(templateCss.includes(selector), "Template picker desktop stylesheet must own " + selector);
  }
  assert(responsiveCss.includes("@media(max-width:520px)"), "Template picker must retain its narrow-phone refinement.");
  assert(responsiveCss.includes("@media(max-width:760px)"), "Template picker must retain its 760px responsive layouts.");
  assert(responsiveCss.includes(".template-picker-head > .clear-btn:hover:not(:disabled)"), "Template picker clear action must retain its hover treatment.");
  assert(responsiveCss.includes(".template-picker-head > .clear-btn:disabled"), "Template picker clear action must retain its disabled treatment.");
  assert(responsiveCss.includes(':root[data-theme="dark"] .template-picker-head > .clear-btn:hover:not(:disabled)'), "Dark-theme clear action hover treatment must remain available.");
  assert(responsiveCss.includes(':root[data-theme="dark"] .template-picker-head>span'), "Dark-theme selected-count chip must remain readable.");
  assert(!workspaceCss.includes("/* Desktop: make the template heading and its actions read as one toolbar. */"), "The extracted desktop toolbar block must not remain duplicated in ScheduleWorkspace.css.");
  assert(!workspaceCss.includes("/* Mobile template controls: centered, full-width actions and readable helper copy. */"), "The extracted responsive heading rules must not remain duplicated in ScheduleWorkspace.css.");
  assert(!workspaceCss.includes("/* Template selection actions must look like the rest of the dark secondary controls. */"), "The extracted dark clear-action states must not remain duplicated in ScheduleWorkspace.css.");
  assert(!workspaceCss.includes("/* Final mobile layout: keep the two selection actions side by side,"), "The final mobile layout must not remain duplicated in ScheduleWorkspace.css.");
  assert(scheduleComponent.indexOf('import "./ScheduleWorkspace.css";') < scheduleComponent.indexOf('import "./ScheduleWorkspace-TemplatePickerResponsive.css";'), "Template picker responsive refinements must load after the main Schedule stylesheet to preserve cascade precedence.");
  assertBalancedCss(templateCss, "ScheduleWorkspace-TemplatePicker.css");
  assertBalancedCss(responsiveCss, "ScheduleWorkspace-TemplatePickerResponsive.css");
});

Deno.test("Recurring template selection list and removal controls have a dedicated Schedule stylesheet", async () => {
  const [optionsCss, workspaceCss, scheduleComponent, managementPanels] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-TemplatePickerOptions.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
    readRepoFile("src/features/schedule/components/ScheduleManagementPanels.tsx"),
  ]);
  for (const selector of [
    ".template-location{",
    ".template-location> b{",
    ".template-options{",
    ".template-options label{",
    ".template-options input{",
    ".template-options span{",
    ".template-option-row{",
    ".template-option-row>label{",
    ".template-delete-btn{",
    ".template-delete-btn:hover{",
  ]) {
    assert(optionsCss.includes(selector), "Template selection stylesheet must own " + selector);
  }
  for (const declaration of [
    ".template-location{border-top:1px solid var(--line);padding-top:10px;margin-top:10px}",
    ".template-location> b{font-size:12px}",
    ".template-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px 14px;margin-top:8px}",
    ".template-options label{display:flex;align-items:center;gap:8px;font-size:11px;color:var(--ink);min-width:0}",
    ".template-options input{width:15px;height:15px;accent-color:#5145e5;flex:0 0 auto}",
    ".template-options span{overflow-wrap:anywhere}",
    ".template-option-row{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0}",
    ".template-option-row>label{flex:1;min-width:0}",
    ".template-delete-btn{flex:0 0 auto;display:grid;place-items:center;width:30px;height:30px;border:1px solid var(--status-danger-bg);border-radius:8px;background:#fff7f7;color:#be123c;cursor:pointer}",
    ".template-delete-btn:hover{background:#ffe4e6}",
  ]) {
    assert(!workspaceCss.includes(declaration), "Extracted template selection declaration must not remain in ScheduleWorkspace.css: " + declaration);
  }
  assert(workspaceCss.includes(':root[data-theme="dark"] .template-delete-btn{'), "The existing dark-theme delete-action override must remain in the main theme cascade.");
  assert(workspaceCss.includes(".template-location{padding-top:13px;margin-top:13px}"), "Later template location spacing refinement must retain its original position in the main cascade.");
  assert(workspaceCss.includes(".template-options{row-gap:10px;column-gap:18px;padding:10px 2px 2px}"), "Later template options spacing refinement must remain in the main cascade.");
  assert(workspaceCss.includes("@media(max-width:700px){.template-options{grid-template-columns:1fr}"), "The 700px single-column template layout must retain its original breakpoint.");
  assert(workspaceCss.includes(".template-options{grid-template-columns:1fr;gap:7px}"), "The narrow template options layout must remain in the main responsive cascade.");
  assert(workspaceCss.includes(".template-options{grid-template-columns:minmax(0,1fr)}"), "The later 760px template options sizing override must remain in the main cascade.");
  assert(workspaceCss.includes(".template-location{border-left:3px solid var(--church-band,#64748b);padding-left:11px}"), "Template location groups must retain their church identity accent.");
  assert(workspaceCss.includes(':root[data-theme="dark"] .template-location{border-left-color:var(--church-band,#64748b)}'), "Template location church accents must retain their dark-theme border override.");
  assert(managementPanels.includes('className="template-location"') && managementPanels.includes('className="template-options"') && managementPanels.includes('className="template-option-row"') && managementPanels.includes('className="template-delete-btn"'), "The recurring-template management panel must retain the matching selection-list DOM structure.");
  const toolbarIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-TemplatePicker.css";');
  const optionsIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-TemplatePickerOptions.css";');
  const workspaceIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace.css";');
  const responsiveIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-TemplatePickerResponsive.css";');
  assert(toolbarIndex >= 0 && optionsIndex > toolbarIndex && workspaceIndex > optionsIndex && responsiveIndex > workspaceIndex, "Template selection foundation must load after the desktop toolbar but before the main cascade and late responsive refinements.");
  assertBalancedCss(optionsCss, "ScheduleWorkspace-TemplatePickerOptions.css");
});

Deno.test("Recurring service-template creation form has a dedicated Schedule stylesheet", async () => {
  const [formCss, controlsCss, workspaceCss, managementPanels, scheduleComponent] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-NewTemplateForm.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-NewTemplateFormControls.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleManagementPanels.tsx"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
  ]);
  for (const declaration of [
    ".new-template-form{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));",
    ".new-template-form label{display:grid;",
    ".new-template-form input,.new-template-form select{width:100%;",
    ".new-template-form button{min-height:39px;",
    "@media(max-width:800px){.new-template-form{grid-template-columns:repeat(2,minmax(0,1fr))}}",
    "@media(max-width:520px){.new-template-form{grid-template-columns:1fr}.new-template-form button{width:100%}}",
  ]) {
    assert(formCss.includes(declaration), "New template form stylesheet must own " + declaration);
    assert(!workspaceCss.includes(declaration), "Extracted new template form foundation must not remain in ScheduleWorkspace.css: " + declaration);
  }
  assert(formCss.includes(".new-template-help{grid-column:1/-1;"), "The extracted form stylesheet must own the helper copy base layout.");
  assert(managementPanels.includes('className="new-template-form"') && managementPanels.includes('className="new-template-help"'), "The recurring-template panel must retain its matching form and helper DOM.");
  for (const declaration of [
    ".new-template-form input:not([type=\"checkbox\"]),",
    ".new-template-form select {",
    ".new-template-form label {",
    ".new-template-form input:not([type=\"checkbox\"]):focus",
    ".new-template-form .schedule-error",
    ".new-template-form>button{display:flex",
    ".new-template-help{grid-column:1/-1;text-align:center}",
    ':root[data-theme="dark"] .new-template-form input:not([type="checkbox"])',
    ':root[data-theme="dark"] .new-template-form input:not([type="checkbox"]):focus',
  ]) {
    assert(controlsCss.includes(declaration), "New template form controls stylesheet must own " + declaration);
    assert(!workspaceCss.includes(declaration), "Extracted new template form control rule must not remain in ScheduleWorkspace.css: " + declaration);
  }
  assert(workspaceCss.includes(':root[data-theme="dark"] .new-template-form{'), "The form container's dark-theme surface remains in the main Schedule cascade.");
  const optionsIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-TemplatePickerOptions.css";');
  const formIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-NewTemplateForm.css";');
  const workspaceIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace.css";');
  const controlsIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-NewTemplateFormControls.css";');
  assert(optionsIndex >= 0 && formIndex > optionsIndex && workspaceIndex > formIndex && controlsIndex > workspaceIndex, "New template form control refinements must load after the main Schedule cascade to preserve precedence.");
  assertBalancedCss(controlsCss, "ScheduleWorkspace-NewTemplateFormControls.css");
});

Deno.test("Recurring-generation panel layout and theme have a dedicated Schedule stylesheet", async () => {
  const [panelCss, workspaceCss, scheduleComponent] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-RecurringGenerationPanel.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
  ]);
  for (const selector of [".generate-panel{", ".generate-panel-summary{", ".generate-panel-content{", ".generate-note{", ".generate-note-title{"]) {
    assert(panelCss.includes(selector), "Recurring-generation panel stylesheet must own " + selector);
  }
  assert(!workspaceCss.includes(".generate-panel{margin-top:23px"), "The recurring-generation panel base shell must not remain in ScheduleWorkspace.css.");
  assert(!workspaceCss.includes(".generate-panel-summary{display:flex"), "The recurring-generation panel disclosure layout must not remain in ScheduleWorkspace.css.");
  assert(!workspaceCss.includes(".generate-note{display:grid"), "The recurring-generation guidance presentation must not remain in ScheduleWorkspace.css.");
  assert(workspaceCss.includes(".assignment-tools-manual .generate-panel{margin:0}"), "The manual-assignment container-specific panel spacing override must remain in the main Schedule cascade.");
  assert(panelCss.includes("@media(max-width:760px)"), "Recurring-generation panel must retain its mobile layout breakpoint.");
  assert(panelCss.includes(':root[data-theme="dark"] .generate-panel'), "Recurring-generation panel must retain its dark-theme surface.");
  assert(panelCss.includes(':root[data-theme="dark"] .generate-panel .generate-note p span'), "Generation guidance must retain semantic dark-theme contrast.");
  const workspaceIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace.css";');
  const panelIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-RecurringGenerationPanel.css";');
  assert(workspaceIndex >= 0 && panelIndex > workspaceIndex, "Recurring-generation panel refinements must load after the main Schedule cascade.");
  assertBalancedCss(panelCss, "ScheduleWorkspace-RecurringGenerationPanel.css");
});

Deno.test("Schedule recurring-generation guidance retains readable semantic contrast", async () => {
  const scheduleCss = await readScheduleStyles();
  assert(scheduleCss.includes(':root[data-theme="dark"] .generate-panel .generate-note-title'), "Schedule must explicitly style the generation guidance title in dark mode.");
  assert(scheduleCss.includes("color: var(--text-primary) !important;"), "The generation guidance title must use the dark theme's primary text token.");
  assert(scheduleCss.includes(':root[data-theme="dark"] .generate-panel .generate-note p span'), "Generation guidance descriptions must use a dark-theme secondary text rule.");
});

Deno.test("Schedule owns the card actions rendered by ScheduleDisplayComponents", async () => {
  const [component, scheduleCss, sharedCss, darkCss] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleDisplayComponents.tsx"),
    readScheduleStyles(),
    readRepoFile("src/styles/shared-components.css"),
    readRepoFile("src/styles/dark-theme.css"),
  ]);

  assert(component.includes('className="card-actions"'),
    "ScheduleDisplayComponents must keep rendering the administrator card actions.");
  assert(scheduleCss.includes(".card-actions{display:flex;justify-content:flex-end;gap:7px;"),
    "ScheduleWorkspace.css must own the card action base layout.");
  assert(scheduleCss.includes(':root[data-theme="dark"] .card-actions{'),
    "ScheduleWorkspace.css must own the card action dark divider.");
  assert(!sharedCss.includes(".card-actions{"),
    "The Schedule-only card action base must not remain in shared-components.css.");
  assert(!darkCss.includes(".card-actions"),
    "The Schedule-only card action dark override must not remain in dark-theme.css.");
  assertBalancedCss(scheduleCss, "ScheduleWorkspace.css");
});

Deno.test("Daily service category foundation has a dedicated Schedule stylesheet", async () => {
  const [categoryCss, workspaceCss] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-DailyServiceCardCategories.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
  ]);
  assert(categoryCss.includes(".daily-service-card.category-vss{"), "VSS category card styling must live in the category stylesheet.");
  assert(categoryCss.includes(".daily-service-card.category-regular{"), "Regular category card styling must live in the category stylesheet.");
  assert(categoryCss.includes(".daily-service-card.category-aog{"), "AOG category card styling must live in the category stylesheet.");
  assert(categoryCss.includes(":root[data-theme=\"dark\"] .daily-service-card.category-aog{"), "Category dark-theme styling must live in the category stylesheet.");
  assert(categoryCss.includes(".service-category-label{"), "Service category label foundation must live in the category stylesheet.");
  assert(!workspaceCss.includes("/* At-a-glance service category colors: stronger contrast, consistent across themes. */"), "The extracted category foundation must not remain duplicated in ScheduleWorkspace.css.");
  assert(workspaceCss.includes(".daily-service-card.category-special .service-category-label{"), "Later special-service category refinements must retain their original cascade position.");
  assertBalancedCss(categoryCss, "ScheduleWorkspace-DailyServiceCardCategories.css");
});

Deno.test("Bulk Assignment Center foundation has a dedicated Schedule stylesheet", async () => {
  const [bulkCss, workspaceCss, matrixSizingCss] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-BulkAssignmentCenter.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-BulkAssignmentMatrixSizing.css"),
  ]);
  for (const selector of [".bulk-assignment-center{", ".bulk-assignment-heading,", ".bulk-copy-panel{", ".bulk-copy-controls{", ".bulk-matrix-toolbar{", ".bulk-matrix-wrap{", ".bulk-matrix{", ".bulk-preview-panel{"]) {
    assert(bulkCss.includes(selector), "Bulk Assignment Center foundation must own " + selector);
  }
  assert(bulkCss.includes("@media(max-width:700px)"), "Bulk Assignment Center mobile foundation must be extracted with its base styles.");
  assert(!workspaceCss.includes("/* Bulk Assignment Center */"), "The extracted foundational block must not remain duplicated in ScheduleWorkspace.css.");
  assert(workspaceCss.includes(':root[data-theme="dark"] .bulk-assignment-center'), "Later dark-theme refinements must remain in their original ScheduleWorkspace.css cascade position.");
  assert(matrixSizingCss.includes(".bulk-matrix{min-width:1010px}"), "Bulk matrix minimum width must be owned by its dedicated sizing stylesheet.");
  assertBalancedCss(bulkCss, "ScheduleWorkspace-BulkAssignmentCenter.css");
});


Deno.test("Grouped swap dialog polish has a dedicated Schedule stylesheet", async () => {
  const [swapCss, workspaceCss, scheduleComponent] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-SwapDialog.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
  ]);
  for (const selector of [
    ".swap-modal .swap-flow-fields{",
    ".swap-modal .swap-source{",
    ".swap-modal .swap-exchange-preview{",
    ".swap-modal .swap-validation-message{",
    ':root[data-theme="dark"] .swap-modal .swap-source,',
  ]) {
    assert(swapCss.includes(selector), "Swap dialog stylesheet must own " + selector);
  }
  assert(swapCss.includes("@media(max-width:600px)"), "Swap destination fields must retain their single-column mobile layout.");
  assert(swapCss.includes("@media(max-width:520px)"), "Swap exchange preview must retain its compact-phone layout.");
  assert(!workspaceCss.includes("/* Direct swap flow: make the destination hierarchy explicit and responsive. */"), "Extracted swap dialog polish must not remain duplicated in ScheduleWorkspace.css.");
  const headerStylesIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-SwapDialogHeader.css";');
  const swapStylesIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-SwapDialog.css";');
  assert(headerStylesIndex >= 0 && swapStylesIndex > headerStylesIndex, "Swap dialog polish must load after its extracted header styles.");
  assertBalancedCss(swapCss, "ScheduleWorkspace-SwapDialog.css");
});



Deno.test("Personal schedule summary shell and My Next panel presentation have dedicated Schedule stylesheets", async () => {
  const [summaryCss, panelCss, workspaceCss, summaryThemeCss, scheduleComponent, displayComponent] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalScheduleSummary.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalMyNextPanel.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalScheduleSummaryTheme.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
    readRepoFile("src/features/schedule/components/ScheduleDisplayComponents.tsx"),
  ]);
  for (const selector of [
    ".my-schedule-summary{",
    ".my-days-card,.my-next-card{",
    ".my-schedule-label{",
    ".my-days-card strong{",
  ]) {
    assert(summaryCss.includes(selector), "Personal summary shell stylesheet must own " + selector);
  }
  for (const selector of [".my-next-heading{", ".my-next-date{", ".my-next-detail{", ".my-next-empty{"]) {
    assert(panelCss.includes(selector), "Personal My Next panel stylesheet must own " + selector);
    assert(!summaryCss.includes(selector), "My Next panel presentation must not remain in the summary foundation: " + selector);
  }
  assert(summaryCss.includes("@media (max-width: 760px)") && summaryCss.includes("grid-template-columns: minmax(0, 1fr)"), "Personal summary must retain its responsive single-column layout.");
  assert(!workspaceCss.includes("/* Simple servant-facing personal schedule summary */"), "The extracted personal summary foundation must not remain duplicated in ScheduleWorkspace.css.");
  assert(summaryThemeCss.includes(':root[data-theme="dark"] .my-next-card') && summaryThemeCss.includes(':root[data-theme="dark"] .my-days-card'), "Personal Schedule dark-theme surfaces must remain in their dedicated theme owner.");
  assert(displayComponent.includes('className="my-schedule-summary"') && displayComponent.includes('className="my-days-card"') && displayComponent.includes('className="my-next-card"'), "Schedule display components must continue to render the personal summary structure.");
  const summaryStylesIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-PersonalScheduleSummary.css";');
  const workspaceStylesIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace.css";');
  const panelStylesIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-PersonalMyNextPanel.css";');
  assert(summaryStylesIndex >= 0 && workspaceStylesIndex > summaryStylesIndex && panelStylesIndex > workspaceStylesIndex, "Personal summary shell must load before the workspace cascade, and My Next panel presentation after it.");
  assertBalancedCss(summaryCss, "ScheduleWorkspace-PersonalScheduleSummary.css");
  assertBalancedCss(panelCss, "ScheduleWorkspace-PersonalMyNextPanel.css");
});


Deno.test("Personal upcoming assignments foundation has a dedicated Schedule stylesheet", async () => {
  const [upcomingCss, workspaceCss, upcomingThemeCss, scheduleComponent, displayComponent, upcomingAccentsCss] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalUpcomingAssignments.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalUpcomingAssignmentsDarkTheme.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
    readRepoFile("src/features/schedule/components/ScheduleDisplayComponents.tsx"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalUpcomingAssignmentsAccents.css"),
  ]);
  for (const selector of [
    ".my-upcoming-panel{",
    ".my-upcoming-panel-head{",
    ".my-upcoming-location{",
    ".my-upcoming-list{",
    ".my-upcoming-item{",
    ".my-upcoming-info{",
    ".my-upcoming-actions{",
    ".my-upcoming-empty{",
  ]) {
    assert(upcomingCss.includes(selector), "Personal upcoming assignments stylesheet must own " + selector);
  }
  assert(upcomingCss.includes("@media(max-width:720px){.my-upcoming-item"), "Upcoming assignment cards must retain their stacked mobile layout.");
  assert(!workspaceCss.includes(".my-upcoming-panel{background:#fff;border:1px solid var(--line);border-radius:15px;padding:16px 18px;margin:14px 0;box-shadow:var(--shadow)}"), "The extracted upcoming panel base declaration must not remain duplicated; later mobile refinements remain intentionally.");
  assert(!workspaceCss.includes(".my-upcoming-item{display:flex;justify-content:space-between;align-items:center;gap:14px;padding:12px;border:1px solid var(--line);border-radius:11px;background:#fbfcff}"), "The extracted upcoming item foundation must not remain duplicated.");
  assert(upcomingThemeCss.includes(':root[data-theme="dark"] .my-upcoming-panel'), "Dark-theme upcoming panel overrides must live in the dedicated theme stylesheet.");
  assert(upcomingAccentsCss.includes(".my-upcoming-item.category-vss"), "Later category-specific upcoming assignment refinements must live in the dedicated accents stylesheet.");
  assert(displayComponent.includes('className="my-upcoming-panel"') && displayComponent.includes("my-upcoming-item category-"), "Schedule display components must continue rendering the upcoming assignments structure.");
  const summaryStylesIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-PersonalScheduleSummary.css";');
  const upcomingStylesIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-PersonalUpcomingAssignments.css";');
  const workspaceStylesIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace.css";');
  const upcomingThemeIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-PersonalUpcomingAssignmentsDarkTheme.css";');
  assert(summaryStylesIndex >= 0 && upcomingStylesIndex > summaryStylesIndex && workspaceStylesIndex > upcomingStylesIndex && upcomingThemeIndex > workspaceStylesIndex, "Upcoming theme overrides must load immediately after the main workspace cascade.");
  assertBalancedCss(upcomingCss, "ScheduleWorkspace-PersonalUpcomingAssignments.css");
});



Deno.test("Personal upcoming assignment category and church-accent refinements have a dedicated Schedule stylesheet", async () => {
  const [accentsCss, upcomingTypographyCss, workspaceCss, upcomingThemeCss, scheduleComponent] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalUpcomingAssignmentsAccents.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalUpcomingAssignmentsTypography.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalUpcomingAssignmentsDarkTheme.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
  ]);
  for (const selector of [
    ".my-upcoming-location{border-left:4px solid var(--church-band",
    ".my-upcoming-location h4{display:flex;",
    ".my-upcoming-location h4:before{content:",
    ".my-upcoming-item{border-left:4px solid var(--church-band",
    ':root[data-theme="dark"] .my-upcoming-location h4{',
    ':root[data-theme="dark"] .my-upcoming-item{background:color-mix',
    ".my-upcoming-item.category-vss{box-shadow:",
    ".my-upcoming-item.category-regular{box-shadow:",
    ".my-upcoming-item.category-aog{box-shadow:",
    ".my-upcoming-item.category-vss{background:#e4f1fa}",
    ".my-upcoming-item.category-regular{background:#e4f2e9}",
    ".my-upcoming-item.category-aog{background:#f0e7f7}",
    ':root[data-theme="dark"] .my-upcoming-item.category-vss{background:#203b52',
    ':root[data-theme="dark"] .my-upcoming-item.category-regular{background:#214536',
    ':root[data-theme="dark"] .my-upcoming-item.category-aog{background:#3b2d4d',
    ".my-upcoming-item.category-special{background:#fff1cd",
    ".my-upcoming-item.category-special .my-upcoming-info b{color:#704b08}",
    ':root[data-theme="dark"] .my-upcoming-item.category-special{background:#493a20',
    ':root[data-theme="dark"] .my-upcoming-item.category-special .my-upcoming-info b{color:#ffedbd}',
    ':root[data-theme="dark"] .my-upcoming-location{border-left:5px',
    ':root[data-theme="dark"] .my-upcoming-item{border-left:5px',
    ".my-upcoming-item.category-vss{--assignment-accent:#287fb8",
    ".my-upcoming-item.category-aog{--assignment-accent:#8062c7",
    ".my-upcoming-item.category-regular{--assignment-accent:#39865d",
    ".my-upcoming-item.category-special{--assignment-accent:#c18a24",
    ':root[data-theme="dark"] .my-upcoming-item.category-vss{background:color-mix',
    ':root[data-theme="dark"] .my-upcoming-item.category-aog{background:color-mix',
    ':root[data-theme="dark"] .my-upcoming-item.category-regular{background:color-mix',
    ':root[data-theme="dark"] .my-upcoming-item.category-special{background:#493a20',
  ]) {
    assert(accentsCss.includes(selector), "Upcoming assignment accents stylesheet must own " + selector);
  }
  assert(!workspaceCss.includes(".my-upcoming-location{border-left:4px solid var(--church-band,#64748b);padding-left:12px}"), "The extracted church-accent location rail must not remain in the main stylesheet.");
  assert(!workspaceCss.includes(".my-upcoming-item.category-vss{--assignment-accent:#287fb8"), "The extracted VSS accent rule must not remain in the main stylesheet.");
  assert(!workspaceCss.includes(':root[data-theme="dark"] .my-upcoming-item.category-vss{background:color-mix'), "The extracted dark VSS category treatment must not remain in the main stylesheet.");
  assert(upcomingThemeCss.includes(':root[data-theme="dark"] .my-upcoming-panel'), "Generic upcoming panel dark-theme surface styling must live in the dedicated theme stylesheet.");
  assert(upcomingTypographyCss.includes(".my-upcoming-info b{"), "Upcoming assignment typography refinements must live in their dedicated stylesheet.");
  const baseStylesIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-PersonalUpcomingAssignments.css";');
  const workspaceStylesIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace.css";');
  const themeStylesIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-PersonalUpcomingAssignmentsDarkTheme.css";');
  const accentsStylesIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-PersonalUpcomingAssignmentsAccents.css";');
  assert(baseStylesIndex >= 0 && workspaceStylesIndex > baseStylesIndex && accentsStylesIndex > themeStylesIndex, "Upcoming theme overrides must load before category accent refinements.");
  assertBalancedCss(accentsCss, "ScheduleWorkspace-PersonalUpcomingAssignmentsAccents.css");
});


Deno.test("Personal upcoming assignment typography and responsive refinements have a dedicated Schedule stylesheet", async () => {
  const [typographyCss, workspaceCss, upcomingThemeCss, scheduleComponent] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalUpcomingAssignmentsTypography.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalUpcomingAssignmentsDarkTheme.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
  ]);
  for (const selector of [
    ".my-upcoming-info b{",
    ".my-upcoming-info span,",
    "@media(max-width:520px){",
    ".my-upcoming-panel{padding:17px!important}",
    ".my-upcoming-panel-head{gap:8px}",
    ".my-upcoming-location{margin-top:16px}",
    ".my-upcoming-item{gap:11px;padding:14px!important}",
    ".my-upcoming-actions .btn{min-height:40px",
  ]) {
    assert(typographyCss.includes(selector), "Upcoming assignment typography stylesheet must own " + selector);
  }
  assert(typographyCss.includes(".my-upcoming-info b{\n  font-size:17px;\n  line-height:1.35;\n}"),
    "The canonical desktop upcoming-assignment name typography must remain 17px with its original line height.");
  assert(!typographyCss.includes("font-size:16px;\n  line-height:1.35;") &&
    !typographyCss.includes("@media(max-width:520px){\n  .my-upcoming-info b{font-size:15px}\n}"),
    "Superseded 16px desktop and 15px narrow-screen name rules must not return.");
  assert(typographyCss.includes("@media(max-width:520px){\n  .my-upcoming-info b{font-size:16px}\n}"),
    "The canonical 16px narrow-screen name size must remain active.");
  assert(!workspaceCss.includes(".my-upcoming-info b{"), "Desktop upcoming assignment typography must not remain in the main stylesheet.");
  assert(!workspaceCss.includes(".my-upcoming-panel{padding:17px!important}"), "Upcoming panel mobile refinements must not remain in the main stylesheet.");
  assert(!workspaceCss.includes(".my-upcoming-actions .btn{min-height:40px"), "Upcoming action-button mobile refinements must not remain in the main stylesheet.");
  assert(upcomingThemeCss.includes(':root[data-theme="dark"] .my-upcoming-panel'), "Generic dark-theme panel surfaces must live in the dedicated theme stylesheet.");
  const accentsIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-PersonalUpcomingAssignmentsAccents.css";');
  const typographyIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-PersonalUpcomingAssignmentsTypography.css";');
  const laterWorkspaceIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-DailyOverviewHeader.css";');
  assert(accentsIndex >= 0 && typographyIndex > accentsIndex && laterWorkspaceIndex > typographyIndex, "Personal upcoming typography must load after its foundation/accent refinements and before unrelated later Schedule styles.");
  assertBalancedCss(typographyCss, "ScheduleWorkspace-PersonalUpcomingAssignmentsTypography.css");
});


Deno.test("Personal upcoming assignment dark-theme surface overrides have a dedicated stylesheet", async () => {
  const [themeCss, workspaceCss, scheduleComponent] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalUpcomingAssignmentsDarkTheme.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
  ]);
  for (const selector of [
    ':root[data-theme="dark"] .my-upcoming-panel',
    ':root[data-theme="dark"] .my-upcoming-item',
    ':root[data-theme="dark"] .my-upcoming-info b',
    ':root[data-theme="dark"] .my-upcoming-location h4',
  ]) {
    assert(themeCss.includes(selector), "Upcoming assignment dark-theme stylesheet must own " + selector);
  }
  assert(!workspaceCss.includes(':root[data-theme="dark"] .my-upcoming-panel'), "Upcoming dark-theme panel surfaces must not remain in the shared workspace stylesheet.");
  assert(!workspaceCss.includes(':root[data-theme="dark"] .my-upcoming-item'), "Upcoming dark-theme card surfaces must not remain in the shared workspace stylesheet.");
  assert(themeCss.split(':root[data-theme="dark"] .my-upcoming-panel').length - 1 === 1 &&
    themeCss.split(':root[data-theme="dark"] .my-upcoming-item').length - 1 === 1,
    "Upcoming panel and item dark surfaces must each have one canonical rule.");
  assert(themeCss.includes("background: var(--surface);") &&
    themeCss.includes("border-color: var(--border-subtle);") &&
    themeCss.includes("color: var(--text-primary);") &&
    themeCss.includes("box-shadow: var(--shadow-card);"),
    "The canonical upcoming-item rule must preserve its final surface, text, and shadow.");
  const workspaceIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace.css";');
  const themeIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-PersonalUpcomingAssignmentsDarkTheme.css";');
  const accentsIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-PersonalUpcomingAssignmentsAccents.css";');
  assert(workspaceIndex >= 0 && themeIndex > workspaceIndex && accentsIndex > themeIndex, "Upcoming dark-theme overrides must load after workspace rules and before category accent refinements.");
  assertBalancedCss(themeCss, "ScheduleWorkspace-PersonalUpcomingAssignmentsDarkTheme.css");
});


Deno.test("My next serving service cards have a dedicated Schedule stylesheet", async () => {
  const [serviceCss, workspaceCss, scheduleComponent, displayComponent] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-MyNextServiceCards.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
    readRepoFile("src/features/schedule/components/ScheduleDisplayComponents.tsx"),
  ]);
  for (const selector of [
    ".my-next-day-group{",
    ".my-next-service{",
    ".my-next-service.category-vss{",
    ".my-next-service.category-aog{",
    ".my-next-service.category-regular{",
    ".my-next-service.category-special{",
    ':root[data-theme="dark"] .my-next-service{',
    "@media(max-width:520px){",
    "@media (max-width: 760px) {",
    "font-size:20px!important",
  ]) {
    assert(serviceCss.includes(selector), "My next service stylesheet must own " + selector);
  }
  assert(!workspaceCss.includes(".my-next-service"), "My next service card rules must not remain in the shared workspace stylesheet.");
  assert(!workspaceCss.includes(".my-next-day-group"), "My next day grouping rules must not remain in the shared workspace stylesheet.");
  assert(displayComponent.includes('className="my-next-day-group"') && displayComponent.includes("my-next-service category-"), "Schedule display must continue rendering the My Next service card structure.");
  const workspaceIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace.css";');
  const serviceIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-MyNextServiceCards.css";');
  assert(workspaceIndex >= 0 && serviceIndex > workspaceIndex, "My Next service card refinements must load after the shared Schedule workspace cascade.");
  assert(serviceCss.indexOf("font-size:13px") < serviceCss.indexOf("font-size:16px") && serviceCss.indexOf("font-size:16px") < serviceCss.indexOf("font-size:17px") && serviceCss.indexOf("font-size:17px") < serviceCss.indexOf("font-size:20px!important"), "Original service title typography override order must be preserved.");
  assertBalancedCss(serviceCss, "ScheduleWorkspace-MyNextServiceCards.css");
});


Deno.test("Personal My Days summary-card layout and responsive typography have a dedicated stylesheet", async () => {
  const [myDaysCss, workspaceCss, summaryThemeCss, summaryCss, scheduleComponent] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalMyDaysCardResponsive.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalScheduleSummaryTheme.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalScheduleSummary.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
  ]);
  for (const selector of [
    ".my-days-card{display:grid;grid-template-columns:1fr",
    ".my-days-card strong{margin:0;font-size:34px",
    ".my-days-card small{line-height:1.45}",
    "@media(max-width:600px){",
    ".my-days-card{padding:18px!important;gap:5px!important;min-height:132px}",
    ".my-days-card strong{font-size:48px!important",
    ".my-days-card small{font-size:14px!important",
    ':root[data-theme="dark"] .my-days-card small{',
    ':root[data-theme="dark"] .my-days-card strong{',
  ]) {
    assert(myDaysCss.includes(selector), "My Days stylesheet must own " + selector);
  }
  assert(summaryCss.includes("@media(max-width:600px){.my-schedule-summary{grid-template-columns:1fr}.my-days-card{align-items:center}}"),
    "The Personal Schedule summary must retain its single-column mobile layout and vertical card alignment.");
  assert(!summaryCss.includes("grid-template-columns:auto 1fr") &&
    !summaryCss.includes(".my-schedule-label{grid-column:1/-1}") &&
    !summaryCss.includes(".my-days-card strong{grid-row:2/4;font-size:30px}"),
    "The superseded My Days two-column, label-span, and number-positioning rules must not remain in the summary foundation.");
  assert(myDaysCss.split("grid-template-columns:1fr").length - 1 === 1,
    "The one-column My Days grid must be defined once in its base rule, not repeated in the mobile override.");
  assert(!myDaysCss.includes(".my-days-card strong{grid-row:auto;font-size:30px}"),
    "The superseded 30px mobile number size must not compete with the later 48px important value.");
  assert(myDaysCss.includes("font-size: var(--type-schedule-metric-prominent)") && !myDaysCss.includes("48px"),
    "The shared metric token must be authoritative across viewports.");
  assert(!workspaceCss.includes(".my-days-card{display:grid;grid-template-columns:1fr"), "My Days layout refinements must not remain in ScheduleWorkspace.css.");
  assert(!workspaceCss.includes(".my-days-card strong{font-size:48px!important"), "My Days mobile number typography must not remain in ScheduleWorkspace.css.");
  assert(summaryThemeCss.includes(':root[data-theme="dark"] .my-days-card'), "My Days dark surface ownership remains in the Personal Schedule theme stylesheet.");
  const workspaceIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace.css";');
  const nextServiceIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-MyNextServiceCards.css";');
  const myDaysIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-PersonalMyDaysCardResponsive.css";');
  const upcomingThemeIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-PersonalUpcomingAssignmentsDarkTheme.css";');
  assert(workspaceIndex >= 0 && nextServiceIndex > workspaceIndex && myDaysIndex > nextServiceIndex && upcomingThemeIndex > myDaysIndex, "My Days presentation must load after the workspace and My Next service styles, before upcoming-assignment theme refinements.");
  assertBalancedCss(myDaysCss, "ScheduleWorkspace-PersonalMyDaysCardResponsive.css");
});


Deno.test("Personal My Next panel hierarchy and church identity rail have a dedicated stylesheet", async () => {
  const [panelCss, workspaceCss, summaryCss, summaryThemeCss, scheduleComponent] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalMyNextPanel.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalScheduleSummary.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalScheduleSummaryTheme.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
  ]);
  for (const selector of [
    ".my-next-heading{",
    ".my-next-date{",
    ".my-next-detail{",
    ".my-next-detail > .church-identity-label{",
    ".my-next-empty{",
    ':root[data-theme="dark"] .my-next-heading',
    ':root[data-theme="dark"] .my-next-card .my-next-date',
    ".my-next-card { border-top: 4px solid var(--church-band, var(--border-strong)); }",
    "@media(max-width:600px){",
    ".my-next-heading { font-size: var(--type-panel-title); ",
  ]) {
    assert(panelCss.includes(selector), "My Next panel stylesheet must own " + selector);
  }
  assert(!panelCss.includes(".my-next-card{border-top-width:5px}"),
    "The My Next church rail width must be defined in the single canonical border declaration.");
  for (const selector of [".my-next-heading{", ".my-next-date{", ".my-next-detail{", ".my-next-empty{"]) {
    assert(!workspaceCss.includes(selector), "My Next panel selector must not remain in ScheduleWorkspace.css: " + selector);
    assert(!summaryCss.includes(selector), "My Next panel selector must not remain in PersonalScheduleSummary.css: " + selector);
  }
  assert(summaryThemeCss.includes(':root[data-theme="dark"] .my-next-card'), "My Next light/dark surface ownership remains in the Personal Schedule theme stylesheet.");
  assert(summaryCss.includes(".my-days-card,") && summaryCss.includes("background: var(--surface)") && summaryCss.includes("border-radius: var(--radius-panel)"), "The shared summary-card shell remains in PersonalScheduleSummary.css.");
  const workspaceIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace.css";');
  const serviceIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-MyNextServiceCards.css";');
  const daysIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-PersonalMyDaysCardResponsive.css";');
  const panelIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-PersonalMyNextPanel.css";');
  const upcomingThemeIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-PersonalUpcomingAssignmentsDarkTheme.css";');
  assert(workspaceIndex >= 0 && serviceIndex > workspaceIndex && daysIndex > serviceIndex && panelIndex > daysIndex && upcomingThemeIndex > panelIndex, "My Next panel styles must load after the shared Schedule and card styles, before upcoming-assignment theme refinements.");
  assertBalancedCss(panelCss, "ScheduleWorkspace-PersonalMyNextPanel.css");
});


Deno.test("Daily Service card responsive layout has a dedicated Schedule stylesheet", async () => {
  const [responsiveCss, workspaceCss, scheduleComponent] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-DailyServiceCardsResponsive.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
  ]);
  assert(responsiveCss.includes("@media(max-width:520px){\n  .daily-service-cards{grid-template-columns:minmax(0,1fr)}\n}"),
    "Daily Service cards must retain their single-column layout at the 520px breakpoint.");
  assert(responsiveCss.includes("@media(max-width:600px){\n  .daily-service-card{padding:14px!important}\n}"),
    "Daily Service cards must retain the effective mobile card padding.");
  assert(!workspaceCss.includes(".daily-service-cards{grid-template-columns:minmax(0,1fr)}"),
    "The responsive Daily Service card grid must not remain in the main workspace stylesheet.");
  assert(!workspaceCss.includes(".daily-service-card{padding:11px}"),
    "The superseded 520px card padding must not remain as an ineffective override.");
  assert(!workspaceCss.includes(".daily-service-card{padding:14px!important}"),
    "The effective responsive card shell padding must not remain in the main workspace stylesheet.");
  assert(!workspaceCss.includes(".daily-service-role"),
    "Daily Service role typography must be owned by its dedicated stylesheet.");
  const workspaceIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace.css";');
  const responsiveIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-DailyServiceCardsResponsive.css";');
  assert(workspaceIndex >= 0 && responsiveIndex > workspaceIndex && responsiveIndex > scheduleComponent.indexOf('import "./ScheduleWorkspace-TemplatePickerResponsive.css";'),
    "Daily Service card responsive refinements must load after the complete Schedule cascade.");
  assertBalancedCss(responsiveCss, "ScheduleWorkspace-DailyServiceCardsResponsive.css");
});

Deno.test("Daily service-card heading typography uses the shared Schedule type scale", async () => {
  const [typographyCss, workspaceCss, foundationCss, scheduleComponent, tokens] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-DailyServiceCardTypography.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-DailyServiceCards.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
    readRepoFile("src/styles/tokens.css"),
  ]);
  for (const selector of [
    ".daily-service-card-heading>div>b{",
    ".daily-service-card-heading>div>span{",
    ".daily-service-card-heading>small{font-size:var(--type-micro)}",
    ":root[data-theme=\"dark\"] .daily-service-card-heading>div>b{",
    ".daily-service-card.category-vss .daily-service-card-heading>div>b",
    ".daily-service-card.category-regular .daily-service-card-heading>div>span",
    "@media(max-width:600px){",
  ]) {
    assert(typographyCss.includes(selector), "Daily service-card typography stylesheet must own " + selector);
  }
  assert(typographyCss.includes("font-size:var(--type-card-title)"), "Daily service card titles must use the shared card-title token.");
  assert(typographyCss.includes("font-size:var(--type-card-title-compact)"), "Daily service card titles must use the compact card-title token on phones.");
  assert(tokens.includes("--type-card-title: 18px") && tokens.includes("--type-card-title-compact: 16px"), "The shared card-title type scale must be defined.");
  assert(!typographyCss.includes("font-size:16px!important") && !typographyCss.includes("font-size:18px!important"), "Daily service card typography must not keep competing legacy font-size overrides.");
  assert(!workspaceCss.includes("daily-service-card-heading"), "Daily service-card heading typography must not remain in ScheduleWorkspace.css.");
  assert(foundationCss.includes(".daily-service-card-heading>div>b{font-size:13px"), "The base Daily Service card foundation remains in its existing stylesheet.");
  const workspaceIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace.css";');
  const typographyIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-DailyServiceCardTypography.css";');
  const nextServiceIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-MyNextServiceCards.css";');
  assert(workspaceIndex >= 0 && typographyIndex > workspaceIndex && nextServiceIndex > typographyIndex, "Daily service-card typography must load after the main Schedule cascade and before unrelated personal card styles.");
  assertBalancedCss(typographyCss, "ScheduleWorkspace-DailyServiceCardTypography.css");
});

Deno.test("Monthly church date headers have a dedicated presentation stylesheet", async () => {
  const [headerCss, workspaceCss, scheduleComponent] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-MonthlyChurchDateHeader.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
  ]);
  for (const selector of [
    ".monthly-church-date>h4{",
    ".monthly-church-date>h4 span{",
    ':root[data-theme="dark"] .monthly-church-date>h4{',
    ':root[data-theme="dark"] .monthly-church-date>h4 span{',
    "background:#eef0ff!important",
    "background:linear-gradient(105deg,#34365f 0%,#293b55 100%)!important",
    "color:#f4d58a!important",
    "color:#cbd8eb!important",
    "@media(max-width:600px){",
  ]) {
    assert(headerCss.includes(selector), "Monthly church date header stylesheet must own " + selector);
  }
  assert(!workspaceCss.includes(".monthly-church-date>h4"), "Monthly church date header presentation must not remain in ScheduleWorkspace.css.");
  assert(workspaceCss.includes(".monthly-church-date{display:grid"), "The monthly date-group container remains in the shared workspace owner.");
  assert(workspaceCss.includes(".daily-card>.daily-head{"), "Daily calendar headers remain in the shared calendar cascade.");
  const workspaceIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace.css";');
  const dailyTypographyIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-DailyServiceCardTypography.css";');
  const monthlyHeaderIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-MonthlyChurchDateHeader.css";');
  const nextServiceIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-MyNextServiceCards.css";');
  assert(workspaceIndex >= 0 && dailyTypographyIndex > workspaceIndex && monthlyHeaderIndex > dailyTypographyIndex && nextServiceIndex > monthlyHeaderIndex, "Monthly church date header styles must load after the main Schedule and Daily Service heading cascade, before unrelated personal styles.");
  assertBalancedCss(headerCss, "ScheduleWorkspace-MonthlyChurchDateHeader.css");
});


Deno.test("Bulk Assignment feedback presentation has a dedicated Schedule stylesheet", async () => {
  const [feedbackCss, workspaceCss, matrixSizingCss, cellThemeCss, scheduleComponent] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-BulkAssignmentFeedback.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-BulkAssignmentMatrixSizing.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-BulkAssignmentCellTheme.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
  ]);
  for (const selector of [
    ".bulk-assignment-cell{",
    ".assignment-field-feedback{",
    ".assignment-field-feedback.blocked{",
    ".assignment-field-feedback.warning{",
    ".assignment-field-feedback.clear{",
    ".assignment-field-feedback svg{",
    ".role-assignment-field > .assignment-field-feedback{",
    ':root[data-theme="dark"] .assignment-field-feedback.blocked',
    ':root[data-theme="dark"] .assignment-field-feedback.warning',
    ':root[data-theme="dark"] .assignment-field-feedback.clear',
  ]) {
    assert(feedbackCss.includes(selector), "Bulk Assignment feedback stylesheet must own " + selector);
  }
  assert(!workspaceCss.includes(".assignment-field-feedback"), "Feedback presentation and theme rules must not remain in ScheduleWorkspace.css.");
  assert(!workspaceCss.includes(".bulk-assignment-cell{display: grid;"), "Feedback-cell layout must not remain in ScheduleWorkspace.css.");
  assert(workspaceCss.includes(".bulk-assignment-cell > select{"), "Selector sizing remains in the main Schedule cascade.");
  assert(!workspaceCss.includes(':root[data-theme="dark"] .bulk-assignment-cell > select{'), "Dark selector-control styling must not remain in the shared workspace stylesheet.");
  assert(cellThemeCss.includes(':root[data-theme="dark"] .bulk-assignment-cell > select{'), "Dark selector-control styling belongs to the dedicated cell theme stylesheet.");
  const workspaceIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace.css";');
  const matrixSizingIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-BulkAssignmentMatrixSizing.css";');
  const feedbackIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-BulkAssignmentFeedback.css";');
  assert(workspaceIndex >= 0 && matrixSizingIndex > workspaceIndex && feedbackIndex > matrixSizingIndex, "Bulk Assignment feedback must load after the main Schedule and matrix sizing cascades.");
  assert(matrixSizingCss.includes(".bulk-matrix td .bulk-assignment-cell{"), "Matrix-specific cell width ownership remains in the matrix sizing stylesheet.");
  assert(matrixSizingCss.includes(".bulk-matrix td .bulk-assignment-cell>.assignment-field-feedback{"), "Matrix-specific feedback width constraints remain in the matrix sizing stylesheet.");
  assert(feedbackCss.indexOf("flex: 0 0 12px") < feedbackCss.indexOf("flex:0 0 10px!important"), "The original feedback icon refinement order must be preserved.");
  assert(feedbackCss.indexOf("width:fit-content;") < feedbackCss.indexOf("width:fit-content!important"), "The final warning-chip width override must retain its original precedence.");
  assertBalancedCss(feedbackCss, "ScheduleWorkspace-BulkAssignmentFeedback.css");
});


Deno.test("Swap dialog shell and form controls have a dedicated Schedule stylesheet", async () => {
  const [foundationCss, workspaceCss, dialogHeaderCss, dialogContentCss, scheduleComponent] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-SwapDialogFoundation.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-SwapDialogHeader.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-SwapDialog.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
  ]);
  for (const selector of [
    ".swap-modal{width:min(560px,calc(100vw - 28px));display:grid;gap:14px}",
    ".swap-modal label{display:grid;gap:6px;font-size:12px;font-weight:700;color:var(--ink)}",
    ".swap-modal select,.swap-modal textarea{",
    ".swap-modal textarea{min-height:78px;resize:vertical}",
    "@media(max-width:540px){.swap-modal .modal-actions button{flex:1}}",
  ]) assert(foundationCss.includes(selector), "Swap dialog foundation stylesheet must own " + selector);
  assert(!workspaceCss.includes(".swap-modal{width:min(560px"), "Swap dialog shell must not remain in ScheduleWorkspace.css.");
  assert(!workspaceCss.includes(".swap-modal label{"), "Swap dialog form labels must not remain in ScheduleWorkspace.css.");
  assert(!workspaceCss.includes(".swap-modal select,.swap-modal textarea{"), "Swap dialog controls must not remain in ScheduleWorkspace.css.");
  assert(workspaceCss.includes(".swap-source{display:grid;gap:5px;"), "Shared swap-source presentation remains in the main Schedule cascade.");
  assert(dialogHeaderCss.includes(".swap-modal .modal-head{"), "Dialog header ownership remains in its dedicated stylesheet.");
  assert(dialogContentCss.includes(".swap-modal .swap-flow-fields{"), "Dialog content and validation ownership remains in its dedicated stylesheet.");
  const workspaceIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace.css";');
  const foundationIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-SwapDialogFoundation.css";');
  const headerIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-SwapDialogHeader.css";');
  const contentIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-SwapDialog.css";');
  assert(workspaceIndex >= 0 && foundationIndex > workspaceIndex && headerIndex > foundationIndex && contentIndex > headerIndex, "Swap dialog foundation must load after the main Schedule cascade and before its header/content refinements.");
  assertBalancedCss(foundationCss, "ScheduleWorkspace-SwapDialogFoundation.css");
});


Deno.test("Personal Schedule summary dark-theme surfaces have a dedicated stylesheet", async () => {
  const [themeCss, workspaceCss, summaryCss, scheduleComponent] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalScheduleSummaryTheme.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalScheduleSummary.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
  ]);
  for (const selector of [
    ':root[data-theme="dark"] .my-next-card',
    ':root[data-theme="dark"] .my-days-card',
    ':root[data-theme="dark"] .my-schedule-summary>div',
    "background:#1b2437!important",
    "background:#202f46!important",
    "border-color:#40516d!important",
  ]) assert(themeCss.includes(selector), "Personal Schedule theme stylesheet must own " + selector);
  assert(!workspaceCss.includes(':root[data-theme="dark"] .my-next-card'), "Personal My Next dark surface must not remain in ScheduleWorkspace.css.");
  assert(!workspaceCss.includes(':root[data-theme="dark"] .my-days-card'), "Personal My Days dark surface must not remain in ScheduleWorkspace.css.");
  assert(!workspaceCss.includes(':root[data-theme="dark"] .my-schedule-summary>div'), "Personal summary dark surface must not remain in ScheduleWorkspace.css.");

  assert(workspaceCss.includes(':root[data-theme="dark"] .church-bulk-actions'), "Shared church bulk action theme ownership remains in ScheduleWorkspace.css.");
  assert(workspaceCss.includes(':root[data-theme="dark"] .calendar-workspace-heading'), "Shared calendar heading theme ownership remains in ScheduleWorkspace.css.");
  assert(summaryCss.includes(".my-schedule-summary{"), "Personal Schedule summary layout remains in its foundation stylesheet.");
  const workspaceIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace.css";');
  const themeIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-PersonalScheduleSummaryTheme.css";');
  const swapFoundationIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-SwapDialogFoundation.css";');
  assert(workspaceIndex >= 0 && themeIndex > workspaceIndex && swapFoundationIndex > themeIndex, "Personal Schedule theme must load after the shared workspace cascade and before subsequent dialog-specific refinements.");
  assertBalancedCss(themeCss, "ScheduleWorkspace-PersonalScheduleSummaryTheme.css");
});


Deno.test("Personal Schedule summary mobile spacing has a dedicated responsive stylesheet", async () => {
  const [responsiveCss, workspaceCss, summaryCss, scheduleComponent] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalScheduleSummaryResponsive.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalScheduleSummary.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
  ]);
  assert(responsiveCss.includes("@media(max-width:600px){") && responsiveCss.includes(".my-schedule-summary{gap:14px;margin-bottom:20px}"),
    "Personal Schedule summary mobile spacing must be owned by its responsive stylesheet.");
  assert(!workspaceCss.includes(".my-schedule-summary{gap:14px;margin-bottom:20px}"),
    "The shared workspace stylesheet must not retain Personal Schedule summary mobile spacing.");
  assert(summaryCss.includes(".my-schedule-summary{display:grid;") && summaryCss.includes("@media(max-width:600px){.my-schedule-summary{grid-template-columns:1fr}"),
    "The base Personal Schedule summary layout and its single-column mobile behavior must remain intact.");
  const workspaceIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace.css";');
  const responsiveIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-PersonalScheduleSummaryResponsive.css";');
  assert(workspaceIndex >= 0 && responsiveIndex > workspaceIndex,
    "Personal Schedule summary responsive refinements must load after the shared workspace cascade.");
  assertBalancedCss(responsiveCss, "ScheduleWorkspace-PersonalScheduleSummaryResponsive.css");
});


Deno.test("Bulk Assignment church-group mobile header cascade has a dedicated Schedule stylesheet", async () => {
  const [groupResponsiveCss, workspaceCss, scheduleComponent] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-BulkAssignmentGroupResponsive.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
  ]);
  for (const selector of [
    "@media (max-width: 760px){.bulk-church-group > summary{",
    "@media (max-width: 760px){.bulk-church-group > summary > span{",
    "@media (max-width: 760px){.bulk-church-group > summary > .bulk-group-selection-actions{",
    "@media (max-width: 760px){.bulk-church-group > summary > svg{",
  ]) {
    assert(groupResponsiveCss.includes(selector), "Group mobile header stylesheet must retain " + selector);
  }
  assert(groupResponsiveCss.includes("grid-template-columns: minmax(0, 1fr) 22px !important;"),
    "The final narrow-screen header grid must retain its dedicated chevron column.");
  assert(groupResponsiveCss.includes("grid-template-columns: repeat(2, minmax(0, 1fr)) !important;"),
    "The final mobile group actions must retain their two-column grid.");
  assert(!workspaceCss.includes("@media (max-width: 760px){.bulk-church-group > summary{"),
    "The extracted group-header mobile rules must not remain duplicated in ScheduleWorkspace.css.");
  assert(workspaceCss.includes(".bulk-church-group>summary{list-style:none;display:flex;align-items:center;gap:12px;padding:13px 15px;cursor:pointer;background:#f8f9fd}"),
    "The desktop group-header foundation must remain in the main Schedule cascade.");
  assert(workspaceCss.includes("@media(max-width:760px){.assignment-overview-card{"),
    "Unrelated Daily Overview and Bulk Assignment mobile rules must remain in the main cascade.");
  const groupResponsiveIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-BulkAssignmentGroupResponsive.css";');
  const workspaceIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace.css";');
  assert(groupResponsiveIndex >= 0 && workspaceIndex > groupResponsiveIndex,
    "Group mobile header rules must load before the main workspace cascade, preserving original precedence.");
  assertBalancedCss(groupResponsiveCss, "ScheduleWorkspace-BulkAssignmentGroupResponsive.css");
});



Deno.test("Bulk Assignment church-group mobile cascade removes superseded flex declarations", async () => {
  const groupResponsiveCss = await readRepoFile("src/features/schedule/components/ScheduleWorkspace-BulkAssignmentGroupResponsive.css");
  assert(!groupResponsiveCss.includes("@media (max-width: 760px){.bulk-church-group > summary .bulk-group-selection-actions{"),
    "The superseded descendant flex action-container rule must not remain beside the canonical direct-child grid.");
  assert(!groupResponsiveCss.includes("@media (max-width: 760px){.bulk-church-group > summary .bulk-group-selection-actions .link-btn{"),
    "The superseded descendant action-button sizing rule must not remain beside the canonical direct-child rule.");
  assert(!groupResponsiveCss.includes("flex: 0 0 auto !important;"),
    "The superseded SVG flex sizing must not remain after the icon becomes a grid item.");
  assert(groupResponsiveCss.includes("@media (max-width: 760px){.bulk-church-group > summary{\n    display: grid !important;\n    align-items: center !important;\n  }}"),
    "The first summary rule must retain its non-overridden alignment declaration.");
  assert(groupResponsiveCss.includes("@media (max-width: 760px){.bulk-church-group > summary > .bulk-group-selection-actions{") &&
    groupResponsiveCss.includes("grid-template-columns: repeat(2, minmax(0, 1fr)) !important;"),
    "The canonical two-column action grid must remain.");
  assert(groupResponsiveCss.includes("@media (max-width: 760px){.bulk-church-group > summary > .bulk-group-selection-actions > .link-btn{") &&
    groupResponsiveCss.includes("min-height: 35px !important;"),
    "The canonical action-button sizing must remain.");
  assert(groupResponsiveCss.includes("width: 17px !important;") && groupResponsiveCss.includes("height: 17px !important;"),
    "The canonical chevron grid-item sizing must remain.");
  assertBalancedCss(groupResponsiveCss, "ScheduleWorkspace-BulkAssignmentGroupResponsive.css");
});

Deno.test("Daily Service role typography uses the shared type scale", async () => {
  const [roleCss, workspaceCss, scheduleComponent, tokens] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-DailyServiceRoleTypography.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
    readRepoFile("src/styles/tokens.css"),
  ]);
  for (const declaration of [
    ".daily-service-role{padding:9px 10px;}",
    ".daily-service-role>span{font-size:var(--type-compact);line-height:1.25}",
    ".daily-service-role>b{font-size:var(--type-body);line-height:1.35;overflow-wrap:anywhere}",
    "@media(max-width:600px){",
    ".daily-service-role>b{font-size:var(--type-role-title-compact);line-height:1.4}",
  ]) {
    assert(roleCss.includes(declaration), "Daily Service role stylesheet must retain " + declaration.slice(0, 70));
  }
  assert(tokens.includes("--type-role-title-compact: 15px"), "Mobile Daily Service role title size must use a semantic shared token.");
  assert(!workspaceCss.includes(".daily-service-role"), "Daily Service role typography must have one dedicated owner.");
  assert(workspaceCss.includes("@media(max-width:760px){.calendar-period>h3{"), "The unrelated calendar-period heading refinement must remain in its original cascade.");
  const responsiveIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-DailyServiceCardsResponsive.css";');
  const roleIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-DailyServiceRoleTypography.css";');
  assert(responsiveIndex >= 0 && roleIndex > responsiveIndex, "Daily Service role typography must load after the existing Daily Service responsive stylesheet.");
  assertBalancedCss(roleCss, "ScheduleWorkspace-DailyServiceRoleTypography.css");
});

Deno.test("Schedule workspace navigation tabs have a dedicated stylesheet owner", async () => {
  const [tabsCss, workspaceCss, scheduleComponent] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-Tabs.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
  ]);
  for (const declaration of [
    ".schedule-workspace-tabs{display:grid;",
    ".schedule-workspace-tabs button{display:flex;",
    ".schedule-workspace-tabs button.selected{",
    ".schedule-workspace-tabs button:focus-visible{",
    ".schedule-workspace-panel[hidden]{display:none!important}",
    "@media(max-width:760px){.schedule-workspace-tabs{grid-template-columns:repeat(2,minmax(0,1fr));gap:3px;",
    ':root[data-theme="dark"] .schedule-workspace-tabs{background:#1b2437;',
    ':root[data-theme="dark"] .schedule-workspace-tabs button{color:#b7c1d5}',
    ':root[data-theme="dark"] .schedule-workspace-tabs button.selected{background:#393b72;',
    ':root[data-theme="dark"] .schedule-workspace-tabs button{color:#cbd6e8!important}',
    ':root[data-theme="dark"] .schedule-workspace-tabs button.selected{background:#484582!important;',
    ".schedule-workspace-tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));",
  ]) {
    assert(tabsCss.includes(declaration), "Workspace tabs stylesheet must retain " + declaration);
    assert(!workspaceCss.includes(declaration), "Moved workspace tabs declaration must not remain in ScheduleWorkspace.css: " + declaration);
  }
  assert(scheduleComponent.includes('className="schedule-workspace-tabs"') &&
    scheduleComponent.includes('className="schedule-workspace-panel"'),
    "The tabs stylesheet must correspond to active navigation and panel markup.");
  assert(scheduleComponent.indexOf('import "./ScheduleWorkspace-Tabs.css";') >
    scheduleComponent.indexOf('import "./ScheduleWorkspace.css";'),
    "Workspace tabs must load after the main stylesheet to retain late responsive and theme precedence.");
  assertBalancedCss(tabsCss, "ScheduleWorkspace-Tabs.css");
});


Deno.test("Bulk Assignment per-service row actions have a dedicated Schedule stylesheet", async () => {
  const [actionsCss, workspaceCss, globalDarkCss, scheduleComponent, managementPanels] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-BulkAssignmentRowActions.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/styles/dark-theme.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
    readRepoFile("src/features/schedule/components/ScheduleManagementPanels.tsx"),
  ]);
  for (const selector of [
    ".bulk-row-actions{display:flex;align-items:center;gap:5px;min-width:108px}",
    ".bulk-row-action{width:30px;height:30px;",
    ".bulk-row-action:hover{",
    ".bulk-row-action.danger{",
    ".bulk-row-action.danger:hover{",
    "@media(max-width:760px){.bulk-row-actions{min-width:108px}}",
    ".bulk-row-actions{display:flex;align-items:center;justify-content:flex-end;gap:5px;min-width:142px}",
    "@media(max-width:760px){.bulk-row-actions{min-width:0;flex-wrap:wrap;justify-content:flex-start}}",
  ]) assert(actionsCss.includes(selector), "Row actions stylesheet must retain " + selector);
  for (const selector of [
    ':root[data-theme="dark"] .bulk-row-action{',
    ':root[data-theme="dark"] .bulk-row-action:hover{',
    ':root[data-theme="dark"] .bulk-row-action.danger{',
    ':root[data-theme="dark"] .bulk-row-action.danger:hover{',
  ]) assert(actionsCss.includes(selector), "Schedule row-action stylesheet must own " + selector);
  assert(!globalDarkCss.includes(".bulk-row-action"),
    "Schedule-specific row-action dark states must not leak into the shared global theme.");
  assert(actionsCss.includes("background:#283750!important;") &&
    actionsCss.includes("background:#364764!important;") &&
    actionsCss.includes("background:#482d38!important;") &&
    actionsCss.includes("background:#5b3542!important;"),
    "Moving row-action dark states must preserve the effective normal, hover, danger, and danger-hover palettes.");
  assert(!workspaceCss.includes(".bulk-row-actions{"), "Bulk Assignment row-action layout rules must not remain in ScheduleWorkspace.css.");
  assert(!workspaceCss.includes(".bulk-row-action{"), "Bulk Assignment row-action button rules must not remain in ScheduleWorkspace.css.");
  assert(!workspaceCss.includes(".bulk-row-action:hover{") && !workspaceCss.includes(".bulk-row-action.danger{"),
    "Bulk Assignment row-action interaction and danger states must have one dedicated owner.");
  assert(managementPanels.includes('className="bulk-row-actions"') && managementPanels.includes('className="bulk-row-action danger"'),
    "The dedicated stylesheet must correspond to active per-service action markup.");
  for (const label of ["Save assignments for", "Publish", "Unpublish", "Edit", "Delete"]) {
    assert(managementPanels.includes(label), "The action row must retain its accessible action label: " + label);
  }
  const workspaceIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace.css";');
  const actionsIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-BulkAssignmentRowActions.css";');
  const tabsIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-Tabs.css";');
  assert(workspaceIndex >= 0 && tabsIndex > workspaceIndex && actionsIndex > tabsIndex,
    "Row action presentation must load after the workspace and tab cascades, preserving the original late responsive overrides.");
  assert(actionsCss.indexOf("min-width:108px") < actionsCss.indexOf("min-width:142px"),
    "The later desktop row-action alignment override must retain its original order.");
  assert(actionsCss.indexOf("min-width:108px}}") < actionsCss.indexOf("min-width:0;flex-wrap:wrap"),
    "The final 760px row-action wrapping override must retain its original order.");
  assertBalancedCss(actionsCss, "ScheduleWorkspace-BulkAssignmentRowActions.css");
});


Deno.test("Church-wide schedule actions have a dedicated responsive stylesheet owner", async () => {
  const [actionsCss, workspaceCss, scheduleComponent, managementPanels] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-ChurchBulkActions.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
    readRepoFile("src/features/schedule/components/ScheduleManagementPanels.tsx"),
  ]);
  for (const selector of [
    ".church-bulk-actions{background:#fff;",
    ".church-bulk-actions>div:first-child p{",
    ".church-bulk-controls{display:flex;",
    ".church-bulk-controls .church-location-picker{",
    ".church-bulk-controls .church-location-picker select{",
    ".church-bulk-controls .church-location-picker select:focus{",
    ".church-bulk-controls .church-location-picker select:disabled{",
    ".church-bulk-safety-note{display:block;",
    "@media(max-width:760px){",
    "@media(max-width:390px){",
  ]) assert(actionsCss.includes(selector), "Church-wide actions stylesheet must retain " + selector);
  for (const selector of [".church-bulk-actions{", ".church-bulk-controls", ".church-location-picker", ".church-bulk-safety-note{"]) {
    assert(!workspaceCss.includes(selector), "Church-wide action selector must have one dedicated owner: " + selector);
  }
  assert(!/@media\s*\(max-width:\s*720px\)/.test(actionsCss),
    "Superseded 720px flex refinements must not compete with the canonical 760px grid layout.");
  assert(actionsCss.includes(".church-bulk-controls{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}"),
    "Church-wide actions must use a two-column grid throughout the 391px–760px range.");
  assert(actionsCss.includes("@media(max-width:390px){\n  .church-bulk-controls{grid-template-columns:1fr}"),
    "Church-wide actions must switch to a single column at 390px.");
  assert(workspaceCss.includes(':root[data-theme="dark"] .church-bulk-actions'),
    "The grouped dark-theme surface treatment must remain in the shared cascade.");
  assert(managementPanels.includes('className="church-bulk-actions"') &&
    managementPanels.includes('className="church-bulk-controls"') &&
    managementPanels.includes('className="church-location-picker"') &&
    managementPanels.includes('className="church-bulk-safety-note"'),
    "The dedicated stylesheet must correspond to active ChurchBulkActions markup.");
  const workspaceIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace.css";');
  const actionsIndex = scheduleComponent.indexOf('import "./ScheduleWorkspace-ChurchBulkActions.css";');
  assert(workspaceIndex >= 0 && actionsIndex > workspaceIndex,
    "Church-wide action styles must load after the main workspace cascade.");
  assertBalancedCss(actionsCss, "ScheduleWorkspace-ChurchBulkActions.css");
});

Deno.test("Schedule Workspace dark-theme cascade excludes superseded calendar and church-action rules", async () => {
  const workspaceCss = await readRepoFile("src/features/schedule/components/ScheduleWorkspace.css");
  assert(!workspaceCss.includes(':root[data-theme="dark"] .calendar-switch{background:#202c42;border-color:#354059}'),
    "The superseded calendar-switch surface must not remain in the main cascade.");
  assert(!workspaceCss.includes(':root[data-theme="dark"] .calendar-switch button.selected{background:#393b72;color:#fff}'),
    "The superseded selected calendar palette must not remain in the main cascade.");
  assert(!workspaceCss.includes(':root[data-theme="dark"] .calendar-switch button.selected{background:#49458a!important;color:#fff!important;border-color:#8179e8!important}'),
    "The intermediate selected calendar palette must not remain ahead of the canonical rule.");
  assert(!workspaceCss.includes(':root[data-theme="dark"] .bulk-church-group > summary .link-btn:hover{\n  background: #354764 !important;\n}'),
    "The superseded church action hover background must not remain in the main cascade.");
  assert(workspaceCss.includes(':root[data-theme="dark"] .calendar-switch{\n  display: inline-flex;'),
    "The canonical compact calendar-switch surface and layout must remain.");
  assert(workspaceCss.includes(':root[data-theme="dark"] .calendar-switch button.selected{\n  background: #49458a !important;'),
    "The canonical selected calendar palette must remain.");
  assert(workspaceCss.includes(':root[data-theme="dark"] .bulk-church-group > summary .link-btn:hover{\n  background: #405371 !important;\n  color: #ffffff !important;\n}'),
    "The final church action hover palette must remain.");
  assertBalancedCss(workspaceCss, "ScheduleWorkspace.css");
});


Deno.test("Schedule dark-theme cascade retains one canonical error and selected-count rule", async () => {
  const workspaceCss = await readRepoFile("src/features/schedule/components/ScheduleWorkspace.css");
  const errorRuleCount = workspaceCss.split(':root[data-theme="dark"] .schedule-error{').length - 1;
  const selectedCountRuleCount = workspaceCss.split(':root[data-theme="dark"] .bulk-selected-count{').length - 1;

  assert(errorRuleCount === 1, "Schedule errors must have one canonical dark-theme rule.");
  assert(
    workspaceCss.includes(':root[data-theme="dark"] .schedule-error{\n  background:#443625!important;border-color:#705638!important;color:#ffe0ad!important;\n}'),
    "The canonical dark-theme error palette must remain unchanged.",
  );
  assert(selectedCountRuleCount === 1, "The bulk selected-count badge must have one canonical dark-theme rule.");
  assert(
    workspaceCss.includes(':root[data-theme="dark"] .bulk-selected-count{background:#39366c!important;color:#e0dcff!important}'),
    "The canonical dark-theme selected-count palette must remain unchanged.",
  );
  assertBalancedCss(workspaceCss, "ScheduleWorkspace.css");
});

Deno.test("Schedule dark-theme coverage pills retain only their canonical palettes", async () => {
  const workspaceCss = await readRepoFile("src/features/schedule/components/ScheduleWorkspace.css");
  const completeRuleCount = workspaceCss.split(':root[data-theme="dark"] .coverage-pill.complete{').length - 1;
  const pendingRuleCount = workspaceCss.split(':root[data-theme="dark"] .coverage-pill.pending{').length - 1;

  assert(completeRuleCount === 1, "Completed coverage pills must have one canonical dark-theme rule.");
  assert(
    workspaceCss.includes(':root[data-theme="dark"] .coverage-pill.complete{background:#194b39!important;color:#a7ecc9!important}'),
    "The canonical completed coverage palette must remain unchanged.",
  );
  assert(pendingRuleCount === 1, "Pending coverage pills must have one canonical dark-theme rule.");
  assert(
    workspaceCss.includes(':root[data-theme="dark"] .coverage-pill.pending{background:#594022!important;color:#ffe0a5!important}'),
    "The canonical pending coverage palette must remain unchanged.",
  );
  assertBalancedCss(workspaceCss, "ScheduleWorkspace.css");
});


Deno.test("Schedule workspace panel dark theme keeps its canonical transparent shell", async () => {
  const workspaceCss = await readRepoFile("src/features/schedule/components/ScheduleWorkspace.css");
  const panelRuleCount = workspaceCss.split(':root[data-theme="dark"] .schedule-workspace-panel{').length - 1;

  assert(panelRuleCount === 1, "The schedule workspace panel must have one canonical dark-theme rule.");
  assert(
    workspaceCss.includes(':root[data-theme="dark"] .schedule-workspace-panel{\n  background: transparent !important;\n  border: 0 !important;\n  box-shadow: none !important;\n  color: #eaf0fa !important;\n}'),
    "The canonical transparent panel shell must remain unchanged.",
  );
  assertBalancedCss(workspaceCss, "ScheduleWorkspace.css");
});


Deno.test("Schedule daily subtitle dark theme retains only its final text color rule", async () => {
  const workspaceCss = await readRepoFile("src/features/schedule/components/ScheduleWorkspace.css");
  const subtitleRuleCount = workspaceCss.split(':root[data-theme="dark"] .daily-subtitle{').length - 1;

  assert(subtitleRuleCount === 1, "Daily schedule subtitles must have one canonical dark-theme rule.");
  assert(
    workspaceCss.includes(':root[data-theme="dark"] .daily-subtitle{\n  color: #bdcbe0 !important;\n}'),
    "The final daily subtitle secondary-text color must remain unchanged.",
  );
  assert(
    workspaceCss.includes(':root[data-theme="dark"] .daily-date,:root[data-theme="dark"] .role-box b,:root[data-theme="dark"] .role-box small,:root[data-theme="dark"] .service-title'),
    "Role-box labels must retain their separate canonical dark-theme text rule.",
  );
  assertBalancedCss(workspaceCss, "ScheduleWorkspace.css");
});


Deno.test("Special service cards use one canonical light and dark category palette", async () => {
  const workspaceCss = await readRepoFile("src/features/schedule/components/ScheduleWorkspace.css");
  const lightRuleCount = workspaceCss.match(/^\.daily-service-card\.category-special\{/gm)?.length ?? 0;
  const darkRuleCount = workspaceCss.match(/:root\[data-theme="dark"\] \.daily-service-card\.category-special\{/g)?.length ?? 0;

  assert(lightRuleCount === 1, "Special service cards must have one canonical light-theme category palette.");
  assert(
    workspaceCss.includes(".daily-service-card.category-special{background:#fff4d8!important;border:1px solid #e5c77e!important;border-left:5px solid #c18a24!important;}"),
    "The canonical light special-service card palette must remain unchanged.",
  );
  assert(darkRuleCount === 1, "Special service cards must have one canonical dark-theme category palette.");
  assert(
    workspaceCss.includes(':root[data-theme="dark"] .daily-service-card.category-special{background:#493a20!important;border-color:#8d6b2d!important;border-left-color:#e0b34d!important;}'),
    "The canonical dark special-service card palette must remain unchanged.",
  );
  assert(
    workspaceCss.includes(".daily-service-card.category-special .service-category-label{background:#f4dfaa;color:#704b08;border-color:#c18a24}"),
    "The special-service category label must retain its independent light-theme styling.",
  );
  assertBalancedCss(workspaceCss, "ScheduleWorkspace.css");
});


Deno.test("Special-service toggle keeps only semantic base declarations before its canonical control layout", async () => {
  const workspaceCss = await readRepoFile("src/features/schedule/components/ScheduleWorkspace.css");
  assert(
    workspaceCss.includes(".special-service-toggle{margin:16px 0 0;color:#60470f}"),
    "The special-service control must retain its top spacing and light-theme text color.",
  );
  assert(
    workspaceCss.includes(".special-service-toggle input{accent-color:#b7811d}"),
    "The checkbox must retain its amber accent color.",
  );
  assert(
    workspaceCss.includes(':root[data-theme="dark"] .special-service-toggle{color:#ffedbd}'),
    "The dark-theme control text color must remain independently defined.",
  );
  assert(
    workspaceCss.includes(".special-service-toggle{display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:flex-start!important;gap:12px!important;"),
    "The later canonical control rule must continue to own layout, alignment, spacing and surface.",
  );
  assert(
    !workspaceCss.includes(".special-service-toggle{display:flex;align-items:center;gap:11px;"),
    "The superseded base layout declaration must not be reintroduced.",
  );
  assertBalancedCss(workspaceCss, "ScheduleWorkspace.css");
});


Deno.test("Optional schedule roles use the later canonical light-theme palette", async () => {
  const workspaceCss = await readRepoFile("src/features/schedule/components/ScheduleWorkspace.css");
  const optionalRoleBackgroundRules = workspaceCss.match(/^\.role-box\.optional\{background:[^}]+\}/gm) ?? [];
  const optionalRoleLabelRules = workspaceCss.match(/^\.role-box\.optional b\{[^}]+\}/gm) ?? [];

  assert(
    optionalRoleBackgroundRules.length === 1 &&
      optionalRoleBackgroundRules[0] === ".role-box.optional{background:#f8f7fc}",
    "Optional role boxes must retain the later canonical light-theme background.",
  );
  assert(
    optionalRoleLabelRules.length === 1 &&
      optionalRoleLabelRules[0] === ".role-box.optional b{color:#475569;font-weight:650}",
    "Optional role labels must retain the canonical muted color and weight.",
  );
  assert(
    workspaceCss.includes(':root[data-theme="dark"] .role-box,:root[data-theme="dark"] .role-box.optional'),
    "Optional role boxes must retain their dark-theme surface treatment.",
  );
  assertBalancedCss(workspaceCss, "ScheduleWorkspace.css");
});

Deno.test("Schedule filter search field uses one responsive spanning rule", async () => {
  const controlsCss = await readRepoFile("src/features/schedule/components/ScheduleWorkspace-Controls.css");
  const spanningRule = ".filters .search-field{grid-column:1/-1;}";

  assert(
    controlsCss.split(spanningRule).length - 1 === 1,
    "The search field must span the two-column tablet filter grid exactly once.",
  );
  assert(
    controlsCss.includes("@media(max-width:760px){.filters{grid-template-columns:repeat(2,minmax(0,1fr));}.filters .search-field{grid-column:1/-1;}}"),
    "The search field must keep its spanning layout at the two-column breakpoint.",
  );
  assert(
    controlsCss.includes("@media(max-width:520px){.filters{grid-template-columns:minmax(0,1fr);gap:11px;}.filters>label,.filters input,.filters select{width:100%;min-width:0;max-width:100%;}}"),
    "The narrow filter breakpoint must retain its single-column layout without a redundant span declaration.",
  );
  assertBalancedCss(controlsCss, "ScheduleWorkspace-Controls.css");
});

Deno.test("Bulk church-group mobile actions rely on the canonical narrow layout", async () => {
  const [workspaceCss, groupResponsiveCss, managementPanels] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-BulkAssignmentGroupResponsive.css"),
    readRepoFile("src/features/schedule/components/ScheduleManagementPanels.tsx"),
  ]);

  assert(
    !workspaceCss.includes("@media (max-width: 520px){.bulk-group-selection-actions{"),
    "The generic narrow action layout must not duplicate the more-specific church-group mobile layout.",
  );
  assert(
    groupResponsiveCss.includes("@media (max-width: 760px){.bulk-church-group > summary > .bulk-group-selection-actions{"),
    "The church-group action container must retain its canonical mobile grid layout.",
  );
  assert(
    groupResponsiveCss.includes("grid-template-columns: repeat(2, minmax(0, 1fr)) !important;"),
    "The canonical mobile action container must retain its two-column grid.",
  );
  assert(
    groupResponsiveCss.includes("@media (max-width: 760px){.bulk-church-group > summary > .bulk-group-selection-actions > .link-btn{"),
    "The church-group action buttons must retain their canonical mobile sizing and alignment.",
  );
  assert(
    managementPanels.includes("<summary><span><b>{group.name}</b><small>{services.length} services · {selectedHere} selected</small></span><div className=\"bulk-group-selection-actions\">"),
    "Bulk selection actions must remain direct children of the church-group summary.",
  );
  assertBalancedCss(workspaceCss, "ScheduleWorkspace.css");
  assertBalancedCss(groupResponsiveCss, "ScheduleWorkspace-BulkAssignmentGroupResponsive.css");
});

Deno.test("Assignment overview dark tile surfaces use one canonical rule", async () => {
  const scheduleCss = await readRepoFile("src/features/schedule/components/ScheduleWorkspace.css");
  assert(
    !scheduleCss.includes('\n:root[data-theme="dark"] .assignment-overview-ops>div,:root[data-theme="dark"] .assignment-overview-locations>div{'),
    "The duplicate dark operation/location tile surface rule must not override the canonical grouped tile rule.",
  );
  assert(
    scheduleCss.includes(':root[data-theme="dark"] .assignment-overview-stats>div,:root[data-theme="dark"] .assignment-overview-ops>div,:root[data-theme="dark"] .assignment-overview-locations>div{'),
    "The canonical dark surface rule must continue to cover stats, operations, and location tiles.",
  );
  assertBalancedCss(scheduleCss, "ScheduleWorkspace.css");
});

Deno.test("Monthly church tabs rely on canonical church-accent selected states", async () => {
  const scheduleCss = await readRepoFile("src/features/schedule/components/ScheduleWorkspace.css");
  assert(
    !scheduleCss.includes(".monthly-church-tabs button.selected{border-color:#7770e6;background:#eeedff;"),
    "The legacy light-theme purple selected-tab palette must not override church identity accents.",
  );
  assert(
    !scheduleCss.includes(':root[data-theme="dark"] .monthly-church-tabs button.selected{background:#34335c;border-color:#9991ff;'),
    "The legacy dark-theme purple selected-tab palette must not override church identity accents.",
  );
  assert(
    scheduleCss.includes(".daily-church-tabs button.selected,.monthly-church-tabs button.selected{border-color:var(--church-band,#64748b);background:color-mix(in srgb,var(--church-band,#64748b) 14%,#fff);"),
    "Light-theme selected tabs must retain their church-accent treatment.",
  );
  assert(
    scheduleCss.includes(':root[data-theme="dark"] .daily-church-tabs button.selected,:root[data-theme="dark"] .monthly-church-tabs button.selected{background:color-mix(in srgb,var(--church-band) 42%,#17243a)!important;border-color:var(--church-band)!important;color:#fff!important}'),
    "Dark-theme selected tabs must retain their final church-accent treatment.",
  );
  assertBalancedCss(scheduleCss, "ScheduleWorkspace.css");
});

Deno.test("Assignment overview location tiles use the later canonical dark surface rule", async () => {
  const scheduleCss = await readRepoFile("src/features/schedule/components/ScheduleWorkspace.css");
  assert(
    !scheduleCss.includes(':root[data-theme="dark"] .assignment-overview-locations>div,:root[data-theme="dark"] .bulk-preview-list>div{'),
    "The superseded assignment-overview selector must not remain grouped with the bulk preview surface rule.",
  );
  assert(
    scheduleCss.includes(':root[data-theme="dark"] .assignment-overview-stats>div,:root[data-theme="dark"] .assignment-overview-ops>div,:root[data-theme="dark"] .assignment-overview-locations>div{'),
    "The canonical dark surface rule must continue to own assignment-overview location tiles.",
  );
  assert(
    scheduleCss.includes(':root[data-theme="dark"] .bulk-preview-list>div{'),
    "The independent bulk-preview dark surface rule must be preserved.",
  );
  assertBalancedCss(scheduleCss, "ScheduleWorkspace.css");
});

Deno.test("Assignment overview dark text uses the later dedicated location rules", async () => {
  const scheduleCss = await readRepoFile("src/features/schedule/components/ScheduleWorkspace.css");
  assert(
    !scheduleCss.includes(':root[data-theme="dark"] .assignment-overview-locations span,:root[data-theme="dark"] .assignment-overview-ops span'),
    "The superseded grouped location-span color must not remain.",
  );
  assert(
    !scheduleCss.includes(':root[data-theme="dark"] .assignment-overview-locations b,:root[data-theme="dark"] .assignment-workload-detail>summary b'),
    "The superseded grouped location-label color must not remain.",
  );
  assert(
    scheduleCss.includes(':root[data-theme="dark"] .assignment-overview-locations span{color:#d2dced!important}'),
    "The dedicated location-span color must remain authoritative.",
  );
  assert(
    scheduleCss.includes(':root[data-theme="dark"] .assignment-overview-locations b{color:#f4f6fc!important}'),
    "The dedicated location-label color must remain authoritative.",
  );
  assertBalancedCss(scheduleCss, "ScheduleWorkspace.css");
});

Deno.test("Dark church-tab selected state keeps only its independent inset indicator in the earlier rule", async () => {
  const scheduleCss = await readRepoFile("src/features/schedule/components/ScheduleWorkspace.css");
  assert(
    scheduleCss.includes(':root[data-theme="dark"] .daily-church-tabs button.selected,:root[data-theme="dark"] .monthly-church-tabs button.selected{box-shadow:inset 0 0 0 1px var(--church-band,#64748b)}'),
    "The earlier dark selected-tab rule must retain its independent inset indicator.",
  );
  assert(
    !scheduleCss.includes(':root[data-theme="dark"] .daily-church-tabs button.selected,:root[data-theme="dark"] .monthly-church-tabs button.selected{background:color-mix(in srgb,var(--church-band,#64748b) 32%,#202e44)!important;border-color:var(--church-band,#64748b)!important;'),
    "The earlier selected-tab background and border must not compete with the later canonical palette.",
  );
  assert(
    scheduleCss.includes(':root[data-theme="dark"] .daily-church-tabs button.selected,:root[data-theme="dark"] .monthly-church-tabs button.selected{background:color-mix(in srgb,var(--church-band) 42%,#17243a)!important;border-color:var(--church-band)!important;color:#fff!important}'),
    "The later church-accent selected-tab palette must remain authoritative.",
  );
  assertBalancedCss(scheduleCss, "ScheduleWorkspace.css");
});

Deno.test("Develop dark surface selector groups retain only their active owners", async () => {
  const scheduleCss = await readRepoFile("src/features/schedule/components/ScheduleWorkspace.css");

  assert(
    !scheduleCss.includes(':root[data-theme="dark"] .bulk-preview-panel,:root[data-theme="dark"] .bulk-church-group,:root[data-theme="dark"] .assignment-workload-detail,:root[data-theme="dark"] .template-picker{'),
    "The earlier bulk-church-group surface declaration must not compete with its later canonical container surface.",
  );
  assert(
    scheduleCss.includes(':root[data-theme="dark"] .bulk-preview-panel,:root[data-theme="dark"] .assignment-workload-detail,:root[data-theme="dark"] .template-picker'),
    "Bulk preview panel, workload detail, and template picker must retain their still-active shared surface rule.",
  );
  assert(
    !scheduleCss.includes(':root[data-theme="dark"] .assignment-overview-card,:root[data-theme="dark"] .bulk-church-group,:root[data-theme="dark"] .bulk-preview-list,:root[data-theme="dark"] .swap-source{'),
    "The assignment overview card must not remain in the earlier surface group after its later canonical rule.",
  );
  assert(
    scheduleCss.includes(':root[data-theme="dark"] .bulk-church-group,:root[data-theme="dark"] .bulk-preview-list,:root[data-theme="dark"] .swap-source{'),
    "Bulk church group, preview list, and swap source must retain their active shared dark surface.",
  );
  assert(
    scheduleCss.includes(':root[data-theme="dark"] .assignment-overview-card,:root[data-theme="dark"] .calendar-workspace-heading,:root[data-theme="dark"] .church-bulk-actions,:root[data-theme="dark"] .bulk-assignment-center{'),
    "Assignment overview card must remain covered by its later canonical dark surface.",
  );
  assertBalancedCss(scheduleCss, "ScheduleWorkspace.css");
});

Deno.test("Personal upcoming dark theme keeps only canonical shared surfaces", async () => {
  const [darkThemeCss, accentCss, workspaceSource] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalUpcomingAssignmentsDarkTheme.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalUpcomingAssignmentsAccents.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
  ]);

  assert(
    !darkThemeCss.includes(':root[data-theme="dark"] .my-upcoming-item{\n  background:#202c42!important;\n  border-color:#394660!important;\n}'),
    "The duplicate no-color #202c42 upcoming-item surface block must not remain.",
  );
  assert(
    darkThemeCss.split(':root[data-theme="dark"] .my-upcoming-item{').length - 1 === 1,
    "Upcoming item dark styling must be consolidated into one canonical rule.",
  );
  assert(
    darkThemeCss.includes(':root[data-theme="dark"] .my-upcoming-item {') && darkThemeCss.includes('background: var(--surface);') && darkThemeCss.includes('border-color: var(--border-subtle);'),
    "The canonical dark upcoming-item rule must preserve the final fallback palette and shadow.",
  );
  assert(
    darkThemeCss.includes(':root[data-theme="dark"] .my-upcoming-info b,') && darkThemeCss.includes('color: var(--text-primary);'),
    "Upcoming headings must retain their final dark-theme contrast.",
  );
  assert(
    accentCss.includes(':root[data-theme="dark"] .my-upcoming-item.category-vss,') && accentCss.includes('background: color-mix(in srgb, var(--assignment-accent) 20%, var(--surface));'),
    "The later church-accent surface must remain authoritative.",
  );
  assert(
    workspaceSource.indexOf('import "./ScheduleWorkspace-PersonalUpcomingAssignmentsDarkTheme.css";') <
      workspaceSource.indexOf('import "./ScheduleWorkspace-PersonalUpcomingAssignmentsAccents.css";'),
    "The church-accent stylesheet must load after the shared upcoming dark-theme rules.",
  );
  assertBalancedCss(darkThemeCss, "ScheduleWorkspace-PersonalUpcomingAssignmentsDarkTheme.css");
  assertBalancedCss(accentCss, "ScheduleWorkspace-PersonalUpcomingAssignmentsAccents.css");
});


Deno.test("Schedule workspace stylesheet contains no empty media-query blocks", async () => {
  const css = await readRepoFile("src/features/schedule/components/ScheduleWorkspace.css");
  assert(!/@media\s*[^{}]+\{\s*\}/.test(css),
    "Empty media-query blocks must be removed instead of retained as dead responsive rules.");
});


Deno.test("Schedule workspace tabs use four desktop columns and two mobile columns", async () => {
  const [tabsCss, scheduleComponent] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-Tabs.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.tsx"),
  ]);
  assert(
    tabsCss.includes(".schedule-workspace-tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));"),
    "The four Schedule workspace tabs must use four columns by default.",
  );
  assert(
    tabsCss.includes("@media(max-width:760px){.schedule-workspace-tabs{grid-template-columns:repeat(2,minmax(0,1fr));"),
    "The Schedule workspace tabs must switch to two columns on narrow screens.",
  );
  assert(
    (scheduleComponent.match(/role="tab"/g) ?? []).length === 4,
    "The tab grid must continue to match the four rendered workspace tabs.",
  );
  assertBalancedCss(tabsCss, "ScheduleWorkspace-Tabs.css");
});



Deno.test("Monthly church date header keeps one canonical light, dark and mobile rule", async () => {
  const headerCss = await readRepoFile("src/features/schedule/components/ScheduleWorkspace-MonthlyChurchDateHeader.css");
  const lightRules = headerCss.match(/^\.monthly-church-date>h4\s*\{/gm) ?? [];
  const spanRules = headerCss.match(/^\.monthly-church-date>h4 span\s*\{/gm) ?? [];
  const darkRules = headerCss.match(/^:root\[data-theme="dark"\] \.monthly-church-date>h4\s*\{/gm) ?? [];
  const darkSpanRules = headerCss.match(/^:root\[data-theme="dark"\] \.monthly-church-date>h4 span\s*\{/gm) ?? [];
  const mobileRules = headerCss.match(/^@media\(max-width:600px\)\s*\{/gm) ?? [];
  assert(lightRules.length === 1 && spanRules.length === 1, "Monthly church date header light-theme selectors must each have one canonical rule.");
  assert(darkRules.length === 1 && darkSpanRules.length === 1, "Monthly church date header dark-theme selectors must each have one canonical rule.");
  assert(mobileRules.length === 1, "Monthly church date header mobile refinements must use one canonical breakpoint.");
  for (const declaration of [
    "background:#eef0ff!important",
    "font-size:18px!important",
    "font-weight:850!important",
    "padding:13px 15px!important",
    "background:linear-gradient(105deg,#34365f 0%,#293b55 100%)!important",
    "color:#f4d58a!important",
    "color:#cbd8eb!important",
    "line-height:1.4!important",
    "padding:12px 13px!important",
  ]) {
    assert(headerCss.includes(declaration), "Canonical monthly church date header must retain " + declaration);
  }
  assertBalancedCss(headerCss, "ScheduleWorkspace-MonthlyChurchDateHeader.css");
});
