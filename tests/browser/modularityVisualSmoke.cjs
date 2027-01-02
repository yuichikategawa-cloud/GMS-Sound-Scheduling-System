#!/usr/bin/env node
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { chromium, webkit } = require(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const browserEngine = process.env.VISUAL_BROWSER_ENGINE || "chromium";
if (!["chromium", "webkit"].includes(browserEngine)) throw new Error("Unsupported visual browser engine: " + browserEngine);
const root = process.cwd();
const artifactDir = process.env.VISUAL_ARTIFACT_DIR || path.join(root, ".artifacts", "modularity-visual");
fs.mkdirSync(artifactDir, { recursive: true });

function collectCss(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((entry) => {
      const fullPath = path.join(directory, entry.name);
      if (entry.isDirectory()) return collectCss(fullPath);
      return entry.isFile() && entry.name.endsWith(".css") ? [fullPath] : [];
    });
}

const cssPaths = [
  "src/styles/tokens.css", "src/styles/base.css",
  "src/styles/shared-components.css", "src/styles/dark-theme.css",
  "src/App.css", "src/app/components", "src/shared/components",
  "src/features/schedule/components", "src/features/availability/components",
  "src/features/servants/components", "src/features/requests/components", "src/features/notifications/components",
].flatMap((entry) => {
  const fullPath = path.join(root, entry);
  if (entry.endsWith(".css")) return fs.existsSync(fullPath) ? [fullPath] : [];
  return collectCss(fullPath);
});
const uniqueCssPaths = [...new Set(cssPaths)];
if (uniqueCssPaths.length < 8) throw new Error("Expected global shell and four feature stylesheet groups; found only " + uniqueCssPaths.length + " CSS files.");
const styles = uniqueCssPaths.map((file) => fs.readFileSync(file, "utf8")).join("\n");

/*
 * This fixture uses the real application stylesheets and representative DOM
 * structures/classes from the owning feature components. It does not call
 * Supabase or depend on authentication or production/staging data.
 */
const markup = [
  '<div class="app-shell">',
  '<aside class="sidebar"><div class="brand brand-sound-identity"><div class="brand-sound-icon">GMS</div><div><b>GMS Sound Scheduling System</b><small>SERVE WITH EXCELLENCE</small></div></div><div class="nav-label">WORKSPACE</div><nav aria-label="Primary navigation"><button class="nav-item active">Schedule</button><button class="nav-item">Availability</button><button class="nav-item">Servant Information</button><button class="nav-item">Requests &amp; Inbox</button></nav><div class="sidebar-bottom"><div class="user-chip"><div class="user-meta"><b>Visual QA Admin</b><small>Administrator</small></div></div></div></aside>',
  '<div class="main-area"><header class="topbar"><div><span class="eyebrow">GMS SOUND TEAM</span><h1>Welcome Home</h1></div><div class="top-actions"><span class="role-tag">Administrator</span><button class="icon-btn theme-toggle" aria-label="Theme">◐</button></div></header>',
  '<main class="content">',
  '<section class="visual-screen" data-screen="schedule" data-active="true" aria-label="Schedule visual fixture"><div class="toolbar schedule-page-heading"><div><h2>Schedule management</h2><p class="subtle">Manage coverage, servant assignments and service calendars across all church locations.</p></div></div>',
  '<div class="schedule-workspace-tabs" role="tablist" aria-label="Schedule workspace"><button role="tab" aria-selected="true" class="selected">Overview</button><button role="tab">Build schedule</button><button role="tab">Service setup</button><button role="tab">View calendar</button></div>',
  '<section class="schedule-workspace-panel" role="tabpanel" aria-label="Schedule overview"><div class="toolbar calendar-workspace-heading"><div><h2>Schedule calendar</h2><p class="subtle">Browse daily schedules by church location.</p></div><div class="toolbar-actions"><button class="btn secondary">Export</button></div></div>',
  '<div class="calendar-switch"><span>Calendar grouping</span><button class="selected">Weekly</button><button>Monthly</button></div><details class="filter-panel filter-panel-collapsible" open><summary class="filter-title"><span><b>Filter schedule</b></span></summary><div class="filters">',
  '<label class="search-field"><span>Servant name · any role</span><input placeholder="Search servant name"></label><label><span>Church location</span><select><option>All locations</option></select></label><label><span>Service</span><select><option>All services</option></select></label><label><span>From</span><input type="date"></label><label><span>To</span><input type="date"></label></div><button class="clear-btn">Clear all filters</button></details>',
  '<details class="collapsible-panel" open><summary><span><b>Weekly calendar · Daily overview</b><small>3 days · summary by church location</small></span></summary><div class="daily-overview"><section class="calendar-period"><h3>Sunday · 29 November 2026</h3><article class="daily-service-card"><div class="daily-service-card-heading"><div><b>Service 1</b><small>GMS Alam Sutera · 07:00–09:00</small></div><span class="status-chip">Published</span></div></article></section></div></details></section></section>',
  '<section class="visual-screen" data-screen="schedule-bulk" aria-label="Schedule Bulk Assignment visual fixture"><div class="toolbar schedule-page-heading"><div><h2>Build schedule</h2><p class="subtle">Review assignments and manage services for each church.</p></div></div><div class="schedule-workspace-tabs" role="tablist"><button role="tab">Overview</button><button role="tab" aria-selected="true" class="selected">Build schedule</button><button role="tab">Service setup</button><button role="tab">View calendar</button></div><section class="schedule-workspace-panel"><details class="bulk-assignment-center bulk-assignment-collapsible" open><summary class="bulk-assignment-summary"><div class="bulk-assignment-heading"><div><h2>Bulk Assignment Center</h2><p class="subtle">Manual assignment · Edit multiple services and review conflicts.</p></div><span class="bulk-selected-count">1 selected</span></div></summary><div class="bulk-assignment-content"><div class="bulk-matrix-toolbar"><div class="bulk-matrix-heading-copy"><b>Assignment distribution matrix</b><small>Review each church and service assignment.</small></div><div><button class="link-btn">Select all listed</button><button class="link-btn">Clear selection</button></div></div><div class="bulk-church-groups"><details class="bulk-church-group" open style="--church-band:#7772df"><summary><span><b>GMS Alam Sutera</b><small>1 service · 1 selected</small></span><div class="bulk-group-selection-actions"><button class="link-btn">Select all</button><button class="link-btn">Clear selection</button></div><span aria-hidden="true">⌄</span></summary><div class="bulk-matrix-wrap"><table class="bulk-matrix"><colgroup><col class="bulk-col-select"><col class="bulk-col-service"><col class="bulk-col-date"><col class="bulk-col-role"><col class="bulk-col-role"><col class="bulk-col-role"><col class="bulk-col-actions"></colgroup><thead><tr><th>Select</th><th>Service</th><th>Date / time</th><th>FOH</th><th>Monitor</th><th>Assistant</th><th>Actions</th></tr></thead><tbody><tr><td><input type="checkbox" checked aria-label="Select Sunday service"></td><td><b>Sunday Service</b><small class="bulk-matrix-status is-published">Published</small></td><td>29 Nov 2026<small>07:00–09:00</small></td><td><div class="bulk-assignment-cell"><div class="bulk-servant-select-wrap"><select aria-label="FOH assignment"><option>Visual QA Servant</option></select><span class="bulk-servant-select-display">Visual QA Servant</span></div><small class="assignment-field-feedback clear">Available on this date</small></div></td><td><div class="bulk-assignment-cell"><select aria-label="Monitor assignment"><option>Unassigned</option></select></div></td><td><div class="bulk-assignment-cell"><select aria-label="Assistant assignment"><option>Unassigned</option></select></div></td><td><div class="bulk-row-actions"><button class="bulk-row-action" aria-label="Save assignments">S</button><button class="bulk-row-action" aria-label="Publish service">P</button><button class="bulk-row-action" aria-label="Edit service">E</button><button class="bulk-row-action danger" aria-label="Delete service">D</button></div></td></tr></tbody></table></div></details></div><div class="bulk-apply-footer"><span>1 service · 3 role slots</span><button class="btn primary">Review assignments</button></div></div></details><section class="church-bulk-actions"><div><b>Church-wide schedule actions</b><p class="subtle">Publish, unpublish or permanently delete schedules.</p></div><div class="church-bulk-controls"><label class="church-location-picker"><span>Church location</span><select><option>All churches</option></select></label><button class="btn primary">Publish all</button><button class="btn secondary">Unpublish all</button><button class="btn danger">Delete all</button></div><small class="church-bulk-safety-note">Permanent deletion requires a second confirmation.</small></section><section class="monthly-church-overview"><nav class="monthly-church-tabs" role="tablist"><button role="tab" aria-selected="true" class="selected"><b>GMS Alam Sutera</b><span>2 services · 1 date</span></button></nav><section class="monthly-church-content" role="tabpanel"><section class="monthly-church-date"><h4>Sunday, 29 November 2026 <span>2 services</span></h4><div class="daily-service-cards"><article class="daily-service-card"><div class="daily-service-card-heading"><div><b>Sunday Service</b><span>07:00–09:00</span></div><small class="service-ready">2/2 required roles</small></div><div class="daily-service-role-grid roles-2"><div class="daily-service-role"><span>FOH</span><b>Visual QA Servant</b></div><div class="daily-service-role"><span>Monitor</span><b>Visual QA Servant</b></div></div></article></div></section></section></section></section></section>',
  '<section class="visual-screen" data-screen="schedule-personal" aria-label="Personal Schedule visual fixture"><section class="my-schedule-summary"><div class="my-days-card"><span class="my-schedule-label">UPCOMING SERVING DAYS</span><strong>4</strong><small>Unique serving days in December 2026</small></div><div class="my-next-card" style="--church-band:#7772df"><div class="my-next-heading"><span aria-hidden="true">◷</span><b>My next serving schedule</b></div><div class="my-next-date">Sunday, 29 November 2026</div><div class="my-next-day-group"><b class="church-identity-label">GMS Alam Sutera</b><div class="my-next-service category-regular"><b>Sunday Service</b><span>07:00–09:00 · Your role: <strong>FOH</strong></span></div></div></div></section><section class="my-upcoming-panel"><div class="my-upcoming-panel-head"><div><h3>My upcoming serving assignments</h3><p class="subtle">Assignments are automatically confirmed 7 calendar days before service.</p></div><span>2 upcoming</span></div><div class="my-upcoming-location" style="--church-band:#7772df"><h4>GMS Alam Sutera</h4><div class="my-upcoming-list"><article class="my-upcoming-item category-regular"><div class="my-upcoming-info"><b>29 Nov 2026 · Sunday Service</b><span>07:00–09:00 · Your role: FOH</span></div><div class="my-upcoming-actions"><button class="btn tiny secondary">Request swap</button><button class="btn tiny secondary">Request replacement</button></div></article><article class="my-upcoming-item category-special"><div class="my-upcoming-info"><b>06 Dec 2026 · Christmas Celebration <em class="service-category-label">SPECIAL</em></b><span>09:00–11:00 · Your role: Monitor</span></div><div class="my-upcoming-actions"><button class="btn tiny secondary">Request swap</button><button class="btn tiny secondary">Request replacement</button></div></article></div></div></section></section>',
  '<section class="visual-screen" data-screen="availability" aria-label="Availability visual fixture"><div class="availability-workspace"><div class="toolbar"><div><h2>Availability</h2><p class="subtle">Manage availability and serving preferences.</p></div></div>',
  '<nav class="availability-quick-nav"><div class="availability-nav-groups"><div class="availability-nav-group"><b class="availability-nav-group-label">MY AVAILABILITY</b><div class="availability-nav-pills"><button class="btn secondary">Single entry</button><button class="btn secondary">Bulk entry</button></div></div></div></nav>',
  '<section class="availability-section-panel"><div class="availability-form-panel"><h3>Submit availability</h3><form class="availability-form"><label>Servant<select><option>Visual QA Servant</option></select></label><label>Date<input type="date" value="2026-11-29"></label><label>Status<select><option>Available</option><option>Unavailable</option></select></label><label>Notes<textarea rows="2">Available for Sunday service.</textarea></label><button class="btn primary" type="button">Save availability</button></form></div>',
  '<div class="availability-form-panel recurring-rule-panel"><h3>Recurring availability</h3><form class="recurring-rule-form"><label class="rule-field-servant">Servant<select><option>Visual QA Servant</option></select></label><label class="rule-field-pattern">Pattern<select><option>Every week</option></select></label><label class="rule-field-dates">Starts<input type="date"></label><label class="rule-field-status">Status<select><option>Unavailable</option></select></label><button class="btn secondary">Save recurring rule</button></form></div></section>',
  '<section class="availability-overview"><div class="availability-overview-heading"><h3>Saved availability</h3><span class="availability-overview-counts">2 entries</span></div><div class="people-list"><div class="availability-person">Visual QA Servant <span class="availability-origin-badge self">Self</span></div></div></section></div></section>',
  '<section class="visual-screen" data-screen="servants" aria-label="Servant Information visual fixture"><div class="servant-info-page"><div class="toolbar"><div><h2>Servant Information</h2><p class="subtle">Directory, qualifications and serving overview.</p></div><div class="toolbar-actions"><button class="btn primary">Add servant</button></div></div>',
  '<section class="servant-kpi-grid"><article class="servant-kpi"><span>Total servants</span><b>42</b></article><article class="servant-kpi"><span>Linked accounts</span><b>36</b></article><article class="servant-kpi"><span>Active this month</span><b>28</b></article><article class="servant-kpi"><span>Needs attention</span><b>2</b></article></section>',
  '<section class="servant-directory-block"><div class="servant-directory-heading"><div><h3>Servant directory</h3><p class="subtle">Search servants and review their qualifications.</p></div><b>42 servants</b></div><div class="servant-filters"><input placeholder="Search name"><select><option>All locations</option></select><select><option>All roles</option></select><select><option>All accounts</option></select></div>',
  '<div class="servant-record-list"><article class="servant-record"><div class="servant-record-heading"><button class="servant-record-summary"><span class="servant-avatar">VQ</span><span class="servant-record-name"><b>Visual QA Servant</b><small>Linked account · GMS Alam Sutera</small></span></button><button class="btn secondary servant-link-trigger">Linked</button></div><div class="servant-record-detail"><div><h4>Personal information</h4><p>Email: qa@example.test</p></div><div><h4>CG information</h4><p>Young Adult</p></div><div><h4>Leadership &amp; account</h4><p>Visual QA Admin</p></div><details class="servant-monthly-serving-limit"><summary class="servant-monthly-serving-limit-summary">Monthly workload</summary><div class="servant-monthly-serving-limit-content"><p>Monthly serving-day soft limit.</p></div></details><details class="servant-role-qualification"><summary class="servant-role-qualification-heading">Church-specific sound role qualifications</summary><div class="servant-role-qualification-content">FOH · Monitor · Assistant</div></details><details class="servant-role-service-eligibility" open><summary class="servant-role-service-eligibility-heading"><div><span class="servant-role-qualification-eyebrow">SMART SCHEDULING</span><h4>Service-specific role eligibility</h4><p>Limit a role to exact services at each church.</p></div><span class="servant-role-service-eligibility-count">Rules not verified</span></summary><div class="servant-role-service-eligibility-content"><p class="servant-service-eligibility-load-error">Existing service rules could not be verified.</p></div></details></div></article></div></section></div></section>',
  '<section class="visual-screen" data-screen="requests" aria-label="Requests and Inbox visual fixture"><div class="requests-panel"><div class="requests-center-tabs"><button class="selected" aria-pressed="true"><span class="requests-tab-metric">♧ <span>0</span></span><b>Coverage</b></button><button aria-pressed="false"><span class="requests-tab-metric">⇄ <span>1</span></span><b>Swaps</b></button><button aria-label="Notifications" aria-pressed="false"><span class="requests-tab-metric">♧ <span>12</span></span><b>Alerts</b></button></div>',
  '<section class="requests-content-card"><div class="list-heading"><h3>Servant requests</h3><span>2 pending</span></div><article class="request-row"><div class="request-main"><b>Sunday Service 2 · Swap request</b><small>Visual QA Servant · 29 November 2026</small></div><div class="request-actions"><button class="btn secondary tiny">Decline</button><button class="btn primary tiny">Accept</button></div></article></section>',
  '<section class="requests-content-card servant-requests-section"><div class="list-heading requests-content-heading"><h3>Swap requests</h3></div><div class="people-list"><article class="request-row"><div class="request-main"><b>Mike Satoshi · Swap request</b><div class="admin-swap-exchange"><div class="admin-swap-side"><span class="admin-swap-side-label">Requester gives · Mike Satoshi</span><div class="admin-swap-service"><strong>Breakfast With God</strong><small>5 January 2027 · GMS Alam Sutera · FOH</small></div></div><div class="admin-swap-direction" aria-hidden="true">⇄</div><div class="admin-swap-side"><span class="admin-swap-side-label">Recipient gives · Michael Jamestong</span><div class="admin-swap-service"><strong>Breakfast With God</strong><small>5 January 2027 · GMS Karawaci · FOH</small></div></div></div></div><div class="admin-swap-footer"><div class="admin-swap-status"><span class="admin-swap-response-note" role="status"><svg class="inbox-status-icon" width="16" height="16" aria-hidden="true"></svg>Awaiting recipient</span></div><div class="request-actions"><button class="btn tiny secondary">Decline request</button></div></div></article><article class="request-row"><div class="request-main"><b>Alex Wong · Swap request</b><div class="admin-swap-exchange"><div class="admin-swap-side"><span class="admin-swap-side-label">Requester gives · Alex Wong</span><div class="admin-swap-service"><strong>Sunday Service</strong><small>12 January 2027 · GMS Alam Sutera · FOH</small></div></div><div class="admin-swap-direction" aria-hidden="true">⇄</div><div class="admin-swap-side"><span class="admin-swap-side-label">Recipient gives · Servant</span><div class="admin-swap-service"><strong>Sunday Service</strong><small>12 January 2027 · GMS Karawaci · FOH</small></div></div></div></div><div class="admin-swap-footer"><div class="admin-swap-status"><span class="admin-swap-response-note admin-swap-response-declined" role="status"><svg class="inbox-status-icon" width="16" height="16" aria-hidden="true"></svg>Recipient declined</span></div><div class="request-actions"><button class="btn tiny secondary">Decline request</button></div></div></article></div></section>',
  '<section class="push-settings-card"><div class="push-settings-icon">♧</div><div class="push-settings-copy"><b>Device notifications</b><p>Receive alerts on your device.</p><small>Device notifications are not available yet.</small></div><details class="notification-preferences" open><summary>Preferences</summary><div class="notification-preference-grid"><label><input type="checkbox" checked>New assignments</label><label><input type="checkbox" checked>Schedule changes</label><label><input type="checkbox" checked>Confirmation reminders</label><label><input type="checkbox" checked>Availability reminders</label><label><input type="checkbox" checked>Swap and replacement updates</label></div></details><button class="btn secondary tiny" disabled>Enable notifications</button></section>',
  '<section class="requests-content-card notification-history-section"><div class="list-heading requests-content-heading"><h2>Notifications</h2></div><details class="inbox-filter-disclosure" open><summary>Filter <span>All categories</span></summary><nav class="notification-kind-filters" aria-label="Filter notification history"><button class="selected" aria-pressed="true">All <span>24</span></button><button aria-pressed="false">Replacement <span>8</span></button><button aria-pressed="false">Swap <span>16</span></button></nav></details><nav class="pagination-controls notification-pagination notification-pagination-top" aria-label="Notification history pages"><span class="pagination-summary">1–10 of 24</span><div class="pagination-actions"><button type="button" class="btn secondary tiny" disabled aria-label="First page">«</button><button type="button" class="btn secondary tiny" disabled aria-label="Previous page">‹</button><label class="pagination-jump"><span>Page</span><input type="number" value="1" min="1" max="3" aria-label="Jump to page, 1 to 3"><span>of 3</span></label><button type="button" class="btn secondary tiny" aria-label="Next page">›</button><button type="button" class="btn secondary tiny" aria-label="Last page">»</button></div></nav></section>',
  '<section class="servant-inbox"><div class="inbox-intro"><span class="inbox-unread-count">2 unread</span></div><section class="requests-content-card grouped-swap-offers"><div class="list-heading"><h3>Swap offers</h3><span>1 awaiting response</span></div><article class="grouped-swap-offer"><div class="grouped-swap-offer-heading"><b>Swap offer · 2 services</b><span class="status-chip pending">pending</span></div><div class="grouped-swap-exchange"><div class="grouped-swap-side"><b>You receive</b><div class="grouped-swap-service"><strong>Sunday Service</strong><small>5 January 2027 · GMS Alam Sutera</small></div></div><div class="grouped-swap-direction" aria-hidden="true">⇄</div><div class="grouped-swap-side"><b>You give</b><small>GMS Karawaci · 12 January 2027</small><div class="grouped-swap-service"><strong>Breakfast With God</strong><small>12 January 2027 · GMS Karawaci · FOH</small></div></div></div><p class="grouped-swap-exchange-hint">Accept all services or decline. Swaps require administrator approval.</p><div class="grouped-swap-actions"><button class="btn primary">Accept offer</button><button class="btn danger grouped-swap-decline">Decline offer</button></div></article><details class="grouped-swap-history" open><summary>Offer history <span class="grouped-swap-history-count">1</span></summary><div class="grouped-swap-history-list"><article class="grouped-swap-history-item"><div class="swap-history-heading"><b class="inbox-status rejected">Declined</b><span class="swap-history-count">2 services</span></div><small>By administrator</small><div class="grouped-swap-history-participants"><span>Michael Jamestong</span><span class="grouped-swap-history-exchange" aria-hidden="true">⇄</span><span>Mike Satoshi</span></div></article></div></details></section><div class="list-heading"><h3>Notifications</h3><span>24 recent</span></div><details class="inbox-filter-disclosure" open><summary>Filter <span>All categories</span></summary><nav class="servant-inbox-filters" aria-label="Filter Inbox history"><button class="selected" aria-pressed="true">All <span>24</span></button><button aria-pressed="false">Replacement <span>8</span></button><button aria-pressed="false">Swap <span>16</span></button></nav></details>',
  '<article class="inbox-item"><div class="inbox-item-icon">↔</div><div class="inbox-item-body"><div class="inbox-item-title"><b>Grouped swap offer</b><span class="inbox-status pending" aria-label="Awaiting administrator approval">Pending approval</span></div><p>Review the complete swap bundle for Sunday, 29 November.</p><small>Just now</small></div></article>',
  '<article class="inbox-item unread"><div class="inbox-item-icon">✓</div><div class="inbox-item-body"><div class="inbox-item-title"><b>Schedule published</b><span class="inbox-read-state unread">New</span></div><p>5 serving assignments.</p><small>Yesterday</small></div></article></section></div></section>',
  '</main></div>',
  '<nav class="mobile-bottom-nav" aria-label="Mobile navigation"><button class="mobile-nav-item active"><span>Schedule</span></button><button class="mobile-nav-item"><span>Availability</span></button><button class="mobile-nav-item"><span>Requests</span></button><button class="mobile-nav-item"><span>More</span></button></nav></div>'
].join("\n");

const screens = ["schedule", "schedule-bulk", "schedule-personal", "availability", "servants", "requests"];
const viewports = [
  { name: "320x740", width: 320, height: 740 },
  { name: "360x800", width: 360, height: 800 },
  { name: "375x812", width: 375, height: 812 },
  { name: "390x844", width: 390, height: 844 },
  { name: "430x932", width: 430, height: 932 },
  { name: "768x1024", width: 768, height: 1024 },
  { name: "1024x768", width: 1024, height: 768 },
  { name: "1440x900", width: 1440, height: 900 },
];
const themes = ["light", "dark"];
async function main() {
const browser = await (browserEngine === "webkit" ? webkit : chromium).launch({ headless: true });
let checks = 0;
const failures = [];

try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  page.setDefaultTimeout(10000);
  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    for (const theme of themes) {
      const html = '<!doctype html><html lang="en" data-theme="' + theme + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>GMS modularity visual QA fixture</title><style>' + styles + '\n.visual-screen{display:none}.visual-screen[data-active="true"]{display:block}body{margin:0;font-family:Inter,system-ui,sans-serif}</style></head><body>' + markup + '</body></html>';
      await page.setContent(html, { waitUntil: "domcontentloaded" });
      // Exercise the approved timeline DOM separately, including larger text.
      await page.locator("body").evaluate(body => {
        const fixture = document.createElement("section");
        fixture.id = "timeline-qa";
        fixture.style.cssText = "position:fixed;inset:0;overflow:auto;padding:12px;background:var(--surface);z-index:9999";
        fixture.innerHTML = '<div class="monthly-church-date"><h4><span class="calendar-date-tile"><span>JAN</span><strong>10</strong></span><span class="calendar-date-copy"><strong>Sunday, 10 January</strong><span>2 services</span></span></h4><div class="daily-service-cards">' +
          ["regular","aog"].map((category,i) => '<article class="daily-service-card category-'+category+'"><div class="calendar-timeline-time"><span>09:00</span><span>11:00</span></div><div class="calendar-timeline-marker" aria-hidden="true"></div><div class="calendar-timeline-content"><div class="daily-service-card-heading"><div><b>Sunday service with a long descriptive name</b><em class="service-category-label">'+category+'</em></div><small class="service-ready">2/2 required roles</small></div><div class="daily-service-role-grid roles-2"><div class="daily-service-role"><span class="serving-role-label">FOH</span><b>Long Servant Name For Responsive Verification</b></div><div class="daily-service-role missing"><span class="serving-role-label">Monitor</span><b>Unassigned</b></div></div></div></article>').join("") + '</div></div>';
        body.append(fixture);
      });
      for (const large of [false,true]) {
        await page.locator("html").evaluate((node,value)=>node.dataset.largeText=String(value),large);
        const result = await page.locator("#timeline-qa").evaluate(node=>{
          const card=node.querySelector(".daily-service-card");
          const tile=node.querySelector(".calendar-date-tile strong");
          const time=card.querySelector(".calendar-timeline-time");
          const content=card.querySelector(".calendar-timeline-content");
          return {overflow:node.scrollWidth>node.clientWidth+1,cardOverflow:card.scrollWidth>card.clientWidth+1,background:getComputedStyle(card).backgroundColor,tile:getComputedStyle(tile).fontSize,ordered:matchMedia('(max-width:600px)').matches ? time.getBoundingClientRect().bottom<=content.getBoundingClientRect().top && Math.abs(time.getBoundingClientRect().left-content.getBoundingClientRect().left)<=1 : time.getBoundingClientRect().right<=content.getBoundingClientRect().left};
        });
        const prefix="timeline "+theme+" "+viewport.name+" large="+large;
        if(result.overflow||result.cardOverflow) failures.push(prefix+": horizontal overflow");
        if(result.background!=="rgba(0, 0, 0, 0)") failures.push(prefix+": service row must be flat");
        if(result.tile!==(large?"36px":"32px")) failures.push(prefix+": date tile must use shared metric token");
        if(!result.ordered) failures.push(prefix+": time must precede service content");
        checks++;
      }
      await page.locator("html").evaluate(node=>delete node.dataset.largeText);
      await page.locator("#timeline-qa").evaluate(node=>node.remove());
      // Published servant calendar: verify actual CSS geometry, not source strings.
      await page.locator("body").evaluate(body => {
        const fixture = document.createElement("section");
        fixture.id = "published-qa";
        fixture.style.cssText = "position:fixed;inset:0;overflow:auto;padding:12px;background:var(--surface);z-index:9999";
        const role = name => '<div class="daily-service-role"><span class="serving-role-label">'+name+'</span><b>Long Servant Name</b></div>';
        fixture.innerHTML = '<section class="published-calendar"><div class="published-filter"><div class="published-filter-fields"><label class="search-field">Servant name<input></label><label>Church<select><option>All locations</option></select></label><label>Service<select><option>All services</option></select></label><label>From<span class="published-date-control" data-empty="true"><span class="published-date-placeholder" aria-hidden="true">Any date</span><input type="date"></span></label><label>To<span class="published-date-control" data-empty="true"><span class="published-date-placeholder" aria-hidden="true">Any date</span><input type="date"></span></label></div></div><section class="monthly-church-content published-timeline has-assistant"><div class="daily-service-cards">'+[true,false].map(assistant=>'<article class="daily-service-card category-regular"><div class="calendar-timeline-time"><span>09:00</span><span>11:00</span></div><div class="calendar-timeline-marker"></div><div class="calendar-timeline-content"><div class="daily-service-card-heading"><div><b>Sunday Service</b></div></div><div class="daily-service-role-grid roles-3">'+role("FOH")+role("Monitor")+(assistant?role("Assistant"):"")+'</div></div></article>').join("")+'</div></section></section>';
        body.append(fixture);
      });
      const dateField = page.locator("#published-qa .published-date-control").first();
      const dateInput = dateField.locator("input");
      const datePlaceholder = dateField.locator(".published-date-placeholder");
      if (!(await datePlaceholder.isVisible()) || await dateInput.inputValue() !== "") failures.push("published empty date must display Any date without setting a value");
      await dateInput.focus();
      if (await datePlaceholder.isVisible()) failures.push("published date placeholder must hide on focus");
      await dateInput.fill("2027-01-15");
      await dateField.evaluate(node=>node.dataset.empty="false");
      await dateInput.blur();
      if (await datePlaceholder.isVisible() || await dateInput.inputValue() !== "2027-01-15") failures.push("published selected date must remain visible");
      await dateInput.fill("");
      await dateField.evaluate(node=>node.dataset.empty="true");
      await dateInput.blur();
      checks++;
      for (const large of [false,true]) {
        await page.locator("html").evaluate((node,value)=>node.dataset.largeText=String(value),large);
        const result = await page.locator("#published-qa").evaluate(node=>{
          const timeline=node.querySelector(".published-timeline");
          const grids=[...node.querySelectorAll(".daily-service-role-grid")];
          const columns=grid=>getComputedStyle(grid).gridTemplateColumns.split(" ").length;
          const desktop=timeline.clientWidth>=680&&!document.documentElement.dataset.largeText.includes("true");
          const aligned=[0,1].every(i=>Math.abs(grids[0].children[i].getBoundingClientRect().left-grids[1].children[i].getBoundingClientRect().left)<1);
          const heights=[...node.querySelectorAll("input,select")].map(el=>el.getBoundingClientRect().height);
          const three=columns(grids[0]);
          timeline.classList.remove("has-assistant");
          grids.forEach(grid=>grid.classList.replace("roles-3","roles-2"));
          grids[0].lastElementChild.remove();
          const two=columns(grids[0]);
          timeline.classList.add("has-assistant");
          grids.forEach(grid=>grid.classList.replace("roles-2","roles-3"));
          const assistant=document.createElement("div");assistant.className="daily-service-role";assistant.innerHTML="<span>Assistant</span><b>Long Servant Name</b>";grids[0].append(assistant);
          return {desktop,aligned,three,two,minHeight:Math.min(...heights),overflow:node.scrollWidth>node.clientWidth+1};
        });
        const prefix="published timeline "+theme+" "+viewport.name+" large="+large;
        if(result.overflow||!result.aligned||result.minHeight<44||result.three!==(result.desktop?3:1)||result.two!==(result.desktop?2:1)) failures.push(prefix+": "+JSON.stringify(result));
        checks++;
      }
      await page.locator("html").evaluate(node=>delete node.dataset.largeText);
      if(viewport.name==="390x844"||viewport.name==="1440x900") await page.locator("#published-qa").screenshot({path:path.join(artifactDir,"published-"+theme+"-"+viewport.name+".png"),animations:"disabled"});
      // Admin coverage and optional draft roles use the same adaptive geometry.
      await page.locator("#published-qa").evaluate(node=>{
        const timeline=node.querySelector(".published-timeline");
        timeline.querySelectorAll(".daily-service-card-heading").forEach((heading,index)=>{
          const coverage=document.createElement("span");coverage.className="calendar-row-coverage "+(index===0?"is-incomplete":"is-complete");coverage.innerHTML=index===0?'<svg width="16" height="16"></svg><span>1 role unassigned</span>':'<svg width="16" height="16"></svg>';heading.append(coverage);
        });
        const header=timeline.querySelector(".monthly-church-date > h4");if(header){const summary=document.createElement("span");summary.className="calendar-coverage-summary is-incomplete";summary.innerHTML='<svg width="16" height="16"></svg><span>1 service incomplete</span>';header.append(summary);}
        const toolbar=document.createElement("div");toolbar.className="published-toolbar";toolbar.innerHTML='<h2>Published schedules</h2><div class="published-toolbar-actions"><div class="calendar-switch published-view-switch"><button class="selected">Weekly</button><button>Monthly</button></div><button class="btn secondary published-icon-action" aria-label="Filter">F</button><button class="btn secondary published-icon-action" aria-label="Export">E</button><button class="btn secondary">History CSV</button></div>';node.prepend(toolbar);
        const grids=timeline.querySelectorAll(".daily-service-role-grid");
        grids[0].children[1].classList.add("missing");grids[0].children[1].querySelector("b").textContent="Unassigned";
        grids[0].children[2].classList.add("optional");grids[0].children[2].querySelector("span").textContent="Assistant · optional";grids[0].children[2].querySelector("b").textContent="Not assigned";
      });
      for(const large of [false,true]){
        await page.locator("html").evaluate((node,value)=>node.dataset.largeText=String(value),large);
        const admin=await page.locator("#published-qa").evaluate(node=>{
          const timeline=node.querySelector(".published-timeline");
          const grids=[...timeline.querySelectorAll(".daily-service-role-grid")];
          const desktop=timeline.clientWidth>=680&&document.documentElement.dataset.largeText!=="true";
          return {overflow:node.scrollWidth>node.clientWidth+1||timeline.scrollWidth>timeline.clientWidth+1,columns:getComputedStyle(grids[0]).gridTemplateColumns.split(" ").length,expected:desktop?3:1,coverage:[...timeline.querySelectorAll(".calendar-row-coverage")].length>0&&[...timeline.querySelectorAll(".calendar-row-coverage")].every(el=>el.getBoundingClientRect().height>0),toolbar:[...node.querySelectorAll(".published-toolbar-actions button")].every(el=>el.getBoundingClientRect().height>=44),aligned:[...timeline.querySelectorAll(".calendar-row-coverage")].every((el,_,all)=>Math.abs(el.getBoundingClientRect().right-all[0].getBoundingClientRect().right)<2),missing:!!timeline.querySelector(".daily-service-role.missing"),optional:!!timeline.querySelector(".daily-service-role.optional")};
        });
        if(admin.overflow||admin.columns!==admin.expected||!admin.coverage||!admin.toolbar||!admin.aligned||!admin.missing||!admin.optional) failures.push("admin timeline "+theme+" "+viewport.name+" large="+large+": "+JSON.stringify(admin));
        checks++;
      }
      await page.locator("html").evaluate(node=>delete node.dataset.largeText);
      if(viewport.name==="390x844"||viewport.name==="1440x900") await page.locator("#published-qa").screenshot({path:path.join(artifactDir,"admin-timeline-"+theme+"-"+viewport.name+".png"),animations:"disabled"});
      await page.locator("#published-qa").evaluate(node=>node.remove());
      // Request forms: exercise real stylesheet geometry in Chromium and WebKit.
      await page.locator("body").evaluate(body=>{
        const fixture=document.createElement("div");
        fixture.id="request-dialog-qa";
        fixture.style.cssText="position:fixed;inset:0;overflow:auto;z-index:9999;background:var(--surface);padding:12px;display:grid;justify-items:center;align-content:start;gap:16px";
        fixture.innerHTML='<section class="modal-card swap-modal"><div class="modal-head"><div><h2>Request a swap</h2></div><button class="icon-btn" aria-label="Close swap request">×</button></div><div class="swap-dialog-body"><div class="swap-source"><div class="swap-source-primary"><strong>Breakfast With God</strong><small class="swap-service-metadata"><span>06:00–07:00</span><span class="serving-role-label"><svg width="16" height="16" aria-hidden="true"></svg>FOH</span></small></div><div class="swap-source-option swap-source-required"><span class="swap-source-required-mark" aria-hidden="true">✓</span><span class="swap-source-copy"><strong>Service 7</strong><small class="swap-service-metadata"><span>19:00–21:00</span><span class="serving-role-label"><svg width="16" height="16" aria-hidden="true"></svg>FOH</span></small></span></div></div><div class="swap-flow-fields"><label>Church location<select><option>Select local church</option></select></label><label>Service date<select disabled><option>Select a date</option></select></label><label>Servant<select disabled><option>Select a servant</option></select></label></div><label>Note (optional)<textarea></textarea></label></div><div class="modal-actions"><button class="btn secondary">Cancel</button><button class="btn primary" disabled>Send swap offer</button></div></section><section class="modal-card action-dialog"><div class="modal-head"><h2>Request a replacement</h2><button class="icon-btn" aria-label="Close">×</button></div><section class="action-dialog-summary"><div class="action-dialog-summary-head"><span>Your services</span><span>1 service included</span></div><div class="action-dialog-service-row"><div class="action-dialog-service-main"><strong>Breakfast With God</strong></div><div class="action-dialog-service-metadata"><span class="action-dialog-service-time">06:00–07:00</span><span class="action-dialog-role serving-role-label"><svg width="16" height="16" aria-hidden="true"></svg>FOH</span></div></div></section><label class="action-dialog-input">Reason (optional)<textarea rows="3"></textarea></label><div class="modal-actions"><button class="btn secondary">Cancel</button><button class="btn primary">Continue</button></div></section>';
        body.append(fixture);
      });
      for(const large of [false,true]){
        await page.locator("html").evaluate((node,value)=>node.dataset.largeText=String(value),large);
        const metrics=await page.locator("#request-dialog-qa").evaluate(node=>{
          const selects=[...node.querySelectorAll("select")].map(el=>el.getBoundingClientRect().height);
          const areas=[...node.querySelectorAll("textarea")].map(el=>el.getBoundingClientRect().height);
          const dialogs=[...node.querySelectorAll(".modal-card")];
          const center=el=>{const r=el.getBoundingClientRect();return r.top+r.height/2};
          const headerDelta=Math.max(...dialogs.map(el=>Math.abs(center(el.querySelector("h2"))-center(el.querySelector(".modal-head button")))));
          const metadataDelta=Math.max(...Array.from(node.querySelectorAll(".swap-service-metadata,.action-dialog-service-metadata"), metadata=>Math.abs(center(metadata.firstElementChild)-center(metadata.lastElementChild))));
          const picker=node.querySelector(".swap-modal select"); picker.focus(); const focusStyle=getComputedStyle(picker); const pickerFocusOk=focusStyle.outlineStyle==="solid"&&parseFloat(focusStyle.outlineWidth)>=2&&parseFloat(focusStyle.outlineOffset)<=0;
          const roleLayoutOk=Array.from(node.querySelectorAll(".swap-service-metadata .serving-role-label")).every(el=>["flex","inline-flex"].includes(getComputedStyle(el).display)&&getComputedStyle(el).flexDirection==="row"&&getComputedStyle(el).whiteSpace==="nowrap");
          const swap=node.querySelector(".swap-modal"), footer=swap.querySelector(".modal-actions"), body=swap.querySelector(".swap-dialog-body");
          const footerReachable=footer.getBoundingClientRect().bottom<=swap.getBoundingClientRect().bottom+1&&getComputedStyle(body).overflowY==="auto";
          return {headerDelta,metadataDelta,pickerFocusOk,roleLayoutOk,footerReachable,minSelect:Math.min(...selects),minArea:Math.min(...areas),overflow:node.scrollWidth>node.clientWidth+1||dialogs.some(el=>el.scrollWidth>el.clientWidth+1)};
        });
        if(!metrics.pickerFocusOk||!metrics.roleLayoutOk||!metrics.footerReachable||metrics.headerDelta>2||metrics.metadataDelta>2||metrics.minSelect<44||metrics.minArea<76||metrics.overflow) failures.push("request dialogs "+theme+" "+viewport.name+" large="+large+": "+JSON.stringify(metrics));
        checks++;
      }
      await page.locator("html").evaluate(node=>delete node.dataset.largeText);
      if(viewport.name==="390x844"||viewport.name==="1440x900") await page.locator("#request-dialog-qa").screenshot({path:path.join(artifactDir,"request-dialogs-"+theme+"-"+viewport.name+".png"),animations:"disabled"});
      await page.locator("#request-dialog-qa").evaluate(node=>node.remove());

      for (const screen of screens) {
        await page.locator(".visual-screen").evaluateAll((nodes, active) => {
          for (const node of nodes) node.dataset.active = String(node.dataset.screen === active);
        }, screen);
        const metrics = await page.evaluate(() => {
          const content = document.querySelector(".content");
          const active = document.querySelector('.visual-screen[data-active="true"]');
          const nav = document.querySelector(".mobile-bottom-nav");
          const sidebar = document.querySelector(".sidebar");
          return {
            viewport: window.innerWidth,
            documentWidth: document.documentElement.scrollWidth,
            bodyWidth: document.body.scrollWidth,
            contentWidth: content ? content.scrollWidth : 0,
            contentClientWidth: content ? content.clientWidth : 0,
            activeRight: active ? active.getBoundingClientRect().right : 0,
            activeLeft: active ? active.getBoundingClientRect().left : 0,
            mobileNavDisplay: nav ? getComputedStyle(nav).display : "missing",
            sidebarDisplay: sidebar ? getComputedStyle(sidebar).display : "missing",
            contentColor: content ? getComputedStyle(content).color : "",
            matrix: (() => { const node = active?.querySelector(".bulk-matrix-wrap"); return node ? { scrollWidth: node.scrollWidth, clientWidth: node.clientWidth, overflowX: getComputedStyle(node).overflowX } : null; })(),
            matrixSelectHeaderWidth: (() => { const node = active?.querySelector(".bulk-matrix thead th:first-child"); return node ? node.getBoundingClientRect().width : 0; })(),
            bulkControls: (() => { const node = active?.querySelector(".church-bulk-controls"); return node ? { display: getComputedStyle(node).display, columns: getComputedStyle(node).gridTemplateColumns } : null; })(),
            rowActionBackground: (() => { const node = active?.querySelector(".bulk-row-action"); return node ? getComputedStyle(node).backgroundColor : ""; })(),
            dangerActionBackground: (() => { const node = active?.querySelector(".bulk-row-action.danger"); return node ? getComputedStyle(node).backgroundColor : ""; })(),
            monthlyDateFontSize: (() => { const node = active?.querySelector(".monthly-church-date>h4"); return node ? getComputedStyle(node).fontSize : ""; })(),
            personalSummaryColumns: (() => { const node = active?.querySelector(".my-schedule-summary"); return node ? getComputedStyle(node).gridTemplateColumns : ""; })(),
            myDaysNumberFontSize: (() => { const node = active?.querySelector(".my-days-card strong"); return node ? getComputedStyle(node).fontSize : ""; })(),
            serviceEligibilityCard: (() => {
              const node = active?.querySelector(".servant-role-service-eligibility");
              const parent = node?.parentElement;
              const monthly = active?.querySelector(".servant-monthly-serving-limit");
              const qualifications = active?.querySelector(".servant-role-qualification");
              if (!node || !parent || !monthly || !qualifications) return null;
              const parentStyle = getComputedStyle(parent);
              const style = getComputedStyle(node);
              const monthlyStyle = getComputedStyle(monthly);
              const qualificationStyle = getComputedStyle(qualifications);
              const availableWidth = parent.clientWidth - parseFloat(parentStyle.paddingLeft) - parseFloat(parentStyle.paddingRight);
              return {
                cardWidth: node.getBoundingClientRect().width,
                availableWidth,
                background: style.backgroundColor,
                monthlyBackground: monthlyStyle.backgroundColor,
                qualificationBackground: qualificationStyle.backgroundColor,
                borderColor: style.borderTopColor,
                monthlyBorderColor: monthlyStyle.borderTopColor,
                topMargin: style.marginTop,
                monthlyTopMargin: monthlyStyle.marginTop,
                monthlyBottomMargin: monthlyStyle.marginBottom,
              };
            })(),
            requestUi: (() => {
              const group = active?.querySelector(".grouped-swap-offer");
              const side = group?.querySelector(".grouped-swap-side");
              const adminSide = active?.querySelector(".admin-swap-side");
              const exchange = group?.querySelector(".grouped-swap-exchange");
              const actions = group?.querySelector(".grouped-swap-actions");
              const filters = Array.from(active?.querySelectorAll(".notification-kind-filters,.servant-inbox-filters") ?? []);
              const pagination = active?.querySelector(".notification-pagination");
              const input = pagination?.querySelector(".pagination-jump input");
              const history = active?.querySelector(".grouped-swap-history");
              if (!group || !side || !adminSide || !exchange || !actions || filters.length !== 2 || !pagination || !input || !history) return null;
              const style = getComputedStyle(group);
              return {
                groupRadius: style.borderRadius, groupPadding: style.paddingTop, groupGap: style.gap,
                sideBackground: getComputedStyle(side).backgroundColor,
                adminSideBackground: getComputedStyle(adminSide).backgroundColor,
                exchangeColumns: getComputedStyle(exchange).gridTemplateColumns.split(" ").length,
                actionDisplay: getComputedStyle(actions).display,
                minActionHeight: Math.min(...Array.from(actions.querySelectorAll("button"), n => n.getBoundingClientRect().height)),
                filters: filters.map(filter => {
                  const selected = filter.querySelector("button.selected");
                  const other = filter.querySelector("button:not(.selected)");
                  return { display: getComputedStyle(filter).display, columns: getComputedStyle(filter).gridTemplateColumns.split(" ").length,
                    gap: getComputedStyle(filter).gap, fontSize: getComputedStyle(selected).fontSize, radius: getComputedStyle(selected).borderRadius,
                    selectedBackground: getComputedStyle(selected).backgroundColor, otherBackground: getComputedStyle(other).backgroundColor,
                    minHeight: Math.min(...Array.from(filter.querySelectorAll("button"), n => n.getBoundingClientRect().height)),
                    overflow: filter.scrollWidth - filter.clientWidth,
                  };
                }),
                paginationOverflow: pagination.scrollWidth - pagination.clientWidth,
                paginationInputHeight: input.getBoundingClientRect().height,
                historyCollapsed: !history.open && history.querySelector(".grouped-swap-history-list").getBoundingClientRect().height === 0,
              };
            })(),
            adminSwapResponse: (() => {
              const section = active?.querySelector(".servant-requests-section");
              const footer = section?.querySelector(".admin-swap-footer");
              const pending = footer?.querySelector(".inbox-status-icon");
              const note = footer?.querySelector(".admin-swap-response-note");
              const button = footer?.querySelector(".request-actions button");
              const declined = section?.querySelector(".admin-swap-response-declined");
              if (!section || !footer || !pending || !note || !button || !declined) return null;
              const noteStyle = getComputedStyle(note);
              const noteRect = note.getBoundingClientRect();
              const pendingRect = pending.getBoundingClientRect();
              const buttonRect = button.getBoundingClientRect();
              const footerRect = footer.getBoundingClientRect();
              return {
                text: note.textContent.trim(),
                fontSize: noteStyle.fontSize,
                color: noteStyle.color,
                background: noteStyle.backgroundColor,
                borderWidths: [noteStyle.borderTopWidth, noteStyle.borderRightWidth, noteStyle.borderBottomWidth, noteStyle.borderLeftWidth],
                padding: [noteStyle.paddingTop, noteStyle.paddingRight, noteStyle.paddingBottom, noteStyle.paddingLeft],
                pendingTop: pendingRect.top + pendingRect.height / 2,
                noteTop: noteRect.top + noteRect.height / 2,
                buttonCenter: buttonRect.top + buttonRect.height / 2,
                duplicateBadge: !!footer.querySelector(".status-chip"),
                buttonRight: buttonRect.right,
                footerRight: footerRect.right,
                declinedColor: getComputedStyle(declined).color,
                pendingColor: noteStyle.color,
              };
            })(),
          };
        });
        const prefix = screen + "/" + theme + "/" + viewport.name;
        const inboxSpacing = await page.locator(".requests-panel:visible").evaluateAll(panels => panels.map(panel => {
          const tabs=panel.querySelector(".requests-center-tabs");
          const heading=panel.querySelector(".notification-history-section .requests-content-heading");
          const filter=panel.querySelector(".notification-history-section .inbox-filter-disclosure");
          const next=tabs?.nextElementSibling;
          const rect=e=>e.getBoundingClientRect();
          const buttons=[...panel.querySelectorAll(".requests-center-tabs > button")];
          const geometry=buttons.map(b=>({width:rect(b).width,height:rect(b).height,labelTop:rect(b.querySelector("b")).top}));
          return {topMargin:parseFloat(getComputedStyle(panel).marginTop),sectionGap:parseFloat(getComputedStyle(panel).rowGap),tabGap:tabs&&next?rect(next).top-rect(tabs).bottom:null,headingGap:heading&&filter?rect(filter).top-rect(heading).bottom:null,geometry};
        }));
        for(const m of inboxSpacing){
          if(m.topMargin!==0||m.sectionGap!==16||(m.tabGap!==null&&Math.abs(m.tabGap-16)>1)||(m.headingGap!==null&&Math.abs(m.headingGap-12)>1)) failures.push(prefix+": Inbox spacing token regression "+JSON.stringify(m));
          if(m.geometry.length!==3||m.geometry.some(b=>b.height<44||Math.abs(b.width-m.geometry[0].width)>1||Math.abs(b.height-m.geometry[0].height)>1||Math.abs(b.labelTop-m.geometry[0].labelTop)>1)) failures.push(prefix+": Inbox tab alignment regression "+JSON.stringify(m.geometry));
        }
        const pushGeometry = await page.locator(".push-settings-card:visible").evaluateAll(cards => cards.map(card => {
          const rect = e => e.getBoundingClientRect();
          const copy = rect(card.querySelector(".push-settings-copy"));
          const details = rect(card.querySelector(".notification-preferences"));
          const button = rect(card.querySelector("button"));
          const summary = rect(card.querySelector("summary"));
          return { left:details.left-copy.left, right:details.right-button.right, summaryRight:summary.right-details.right, buttonHeight:button.height, summaryHeight:summary.height, ordered:details.top>=copy.bottom-1, mobileButton:button.top>=details.bottom-1 };
        }));
        for (const g of pushGeometry) {
          if (Math.abs(g.left)>1 || Math.abs(g.right)>1 || Math.abs(g.summaryRight)>1 || g.buttonHeight<44 || g.summaryHeight<44 || !g.ordered || (viewport.width<=760 && !g.mobileButton)) failures.push(prefix+": notification preferences grid alignment "+JSON.stringify(g));
        }
        const statusGeometry = await page.locator(".swap-history-heading:visible, .inbox-item-title:visible").evaluateAll(rows => rows.flatMap(row => {
          const status = row.querySelector(".inbox-status");
          if (!status) return [];
          const style = getComputedStyle(status), root = getComputedStyle(document.documentElement);
          const token = status.classList.contains("rejected") ? "--status-danger-text" : status.classList.contains("pending") ? "--status-warning-text" : "--status-success-text";
          const probe = document.createElement("span"); probe.style.color = root.getPropertyValue(token).trim(); document.body.append(probe);
          const expected = getComputedStyle(probe).color; probe.remove();
          const rect = status.getBoundingClientRect(), bounds = row.getBoundingClientRect();
          return [{ color:style.color, expected, contained:rect.left>=bounds.left-1 && rect.right<=bounds.right+1 }];
        }));
        for (const status of statusGeometry) if (!status.contained || status.color !== status.expected) failures.push(prefix + ": semantic status color or containment: " + JSON.stringify(status));
        const participantGeometry = await page.locator(".grouped-swap-history-participants:visible").evaluateAll(groups => groups.map(group => {
          const [first, arrow, last] = [...group.children].map(el => el.getBoundingClientRect());
          const bounds = group.getBoundingClientRect();
          return { leftGap: arrow.left-first.right, rightGap:last.left-arrow.right, contained:first.left>=bounds.left-1 && last.right<=bounds.right+1 };
        }));
        for (const geometry of participantGeometry) {
          if (!geometry.contained || geometry.leftGap>10 || geometry.rightGap>10 || geometry.leftGap<0 || geometry.rightGap<0) failures.push(prefix + ": swap participants must remain grouped with 8px gaps: " + JSON.stringify(geometry));
        }

        if (metrics.documentWidth > viewport.width + 1) failures.push(prefix + ": document overflow " + metrics.documentWidth + "px > " + viewport.width + "px");
        if (metrics.bodyWidth > viewport.width + 1) failures.push(prefix + ": body overflow " + metrics.bodyWidth + "px > " + viewport.width + "px");
        if (metrics.contentWidth > metrics.contentClientWidth + 1) failures.push(prefix + ": content overflow " + metrics.contentWidth + "px > " + metrics.contentClientWidth + "px");
        if (metrics.activeLeft < -1 || metrics.activeRight > viewport.width + 1) failures.push(prefix + ": active feature is outside the viewport");
        if (viewport.width <= 760 && metrics.mobileNavDisplay === "none") failures.push(prefix + ": mobile navigation is hidden");
        if (viewport.width > 760 && metrics.sidebarDisplay === "none") failures.push(prefix + ": desktop sidebar is hidden");
        if (screen === "schedule-bulk" && metrics.matrixSelectHeaderWidth < 54) failures.push(prefix + ": Bulk Assignment Select column must be wide enough for its header label");
        if (screen === "schedule-bulk" && viewport.width <= 760) {
          if (!metrics.matrix || metrics.matrix.overflowX !== "auto") failures.push(prefix + ": Bulk Assignment matrix must retain its horizontal scroll container");
          if (metrics.matrix && metrics.matrix.scrollWidth <= metrics.matrix.clientWidth) failures.push(prefix + ": Bulk Assignment matrix must overflow inside its own scroll container");
          if (!metrics.bulkControls || metrics.bulkControls.display !== "grid") failures.push(prefix + ": Church-wide actions must use the responsive grid");
          if (metrics.bulkControls) {
            const columnCount = metrics.bulkControls.columns.split(" ").length;
            const expectedColumns = viewport.width <= 390 ? 1 : 2;
            if (columnCount !== expectedColumns) failures.push(prefix + ": Church-wide action grid expected " + expectedColumns + " columns, got " + columnCount);
          }
        }
        if (screen === "schedule-bulk" && theme === "dark") {
          if (metrics.rowActionBackground !== "rgb(40, 55, 80)") failures.push(prefix + ": Schedule row actions must retain their dark surface palette");
          if (metrics.dangerActionBackground !== "rgb(72, 45, 56)") failures.push(prefix + ": Schedule destructive row actions must retain their dark danger palette");
        }
        if (screen === "schedule-bulk" && metrics.monthlyDateFontSize !== "18px") failures.push(prefix + ": Monthly church date header must retain its 18px hierarchy");
        if (screen === "schedule-personal") {
          if (metrics.myDaysNumberFontSize !== "32px") failures.push(prefix + ": My Days number must use the dedicated 32px Schedule metric token at every viewport");
          if (viewport.width <= 600 && metrics.personalSummaryColumns.split(" ").length !== 1) failures.push(prefix + ": Personal Schedule summary must stack into one mobile column");
        }
        if (screen === "servants") {
          if (!metrics.serviceEligibilityCard) {
            failures.push(prefix + ": Service-specific eligibility card and neighboring panels must exist in the expanded servant detail");
          } else {
            const card = metrics.serviceEligibilityCard;
            if (Math.abs(card.cardWidth - card.availableWidth) > 2) {
              failures.push(prefix + ": Service-specific eligibility card must span the full servant-detail width (" + card.cardWidth + "px vs " + card.availableWidth + "px)");
            }
            if (card.background !== card.monthlyBackground || card.background !== card.qualificationBackground) {
              failures.push(prefix + ": Service-specific eligibility surface must match the neighboring workload and role qualification cards");
            }
            if (card.borderColor !== card.monthlyBorderColor) {
              failures.push(prefix + ": Service-specific eligibility border must match the neighboring workload card");
            }
            if (card.topMargin !== card.monthlyTopMargin || card.topMargin !== card.monthlyBottomMargin) {
              failures.push(prefix + ": Service-specific eligibility spacing must match the adjacent monthly workload card margins");
            }
          }
        }
        if (screen === "requests") {
          const response = metrics.adminSwapResponse;
          if (!response) {
            failures.push(prefix + ": admin grouped-swap pending/declined response fixtures must render");
          } else {
            if (response.text !== "Awaiting recipient") failures.push(prefix + ": pending response copy must remain concise and clear");
            if (response.fontSize !== "14px") failures.push(prefix + ": recipient response must use the shared body-small type token");
            if (response.background !== "rgba(0, 0, 0, 0)" || response.borderWidths.some((value) => value !== "0px") || response.padding.some((value) => value !== "0px")) {
              failures.push(prefix + ": recipient response must remain plain inline text without a card surface, border or padding");
            }
            if (response.declinedColor === response.pendingColor) failures.push(prefix + ": declined recipient state must retain its distinct semantic danger text color");
            if (response.duplicateBadge || Math.abs(response.pendingTop - response.noteTop) > 1 || (viewport.width > 760 && Math.abs(response.buttonCenter - response.noteTop) > 1)) {
              failures.push(prefix + ": single status icon and text must align, with action centered on desktop");
            }
            if (response.buttonRight > response.footerRight + 1 || response.buttonRight < response.footerRight - 10) {
              failures.push(prefix + ": Decline request must stay right-aligned within the request footer");
            }
          }
        }
        if (!metrics.contentColor) failures.push(prefix + ": app shell content style was not applied");
        checks++;
        if (viewport.name === "390x844" || viewport.name === "1440x900") {
          const screenshotPath = path.join(artifactDir, screen + "-" + theme + "-" + viewport.name + ".png");
          await page.screenshot({ path: screenshotPath, fullPage: true, animations: "disabled" });
        }
      }
    }
  }
} finally {
  await browser.close();
}

const summary = {
  cssFilesLoaded: uniqueCssPaths.length,
  screens: screens.length,
  viewports: viewports.map((item) => item.name),
  themes,
  layoutChecks: checks,
  screenshotCount: fs.readdirSync(artifactDir).filter((name) => name.endsWith(".png")).length,
  failures,
  artifactDir,
};
console.log(JSON.stringify(summary, null, 2));
if (failures.length > 0) throw new Error("Browser visual smoke matrix found " + failures.length + " layout issue(s).");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
