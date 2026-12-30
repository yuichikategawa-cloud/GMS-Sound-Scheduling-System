import { assert, assertBalancedCss, readGlobalStyles, readRepoFile } from "./helpers.ts";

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

Deno.test("app theme persistence and document theme-color behavior remain in the app shell", async () => {
  const app = await readRepoFile("src/App.tsx");
  assert(app.includes('window.localStorage.getItem("gms-sound-theme")'), "The saved theme preference must still be restored from localStorage.");
  assert(app.includes('window.localStorage.setItem("gms-sound-theme",theme)'), "The selected theme must still persist to localStorage.");
  assert(app.includes("document.documentElement.dataset.theme=theme"), "The document root must still receive the active data-theme value.");
  assert(app.includes('themeColor?.setAttribute("content",theme==="dark"?"#101727":"#171d35")'), "The browser theme color must still track the selected theme.");
  assert(app.includes("theme={theme}"), "The active theme must still be passed into the app shell.");
});

Deno.test("App shell, sidebar, header and mobile navigation own their presentation", async () => {
  const [
    layout, globalCss, shellCss,
    sidebarComponent, sidebarCss,
    headerComponent, headerCss,
    mobileComponent, mobileCss, app, servantPanel, scrollLock,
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
    readRepoFile("src/App.tsx"),
    readRepoFile("src/features/servants/components/ServantInformationPanel.tsx"),
    readRepoFile("src/shared/appScrollLock.ts"),
  ]);
  assert(layout.includes('import "./AppShell.css";'), "AppLayout must import its shell frame stylesheet.");
  const contentEnd = layout.indexOf("</main>");
  const navigationIndex = layout.indexOf("{mobileNavigation}");
  const mainAreaEnd = layout.indexOf("</div>", contentEnd);
  assert(contentEnd >= 0 && navigationIndex > contentEnd && navigationIndex < mainAreaEnd,
    "Mobile navigation must be in the main-area flow after the scrollable content, not a fixed shell sibling.");
  assert(layout.includes('<main className="content" tabIndex={0}>{children}</main>'),
    "The scrollable main content must remain keyboard-focusable.");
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
  assert(shellCss.includes("height:100dvh;") && shellCss.includes("display:flex;") &&
    shellCss.includes("overflow-y:auto;") && shellCss.includes("overscroll-behavior-y:contain;"),
    "Mobile app shell must reserve a viewport-height row for navigation and scroll content within its own region.");
  assert(shellCss.includes("padding:22px 15px 24px;") &&
    !shellCss.includes("calc(92px + env(safe-area-inset-bottom))"),
    "Scrollable content must use normal bottom spacing rather than padding intended to compensate for an overlapping fixed bar.");
  assert(mobileCss.includes("position:relative;z-index:30;flex:0 0 auto;width:100%;") &&
    !mobileCss.includes("position:fixed;z-index:30;left:0;right:0;bottom:0;"),
    "The mobile bottom navigation must participate in layout flow and reserve its own height.");
  assert(app.includes('import { lockAppScroll } from "./shared/appScrollLock";') &&
    app.includes("if(overlayOpen) return lockAppScroll();"),
    "App-level dialogs must lock both document and scrollable content.");
  assert(servantPanel.includes('import { lockAppScroll } from "../../../shared/appScrollLock";') &&
    servantPanel.includes("const releaseScrollLock = lockAppScroll();"),
    "The servant account-link dialog must use the shared app scroll lock.");
  assert(scrollLock.includes('document.querySelector<HTMLElement>(".app-shell .content")') &&
    scrollLock.includes("activeLocks += 1") && scrollLock.includes("activeLocks -= 1"),
    "The shared scroll lock must reference-count overlapping dialogs and lock the inner content scroller.");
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
  assert(layout.includes('<main className="content" tabIndex={0}>{children}</main>'),
    "The offline status banner must remain inside the keyboard-focusable App Shell content region.");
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
