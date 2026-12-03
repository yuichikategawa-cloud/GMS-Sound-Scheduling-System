# Production release candidate — 2026-12-02 serving-request D-3 cutoff

## Candidate identity
- Production base: `8ac0e305baa56092cffb436ba8d052cc76e96658` (`main` at preparation time)
- Release branch: `release/2026-12-02-serving-request-d3-cutoff`
- Pull request: [#338](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/338)
- Candidate head: use the live PR #338 head SHA as the authoritative value; this document is updated in the same branch.
- Scope: D-3 serving-request cutoff and approved upcoming-assignment visual alignment only.
- Candidate source is based on the exact Production main baseline and selectively includes the paths listed below.

## Selective application manifest
| Path | Reason |
|---|---|
| `src/shared/formatters.ts` | Asia/Jakarta D-3 cutoff and actual deadline-date helpers |
| `src/features/requests/hooks/useRequestActions.ts` | Client-side guard at dialog-open and final replacement/swap submission |
| `src/features/schedule/components/ScheduleDisplayComponents.tsx` | Disable both request actions after cutoff and show exact D-3 date |
| `src/features/schedule/components/ScheduleWorkspace.css` | Approved SPECIAL badge alignment, disabled button alignment, deadline placement |
| `supabase/migrations/20261202162816_gms_serving_request_d3_calendar_cutoff.sql` | Database enforcement for swap and replacement inserts/updates |
| `tests/shared/formatters_test.ts` | Jakarta boundary, timezone independence, deadline-date tests |
| `tests/requests/swapRequestD3CutoffMigration_test.ts` | Migration source regression |
| `.github/workflows/phase-1-push-security-validation.yml` | Execute migration regression in Phase 1 CI |
| `.github/workflows/staging-qa-validation.yml` | Execute migration regression in Staging QA CI |

Only these reviewed paths are imported from develop. The candidate starts from the exact Production main baseline, preserving Production-only migration history and release evidence.

## D-3 cutoff behavior
- Last submission day is calendar D-3 through 23:59:59 Asia/Jakarta.
- At 00:00 WIB on D-2, new swap and replacement requests are blocked.
- Both request actions become disabled after cutoff, with the actual D-3 deadline date shown.
- The backend trigger is authoritative; the frontend rechecks at submission.
- The UI refreshes cutoff state periodically and on visibility change so an open page does not remain stale across midnight WIB.

## Database crosswalk — read-only Production inspection
- Staging project: `uurgomjrsvzfmcpsnitu`
- Production project: `zqpmzvhudxprzdfijrtu`
- Staging ledger records version `20261202162816` as `gms_serving_request_d3_calendar_cutoff`; Production does not record this migration.
- Both live databases contain `public.schedules(id uuid, service_date date NOT NULL)`.
- Staging has `serving_requests_d3_cutoff` active, invoking `gms_internal.gms_enforce_serving_request_d3_cutoff()` with an empty search_path and no direct EXECUTE for application roles. Production does not yet have this trigger.
- Candidate migration adds a separate BEFORE INSERT OR UPDATE OF request_type, schedule_id trigger; it covers `swap` and `replacement`, uses execution-time `clock_timestamp()` in Asia/Jakarta, and does not touch other request types or status-only updates.
- Staging rollback-only probes passed for D-3 acceptance, D-2 rejection, schedule reassignment rejection, status-only updates, and unrelated request types.
- Production was inspected read-only; no Production migration or schema change has been applied.

## Verification evidence
- User confirmed on 2026-12-03 that the current Preview works as expected.
- The reviewed Preview was built from the then-current candidate application code. The subsequent release-evidence refresh is documentation-only and does not alter application runtime code.
- Exact candidate-head CI runs previously verified successful: Phase 1 validation with full test set, Monthly Smart Scheduler validation, Production branch validation, and Staging QA validation. Any new candidate commit requires fresh exact-head checks.
- A direct Preview fetch returned HTTP 200 and the GMS application HTML shell. This is not a substitute for automated authenticated browser testing; no such browser test is claimed.
- The Preview deployment must be checked against the final live PR head after this evidence refresh.

## Production release gates
1. Refresh this evidence and confirm the live PR #338 head SHA and diff are still limited to the intended release scope.
2. Verify all required GitHub Actions checks are successful for that exact final SHA.
3. Verify a READY Preview deployment built from that exact final SHA. The user has visually confirmed the current Preview; recheck is required only because this evidence refresh creates a new commit.
4. Confirm the latest successful Production backup immediately before any Production DDL. The user previously confirmed a Production backup exists; freshness must be revalidated at release time.
5. Before Production execution, obtain separate explicit approval for the exact final candidate SHA and the ordered Production merge, migration, and deployment sequence.

## Deployment status and safety boundary
- Staging contains the D-3 migration and passed the recorded rollback-only boundary probes.
- Production remains unchanged; the D-3 migration is absent from its migration ledger.
- PR #338 remains open and unmerged.
- No Production database migration or Production deployment is authorized by this document.
- Do not merge PR #338, apply Production DDL, or deploy Production without the user's separate explicit approval of the exact SHA and sequence.
