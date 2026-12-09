# Evaluations

Store repeatable quality evaluations here. Create one case folder per user-provided historical example and a grader with explicit criteria. Do not invent reference cases or expected answers. Apply the [shared grading standard](./GRADING_STANDARD.md) to every case.

The first operating-rule coverage run is recorded in [runs/2026-12-09-rules-coverage-audit.md](./runs/2026-12-09-rules-coverage-audit.md). The first evidence-backed performance sample is recorded in [runs/2026-12-09-agent-performance-sample.md](./runs/2026-12-09-agent-performance-sample.md). The follow-up control audit for the three critical findings is recorded in [runs/2026-12-09-critical-findings-control-audit.md](./runs/2026-12-09-critical-findings-control-audit.md).

## Collected examples

1. [Ongoing CSS modularization](./case-01-css-modularization/README.md) — repeated audits, repeated testing, fixing the same CSS issues more than once, and revisiting work already completed. User confirmed all four sources of wasted effort.
2. [Micro-step progress and repeated continuation prompts](./case-02-micro-step-progress/README.md) — progress is delivered in increments so small that the user must repeatedly type “please continue”.
3. [Branch proliferation and merge congestion](./case-03-git-branch-governance/README.md) — agents generated too many work branches, making merges difficult; branch roles and the relationship between `main` and `develop` also need durable context.
4. [Perfectionism and excessive process rigor](./case-04-proportionate-quality/README.md) — agents sometimes pursue 100% perfection and make the process more rigorous than the task requires.
5. [Overconfident completion claims and delivery mismatch](./case-05-delivery-verification/README.md) — agents report fixes as complete with high confidence, but the delivered behavior later proves not to match the user's instruction.
6. [Disproportionate system-wide testing](./case-06-risk-based-testing/README.md) — small, localized code changes sometimes trigger system-wide test runs without a clear risk-based reason.
7. [Premature fixing without clarification](./case-07-clarify-before-fixing/README.md) — agents start implementing before confirming what the user actually wants, leading to misunderstood requirements and incorrect fixes.
8. [Failure to honor time limits and objectives](./case-08-time-sensitive-execution/README.md) — agents sometimes miss the time restriction or lose focus on the time-sensitive outcome the user specified.
9. [Forgetting and breaking established rules](./case-09-rule-compliance/README.md) — agents sometimes forget explicit instructions or violate rules that have already been recorded and communicated.
10. [Direct instructions ignored, regressions, and false fix claims](./case-10-regression-and-noop-claims/README.md) — even when asked directly to clarify, agents can produce regressions or make no effective change while claiming the issue is fixed.

**Collection progress:** 10 of 10 examples captured. The operating-rule coverage audit is complete. The first evidence-backed performance sample has been run and the three critical findings have explicit control follow-ups; several cases remain inconclusive because task transcripts or outcome evidence are missing.
