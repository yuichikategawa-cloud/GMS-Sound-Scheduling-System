# Requests and Inbox — visual consistency (first pass)

Baseline: `develop` at `3c475e6278fda9c03504b94b8f3db5efeaf497b5`.

## Confirmed findings and scope

- **RI-01 — Exchange cards:** competing base rules and feature-local spacing/radii; the mobile action grid was overridden unconditionally by a later flex rule. Use the shared 4/8 spacing, semantic surfaces and type scale, keeping desktop two-sided exchange and mobile stacked exchange/actions. Use a restrained semantic danger secondary action for decline; the acceptance/decline callbacks are untouched.
- **RI-02 — Filters:** the servant and admin category controls duplicate styling and theme rules. Share one control and selected-state treatment, retaining both existing filter lists, counts, aria-pressed values, and callbacks. At 380px and below, use one column; at 381–560px use two columns with All spanning both.
- **RI-03 — Pagination:** feature CSS previously addressed an obsolete page-indicator button. Target the shared PaginationControls markup (summary, actions, page input) and preserve all five navigation controls including jump input. Allow wrapping; no overflow.
- **RI-04 — Swap history:** move the participant layout out of inline styles into RequestsInbox.css, make summary count a sibling, and retain the native collapsed details and transaction snapshot text.
- **RI-05 — Heading scale:** use shared 20/18px page title tokens for both Requests and Inbox; do not alter global token values.

## Verification

Use the representative Requests browser fixture for light and dark at 320, 360, 375, 390, 430, 768, 1024, 1440px, checking card/side computed styles, action stacking/minimum target, filter selection/geometry, pagination overflow and default collapsed history. Preserve the existing inline admin recipient-status check, request architecture and style ownership tests. Actual authenticated Preview QA remains a separate step, requiring explicit approval.

## Non-goals

No scheduling, eligibility, request validation, accept/decline/approval logic, notification query/filter logic, persistence, database, migration, security, dependency or deployment changes. Inbox notification card presentation and remaining legacy dark rules are follow-ups, not silently expanded in this first pass.
