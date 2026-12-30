# Mobile App Shell — scroll and navigation layout

**Status:** Implemented on `fix/mobile-bottom-nav-content-overlap-2026-12-30`, based on `46ee9a4e8b5a17b6b2725e608b67254ee5ecbf71`; exact-head CI and browser verification are the next gates. This change does not authorize a merge or Preview/Production deployment.

## User-visible behavior

On phone-sized viewports, the app header remains at the top, the main content owns the vertical scroll region, and the mobile bottom navigation occupies a separate row at the bottom of the app shell. Content therefore cannot pass underneath the navigation while scrolling. The navigation keeps its existing visual treatment and safe-area padding.

The Schedule and Availability workspaces are the primary regression cases. Availability's existing `scrollIntoView` behavior must continue to scroll the main content region rather than the document.

## Layout and modal-scroll contract

- The mobile app shell is sized to the dynamic viewport.
- The main area is a column layout. Header and navigation keep their intrinsic heights; `.content` is the flexible, keyboard-focusable vertical scroller.
- The mobile navigation remains in normal layout flow. It is not fixed over page content.
- Modal surfaces block both document scrolling and the inner content scroller. A shared reference count ensures overlapping modal surfaces restore original styles only after the final lock is released.
- Safe-area padding remains on the navigation, not as compensating bottom padding on the content.

## Visual consistency reference

This shared-shell change uses the servant Schedule design specification and reference audit as design guardrails:

- [Servant Schedule design system — reviewed at commit 96b95af](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/blob/96b95af548199477ab5a0fd95f6f552a2cbbe3b8/docs/design/SERVANT_SCHEDULE_DESIGN_SYSTEM.md)
- [Servant Schedule reference audit — reviewed at commit 96b95af](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/blob/96b95af548199477ab5a0fd95f6f552a2cbbe3b8/docs/design/SERVANT_SCHEDULE_REFERENCE_AUDIT.md)

Preserve DM Sans for interface text, labels, controls and navigation; Manrope for primary headings; existing shared semantic type tokens; the 4/8pt spacing scale; semantic light/dark surfaces; existing Lucide iconography; and restrained interaction styling. Do not import the Schedule page redesign or change app-wide type sizes, feature typography, scheduling behavior, or data rules as part of this shell fix.

## Verification

- Deno unit regression: nested app scroll locks retain the lock until the last release and restore exact original inline overflow values.
- App-shell style ownership: navigation placement, content scroller, keyboard focus, shared modal lock usage, and component stylesheet ownership.
- Playwright regression: Schedule and Availability at 320, 390 and 430px, in light and dark themes; assert no document overflow, no navigation/content intersection, inner scrolling to the end, and Availability `scrollIntoView` targeting the inner scroller.
- Screenshots capture top and bottom scroll positions at 390×844 in both themes.
