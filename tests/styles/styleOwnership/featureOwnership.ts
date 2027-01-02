import { assert, assertBalancedCss, readGlobalStyles, readRepoFile } from "./helpers.ts";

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
    { component: "src/features/schedule/components/ScheduleWorkspace.tsx", stylesheet: "src/features/schedule/components/ScheduleWorkspace.css", importLine: 'import "./ScheduleWorkspace.css";', marker: ".daily-card" },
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
    ".person-row", ".person-name", ".request-target", ".inbox-list",
    ".requests-section-heading", ".grouped-swap-service-list", ".grouped-swap-service-item",
    ".grouped-swap-exchange-summary", ".grouped-swap-selection-heading", ".swap-offer-summary",
  ]) {
    assert(!requestsCss.includes(selector), "Obsolete Requests selector must be removed: " + selector);
    assert(!requestsPanel.includes(selector), "RequestsPanel must not retain obsolete markup: " + selector);
  }
  assert(globalDark.includes(':root[data-theme="dark"] .people-list{'),
    "The reusable people-list primitive must have a shared dark surface for Availability as well.");
  assert(!requestsCss.includes(".person-row"), "RequestsInbox.css must not retain unrendered legacy people-row styling.");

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
  assert(!requestsCss.includes("!important"), "RequestsInbox.css must not introduce priority overrides.");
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
  ]) {
    assert(requestsCss.includes(selector), "RequestsInbox.css must own " + selector);
    assert(!globalCss.includes(selector), "Global style.css must not retain " + selector);
  }
  assert(requestsCss.includes("background:var(--surface);"), "The final request card background must be preserved.");
  assert(requestsCss.includes("border-bottom:1px solid var(--border-subtle);"), "The final request heading divider must be preserved.");
  assert(requestsCss.includes("color:var(--text-primary);"), "The final request heading contrast must be preserved.");
  assert(requestsCss.includes("color:var(--text-secondary);"), "The final muted request text color must be preserved.");
  const hasGlobalRequestsDarkRule = globalCss.split("{").some(rule => {
    const selector = rule.slice(rule.lastIndexOf("}") + 1);
    return selector.includes(':root[data-theme="dark"]') && [
      ".inbox-item", ".inbox-intro", ".inbox-status", ".servant-inbox",
      ".requests-panel", ".requests-content",
      ".request-main", ".request-row", ".servant-requests-section",
    ].some(target => selector.includes(target));
  });
  assert(!hasGlobalRequestsDarkRule, "Global styles must not retain Requests/Inbox feature dark selectors.");

  for (const selector of [
    ':root[data-theme="dark"] .request-main b{',
    ':root[data-theme="dark"] .servant-requests-section .request-row{',
  ]) {
    assert(requestsCss.includes(selector), "RequestsInbox.css must own " + selector);
    assert(!globalCss.includes(selector), "Global style.css must not retain " + selector);
  }
  assert(requestsCss.includes("color:var(--text-primary)"), "Request main heading contrast must be preserved.");
  assert(requestsCss.includes("background:transparent;border-bottom-color:var(--border-subtle)"), "Request rows must retain their transparent dark surface.");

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
  assert(requestsCss.includes("background:var(--surface-muted);"), "Inbox card surface must be retained.");
  assert(!globalCss.includes(':root[data-theme="dark"] .inbox-item{\\n  background: #202f46 !important;'),
    "The final servant inbox card surface must not remain global.");
  assert(requestsCss.includes("background:var(--surface-muted);border-color:var(--border-strong);") && requestsCss.includes(".inbox-read-state.unread::before"), "Unread inbox must retain a theme-aware surface and explicit unread indicator.");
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
  assert(requestsCss.includes(".notification-history-list") && requestsCss.includes("display:grid;gap:var(--space-3)"),
    "RequestsInbox.css must own the notification history list layout.");
  assert(!requestsCss.includes(':root[data-theme="dark"] .notification-history-list'),
    "Notification history must use the same spacing in both themes.");
  assert(requestsCss.includes("gap:var(--space-3)"),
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

Deno.test("Schedule owns Personal Schedule request actions and direct-swap source styling", async () => {
  const [display, dialogs, requestsCss, assignmentAccents, swapDialogCss] = await Promise.all([
    readRepoFile("src/features/schedule/components/ScheduleDisplayComponents.tsx"),
    readRepoFile("src/features/schedule/components/ScheduleDialogs.tsx"),
    readRepoFile("src/features/requests/components/RequestsInbox.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-PersonalUpcomingAssignmentsAccents.css"),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-SwapDialog.css"),
  ]);

  assert(display.includes("my-upcoming-actions") && display.includes("request-swap-action") && display.includes("request-replacement-action"),
    "Personal Schedule must continue rendering its swap and replacement actions.");
  assert(assignmentAccents.includes(".my-upcoming-actions .request-swap-action"),
    "Schedule's Personal Upcoming Assignments stylesheet must own the swap action styling.");
  assert(assignmentAccents.includes(".my-upcoming-actions .request-replacement-action"),
    "Schedule's Personal Upcoming Assignments stylesheet must own the replacement action styling.");
  assert(!requestsCss.includes(".my-upcoming-actions"),
    "RequestsInbox.css must not own Personal Schedule action styling.");

  assert(dialogs.includes("modal-card swap-modal") && dialogs.includes("swap-source-primary") && dialogs.includes("swap-source-option"),
    "Schedule's direct-swap dialog must continue rendering its source selection.");
  assert(swapDialogCss.includes(".swap-modal .swap-source-primary{border-left:3px solid #279b62;background:#edf8f1}"),
    "Schedule's swap dialog stylesheet must own the green included-state styling.");
  assert(swapDialogCss.includes(':root[data-theme="dark"] .swap-modal .swap-source-primary'),
    "Schedule's swap dialog stylesheet must own the included-state dark styling.");
  assert(!requestsCss.includes(".swap-modal .swap-source-primary"),
    "RequestsInbox.css must not own Schedule's direct-swap dialog styling.");
  assert(!requestsCss.includes(".swap-modal .swap-source-option"),
    "RequestsInbox.css must not own Schedule's direct-swap option styling.");
  assert(!swapDialogCss.includes(".swap-source-option input[type=checkbox]"),
    "The direct-swap source option must not retain obsolete checkbox styling.");
  assertBalancedCss(assignmentAccents, "ScheduleWorkspace-PersonalUpcomingAssignmentsAccents.css");
  assertBalancedCss(swapDialogCss, "ScheduleWorkspace-SwapDialog.css");
});
