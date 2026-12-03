# Production release candidate — 2026-12-02 serving-request D-3 cutoff

## Candidate identity
- Production base: `8ac0e305baa56092cffb436ba8d052cc76e96658` (`main` at preparation time)
- Reviewed Preview source: `9a2c2967401d5e0092621a43af3d458736591c2b` (`develop`, Preview `dpl_9ABK2PtoG8bn4twxfmRtPYix26As`)
- Preview URL: https://gms-sound-scheduling-system-el7o3c7ft-mike-s6.vercel.app
- User approval: visual Preview explicitly approved on 2026-12-02.
- Release branch: `release/2026-12-02-serving-request-d3-cutoff`
- Exact candidate head: `788e4428bb43d46564317f5302ea5cebc99fe6aa`
- Candidate Preview: https://gms-sound-scheduling-system-nfvs0g9zu-mike-s6.vercel.app (build pending at document update)
- Candidate Preview deployment: `dpl_Dura7CzxAuFTg4vYLRSB1fGWCe4W` (building at document update)
- Scope: D-3 serving-request cutoff and approved upcoming-assignment visual alignment only.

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

Only these reviewed paths are imported from develop. The candidate starts from the exact Production main baseline, so Production-only migration history and release evidence are preserved.

## Database crosswalk — read-only inspection
- Staging project: `uurgomjrsvzfmcpsnitu`
- Production project: `zqpmzvhudxprzdfijrtu`
- Staging ledger records version `20261202162816` as `gms_serving_request_d3_calendar_cutoff`; Production does not yet record this migration.
- Both live databases contain `public.schedules(id uuid, service_date date NOT NULL)`.
- Both contain existing `serving_requests` triggers: a BEFORE INSERT validation trigger and an AFTER INSERT/UPDATE status-notification trigger.
- Staging has `serving_requests_d3_cutoff` active, invoking `gms_internal.gms_enforce_serving_request_d3_cutoff()` with an empty search_path and no direct EXECUTE for application roles. Production does not yet have this trigger.
- Candidate migration adds a separate BEFORE INSERT OR UPDATE OF request_type, schedule_id trigger; it covers `swap` and `replacement`, uses execution-time `clock_timestamp()` in Asia/Jakarta, and does not touch other request types or status-only updates.
- No live database was changed during preparation.

## Release gates still required
1. Review the candidate diff and obtain fresh CI results for the exact latest release PR head SHA; existing green checks predate the migration filename alignment.
2. Staging migration has been applied and recorded; rollback-only D-3/D-2 probes passed, including status-only updates and schedule reassignment. Repeat against the frozen final candidate before Production.
3. Verify migration preconditions and live schema on both environments; confirm the latest successful Production backup before any Production DDL.
4. Verify a fresh Preview built from the exact candidate head; perform authenticated login, dashboard/schedule, swap/replacement cutoff, mobile layout, and desktop visual smoke tests. Any Preview built from an earlier SHA is not evidence for this head.
5. Freeze the candidate and rerun required checks after any fix.
6. Obtain separate explicit approval for the exact Production candidate SHA and migration package before merging to `main`, applying Production DDL, or deploying Production.

## Latest candidate correction
- Added a 30-second UI refresh and a visibility-change refresh to `MyUpcomingAssignments`, so the D-3/D-2 disabled state updates while the page remains open across midnight Asia/Jakarta. Backend enforcement and submit-time validation remain authoritative.
- This correction changes the candidate SHA. Fresh GitHub Actions and a fresh exact-SHA Preview must be verified before visual or release acceptance.

## Deployment status
Preparation only. Staging contains the migration; Production remains unchanged. No manual Preview deployment was created. This branch and its PR do not authorize a Production merge, Production database migration, or Production deployment.
