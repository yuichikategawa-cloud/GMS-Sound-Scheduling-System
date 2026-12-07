# Deployment workflow walkthrough — 2026-12-07

**Status:** IN PROGRESS — authenticated human QA and release-gate review are still outstanding.  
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

1. **Authenticated Preview QA:** a human must sign in and exercise the release workflows. A successful build, HTTP 200, or Vercel READY state does not prove authenticated user workflows.
2. **Production backup and recovery:** verify the latest Production backup/PITR restore point through the Supabase dashboard and document the operator-approved recovery plan. The connected read-only project lookup does not expose sufficient backup status to confirm this.
3. **Final migration/recovery review:** cross-check the exact candidate SQL sequence against current Production and Staging migration ledgers and live objects. Confirm rollback/recovery implications; do not replay migrations by filename alone.
4. **Code review traceability:** PR #340 currently has no inline review threads. During the final code review, attach material findings to changed lines where possible and link those findings from the consolidated readiness report.

## 7. Human QA preparation needed

Before running any flow that writes to Staging, use designated non-Production QA accounts and test data only. Do not use real servants' active schedules or send real notifications as test data.

The initial QA scope from PR #340 is:

- Login and dashboard/schedule loading.
- Replacement request and administrator approval.
- Same-day grouped swap.
- Bulk availability and its notifications/Inbox results.
- Pagination.
- Desktop and mobile layout, including narrow iPhone widths.

Exact steps and expected results must be finalized against the current Preview UI and available QA accounts before testing. Do not delete test records as routine cleanup; any cleanup requires separate approval under the never-delete rule.

## 8. Actions not taken

- No branch was merged.
- PR #340 remains Draft.
- No Preview deployment was created or changed during this walkthrough.
- No Production deployment, Production database write, migration, Vercel setting change, or Cloudflare change was performed.
- No new database or project was created.

## 9. Next step

Confirm whether designated Staging QA accounts exist for both an administrator and at least one servant (preferably two servants for the grouped-swap scenario). Then complete the authenticated Preview QA checklist. After the human checks and remaining release-gate review are recorded, finalize the repeatable skill in `skills/deployment-readiness.md`.
