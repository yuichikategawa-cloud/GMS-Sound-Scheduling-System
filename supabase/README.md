# Supabase database setup and clean replay

## Why the replay is separate from timestamped migrations

The database predates the tracked `supabase/migrations/` history. Its original
core schema and the SQL files named `migrations_20261102.sql` through
`migrations_20261115_bulk_assignment_commit_fix.sql` were applied manually
before the timestamped chain became authoritative.

That pre-history setup is **not** added as a new timestamped migration. The
existing Staging and Production migration ledgers do not contain such a
baseline version. Adding one to `supabase/migrations/` would make a future
remote migration push consider it pending and could replay old function and
privilege definitions against an already-running project.

Instead, `scripts/replay-supabase-clean-db.sh` recreates the pre-history setup
only in a disposable local database, then asks the Supabase CLI to apply the
existing timestamped migrations normally and record them in the local
migration ledger.

## Run a clean replay locally

Prerequisites:

- Docker-compatible container runtime.
- Supabase CLI 3.6.0.
- PostgreSQL client tools (`psql` and `pg_isready`).

From the repository root:

```bash
./scripts/replay-supabase-clean-db.sh
```

The script accepts only the exact dedicated local URL
`postgresql://postgres:postgres@127.0.0.1:54322/postgres` and clears inherited
libpq PG environment settings. It deliberately resets
that local database, so do not point it at any hosted project.

The replay performs these steps:

1. Starts the local database with automatic migrations temporarily disabled.
2. Resets the local database and applies the core schema plus the legacy manual
   setup files in their original order.
3. Skips `migrations_20261114_publish_all_churches.sql`, which is explicitly
   marked superseded by the serialized publication migration.
4. Applies local-only RPC ACL defaults: revokes `PUBLIC`/`anon` execution
   from existing public `SECURITY DEFINER` functions and from future public
   functions created by the replay, while preserving explicit authenticated
   and service-role grants.
5. Creates an active local-only placeholder job using `SELECT 1`. The historic
   dispatcher migration replaces its command with the normal queue-gated
   request. The clean replay has no seeded users, assignments, notification
   rows, or Vault secrets, and the final verifier asserts the push queue is
   empty. Thus the job cannot send an outbound request during replay.
6. Restores normal migration behavior and runs `supabase migration up --local` against
   the local database (no `--remote`, project link, access token, or database
   secret is used).
7. Verifies the full timestamped migration ledger, core tables/columns/RPCs,
   pg_cron/pg_net, and the expected D-1 and push-dispatch jobs.
8. Marks all cron jobs inactive in that disposable database and stops the
   local Supabase stack. No real project URL or Vault credentials are configured.

The CI workflow uses the same script on a GitHub-hosted runner. It has
read-only repository permissions and does not connect to either hosted
Supabase project, deploy an Edge Function, change secrets, or trigger a
Preview/Production deployment.

## Historical core schema

`schema.sql` remains the core foundation used by the replay. It now includes
the `schedules.status` column before creating the published-schedule policies;
the subsequent legacy SQL step still owns the status constraint and default
transition to `draft`.

For the current full schema, always use the ordered clean-replay process above
rather than running `schema.sql` alone.
