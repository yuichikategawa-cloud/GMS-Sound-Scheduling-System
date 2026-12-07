# Deployment workflow walkthrough — 2026-12-07

**Status:** IN PROGRESS — authenticated Preview QA is user-confirmed PASS; Production backup/restore, migration/recovery, and final code-review gates remain outstanding.  
**Purpose:** Walk through the complete develop → Preview → testing → Production candidate → main → Production path once, then turn the verified procedure into a reusable skill in `skills/`.

## 1. User-selected workflow

The user selected one combined lifecycle:

1. Approved feature work is integrated into `develop`.
2. The selected `develop` candidate is deployed to Preview after explicit approval.
3. Automated checks and authenticated human QA are completed against the exact candidate.
4. A Production release candidate is prepared from the current `main` baseline.
5. Only the approved/tested changes are promoted using a release manifest.
6. The user explicitly approves the `main` merge and Production release.
7. Approved Production migrations/deployment are performed and post-release checks are recorded.

## 2. Important existing GMS release design

The repository already documents this approach in:

- `docs/release/RELEASE_PROCESS.md`
- `docs/IMPLEMENTATION_AND_RELEASE_RULES.md`
- `docs/release/PRODUCTION_STAGING_PARITY_REFERENCE_2026-11-26.md`

**Do not wholesale-merge `develop` into `main`.** The histories are intentionally divergent and `main` contains Production-only files and migration history. The release process records the tested `develop` SHA, creates a candidate from the current `main` baseline, and selectively ports only approved/tested changes using a release manifest.

## 3. Walkthrough baseline inspected on 2026-12-07

| Item | Verified value |
|---|---|
| Repository | `yuichikategawa-cloud/GMS-Sound-Scheduling-System` |
| `main` | `15edd1d9fb5c799247616a0521258e34c9d67101` |
| `develop` | `3802e24ddce1bdecf11b5bea69997ab6cef0c356` |
| Candidate PR | [#340 — Draft Production release candidate](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/340) |
| Candidate branch | `release/2026-12-04` |
| Candidate SHA | `c461dfbb67858c2efc073f5815f18c1c4223601a` |
| PR target | `main` |
| PR status | Open, Draft — do not merge |
| Preview deployment | [Open candidate Preview](https://gms-sound-scheduling-system-3r52863zh-mike-s6.vercel.app) |
| Vercel deployment | `dpl_8uaiS6D9pkUEn4xTnW4WNxLC3D9t` — currently `READY` |
| Vercel source | Candidate SHA `c461dfbb67858c2efc073f5815f18c1c4223601a` on `release/2026-12-04` |

This is a validation-only walkthrough. The candidate is not approved for merge or Production release.

## 4. Automated evidence verified/reused

The four required workflows completed successfully on the exact candidate SHA on 2026-12-04:

- [Production branch validation](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/47389671281)
- [Monthly Smart Scheduler validation](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/47389671434)
- [Staging QA validation](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/47389671368)
- [Phase 1 full test set](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/47389671314)

One isolated Staging AI Worker check was **skipped** by its workflow condition; a skipped check is not recorded as a pass. The four named required workflows themselves completed successfully.

The focused replacement-candidate test file was previously recorded as passing 5/5 tests on the same candidate SHA.

## 5. Preview environment evidence

A read-only Vercel lookup confirmed four branch-scoped environment variables for `release/2026-12-04`, all targeting **Preview only**:

- `VITE_SUPABASE_URL` — existing Staging Supabase host.
- `VITE_SUPABASE_ANON_KEY` — encrypted Staging publishable key.
- `VITE_VAPID_PUBLIC_KEY` — encrypted Staging public VAPID key.
- `VITE_GMS_AI_WORKER_URL` — Staging AI Worker host.

No secret values were decrypted or included in this note. The current Vercel deployment lookup reports the exact candidate deployment as `READY`.

## 6. Outstanding release gates

These are not complete and must not be treated as passed:

1. **PASS — user-confirmed** **Authenticated Preview QA:** the user confirmed that all three QA accounts worked as intended and all features included in the QA exercise behaved as expected. This is human acceptance reported by the user, not an independently reproduced agent test. No itemized sub-test results or screenshots were supplied, so none are claimed.
2. **Production backup and recovery:** verify the latest Production backup/PITR restore point through the Supabase dashboard and document the operator-approved recovery plan. The connected read-only project lookup does not expose sufficient backup status to confirm this.
3. **Final migration/recovery review:** cross-check the exact candidate SQL sequence against current Production and Staging migration ledgers and live objects. Confirm rollback/recovery implications; do not replay migrations by filename alone.
4. **Code review traceability:** PR #340 currently has no inline review threads. During the final code review, attach material findings to changed lines where possible and link those findings from the consolidated readiness report.

## 6.1 Current read-only release-gate recheck — 2026-12-07

- Existing Production Supabase project `zqpmzvhudxprzdfijrtu` and Staging project `uurgomjrsvzfmcpsnitu` both report `ACTIVE_HEALTHY` and PostgreSQL 17.11.0.011.
- The Production migration ledger currently contains 56 entries and ends at `20261203152737` (`gms_serving_request_d3_calendar_cutoff`). Staging contains 107 entries and ends at `20261204012935` (`gms_same_day_swap_invoker_wrapper`). Different counts are expected to be assessed by object-level crosswalk, not equalized.
- A read-only name comparison shows eight of the nine named candidate migrations in Staging and none in Production. The final candidate migration `gms_replacement_approval_guardrails` appears in neither ledger. This is not approval to replay any migration; review the actual live objects and exact SQL sequence first.
- PR #340 is still open and Draft at SHA `c461dfbb67858c2efc073f5815f18c1c4223601a`. GitHub currently returns zero formal review submissions and zero inline review threads.
- Supabase project metadata exposes no backup/PITR restore-point status through the connected tools. Production backup status remains **UNVERIFIED** until an operator checks the dashboard and documents the restore point/recovery plan.
- No Production write, migration, merge, or deployment was performed during this recheck.

## 7. Authenticated Preview QA — accounts and human checklist

### Designated QA accounts

The user confirmed these accounts for the Staging QA exercise:

| Role | Account |
|---|---|
| Administrator | `admin` |
| Servant 1 | `michaeljames` |
| Servant 2 | `mike1234` |

The account roles are user-reported. Individual sign-in access and current test assignments have not yet been independently verified. Do not store passwords, OTPs, recovery codes, or session tokens in this repository or brain files.

### QA result — user-confirmed PASS (2026-12-07)

The user reports that all three accounts (`admin`, `michaeljames`, and `mike1234`) worked as intended and that all features covered in the QA exercise worked. The authenticated Preview QA gate is therefore marked **PASS based on user confirmation**. The agent did not independently sign in or reproduce these workflows, and no itemized per-test result or screenshot was supplied. The detailed checklist below remains as a reusable test procedure for future candidate releases.

### Before testing

1. Open only the [candidate Preview URL](https://gms-sound-scheduling-system-3r52863zh-mike-s6.vercel.app).
2. Confirm that the page is the candidate Preview, not the Production domain.
3. Use separate browser profiles or private sessions for the administrator and each servant so that role sessions do not overwrite each other.
4. Use only QA data in the Staging-backed Preview. Do not use real servants' active schedules or send test notifications to real users.
5. Do not create or change schedules just to force a test precondition. If the two servant accounts do not already have suitable assignments, record the scenario as blocked and ask for a safe test-data plan.

### Test A — sign-in and role access

- Sign in as `admin`; verify the administrator lands on the expected admin workspace and can open schedule, requests, availability and audit/paginated areas.
- Sign in as `michaeljames`; verify the servant sees their own schedule and servant actions, not administrator-only controls.
- Sign in as `mike1234`; repeat the servant-role check.
- **Pass:** all three accounts authenticate, load their expected pages, and see only actions appropriate to their roles.
- **Fail:** login errors, blank or stuck loading, wrong account data, unauthorized admin controls, or access to another servant's private schedule.

### Test B — replacement request and administrator approval

- Choose a future Staging assignment belonging to one of the servant accounts. Use an existing suitable assignment; do not alter a real schedule.
- From the servant session, submit a replacement request for the intended assignment or full assignment bundle.
- In the admin session, locate the request and inspect the candidate list.
- Check that candidates with an assignment on the previous or next calendar day are excluded, and that a candidate who would exceed four distinct services on the target date is excluded.
- Approve a valid candidate and inspect both servants' schedules, the request status, Inbox and notifications.
- **Pass:** the request represents the intended assignment bundle; only eligible candidates are offered; approval updates the entire bundle atomically; the request state and notifications are consistent for both servants.
- **Fail:** a disallowed candidate appears or can be approved, only part of the bundle changes, assignments duplicate/disappear, or the request/notification state disagrees with the schedules.

### Test C — same-day grouped swap

- First verify that `michaeljames` and `mike1234` already have suitable assignments on the same date and same church in Staging. The services must satisfy the app's swap rules.
- Using the relevant servant sessions, create and respond to the grouped swap offer through the UI.
- Inspect both servants' schedules and the swap/Inbox status after completion.
- **Pass:** the app accepts only an eligible same-day group, applies the exchange consistently to both servants, and does not create overlapping or duplicate assignments.
- **Fail:** an ineligible group is accepted, only one side updates, assignments overlap, or either servant sees a contradictory final state.
- **Blocked:** no suitable same-date/same-church test assignments exist. Do not manufacture them without an approved test-data plan.

### Test D — bulk availability and notifications

- From a servant session, submit availability for multiple dates using the bulk workflow.
- In the admin session, verify that the submitted dates appear as one coherent grouped submission and that the appropriate notification/Inbox item is visible.
- Check the saved dates and status by reopening the availability view.
- **Pass:** all intended dates are saved once, grouped consistently, and visible to the administrator with the expected notification.
- **Fail:** dates are missing or duplicated, separate fragments appear unexpectedly, or the administrator is not notified.

### Test E — pagination

- Open an affected list that contains enough rows to span at least two pages.
- Move to the next page, return to the previous page, and verify the summary, row count, and visible records.
- **Pass:** page controls enable/disable correctly, the page summary is accurate, and records are not duplicated or skipped.
- **Blocked:** available QA data does not produce multiple pages; do not create bulk records solely to force this test.

### Test F — desktop and mobile layout

- On desktop, inspect the schedule, availability, requests/Inbox and pagination areas.
- Repeat at a narrow mobile width (approximately 390 px) and check that cards, controls, dialogs, text and navigation fit without horizontal clipping or overlapping.
- **Pass:** controls remain readable and usable, dialogs fit the viewport, and important content is not clipped or hidden.
- **Fail:** horizontal overflow, overlapping controls, inaccessible dialogs, broken card layout, or unusable pagination.

### Evidence to return

For each test, record **PASS**, **FAIL**, or **BLOCKED**, plus:
- account role (never password);
- exact page/workflow and test date;
- brief description of the result;
- screenshot for any failure or unexpected result;
- request/swap/submission reference ID if the UI shows one;
- device/browser and viewport for layout findings.

Do not delete test records as routine cleanup. Any cleanup requires separate approval under the never-delete rule.

## 8. Actions not taken

- No branch was merged.
- PR #340 remains Draft.
- No Preview deployment was created or changed during this walkthrough.
- No Production deployment, Production database write, migration, Vercel setting change, or Cloudflare change was performed.
- No new database or project was created.

## 9. Next step

Authenticated Preview QA is now user-confirmed **PASS**. Continue with the Production backup/restore confirmation, final migration/recovery review, and code-review traceability. Do not merge PR #340 or perform Production changes without the required separate approvals. After the remaining release-preparation gates have been reviewed and documented, finalize the reusable skill in `skills/deployment-readiness.md`.
