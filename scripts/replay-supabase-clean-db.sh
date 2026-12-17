#!/usr/bin/env bash
set -Eeuo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

CONFIG_FILE="supabase/config.toml"
LOCAL_DATABASE_URL="${LOCAL_DATABASE_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"

for command in supabase psql pg_isready python3; do
  if ! command -v "$command" >/dev/null 2>&1; then
    echo "Required command not found: $command" >&2
    exit 1
  fi
done

# Refuse all non-loopback targets. This script is destructive by design, but
# must never be capable of resetting or applying SQL to Staging or Production.
python3 - "$LOCAL_DATABASE_URL" <<'PY'
import sys
from urllib.parse import urlsplit

parsed = urlsplit(sys.argv[1])
if parsed.scheme not in {"postgres", "postgresql"}:
    raise SystemExit("LOCAL_DATABASE_URL must use postgres:// or postgresql://")
if parsed.hostname not in {"localhost", "127.0.0.1", "::1"}:
    raise SystemExit("Refusing non-local database target; host must be loopback")
if parsed.username != "postgres" or parsed.path != "/postgres":
    raise SystemExit("Refusing unexpected local database; expected postgres/postgres")
if not parsed.port:
    raise SystemExit("LOCAL_DATABASE_URL must include an explicit local port")
PY

if [[ ! -f "$CONFIG_FILE" ]]; then
  echo "Missing $CONFIG_FILE. Run from the repository root." >&2
  exit 1
fi

CONFIG_BACKUP="$(mktemp)"
cp "$CONFIG_FILE" "$CONFIG_BACKUP"
LOCAL_DB_STARTED=false

restore_config() {
  if [[ -f "$CONFIG_BACKUP" ]]; then
    cp "$CONFIG_BACKUP" "$CONFIG_FILE"
    rm -f "$CONFIG_BACKUP"
  fi
}

cleanup() {
  restore_config
  if [[ "$LOCAL_DB_STARTED" == "true" ]]; then
    supabase stop >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT

# Start an empty local Postgres instance without letting the CLI apply the
# timestamped migrations before the legacy manual baseline has been restored.
python3 - "$CONFIG_FILE" <<'PY'
from pathlib import Path
import sys

path = Path(sys.argv[1])
content = path.read_text()
start = content.find("[db.migrations]")
if start < 0:
    raise SystemExit("supabase/config.toml is missing [db.migrations]")
end = content.find("\n[", start + 1)
if end < 0:
    end = len(content)
section = content[start:end]
if section.count("enabled = true") != 1:
    raise SystemExit("Expected exactly one enabled = true in [db.migrations]")
section = section.replace("enabled = true", "enabled = false", 1)
path.write_text(content[:start] + section + content[end:])
PY

echo "Starting the local Supabase database with automatic migrations temporarily disabled..."
supabase db start
LOCAL_DB_STARTED=true
supabase db reset --no-seed

for attempt in $(seq 1 30); do
  if pg_isready --dbname "$LOCAL_DATABASE_URL" >/dev/null 2>&1; then
    break
  fi
  sleep 1
done
if ! pg_isready --dbname "$LOCAL_DATABASE_URL" >/dev/null 2>&1; then
  echo "Local PostgreSQL did not become ready after reset" >&2
  exit 1
fi

echo "Applying the historical pre-timestamp setup sequence..."
LEGACY_SQL_FILES=(
  "supabase/schema.sql"
  "supabase/migrations_20261102.sql"
  "supabase/migrations_20261103.sql"
  "supabase/migrations_20261104.sql"
  "supabase/migrations_20261105_workflow_enhancements.sql"
  "supabase/migrations_20261106_assignment_notifications.sql"
  "supabase/migrations_20261107_smart_scheduling_d1.sql"
  "supabase/migrations_20261108_recurring_availability.sql"
  "supabase/migrations_20261109_cleanup_expired_availability.sql"
  "supabase/migrations_20261110_scheduling_intelligence_pwa_notifications.sql"
  "supabase/migrations_20261111_notification_audit_retention.sql"
  "supabase/migrations_20261112_profile_verification_reminders.sql"
  "supabase/migrations_20261113_bulk_assignment_grouped_notifications.sql"
  "supabase/migrations_20261115_bulk_assignment_commit_fix.sql"
)

for sql_file in "${LEGACY_SQL_FILES[@]}"; do
  if [[ ! -f "$sql_file" ]]; then
    echo "Missing historical setup file: $sql_file" >&2
    exit 1
  fi
  echo "  -> $sql_file"
  psql "$LOCAL_DATABASE_URL" --no-psqlrc --set ON_ERROR_STOP=1 --file "$sql_file"
done

echo "Preparing local-only pg_net/pg_cron dependencies..."
psql "$LOCAL_DATABASE_URL" --no-psqlrc --set ON_ERROR_STOP=1 \
  --file "supabase/bootstrap/local_replay_prerequisites.sql"

# Restore normal CLI migration behavior before applying the tracked history.
restore_config

echo "Applying the tracked timestamped migration history through the local Supabase CLI..."
supabase migration up

EXPECTED_MIGRATIONS="$(find supabase/migrations -maxdepth 1 -type f -name '*.sql' | wc -l | tr -d ' ')"
ACTUAL_MIGRATIONS="$(psql "$LOCAL_DATABASE_URL" --no-psqlrc --tuples-only --no-align \
  --command "SELECT count(*) FROM supabase_migrations.schema_migrations;" | tr -d '[:space:]')"

if [[ "$ACTUAL_MIGRATIONS" != "$EXPECTED_MIGRATIONS" ]]; then
  echo "Migration ledger mismatch: expected $EXPECTED_MIGRATIONS, found $ACTUAL_MIGRATIONS" >&2
  supabase migration list || true
  exit 1
fi

echo "Verifying the final schema and key scheduled functions..."
supabase migration list
psql "$LOCAL_DATABASE_URL" --no-psqlrc --set ON_ERROR_STOP=1 \
  --file "supabase/bootstrap/verify_clean_replay.sql"

echo "Disabling scheduled jobs in the disposable local database..."
psql "$LOCAL_DATABASE_URL" --no-psqlrc --set ON_ERROR_STOP=1 \
  --file "supabase/bootstrap/disable_local_cron.sql"

ACTIVE_JOBS="$(psql "$LOCAL_DATABASE_URL" --no-psqlrc --tuples-only --no-align \
  --command "SELECT count(*) FROM cron.job WHERE active;" | tr -d '[:space:]')"
if [[ "$ACTIVE_JOBS" != "0" ]]; then
  echo "Expected all local cron jobs to be inactive; found $ACTIVE_JOBS active job(s)" >&2
  exit 1
fi

echo "Clean Supabase replay passed: $ACTUAL_MIGRATIONS timestamped migrations applied."
