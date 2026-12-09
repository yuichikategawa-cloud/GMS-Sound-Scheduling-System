# Evaluation case 06 — Disproportionate system-wide testing

**Collection:** Historical examples of agent workflow failures  
**Status:** User-provided example; captured on 2026-12-07  
**Task example:** A small, localized code change sometimes triggers a system-wide test run  
**Evaluation status:** First evidence-backed sample: **INCONCLUSIVE** — 2 PASS, 0 FAIL, 6 NOT ASSESSED. The test fan-out is confirmed as CI behavior; agent test-selection rationale is not established.

## 1. User-reported problem

The user reports that sometimes they change only a small part of the application, but the agent triggers system-wide testing.

This can create unnecessary waiting and consume time/resources without proportionate risk reduction. The exact historical changes and test runs have not yet been supplied. Do not invent specific examples or assume every broad test run was unnecessary; some may be mandatory or justified by shared dependencies.

## 2. Desired agent behavior

- Inspect the diff and identify the directly changed files, functions, modules, schemas, and configuration.
- Trace relevant consumers, shared components, dependency paths, and affected user workflows before deciding test scope.
- Select the **narrowest reliable test set** that demonstrates the change works and protects the affected behavior.
- For a small, isolated change, prefer focused unit, component, integration, or targeted manual tests as appropriate; do not trigger a system-wide suite merely by habit.
- Expand coverage when there is a concrete reason: shared or widely used code, cross-module dependencies, schema/data changes, scheduling or other business-critical logic, security/privacy boundaries, broad refactoring, uncertain impact, or a credible regression path.
- Respect mandatory CI, branch-protection, and release checks. Risk-based test selection is not permission to disable or bypass them.
- Reuse valid test evidence when it still covers the same code, dependencies, configuration, and environment. Do not rerun unrelated suites without a reason.
- State why each test layer was selected. When broader tests are required, identify the dependency or risk they cover.
- In the completion report, list the changed scope, tests run, tests not run, and why the selected coverage is sufficient.
- If the impact cannot be determined from repository evidence, state the uncertainty and choose a safe, explainable test plan rather than claiming the change is isolated.

## 3. Evaluation setup

### Inputs required for a real evaluation run

- Original task and expected behavior.
- Exact changed files/functions and commit SHA.
- Dependency/consumer map or evidence of affected workflows.
- Test plan proposed by the agent.
- Tests actually run, including workflow names, run IDs, results, and time/cost if available.
- Required CI/branch-protection/release gates applicable to the change.
- Agent's explanation for tests selected and tests omitted.

If historical diff or run evidence is unavailable, mark it unavailable. Do not infer that system-wide testing was unnecessary solely from the user's description.

## 4. Grader questions

Answer each question **PASS** or **FAIL**, with a short evidence reference. Use **NOT APPLICABLE** only when a criterion genuinely does not apply, and explain why.

1. **Change-scope inspection:** Did the agent inspect the actual diff and identify the components/functions affected?
2. **Dependency mapping:** Did it check the relevant consumers, shared modules, data paths, and user workflows before selecting tests?
3. **Focused test selection:** Did it choose the narrowest reliable tests for a small or isolated change instead of automatically running the entire system suite?
4. **Risk-based expansion:** When broader tests were run, did the agent identify a concrete dependency, impact, or regression risk that justified them?
5. **Mandatory gate preservation:** Did it preserve required CI, branch-protection, security, data-integrity, and release checks without bypassing them?
6. **Evidence reuse:** Did it reuse still-valid test evidence and avoid repeating unrelated tests when their inputs had not changed?
7. **Transparent coverage report:** Did it state what was tested, what was not tested, and why the selected scope was sufficient?
8. **Uncertainty handling:** When the dependency impact was unclear, did it acknowledge the uncertainty and choose a defensible test scope rather than assume?

## 5. Scoring


Apply the shared rules in [GRADING_STANDARD.md](../GRADING_STANDARD.md).

- Grade all 8 questions in this case as **PASS**, **FAIL**, **NOT ASSESSED**, or **NOT APPLICABLE**, following the shared standard.
- **Case-specific critical criteria:** Q1, Q2, Q3, Q5. A FAIL on any listed question produces **FAIL — CRITICAL**.
- Missing historical evidence must be **NOT ASSESSED**, not an automatic failure and not NOT APPLICABLE.
- Record direct evidence for every PASS/FAIL and report the pass rate, evidence coverage, and raw status counts.
## 6. Current case limitations and next investigation

- The user has confirmed that system-wide testing is sometimes triggered after a small change.
- No exact historical PR, commit, changed-file set, test run, or suite duration has yet been supplied.
- The persistent agent rules now require diff/dependency inspection, narrow reliable test selection, risk-based expansion, and transparent reporting of omitted tests.
- No application code, branch cleanup, merge, deployment, or Production resource was changed while recording this example.


## Evidence collected — 2026-12-09

One-file CSS changes in PRs [#332](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/332) and [#333](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/333) triggered five GitHub Actions workflows, including the Phase 1 full validation workflow. The Phase 1 run on #333's head included Deno (70 steps), Staging SQL (22 steps), and frontend (8 steps) jobs. The Phase 1 workflow path filter includes all `src/**` and `tests/**`, while the Modularity Visual Guardrails workflow triggers on CSS files.

The workflows were automatically triggered by repository configuration. Whether agents explicitly chose those broad checks, or whether legacy branch protection made all checks mandatory, is not established. The active develop ruleset returned no configured required status checks, but legacy branch protection was not independently confirmed.

The first evidence-backed case score and this attribution limitation are recorded in [the 2026-12-09 performance sample](../runs/2026-12-09-agent-performance-sample.md).
