# Supabase Advisor Findings — Remediation Plan

**Baseline captured:** 2026-11-24  
**Project inspected:** GMS Staging (`uurgomjrsvzfmcpsnitu`)  
**Scope:** Advisor findings excluding the known Pro-only leaked-password protection notice.  
**Production:** No Production database changes are authorized or included in this plan.

## Executive summary

The current Staging advisor baseline, excluding leaked-password protection, is:

| Finding | Count | Classification | Initial decision |
|---|---:|---|---|
| RLS enabled without policies | 2 tables | Informational security | Preserve; verify grants and service paths |
| Unindexed foreign keys | 15 constraints | Performance | Prioritize request/notification relationships |
| Auth RLS initialization plan | 22 policies | Performance | Safe scalar-subquery rewrite, preserving predicates |
| Multiple permissive policies | 17 table/action combinations | Performance and policy complexity | Consolidate only with equivalent command-specific logic |
| Unused indexes | 2 indexes | Performance | Retain until Production usage is measured |
| Health advisor findings | 0 | — | No action |

These are mostly performance lints, not proof of a data-exposure vulnerability. The two RLS-without-policy findings are intentionally restrictive unless access testing proves otherwise.

## 1. RLS enabled without policies — preserve the restriction

Staging reports:

- `gms_internal.assignment_operation_context`
- `public.serving_push_queue`

Inspection found RLS enabled and no policies. The application roles `anon` and `authenticated` have no SELECT grant on either table. The push queue has a service-role SELECT path.

**Plan**
1. Preserve RLS enabled and the absence of end-user policies.
2. Audit table privileges for SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES and TRIGGER for `anon`, `authenticated`, and `service_role`.
3. Verify the Edge Function/worker path uses the intended service role and can claim/update queue rows.
4. Add regression assertions that anonymous and authenticated clients cannot access these internal tables.
5. Do not add permissive policies just to silence the advisor.

Reference: https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy

## 2. Unindexed foreign keys — 15 constraints

Staging reports these referencing columns without a covering index:

| Table | Foreign-key column | Priority |
|---|---|---|
| `serving_requests` | `assignment_id` | High |
| `serving_requests` | `target_assignment_id` | High |
| `serving_requests` | `requester_servant_id` | High |
| `serving_requests` | `target_servant_id` | High |
| `serving_requests` | `replacement_servant_id` | High |
| `serving_requests` | `target_schedule_id` | High |
| `serving_requests` | `reviewed_by` | Medium |
| `serving_notifications` | `request_id` | High |
| `serving_notifications` | `schedule_id` | High |
| `serving_request_reads` | `user_id` | High |
| `audit_logs` | `actor_id` | Medium |
| `servant_availability_rules` | `created_by` | Low |
| `servant_serving_preferences` | `created_by` | Low |
| `servant_serving_preferences` | `location_id` | Medium |
| `system_settings` | `updated_by` | Low |

**Plan**
1. Inspect existing indexes for left-prefix coverage before adding anything. A composite index may already cover a foreign key.
2. Check row counts, table growth, query plans and actual access patterns. Staging currently has very small tables, so its planner statistics are not representative of Production.
3. Prioritize request lifecycle, replacement, Inbox and notification relationships.
4. Add only indexes that are not already covered and that support real joins, filters or parent-row delete/update checks.
5. Use explicit, stable index names and document each index's purpose.
6. Evaluate write overhead and index size. For Production, choose a safe index build strategy that avoids unnecessary write blocking; do not blindly run a large batch of blocking DDL.

Reference: https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys

## 3. Auth RLS initialization plan — 22 policies

The linter reports per-row evaluation of `auth.uid()` / request settings. The standard safe optimization is to turn stable request-scoped expressions into scalar subqueries, e.g. `auth.uid()` → `(select auth.uid())`.

Affected policies observed in Staging:

| Table | Policy names |
|---|---|
| `profiles` | `profiles read self or admin` |
| `servant_location_roles` | `servant_location_roles_authenticated_read` |
| `assignments` | `servants confirm own assignment` |
| `member_profiles` | `members insert own profile`; `member profiles read own or admin`; `members update own profile` |
| `servant_availability` | `servants manage own availability`; `users read own availability` |
| `servant_availability_rules` | `servants and admins create availability rules`; `servants and admins read availability rules`; `servants and admins delete availability rules` |
| `servant_serving_preferences` | `admins and servants read serving preferences`; `admins and servants create serving preferences`; `admins and servants delete serving preferences` |
| `serving_requests` | `servants create own serving requests`; `servants read own serving requests` |
| `serving_request_reads` | `users read own serving request receipts`; `servants manage own request receipts` |
| `serving_notifications` | `users read own serving notifications`; `users update own serving notifications` |
| `serving_push_subscriptions` | `users manage own push subscriptions` |
| `serving_notification_preferences` | `users manage own notification preferences` |

**Plan**
1. Snapshot each policy's command, roles, USING predicate and WITH CHECK predicate.
2. Replace only request-scoped auth calls with scalar subqueries. Where a stable helper such as `gms_internal.is_admin()` is repeatedly invoked, inspect its volatility/security properties and planner behavior before deciding whether to wrap it as `(select gms_internal.is_admin())`.
3. Preserve all row ownership joins, admin overrides, date constraints and write checks exactly.
4. Do not replace security-definer helper functions or rewrite joins as part of a mechanical search/replace.
5. Add role-matrix tests for anon, admin, servant owner, other servant and unlinked account.
6. Compare EXPLAIN plans and advisor output after applying the policy-only migration.

Reference: https://supabase.com/docs/guides/database/postgres/row-level-security#call-functions-with-select

## 4. Multiple permissive policies — 17 table/action combinations

Permissive policies are combined with OR. Multiple policies can be intentional, but they can add planning/evaluation work and make access rules harder to audit.

Staging findings:

| Table | Action | Policies reported |
|---|---|---|
| `assignments` | SELECT | `admins manage assignments`; `users read published assignments` |
| `assignments` | UPDATE | `admins manage assignments`; `servants confirm own assignment` |
| `locations` | SELECT | `admins manage locations`; `authenticated read locations` |
| `member_profiles` | INSERT | `admins manage member profiles`; `members insert own profile` |
| `member_profiles` | SELECT | `admins manage member profiles`; `member profiles read own or admin` |
| `member_profiles` | UPDATE | `admins manage member profiles`; `members update own profile` |
| `schedules` | SELECT | `admins manage schedules`; `users read published schedules` |
| `servant_availability` | SELECT | `admins manage availability`; `servants manage own availability`; `users read own availability` |
| `servant_availability` | INSERT | `admins manage availability`; `servants manage own availability` |
| `servant_availability` | UPDATE | `admins manage availability`; `servants manage own availability` |
| `servant_availability` | DELETE | `admins manage availability`; `servants manage own availability` |
| `servants` | SELECT | `admins manage servants`; `authenticated read servants` |
| `service_templates` | SELECT | `admins manage templates`; `authenticated read templates` |
| `serving_request_reads` | SELECT | `servants manage own request receipts`; `users read own serving request receipts` |
| `serving_requests` | INSERT | `admins manage serving requests`; `servants create own serving requests` |
| `serving_requests` | SELECT | `admins manage serving requests`; `servants read own serving requests` |
| `system_settings` | SELECT | `admins manage system settings`; `authenticated read system settings` |

**Plan**
1. Treat each table/action as a separate policy-design review.
2. Replace broad `FOR ALL` policies with command-specific policies only when necessary to combine admin and owner access without changing behavior.
3. Keep published-only schedule/assignment visibility for servants.
4. Keep servant self-service limited to rows linked to their own `auth.uid()`.
5. Preserve both USING and WITH CHECK semantics on UPDATE. A row must not be movable to another servant or account by changing its owner foreign key.
6. Preserve the current INSERT ownership checks and admin bypasses.
7. Give `serving_request_reads` special review: the existing own-receipt SELECT policy is intentionally broader than the requester-only write/manage policy. Do not accidentally narrow or broaden it during consolidation.
8. Test every operation (SELECT/INSERT/UPDATE/DELETE) separately before removing old policies.
9. Avoid changing unrelated table grants or enabling anonymous access.

Reference: https://supabase.com/docs/guides/database/database-linter?lint=0006_multiple_permissive_policies

## 5. Unused indexes — 2 indexes

Staging currently reports zero scans for:

- `public.schedules_date_idx` on `schedules(service_date)`
- `public.serving_requests_schedule_idx` on `serving_requests(schedule_id)`

Both were 16 KB in the observed Staging snapshot. Staging has a small dataset and index statistics are not a Production workload measurement.

**Plan:** retain both for now. Review Production `pg_stat_user_indexes`, table sizes, query plans, and uptime/statistics reset before considering removal. Do not drop an index solely because Staging reports zero scans.

Reference: https://supabase.com/docs/guides/database/database-linter?lint=0005_unused_index

## 6. Execution and validation sequence

1. **Baseline:** capture advisor output, policy definitions, table grants, FK/index coverage, table sizes and relevant query plans from Staging. Keep the output with the remediation PR.
2. **RLS initialization:** prepare one focused migration. Run SQL regression tests for admin, owner, non-owner, unlinked and anonymous identities; compare all USING/WITH CHECK expressions.
3. **Permissive policy consolidation:** separate migration(s), grouped by table and access pattern. Verify SELECT/INSERT/UPDATE/DELETE behavior independently. Never combine this blindly with the initplan rewrite.
4. **FK indexes:** add indexes in a separate migration after checking composite-prefix coverage and query use. Validate query plans and write impact.
5. **Unused indexes:** observation-only until Production statistics justify a decision.
6. **Advisor recheck:** rerun security/performance/health advisors on Staging and explain every remaining notice.
7. **Preview and approval:** review the migration diff and Staging results. Production rollout requires a separate explicit approval.

## 7. Required regression matrix

- Anonymous user: no access to internal context or push queue.
- Authenticated servant: can read published schedules/assignments and only their own private availability, preferences, requests and notification state where currently permitted.
- Authenticated servant: cannot read another servant's private records, edit another servant's records, alter assignment ownership, or see unpublished schedules.
- Admin: retains all intended management/read capabilities.
- Unlinked account: cannot inherit a servant's data access merely because it has a servant-role profile.
- Service role/worker: retains only the required internal queue/context operations.
- All UPDATE policies: validate both old-row USING and new-row WITH CHECK constraints.
- Foreign-key indexes: verify intended plans and parent delete/update checks; monitor write overhead.

## Guardrails

- Staging-first; no Production SQL or migrations as part of this planning change.
- No blanket RLS policy drops.
- No blind index creation or removal.
- No advisor-warning suppression.
- Keep leaked-password protection out of the remediation queue because it is a known Pro-only plan limitation for this project.
