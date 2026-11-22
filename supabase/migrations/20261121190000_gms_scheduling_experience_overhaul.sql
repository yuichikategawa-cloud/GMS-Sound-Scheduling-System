-- GMS Scheduling Experience Overhaul
-- Adds date-specific service eligibility, H-7 automatic confirmations and
-- an admin-only atomic same-day cross-church assignment swap.
-- Source only until separately reviewed and approved for staging rollout.

BEGIN;

-- Private transaction-scoped capabilities. These rows are writable only by
-- the migration/function owner. Do not use user-settable custom GUC flags as
-- authorization to bypass assignment guards.
CREATE SCHEMA IF NOT EXISTS gms_internal AUTHORIZATION postgres;
REVOKE ALL ON SCHEMA gms_internal FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS gms_internal.assignment_operation_context (
  transaction_id bigint PRIMARY KEY,
  allow_h7_confirmation boolean NOT NULL DEFAULT false,
  allow_same_day_swap boolean NOT NULL DEFAULT false
);
ALTER TABLE gms_internal.assignment_operation_context OWNER TO postgres;
ALTER TABLE gms_internal.assignment_operation_context ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE gms_internal.assignment_operation_context
  FROM PUBLIC, anon, authenticated, service_role;

COMMENT ON TABLE gms_internal.assignment_operation_context IS
  'Private transaction-scoped markers used only by SECURITY DEFINER scheduling routines. Not exposed to the Data API.';

-- 1) Exact-date service eligibility.
ALTER TABLE public.servant_serving_preferences
  ADD COLUMN IF NOT EXISTS specific_service_date date;

ALTER TABLE public.servant_serving_preferences
  DROP CONSTRAINT IF EXISTS servant_serving_preferences_rule_type_check;

ALTER TABLE public.servant_serving_preferences
  ADD CONSTRAINT servant_serving_preferences_rule_type_check
  CHECK (rule_type IN (
    'allowed_time_window',
    'allowed_service_scope',
    'allowed_specific_service_date'
  ));

ALTER TABLE public.servant_serving_preferences
  DROP CONSTRAINT IF EXISTS serving_pref_specific_date_rule;

ALTER TABLE public.servant_serving_preferences
  ADD CONSTRAINT serving_pref_specific_date_rule CHECK (
    (
      rule_type = 'allowed_specific_service_date'
      AND specific_service_date IS NOT NULL
      AND location_id IS NOT NULL
      AND cardinality(service_names) > 0
      AND cardinality(days_of_week) = 0
      AND start_time IS NULL
      AND end_time IS NULL
    )
    OR (
      rule_type <> 'allowed_specific_service_date'
      AND specific_service_date IS NULL
    )
  );

CREATE OR REPLACE FUNCTION public.gms_servant_matches_preferences(
  p_servant_id uuid,
  p_service_date date,
  p_location_id uuid,
  p_service_name text,
  p_start_time time,
  p_end_time time
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_count integer;
  v_dow integer;
BEGIN
  v_dow := extract(dow FROM p_service_date)::integer;

  SELECT count(*) INTO v_count
  FROM public.servant_serving_preferences
  WHERE servant_id = p_servant_id
    AND active
    AND rule_type = 'allowed_time_window'
    AND (effective_from IS NULL OR effective_from <= p_service_date)
    AND (effective_until IS NULL OR effective_until >= p_service_date);

  IF v_count > 0 AND NOT EXISTS (
    SELECT 1
    FROM public.servant_serving_preferences r
    WHERE r.servant_id = p_servant_id
      AND r.active
      AND r.rule_type = 'allowed_time_window'
      AND (r.effective_from IS NULL OR r.effective_from <= p_service_date)
      AND (r.effective_until IS NULL OR r.effective_until >= p_service_date)
      AND (cardinality(r.days_of_week) = 0 OR v_dow = ANY(r.days_of_week))
      AND p_start_time >= r.start_time
      AND p_end_time <= r.end_time
  ) THEN
    RETURN false;
  END IF;

  -- A specific-date allow-list takes precedence only for its own
  -- church/service scope; unrelated general service scopes remain usable.
  SELECT count(*) INTO v_count
  FROM public.servant_serving_preferences r
  WHERE r.servant_id = p_servant_id
    AND r.active
    AND r.rule_type = 'allowed_specific_service_date'
    AND r.location_id = p_location_id
    AND p_service_name = ANY(r.service_names);

  IF v_count > 0 THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.servant_serving_preferences r
      WHERE r.servant_id = p_servant_id
        AND r.active
        AND r.rule_type = 'allowed_specific_service_date'
        AND r.location_id = p_location_id
        AND p_service_name = ANY(r.service_names)
        AND r.specific_service_date = p_service_date
    ) THEN
      RETURN false;
    END IF;
  ELSE
    SELECT count(*) INTO v_count
    FROM public.servant_serving_preferences
    WHERE servant_id = p_servant_id
      AND active
      AND rule_type = 'allowed_service_scope'
      AND (effective_from IS NULL OR effective_from <= p_service_date)
      AND (effective_until IS NULL OR effective_until >= p_service_date);

    IF v_count > 0 AND NOT EXISTS (
      SELECT 1
      FROM public.servant_serving_preferences r
      WHERE r.servant_id = p_servant_id
        AND r.active
        AND r.rule_type = 'allowed_service_scope'
        AND (r.effective_from IS NULL OR r.effective_from <= p_service_date)
        AND (r.effective_until IS NULL OR r.effective_until >= p_service_date)
        AND r.location_id = p_location_id
        AND p_service_name = ANY(r.service_names)
    ) THEN
      RETURN false;
    END IF;
  END IF;

  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.gms_servant_matches_preferences(uuid, date, uuid, text, time, time)
  FROM PUBLIC, anon, authenticated, service_role;

COMMENT ON COLUMN public.servant_serving_preferences.specific_service_date IS
  'For allowed_specific_service_date rules, the one calendar date on which the selected church/service scope is eligible.';

-- 2) Confirmation is server-controlled. Servants cannot manually accept or
-- decline an assignment; a private transaction marker is only set by the H-7
-- SECURITY DEFINER routine below.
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
          AND ctx.allow_h7_confirmation
      ) THEN
        RAISE EXCEPTION 'Assignments are automatically confirmed at H-7; manual servant confirmation is disabled.'
          USING ERRCODE = '42501';
      END IF;

      SELECT s.service_date, s.start_time
        INTO v_service_date, v_start_time
      FROM public.schedules s
      WHERE s.id = OLD.schedule_id;

      IF NOT FOUND OR (v_service_date + v_start_time) AT TIME ZONE 'Asia/Jakarta' <= pg_catalog.now() THEN
        RAISE EXCEPTION 'This service has started; automatic confirmation is closed.'
          USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.auto_confirm_h7_assignments()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_jakarta_today date := (pg_catalog.now() AT TIME ZONE 'Asia/Jakarta')::date;
  v_affected integer := 0;
BEGIN
  INSERT INTO gms_internal.assignment_operation_context
    (transaction_id, allow_h7_confirmation)
  VALUES (txid_current(), true)
  ON CONFLICT (transaction_id) DO UPDATE
    SET allow_h7_confirmation = true;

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
      AND s.service_date BETWEEN v_jakarta_today AND (v_jakarta_today + 7)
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
        ' was automatically confirmed at the H-7 checkpoint.',
      'h7_auto_confirmed',
      d.schedule_id,
      false,
      'h7-auto-confirmed:' || d.assignment_id::text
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
      'H-7 assignments automatically confirmed',
      (SELECT count(*) FROM updated) ||
        ' pending assignment(s) were automatically confirmed for services within the next 7 calendar days.',
      'h7_admin_summary',
      false,
      'h7-admin-summary:' || v_jakarta_today::text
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

REVOKE ALL ON FUNCTION public.auto_confirm_h7_assignments()
  FROM PUBLIC, anon, authenticated, service_role;

COMMENT ON FUNCTION public.auto_confirm_h7_assignments() IS
  'Server-side H-7 confirmation for published assignments. Runs in the Asia/Jakarta calendar and never exposes a servant-facing confirmation action.';

DO $schedule$
DECLARE
  v_job_id bigint;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    FOR v_job_id IN
      SELECT jobid
      FROM cron.job
      WHERE jobname IN ('gms-auto-confirm-d1', 'gms-auto-confirm-h7')
    LOOP
      PERFORM cron.unschedule(v_job_id);
    END LOOP;

    PERFORM cron.schedule(
      'gms-auto-confirm-h7',
      '0 17 * * *',
      'SELECT public.auto_confirm_h7_assignments();'
    );
  ELSE
    RAISE NOTICE 'pg_cron is not enabled. Enable the extension and rerun this migration to activate H-7 assignment confirmation.';
  END IF;
END
$schedule$;

-- 2b) Retire the H-1 "please confirm tomorrow" reminder. Assignment
-- confirmation is automatic at the H-7 checkpoint. Preserve the unrelated
-- profile-verification and availability-deadline reminders, including their
-- idempotent event keys and the existing 30-day notification cleanup.
CREATE OR REPLACE FUNCTION public.gms_generate_daily_serving_reminders()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  a record;
  deadline_date date;
  profile_due_date date;
  days_left integer;
  total integer := 0;
  jakarta_today date := (pg_catalog.now() AT TIME ZONE 'Asia/Jakarta')::date;
BEGIN
  -- Member profile verification: due 90 days after last verification.
  -- Notify at D-3, D-1 and D-0. event_key makes each reminder idempotent.
  FOR a IN
    SELECT mp.user_id,
           ((mp.last_verified_at AT TIME ZONE 'Asia/Jakarta')::date + 90) AS due_date
    FROM public.member_profiles mp
    JOIN public.servants v ON v.auth_user_id = mp.user_id AND v.active = true
    WHERE v.auth_user_id IS NOT NULL
  LOOP
    profile_due_date := a.due_date;
    days_left := profile_due_date - jakarta_today;
    IF days_left IN (3, 1, 0) THEN
      PERFORM public.gms_emit_serving_notification(
        a.user_id,
        CASE
          WHEN days_left = 0 THEN 'Profile verification due today'
          WHEN days_left = 1 THEN 'Profile verification due tomorrow'
          ELSE 'Profile verification reminder'
        END,
        CASE
          WHEN days_left = 0 THEN 'Your member information verification is due today. Please review and update your information.'
          WHEN days_left = 1 THEN 'Your member information verification is due tomorrow. Please review and update your information.'
          ELSE 'Your member information verification is due in 3 days. Please review and update your information.'
        END,
        'profile_verification_reminder',
        'profile-verification:' || a.user_id || ':' || profile_due_date || ':' || days_left,
        null,
        null
      );
      total := total + 1;
    END IF;
  END LOOP;

  -- Existing availability deadline reminders: D-3, D-1 and D-0.
  SELECT value::date
    INTO deadline_date
  FROM public.system_settings
  WHERE key = 'availability_deadline'
    AND value ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}
-- trigger normally rejects intermediate swap states. It bypasses that one
-- check only while the private admin RPC runs; all other assignment triggers
-- (including overlap and availability/eligibility guards) continue to run.
CREATE OR REPLACE FUNCTION public.prevent_cross_location_same_day_assignment()
RETURNS trigger
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_new_date date;
  v_new_location uuid;
  v_old_date date;
  v_old_servant_id uuid;
BEGIN
  SELECT s.service_date, s.location_id
    INTO v_new_date, v_new_location
  FROM public.schedules s
  WHERE s.id = NEW.schedule_id;

  IF TG_OP = 'UPDATE' THEN
    SELECT s.service_date
      INTO v_old_date
    FROM public.schedules s
    WHERE s.id = OLD.schedule_id;

    v_old_servant_id := OLD.servant_id;
  END IF;

  PERFORM public.gms_lock_assignment_conflict_keys(
    v_old_servant_id,
    v_old_date,
    NEW.servant_id,
    v_new_date
  );

  IF EXISTS (
    SELECT 1
    FROM gms_internal.assignment_operation_context ctx
    WHERE ctx.transaction_id = txid_current()
      AND ctx.allow_same_day_swap
  ) THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.assignments a
    JOIN public.schedules s ON s.id = a.schedule_id
    WHERE a.servant_id = NEW.servant_id
      AND a.id <> NEW.id
      AND s.service_date = v_new_date
      AND s.location_id <> v_new_location
  ) THEN
    RAISE EXCEPTION
      'Serving conflict: this person is already assigned at another church location on %.',
      v_new_date
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_swap_same_day_assignments(
  p_first_assignment_id uuid,
  p_second_assignment_id uuid
)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_first public.assignments%rowtype;
  v_second public.assignments%rowtype;
  v_first_schedule public.schedules%rowtype;
  v_second_schedule public.schedules%rowtype;
  v_first_schedule_id uuid;
  v_second_schedule_id uuid;
  v_first_servant public.servants%rowtype;
  v_second_servant public.servants%rowtype;
  v_service_date date;
  v_other_days integer;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can perform direct assignment swaps'
      USING ERRCODE = '42501';
  END IF;

  IF p_first_assignment_id IS NULL
     OR p_second_assignment_id IS NULL
     OR p_first_assignment_id = p_second_assignment_id THEN
    RAISE EXCEPTION 'Choose two different assignments to swap';
  END IF;

  -- Read the parent schedule IDs first, then lock both schedules and
  -- assignments in stable order. Re-read and verify the relation after locking.
  SELECT a.schedule_id INTO v_first_schedule_id
  FROM public.assignments a WHERE a.id = p_first_assignment_id;
  SELECT a.schedule_id INTO v_second_schedule_id
  FROM public.assignments a WHERE a.id = p_second_assignment_id;

  IF v_first_schedule_id IS NULL OR v_second_schedule_id IS NULL THEN
    RAISE EXCEPTION 'One of the selected assignments no longer exists';
  END IF;

  PERFORM s.id
  FROM public.schedules s
  WHERE s.id IN (v_first_schedule_id, v_second_schedule_id)
  ORDER BY s.id
  FOR UPDATE OF s;

  PERFORM a.id
  FROM public.assignments a
  WHERE a.id IN (p_first_assignment_id, p_second_assignment_id)
  ORDER BY a.id
  FOR UPDATE OF a;

  SELECT * INTO v_first FROM public.assignments WHERE id = p_first_assignment_id;
  SELECT * INTO v_second FROM public.assignments WHERE id = p_second_assignment_id;

  -- Another writer may have moved an assignment while this transaction waited
  -- for its original schedule lock. Do not proceed with a schedule row we did
  -- not lock; abort and let the administrator refresh and retry.
  IF v_first.schedule_id IS DISTINCT FROM v_first_schedule_id
     OR v_second.schedule_id IS DISTINCT FROM v_second_schedule_id THEN
    RAISE EXCEPTION 'One of the assignments changed while preparing the swap. Refresh the schedule and try again.'
      USING ERRCODE = '40001';
  END IF;

  SELECT * INTO v_first_schedule FROM public.schedules WHERE id = v_first.schedule_id;
  SELECT * INTO v_second_schedule FROM public.schedules WHERE id = v_second.schedule_id;

  IF v_first.id IS NULL OR v_second.id IS NULL
     OR v_first_schedule.id IS NULL OR v_second_schedule.id IS NULL THEN
    RAISE EXCEPTION 'One of the selected services or assignments no longer exists';
  END IF;

  IF v_first.servant_id IS NULL OR v_second.servant_id IS NULL
     OR v_first.servant_id = v_second.servant_id THEN
    RAISE EXCEPTION 'Both roles must have different assigned servants before they can be swapped';
  END IF;

  IF v_first_schedule.status <> 'published' OR v_second_schedule.status <> 'published' THEN
    RAISE EXCEPTION 'Both services must still be published';
  END IF;

  IF v_first_schedule.service_date <> v_second_schedule.service_date
     OR v_first_schedule.location_id = v_second_schedule.location_id THEN
    RAISE EXCEPTION 'Direct swap is only available between two different church locations on the same service date';
  END IF;

  v_service_date := v_first_schedule.service_date;

  IF (v_first_schedule.service_date + v_first_schedule.start_time) AT TIME ZONE 'Asia/Jakarta' <= pg_catalog.now()
     OR (v_second_schedule.service_date + v_second_schedule.start_time) AT TIME ZONE 'Asia/Jakarta' <= pg_catalog.now() THEN
    RAISE EXCEPTION 'Both services must still be in the future';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.serving_requests r
    WHERE r.status = 'pending'
      AND (
        r.assignment_id IN (v_first.id, v_second.id)
        OR r.target_assignment_id IN (v_first.id, v_second.id)
        OR r.schedule_id IN (v_first_schedule.id, v_second_schedule.id)
        OR r.target_schedule_id IN (v_first_schedule.id, v_second_schedule.id)
      )
  ) THEN
    RAISE EXCEPTION 'A pending swap or replacement request already exists for one of these services. Resolve it first.';
  END IF;

  SELECT * INTO v_first_servant FROM public.servants WHERE id = v_first.servant_id;
  SELECT * INTO v_second_servant FROM public.servants WHERE id = v_second.servant_id;

  IF coalesce(v_first_servant.active, false) = false
     OR coalesce(v_second_servant.active, false) = false THEN
    RAISE EXCEPTION 'Both servants must still be active';
  END IF;

  PERFORM public.gms_lock_assignment_conflict_keys(
    v_first.servant_id, v_service_date, v_second.servant_id, v_service_date
  );
  PERFORM public.gms_lock_availability_servants(v_first.servant_id, v_second.servant_id);

  IF NOT EXISTS (
    SELECT 1 FROM public.servant_location_roles lr
    WHERE lr.servant_id = v_second.servant_id
      AND lr.location_id = v_first_schedule.location_id
      AND lr.role = v_first.role
  ) OR NOT EXISTS (
    SELECT 1 FROM public.servant_location_roles lr
    WHERE lr.servant_id = v_first.servant_id
      AND lr.location_id = v_second_schedule.location_id
      AND lr.role = v_second.role
  ) THEN
    RAISE EXCEPTION 'The swap would assign at least one servant to a role they are not qualified for at the destination church';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.assignments a JOIN public.schedules s ON s.id = a.schedule_id
    WHERE a.servant_id = v_first.servant_id
      AND s.service_date = v_service_date
      AND s.location_id <> v_second_schedule.location_id
      AND a.id NOT IN (v_first.id, v_second.id)
  ) OR EXISTS (
    SELECT 1 FROM public.assignments a JOIN public.schedules s ON s.id = a.schedule_id
    WHERE a.servant_id = v_second.servant_id
      AND s.service_date = v_service_date
      AND s.location_id <> v_first_schedule.location_id
      AND a.id NOT IN (v_first.id, v_second.id)
  ) THEN
    RAISE EXCEPTION 'The swap would leave a servant assigned at more than one church on the same day';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.assignments a
    WHERE a.schedule_id = v_first_schedule.id
      AND a.servant_id = v_second.servant_id
      AND a.id <> v_first.id
  ) OR EXISTS (
    SELECT 1 FROM public.assignments a
    WHERE a.schedule_id = v_second_schedule.id
      AND a.servant_id = v_first.servant_id
      AND a.id <> v_second.id
  ) THEN
    RAISE EXCEPTION 'The swap would duplicate a servant within a service';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.assignments a JOIN public.schedules s ON s.id = a.schedule_id
    WHERE a.servant_id IN (v_first.servant_id, v_second.servant_id)
      AND s.service_date IN (v_service_date - 1, v_service_date + 1)
      AND a.id NOT IN (v_first.id, v_second.id)
  ) THEN
    RAISE EXCEPTION 'The swap would violate the no-consecutive-days serving rule';
  END IF;

  SELECT count(DISTINCT a.schedule_id) INTO v_other_days
  FROM public.assignments a
  JOIN public.schedules s ON s.id = a.schedule_id
  WHERE a.servant_id = v_first.servant_id
    AND s.service_date = v_service_date
    AND a.id NOT IN (v_first.id, v_second.id);

  IF v_other_days + 1 > 4 THEN
    RAISE EXCEPTION 'The swap would exceed the maximum of four services in one day for the first servant';
  END IF;

  SELECT count(DISTINCT a.schedule_id) INTO v_other_days
  FROM public.assignments a
  JOIN public.schedules s ON s.id = a.schedule_id
  WHERE a.servant_id = v_second.servant_id
    AND s.service_date = v_service_date
    AND a.id NOT IN (v_first.id, v_second.id);

  IF v_other_days + 1 > 4 THEN
    RAISE EXCEPTION 'The swap would exceed the maximum of four services in one day for the second servant';
  END IF;

  INSERT INTO gms_internal.assignment_operation_context
    (transaction_id, allow_same_day_swap)
  VALUES (txid_current(), true)
  ON CONFLICT (transaction_id) DO UPDATE
    SET allow_same_day_swap = true;

  UPDATE public.assignments a
     SET servant_id = CASE
       WHEN a.id = v_first.id THEN v_second.servant_id
       WHEN a.id = v_second.id THEN v_first.servant_id
       ELSE a.servant_id
     END,
     confirmation_status = 'pending'
   WHERE a.id IN (v_first.id, v_second.id);

  DELETE FROM gms_internal.assignment_operation_context
  WHERE transaction_id = txid_current();

  INSERT INTO public.serving_notifications
    (recipient_user_id, title, body, notification_type, schedule_id, is_read, event_key)
  SELECT
    sv.auth_user_id,
    'Your serving assignment was swapped',
    'An administrator swapped your assignment at ' || l.name || ' for ' ||
      s.service_name || ' on ' || s.service_date ||
      '. Please review your updated assignment in the GMS schedule.',
    'same_day_assignment_swapped',
    s.id,
    false,
    'same-day-swap:' || a.id::text || ':' || pg_catalog.txid_current()::text
  FROM public.assignments a
  JOIN public.schedules s ON s.id = a.schedule_id
  JOIN public.locations l ON l.id = s.location_id
  JOIN public.servants sv ON sv.id = a.servant_id
  WHERE a.id IN (v_first.id, v_second.id)
    AND sv.auth_user_id IS NOT NULL
  ON CONFLICT (event_key) WHERE event_key IS NOT NULL DO NOTHING;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_swap_same_day_assignments(uuid, uuid)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.admin_swap_same_day_assignments(uuid, uuid)
  TO authenticated;

COMMENT ON FUNCTION public.admin_swap_same_day_assignments(uuid, uuid) IS
  'Admin-only atomic same-day swap between two churches. Revalidates active status, church-role qualifications, same-day church exclusivity, no-consecutive-day, four-services-per-day, request state and database assignment guards.';

COMMIT;
;

  IF deadline_date IS NOT NULL THEN
    days_left := deadline_date - jakarta_today;
    IF days_left IN (3, 1, 0) THEN
      FOR a IN
        SELECT id, auth_user_id
        FROM public.servants
        WHERE active = true AND auth_user_id IS NOT NULL
      LOOP
        PERFORM public.gms_emit_serving_notification(
          a.auth_user_id,
          'Availability deadline reminder',
          CASE
            WHEN days_left = 0 THEN 'Today is the availability submission deadline. Please update your availability if needed.'
            WHEN days_left = 1 THEN 'The availability submission deadline is tomorrow. Please update your availability if needed.'
            ELSE 'The availability submission deadline is in 3 days. Please update your availability if needed.'
          END,
          'availability_deadline',
          'availability-deadline:' || deadline_date || ':' || days_left || ':' || a.id,
          null,
          null
        );
        total := total + 1;
      END LOOP;
    END IF;
  END IF;

  -- Preserve the currently configured 30-day notification retention.
  DELETE FROM public.serving_notifications
  WHERE created_at < pg_catalog.now() - interval '30 days';

  DELETE FROM public.serving_push_queue
  WHERE processed_at IS NOT NULL
    AND processed_at < pg_catalog.now() - interval '30 days';

  RETURN total;
END;
$function$;

REVOKE ALL ON FUNCTION public.gms_generate_daily_serving_reminders()
  FROM PUBLIC, anon, authenticated, service_role;

COMMENT ON FUNCTION public.gms_generate_daily_serving_reminders() IS
  'Daily profile-verification and availability-deadline reminders. H-1 assignment confirmation reminders are retired; assignments confirm automatically at H-7.';

-- The old D-1 routine is no longer a valid confirmation path.
REVOKE ALL ON FUNCTION public.auto_confirm_d1_assignments()
  FROM PUBLIC, anon, authenticated, service_role;

-- 3) Same-day, cross-church swaps must be atomic. The existing cross-location
-- trigger normally rejects intermediate swap states. It bypasses that one
-- check only while the private admin RPC runs; all other assignment triggers
-- (including overlap and availability/eligibility guards) continue to run.
CREATE OR REPLACE FUNCTION public.prevent_cross_location_same_day_assignment()
RETURNS trigger
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_new_date date;
  v_new_location uuid;
  v_old_date date;
  v_old_servant_id uuid;
BEGIN
  SELECT s.service_date, s.location_id
    INTO v_new_date, v_new_location
  FROM public.schedules s
  WHERE s.id = NEW.schedule_id;

  IF TG_OP = 'UPDATE' THEN
    SELECT s.service_date
      INTO v_old_date
    FROM public.schedules s
    WHERE s.id = OLD.schedule_id;

    v_old_servant_id := OLD.servant_id;
  END IF;

  PERFORM public.gms_lock_assignment_conflict_keys(
    v_old_servant_id,
    v_old_date,
    NEW.servant_id,
    v_new_date
  );

  IF EXISTS (
    SELECT 1
    FROM gms_internal.assignment_operation_context ctx
    WHERE ctx.transaction_id = txid_current()
      AND ctx.allow_same_day_swap
  ) THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.assignments a
    JOIN public.schedules s ON s.id = a.schedule_id
    WHERE a.servant_id = NEW.servant_id
      AND a.id <> NEW.id
      AND s.service_date = v_new_date
      AND s.location_id <> v_new_location
  ) THEN
    RAISE EXCEPTION
      'Serving conflict: this person is already assigned at another church location on %.',
      v_new_date
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_swap_same_day_assignments(
  p_first_assignment_id uuid,
  p_second_assignment_id uuid
)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_first public.assignments%rowtype;
  v_second public.assignments%rowtype;
  v_first_schedule public.schedules%rowtype;
  v_second_schedule public.schedules%rowtype;
  v_first_schedule_id uuid;
  v_second_schedule_id uuid;
  v_first_servant public.servants%rowtype;
  v_second_servant public.servants%rowtype;
  v_service_date date;
  v_other_days integer;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can perform direct assignment swaps'
      USING ERRCODE = '42501';
  END IF;

  IF p_first_assignment_id IS NULL
     OR p_second_assignment_id IS NULL
     OR p_first_assignment_id = p_second_assignment_id THEN
    RAISE EXCEPTION 'Choose two different assignments to swap';
  END IF;

  -- Read the parent schedule IDs first, then lock both schedules and
  -- assignments in stable order. Re-read and verify the relation after locking.
  SELECT a.schedule_id INTO v_first_schedule_id
  FROM public.assignments a WHERE a.id = p_first_assignment_id;
  SELECT a.schedule_id INTO v_second_schedule_id
  FROM public.assignments a WHERE a.id = p_second_assignment_id;

  IF v_first_schedule_id IS NULL OR v_second_schedule_id IS NULL THEN
    RAISE EXCEPTION 'One of the selected assignments no longer exists';
  END IF;

  PERFORM s.id
  FROM public.schedules s
  WHERE s.id IN (v_first_schedule_id, v_second_schedule_id)
  ORDER BY s.id
  FOR UPDATE OF s;

  PERFORM a.id
  FROM public.assignments a
  WHERE a.id IN (p_first_assignment_id, p_second_assignment_id)
  ORDER BY a.id
  FOR UPDATE OF a;

  SELECT * INTO v_first FROM public.assignments WHERE id = p_first_assignment_id;
  SELECT * INTO v_second FROM public.assignments WHERE id = p_second_assignment_id;

  -- Another writer may have moved an assignment while this transaction waited
  -- for its original schedule lock. Do not proceed with a schedule row we did
  -- not lock; abort and let the administrator refresh and retry.
  IF v_first.schedule_id IS DISTINCT FROM v_first_schedule_id
     OR v_second.schedule_id IS DISTINCT FROM v_second_schedule_id THEN
    RAISE EXCEPTION 'One of the assignments changed while preparing the swap. Refresh the schedule and try again.'
      USING ERRCODE = '40001';
  END IF;

  SELECT * INTO v_first_schedule FROM public.schedules WHERE id = v_first.schedule_id;
  SELECT * INTO v_second_schedule FROM public.schedules WHERE id = v_second.schedule_id;

  IF v_first.id IS NULL OR v_second.id IS NULL
     OR v_first_schedule.id IS NULL OR v_second_schedule.id IS NULL THEN
    RAISE EXCEPTION 'One of the selected services or assignments no longer exists';
  END IF;

  IF v_first.servant_id IS NULL OR v_second.servant_id IS NULL
     OR v_first.servant_id = v_second.servant_id THEN
    RAISE EXCEPTION 'Both roles must have different assigned servants before they can be swapped';
  END IF;

  IF v_first_schedule.status <> 'published' OR v_second_schedule.status <> 'published' THEN
    RAISE EXCEPTION 'Both services must still be published';
  END IF;

  IF v_first_schedule.service_date <> v_second_schedule.service_date
     OR v_first_schedule.location_id = v_second_schedule.location_id THEN
    RAISE EXCEPTION 'Direct swap is only available between two different church locations on the same service date';
  END IF;

  v_service_date := v_first_schedule.service_date;

  IF (v_first_schedule.service_date + v_first_schedule.start_time) AT TIME ZONE 'Asia/Jakarta' <= pg_catalog.now()
     OR (v_second_schedule.service_date + v_second_schedule.start_time) AT TIME ZONE 'Asia/Jakarta' <= pg_catalog.now() THEN
    RAISE EXCEPTION 'Both services must still be in the future';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.serving_requests r
    WHERE r.status = 'pending'
      AND (
        r.assignment_id IN (v_first.id, v_second.id)
        OR r.target_assignment_id IN (v_first.id, v_second.id)
        OR r.schedule_id IN (v_first_schedule.id, v_second_schedule.id)
        OR r.target_schedule_id IN (v_first_schedule.id, v_second_schedule.id)
      )
  ) THEN
    RAISE EXCEPTION 'A pending swap or replacement request already exists for one of these services. Resolve it first.';
  END IF;

  SELECT * INTO v_first_servant FROM public.servants WHERE id = v_first.servant_id;
  SELECT * INTO v_second_servant FROM public.servants WHERE id = v_second.servant_id;

  IF coalesce(v_first_servant.active, false) = false
     OR coalesce(v_second_servant.active, false) = false THEN
    RAISE EXCEPTION 'Both servants must still be active';
  END IF;

  PERFORM public.gms_lock_assignment_conflict_keys(
    v_first.servant_id, v_service_date, v_second.servant_id, v_service_date
  );
  PERFORM public.gms_lock_availability_servants(v_first.servant_id, v_second.servant_id);

  IF NOT EXISTS (
    SELECT 1 FROM public.servant_location_roles lr
    WHERE lr.servant_id = v_second.servant_id
      AND lr.location_id = v_first_schedule.location_id
      AND lr.role = v_first.role
  ) OR NOT EXISTS (
    SELECT 1 FROM public.servant_location_roles lr
    WHERE lr.servant_id = v_first.servant_id
      AND lr.location_id = v_second_schedule.location_id
      AND lr.role = v_second.role
  ) THEN
    RAISE EXCEPTION 'The swap would assign at least one servant to a role they are not qualified for at the destination church';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.assignments a JOIN public.schedules s ON s.id = a.schedule_id
    WHERE a.servant_id = v_first.servant_id
      AND s.service_date = v_service_date
      AND s.location_id <> v_second_schedule.location_id
      AND a.id NOT IN (v_first.id, v_second.id)
  ) OR EXISTS (
    SELECT 1 FROM public.assignments a JOIN public.schedules s ON s.id = a.schedule_id
    WHERE a.servant_id = v_second.servant_id
      AND s.service_date = v_service_date
      AND s.location_id <> v_first_schedule.location_id
      AND a.id NOT IN (v_first.id, v_second.id)
  ) THEN
    RAISE EXCEPTION 'The swap would leave a servant assigned at more than one church on the same day';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.assignments a
    WHERE a.schedule_id = v_first_schedule.id
      AND a.servant_id = v_second.servant_id
      AND a.id <> v_first.id
  ) OR EXISTS (
    SELECT 1 FROM public.assignments a
    WHERE a.schedule_id = v_second_schedule.id
      AND a.servant_id = v_first.servant_id
      AND a.id <> v_second.id
  ) THEN
    RAISE EXCEPTION 'The swap would duplicate a servant within a service';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.assignments a JOIN public.schedules s ON s.id = a.schedule_id
    WHERE a.servant_id IN (v_first.servant_id, v_second.servant_id)
      AND s.service_date IN (v_service_date - 1, v_service_date + 1)
      AND a.id NOT IN (v_first.id, v_second.id)
  ) THEN
    RAISE EXCEPTION 'The swap would violate the no-consecutive-days serving rule';
  END IF;

  SELECT count(DISTINCT a.schedule_id) INTO v_other_days
  FROM public.assignments a
  JOIN public.schedules s ON s.id = a.schedule_id
  WHERE a.servant_id = v_first.servant_id
    AND s.service_date = v_service_date
    AND a.id NOT IN (v_first.id, v_second.id);

  IF v_other_days + 1 > 4 THEN
    RAISE EXCEPTION 'The swap would exceed the maximum of four services in one day for the first servant';
  END IF;

  SELECT count(DISTINCT a.schedule_id) INTO v_other_days
  FROM public.assignments a
  JOIN public.schedules s ON s.id = a.schedule_id
  WHERE a.servant_id = v_second.servant_id
    AND s.service_date = v_service_date
    AND a.id NOT IN (v_first.id, v_second.id);

  IF v_other_days + 1 > 4 THEN
    RAISE EXCEPTION 'The swap would exceed the maximum of four services in one day for the second servant';
  END IF;

  INSERT INTO gms_internal.assignment_operation_context
    (transaction_id, allow_same_day_swap)
  VALUES (txid_current(), true)
  ON CONFLICT (transaction_id) DO UPDATE
    SET allow_same_day_swap = true;

  UPDATE public.assignments a
     SET servant_id = CASE
       WHEN a.id = v_first.id THEN v_second.servant_id
       WHEN a.id = v_second.id THEN v_first.servant_id
       ELSE a.servant_id
     END,
     confirmation_status = 'pending'
   WHERE a.id IN (v_first.id, v_second.id);

  DELETE FROM gms_internal.assignment_operation_context
  WHERE transaction_id = txid_current();

  INSERT INTO public.serving_notifications
    (recipient_user_id, title, body, notification_type, schedule_id, is_read, event_key)
  SELECT
    sv.auth_user_id,
    'Your serving assignment was swapped',
    'An administrator swapped your assignment at ' || l.name || ' for ' ||
      s.service_name || ' on ' || s.service_date ||
      '. Please review your updated assignment in the GMS schedule.',
    'same_day_assignment_swapped',
    s.id,
    false,
    'same-day-swap:' || a.id::text || ':' || pg_catalog.txid_current()::text
  FROM public.assignments a
  JOIN public.schedules s ON s.id = a.schedule_id
  JOIN public.locations l ON l.id = s.location_id
  JOIN public.servants sv ON sv.id = a.servant_id
  WHERE a.id IN (v_first.id, v_second.id)
    AND sv.auth_user_id IS NOT NULL
  ON CONFLICT (event_key) WHERE event_key IS NOT NULL DO NOTHING;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_swap_same_day_assignments(uuid, uuid)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.admin_swap_same_day_assignments(uuid, uuid)
  TO authenticated;

COMMENT ON FUNCTION public.admin_swap_same_day_assignments(uuid, uuid) IS
  'Admin-only atomic same-day swap between two churches. Revalidates active status, church-role qualifications, same-day church exclusivity, no-consecutive-day, four-services-per-day, request state and database assignment guards.';


-- A date-specific "available" submission overrides a matching recurring
-- unavailable rule for this date only. Explicit unavailable submissions,
-- serving eligibility, qualifications, cross-church exclusivity and all other
-- assignment integrity triggers remain hard constraints.
CREATE OR REPLACE FUNCTION public.gms_guard_assignment_preferences()
RETURNS trigger
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  sc public.schedules%rowtype;
  v_old_servant_id uuid;
  v_date_explicitly_available boolean;
BEGIN
  IF NEW.servant_id IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' THEN v_old_servant_id := OLD.servant_id; END IF;

  PERFORM public.gms_lock_availability_servants(v_old_servant_id, NEW.servant_id);

  SELECT * INTO sc FROM public.schedules WHERE id = NEW.schedule_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Schedule not found for assignment'; END IF;

  IF EXISTS (
    SELECT 1 FROM public.servant_availability av
    WHERE av.servant_id = NEW.servant_id
      AND av.service_date = sc.service_date
      AND av.status = 'unavailable'
  ) THEN
    RAISE EXCEPTION 'Serving availability rule: this servant is marked unavailable on %.', sc.service_date
      USING ERRCODE = '23514';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.servant_availability av
    WHERE av.servant_id = NEW.servant_id
      AND av.service_date = sc.service_date
      AND av.status = 'available'
  ) INTO v_date_explicitly_available;

  IF NOT v_date_explicitly_available AND EXISTS (
    SELECT 1 FROM public.servant_availability_rules r
    WHERE r.servant_id = NEW.servant_id
      AND r.status = 'unavailable'
      AND r.effective_from <= sc.service_date
      AND (r.effective_until IS NULL OR r.effective_until >= sc.service_date)
      AND public.gms_availability_rule_matches(r.pattern, sc.service_date, r.weekday, r.ordinal)
  ) THEN
    RAISE EXCEPTION 'Recurring availability rule: this servant is marked unavailable on %.', sc.service_date
      USING ERRCODE = '23514';
  END IF;

  IF NOT public.gms_servant_matches_preferences(
    NEW.servant_id, sc.service_date, sc.location_id, sc.service_name, sc.start_time, sc.end_time
  ) THEN
    RAISE EXCEPTION 'Serving eligibility rule: this servant is restricted from this service date, time window, church or service.';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.gms_guard_assignment_preferences()
  FROM PUBLIC, anon, authenticated, service_role;

COMMENT ON FUNCTION public.gms_guard_assignment_preferences() IS
  'Explicit unavailable dates remain blocking. An explicit available submission overrides a matching recurring unavailable rule for that date only; serving eligibility and all other assignment guards still apply.';

COMMIT;
