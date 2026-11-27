/// <reference lib="deno.ns" />

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function readRepoFile(path: string): Promise<string> {
  return (await Deno.readTextFile(new URL("../../" + path, import.meta.url))).replace(/\r\n/g, "\n");
}

async function readGlobalStyles(): Promise<string> {
  const [entry, shared, dark] = await Promise.all([
    readRepoFile("src/style.css"),
    readRepoFile("src/styles/shared-components.css"),
    readRepoFile("src/styles/dark-theme.css"),
  ]);
  return [entry, shared, dark].join("\n");
}

function assertBalancedCss(source: string, path: string): void {
  const opens = (source.match(/{/g) ?? []).length;
  const closes = (source.match(/}/g) ?? []).length;
  assert(opens === closes, path + " has unbalanced CSS blocks: " + opens + " opening vs " + closes + " closing braces.");
}

Deno.test("global entry stylesheet delegates tokens and document defaults", async () => {
  const [globalCss, tokensCss, baseCss] = await Promise.all([
    readGlobalStyles(),
    readRepoFile("src/styles/tokens.css"),
    readRepoFile("src/styles/base.css"),
  ]);

  assert(globalCss.includes('@import "./styles/tokens.css";'), "Global CSS must import design tokens.");
  assert(globalCss.includes('@import "./styles/base.css";'), "Global CSS must import document defaults.");
  assert(globalCss.includes('@import "./styles/shared-components.css";'), "Global CSS must import the shared component module.");
  assert(globalCss.includes('@import "./styles/dark-theme.css";'), "Global CSS must import the dark-theme module.");
  assert(tokensCss.includes("--brand:"), "Design token stylesheet must own the shared brand token.");
  assert(baseCss.includes("box-sizing:border-box"), "Base stylesheet must own the global box-sizing reset.");
  assert(baseCss.includes("min-width:320px"), "Base stylesheet must own the document minimum-width rule.");
  assertBalancedCss(globalCss, "src/style.css");
  assertBalancedCss(tokensCss, "src/styles/tokens.css");
  assertBalancedCss(baseCss, "src/styles/base.css");
});


Deno.test("global style entry composes shared and dark-theme modules in order", async () => {
  const [entryCss, sharedCss, darkCss] = await Promise.all([
    readRepoFile("src/style.css"),
    readRepoFile("src/styles/shared-components.css"),
    readRepoFile("src/styles/dark-theme.css"),
  ]);

  const imports = [
    '@import "./styles/tokens.css";',
    '@import "./styles/base.css";',
    '@import "./styles/shared-components.css";',
    '@import "./styles/dark-theme.css";',
  ];
  let previous = -1;
  for (const item of imports) {
    const index = entryCss.indexOf(item);
    assert(index > previous, "Global stylesheet imports must retain their dependency and cascade order.");
    previous = index;
  }

  for (const selector of [".btn{", ".filter-panel{", ".modal-card{", ".message-banner{", ".status-chip{"]) {
    assert(sharedCss.includes(selector), "Shared stylesheet must retain reusable primitive " + selector);
  }
  for (const selector of [".filters{", ".collapsible-panel{"]) {
    assert(!sharedCss.includes(selector), "Schedule-owned selector must not remain in shared-components.css: " + selector);
  }
  for (const obsolete of [".gms-v3-loader{", ".gms-loader-progress", ".church-group-count{", ".loader{", ".day-pill{", ".card-head{", ".card-actions{"]) {
    assert(!sharedCss.includes(obsolete), "Unused legacy selector must be removed from shared-components.css: " + obsolete);
  }
  assert(!darkCss.includes(".card-actions"), "Unused card action dark override must not remain in dark-theme.css.");
  assert(darkCss.includes(':root[data-theme="dark"] .status-chip{'), "Shared status chip dark variants must remain in dark-theme.css.");
  assert(darkCss.startsWith("/* Dark mode — a persistent, selectable GMS appearance. */"), "Dark-theme overrides must begin at the extracted theme boundary.");
  assert(!sharedCss.includes(':root[data-theme="dark"]'), "Dark-theme overrides must not leak into the shared light/base module.");
  assertBalancedCss(entryCss, "src/style.css");
  assertBalancedCss(sharedCss, "src/styles/shared-components.css");
  assertBalancedCss(darkCss, "src/styles/dark-theme.css");
});


Deno.test("shared dark theme keeps one canonical rule per reusable surface", async () => {
  const css = await readRepoFile("src/styles/dark-theme.css");
  for (const selector of [
    ':root[data-theme="dark"] .filter-panel{',
    ':root[data-theme="dark"] .modal-card{',
    ':root[data-theme="dark"] .empty-state{',
    ':root[data-theme="dark"] .message-banner{',
    ':root[data-theme="dark"] .clear-btn,',
    ':root[data-theme="dark"] .subtle,',
  ]) {
    assert(css.split(selector).length - 1 === 1,
      "Shared dark theme must define one canonical rule for " + selector + ".");
  }
  assert(css.includes("background:#202f46!important;"),
    "Shared filter and modal surfaces must retain their final dark background.");
  assert(css.includes("border-color:#40516d!important;"),
    "Shared filter and modal surfaces must retain their final dark border.");
  assert(css.includes("color:#b9c6da!important;"),
    "Shared secondary text must retain its final contrast.");
  assert(css.includes("background:#443625!important;"),
    "Shared status banners must retain their final dark surface.");
  for (const superseded of [
    "background:#1b2437!important;",
    "background:#1b263a!important;",
    "color:#a3aec3!important;",
    "border-color:#704744!important;",
    "color:#a9a4ff",
  ]) {
    assert(!css.includes(superseded),
      "Superseded shared dark-theme declaration must be removed: " + superseded);
  }
  assertBalancedCss(css, "dark-theme.css");
});


Deno.test("extracted presentation stylesheets are imported by their owning components", async () => {
  const ownership = [
    { component: "src/shared/components/GmsLoader.tsx", stylesheet: "src/shared/components/GmsLoader.css", importLine: 'import "./GmsLoader.css";', marker: ".gms-loader-screen" },
    { component: "src/shared/components/ActionDialog.tsx", stylesheet: "src/shared/components/ActionDialog.css", importLine: 'import "./ActionDialog.css";', marker: ".action-dialog" },
    { component: "src/features/audit/components/AuditPanel.tsx", stylesheet: "src/features/audit/components/AuditPanel.css", importLine: 'import "./AuditPanel.css";', marker: ".audit-row" },
    { component: "src/features/notifications/components/PushNotificationSettings.tsx", stylesheet: "src/features/notifications/components/PushNotificationSettings.css", importLine: 'import "./PushNotificationSettings.css";', marker: ".push-settings-card" },
    { component: "src/features/statistics/components/StatisticsPanel.tsx", stylesheet: "src/features/statistics/components/StatisticsPanel.css", importLine: 'import "./StatisticsPanel.css";', marker: ".stats-grid" },
    { component: "src/features/servants/components/ServantInformationPanel.tsx", stylesheet: "src/features/servants/components/ServantInformationPanel.css", importLine: 'import "./ServantInformationPanel.css";', marker: ".servant-info-page" },
    { component: "src/features/auth/components/AuthScreen.tsx", stylesheet: "src/features/auth/components/AuthScreens.css", importLine: 'import "./AuthScreens.css";', marker: ".auth-page" },
    { component: "src/features/auth/components/PasswordRecoveryScreen.tsx", stylesheet: "src/features/auth/components/AuthScreens.css", importLine: 'import "./AuthScreens.css";', marker: ".stack{" },
    { component: "src/features/auth/components/MemberProfilePanel.tsx", stylesheet: "src/features/auth/components/MemberProfilePanel.css", importLine: 'import "./MemberProfilePanel.css";', marker: ".profile-edit-grid" },
    { component: "src/App.tsx", stylesheet: "src/App.css", importLine: 'import "./App.css";', marker: ".center-screen{" },
    { component: "src/app/components/AppLayout.tsx", stylesheet: "src/app/components/AppShell.css", importLine: 'import "./AppShell.css";', marker: ".app-shell" },
    { component: "src/app/components/Sidebar.tsx", stylesheet: "src/app/components/Sidebar.css", importLine: 'import "./Sidebar.css";', marker: ".sidebar" },
    { component: "src/app/components/AppHeader.tsx", stylesheet: "src/app/components/AppHeader.css", importLine: 'import "./AppHeader.css";', marker: ".topbar" },
    { component: "src/app/components/MobileNavigation.tsx", stylesheet: "src/app/components/MobileNavigation.css", importLine: 'import "./MobileNavigation.css";', marker: ".mobile-bottom-nav" },
    { component: "src/features/requests/components/RequestsPanel.tsx", stylesheet: "src/features/requests/components/RequestsInbox.css", importLine: 'import "./RequestsInbox.css";', marker: ".requests-content-card" },
    { component: "src/features/requests/components/ServantInbox.tsx", stylesheet: "src/features/requests/components/RequestsInbox.css", importLine: 'import "./RequestsInbox.css";', marker: ".servant-inbox" },
    { component: "src/features/availability/components/AvailabilityWorkspace.tsx", stylesheet: "src/features/availability/components/AvailabilityWorkspace.css", importLine: 'import "./AvailabilityWorkspace.css";', marker: ".availability-form-panel" },
    { component: "src/features/schedule/components/ScheduleWorkspace.tsx", stylesheet: "src/features/schedule/components/ScheduleWorkspace.css", importLine: 'import "./ScheduleWorkspace.css";', marker: ".schedule-grid" },
  ] as const;

  for (const item of ownership) {
    const [component, stylesheet] = await Promise.all([
      readRepoFile(item.component),
      readRepoFile(item.stylesheet),
    ]);
    assert(component.includes(item.importLine), item.component + " must import " + item.stylesheet + ".");
    assert(stylesheet.includes(item.marker), item.stylesheet + " must contain its owned selector " + item.marker + ".");
    assertBalancedCss(stylesheet, item.stylesheet);
  }
});


Deno.test("ActionDialog owns its base, responsive and dark-mode presentation", async () => {
  const [component, dialogCss, sharedCss, darkCss] = await Promise.all([
    readRepoFile("src/shared/components/ActionDialog.tsx"),
    readRepoFile("src/shared/components/ActionDialog.css"),
    readRepoFile("src/styles/shared-components.css"),
    readRepoFile("src/styles/dark-theme.css"),
  ]);

  assert(component.includes('import "./ActionDialog.css";'), "ActionDialog must import its colocated stylesheet.");
  assert(dialogCss.includes(".action-dialog-backdrop"), "ActionDialog must own its dialog backdrop layer.");
  assert(dialogCss.includes(".action-dialog-input input"), "ActionDialog must own its confirmation input.");
  assert(dialogCss.includes(':root[data-theme="dark"] .action-dialog'), "ActionDialog must own its dark surface styling.");
  assert(dialogCss.includes("@media(max-width:600px)") || dialogCss.includes("@media (max-width: 600px)"), "ActionDialog must retain its compact-screen layout.");
  assert(!sharedCss.includes(".action-dialog"), "Shared component CSS must not retain ActionDialog-specific selectors.");
  assert(!darkCss.includes(".action-dialog"), "Global dark-theme CSS must not retain ActionDialog-specific selectors.");
  assertBalancedCss(dialogCss, "ActionDialog.css");
});

Deno.test("app-shell and requests presentation no longer live as light-mode global rules", async () => {
  const [globalCss, sidebarCss] = await Promise.all([
    readGlobalStyles(),
    readRepoFile("src/app/components/Sidebar.css"),
  ]);
  const movedSelectors = [
    ".app-shell",
    ".sidebar",
    ".main-area",
    ".topbar",
    ".mobile-bottom-nav",
    ".servant-inbox",
    ".requests-panel",
    ".request-row",
    ".inbox-item",
  ];

  for (const selector of movedSelectors) {
    const escaped = selector.split(".").join("\\.");
    const pattern = new RegExp("(^|[\\n}])\\s*" + escaped + "\\s*\\{");
    assert(!pattern.test(globalCss), selector + " must be owned by its colocated stylesheet, not a bare global rule.");
  }


  assert(!globalCss.includes(':root[data-theme="dark"] .inbox-item'), "Inbox feature dark-mode presentation must remain with RequestsInbox.css.");
  assert(sidebarCss.includes(".inbox-count{"), "Sidebar.css must own the Inbox badge used by Sidebar navigation.");
  assert(!globalCss.includes(".inbox-count{"), "Global CSS must not retain the Sidebar-only Inbox badge.");
  assert(!globalCss.includes(".schedule-grid{"), "Schedule workspace base presentation must be owned by its colocated stylesheet.");
  assert(!globalCss.includes(".availability-form-panel{"), "Availability workspace base presentation must be owned by its colocated stylesheet.");
});


Deno.test("semantic theme tokens cover both schemes and retain legacy aliases", async () => {
  const tokensCss = await readRepoFile("src/styles/tokens.css");
  const light = tokensCss.match(/:root\s*\{([^}]*)\}/)?.[1] ?? "";
  const dark = tokensCss.match(/:root\[data-theme="dark"\]\s*\{([^}]*)\}/)?.[1] ?? "";
  assert(light.length > 0, "Light semantic theme tokens must be defined on :root.");
  assert(dark.length > 0, "Dark semantic theme tokens must be defined on the data-theme root.");

  const semanticTokens = [
    "page-bg", "surface", "surface-muted", "surface-raised", "surface-contrast",
    "text-primary", "text-secondary", "text-subtle",
    "border-subtle", "border-strong",
    "accent-primary", "accent-hover", "accent-soft",
    "focus-border", "focus-ring",
    "status-success-text", "status-success-bg",
    "status-warning-text", "status-warning-bg",
    "status-danger-text", "status-danger-bg",
    "status-info-text", "status-info-bg",
    "overlay-scrim",
  ];
  for (const token of semanticTokens) {
    assert(new RegExp("--" + token + "\\s*:").test(light), "Light theme is missing --" + token + ".");
    assert(new RegExp("--" + token + "\\s*:").test(dark), "Dark theme is missing --" + token + ".");
  }

  const aliases = [
    ["ink", "text-primary"],
    ["muted", "text-secondary"],
    ["line", "border-subtle"],
    ["brand", "accent-primary"],
    ["navy", "surface-contrast"],
    ["card", "surface"],
  ] as const;
  for (const [alias, semantic] of aliases) {
    const expected = new RegExp("--" + alias + "\\s*:\\s*var\\(--" + semantic + "\\)");
    assert(expected.test(light), "Light theme must retain --" + alias + " as an alias for --" + semantic + ".");
    assert(expected.test(dark), "Dark theme must retain --" + alias + " as an alias for --" + semantic + ".");
  }
});

Deno.test("Availability owns its component and dark-mode rules", async () => {
  const [component, globalCss, sharedCss, availabilityCss] = await Promise.all([
    readRepoFile("src/features/availability/components/AvailabilityWorkspace.tsx"),
    readGlobalStyles(),
    readRepoFile("src/styles/shared-components.css"),
    readRepoFile("src/features/availability/components/AvailabilityWorkspace.css"),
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
  assert(sharedCss.includes(".bulk-servant-list{"),
    "The bulk servant list base remains shared by Schedule and Availability.");
  assert(!sharedCss.includes(".offline-status-banner"),
    "The app-level offline status banner must not remain in shared CSS.");
  assert(availabilityCss.includes("@media(max-width:1050px)"), "The existing tablet form breakpoint must be preserved.");
  assert(availabilityCss.includes("@media(max-width:760px)"), "The existing mobile form breakpoint must be preserved.");
  assert(availabilityCss.includes("@media(max-width:600px)"), "The existing filter breakpoint must be preserved.");
  assert(availabilityCss.includes(':root[data-theme="dark"] .availability-status.available'), "Availability must own its dark success status.");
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

Deno.test("app theme persistence and document theme-color behavior remain in the app shell", async () => {
  const app = await readRepoFile("src/App.tsx");
  assert(app.includes('window.localStorage.getItem("gms-sound-theme")'), "The saved theme preference must still be restored from localStorage.");
  assert(app.includes('window.localStorage.setItem("gms-sound-theme",theme)'), "The selected theme must still persist to localStorage.");
  assert(app.includes("document.documentElement.dataset.theme=theme"), "The document root must still receive the active data-theme value.");
  assert(app.includes('themeColor?.setAttribute("content",theme==="dark"?"#101727":"#171d35")'), "The browser theme color must still track the selected theme.");
  assert(app.includes("theme={theme}"), "The active theme must still be passed into the app shell.");
});


Deno.test("global stylesheet loads before feature-owned stylesheets", async () => {
  const entry = await readRepoFile("src/main.tsx");
  const globalCssImport = entry.indexOf('import "./style.css";');
  const appImport = entry.indexOf('import App from "./App";');
  assert(globalCssImport >= 0, "The application entry must import the global stylesheet.");
  assert(appImport >= 0, "The application entry must import App.");
  assert(globalCssImport < appImport, "Global CSS must load before App and its feature-owned stylesheets.");
});

Deno.test("Schedule owns its layout, responsive presentation and dark-mode overrides", async () => {
  const [globalCss, scheduleCss] = await Promise.all([
    readGlobalStyles(),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
  ]);

  for (const selector of [
    ".schedule-grid",
    ".schedule-card",
    ".daily-overview",
    ".daily-card",
    ".assignment-overview-card",
    ".bulk-assignment-center",
    ".generate-panel",
    ".template-picker",
    ".my-upcoming-panel",
    ".swap-modal",
    ".filters",
    ".collapsible-panel",
  ]) {
    const escaped = selector.split(".").join("\\.");
    const pattern = new RegExp("(^|[\\n}])\\s*" + escaped + "\\s*\\{");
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
  assert(scheduleCss.includes(".schedule-grid{"), "Schedule grid styles must live with the Schedule feature.");
  assert(scheduleCss.includes(".assignment-overview-card{"), "Assignment overview styles must live with the Schedule feature.");
  assert(scheduleCss.includes(".bulk-assignment-center{"), "Bulk assignment styles must live with the Schedule feature.");
  assert(scheduleCss.includes(".bulk-apply-footer{"), "ScheduleWorkspace.css must own the bulk action footer base layout.");
  assert(scheduleCss.includes("@media(max-width:700px)"), "ScheduleWorkspace.css must own the bulk action footer mobile layout.");
  assert(scheduleCss.includes("@media (min-width: 701px)"), "ScheduleWorkspace.css must own the desktop generation guidance layout.");
  assert(scheduleCss.includes(".template-picker-head > .clear-btn{"), "ScheduleWorkspace.css must own the desktop template action controls.");
  for (const selector of [".bulk-apply-footer", ".generate-note", ".template-picker-head"]) {
    assert(!globalCss.includes(selector), "Global styles must not retain Schedule-owned selector " + selector + ".");
  }
  assert(scheduleCss.includes("@media(max-width:1100px)"), "The existing desktop/tablet Schedule breakpoint must be preserved.");
  assert(scheduleCss.includes("@media(max-width:760px)"), "The existing mobile Schedule breakpoint must be preserved.");
  assert(scheduleCss.includes("@media(max-width:430px)"), "The existing compact-phone Schedule breakpoint must be preserved.");
  assert(scheduleCss.includes(':root[data-theme="dark"] .calendar-switch'), "Schedule must own its calendar grouping switch dark-mode surface.");
  assert(scheduleCss.includes(':root[data-theme="dark"] .calendar-switch button.selected'), "Schedule must own its selected calendar switch dark-mode state.");
  assert(scheduleCss.includes(':root[data-theme="dark"] .calendar-switch span'), "Schedule must own its calendar switch label contrast.");
  assert(!globalCss.includes(".calendar-switch"), "Global styles must not retain Schedule calendar switch selectors.");

  assert(scheduleCss.includes(':root[data-theme="dark"] .schedule-workspace-tabs'), "Schedule tabs must own their dark-mode presentation.");
  assert(scheduleCss.includes(".church-schedule-heading{"), "Church schedule heading base styling must live with the Schedule feature.");
  assert(scheduleCss.includes(".church-schedule-group{"), "Church schedule group base styling must live with the Schedule feature.");
  assert(!globalCss.includes(".church-schedule-heading{"), "Global styles must not retain the Schedule church heading base selector.");
  assert(!globalCss.includes(".church-schedule-group{"), "Global styles must not retain the Schedule church group base selector.");
  assert(scheduleCss.includes(':root[data-theme="dark"] .daily-location-name'), "Schedule daily location labels must use feature-owned dark styling.");
  assert(scheduleCss.includes(':root[data-theme="dark"] .daily-assignee-cell'), "Schedule daily assignment cells must use feature-owned dark styling.");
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
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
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
    '.daily-service-row.role-count-3',
    '.daily-service-row.role-count-2',
    '.app-shell[data-theme="dark"] .daily-location-name',
    '.app-shell[data-theme="dark"] .daily-service-row .daily-assignee-cell',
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
    assert(scheduleCss.includes(selector), "ScheduleWorkspace.css must own " + selector);
    assert(!globalRules.includes(selector), "Global dark-theme CSS must not retain Schedule-owned selector " + selector);
  }

  assert(scheduleCss.includes(".bulk-servant-list{"), "Schedule must own its two-column bulk servant selector.");
  assert(scheduleCss.includes("@media (max-width: 760px){.bulk-servant-list{"), "Schedule must own its tablet-width bulk servant layout.");
  assert(scheduleCss.includes("@media (max-width: 430px){.bulk-servant-list{"), "Schedule must own its compact-phone bulk servant layout.");
  assert(sharedCss.includes(".bulk-servant-list{"), "The reusable bulk servant list base surface must remain in shared CSS.");
  assert(!darkThemeRules.includes(".bulk-servant-list"), "The global dark-theme module must not own Schedule's bulk servant layout.");

  for (const selector of [
    ':root[data-theme="dark"] .message-banner',
    ':root[data-theme="dark"] .bulk-row-action',
  ]) {
    assert(globalRules.includes(selector), "Shared dark-theme presentation must remain global: " + selector);
  }
  assert(scheduleCss.includes("@media (max-width: 760px)"), "Schedule mobile overrides must retain the 760px breakpoint.");
  assert(scheduleCss.includes("@media (max-width: 430px)"), "Schedule compact-phone overrides must retain the 430px breakpoint.");
  assertBalancedCss(scheduleCss, "ScheduleWorkspace.css");
  assertBalancedCss(globalCss, "src/styles/dark-theme.css");
});


Deno.test("Schedule recurring-generation guidance retains readable semantic contrast", async () => {
  const scheduleCss = await readRepoFile("src/features/schedule/components/ScheduleWorkspace.css");
  assert(scheduleCss.includes(':root[data-theme="dark"] .generate-panel .generate-note-title'), "Schedule must explicitly style the generation guidance title in dark mode.");
  assert(scheduleCss.includes("color: var(--text-primary) !important;"), "The generation guidance title must use the dark theme's primary text token.");
  assert(scheduleCss.includes(':root[data-theme="dark"] .generate-panel .generate-note p span'), "Generation guidance descriptions must use a dark-theme secondary text rule.");
});

Deno.test("signup form remains scroll-contained in dark mode and authentication screens omit church marks", async () => {
  const authCss = await readRepoFile("src/features/auth/components/AuthScreens.css");
  assert(/\.auth-card form\.auth-registration\s*\{[^}]*overflow-y:\s*auto\s*!important/s.test(authCss), "The registration form must own a vertical scroll region.");
  assert(/:root\[data-theme="dark"\] \.auth-card form\.auth-registration\s*\{[^}]*overflow-y:\s*auto\s*!important/s.test(authCss), "Dark mode must not override registration scrolling with overflow: visible.");
  assert(authCss.includes("max-height:min(64dvh, 560px)"), "Small-screen registration scrolling must use the dynamic viewport height.");

  for (const path of [
    "src/features/auth/components/AuthScreen.tsx",
    "src/features/auth/components/PasswordRecoveryScreen.tsx",
    "src/features/auth/components/SupabaseSetupScreen.tsx",
  ]) {
    const source = await readRepoFile(path);
    assert(!source.includes("brand-mark"), path + " must not render the church brand mark.");
    assert(!source.includes("Church"), path + " must not import or render the church icon.");
  }
});


Deno.test("C3 status, focus, border and muted-surface colors use semantic tokens", async () => {
  const [globalCss, availabilityCss, scheduleCss, servantCss, tokensCss] = await Promise.all([
    readGlobalStyles(),
    readRepoFile("src/features/availability/components/AvailabilityWorkspace.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
    readRepoFile("src/features/servants/components/ServantInformationPanel.css"),
    readRepoFile("src/styles/tokens.css"),
  ]);

  for (const token of [
    "text-subtle", "border-strong", "surface-muted", "focus-border", "focus-ring",
    "status-success-text", "status-success-bg",
    "status-warning-text", "status-warning-bg",
    "status-danger-text", "status-danger-bg",
  ]) {
    assert(tokensCss.includes("--" + token + ":"), "The semantic token --" + token + " must remain defined.");
  }

  assert(globalCss.includes("color:var(--text-subtle)"), "Shared form labels and secondary headings must use the subtle-text token.");
  assert(globalCss.includes("border:1px solid var(--border-strong)"), "Shared form controls must use the strong-border token.");
  assert(globalCss.includes("border-color:var(--focus-border)"), "Shared form focus states must use the focus-border token.");
  assert(globalCss.includes("box-shadow:0 0 0 3px var(--focus-ring)"), "Shared form focus states must use the focus-ring token.");
  assert(globalCss.includes("background:var(--status-success-bg);color:var(--status-success-text)"), "Positive status chips must use semantic success tokens.");
  assert(globalCss.includes("background:var(--status-danger-bg);color:var(--status-danger-text)"), "Declined status chips must use semantic danger tokens.");
  assert(servantCss.includes("background:var(--status-warning-bg)!important;") && servantCss.includes("color:var(--status-warning-text) !important;"), "Servant account warning states must use the feature-owned semantic warning tokens.");

  assert(availabilityCss.includes(".availability-status.available{color:var(--status-success-text);background:var(--status-success-bg)}"), "Availability success state must use semantic success tokens.");
  assert(availabilityCss.includes(".availability-status.unavailable{color:var(--status-danger-text);background:var(--status-danger-bg)}"), "Availability unavailable state must use semantic danger tokens.");
  assert(availabilityCss.includes("background:var(--surface-muted)"), "Availability muted controls must use the muted-surface token.");

  assert(scheduleCss.includes(".coverage-pill.complete{color:var(--status-success-text);background:var(--status-success-bg)}"), "Schedule coverage success state must use semantic success tokens.");
  assert(scheduleCss.includes("color: var(--status-success-text);"), "Clear assignment feedback must use the semantic success-text token.");
  assert(scheduleCss.includes("border-color:var(--focus-border)"), "Schedule focus states must use the focus-border token.");
  assert(scheduleCss.includes("background:var(--surface-muted)"), "Schedule muted panels must use the muted-surface token.");

  assertBalancedCss(globalCss, "src/style.css");
  assertBalancedCss(availabilityCss, "AvailabilityWorkspace.css");
  assertBalancedCss(scheduleCss, "ScheduleWorkspace.css");
  assertBalancedCss(servantCss, "ServantInformationPanel.css");
});


Deno.test("signup CG-day choices stay legible and contained on mobile", async () => {
  const [authCss, authComponent] = await Promise.all([
    readRepoFile("src/features/auth/components/AuthScreens.css"),
    readRepoFile("src/features/auth/components/AuthScreen.tsx"),
  ]);
  assert(authComponent.includes('className="signup-days-field"'), "Signup CG days must use an isolated fieldset class rather than the shared member-profile selector.");
  assert(authComponent.includes('className="signup-days-options"'), "Signup weekday choices must use their isolated options grid.");
  assert(authCss.includes(".auth-registration .signup-days-field{") && authCss.includes("display:block !important;") && authCss.includes("flex:0 0 auto;"), "The signup fieldset must remain a non-shrinking block in the vertical form flow.");
  assert(authCss.includes(".auth-registration .signup-days-options{") && authCss.includes("grid-template-columns:repeat(2,minmax(0,1fr));"), "CG-day choices must use a bounded two-column grid inside the fieldset.");
  assert(authCss.includes(".auth-registration .signup-days-field legend{") && authCss.includes("display:inline-block;"), "The CG-day legend must remain in the fieldset's normal flow.");
  assert(authCss.includes("min-height:max-content;") && authCss.includes("overflow:visible !important;"), "The signup fieldset must expand to contain every weekday row.");
  assert(authCss.includes("color:var(--text-subtle);"), "The CG-day legend must use the shared subtle-text token.");
  assert(authCss.includes("color:var(--text-subtle) !important;"), "Weekday labels must use the same semantic text color as the legend.");
  assert(authCss.includes("accent-color:var(--accent-primary);"), "Native checkboxes must use the theme accent.");
  assert(authCss.includes("@media(max-width:360px)") && authCss.includes(".signup-days-options{grid-template-columns:minmax(0,1fr)}"), "Very narrow devices must fall back to a single-column CG-day layout.");
  assert(!authCss.includes("flex-basis: 100%"), "CG-day options must not use the overflowing single-column flex layout.");
});

Deno.test("authentication dark card styling has one consolidated rule and registration owns scrolling", async () => {
  const authCss = await readRepoFile("src/features/auth/components/AuthScreens.css");
  const darkCardMarker = ':root[data-theme="dark"] .auth-card{';
  assert(authCss.split(darkCardMarker).length - 1 === 1, "AuthScreens.css must keep one consolidated dark auth-card rule.");
  const darkCard = authCss.slice(authCss.indexOf(darkCardMarker), authCss.indexOf("}", authCss.indexOf(darkCardMarker)));
  assert(darkCard.includes("box-shadow:0 4px 18px rgba(0,0,0,.16);"), "Consolidating the dark card rules must retain the existing shadow.");
  assert(authCss.includes(".auth-card form.auth-registration{"), "The registration form must remain the single owner of its bounded scroll region.");
  assert(!authCss.includes(".auth-registration{max-height:72vh;overflow:auto"), "The superseded generic registration overflow rule must be removed.");
  assert(!authCss.includes(".auth-registration{max-height:68vh}"), "The superseded mobile registration height rule must be removed.");
});


Deno.test("Auth owns disabled signup field styling", async () => {
  const [component, authCss, sharedCss] = await Promise.all([
    readRepoFile("src/features/auth/components/AuthScreen.tsx"),
    readRepoFile("src/features/auth/components/AuthScreens.css"),
    readRepoFile("src/styles/shared-components.css"),
  ]);
  assert(component.includes('"field-disabled"'),
    "Signup role-specific disabled fields must keep their feature-owned state class.");
  assert(authCss.includes(".field-disabled{opacity:.48}"),
    "AuthScreens.css must own the disabled field opacity.");
  assert(authCss.includes(".field-disabled input{background:#eef1f5!important;cursor:not-allowed}"),
    "AuthScreens.css must own the disabled input surface and cursor.");
  assert(!sharedCss.includes(".field-disabled{"),
    "Shared CSS must not retain the Auth-only disabled field styling.");
});


Deno.test("servant account linking opens in a portal dialog instead of inside each record", async () => {
  const [component, styles] = await Promise.all([
    readRepoFile("src/features/servants/components/ServantInformationPanel.tsx"),
    readRepoFile("src/features/servants/components/ServantInformationPanel.css"),
  ]);
  assert(component.includes('import { createPortal } from "react-dom";'), "The account-link dialog must render outside record layout through a portal.");
  assert(component.includes('role="dialog"'), "The account-link dialog must expose dialog semantics.");
  assert(component.includes('aria-modal="true"'), "The account-link dialog must be modal to assistive technology.");
  assert(component.includes('aria-haspopup="dialog"'), "The Link account action must announce that it opens a dialog.");
  assert(component.includes('event.key === "Escape"'), "The account-link dialog must close with Escape.");
  assert(!component.includes("servant-link-panel"), "The account-link form must not remain nested inside every expanded servant record.");
  assert(styles.includes(".servant-link-backdrop{"), "The account-link dialog must have a viewport-level backdrop.");
  assert(styles.includes("z-index:1200;"), "The dialog must appear above app navigation and content.");
});

Deno.test("servant directory controls and record surfaces use active dark theme tokens", async () => {
  const styles = await readRepoFile("src/features/servants/components/ServantInformationPanel.css");
  assert(styles.includes(":root[data-theme=\"dark\"] .servant-record-heading .servant-link-trigger"), "The Link account button must have an explicit dark theme.");
  assert(styles.includes("background:var(--surface-muted) !important;"), "The dark Link account button must use a semantic muted surface.");
  assert(styles.includes(":root[data-theme=\"dark\"] .servant-record-heading .servant-record-summary"), "The servant summary row must have an explicit dark theme.");
  assert(styles.includes("color:var(--status-warning-text) !important;"), "The unlinked chip must use semantic warning text.");
});

Deno.test("signup card and every registration control stay within the mobile viewport", async () => {
  const [authCss, tokensCss] = await Promise.all([
    readRepoFile("src/features/auth/components/AuthScreens.css"),
    readRepoFile("src/styles/tokens.css"),
  ]);
  assert(authCss.includes("box-sizing:border-box;width:min(420px,100%)"), "The authentication card width must include its padding.");
  assert(authCss.includes("overflow-x:clip"), "The auth page must prevent horizontal viewport spill.");
  assert(authCss.includes("padding:7px 9px 12px"), "The registration form must reserve an inner gutter for focus rings.");
  assert(authCss.includes("max-width:100%;min-width:0"), "Registration controls must be bounded by the card width.");
  assert(tokensCss.includes("--surface-control: #ffffff;"), "The light theme must define a control surface token.");
  assert(tokensCss.includes("--surface-control: #111c2e;"), "The dark theme must define a control surface token.");
  assert(authCss.includes("background:var(--surface-control) !important;"), "Dark signup selects and textareas must use the dark control surface.");
  assert(authCss.includes("font-size:16px!important;"), "Mobile auth controls must avoid iOS automatic page zoom.");
  assert(authCss.includes("box-shadow:inset 0 0 0 2px var(--focus-border)!important;"), "Auth focus rings must remain inside their fields.");
  assert(!authCss.includes("outline-offset: 3px !important;"), "The superseded outer focus ring must be removed.");
});


Deno.test("global dark controls use one shared theme surface across generic and content forms", async () => {
  const globalCss = await readGlobalStyles();
  assert(!globalCss.includes("background:#111a2b!important;"), "The superseded dark control surface must be removed.");
  assert(!globalCss.includes("background:#111c2e!important;"), "The final dark control surface must use semantic tokens.");
  assert(globalCss.includes("background:var(--surface-control)!important;"), "Generic dark controls must use the active control-surface token.");
  assert(globalCss.includes("color:var(--text-primary)!important;"), "Dark content controls must use the active primary text token.");
  assert(globalCss.includes("border-color:var(--border-strong)!important;"), "Dark controls must use the shared border token.");
  assertBalancedCss(globalCss, "src/style.css");
});

Deno.test("Servant Information owns its account chips and status action theme", async () => {
  const [component, servantCss, sharedCss, darkCss] = await Promise.all([
    readRepoFile("src/features/servants/components/ServantInformationPanel.tsx"),
    readRepoFile("src/features/servants/components/ServantInformationPanel.css"),
    readRepoFile("src/styles/shared-components.css"),
    readRepoFile("src/styles/dark-theme.css"),
  ]);
  assert(component.includes("servant-account-chip"), "Servant Information must continue to render its account-link status chip.");
  assert(component.includes("servant-status-toggle"), "Servant Information must continue to render its record state action.");
  assert(servantCss.includes(".servant-account-chip{"), "Servant Information must own the status chip base styling.");
  assert(servantCss.includes("@media(max-width:600px)"), "Servant Information must retain the compact chip size on mobile.");
  assert(servantCss.includes(':root[data-theme="dark"] .servant-account-chip.linked'), "Servant Information must own its linked dark status.");
  assert(servantCss.includes(':root[data-theme="dark"] .servant-account-chip.unlinked'), "Servant Information must own its unlinked dark status.");
  assert(servantCss.includes(".servant-status-toggle.danger"), "Servant Information must own its destructive status action styling.");
  assert(servantCss.includes(':root[data-theme="dark"] .servant-status-toggle.danger'), "Servant Information must own its destructive dark status action.");
  assert(!sharedCss.includes(".servant-account-chip"), "Shared CSS must not retain Servant Information status chip rules.");
  assert(!darkCss.includes(".servant-account-chip"), "Global dark CSS must not retain Servant Information status chip rules.");
  assert(!darkCss.includes(".servant-status-toggle"), "Global dark CSS must not retain Servant Information status action rules.");
  assertBalancedCss(servantCss, "ServantInformationPanel.css");
});

Deno.test("People, Servant Information and Member Profile own their presentation", async () => {
  const [
    globalDark,
    requestsPanel,
    requestsCss,
    servantPanel,
    servantCss,
    memberPanel,
    memberCss,
    sharedComponentsCss,
  ] = await Promise.all([
    readRepoFile("src/styles/dark-theme.css"),
    readRepoFile("src/features/requests/components/RequestsPanel.tsx"),
    readRepoFile("src/features/requests/components/RequestsInbox.css"),
    readRepoFile("src/features/servants/components/ServantInformationPanel.tsx"),
    readRepoFile("src/features/servants/components/ServantInformationPanel.css"),
    readRepoFile("src/features/auth/components/MemberProfilePanel.tsx"),
    readRepoFile("src/features/auth/components/MemberProfilePanel.css"),
    readRepoFile("src/styles/shared-components.css"),
  ]);

  for (const legacySelector of [
    ".person-row",
    ".people-toolbar",
    ".person-name",
    ".servant-profile-card",
    ".servant-filter-card",
    ".servant-preference-form",
    ".servant-info-filters",
    ".servant-summary-metric",
    ".servant-metric-card",
    ".member-verification-warning",
    ".days-field",
  ]) {
    assert(!globalDark.includes(legacySelector), "Legacy feature selector " + legacySelector + " must not remain in the global dark theme.");
  }

  assert(requestsPanel.includes('className="people-list"'), "The Requests panel must continue rendering its people list.");
  assert(requestsPanel.includes('import "./RequestsInbox.css";'), "RequestsPanel must import its feature stylesheet.");
  assert(sharedComponentsCss.includes(".people-list{"),
    "The people-list base surface must remain shared by Requests and Availability.");
  assert(requestsCss.includes(":root[data-theme=\"dark\"] .requests-content-card .people-list{"),
    "Requests must retain its transparent people-list surface inside the request card.");
  assert(!/(^|\n)\.people-list\s*\{/.test(requestsCss),
    "RequestsInbox.css must not duplicate the shared people-list base surface.");
  for (const selector of [
    ".person-row{", ".person-row:last-child{",
    ".person-name{", ".person-name b,.person-name small{", ".person-name b{", ".person-name small{",
  ]) {
    assert(requestsCss.includes(selector), "RequestsInbox.css must own " + selector);
    assert(!sharedComponentsCss.includes(selector), "Shared CSS must not retain Requests-owned selector " + selector);
  }
  assert(globalDark.includes(':root[data-theme="dark"] .people-list{'),
    "The reusable people-list primitive must have a shared dark surface for Availability as well.");
  assert(!globalDark.includes(':root[data-theme="dark"] .person-row{'),
    "Requests-specific row dark styling must remain feature-owned.");
  assert(requestsCss.includes(':root[data-theme="dark"] .requests-content-card .person-row'), "RequestsInbox.css must own its scoped person-row compatibility styling.");

  assert(servantPanel.includes('import "./ServantInformationPanel.css";'), "Servant Information must import its feature stylesheet.");
  for (const selector of [
    ':root[data-theme="dark"] .servant-directory-block',
    ':root[data-theme="dark"] .servant-record',
    ':root[data-theme="dark"] .servant-summary-section',
    ':root[data-theme="dark"] .servant-kpi',
  ]) {
    assert(servantCss.includes(selector), "ServantInformationPanel.css must own " + selector);
    assert(!globalDark.includes(selector), "Global dark theme must not own " + selector);
  }

  assert(memberPanel.includes('import "./MemberProfilePanel.css";'), "Member Profile must import its feature stylesheet.");
  assert(memberPanel.includes('className="days-field"'), "Member Profile must continue rendering the CG days field.");
  assert(memberCss.includes(".days-field{"), "MemberProfilePanel.css must own the CG days field base surface.");
  assert(memberCss.includes(".days-field legend{"), "MemberProfilePanel.css must own the CG days legend base style.");
  assert(memberCss.includes(".days-field label{"), "MemberProfilePanel.css must own the CG days option base style.");
  assert(memberCss.includes(".days-field input{"), "MemberProfilePanel.css must own the CG days checkbox base style.");
  assert(!sharedComponentsCss.includes(".days-field{"), "Shared CSS must not retain the Member Profile fieldset base rules.");
  assert(memberCss.includes(".profile-edit-grid .days-field"), "MemberProfilePanel.css must own the CG days field layout.");
  assert(memberCss.includes(".profile-edit-grid .days-field label"), "MemberProfilePanel.css must own the CG days option layout.");
  assert(memberCss.includes("@media (max-width: 760px)"), "Member Profile must retain its responsive field layout.");
  assertBalancedCss(requestsCss, "RequestsInbox.css");
  assertBalancedCss(servantCss, "ServantInformationPanel.css");
  assertBalancedCss(memberCss, "MemberProfilePanel.css");
  assertBalancedCss(globalDark, "dark-theme.css");
});


Deno.test("Servant Information has no dead inline link panel or competing dark record overrides", async () => {
  const styles = await readRepoFile("src/features/servants/components/ServantInformationPanel.css");
  assert(!styles.includes(".servant-link-panel"), "The old inline account-link panel styles must be removed.");
  assert(!styles.includes("#1b2437"), "The superseded Servant Information card color must be removed.");
  assert(styles.includes("background:var(--accent-soft);color:var(--accent-hover)"), "The avatar must use the shared accent palette in both themes.");
  assert(styles.split(':root[data-theme="dark"] .servant-record-detail{').length - 1 === 1, "Dark servant detail styling must be consolidated.");
  assertBalancedCss(styles, "ServantInformationPanel.css");
});


Deno.test("Audit dark row surfaces and muted labels have one final declaration", async () => {
  const css = await readRepoFile("src/features/audit/components/AuditPanel.css");
  assert(css.split(':root[data-theme="dark"] .audit-row{').length - 1 === 1, "Audit rows must have one dark surface rule.");
  assert(css.includes("background:#1b2437!important;"), "The effective Audit row background must be preserved.");
  assert(css.includes("border-color:#3b4b65!important;"), "The effective Audit row border must be preserved.");
  assert(css.includes("color:#b9c6da!important;"), "The final Audit muted text color must be preserved.");
  assert(css.includes("box-shadow:0 4px 18px rgba(0,0,0,.16);"), "The Audit row shadow must be preserved.");
  assertBalancedCss(css, "AuditPanel.css");
});

Deno.test("Push notification card dark styling has one consolidated final rule", async () => {
  const css = await readRepoFile("src/features/notifications/components/PushNotificationSettings.css");
  assert(css.split(':root[data-theme="dark"] .push-settings-card{').length - 1 === 1, "Push settings must have one dark card rule.");
  assert(css.includes("background:#1b263a!important;"), "The final push card background must be preserved.");
  assert(css.includes("border-color:#3a4963!important;"), "The final push card border must be preserved.");
  assert(css.includes("color:#edf2fa!important;"), "The final push card text color must be preserved.");
  assert(css.includes("box-shadow:0 5px 18px rgba(0,0,0,.16);"), "The final push card shadow must be preserved.");
  assertBalancedCss(css, "PushNotificationSettings.css");
});

Deno.test("Statistics dark cards retain final metric surfaces without duplicate root overrides", async () => {
  const css = await readRepoFile("src/features/statistics/components/StatisticsPanel.css");
  assert(css.split(':root[data-theme="dark"] .stat-card{').length - 1 === 1, "Stat cards must have one root dark rule.");
  assert(css.split(':root[data-theme="dark"] .stats-servant-card{').length - 1 === 1, "Servant statistic cards must have one root fallback rule.");
  assert(css.split(':root[data-theme="dark"] .location-stat{').length - 1 === 1, "Location statistic cards must have one dark rule.");
  assert(css.includes("background:#222f46!important;"), "The effective standard statistic card surface must be preserved.");
  assert(css.includes("background: #26364f !important;"), "The final location metric surface must be preserved.");
  assert(css.includes("background: #1d2a40 !important;"), "The app-shell-specific servant metric surface must be preserved.");
  assert(css.includes(".location-stat-list{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}"),
    "Location metrics must have one consolidated three-column base layout.");
  assert(css.includes(".location-stat{display:flex;justify-content:space-between;align-items:center;min-width:0;min-height:64px;padding:12px 14px;border:1px solid var(--line);border-radius:10px;background:#f8f9fc;gap:10px;font-size:13px;overflow-wrap:anywhere}"),
    "Location metric cards must retain their final responsive, bordered light surface in one base rule.");
  assert(css.split(".location-stat-list{").length - 1 === 2,
    "Location metrics must have exactly one base rule and one mobile override.");
  const baseLocationLabelRules = css.match(/^\s*\.location-stat span\s*\{/gm) ?? [];
  assert(baseLocationLabelRules.length === 1,
    "Location metric labels must have one base wrapping rule.");
  assert(css.split(':root[data-theme="dark"] .location-stat span{').length - 1 === 1,
    "Location metric labels must have one dark-mode color rule.");
  assert(!css.includes("background:#f7f8fb;padding:13px;border-radius:9px"),
    "The superseded location metric card surface must be removed.");
  assertBalancedCss(css, "StatisticsPanel.css");
});

Deno.test("Member profile dark theme does not retain superseded form and fieldset color rules", async () => {
  const css = await readRepoFile("src/features/auth/components/MemberProfilePanel.css");
  assert(!css.includes("background:#1b2437!important;"), "The fully overridden member form surface must be removed.");
  assert(css.includes("background: #202f46 !important;"), "The current member CG-day fieldset background must be preserved.");
  assert(css.includes("color:#edf3fb!important;"), "Member CG-day legend and labels must retain the final contrast color.");
  assert(!css.includes("color: #dbe5f2 !important;"), "The superseded member weekday label color must be removed.");
  assertBalancedCss(css, "MemberProfilePanel.css");
});



Deno.test("App shell, sidebar, header and mobile navigation own their presentation", async () => {
  const [
    layout, globalCss, shellCss,
    sidebarComponent, sidebarCss,
    headerComponent, headerCss,
    mobileComponent, mobileCss,
  ] = await Promise.all([
    readRepoFile("src/app/components/AppLayout.tsx"),
    readGlobalStyles(),
    readRepoFile("src/app/components/AppShell.css"),
    readRepoFile("src/app/components/Sidebar.tsx"),
    readRepoFile("src/app/components/Sidebar.css"),
    readRepoFile("src/app/components/AppHeader.tsx"),
    readRepoFile("src/app/components/AppHeader.css"),
    readRepoFile("src/app/components/MobileNavigation.tsx"),
    readRepoFile("src/app/components/MobileNavigation.css"),
  ]);
  assert(layout.includes('import "./AppShell.css";'), "AppLayout must import its shell frame stylesheet.");
  assert(sidebarComponent.includes('import "./Sidebar.css";'), "Sidebar must import its feature stylesheet.");
  assert(headerComponent.includes('import "./AppHeader.css";'), "AppHeader must import its feature stylesheet.");
  assert(mobileComponent.includes('import "./MobileNavigation.css";'), "MobileNavigation must import its feature stylesheet.");

  for (const selector of [
    ':root[data-theme="dark"] .app-shell{',
    ':root[data-theme="dark"] .main-area{',
    ':root[data-theme="dark"] .content{',
  ]) {
    assert(shellCss.includes(selector), "AppShell.css must own " + selector);
    assert(!globalCss.includes(selector), "Global dark-theme CSS must not retain " + selector);
  }

  for (const selector of [
    ".sidebar{", ".nav-item{", ".sidebar .brand-sound-identity{",
    ':root[data-theme="dark"] .nav-item{',
    ':root[data-theme="dark"] .nav-item.active,',
    ".user-chip{",
  ]) {
    assert(sidebarCss.includes(selector), "Sidebar.css must own " + selector);
    assert(!globalCss.includes(selector), "Global CSS must not retain Sidebar selector " + selector);
  }

  for (const selector of [
    ".topbar{", ".topbar h1{", ".top-actions{", ".role-tag{", ".theme-toggle{",
    ':root[data-theme="dark"] .role-tag{',
  ]) {
    assert(headerCss.includes(selector), "AppHeader.css must own " + selector);
    assert(!globalCss.includes(selector), "Global CSS must not retain AppHeader selector " + selector);
  }

  for (const selector of [
    ".mobile-bottom-nav{", ".mobile-nav-item{", ".mobile-nav-badge{",
    ".mobile-more-backdrop{", ".mobile-more-menu{", ".mobile-more-heading{",
    ':root[data-theme="dark"] .mobile-bottom-nav{',
    ':root[data-theme="dark"] .mobile-nav-item{',
    ':root[data-theme="dark"] .mobile-more-menu button{',
    ':root[data-theme="dark"] .mobile-more-menu .mobile-more-signout{',
  ]) {
    assert(mobileCss.includes(selector), "MobileNavigation.css must own " + selector);
    assert(!globalCss.includes(selector), "Global CSS must not retain MobileNavigation selector " + selector);
  }

  assert(mobileCss.includes("background:rgba(24,35,55,.98)!important;"), "The effective mobile navigation surface must be retained.");
  assert(mobileCss.includes("background:#1b2437!important;"), "The final dark More-menu surface must be retained.");
  assert(mobileCss.includes("color:#ffb8c0!important;"), "The effective dark sign-out color must be retained.");
  assert(headerCss.includes("background:#182238!important;"), "The effective dark topbar surface must be retained.");
  assert(shellCss.split("margin-left:0").length - 1 === 1, "The mobile shell offset must have one consolidated rule.");
  assert(shellCss.includes("padding:22px 15px calc(92px + env(safe-area-inset-bottom))"), "The content's mobile padding must preserve bottom-navigation safe-area clearance.");
  assert(!shellCss.includes("padding:22px 15px 45px"), "The superseded mobile content padding must be removed.");
  for (const selector of [".sidebar", ".nav-item", ".topbar", ".mobile-bottom-nav", ".mobile-more-menu"]) {
    assert(!shellCss.includes(selector), "AppShell.css must not retain component-owned selector " + selector);
  }

  for (const [css, name] of [
    [shellCss, "AppShell.css"],
    [sidebarCss, "Sidebar.css"],
    [headerCss, "AppHeader.css"],
    [mobileCss, "MobileNavigation.css"],
  ] as const) assertBalancedCss(css, name);
  assertBalancedCss(globalCss, "global styles");
});


Deno.test("shared dark secondary buttons and action controls have one effective rule", async () => {
  const [css, scheduleCss] = await Promise.all([
    readGlobalStyles(),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
  ]);
  const normalizedCss = css.replace(/\s+/g, "");
  assert(normalizedCss.split(':root[data-theme="dark"].btn.secondary,:root[data-theme="dark"].icon-btn,:root[data-theme="dark"].bulk-row-action{').length - 1 === 1,
    "The base shared button/action group should occur once.");
  assert(normalizedCss.split(':root[data-theme="dark"].btn.secondary:hover,:root[data-theme="dark"].icon-btn:hover,:root[data-theme="dark"].bulk-row-action:hover{').length - 1 === 1,
    "The shared button/action hover group should occur once.");
  assert(normalizedCss.includes("background:#283750!important;color:#e5ebf6!important;border-color:#465670!important;"),
    "The final shared button palette must be retained.");
  assert(normalizedCss.includes("background:#364764!important;color:#fff!important"),
    "The final shared hover palette must be retained.");
  assert(!css.includes("background:#26324a;border-color:#3c4963;color:#dbe4f5"),
    "The superseded bulk-row action palette must be removed.");
  assert(css.split(':root[data-theme="dark"] .bulk-row-action.danger{').length - 1 === 1,
    "The explicit dangerous action treatment must remain unique.");
  assert(scheduleCss.includes(":root[data-theme=\"dark\"] .generate-toggle-hint{"),
    "Schedule must keep the generation hint's separate dark-mode treatment.");
  assert(!css.includes(".action-dialog .btn.secondary{"),
    "The superseded action-dialog secondary button override must be removed.");
  assert(!css.includes(".schedule-overview-shortcuts .btn.secondary{"),
    "The superseded schedule shortcut secondary button override must be removed.");
  assertBalancedCss(css, "src/style.css");
});


Deno.test("Requests and Inbox own their dark card and heading presentation", async () => {
  const [requestsPanel, inbox, globalCss, requestsCss] = await Promise.all([
    readRepoFile("src/features/requests/components/RequestsPanel.tsx"),
    readRepoFile("src/features/requests/components/ServantInbox.tsx"),
    readGlobalStyles(),
    readRepoFile("src/features/requests/components/RequestsInbox.css"),
  ]);
  assert(requestsPanel.includes('import "./RequestsInbox.css";'), "RequestsPanel must import the shared Requests feature stylesheet.");
  assert(inbox.includes('import "./RequestsInbox.css";'), "ServantInbox must import the shared Requests feature stylesheet.");
  assert(globalCss.includes(".status-chip{"), "Global shared styles must own the status chip base presentation.");
  for (const selector of [".status-chip.published", ".status-chip.approved", ".status-chip.confirmed", ".status-chip.pending", ".status-chip.declined"]) {
    assert(globalCss.includes(selector), "Global shared styles must retain the status chip variant " + selector + ".");
  }
  for (const selector of [':root[data-theme="dark"] .status-chip{', ':root[data-theme="dark"] .status-chip.published,', ':root[data-theme="dark"] .status-chip.draft,', ':root[data-theme="dark"] .status-chip.declined{']) {
    assert(globalCss.includes(selector), "Global dark theme must own shared status chip selector " + selector);
  }
  assert(!requestsCss.includes(".status-chip"), "RequestsInbox.css must not duplicate status chip styles shared with Schedule.");
  for (const selector of [
    ':root[data-theme="dark"] .requests-content-card{',
    ':root[data-theme="dark"] .requests-content-heading{',
    ':root[data-theme="dark"] .requests-content-heading h2{',
    ':root[data-theme="dark"] .requests-content-heading span,',
    ':root[data-theme="dark"] .requests-content-card .people-list{',
    ':root[data-theme="dark"] .requests-content-card .person-row{',
  ]) {
    assert(requestsCss.includes(selector), "RequestsInbox.css must own " + selector);
    assert(!globalCss.includes(selector), "Global style.css must not retain " + selector);
  }
  assert(requestsCss.includes("background:#1b263a!important;"), "The final request card background must be preserved.");
  assert(requestsCss.includes("border-bottom:1px solid #3b4b65!important;"), "The final request heading divider must be preserved.");
  assert(requestsCss.includes("color:#f3f6fc!important;"), "The final request heading contrast must be preserved.");
  assert(requestsCss.includes("color:#bdcbe0!important;"), "The final muted request text color must be preserved.");
  const hasGlobalRequestsDarkRule = globalCss.split("{").some(rule => {
    const selector = rule.slice(rule.lastIndexOf("}") + 1);
    return selector.includes(':root[data-theme="dark"]') && [
      ".inbox-item", ".inbox-intro", ".inbox-status", ".servant-inbox",
      ".requests-panel", ".requests-content", ".requests-section-heading",
      ".request-main", ".request-row", ".servant-requests-section",
    ].some(target => selector.includes(target));
  });
  assert(!hasGlobalRequestsDarkRule, "Global styles must not retain Requests/Inbox feature dark selectors.");

  for (const selector of [
    ':root[data-theme="dark"] .requests-section-heading{',
    ':root[data-theme="dark"] .request-main b{',
    ':root[data-theme="dark"] .servant-requests-section .request-row{',
  ]) {
    assert(requestsCss.includes(selector), "RequestsInbox.css must own " + selector);
    assert(!globalCss.includes(selector), "Global style.css must not retain " + selector);
  }
  assert(requestsCss.includes("border-top-color:#394862!important;"), "Request section heading top border must be preserved.");
  assert(requestsCss.includes("color:#f1f5fb!important"), "Request main heading contrast must be preserved.");
  assert(requestsCss.includes("background:transparent!important;border-bottom-color:#3b4b65!important"), "Request rows must retain their transparent dark surface.");

  assertBalancedCss(requestsCss, "RequestsInbox.css");
  assertBalancedCss(globalCss, "src/style.css");
});


Deno.test("Requests feature owns its servant inbox dark layout and card treatment", async () => {
  const [inbox, globalCss, requestsCss] = await Promise.all([
    readRepoFile("src/features/requests/components/ServantInbox.tsx"),
    readGlobalStyles(),
    readRepoFile("src/features/requests/components/RequestsInbox.css"),
  ]);
  assert(inbox.includes('import "./RequestsInbox.css";'), "ServantInbox must import RequestsInbox.css.");
  for (const selector of [
    ':root[data-theme="dark"] .servant-inbox{',
    ':root[data-theme="dark"] .inbox-intro{',
    ':root[data-theme="dark"] .inbox-intro h2{',
    ':root[data-theme="dark"] .inbox-intro p{',
    ':root[data-theme="dark"] .inbox-intro > .inbox-unread-count{',
    ':root[data-theme="dark"] .inbox-item{',
    ':root[data-theme="dark"] .inbox-item.unread{',
    ':root[data-theme="dark"] .inbox-item + .inbox-item{',
  ]) {
    assert(requestsCss.includes(selector), "RequestsInbox.css must own " + selector);
  }
  assert(requestsCss.includes("background: #202f46 !important;"), "Inbox card surface must be retained.");
  assert(!globalCss.includes(':root[data-theme="dark"] .inbox-item{\\n  background: #202f46 !important;'),
    "The final servant inbox card surface must not remain global.");
  assert(requestsCss.includes("background: #292744 !important;"), "Unread inbox surface must be retained.");
  assert(!globalCss.includes(':root[data-theme="dark"] .inbox-item.unread{\\n  background: #292744 !important;'),
    "The final unread servant inbox surface must not remain global.");
  assert(requestsCss.includes("@media (max-width: 760px)"), "Mobile inbox layout overrides must be retained.");
  assert(!globalCss.includes(":root[data-theme=\"dark\"] .inbox-intro > .inbox-unread-count{\n    flex: 0 0 auto;"),
    "Mobile inbox count alignment must not remain global.");
  assertBalancedCss(requestsCss, "RequestsInbox.css");
  assertBalancedCss(globalCss, "src/style.css");
});


Deno.test("Statistics owns its table layout and light/dark presentation", async () => {
  const [component, globalCss, statisticsCss] = await Promise.all([
    readRepoFile("src/features/statistics/components/StatisticsPanel.tsx"),
    readGlobalStyles(),
    readRepoFile("src/features/statistics/components/StatisticsPanel.css"),
  ]);

  assert(component.includes('import "./StatisticsPanel.css";'),
    "StatisticsPanel must import its feature-owned table stylesheet.");
  assert(!globalCss.includes(".stats-table"),
    "Global CSS must not retain Statistics table layout or theme overrides.");

  for (const selector of [
    ".stats-table-wrap{",
    ".stats-table{",
    ".stats-table th,.stats-table td{",
    ".stats-table th{",
    ".stats-table td:not(:first-child),.stats-table th:not(:first-child){",
    ".stats-table tbody tr:last-child td{",
    ".stats-table td{",
    ':root[data-theme="dark"] .stats-table-wrap{',
    ':root[data-theme="dark"] .stats-table th{',
    ':root[data-theme="dark"] .stats-table td{',
  ]) {
    assert(statisticsCss.includes(selector),
      "StatisticsPanel.css must own " + selector + ".");
  }

  assert(statisticsCss.includes("min-width:520px"),
    "The desktop table minimum width and horizontal scroll behavior must be preserved.");
  assert(statisticsCss.includes("background:#202f46!important;"),
    "The final dark Statistics table surface must be retained.");
  assert(statisticsCss.includes("background:#293951!important;"),
    "The final dark Statistics table header surface must be retained.");
  assert(statisticsCss.includes("color:#e2e9f4!important;"),
    "Dark table body text contrast must be retained.");
  assertBalancedCss(statisticsCss, "StatisticsPanel.css");
  assertBalancedCss(globalCss, "src/style.css");
});


Deno.test("Notification history belongs to Requests and obsolete global surfaces are removed", async () => {
  const [requestsPanel, requestsCss, globalCss, statisticsPanel, statisticsCss, pushSettings, pushSettingsCss] = await Promise.all([
    readRepoFile("src/features/requests/components/RequestsPanel.tsx"),
    readRepoFile("src/features/requests/components/RequestsInbox.css"),
    readGlobalStyles(),
    readRepoFile("src/features/statistics/components/StatisticsPanel.tsx"),
    readRepoFile("src/features/statistics/components/StatisticsPanel.css"),
    readRepoFile("src/features/notifications/components/PushNotificationSettings.tsx"),
    readRepoFile("src/features/notifications/components/PushNotificationSettings.css"),
  ]);

  assert(requestsPanel.includes('className="requests-content-card notification-history-section"'),
    "RequestsPanel must own the notification history section.");
  assert(requestsPanel.includes('className="notification-history-list"'),
    "RequestsPanel must render the feature-owned notification history list.");
  assert(requestsCss.includes(".notification-history-list") && requestsCss.includes("display:grid;gap:10px"),
    "RequestsInbox.css must own the notification history list layout.");
  assert(requestsCss.includes(':root[data-theme="dark"] .notification-history-list'),
    "RequestsInbox.css must own notification history dark-mode spacing.");
  assert(requestsCss.includes("gap:12px!important"),
    "The existing dark notification history spacing must be preserved.");
  assert(requestsCss.includes(':root[data-theme="dark"] .requests-content-card{'),
    "RequestsInbox.css must own the notification history card surface through its shared card class.");
  assert(requestsCss.includes(':root[data-theme="dark"] .requests-content-heading h2{'),
    "RequestsInbox.css must own the notification history heading contrast.");
  assert(requestsCss.includes(".notification-history-section .inbox-item"),
    "RequestsInbox.css must own notification history item styling.");

  assert(!globalCss.includes(".notification-history-section"),
    "Global styles must not retain Requests notification history selectors.");
  assert(!globalCss.includes(".notification-history-list"),
    "Global styles must not retain notification history list overrides.");
  assert(!globalCss.includes(".statistics-panel"),
    "Global styles must not retain the unused legacy Statistics panel selector.");
  for (const selector of [
    ".stats-grid", ".stat-card", ".location-stat", ".fairness-metrics",
    ".push-settings-card", ".notification-preference-grid",
  ]) {
    assert(!globalCss.includes(selector),
      "Global styles must not retain feature-owned Notifications/Statistics selector " + selector + ".");
  }
  assert(pushSettings.includes('import "./PushNotificationSettings.css";'),
    "PushNotificationSettings must import its feature-owned stylesheet.");
  assert(pushSettingsCss.includes(':root[data-theme="dark"] .push-settings-card{'),
    "PushNotificationSettings.css must own its dark card surface.");

  assert(statisticsPanel.includes('className="stats-grid stats-grid-wide"'),
    "StatisticsPanel must continue to render its feature-owned metric grid.");
  assert(statisticsCss.includes(':root[data-theme="dark"] .stat-card{'),
    "StatisticsPanel.css must continue to own dark metric-card presentation.");
  assertBalancedCss(requestsCss, "RequestsInbox.css");
  assertBalancedCss(statisticsCss, "StatisticsPanel.css");
  assertBalancedCss(globalCss, "global styles");
});


Deno.test("Unrendered legacy control-center surfaces are absent from shared and dark styles", async () => {
  const [sharedCss, darkCss] = await Promise.all([
    readRepoFile("src/styles/shared-components.css"),
    readRepoFile("src/styles/dark-theme.css"),
  ]);
  for (const selector of [
    ".admin-control-center",
    ".control-center-head",
    ".control-center-grid",
    ".profile-card",
    ".inbox-settings-card",
    ".location-stat-card",
  ]) {
    assert(!sharedCss.includes(selector), "Shared CSS must not retain unused legacy surface " + selector);
    assert(!darkCss.includes(selector), "Dark-theme CSS must not retain unused legacy surface " + selector);
  }
  assertBalancedCss(sharedCss, "shared-components.css");
  assertBalancedCss(darkCss, "dark-theme.css");
});

Deno.test("status chips remain shared by Schedule and Requests", async () => {
  const [schedule, requests, sharedCss, darkCss, requestsCss] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleDisplayComponents.tsx"),
    readRepoFile("src/features/requests/components/RequestsPanel.tsx"),
    readRepoFile("src/styles/shared-components.css"),
    readRepoFile("src/styles/dark-theme.css"),
    readRepoFile("src/features/requests/components/RequestsInbox.css"),
  ]);

  assert(schedule.includes("status-chip"), "Schedule must retain its published/draft status chip.");
  assert(requests.includes("status-chip"), "Requests must retain its approval status chip.");
  assert(sharedCss.includes(".status-chip{"), "The status chip base must remain in shared-components.css.");
  assert(darkCss.includes(':root[data-theme="dark"] .status-chip{'),
    "The shared dark status palette must remain in dark-theme.css.");
  assert(!requestsCss.includes(".status-chip{"),
    "RequestsInbox.css must not duplicate the status-chip base shared with Schedule.");
  assert(!requestsCss.includes(':root[data-theme="dark"] .status-chip'),
    "RequestsInbox.css must not duplicate the shared dark status variants.");
  assertBalancedCss(sharedCss, "shared-components.css");
  assertBalancedCss(darkCss, "dark-theme.css");
  assertBalancedCss(requestsCss, "RequestsInbox.css");
});

Deno.test("Schedule owns the card actions rendered by ScheduleDisplayComponents", async () => {
  const [component, scheduleCss, sharedCss, darkCss] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleDisplayComponents.tsx"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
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

Deno.test("shared component primitives keep one canonical base rule", async () => {
  const css = await readRepoFile("src/styles/shared-components.css");
  for (const selector of [".brand-mark{", ".modal-actions{"]) {
    assert(css.split(selector).length - 1 === 1,
      "Shared primitive must have one canonical base rule: " + selector);
  }
  assert(css.includes(".brand-mark{width:42px;height:42px;flex:0 0 42px;"),
    "Brand mark must retain its fixed flex basis in the canonical rule.");
  assert(css.includes(".filter-panel{box-sizing:border-box;max-width:100%;"),
    "Filter panel sizing must remain in the canonical base rule.");
  assert(!css.includes(".filter-panel{box-sizing:border-box;max-width:100%;}"),
    "Filter panel sizing must not remain as a duplicate override.");
  assert(css.includes(".modal-actions{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;"),
    "Modal actions must retain wrapping in their canonical base rule.");
  assert(css.includes("font-size:12px;display:block;line-height:1.55;overflow-wrap:anywhere}"),
    "Message banner must retain its final base layout and wrapping behavior.");
  assert(css.split("@keyframes spin{").length - 1 === 1,
    "The shared spin keyframes must have one canonical definition.");
  assert(!css.includes("display:flex;justify-content:space-between;align-items:center}.message{"),
    "Superseded message-banner flex declarations must be removed.");
  assertBalancedCss(css, "shared-components.css");
});

Deno.test("App Shell owns its app-level offline status banner", async () => {
  const [app, layout, appShellCss, sharedCss, darkCss] = await Promise.all([
    readRepoFile("src/App.tsx"),
    readRepoFile("src/app/components/AppLayout.tsx"),
    readRepoFile("src/app/components/AppShell.css"),
    readRepoFile("src/styles/shared-components.css"),
    readRepoFile("src/styles/dark-theme.css"),
  ]);

  assert(app.includes('className="offline-status-banner"'),
    "App must continue to render the offline status message.");
  assert(layout.includes('import "./AppShell.css";'),
    "AppLayout must load the stylesheet that owns the app-level banner.");
  assert(layout.includes('<main className="content">{children}</main>'),
    "The offline status banner must remain inside the App Shell content region.");
  assert(appShellCss.includes(".offline-status-banner{"),
    "AppShell.css must own the offline status banner base layout.");
  assert(appShellCss.includes(".offline-status-banner svg{"),
    "AppShell.css must own the offline icon alignment.");
  assert(appShellCss.includes(':root[data-theme="dark"] .offline-status-banner{'),
    "AppShell.css must own the offline status banner dark surface.");
  assert(!sharedCss.includes(".offline-status-banner"),
    "Shared CSS must not retain the App Shell offline banner.");
  assert(!darkCss.includes(".offline-status-banner"),
    "Global dark-theme CSS must not retain the App Shell offline banner.");
  assertBalancedCss(appShellCss, "AppShell.css");
  assertBalancedCss(sharedCss, "shared-components.css");
  assertBalancedCss(darkCss, "dark-theme.css");
});

Deno.test("Auth owns the form stack used by sign-in and password recovery", async () => {
  const [authScreen, recovery, authCss, sharedCss, darkCss] = await Promise.all([
    readRepoFile("src/features/auth/components/AuthScreen.tsx"),
    readRepoFile("src/features/auth/components/PasswordRecoveryScreen.tsx"),
    readRepoFile("src/features/auth/components/AuthScreens.css"),
    readRepoFile("src/styles/shared-components.css"),
    readRepoFile("src/styles/dark-theme.css"),
  ]);

  assert(authScreen.includes('import "./AuthScreens.css";'),
    "AuthScreen must import AuthScreens.css.");
  assert(recovery.includes('import "./AuthScreens.css";'),
    "PasswordRecoveryScreen must import AuthScreens.css.");
  assert(authScreen.includes('className="stack auth-registration"'),
    "The registration form must retain the shared Auth stack layout.");
  assert(recovery.includes('className="stack"'),
    "Password recovery must retain the Auth stack layout.");
  assert(authCss.includes(".stack{display:flex;flex-direction:column;gap:13px}"),
    "AuthScreens.css must own the form stack layout.");
  assert(authCss.includes(".stack label{"),
    "AuthScreens.css must own form stack label layout.");
  assert(authCss.includes(".stack input{"),
    "AuthScreens.css must own form stack input defaults.");
  assert(authCss.includes(':root[data-theme="dark"] .auth-card .stack label{'),
    "AuthScreens.css must own Auth stack label contrast in dark mode.");
  assert(!sharedCss.includes(".stack"),
    "Shared CSS must not retain Auth-only form stack selectors.");
  assert(!darkCss.includes(".stack"),
    "Global dark-theme CSS must not retain Auth-only form stack selectors.");
  assertBalancedCss(authCss, "AuthScreens.css");
  assertBalancedCss(sharedCss, "shared-components.css");
  assertBalancedCss(darkCss, "dark-theme.css");
});

Deno.test("App owns the startup and profile centering wrapper", async () => {
  const [app, appCss, sharedCss, darkCss, loaderCss] = await Promise.all([
    readRepoFile("src/App.tsx"),
    readRepoFile("src/App.css"),
    readRepoFile("src/styles/shared-components.css"),
    readRepoFile("src/styles/dark-theme.css"),
    readRepoFile("src/shared/components/GmsLoader.css"),
  ]);

  assert(app.includes('import "./App.css";'),
    "App.tsx must load the stylesheet that owns its centering wrapper.");
  // Suspense fallbacks also use this App-owned wrapper, so assert the three
  // required application states rather than an incidental total occurrence count.
  assert(
    app.includes('if(!isSupabaseConfigured)return <Suspense fallback={<div className="center-screen">'),
    "App must retain its startup/setup centering wrapper.",
  );
  assert(
    app.includes('if(!profile)return profileError\n    ? <div className="center-screen"'),
    "App must retain its profile-error centering wrapper.",
  );
  assert(
    app.includes(': <div className="center-screen"><GmsLoader label="Loading your profile…"/>'),
    "App must retain its profile-loading centering wrapper.",
  );
  assert(appCss.includes(".center-screen{"),
    "App.css must own the centering wrapper base layout.");
  assert(appCss.includes(':root[data-theme="dark"] .center-screen{'),
    "App.css must own the centering wrapper dark background.");
  assert(!sharedCss.includes(".center-screen"),
    "Shared CSS must not retain App-only centering styles.");
  assert(!darkCss.includes(".center-screen"),
    "Global dark-theme CSS must not retain App-only centering styles.");
  assert(loaderCss.includes(".center-screen:has(.gms-loader-screen)"),
    "GmsLoader.css must retain its more specific loading-state override.");
  assertBalancedCss(appCss, "App.css");
  assertBalancedCss(sharedCss, "shared-components.css");
  assertBalancedCss(darkCss, "dark-theme.css");
  assertBalancedCss(loaderCss, "GmsLoader.css");
});


Deno.test("Auth loading indicators have feature-owned spinner styles", async () => {
  const [authScreen, recovery, authCss, sharedCss] = await Promise.all([
    readRepoFile("src/features/auth/components/AuthScreen.tsx"),
    readRepoFile("src/features/auth/components/PasswordRecoveryScreen.tsx"),
    readRepoFile("src/features/auth/components/AuthScreens.css"),
    readRepoFile("src/styles/shared-components.css"),
  ]);

  assert(authScreen.includes('className="button-spinner"'),
    "AuthScreen must retain the loading indicator in its pending state.");
  assert(recovery.includes('className="button-spinner"'),
    "PasswordRecoveryScreen must retain the loading indicator in its pending state.");
  assert(authCss.includes(".button-spinner{display:inline-block;"),
    "AuthScreens.css must own the shared authentication loading indicator.");
  assert(authCss.includes("animation:spin .8s linear infinite"),
    "The authentication loading indicator must use the shared spin animation.");
  assert(authCss.includes("@media(prefers-reduced-motion:reduce){.button-spinner{animation:none;"),
    "The authentication loading indicator must respect reduced-motion preferences.");
  assert(!sharedCss.includes(".button-spinner"),
    "The feature-specific loading indicator must not leak into shared component CSS.");
  assert(sharedCss.split("@keyframes spin{").length - 1 === 1,
    "The shared spin keyframe must have one canonical definition.");
  assertBalancedCss(authCss, "AuthScreens.css");
});


Deno.test("Mobile navigation uses the bottom bar and More sheet", async () => {
  const [header, headerCss, app, mobileNav, mobileCss] = await Promise.all([
    readRepoFile("src/app/components/AppHeader.tsx"),
    readRepoFile("src/app/components/AppHeader.css"),
    readRepoFile("src/App.tsx"),
    readRepoFile("src/app/components/MobileNavigation.tsx"),
    readRepoFile("src/app/components/MobileNavigation.css"),
  ]);

  assert(!header.includes("mobile-menu") && !header.includes("onToggleMobileMenu"),
    "AppHeader must not retain the unreachable hamburger control or callback.");
  assert(!headerCss.includes("mobile-menu"),
    "AppHeader.css must not retain selectors for the removed hamburger control.");
  assert(!app.includes("onToggleMobileMenu"),
    "App must not pass the obsolete header-menu callback.");
  assert(app.includes('onToggleMenu={() => setMobileNav(value => !value)}'),
    "App must keep the More-sheet toggle wired to MobileNavigation.");
  assert(mobileNav.includes('className="mobile-bottom-nav"') &&
    mobileNav.includes('className="mobile-more-menu"'),
    "MobileNavigation must retain its bottom bar and accessible More sheet.");
  assert(mobileCss.includes(".mobile-bottom-nav{") && mobileCss.includes(".mobile-more-menu{"),
    "MobileNavigation.css must continue to own the bottom bar and More sheet.");
  assertBalancedCss(headerCss, "AppHeader.css");
  assertBalancedCss(mobileCss, "MobileNavigation.css");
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


Deno.test("Mobile auth viewport and availability surfaces remain consistent", async () => {
  const [authCss, availabilityCss, tokens] = await Promise.all([
    readRepoFile("src/features/auth/components/AuthScreens.css"),
    readRepoFile("src/features/availability/components/AvailabilityWorkspace.css"),
    readRepoFile("src/styles/tokens.css"),
  ]);

  assert(authCss.includes("min-height:100svh;min-height:100dvh;"),
    "Auth must use the mobile-safe and dynamic viewport heights.");
  assert(authCss.includes("env(safe-area-inset-top)") &&
    authCss.includes("env(safe-area-inset-bottom)"),
    "Auth card spacing must respect the mobile safe areas.");
  assert(availabilityCss.startsWith("/* Availability workspace presentation. Feature-owned light, responsive and dark-mode rules live here. */"),
    "Availability feature stylesheet header comment must close before feature rules.");
  assert(availabilityCss.includes(".availability-form-panel + .availability-form-panel{margin-top:24px}"),
    "Adjacent availability sections must have a deliberate desktop gap.");
  assert(availabilityCss.includes(".availability-form-panel + .availability-form-panel{margin-top:20px}"),
    "Adjacent availability sections must retain a comfortable mobile gap.");
  assert(availabilityCss.includes("background:var(--surface)!important;") &&
    availabilityCss.includes("background:var(--surface-muted)!important;") &&
    availabilityCss.includes("background:var(--surface-control)!important;"),
    "Availability dark mode must use the semantic surface, muted and control tokens.");
  assert(tokens.includes("--surface: #1b263a;") &&
    tokens.includes("--surface-muted: #202f46;") &&
    tokens.includes("--surface-control: #111c2e;"),
    "The semantic dark palette must remain centrally defined in tokens.css.");
  assertBalancedCss(authCss, "AuthScreens.css");
  assertBalancedCss(availabilityCss, "AvailabilityWorkspace.css");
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

Deno.test("App messages remain inline and transient messages clear when the signed-in identity changes", async () => {
  const [app, appShellCss] = await Promise.all([
    readRepoFile("src/App.tsx"),
    readRepoFile("src/app/components/AppShell.css"),
  ]);

  assert(app.includes('className="message-banner app-message-banner"'),
    "The app-level message must use its dedicated layout class.");
  assert(app.includes('aria-label="Dismiss message"'),
    "The message dismiss control must be accessible.");
  assert(app.includes("const previousSessionUserId = useRef<string | undefined>(undefined);"),
    "App must retain the previous authenticated identity for transition detection.");
  assert(app.includes("if (previousSessionUserId.current !== currentUserId) {") && app.includes('setMessage("");'),
    "Transient messages must clear when the authenticated identity changes.");
  assert(appShellCss.includes(".app-message-banner{") && appShellCss.includes("display:flex!important;") &&
    appShellCss.includes(".app-message-banner>.icon-btn{"),
    "AppShell.css must keep the dismiss button inline with the message.");
  assertBalancedCss(appShellCss, "AppShell.css");
});

Deno.test("Mobile Auth vertically centers sign-in while keeping signup top-aligned", async () => {
  const [authScreen, authCss] = await Promise.all([
    readRepoFile("src/features/auth/components/AuthScreen.tsx"),
    readRepoFile("src/features/auth/components/AuthScreens.css"),
  ]);

  assert(authScreen.includes('mode === "signup" ? "auth-page auth-page-signup" : "auth-page"'),
    "AuthScreen must distinguish long signup forms from sign-in and reset forms.");
  assert(authCss.includes(".auth-page.auth-page-signup{") && authCss.includes("place-items:start center;"),
    "Only signup should use top alignment on compact screens.");
  assert(!authCss.includes(".auth-page:has(form.auth-registration)"),
    "The former selector must not top-align the mobile sign-in page.");
  assertBalancedCss(authCss, "AuthScreens.css");
});

Deno.test("Mobile app header and shell stay within the viewport without losing the install action", async () => {
  const [headerCss, shellCss, header, mobileNavCss, mobileNav] = await Promise.all([
    readRepoFile("src/app/components/AppHeader.css"),
    readRepoFile("src/app/components/AppShell.css"),
    readRepoFile("src/app/components/AppHeader.tsx"),
    readRepoFile("src/app/components/MobileNavigation.css"),
    readRepoFile("src/app/components/MobileNavigation.tsx"),
  ]);
  assert(headerCss.includes(".topbar .pwa-install-button{\n    display:none!important;"),
    "The wide header install button must be hidden on mobile to prevent header overflow.");
  assert(headerCss.includes(".topbar > div:first-child{") &&
    headerCss.includes("min-width:0;") &&
    headerCss.includes("overflow-wrap:anywhere;"),
    "The mobile page title must be allowed to shrink and wrap inside the header.");
  assert(shellCss.includes(".app-shell,.main-area,.content{") &&
    shellCss.includes("overflow-x:clip;") &&
    shellCss.includes("width:100%;"),
    "The app shell and content must be constrained to the mobile viewport.");
  assert(header.includes("pwa-install-button") &&
    mobileNav.includes('className="mobile-more-menu"') &&
    mobileNav.includes("onInstallApp"),
    "Hiding the header install action must preserve the install action in the More menu.");
  assertBalancedCss(headerCss, "AppHeader.css");
  assertBalancedCss(shellCss, "AppShell.css");
  assertBalancedCss(mobileNavCss, "MobileNavigation.css");
});

Deno.test("Assignment overview dark location and operation tiles use one canonical surface rule", async () => {
  const scheduleCss = await readRepoFile("src/features/schedule/components/ScheduleWorkspace.css");
  const duplicateDarkTileRule = "\n:root[data-theme=\"dark\"] .assignment-overview-ops>div,:root[data-theme=\"dark\"] .assignment-overview-locations>div{";
  assert(!scheduleCss.includes(duplicateDarkTileRule),
    "The duplicate dark tile rule must not override the canonical grouped assignment-overview tile rule.");
  assert(scheduleCss.includes(":root[data-theme=\"dark\"] .assignment-overview-stats>div,:root[data-theme=\"dark\"] .assignment-overview-ops>div,:root[data-theme=\"dark\"] .assignment-overview-locations>div{"),
    "The canonical dark surface rule must continue to cover stats, operations and church-location tiles.");
  assertBalancedCss(scheduleCss, "ScheduleWorkspace.css");
});

Deno.test("Monthly church tabs rely on canonical church-accent selected states", async () => {
  const scheduleCss = await readRepoFile("src/features/schedule/components/ScheduleWorkspace.css");
  assert(!scheduleCss.includes(".monthly-church-tabs button.selected{border-color:#7770e6;background:#eeedff;"),
    "The legacy light-theme purple selected-tab palette must not override church identity accents.");
  assert(!scheduleCss.includes(':root[data-theme="dark"] .monthly-church-tabs button.selected{background:#34335c;border-color:#9991ff;'),
    "The legacy dark-theme purple selected-tab palette must not override church identity accents.");
  assert(scheduleCss.includes(".daily-church-tabs button.selected,.monthly-church-tabs button.selected{border-color:var(--church-band,#64748b);background:color-mix(in srgb,var(--church-band,#64748b) 14%,#fff);"),
    "Light-theme selected tabs must retain their church-accent treatment.");
  assert(scheduleCss.includes(':root[data-theme="dark"] .daily-church-tabs button.selected,:root[data-theme="dark"] .monthly-church-tabs button.selected{background:color-mix(in srgb,var(--church-band) 42%,#17243a)!important;border-color:var(--church-band)!important;color:#fff!important}'),
    "Dark-theme selected tabs must retain their church-accent treatment.");
  assertBalancedCss(scheduleCss, "ScheduleWorkspace.css");
});

Deno.test("Assignment overview location tiles use the later canonical dark surface rule", async () => {
  const scheduleCss = await readRepoFile("src/features/schedule/components/ScheduleWorkspace.css");
  assert(!scheduleCss.includes(':root[data-theme="dark"] .assignment-overview-locations>div,:root[data-theme="dark"] .bulk-preview-list>div{'),
    "The superseded assignment-overview selector must not remain grouped with the bulk preview surface rule.");
  assert(scheduleCss.includes(":root[data-theme=\"dark\"] .assignment-overview-stats>div,:root[data-theme=\"dark\"] .assignment-overview-ops>div,:root[data-theme=\"dark\"] .assignment-overview-locations>div{"),
    "The canonical dark surface rule must continue to own assignment-overview location tiles.");
  assert(scheduleCss.includes(':root[data-theme="dark"] .bulk-preview-list>div{'),
    "The independent bulk-preview dark surface rule must be preserved.");
  assertBalancedCss(scheduleCss, "ScheduleWorkspace.css");
});

Deno.test("Assignment overview dark text uses the later dedicated location rules", async () => {
  const scheduleCss = await readRepoFile("src/features/schedule/components/ScheduleWorkspace.css");
  assert(!scheduleCss.includes(':root[data-theme="dark"] .assignment-overview-locations span,:root[data-theme="dark"] .assignment-overview-ops span'),
    "The superseded grouped location-span color must not remain.");
  assert(!scheduleCss.includes(':root[data-theme="dark"] .assignment-overview-locations b,:root[data-theme="dark"] .assignment-workload-detail>summary b'),
    "The superseded grouped location-label color must not remain.");
  assert(scheduleCss.includes(':root[data-theme="dark"] .assignment-overview-locations span{color:#d2dced!important}'),
    "The dedicated location-span color must remain authoritative.");
  assert(scheduleCss.includes(':root[data-theme="dark"] .assignment-overview-locations b{color:#f4f6fc!important}'),
    "The dedicated location-label color must remain authoritative.");
  assertBalancedCss(scheduleCss, "ScheduleWorkspace.css");
});

Deno.test("Dark church-tab selected state keeps only its independent inset indicator in the earlier rule", async () => {
  const scheduleCss = await readRepoFile("src/features/schedule/components/ScheduleWorkspace.css");
  assert(scheduleCss.includes(':root[data-theme="dark"] .daily-church-tabs button.selected,:root[data-theme="dark"] .monthly-church-tabs button.selected{box-shadow:inset 0 0 0 1px var(--church-band,#64748b)}'),
    "The earlier dark selected-tab rule must retain its independent inset indicator.");
  assert(!scheduleCss.includes(':root[data-theme="dark"] .daily-church-tabs button.selected,:root[data-theme="dark"] .monthly-church-tabs button.selected{background:color-mix(in srgb,var(--church-band,#64748b) 32%,#202e44)!important;border-color:var(--church-band,#64748b)!important;'),
    "The earlier selected-tab background and border must not compete with the later canonical palette.");
  assert(scheduleCss.includes(':root[data-theme="dark"] .daily-church-tabs button.selected,:root[data-theme="dark"] .monthly-church-tabs button.selected{background:color-mix(in srgb,var(--church-band) 42%,#17243a)!important;border-color:var(--church-band)!important;color:#fff!important}'),
    "The later church-accent selected-tab palette must remain authoritative.");
  assertBalancedCss(scheduleCss, "ScheduleWorkspace.css");
});

Deno.test("Schedule dark surface groups omit selectors covered by later canonical rules", async () => {
  const scheduleCss = await readRepoFile("src/features/schedule/components/ScheduleWorkspace.css");
  assert(scheduleCss.includes(':root[data-theme="dark"] .schedule-workspace-tabs,:root[data-theme="dark"] .bulk-matrix th{'),
    "The schedule workspace tabs and bulk matrix headers must retain their independent dark surface rule.");
  assert(!scheduleCss.includes(':root[data-theme="dark"] .schedule-workspace-tabs,:root[data-theme="dark"] .bulk-copy-panel,:root[data-theme="dark"] .bulk-preview-panel,:root[data-theme="dark"] .bulk-church-group,:root[data-theme="dark"] .workload-preview,:root[data-theme="dark"] .assignment-workload-detail,:root[data-theme="dark"] .template-picker,:root[data-theme="dark"] .my-upcoming-item,:root[data-theme="dark"] .bulk-matrix th{'),
    "The earlier surface group must not retain selectors fully overridden later.");
  assert(scheduleCss.includes(':root[data-theme="dark"] .calendar-workspace-heading,:root[data-theme="dark"] .bulk-matrix-wrap,:root[data-theme="dark"] .my-upcoming-item,:root[data-theme="dark"] .my-days-card,:root[data-theme="dark"] .my-next-card,:root[data-theme="dark"] .template-picker,:root[data-theme="dark"] .workload-preview,:root[data-theme="dark"] .assignment-workload-detail,:root[data-theme="dark"] .bulk-preview-panel,:root[data-theme="dark"] .bulk-copy-panel,:root[data-theme="dark"] .bulk-church-group,:root[data-theme="dark"] .bulk-church-group>summary{'),
    "The later canonical surface group must continue to cover its active components.");
  assert(scheduleCss.includes(':root[data-theme="dark"] .bulk-preview-list,:root[data-theme="dark"] .swap-source{'),
    "Bulk preview list and swap source must retain their independent surface rule.");
  assert(!scheduleCss.includes(':root[data-theme="dark"] .assignment-overview-card,:root[data-theme="dark"] .bulk-church-group,:root[data-theme="dark"] .bulk-preview-list,:root[data-theme="dark"] .swap-source{'),
    "The older grouped rule must not retain assignment overview or bulk church group selectors already covered later.");
  assert(scheduleCss.includes(':root[data-theme="dark"] .assignment-overview-card,:root[data-theme="dark"] .calendar-workspace-heading,:root[data-theme="dark"] .church-bulk-actions,:root[data-theme="dark"] .bulk-assignment-center{'),
    "Assignment overview card must remain covered by its later canonical surface rule.");
  assertBalancedCss(scheduleCss, "ScheduleWorkspace.css");
});

Deno.test("My upcoming dark surface uses the later canonical theme and church-accent rules", async () => {
  const scheduleCss = await readRepoFile("src/features/schedule/components/ScheduleWorkspace.css");
  assert(!scheduleCss.includes(':root[data-theme="dark"] .my-upcoming-item{\n  background:#202c42!important;\n  border-color:#394660!important;\n}'),
    "The standalone dark upcoming-item surface rule must not remain ahead of later canonical rules.");
  assert(scheduleCss.includes(':root[data-theme="dark"] .calendar-workspace-heading,:root[data-theme="dark"] .bulk-matrix-wrap,:root[data-theme="dark"] .my-upcoming-item,:root[data-theme="dark"] .my-days-card'),
    "The shared dark upcoming-item surface must remain in the canonical grouped rule.");
  assert(scheduleCss.includes(':root[data-theme="dark"] .my-upcoming-item{background:color-mix(in srgb,var(--church-band,#64748b) 18%,#202f46)!important;border-color:color-mix(in srgb,var(--church-band,#64748b) 58%,#40516d)!important;border-left-color:var(--church-band,#64748b)!important}'),
    "The later church-accent upcoming-item surface must remain authoritative.");
  assertBalancedCss(scheduleCss, "ScheduleWorkspace.css");
});


Deno.test("Bulk church-group mobile cascade keeps only non-overridden declarations", async () => {
  const scheduleCss = await readRepoFile("src/features/schedule/components/ScheduleWorkspace.css");
  assert(!scheduleCss.includes("@media (max-width: 760px){.bulk-church-group > summary .bulk-group-selection-actions{"),
    "The superseded flex action-container rule must not remain beside the canonical grid rule.");
  assert(!scheduleCss.includes("@media (max-width: 760px){.bulk-church-group > summary .bulk-group-selection-actions .link-btn{"),
    "The superseded action-button sizing rule must not remain beside the canonical direct-child rule.");
  assert(scheduleCss.includes("@media (max-width: 760px){.bulk-church-group > summary{\n    display: grid !important;\n    align-items: center !important;\n  }}"),
    "The first summary rule must retain its non-overridden vertical alignment.");
  assert(scheduleCss.includes("@media (max-width: 760px){.bulk-church-group > summary > .bulk-group-selection-actions{"),
    "The canonical direct-child action grid must remain.");
  assertBalancedCss(scheduleCss, "ScheduleWorkspace.css");
});

Deno.test("Bulk church-group mobile actions rely on the canonical narrow layout", async () => {
  const scheduleCss = await readRepoFile("src/features/schedule/components/ScheduleWorkspace.css");
  assert(!scheduleCss.includes("@media (max-width: 520px){.bulk-group-selection-actions{"),
    "The generic narrow action layout must not duplicate the more-specific church-group mobile layout.");
  assert(scheduleCss.includes("@media (max-width: 760px){.bulk-church-group > summary > .bulk-group-selection-actions{"),
    "The church-group action container must retain its canonical mobile grid layout.");
  assert(scheduleCss.includes("@media (max-width: 760px){.bulk-church-group > summary > .bulk-group-selection-actions > .link-btn{"),
    "The church-group action buttons must retain their canonical mobile sizing and alignment.");
  assertBalancedCss(scheduleCss, "ScheduleWorkspace.css");
});

Deno.test("Schedule filter search field uses one responsive spanning rule", async () => {
  const scheduleCss = await readRepoFile("src/features/schedule/components/ScheduleWorkspace.css");
  const spanningRule = ".filters .search-field{grid-column:1/-1;}";
  assert(scheduleCss.split(spanningRule).length - 1 === 1,
    "The search field must span the two-column tablet filter grid exactly once.");
  assert(scheduleCss.includes("@media(max-width:760px){.filters{grid-template-columns:repeat(2,minmax(0,1fr));}.filters .search-field{grid-column:1/-1;}}"),
    "The search field must keep its spanning layout at the two-column breakpoint.");
  assert(scheduleCss.includes("@media(max-width:520px){.filters{grid-template-columns:minmax(0,1fr);gap:11px;}"),
    "The narrow filter breakpoint must retain its single-column layout.");
  assertBalancedCss(scheduleCss, "ScheduleWorkspace.css");
});


Deno.test("Schedule dark error and workspace panel use only their final canonical surfaces", async () => {
  const scheduleCss = await readRepoFile("src/features/schedule/components/ScheduleWorkspace.css");
  assert(!scheduleCss.includes(':root[data-theme="dark"] .schedule-error{\n  background:#3a2d2c!important;'),
    "The superseded dark schedule-error palette must not remain.");
  assert(!scheduleCss.includes(':root[data-theme="dark"] .schedule-error{background:#3b282f!important;'),
    "The intermediate dark schedule-error palette must not remain.");
  assert(scheduleCss.includes(':root[data-theme="dark"] .schedule-error{\n  background:#443625!important;border-color:#705638!important;color:#ffe0ad!important;'),
    "The final dark schedule-error palette must remain authoritative.");
  assert(!scheduleCss.includes(':root[data-theme="dark"] .schedule-workspace-panel{\n  background:#1b2437!important;'),
    "The earliest dark workspace-panel surface must not remain.");
  assert(!scheduleCss.includes(':root[data-theme="dark"] .schedule-workspace-panel{\n  background:#1b263a!important;'),
    "The intermediate dark workspace-panel surface must not remain.");
  assert(scheduleCss.includes(':root[data-theme="dark"] .schedule-workspace-panel{\n  background: transparent !important;\n  border: 0 !important;'),
    "The final transparent dark workspace-panel treatment must remain.");
  assert(!scheduleCss.includes(':root[data-theme="dark"] .bulk-selected-count{background:#34315f;color:#d1ccff}'),
    "The superseded dark selected-count colors must not remain.");
  assert(scheduleCss.includes(':root[data-theme="dark"] .bulk-selected-count{background:#39366c!important;color:#e0dcff!important}'),
    "The final dark selected-count colors must remain.");
  assertBalancedCss(scheduleCss, "ScheduleWorkspace.css");
});
