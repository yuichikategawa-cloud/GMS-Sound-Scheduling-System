# Proposal: Harden availability-removal RPCs

**Date:** 2026-12-13 (Asia/Jakarta)  
**Status:** Draft proposal only — not approved for implementation  
**Environment reviewed:** Existing GMS Staging project `uurgomjrsvzfmcpsnitu`  
**Related advisor checks:** `authenticated_security_definer_function_executable`

## Problem and evidence

The Staging security advisor flags these two exposed-schema RPCs because signed-in users can execute them while they run as SECURITY DEFINER:

- `public.request_availability_removal(uuid)`
- `public.admin_review_availability_removal(uuid, boolean)`

The current bodies contain explicit authorization checks, use a fixed search path, and deny `anon` execution. The read-only review did not identify an authorization bypass. This is therefore a hardening improvement, not a confirmed incident.

The app calls the public RPC names in `src/features/availability/services/availabilityPersistence.ts`. Staging already uses public SECURITY INVOKER wrappers delegating to `gms_internal` SECURITY DEFINER implementations for grouped-swap RPCs.

## Proposed design

1. Preserve the two current public RPC signatures, return types, names, and application call sites.
2. Move each privileged implementation body to a matching function in `gms_internal`.
3. Keep the public functions as thin SQL `SECURITY INVOKER` wrappers that delegate to the internal implementation. This preserves the current client-facing RPC contract while keeping privileged work out of the public API schema.
4. Keep the existing explicit identity and administrator checks unchanged. Do not weaken, remove, or replace them with grants alone.
5. Use an empty `search_path` for the new internal SECURITY DEFINER implementations and fully qualify all non-catalog tables/functions. Retain only the minimum required effective EXECUTE privileges for the wrapper call path; explicitly deny `anon` and `PUBLIC`.
6. Preserve the current effective access for the app's authenticated role and any required service-role path. Resolve the source of the current service-role EXECUTE privilege before changing ACLs.
7. Preserve the current availability-row lock, scheduling write mutex acquisition, pending-request lock, idempotent request behavior, and approval/deletion transaction semantics.
8. Do not change either no-policy RLS table, unrelated RLS policies, Auth configuration, or unrelated function grants.

## Mandatory pre-implementation check

The SQL connection did not expose the project's PostgREST exposed-schema configuration. Before implementation, verify in the Supabase project's API settings that `gms_internal` is not an exposed Data API schema. If it is exposed, do not proceed with the wrapper/internal move until the exposure and internal function ACL strategy are redesigned and reviewed.

Also inspect the deployed `gms_internal` helper privileges and compare direct ACLs versus inherited/effective privileges so the new functions preserve only required caller access.

## Scope and non-goals

- **In scope:** these two availability-removal function definitions, their exact EXECUTE grants, the relevant migration regression tests, and a Staging-only migration/verification cycle after explicit approval.
- **Out of scope:** Production, Preview deployment, broad RLS rewrites, changes to the two no-policy tables, Auth plan/settings changes, and other advisor remediation categories.
- No new Supabase project, database, branch, or paid resource is proposed.

## Acceptance tests

- Anonymous caller cannot execute either RPC.
- Authenticated servant can request removal only for a record belonging to their linked servant profile.
- Request against a record created by the same user is rejected and directs the user to normal deletion.
- Request against a legacy record with `created_by IS NULL` is rejected.
- Repeated pending requests retain the existing idempotent result.
- Non-admin caller cannot review any request.
- Admin can approve or decline only a pending request; approval deletes only the matching availability row and servant pair.
- Competing reviews cannot both process the same pending request.
- The existing TypeScript call sites continue to call the unchanged public RPC names and parameters.
- The public wrappers are SECURITY INVOKER; the privileged implementation functions are in the verified non-exposed internal schema with narrow ACLs.
- Staging security advisor no longer reports these two public SECURITY DEFINER warnings; the two intentional RLS/no-policy findings remain unchanged.
- Post-migration Staging health and relevant regression tests pass; no Production object is touched.

## Required sequence and approvals

1. Verify the API exposed-schema setting and direct/effective ACLs.
2. Review this proposal and approve or amend the implementation scope.
3. Only after approval, implement one focused migration/test change on the existing approved work branch selected under the branch rules.
4. Run the focused SQL/RPC authorization tests locally and against Staging after separate authorization for the Staging schema change.
5. Verify exact function definitions, wrapper security modes, grants, runtime behavior, advisor output, and Staging integrity.
6. Keep Preview deployment, every merge, and all Production changes behind their separate explicit approvals.

This proposal is not permission to create or apply a migration, change project settings, deploy, or merge.
