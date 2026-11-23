-- Restore the agreed D-1 automatic assignment confirmation policy.
-- Supersedes the H-7 policy introduced by 20261121190000.
-- All calendar calculations use Asia/Jakarta. pg_cron runs at 17:00 UTC,
-- which is 00:00 at the start of the D-1 calendar day in Jakarta.

BEGIN;

ALTER TABLE gms_internal.assignment_operation_context
  ADD COLUMN IF NOT EXISTS allow_d1_confirmation boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.guard_servant_assignment_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_service_date date;
  v_start_time time;
BEGIN
  IF NOT public.is_admin() THEN
    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.schedule_id IS DISTINCT FROM OLD.schedule_id
       OR NEW.servant_id IS DISTINCT FROM OLD.servant_id
       OR NEW.role IS DISTINCT FROM OLD.role
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Servants may only update their own assignment confirmation status.'
        USING ERRCODE = '42501';
    END IF;

    IF NEW.confirmation_status IS DISTINCT FROM OLD.confirmation_status THEN
      IF NOT EXISTS (
        SELECT 1
        FROM gms_internal.assignment_operation_context ctx
        WHERE ctx.transaction_id = txid_current()
          AND ctx.allow_d1_confirmation
      ) THEN
        RAISE EXCEPTION 'Assignments are automatically confirmed at D-1; manual servant confirmation is disabled.'
          USING ERRCODE = '42501';
      END IF;

      SELECT s.service_date, s.start_time
        INTO v_service_date, v_start_time
      FROM public.schedules s
      WHERE s.id = OLD.schedule_id;

      IF NOT FOUND
         OR v_service_date <> (pg_catalog.now() AT TIME ZONE 'Asia/Jakarta')::date + 1
         OR (v_service_date + v_start_time) AT TIME ZONE 'Asia/Jakarta' <= pg_catalog.now() THEN
        RAISE EXCEPTION 'Automatic D-1 confirmation is valid only for a future service scheduled for tomorrow.'
          USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.auto_confirm_d1_assignments()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_jakarta_today date := (pg_catalog.now() AT TIME ZONE 'Asia/Jakarta')::date;
  v_due_date date;
  v_affected integer := 0;
BEGIN
  v_due_date := v_jakarta_today + 1;

  INSERT INTO gms_internal.assignment_operation_context
    (transaction_id, allow_d1_confirmation)
  VALUES (txid_current(), true)
  ON CONFLICT (transaction_id) DO UPDATE
    SET allow_d1_confirmation = true;

  WITH due AS MATERIALIZED (
    SELECT
      a.id AS assignment_id,
      a.schedule_id,
      a.role,
      a.servant_id,
      sv.auth_user_id,
      s.service_date,
      s.service_name,
      s.start_time,
      s.end_time,
      l.name AS location_name
    FROM public.assignments a
    JOIN public.schedules s ON s.id = a.schedule_id
    JOIN public.locations l ON l.id = s.location_id
    JOIN public.servants sv ON sv.id = a.servant_id
    WHERE s.status = 'published'
      AND s.service_date = v_due_date
      AND (s.service_date + s.start_time) AT TIME ZONE 'Asia/Jakarta' > pg_catalog.now()
      AND coalesce(a.confirmation_status, 'pending') = 'pending'
    FOR UPDATE OF a
  ),
  updated AS (
    UPDATE public.assignments a
       SET confirmation_status = 'confirmed'
      FROM due d
     WHERE a.id = d.assignment_id
    RETURNING a.id
  ),
  servant_notifications AS (
    INSERT INTO public.serving_notifications
      (recipient_user_id, title, body, notification_type, schedule_id, is_read, event_key)
    SELECT
      d.auth_user_id,
      'Assignment automatically confirmed',
      'Your ' || d.role || ' assignment for ' || d.service_name || ' at ' ||
        d.location_name || ' on ' || d.service_date ||
        ' was automatically confirmed at the D-1 checkpoint.',
      'assignment_confirmed',
      d.schedule_id,
      false,
      'd1-auto-confirmed:' || d.assignment_id::text
    FROM due d
    JOIN updated u ON u.id = d.assignment_id
    WHERE d.auth_user_id IS NOT NULL
    ON CONFLICT (event_key) WHERE event_key IS NOT NULL DO NOTHING
    RETURNING 1
  ),
  admin_notifications AS (
    INSERT INTO public.serving_notifications
      (recipient_user_id, title, body, notification_type, is_read, event_key)
    SELECT
      p.id,
      'D-1 assignments automatically confirmed',
      (SELECT count(*) FROM updated) ||
        ' pending assignment(s) were automatically confirmed for services tomorrow.',
      'assignment_confirmed',
      false,
      'd1-admin-summary:' || v_due_date::text || ':' || p.id::text
    FROM public.profiles p
    WHERE p.role = 'admin'
      AND EXISTS (SELECT 1 FROM updated)
    ON CONFLICT (event_key) WHERE event_key IS NOT NULL DO NOTHING
    RETURNING 1
  )
  SELECT count(*) INTO v_affected FROM updated;

  DELETE FROM gms_internal.assignment_operation_context
  WHERE transaction_id = txid_current();

  RETURN v_affected;
END;
$function$;

REVOKE ALL ON FUNCTION public.auto_confirm_d1_assignments()
  FROM PUBLIC, anon, authenticated, service_role;

COMMENT ON FUNCTION public.auto_confirm_d1_assignments() IS
  'Server-side D-1 confirmation for published assignments. Confirms only pending assignments whose service date is tomorrow in Asia/Jakarta.';

-- Production may not yet have received the earlier private-context migration.
-- Create the same server-only capability store defensively so this migration
-- can be applied to Production without assuming Staging-only schema state.
CREATE SCHEMA IF NOT EXISTS gms_internal AUTHORIZATION postgres;
REVOKE ALL ON SCHEMA gms_internal FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS gms_internal.assignment_operation_context (
  transaction_id bigint PRIMARY KEY,
  allow_same_day_swap boolean NOT NULL DEFAULT false,
  allow_d1_confirmation boolean NOT NULL DEFAULT false
);
ALTER TABLE gms_internal.assignment_operation_context OWNER TO postgres;
ALTER TABLE gms_internal.assignment_operation_context ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE gms_internal.assignment_operation_context
  FROM PUBLIC, anon, authenticated, service_role;

ALTER TABLE gms_internal.assignment_operation_context
  ADD COLUMN IF NOT EXISTS allow_d1_confirmation boolean NOT NULL DEFAULT false;

-- Remove the H-7 job and obsolete function. Fail the migration rather than
-- silently shipping a database without the required scheduled confirmation.
DO $schedule$
DECLARE
  v_job_id bigint;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    RAISE EXCEPTION 'pg_cron is required for D-1 automatic assignment confirmation.';
  END IF;

  FOR v_job_id IN
    SELECT jobid
    FROM cron.job
    WHERE jobname IN ('gms-auto-confirm-d1', 'gms-auto-confirm-h7')
  LOOP
    PERFORM cron.unschedule(v_job_id);
  END LOOP;

  PERFORM cron.schedule(
    'gms-auto-confirm-d1',
    '0 17 * * *',
    'SELECT public.auto_confirm_d1_assignments();'
  );
END
$schedule$;

REVOKE ALL ON FUNCTION public.auto_confirm_h7_assignments()
  FROM PUBLIC, anon, authenticated, service_role;
DROP FUNCTION IF EXISTS public.auto_confirm_h7_assignments();

-- Remove the obsolete H-7-only capability after its routine and guard path
-- have been retired.
ALTER TABLE gms_internal.assignment_operation_context
  DROP COLUMN IF EXISTS allow_h7_confirmation;

COMMIT;
