# Servant Schedule UI — design audit and specification

**Status:** Implemented on `feat/servant-schedule-visual-redesign`; reference audit completed; pending exact-head CI, browser verification, Preview approval, and owner QA.

**Reference audit:** See [`SERVANT_SCHEDULE_REFERENCE_AUDIT.md`](./SERVANT_SCHEDULE_REFERENCE_AUDIT.md) for the full inventory, review status, current URL corrections, and adopt/adapt/reject decisions. The uploaded dashboard video was inspected directly. Some X pages and one legacy gallery URL remain inaccessible or ambiguous; the audit records those limits.

## Design intent

Make the servant Schedule page feel like one calm, dependable product surface. Visual hierarchy should come from typography, spacing, alignment, and meaningful state—not decoration. Preserve all schedule data, eligibility, request cutoffs, actions, and workflow behavior.

## Before → after rationale

| Before | After | User benefit |
|---|---|---|
| Personal summary cards used unrelated 13/14/16/18px gaps, 14/15px radii and bespoke shadows | Shared 4/8 spacing tokens, 16px panel radius, semantic surface/border/shadow tokens | Predictable rhythm and cleaner alignment |
| My Days number had a separate 48px mobile override and heavy weight | One shared 28px metric token with tabular numerals | Same hierarchy across viewport sizes; no jump in type scale |
| My Next card used 5px colored top stripe and hard-coded dark colors | 4px church identity rail, tokenized surface and text | Location identity remains clear without overpowering content |
| Upcoming assignments combined several overlapping category fills, inset shadows, border overrides and duplicated dark rules | One restrained category tint and one accent rail; request actions use semantic info/warning variants | Less visual noise; category and action meaning remain legible |
| Desktop and mobile used separate ad-hoc paddings and sizes | Same 4/8 spacing rhythm with a single-column compact layout at 760px | Consistent behavior and more deliberate desktop composition |
| Count label said only “upcoming” | Count explicitly says assignment/assignments and has an accessible label | Faster comprehension and clearer screen-reader output |

## Spacing

Only use this spacing scale for layout gaps, padding and margins:
- 4px — icon/text micro-gap, compact label offset
- 8px — control and metadata gap
- 12px — card content and compact list rhythm
- 16px — standard component padding
- 24px — panel padding and section separation
- 32px — major section separation
- 48px — page-level separation

Do not create local spacing values. Dimensions that are not spacing (e.g. 1px borders, 32px icon buttons, 40px touch targets) are governed by control and accessibility specs, not the spacing scale.

## Typography

Font ownership remains unchanged: DM Sans for body, labels, controls and navigation; Manrope for primary/display headings.

| Role | Token | Size | Weight | Line-height |
|---|---|---:|---:|---:|
| App title | `--type-app-title` | 23px | 700 | 1.25 |
| Page title | `--type-page-title` | 20px | 700 | 1.25 |
| Panel title | `--type-panel-title` | 18px | 700 | 1.35 |
| Section title | `--type-section-title` | 16px | 700 | 1.35 |
| Card title | `--type-card-title` / `--type-card-title-compact` | 18/17px | 700 | 1.35 |
| Body | `--type-body` | 14px | 400–500 | 1.5 |
| Secondary body | `--type-body-small` | 13px | 400 | 1.5 |
| Button | `--type-button` | 12px | 600 | 1.3 |
| Label | `--type-label` | 12px | 600–700 | 1.3 |
| Metric | `--type-metric` / `--type-metric-prominent` | 21/25px | 700–750 | 1.15 |
| Schedule summary metric | `--type-schedule-metric-prominent` | 28px | 750 | 1.15 |

Metrics use tabular numerals. The 28px Schedule summary emphasis is feature-scoped so it does not alter established typography across other GMS menus and pages. Keep global app/page/control type tokens at their pre-existing sizes. Avoid all-caps tracking for ordinary labels; reserve modest tracking for short overline labels.

## Surface, radius and elevation

- Controls: `--radius-control: 8px`.
- Cards: `--radius-card: 12px`.
- Panels: `--radius-panel: 16px`.
- Pills: `--radius-pill: 999px`.
- Default surfaces use `--surface`, secondary content uses `--surface-muted`, borders use `--border-subtle`, and stronger separation uses `--border-strong`.
- Use `--shadow-card` for quiet card separation; reserve `--shadow-overlay` for overlays. Avoid stacked inset shadows and decorative gradients.
- Dark theme uses the same semantic tokens; do not add feature-local dark hex colors.

## Iconography

Use the existing Lucide React set, 1.75–2px stroke, consistent 16px inline / 20px prominent sizing, and currentColor. Icons support labels; they do not replace text on primary actions. Avoid mixing filled and outlined icon families in one workflow.

## Usability principles

- **Affordance:** real buttons look actionable; disabled actions are visibly disabled and retain explanatory cutoff text.
- **Feedback:** retain existing immediate state feedback and short shared motion; honor reduced-motion preferences.
- **Constraints:** keep swap/replacement cutoff and schedule eligibility rules unchanged.
- **Mapping:** group assignments by church, keep church identity on a single restrained rail, and place actions adjacent to the assignment they affect.
- **Don’t Make Me Think:** remove duplicate decorative signals, use explicit singular/plural assignment counts, keep dates/service names as the strongest item label, and keep supporting role/time metadata secondary.

## Responsive behavior

- Desktop: two-column personal summary with a compact My Days metric and a wider My Next panel; assignment actions remain adjacent to their assignment.
- Mobile: stack summary panels, make assignment actions wrap below the relevant assignment, preserve comfortable touch targets, and keep month swipe behavior. Desktop month controls remain visible only where there is room.
- Test at 1440px, 1024px, 768px, 390px and 320px, in light and dark themes.

## Scope and safeguards

UI/CSS and design documentation only. No scheduling logic, assignment algorithm, persistence, database, migrations, security, or Production changes. No new dependency. Merge and Preview deployment each require separate owner approval.
