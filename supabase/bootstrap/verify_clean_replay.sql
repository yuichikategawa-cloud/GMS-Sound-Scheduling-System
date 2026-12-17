-- Assertions for the local, clean-database replay.
DO $clean_replay$
BEGIN
  IF to_regclass('public.profiles') IS NULL
    OR to_regclass('public.locations') IS NULL
    OR to_regclass('public.servants') IS NULL
    OR to_regclass('public.schedules') IS NULL
    OR to_regclass('public.assignments') IS NULL
    OR to_regclass('public.serving_requests') IS NULL
    OR to_regclass('public.serving_notifications') IS NULL
    OR to_regclass('public.serving_push_queue') IS NULL
    OR to_regclass('public.grouped_swap_offers') IS NULL
    OR to_regclass('public.grouped_swap_offer_items') IS NULL
  THEN
    RAISE EXCEPTION 'Clean replay is missing one or more required application tables';
  END IF;

  IF to_regprocedure('public.auto_confirm_d1_assignments()') IS NULL
    OR to_regprocedure('public.admin_bulk_assignments_grouped(jsonb,text)') IS NULL
    OR to_regprocedure('public.admin_apply_monthly_schedule_plan(date,jsonb,jsonb,boolean)') IS NULL
    OR to_regprocedure('public.admin_replace_generated_weekend_schedules(jsonb)') IS NULL
  THEN
    RAISE EXCEPTION 'Clean replay is missing one or more required scheduling RPCs';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'schedules'
      AND column_name = 'status'
  ) OR NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'assignments'
      AND column_name = 'confirmation_status'
  ) OR NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'servants'
      AND column_name = 'qualified_roles'
  )
  THEN
    RAISE EXCEPTION 'Clean replay is missing a required application column';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron')
    OR NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_net')
  THEN
    RAISE EXCEPTION 'Clean replay is missing pg_cron or pg_net';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM cron.job
    WHERE jobname = 'gms-auto-confirm-d1'
      AND command ILIKE '%auto_confirm_d1_assignments%'
  ) THEN
    RAISE EXCEPTION 'Clean replay is missing the D-1 automatic-confirmation cron job';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM cron.job
    WHERE jobname = 'gms-dispatch-web-push'
      AND command ILIKE '%net.http_post%'
  ) THEN
    RAISE EXCEPTION 'Clean replay did not apply the push-dispatch migration';
  END IF;

  -- A clean replay has no users, assignments, or notification seed data.
  -- Keep the queue empty while the historical dispatcher migration checks
  -- require an active cron job; the runner disables every cron job next.
  IF EXISTS (SELECT 1 FROM public.serving_push_queue) THEN
    RAISE EXCEPTION 'Clean replay unexpectedly created push queue rows';
  END IF;
END
$clean_replay$;
