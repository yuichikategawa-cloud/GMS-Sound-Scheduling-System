# Production release candidate — 2026-12-26 monthly optimizer performance

**Status:** Draft candidate; not approved for merge or Production deployment.

## Candidate identity

- **Release branch:** `release/2026-12-26-monthly-optimizer-performance`
- **Production base:** `main` at `d41dd2f839bbf6f152d4ce1bd914fcba1bbeacd9`
- **Tested development source:** `develop` at `ecfc5c8cd051f09fc7fdf9121334aeacfec8cf23`
- **Earlier indexed baseline (A):** `efd71f98045b046c682e78979a4b825d3f0dbd4e`
- **Preview deployment (B):** `dpl_64TsrcKqy87WH7dhBSGb68CCnRqY`, READY
- **Preview URL:** https://gms-sound-scheduling-system-76otkoskc-mike-s6.vercel.app
- **Owner QA:** the owner confirmed the optimized Preview was checked on 2026-12-26.
- **Production baseline deployment:** `dpl_6T7p7uC4E7GwLWsXdgW38b5xnPpy`, source `d41dd2f839bbf6f152d4ce1bd914fcba1bbeacd9`, READY.

## Why the candidate contains both performance layers

The A/B Preview comparison isolates the incremental candidate-recalculation change: both A and B already include the earlier availability-index optimization. Current Production `main` does not yet include that earlier index implementation. The incremental B code depends on the indexed lookup API.

To reproduce the tested B implementation safely, this candidate selectively ports both already-tested performance layers:

1. Reuse a servant/date availability index rather than repeatedly scanning the full availability array.
2. Cache each pending position's eligible candidates and refresh only the servant whose commitments changed after a generated assignment.

The candidate does **not** claim that the measured A-to-B percentage is the total improvement versus the current Production `main` baseline. The recorded A/B result isolates layer 2 on top of layer 1.

## Selective application manifest

The candidate starts from the exact Production `main` tree and changes only these paths:

| Path | Purpose |
|---|---|
| `src/features/schedule/services/monthlyAssignmentOptimizer.ts` | Apply both performance layers to the existing Production optimizer implementation. |
| `src/features/schedule/components/MonthlySmartScheduler.tsx` | Build one availability index for candidate-option calculation and pass it to candidate lookup. |
| `src/features/schedule/services/monthlyServingTeams.ts` | Reuse one availability index while evaluating serving-team candidate intersections. |
| `src/shared/scheduling/availabilityStatus.ts` | Preserve the linear resolver and add the indexed resolver with identical precedence and source-order behavior. |
| `tests/availability/availabilityStatus_test.ts` | Add linear-versus-indexed equivalence coverage, including recurring scope, dated precedence, source order, and servant/date isolation. |
| `tests/schedule/monthlyAssignmentOptimizer_test.ts` | Freeze the full optimizer result for assignments, unfilled positions, workloads, soft-limit warnings, Prefer Not warnings, and summary counts. |
| `.github/workflows/monthly-smart-scheduler-validation.yml` | Run the indexed-availability equivalence test in the dedicated scheduler workflow. |
| `.github/workflows/phase-1-push-security-validation.yml` | Run the same focused regression in the Phase 1 workflow. |
| `docs/release/PRODUCTION_RELEASE_CANDIDATE_2026-12-26_MONTHLY_OPTIMIZER.md` | This release evidence and explicit scope boundary. |

All other `main` paths remain unchanged, including Production-only migrations, tests, historical release evidence, and configuration.

## Performance evidence from the tested Preview

| Measurement | A — indexed prior optimizer | B — incremental optimizer |
|---|---:|---:|
| Median Generate click duration | 4,369.5 ms | 848.7 ms |
| Median main-thread CPU | 4,233 ms | 816 ms |
| Median main application handler | 4,281 ms | 761 ms |

The recorded median click duration reduction from A to B is 80.58% (approximately 5.15× faster). These figures compare the two Preview implementations under the tested workload; they are not a direct measurement of current Production `main` against this combined candidate.

## Validation and acceptance

- **Develop build and CI:** passed on exact source SHA `ecfc5c8cd051f09fc7fdf9121334aeacfec8cf23`; the protected Preview smoke test, Production branch validation, Phase 1 full test set, and Staging QA workflow all completed successfully.
- **A/B browser traces:** three usable Generate captures per version; A was verified against the previous indexed Preview and B against the optimized Preview.
- **Human Preview QA:** owner confirmed the optimized Preview was checked.
- **Candidate CI:** must pass on this exact main-based PR head before merge consideration.
- **Code review:** review the full candidate diff and retain the Production-only main artifacts.
- **Functional evidence:** use the owner-confirmed develop Preview for behavior QA; the temporary release branch is not a standing Preview branch and receives no branch-scoped Staging secrets.

## Database, environment, and deployment impact

- **Migrations:** none.
- **Database schema, RPCs, RLS, grants, triggers, cron jobs, application data, and Edge Functions:** unchanged.
- **Environment variables, secrets, Vercel project settings, aliases, and Cloudflare settings:** unchanged.
- **Preview deployment:** none for this release branch. `develop` remains the single Preview branch.
- **Production deployment:** not performed and not authorized by this manifest. A separate explicit approval is required for exactly one intentional deployment tied to the approved resulting `main` commit.

## Build note

The tested Preview build completed successfully. Its main JavaScript bundle was 502.16 kB (gzip 143.96 kB), slightly above Vite's 500 kB advisory threshold. The prior indexed baseline build reported the same 502.16 kB size (gzip 143.97 kB), so the incremental optimizer did not materially increase the main bundle.

## Recovery

This is application-only code with no database change. If a future approved Production deployment causes a regression, stop further releases and use the previous verified Production application deployment as the recovery reference. Any Production rollback or redeployment remains separately approval-gated.
