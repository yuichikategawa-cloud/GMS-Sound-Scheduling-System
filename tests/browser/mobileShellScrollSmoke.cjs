#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const root = process.cwd();
const artifactDir = process.env.VISUAL_ARTIFACT_DIR || path.join(root, ".artifacts", "mobile-shell-scroll");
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
  "src/styles/tokens.css",
  "src/styles/base.css",
  "src/styles/shared-components.css",
  "src/styles/dark-theme.css",
  "src/app/components/AppShell.css",
  "src/app/components/Sidebar.css",
  "src/app/components/AppHeader.css",
  "src/app/components/MobileNavigation.css",
  "src/features/schedule/components",
  "src/features/availability/components",
].flatMap((entry) => {
  const fullPath = path.join(root, entry);
  if (entry.endsWith(".css")) return fs.existsSync(fullPath) ? [fullPath] : [];
  return collectCss(fullPath);
});
const styles = [...new Set(cssPaths)].map((file) => fs.readFileSync(file, "utf8")).join("\n");

const scheduleMarkup = [
  '<section class="my-schedule-summary">',
  '<div class="my-days-card"><span class="my-schedule-label">UPCOMING SERVING DAYS</span><strong>4</strong><small>Unique serving days in December 2026</small></div>',
  '<div class="my-next-card" style="--church-band:#7772df"><div class="my-next-heading"><b>My next serving schedule</b></div><div class="my-next-date">Sunday, 29 November 2026</div><div class="my-next-day-group"><b class="church-identity-label">GMS Alam Sutera</b><div class="my-next-service category-regular"><b>Sunday Service</b><span>07:00–09:00 · Your role: FOH</span></div></div></div>',
  '</section>',
  '<section class="my-upcoming-panel"><div class="my-upcoming-panel-head"><div><h3>My upcoming serving assignments</h3><p class="subtle">Assignments are automatically confirmed before service.</p></div><span>5 upcoming</span></div><div class="my-upcoming-location" style="--church-band:#7772df"><h4>GMS Alam Sutera</h4><div class="my-upcoming-list">',
  '<article class="my-upcoming-item category-regular"><div class="my-upcoming-info"><b>29 Nov 2026 · Sunday Service</b><span>07:00–09:00 · Your role: FOH</span></div><div class="my-upcoming-actions"><button class="btn tiny secondary">Request swap</button><button class="btn tiny secondary">Request replacement</button></div></article>',
  '<article class="my-upcoming-item category-special"><div class="my-upcoming-info"><b>06 Dec 2026 · Christmas Celebration</b><span>09:00–11:00 · Your role: Monitor</span></div><div class="my-upcoming-actions"><button class="btn tiny secondary">Request swap</button><button class="btn tiny secondary">Request replacement</button></div></article>',
  '<article class="my-upcoming-item category-regular"><div class="my-upcoming-info"><b>13 Dec 2026 · Sunday Service</b><span>07:00–09:00 · Your role: Assistant</span></div><div class="my-upcoming-actions"><button class="btn tiny secondary">Request swap</button><button class="btn tiny secondary">Request replacement</button></div></article>',
  '<article class="my-upcoming-item category-regular"><div class="my-upcoming-info"><b>20 Dec 2026 · Sunday Service</b><span>07:00–09:00 · Your role: FOH</span></div><div class="my-upcoming-actions"><button class="btn tiny secondary">Request swap</button><button class="btn tiny secondary">Request replacement</button></div></article>',
  '<article class="my-upcoming-item category-regular"><div class="my-upcoming-info"><b>27 Dec 2026 · Sunday Service</b><span>07:00–09:00 · Your role: Monitor</span></div><div class="my-upcoming-actions"><button class="btn tiny secondary">Request swap</button><button class="btn tiny secondary">Request replacement</button></div></article>',
  '</div></div></section>',
].join("\n");

const availabilityMarkup = [
  '<div class="availability-workspace"><div class="toolbar"><div><h2>Availability</h2><p class="subtle">Manage availability and serving preferences.</p></div></div>',
  '<nav class="availability-quick-nav"><div class="availability-nav-groups"><div class="availability-nav-group"><b class="availability-nav-group-label">MY AVAILABILITY</b><div class="availability-nav-pills"><button class="btn secondary">Single entry</button><button class="btn secondary">Bulk entry</button></div></div></div></nav>',
  '<section class="availability-section-panel"><div class="availability-form-panel"><h3>Submit availability</h3><form class="availability-form"><label>Servant<select><option>Visual QA Servant</option></select></label><label>Date<input type="date"></label><label>Status<select><option>Available</option></select></label><label>Notes<textarea rows="2">Available for Sunday service.</textarea></label><button class="btn primary" type="button">Save availability</button></form></div>',
  '<div class="availability-form-panel recurring-rule-panel"><h3>Recurring availability</h3><form class="recurring-rule-form"><label class="rule-field-servant">Servant<select><option>Visual QA Servant</option></select></label><label class="rule-field-pattern">Pattern<select><option>Every week</option></select></label><label class="rule-field-dates">Starts<input type="date"></label><label class="rule-field-status">Status<select><option>Unavailable</option></select></label><button class="btn secondary">Save recurring rule</button></form></div></section>',
  '<section class="availability-overview"><div class="availability-overview-heading"><h3>Saved availability</h3><span class="availability-overview-counts">2 entries</span></div><div class="people-list"><div class="availability-person">Visual QA Servant <span class="availability-origin-badge self">Self</span></div><div class="availability-person">Second sample entry</div><div class="availability-person">Third sample entry</div></div></section></div>',
].join("\n");

function buildHtml(screen, theme) {
  const content = screen === "schedule" ? scheduleMarkup : availabilityMarkup;
  return '<!doctype html><html lang="en" data-theme="' + theme + '"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1"><title>GMS mobile shell scroll QA</title><style>' + styles + '</style></head><body>' +
    '<div class="app-shell" data-theme="' + theme + '"><aside class="sidebar"><div class="brand brand-sound-identity"><div class="brand-sound-icon">GMS</div><div><b>GMS Sound Scheduling System</b><small>SERVE WITH EXCELLENCE</small></div></div></aside>' +
    '<div class="main-area"><header class="topbar"><div><span class="eyebrow">GMS SOUND TEAM</span><h1>' + (screen === "schedule" ? "My Schedule" : "Availability") +
    '</h1></div><div class="top-actions"><span class="role-tag">Servant</span><button class="icon-btn theme-toggle" aria-label="Theme">◐</button></div></header>' +
    '<main class="content" tabindex="0"><section class="mobile-shell-fixture" data-screen="' + screen + '">' + content + '</section></main>' +
    '<nav class="mobile-bottom-nav" aria-label="Primary navigation"><button class="mobile-nav-item active"><span>Schedule</span></button><button class="mobile-nav-item"><span>Availability</span></button><button class="mobile-nav-item"><span>Inbox</span></button><button class="mobile-nav-item"><span>More</span></button></nav>' +
    '</div></div></body></html>';
}

const viewports = [
  { name: "320x740", width: 320, height: 740 },
  { name: "390x844", width: 390, height: 844 },
  { name: "430x932", width: 430, height: 932 },
];
const themes = ["light", "dark"];
const screens = ["schedule", "availability"];

async function main() {
  const browser = await chromium.launch({ headless: true });
  const failures = [];
  let checks = 0;
  try {
    const page = await browser.newPage({ deviceScaleFactor: 1 });
    page.setDefaultTimeout(10000);
    for (const viewport of viewports) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      for (const theme of themes) {
        for (const screen of screens) {
          await page.setContent(buildHtml(screen, theme), { waitUntil: "domcontentloaded" });
          const metrics = await page.evaluate(() => {
            const shell = document.querySelector(".app-shell");
            const content = document.querySelector(".content");
            const nav = document.querySelector(".mobile-bottom-nav");
            const active = document.querySelector(".mobile-shell-fixture");
            const contentRect = content?.getBoundingClientRect();
            const navRect = nav?.getBoundingClientRect();
            return {
              documentHeight: document.documentElement.scrollHeight,
              bodyHeight: document.body.scrollHeight,
              documentWidth: document.documentElement.scrollWidth,
              shellHeight: shell?.getBoundingClientRect().height ?? 0,
              contentBottom: contentRect?.bottom ?? 0,
              contentScrollHeight: content?.scrollHeight ?? 0,
              contentClientHeight: content?.clientHeight ?? 0,
              contentOverflowY: content ? getComputedStyle(content).overflowY : "missing",
              navTop: navRect?.top ?? 0,
              navBottom: navRect?.bottom ?? 0,
              navPosition: nav ? getComputedStyle(nav).position : "missing",
              navDisplay: nav ? getComputedStyle(nav).display : "missing",
              activeBottom: active?.getBoundingClientRect().bottom ?? 0,
            };
          });
          const prefix = screen + "/" + theme + "/" + viewport.name;
          if (metrics.documentHeight > viewport.height + 1) failures.push(prefix + ": document scrolls behind the app shell");
          if (metrics.bodyHeight > viewport.height + 1) failures.push(prefix + ": body grows beyond the mobile viewport");
          if (metrics.documentWidth > viewport.width + 1) failures.push(prefix + ": document has horizontal overflow");
          if (Math.abs(metrics.shellHeight - viewport.height) > 1) failures.push(prefix + ": app shell does not match the mobile viewport height");
          if (metrics.navDisplay === "none") failures.push(prefix + ": mobile navigation is hidden");
          if (metrics.navPosition === "fixed") failures.push(prefix + ": mobile navigation is fixed over content instead of occupying layout space");
          if (metrics.contentOverflowY !== "auto") failures.push(prefix + ": main content is not the dedicated vertical scroll container");
          if (metrics.contentScrollHeight <= metrics.contentClientHeight + 1) failures.push(prefix + ": fixture content is not vertically scrollable");
          if (metrics.contentBottom > metrics.navTop + 1) failures.push(prefix + ": content region extends beneath the bottom navigation");
          if (Math.abs(metrics.navBottom - viewport.height) > 1) failures.push(prefix + ": bottom navigation is not aligned with the viewport bottom");

          const bottom = await page.evaluate(() => {
            const content = document.querySelector(".content");
            const nav = document.querySelector(".mobile-bottom-nav");
            const active = document.querySelector(".mobile-shell-fixture");
            if (!content || !nav || !active) return null;
            content.scrollTop = content.scrollHeight;
            return {
              scrollTop: content.scrollTop,
              maxScrollTop: content.scrollHeight - content.clientHeight,
              contentBottom: content.getBoundingClientRect().bottom,
              navTop: nav.getBoundingClientRect().top,
              activeBottom: active.getBoundingClientRect().bottom,
            };
          });
          if (!bottom || bottom.maxScrollTop <= 0 || bottom.scrollTop < bottom.maxScrollTop - 1) {
            failures.push(prefix + ": main content cannot scroll to its end");
          } else if (bottom.activeBottom > bottom.navTop + 1 || bottom.activeBottom > bottom.contentBottom + 1) {
            failures.push(prefix + ": the final page content remains underneath the navigation after scrolling to the end");
          }

          if (screen === "availability") {
            const scrollIntoView = await page.evaluate(() => {
              const content = document.querySelector(".content");
              const target = document.querySelector(".rule-field-status");
              if (!content || !target) return null;
              content.scrollTop = 0;
              target.scrollIntoView({ behavior: "auto", block: "center" });
              return { contentScrollTop: content.scrollTop, windowScrollY: window.scrollY };
            });
            if (!scrollIntoView || scrollIntoView.contentScrollTop <= 0 || scrollIntoView.windowScrollY !== 0) {
              failures.push(prefix + ": Availability scrollIntoView does not move the inner content scroller");
            }
          }

          if (viewport.name === "390x844") {
            const screenshotBase = "mobile-shell-" + screen + "-" + theme + "-390x844";
            await page.evaluate(() => { const content = document.querySelector(".content"); if (content) content.scrollTop = 0; });
            await page.screenshot({ path: path.join(artifactDir, screenshotBase + "-top.png"), animations: "disabled" });
            await page.evaluate(() => { const content = document.querySelector(".content"); if (content) content.scrollTop = content.scrollHeight; });
            await page.screenshot({ path: path.join(artifactDir, screenshotBase + "-bottom.png"), animations: "disabled" });
          }
          checks++;
        }
      }
    }
  } finally {
    await browser.close();
  }

  const summary = {
    screens,
    viewports: viewports.map((viewport) => viewport.name),
    themes,
    layoutChecks: checks,
    screenshotCount: fs.readdirSync(artifactDir).filter((name) => name.endsWith(".png")).length,
    failures,
    artifactDir,
  };
  console.log(JSON.stringify(summary, null, 2));
  if (failures.length) throw new Error("Mobile app-shell scroll regression found " + failures.length + " issue(s).");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
