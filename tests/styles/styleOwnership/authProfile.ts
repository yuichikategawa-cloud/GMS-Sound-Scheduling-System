import { assert, assertBalancedCss, readGlobalStyles, readRepoFile } from "./helpers.ts";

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

Deno.test("Member profile dark theme does not retain superseded form and fieldset color rules", async () => {
  const css = await readRepoFile("src/features/auth/components/MemberProfilePanel.css");
  assert(!css.includes("background:#1b2437!important;"), "The fully overridden member form surface must be removed.");
  assert(css.includes("background: #202f46 !important;"), "The current member CG-day fieldset background must be preserved.");
  assert(css.includes("color:#edf3fb!important;"), "Member CG-day legend and labels must retain the final contrast color.");
  assert(!css.includes("color: #dbe5f2 !important;"), "The superseded member weekday label color must be removed.");
  assertBalancedCss(css, "MemberProfilePanel.css");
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
