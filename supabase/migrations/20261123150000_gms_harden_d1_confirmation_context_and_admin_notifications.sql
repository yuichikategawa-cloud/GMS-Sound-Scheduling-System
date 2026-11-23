-- Correct the D-1 admin notification idempotency key without replaying
-- cron scheduling or H-7 retirement operations from the initial migration.
BEGIN;

CREATE SCHEMA IF NOT EXISTS gms_internal AUTHORIZATION postgres;
REVOKE ALL ON SCHEMA gms_internal FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS gms_internal.assignment_operation_context (
  transaction_id bigint PRIMARY KEY,
  allow_h7_confirmation boolean NOT NULL DEFAULT false,
  allow_same_day_swap boolean NOT NULL DEFAULT false,
  allow_d1_confirmation boolean NOT NULL DEFAULT false
);
ALTER TABLE gms_internal.assignment_operation_context OWNER TO postgres;
ALTER TABLE gms_internal.assignment_operation_context ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE gms_internal.assignment_operation_context
  FROM PUBLIC, anon, authenticated, service_role;
ALTER TABLE gms_internal.assignment_operation_context
  ADD COLUMN IF NOT EXISTS allow_d1_confirmation boolean NOT NULL DEFAULT false;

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
  'Server-side D-1 confirmation for published assignments. Confirms only pending assignments whose service date is tomorrow in Asia/Jakarta. Admin summaries use recipient-specific idempotency keys.';

COMMIT;
