import { assert, assertBalancedCss, readGlobalStyles, readRepoFile } from "./helpers.ts";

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

Deno.test("global stylesheet loads before feature-owned stylesheets", async () => {
  const entry = await readRepoFile("src/main.tsx");
  const globalCssImport = entry.indexOf('import "./style.css";');
  const appImport = entry.indexOf('import App from "./App";');
  assert(globalCssImport >= 0, "The application entry must import the global stylesheet.");
  assert(appImport >= 0, "The application entry must import App.");
  assert(globalCssImport < appImport, "Global CSS must load before App and its feature-owned stylesheets.");
});

Deno.test("C3 status, focus, border and muted-surface colors use semantic tokens", async () => {
  const [globalCss, availabilityCss, scheduleCss, feedbackCss, servantCss, tokensCss] = await Promise.all([
    readGlobalStyles(),
    readRepoFile("src/features/availability/components/AvailabilityWorkspace.css"),
    Promise.all([
      readRepoFile("src/features/schedule/components/ScheduleWorkspace.css"),
      readRepoFile("src/features/schedule/components/ScheduleWorkspace-ChurchBulkActions.css"),
    ]).then((styles) => styles.join("\\n")),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-BulkAssignmentFeedback.css"),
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
  assert(feedbackCss.includes("color: var(--status-success-text);"), "Clear assignment feedback must use the semantic success-text token.");
  assert(scheduleCss.includes("border-color:var(--focus-border)"), "Schedule focus states must use the focus-border token.");
  assert(scheduleCss.includes("background:var(--surface-muted)"), "Schedule muted panels must use the muted-surface token.");

  assertBalancedCss(globalCss, "src/style.css");
  assertBalancedCss(availabilityCss, "AvailabilityWorkspace.css");
  assertBalancedCss(scheduleCss, "ScheduleWorkspace.css");
  assertBalancedCss(servantCss, "ServantInformationPanel.css");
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

Deno.test("shared dark secondary buttons and action controls have one effective rule", async () => {
  const [css, generationPanelCss] = await Promise.all([
    readGlobalStyles(),
    readRepoFile("src/features/schedule/components/ScheduleWorkspace-RecurringGenerationPanel.css"),
  ]);
  const normalizedCss = css.replace(/\s+/g, "");
  assert(normalizedCss.split(':root[data-theme="dark"].btn.secondary,:root[data-theme="dark"].icon-btn{').length - 1 === 1,
    "The base shared button/action group should occur once.");
  assert(normalizedCss.split(':root[data-theme="dark"].btn.secondary:hover,:root[data-theme="dark"].icon-btn:hover{').length - 1 === 1,
    "The shared button/action hover group should occur once.");
  assert(normalizedCss.includes("background:#283750!important;color:#e5ebf6!important;border-color:#465670!important;"),
    "The final shared button palette must be retained.");
  assert(normalizedCss.includes("background:#364764!important;color:#fff!important"),
    "The final shared hover palette must be retained.");
  assert(!css.includes("background:#26324a;border-color:#3c4963;color:#dbe4f5"),
    "The superseded bulk-row action palette must be removed.");
  assert(!css.includes(".bulk-row-action"),
    "Schedule-specific Bulk Assignment row actions must not be styled by the shared dark theme.");
  assert(generationPanelCss.includes(":root[data-theme=\"dark\"] .generate-toggle-hint{"),
    "The recurring-generation panel stylesheet must keep the generation hint's separate dark-mode treatment.");
  assert(!css.includes(".action-dialog .btn.secondary{"),
    "The superseded action-dialog secondary button override must be removed.");
  assert(!css.includes(".schedule-overview-shortcuts .btn.secondary{"),
    "The superseded schedule shortcut secondary button override must be removed.");
  assertBalancedCss(css, "src/style.css");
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
  assert(requests.includes("admin-swap-response-note") && requests.includes("Awaiting administrator approval") && !requests.includes("status-chip"), "Requests must use a single meaningful inline approval status.");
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
