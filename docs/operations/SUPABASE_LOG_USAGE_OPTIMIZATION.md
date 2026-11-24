# Supabase log usage optimization — GMS

## Purpose

Keep Production log ingestion below the Free-plan allowance and avoid consuming the monthly Log Query scan allowance during routine troubleshooting. Log ingestion and Log Query are separate meters:

- **Log Ingest** measures all service logs written by Supabase.
- **Log Query** measures the log data scanned by Studio, the Management API, CLI, or other log-query interfaces. It is an allowance, not an ingestion charge.

As documented by Supabase, the Free plan currently includes 1 GB/month of Log Ingest and 100 GB/month of Log Query. Check the organization Usage page for the billing-metered values; counts and serialized payload estimates from the queryable logs stream are not the billing meter.

## Production evidence inspected on 2026-11-24

Project: `zqpmzvhudxprzdfijrtu`.

A targeted 24-hour log inspection returned approximately:

| Source | Events | Estimated serialized message/attribute payload |
|---|---:|---:|
| Edge | 5,747 | 14.65 MB |
| Postgres | 3,917 | 2.73 MB |
| Other sources | 399 | 0.34 MB |

These are diagnostic estimates only; they are not Supabase's official ingestion usage.

The largest identifiable Postgres event family was:

- `cron job 5 completed: 0 rows`: 1,478 events.
- Job 5 is `gms-dispatch-web-push`, scheduled every 30 seconds.
- The event means the dispatcher checked for eligible queue rows and found none. It is a successful no-op, not a failed push.
- `cron.log_statement` is already `off`; `cron.log_min_messages` is `warning`; `cron.log_run` is `on`.
- `cron.job_run_details` is retained for 3 hours by `gms-cron-history-cleanup`.

Do not lower the push polling cadence as a logging-only fix: doing so changes expected notification delivery latency. Do not disable job-run history or broadly silence Postgres/Edge logs. Revisit the pg_cron launcher message threshold only after confirming that job failures continue to surface independently and that recent status remains observable through `cron.job_run_details`.

The largest Edge request families were successful GETs to `profiles`, `serving_notification_preferences`, `serving_notifications`, `serving_request_reads`, `servants`, `servant_location_roles`, `locations`, `service_templates`, `system_settings`, `assignments`, availability, requests, schedules, and audit routes. Their counts were spread across several user agents. This points to repeated dashboard hydration rather than one single runaway endpoint.

## Application-side reduction

The dashboard loader previously allowed concurrent refresh triggers for the same authenticated user to start duplicate full dashboard reads. A full hydration fans out across multiple feature-owned REST queries. The loader now coalesces concurrent same-user refresh requests into one in-flight promise. Explicit invalidation and a different authenticated user still start a fresh request, and stale completions remain unable to hydrate the dashboard.

This is intentionally behavior-preserving: it does not change the foreground freshness throttle, notification polling cadence, RLS, log severity, or error visibility.

## Efficient Log Query usage

Use the narrowest possible time window and source filter. Aggregate first, and fetch sample rows only after an aggregate identifies a small category.

### Recent Postgres cron event trend

```sql
select
  toStartOfHour(timestamp) as hour,
  count() as events
from logs
where timestamp >= now() - interval 6 hour
  and source = 'postgres_logs'
  and log_attributes['parsed.backend_type'] = 'pg_cron launcher'
group by hour
order by hour;
```

### One known GMS REST endpoint

```sql
select
  log_attributes['request.method'] as method,
  log_attributes['response.status_code'] as status,
  count() as events
from logs
where timestamp >= now() - interval 2 hour
  and source = 'edge_logs'
  and log_attributes['request.path'] = '/rest/v1/serving_notifications'
group by method, status
order by events desc;
```

### Sample only errors from one service

```sql
select timestamp, event_message, log_attributes
from logs
where timestamp >= now() - interval 1 hour
  and source = 'postgres_logs'
  and log_attributes['parsed.error_severity'] in ('ERROR', 'FATAL', 'PANIC')
order by timestamp desc
limit 50;
```

### Query discipline

- Do not run repeated `select * from logs` scans.
- Do not re-run the same 24-hour whole-project aggregation to check whether a previous query worked.
- Start with a 1–2 hour window for incident triage; expand only when necessary, never beyond the tool's 24-hour per-query limit.
- Filter by `source` and, where relevant, `request.path`, `request.method`, `response.status_code`, or `parsed.backend_type`.
- Return only the columns needed. Use `count()`, `toStartOfHour(timestamp)`, or other grouping before sampling raw events.
- Do not use repeated scheduled log queries as a substitute for a continuous stream. Supabase recommends Log Drains for continuous external monitoring, but Log Drains do not reduce Log Ingest and are not included on the Free plan.

## Verification after merge

1. Re-run the dashboard-load controller tests and frontend build in CI.
2. After merge/deployment, compare Production's Edge event counts by route over equivalent 24-hour windows from the Usage page and a single narrowly scoped diagnostics query.
3. Confirm same-user concurrent refreshes produce one hydration while a new session, sign-out, manual refresh after completion, and user change still work.
4. Compare official Log Ingest and Log Query meter trends over several days; do not infer billing usage from approximate log-event payload sizes.

No Production database setting, cron schedule, Edge Function, secret, or Vercel deployment was changed as part of this code change.
