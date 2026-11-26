#!/usr/bin/env node
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const root = process.cwd();
const artifactDir = process.env.VISUAL_ARTIFACT_DIR || path.join(root, ".artifacts", "modularity-visual");
fs.mkdirSync(artifactDir, { recursive: true });

function collectCss(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((entry) => {
      const fullPath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        // ScheduleWorkspace.css is the entry point; its ordered imports are expanded below.
        if (entry.name === "schedule-workspace") return [];
        return collectCss(fullPath);
      }
      return entry.isFile() && entry.name.endsWith(".css") ? [fullPath] : [];
    });
}

const cssPaths = [
  "src/styles/tokens.css", "src/styles/base.css",
  "src/styles/shared-components.css", "src/styles/dark-theme.css",
  "src/App.css", "src/app/components", "src/shared/components",
  "src/features/schedule/components", "src/features/availability/components",
  "src/features/servants/components", "src/features/requests/components",
].flatMap((entry) => {
  const fullPath = path.join(root, entry);
  if (entry.endsWith(".css")) return fs.existsSync(fullPath) ? [fullPath] : [];
  return collectCss(fullPath);
});
const scheduleWorkspaceComponentCss = path.join(root, "src/features/schedule/components/ScheduleWorkspaceComponent.css");
const scheduleDialogsCss = path.join(root, "src/features/schedule/components/ScheduleDialogs.css");
const scheduleManagementCss = path.join(root, "src/features/schedule/components/ScheduleManagementPanels.css");
const scheduleManagementGroupActionsCss = path.join(root, "src/features/schedule/components/ScheduleManagementGroupActions.css");
const scheduleManagementMatrixStatusCss = path.join(root, "src/features/schedule/components/ScheduleManagementMatrixStatus.css");
const scheduleManagementMatrixCss = path.join(root, "src/features/schedule/components/ScheduleManagementMatrix.css");
const componentOwnedScheduleCss = new Set([scheduleWorkspaceComponentCss, scheduleDialogsCss, scheduleManagementCss, scheduleManagementGroupActionsCss, scheduleManagementMatrixStatusCss, scheduleManagementMatrixCss].map((file) => path.resolve(file)));
const uniqueCssPaths = [
  ...new Set(cssPaths.filter((file) => !componentOwnedScheduleCss.has(path.resolve(file)))),
  ...(fs.existsSync(scheduleWorkspaceComponentCss) ? [scheduleWorkspaceComponentCss] : []),
  ...(fs.existsSync(scheduleManagementCss) ? [scheduleManagementCss] : []),
  ...(fs.existsSync(scheduleManagementGroupActionsCss) ? [scheduleManagementGroupActionsCss] : []),
  ...(fs.existsSync(scheduleManagementMatrixStatusCss) ? [scheduleManagementMatrixStatusCss] : []),
  ...(fs.existsSync(scheduleManagementMatrixCss) ? [scheduleManagementMatrixCss] : []),
  ...(fs.existsSync(scheduleDialogsCss) ? [scheduleDialogsCss] : []),
];
if (uniqueCssPaths.length < 8) throw new Error("Expected global shell and four feature stylesheet groups; found only " + uniqueCssPaths.length + " CSS files.");
function inlineCssImports(file, loaded = new Set()) {
  const absolute = path.resolve(file);
  if (loaded.has(absolute)) return "";
  loaded.add(absolute);
  const source = fs.readFileSync(absolute, "utf8");
  return source.replace(
    /@import\s+(?:url\(\s*)?["']([^"']+)["']\s*\)?\s*[^;]*;/gi,
    (statement, specifier) => {
      if (/^(?:[a-z]+:|\/\/|#)/i.test(specifier)) return statement;
      const importedPath = path.resolve(path.dirname(absolute), specifier);
      if (!importedPath.startsWith(root + path.sep)) {
        throw new Error("CSS import escapes repository root: " + specifier + " from " + absolute);
      }
      if (!fs.existsSync(importedPath)) {
        throw new Error("Missing imported CSS module: " + specifier + " from " + absolute);
      }
      return inlineCssImports(importedPath, loaded);
    },
  );
}
const loadedStylesheets = new Set();
const styles = uniqueCssPaths.map((file) => inlineCssImports(file, loadedStylesheets)).join("\n");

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
  '<div class="schedule-workspace-tabs" role="tablist" aria-label="Schedule workspace"><button role="tab">Overview</button><button role="tab">Build schedule</button><button role="tab">Service setup</button><button role="tab" aria-selected="true" class="selected">View calendar</button></div>',
  '<section class="schedule-workspace-panel" role="tabpanel" aria-label="Schedule calendar"><div class="toolbar calendar-workspace-heading"><div><h2>Schedule calendar</h2><p class="subtle">Browse daily schedules by church location.</p></div><div class="toolbar-actions"><button class="btn secondary">Export</button></div></div>',
  '<div class="calendar-switch"><span>Calendar grouping</span><button class="selected">Weekly</button><button>Monthly</button></div><details class="filter-panel filter-panel-collapsible" open><summary class="filter-title"><span><b>Filter schedule</b></span></summary><div class="filters">',
  '<label class="search-field"><span>Servant name · any role</span><input placeholder="Search servant name"></label><label><span>Church location</span><select><option>All locations</option></select></label><label><span>Service</span><select><option>All services</option></select></label><label><span>From</span><input type="date"></label><label><span>To</span><input type="date"></label></div><button class="clear-btn">Clear all filters</button></details>',
  '<details class="collapsible-panel" open><summary><span><b>Weekly calendar · Daily overview</b><small>3 days · summary by church location</small></span></summary><div class="daily-overview"><section class="calendar-period"><h3>Sunday · 29 November 2026</h3><article class="daily-service-card"><div class="daily-service-card-heading"><div><b>Service 1</b><small>GMS Alam Sutera · 07:00–09:00</small></div><span class="status-chip">Published</span></div></article></section></div></details></section></section>',
  '<section class="visual-screen" data-screen="availability" aria-label="Availability visual fixture"><div class="availability-workspace"><div class="toolbar"><div><h2>Availability</h2><p class="subtle">Manage availability and serving preferences.</p></div></div>',
  '<nav class="availability-quick-nav"><div class="availability-nav-groups"><div class="availability-nav-group"><b class="availability-nav-group-label">MY AVAILABILITY</b><div class="availability-nav-pills"><button class="btn secondary">Single entry</button><button class="btn secondary">Bulk entry</button></div></div></div></nav>',
  '<section class="availability-section-panel"><div class="availability-form-panel"><h3>Submit availability</h3><form class="availability-form"><label>Servant<select><option>Visual QA Servant</option></select></label><label>Date<input type="date" value="2026-11-29"></label><label>Status<select><option>Available</option><option>Unavailable</option></select></label><label>Notes<textarea rows="2">Available for Sunday service.</textarea></label><button class="btn primary" type="button">Save availability</button></form></div>',
  '<div class="availability-form-panel recurring-rule-panel"><h3>Recurring availability</h3><form class="recurring-rule-form"><label class="rule-field-servant">Servant<select><option>Visual QA Servant</option></select></label><label class="rule-field-pattern">Pattern<select><option>Every week</option></select></label><label class="rule-field-dates">Starts<input type="date"></label><label class="rule-field-status">Status<select><option>Unavailable</option></select></label><button class="btn secondary">Save recurring rule</button></form></div></section>',
  '<section class="availability-overview"><div class="availability-overview-heading"><h3>Saved availability</h3><span class="availability-overview-counts">2 entries</span></div><div class="people-list"><div class="availability-person">Visual QA Servant <span class="availability-origin-badge self">Self</span></div></div></section></div></section>',
  '<section class="visual-screen" data-screen="servants" aria-label="Servant Information visual fixture"><div class="servant-info-page"><div class="toolbar"><div><h2>Servant Information</h2><p class="subtle">Directory, qualifications and serving overview.</p></div><div class="toolbar-actions"><button class="btn primary">Add servant</button></div></div>',
  '<section class="servant-kpi-grid"><article class="servant-kpi"><span>Total servants</span><b>42</b></article><article class="servant-kpi"><span>Linked accounts</span><b>36</b></article><article class="servant-kpi"><span>Active this month</span><b>28</b></article><article class="servant-kpi"><span>Needs attention</span><b>2</b></article></section>',
  '<section class="servant-directory-block"><div class="servant-directory-heading"><div><h3>Servant directory</h3><p class="subtle">Search servants and review their qualifications.</p></div><b>42 servants</b></div><div class="servant-filters"><input placeholder="Search name"><select><option>All locations</option></select><select><option>All roles</option></select><select><option>All accounts</option></select></div>',
  '<div class="servant-record-list"><article class="servant-record"><div class="servant-record-heading"><button class="servant-record-summary"><span class="servant-avatar">VQ</span><span class="servant-record-name"><b>Visual QA Servant</b><small>Linked account · GMS Alam Sutera</small></span></button><button class="btn secondary servant-link-trigger">Linked</button></div><div class="servant-record-detail"><div><h4>Serving qualifications</h4><p>FOH · Monitor · Assistant</p></div><div><h4>Monthly serving limit</h4><p>4 serving days</p></div><div><h4>Recent activity</h4><p>Last served this month</p></div></div></article></div></section></div></section>',
  '<section class="visual-screen" data-screen="requests" aria-label="Requests and Inbox visual fixture"><div class="requests-panel"><div class="requests-center-heading"><h2>Requests &amp; Inbox</h2><p class="subtle">Review serving requests and notifications.</p></div><div class="requests-center-tabs"><button class="selected">Requests</button><button>Inbox</button><button>History</button></div>',
  '<section class="requests-content-card"><div class="list-heading"><h3>Servant requests</h3><span>2 pending</span></div><article class="request-row"><div class="request-main"><b>Sunday Service 2 · Swap request</b><small>Visual QA Servant · 29 November 2026</small></div><div class="request-actions"><button class="btn secondary tiny">Decline</button><button class="btn primary tiny">Accept</button></div></article></section>',
  '<section class="servant-inbox"><div class="inbox-intro"><div><h2>Inbox</h2><p class="subtle">Updates about your serving schedule.</p></div><span class="inbox-unread-count">2 unread</span></div><div class="inbox-list">',
  '<article class="inbox-item"><div class="inbox-item-icon">↔</div><div class="inbox-item-body"><div class="inbox-item-title"><b>Grouped swap offer</b><span class="inbox-status pending">Pending</span></div><p>Review the complete swap bundle for Sunday, 29 November.</p><small>Just now</small></div></article>',
  '<article class="inbox-item"><div class="inbox-item-icon">✓</div><div class="inbox-item-body"><div class="inbox-item-title"><b>Schedule published</b><span class="inbox-status approved">Published</span></div><p>Your serving assignment is confirmed for the next weekend.</p><small>Yesterday</small></div></article></div></section></div></section>',
  '</main></div>',
  '<nav class="mobile-bottom-nav" aria-label="Mobile navigation"><button class="mobile-nav-item active"><span>Schedule</span></button><button class="mobile-nav-item"><span>Availability</span></button><button class="mobile-nav-item"><span>Requests</span></button><button class="mobile-nav-item"><span>More</span></button></nav></div>'
].join("\n");

const screens = ["schedule", "availability", "servants", "requests"];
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
const browser = await chromium.launch({ headless: true });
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
          };
        });
        const prefix = screen + "/" + theme + "/" + viewport.name;
        if (metrics.documentWidth > viewport.width + 1) failures.push(prefix + ": document overflow " + metrics.documentWidth + "px > " + viewport.width + "px");
        if (metrics.bodyWidth > viewport.width + 1) failures.push(prefix + ": body overflow " + metrics.bodyWidth + "px > " + viewport.width + "px");
        if (metrics.contentWidth > metrics.contentClientWidth + 1) failures.push(prefix + ": content overflow " + metrics.contentWidth + "px > " + metrics.contentClientWidth + "px");
        if (metrics.activeLeft < -1 || metrics.activeRight > viewport.width + 1) failures.push(prefix + ": active feature is outside the viewport");
        if (viewport.width <= 760 && metrics.mobileNavDisplay === "none") failures.push(prefix + ": mobile navigation is hidden");
        if (viewport.width > 760 && metrics.sidebarDisplay === "none") failures.push(prefix + ": desktop sidebar is hidden");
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
