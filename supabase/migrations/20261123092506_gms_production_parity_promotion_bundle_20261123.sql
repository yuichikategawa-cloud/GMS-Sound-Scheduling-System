-- Consolidated Production parity promotion bundle.
-- Captured from verified Staging function definitions on 2026-11-23.
-- This migration preserves existing data and D-1 cron; it does not touch push polling or Edge Functions.
BEGIN;
DO $preflight$ BEGIN
 IF to_regprocedure('public.is_admin()') IS NULL OR to_regprocedure('public.gms_lock_assignment_conflict_keys(uuid,date,uuid,date)') IS NULL OR to_regprocedure('public.gms_lock_availability_servants(uuid,uuid)') IS NULL THEN RAISE EXCEPTION 'Required GMS scheduling prerequisites are missing; refusing partial promotion'; END IF;
 IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname='gms-auto-confirm-d1' AND schedule='0 17 * * *' AND command ILIKE '%auto_confirm_d1_assignments%' AND active=true) THEN RAISE EXCEPTION 'Expected active D-1 cron at 0 17 * * * is missing; migration will not alter cron state'; END IF;
 IF EXISTS (SELECT 1 FROM cron.job WHERE jobname='gms-auto-confirm-h7' AND active=true) THEN RAISE EXCEPTION 'Active H-7 cron detected; resolve policy conflict before promotion'; END IF;
END; $preflight$;
ALTER TABLE public.schedules ADD COLUMN IF NOT EXISTS is_special boolean NOT NULL DEFAULT false;
UPDATE public.schedules SET is_special=false WHERE is_special IS NULL;
ALTER TABLE public.schedules ALTER COLUMN is_special SET DEFAULT false;
ALTER TABLE public.schedules ALTER COLUMN is_special SET NOT NULL;
COMMENT ON COLUMN public.schedules.is_special IS 'Marks a one-off or special service that does not require a recurring weekend template.';
ALTER TABLE public.servant_serving_preferences ADD COLUMN IF NOT EXISTS specific_service_date date;
ALTER TABLE public.servant_serving_preferences DROP CONSTRAINT IF EXISTS servant_serving_preferences_rule_type_check;
ALTER TABLE public.servant_serving_preferences ADD CONSTRAINT servant_serving_preferences_rule_type_check CHECK (rule_type = ANY (ARRAY['allowed_time_window'::text,'allowed_service_scope'::text,'allowed_specific_service_date'::text]));
ALTER TABLE public.servant_serving_preferences DROP CONSTRAINT IF EXISTS serving_pref_specific_date_rule;
ALTER TABLE public.servant_serving_preferences ADD CONSTRAINT serving_pref_specific_date_rule CHECK ((rule_type='allowed_specific_service_date' AND specific_service_date IS NOT NULL AND location_id IS NOT NULL AND cardinality(service_names)>0 AND cardinality(days_of_week)=0 AND start_time IS NULL AND end_time IS NULL) OR (rule_type<>'allowed_specific_service_date' AND specific_service_date IS NULL));
CREATE SCHEMA IF NOT EXISTS gms_internal AUTHORIZATION postgres;
ALTER SCHEMA gms_internal OWNER TO postgres;
REVOKE ALL ON SCHEMA gms_internal FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE IF NOT EXISTS gms_internal.assignment_operation_context (transaction_id bigint PRIMARY KEY,allow_same_day_swap boolean NOT NULL DEFAULT false,allow_d1_confirmation boolean NOT NULL DEFAULT false);
ALTER TABLE gms_internal.assignment_operation_context OWNER TO postgres;
ALTER TABLE gms_internal.assignment_operation_context ENABLE ROW LEVEL SECURITY;
ALTER TABLE gms_internal.assignment_operation_context ADD COLUMN IF NOT EXISTS allow_same_day_swap boolean NOT NULL DEFAULT false;
ALTER TABLE gms_internal.assignment_operation_context ADD COLUMN IF NOT EXISTS allow_d1_confirmation boolean NOT NULL DEFAULT false;
REVOKE ALL ON TABLE gms_internal.assignment_operation_context FROM PUBLIC,anon,authenticated,service_role;

-- Verified final Staging definition: gms_servant_has_specific_date_service_allowance(uuid,date,uuid,text)
CREATE OR REPLACE FUNCTION public.gms_servant_has_specific_date_service_allowance(p_servant_id uuid, p_service_date date, p_location_id uuid, p_service_name text)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.servant_serving_preferences r
    WHERE r.servant_id = p_servant_id
      AND r.active = true
      AND r.rule_type = 'allowed_specific_service_date'
      AND r.specific_service_date = p_service_date
      AND r.location_id = p_location_id
      AND p_service_name = ANY(r.service_names)
  );
$function$;
ALTER FUNCTION public.gms_servant_has_specific_date_service_allowance(uuid,date,uuid,text) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.gms_servant_has_specific_date_service_allowance(uuid,date,uuid,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.gms_servant_has_specific_date_service_allowance(uuid,date,uuid,text) TO postgres;

-- Verified final Staging definition: gms_availability_rule_matches(servant_availability_rules,date)
CREATE OR REPLACE FUNCTION public.gms_availability_rule_matches(p_rule servant_availability_rules, p_service_date date)
 RETURNS boolean
 LANGUAGE sql
 STABLE PARALLEL SAFE
 SET search_path TO 'pg_catalog'
AS $function$
  SELECT CASE
    -- A date-specific Available entry cancels only this recurring rule's
    -- unavailability for the matching servant/date. Explicit dated
    -- Unavailable is still enforced independently by the assignment guards.
    WHEN EXISTS (
      SELECT 1
      FROM public.servant_availability av
      WHERE av.servant_id = (p_rule).servant_id
        AND av.service_date = p_service_date
        AND av.status = 'available'
    ) THEN false
    ELSE CASE (p_rule).pattern
      WHEN 'weekday' THEN
        extract(dow FROM p_service_date) BETWEEN 1 AND 5
      WHEN 'saturday' THEN
        extract(dow FROM p_service_date) = 6
      WHEN 'sunday' THEN
        extract(dow FROM p_service_date) = 0
      WHEN 'second_week' THEN
        extract(day FROM p_service_date) BETWEEN 8 AND 14
      WHEN 'month_edges' THEN
        extract(day FROM p_service_date) <= 3
        OR extract(day FROM p_service_date) >
           extract(day FROM (
             date_trunc('month', p_service_date) + interval '1 month - 1 day'
           )) - 3
      WHEN 'nth_weekday' THEN
        extract(dow FROM p_service_date) = (p_rule).weekday
        AND CASE
          WHEN (p_rule).ordinal = 5 THEN
            extract(day FROM p_service_date)::integer + 7 >
            extract(day FROM (
              date_trunc('month', p_service_date) + interval '1 month - 1 day'
            ))::integer
          ELSE
            ceil(extract(day FROM p_service_date) / 7.0)::integer = (p_rule).ordinal
        END
      WHEN 'custom_weekly' THEN
        (p_rule).effective_from IS NOT NULL
        AND p_service_date >= (p_rule).effective_from
        AND COALESCE((p_rule).interval_weeks, 0) BETWEEN 1 AND 52
        AND extract(dow FROM p_service_date)::smallint =
            ANY(COALESCE((p_rule).weekdays, '{}'::smallint[]))
        AND (
          ((p_service_date - date_trunc('week', (p_rule).effective_from)::date) / 7)
          % (p_rule).interval_weeks::integer
        ) = 0
      ELSE false
    END
  END;
$function$;
ALTER FUNCTION public.gms_availability_rule_matches(servant_availability_rules,date) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.gms_availability_rule_matches(servant_availability_rules,date) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.gms_availability_rule_matches(servant_availability_rules,date) TO postgres;


-- Verified final Staging definition: gms_servant_matches_preferences(uuid,date,uuid,text,time without time zone,time without time zone)
CREATE OR REPLACE FUNCTION public.gms_servant_matches_preferences(p_servant_id uuid, p_service_date date, p_location_id uuid, p_service_name text, p_start_time time without time zone, p_end_time time without time zone)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_count integer;
  v_dow integer;
BEGIN
  v_dow := extract(dow FROM p_service_date)::integer;

  SELECT count(*) INTO v_count
  FROM public.servant_serving_preferences
  WHERE servant_id = p_servant_id AND active AND rule_type = 'allowed_time_window'
    AND (effective_from IS NULL OR effective_from <= p_service_date)
    AND (effective_until IS NULL OR effective_until >= p_service_date);

  IF v_count > 0 AND NOT EXISTS (
    SELECT 1 FROM public.servant_serving_preferences r
    WHERE r.servant_id = p_servant_id AND r.active AND r.rule_type = 'allowed_time_window'
      AND (r.effective_from IS NULL OR r.effective_from <= p_service_date)
      AND (r.effective_until IS NULL OR r.effective_until >= p_service_date)
      AND (cardinality(r.days_of_week) = 0 OR v_dow = ANY(r.days_of_week))
      AND p_start_time >= r.start_time AND p_end_time <= r.end_time
  ) THEN RETURN false; END IF;

  -- An exact-date allow-list applies only to its matching church/service scope.
  SELECT count(*) INTO v_count
  FROM public.servant_serving_preferences r
  WHERE r.servant_id = p_servant_id AND r.active
    AND r.rule_type = 'allowed_specific_service_date'
    AND r.location_id = p_location_id AND p_service_name = ANY(r.service_names);

  IF v_count > 0 THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.servant_serving_preferences r
      WHERE r.servant_id = p_servant_id AND r.active
        AND r.rule_type = 'allowed_specific_service_date'
        AND r.location_id = p_location_id AND p_service_name = ANY(r.service_names)
        AND r.specific_service_date = p_service_date
    ) THEN RETURN false; END IF;
  ELSE
    SELECT count(*) INTO v_count
    FROM public.servant_serving_preferences
    WHERE servant_id = p_servant_id AND active AND rule_type = 'allowed_service_scope'
      AND (effective_from IS NULL OR effective_from <= p_service_date)
      AND (effective_until IS NULL OR effective_until >= p_service_date);

    IF v_count > 0 AND NOT EXISTS (
      SELECT 1 FROM public.servant_serving_preferences r
      WHERE r.servant_id = p_servant_id AND r.active AND r.rule_type = 'allowed_service_scope'
        AND (r.effective_from IS NULL OR r.effective_from <= p_service_date)
        AND (r.effective_until IS NULL OR r.effective_until >= p_service_date)
        AND r.location_id = p_location_id AND p_service_name = ANY(r.service_names)
    ) THEN RETURN false; END IF;
  END IF;
  RETURN true;
END;
$function$;
ALTER FUNCTION public.gms_servant_matches_preferences(uuid,date,uuid,text,time without time zone,time without time zone) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.gms_servant_matches_preferences(uuid,date,uuid,text,time without time zone,time without time zone) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.gms_servant_matches_preferences(uuid,date,uuid,text,time without time zone,time without time zone) TO postgres;

-- Verified final Staging definition: gms_guard_assignment_preferences()
CREATE OR REPLACE FUNCTION public.gms_guard_assignment_preferences()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  sc public.schedules%rowtype;
  v_old_servant_id uuid;
  v_date_explicitly_available boolean := false;
BEGIN
  IF NEW.servant_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    v_old_servant_id := OLD.servant_id;
  END IF;

  PERFORM public.gms_lock_availability_servants(
    v_old_servant_id,
    NEW.servant_id
  );

  SELECT *
    INTO sc
  FROM public.schedules
  WHERE id = NEW.schedule_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Schedule not found for assignment';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.servant_availability av
    WHERE av.servant_id = NEW.servant_id
      AND av.service_date = sc.service_date
      AND av.status = 'unavailable'
  ) THEN
    RAISE EXCEPTION
      'Serving availability rule: this servant is explicitly marked unavailable on %.',
      sc.service_date
      USING ERRCODE = '23514';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.servant_availability av
    WHERE av.servant_id = NEW.servant_id
      AND av.service_date = sc.service_date
      AND av.status = 'available'
  )
  INTO v_date_explicitly_available;

  IF NOT v_date_explicitly_available AND EXISTS (
    SELECT 1
    FROM public.servant_availability_rules r
    WHERE r.servant_id = NEW.servant_id
      AND r.status = 'unavailable'
      AND r.effective_from <= sc.service_date
      AND (r.effective_until IS NULL OR r.effective_until >= sc.service_date)
      AND public.gms_availability_rule_matches(r, sc.service_date)
      AND NOT public.gms_servant_has_specific_date_service_allowance(NEW.servant_id, sc.service_date, sc.location_id, sc.service_name)
  ) THEN
    RAISE EXCEPTION
      'Recurring availability rule: this servant is marked unavailable on %.',
      sc.service_date
      USING ERRCODE = '23514';
  END IF;

  IF NOT public.gms_servant_matches_preferences(
    NEW.servant_id,
    sc.service_date,
    sc.location_id,
    sc.service_name,
    sc.start_time,
    sc.end_time
  ) THEN
    RAISE EXCEPTION
      'Serving eligibility rule: this servant is restricted from this service date, time window, church or service.';
  END IF;

  RETURN NEW;
END;
$function$;
ALTER FUNCTION public.gms_guard_assignment_preferences() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.gms_guard_assignment_preferences() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.gms_guard_assignment_preferences() TO postgres;

-- Verified final Staging definition: guard_servant_assignment_update()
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
ALTER FUNCTION public.guard_servant_assignment_update() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.guard_servant_assignment_update() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.guard_servant_assignment_update() TO postgres;
GRANT EXECUTE ON FUNCTION public.guard_servant_assignment_update() TO service_role;

-- Verified final Staging definition: admin_swap_same_day_assignments(uuid,uuid)
CREATE OR REPLACE FUNCTION public.admin_swap_same_day_assignments(p_first_assignment_id uuid, p_second_assignment_id uuid)
 RETURNS void
 LANGUAGE plpgsql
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
  v_first_servant_id uuid;
  v_second_servant_id uuid;
  v_first_servant public.servants%rowtype;
  v_second_servant public.servants%rowtype;
  v_service_date date;
  v_first_location_id uuid;
  v_second_location_id uuid;
  v_first_service_count integer;
  v_second_service_count integer;
  v_first_location_count integer;
  v_second_location_count integer;
  v_first_assignment_count integer;
  v_second_assignment_count integer;
  v_notice record;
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

  SELECT * INTO v_first
  FROM public.assignments
  WHERE id = p_first_assignment_id;

  SELECT * INTO v_second
  FROM public.assignments
  WHERE id = p_second_assignment_id;

  IF v_first.id IS NULL OR v_second.id IS NULL
     OR v_first.servant_id IS NULL OR v_second.servant_id IS NULL
     OR v_first.servant_id = v_second.servant_id THEN
    RAISE EXCEPTION 'Both selected roles must have different assigned servants';
  END IF;

  v_first_schedule_id := v_first.schedule_id;
  v_second_schedule_id := v_second.schedule_id;
  v_first_servant_id := v_first.servant_id;
  v_second_servant_id := v_second.servant_id;

  SELECT * INTO v_first_schedule
  FROM public.schedules
  WHERE id = v_first_schedule_id;

  SELECT * INTO v_second_schedule
  FROM public.schedules
  WHERE id = v_second_schedule_id;

  IF v_first_schedule.id IS NULL OR v_second_schedule.id IS NULL
     OR v_first_schedule.service_date <> v_second_schedule.service_date
     OR v_first_schedule.location_id = v_second_schedule.location_id THEN
    RAISE EXCEPTION 'Choose seed assignments from two different churches on the same service date';
  END IF;

  v_service_date := v_first_schedule.service_date;

  -- Serialize every write affecting either servant/date, then lock all
  -- associated schedules and assignments in stable order before re-reading.
  PERFORM public.gms_lock_assignment_conflict_keys(
    v_first_servant_id, v_service_date, v_second_servant_id, v_service_date
  );
  PERFORM public.gms_lock_availability_servants(
    v_first_servant_id, v_second_servant_id
  );

  PERFORM s.id
  FROM public.schedules s
  WHERE s.id IN (v_first_schedule_id, v_second_schedule_id)
     OR (
       s.service_date = v_service_date
       AND EXISTS (
         SELECT 1
         FROM public.assignments a
         WHERE a.schedule_id = s.id
           AND a.servant_id IN (v_first_servant_id, v_second_servant_id)
       )
     )
  ORDER BY s.id
  FOR UPDATE OF s;

  PERFORM a.id
  FROM public.assignments a
  JOIN public.schedules s ON s.id = a.schedule_id
  WHERE a.id IN (p_first_assignment_id, p_second_assignment_id)
     OR (
       s.service_date = v_service_date
       AND a.servant_id IN (v_first_servant_id, v_second_servant_id)
     )
  ORDER BY a.id
  FOR UPDATE OF a;

  SELECT * INTO v_first
  FROM public.assignments
  WHERE id = p_first_assignment_id;

  SELECT * INTO v_second
  FROM public.assignments
  WHERE id = p_second_assignment_id;

  IF v_first.id IS NULL OR v_second.id IS NULL
     OR v_first.servant_id IS DISTINCT FROM v_first_servant_id
     OR v_second.servant_id IS DISTINCT FROM v_second_servant_id
     OR v_first.schedule_id IS DISTINCT FROM v_first_schedule_id
     OR v_second.schedule_id IS DISTINCT FROM v_second_schedule_id THEN
    RAISE EXCEPTION 'A selected assignment changed while preparing the swap. Refresh and try again.'
      USING ERRCODE = '40001';
  END IF;

  SELECT * INTO v_first_schedule
  FROM public.schedules
  WHERE id = v_first_schedule_id;

  SELECT * INTO v_second_schedule
  FROM public.schedules
  WHERE id = v_second_schedule_id;

  IF v_first_schedule.service_date IS DISTINCT FROM v_service_date
     OR v_second_schedule.service_date IS DISTINCT FROM v_service_date
     OR v_first_schedule.location_id = v_second_schedule.location_id
     OR v_first_schedule.status <> 'published'
     OR v_second_schedule.status <> 'published'
     OR (v_service_date + v_first_schedule.start_time) AT TIME ZONE 'Asia/Jakarta' <= pg_catalog.now()
     OR (v_service_date + v_second_schedule.start_time) AT TIME ZONE 'Asia/Jakarta' <= pg_catalog.now() THEN
    RAISE EXCEPTION 'Both seed services must still be published and in the future';
  END IF;

  SELECT count(DISTINCT s.location_id), count(DISTINCT s.id), count(*)
    INTO v_first_location_count, v_first_service_count, v_first_assignment_count
  FROM public.assignments a
  JOIN public.schedules s ON s.id = a.schedule_id
  WHERE a.servant_id = v_first.servant_id
    AND s.service_date = v_service_date;

  SELECT s.location_id INTO v_first_location_id
  FROM public.assignments a
  JOIN public.schedules s ON s.id = a.schedule_id
  WHERE a.servant_id = v_first.servant_id
    AND s.service_date = v_service_date
  ORDER BY s.location_id
  LIMIT 1;

  SELECT count(DISTINCT s.location_id), count(DISTINCT s.id), count(*)
    INTO v_second_location_count, v_second_service_count, v_second_assignment_count
  FROM public.assignments a
  JOIN public.schedules s ON s.id = a.schedule_id
  WHERE a.servant_id = v_second.servant_id
    AND s.service_date = v_service_date;

  SELECT s.location_id INTO v_second_location_id
  FROM public.assignments a
  JOIN public.schedules s ON s.id = a.schedule_id
  WHERE a.servant_id = v_second.servant_id
    AND s.service_date = v_service_date
  ORDER BY s.location_id
  LIMIT 1;

  -- The two servants must each have a complete block at exactly one church.
  -- The row count must equal the service count, preventing duplicate roles
  -- for the same person within a single service.
  IF v_first_location_count <> 1
     OR v_second_location_count <> 1
     OR v_first_service_count < 1
     OR v_second_service_count < 1
     OR v_first_service_count > 4
     OR v_second_service_count > 4
     OR v_first_service_count <> v_first_assignment_count
     OR v_second_service_count <> v_second_assignment_count
     OR v_first_location_id IS DISTINCT FROM v_first_schedule.location_id
     OR v_second_location_id IS DISTINCT FROM v_second_schedule.location_id
     OR v_first_location_id = v_second_location_id THEN
    RAISE EXCEPTION 'A complete swap requires each servant to have one non-overlapping block of at most four services at a different church';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.assignments a
    JOIN public.schedules s ON s.id = a.schedule_id
    WHERE a.servant_id IN (v_first_servant_id, v_second_servant_id)
      AND s.service_date = v_service_date
      AND (s.status <> 'published'
        OR (s.service_date + s.start_time) AT TIME ZONE 'Asia/Jakarta' <= pg_catalog.now())
  ) THEN
    RAISE EXCEPTION 'Every service in both assignment blocks must still be published and in the future';
  END IF;

  -- No pending swap/replacement request may touch any assignment or service
  -- in either complete block.
  IF EXISTS (
    SELECT 1
    FROM public.serving_requests r
    WHERE r.status = 'pending'
      AND (
        r.assignment_id IN (
          SELECT a.id FROM public.assignments a
          JOIN public.schedules s ON s.id = a.schedule_id
          WHERE a.servant_id IN (v_first_servant_id, v_second_servant_id)
            AND s.service_date = v_service_date
        )
        OR r.target_assignment_id IN (
          SELECT a.id FROM public.assignments a
          JOIN public.schedules s ON s.id = a.schedule_id
          WHERE a.servant_id IN (v_first_servant_id, v_second_servant_id)
            AND s.service_date = v_service_date
        )
        OR r.schedule_id IN (
          SELECT s.id FROM public.schedules s
          WHERE s.service_date = v_service_date
            AND EXISTS (
              SELECT 1 FROM public.assignments a
              WHERE a.schedule_id = s.id
                AND a.servant_id IN (v_first_servant_id, v_second_servant_id)
            )
        )
        OR r.target_schedule_id IN (
          SELECT s.id FROM public.schedules s
          WHERE s.service_date = v_service_date
            AND EXISTS (
              SELECT 1 FROM public.assignments a
              WHERE a.schedule_id = s.id
                AND a.servant_id IN (v_first_servant_id, v_second_servant_id)
            )
        )
      )
  ) THEN
    RAISE EXCEPTION 'A pending swap or replacement request already exists for a service in one of these assignment blocks. Resolve it first.';
  END IF;

  SELECT * INTO v_first_servant
  FROM public.servants
  WHERE id = v_first_servant_id;

  SELECT * INTO v_second_servant
  FROM public.servants
  WHERE id = v_second_servant_id;

  IF coalesce(v_first_servant.active, false) = false
     OR coalesce(v_second_servant.active, false) = false THEN
    RAISE EXCEPTION 'Both servants must still be active';
  END IF;

  -- Each incoming servant must be qualified for every role in the other
  -- servant's complete block, at that service's destination church.
  IF EXISTS (
    SELECT 1
    FROM public.assignments a
    JOIN public.schedules s ON s.id = a.schedule_id
    WHERE a.servant_id = v_first_servant_id
      AND s.service_date = v_service_date
      AND NOT EXISTS (
        SELECT 1 FROM public.servant_location_roles lr
        WHERE lr.servant_id = v_second_servant_id
          AND lr.location_id = s.location_id
          AND lr.role = a.role
      )
  ) OR EXISTS (
    SELECT 1
    FROM public.assignments a
    JOIN public.schedules s ON s.id = a.schedule_id
    WHERE a.servant_id = v_second_servant_id
      AND s.service_date = v_service_date
      AND NOT EXISTS (
        SELECT 1 FROM public.servant_location_roles lr
        WHERE lr.servant_id = v_first_servant_id
          AND lr.location_id = s.location_id
          AND lr.role = a.role
      )
  ) THEN
    RAISE EXCEPTION 'The complete swap would assign a servant to a role they are not qualified for at the destination church';
  END IF;

  -- Explicit unavailability is always a hard block. A date-specific Available
  -- row suppresses only the recurring Unavailable check for that same date.
  IF EXISTS (
    SELECT 1
    FROM public.servant_availability av
    WHERE av.servant_id IN (v_first_servant_id, v_second_servant_id)
      AND av.service_date = v_service_date
      AND av.status = 'unavailable'
  ) THEN
    RAISE EXCEPTION 'The swap is blocked because one of the servants is explicitly unavailable on %', v_service_date;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.assignments target_assignment
    JOIN public.schedules target_service ON target_service.id = target_assignment.schedule_id
    WHERE target_assignment.servant_id = v_first_servant_id
      AND target_service.service_date = v_service_date
      AND NOT EXISTS (
        SELECT 1 FROM public.servant_availability av
        WHERE av.servant_id = v_second_servant_id
          AND av.service_date = v_service_date
          AND av.status = 'available'
      )
      AND EXISTS (
        SELECT 1 FROM public.servant_availability_rules r
        WHERE r.servant_id = v_second_servant_id
          AND r.status = 'unavailable'
          AND r.effective_from <= v_service_date
          AND (r.effective_until IS NULL OR r.effective_until >= v_service_date)
          AND public.gms_availability_rule_matches(r, v_service_date)
      )
      AND NOT public.gms_servant_has_specific_date_service_allowance(
        v_second_servant_id, target_service.service_date,
        target_service.location_id, target_service.service_name
      )
  ) OR EXISTS (
    SELECT 1
    FROM public.assignments target_assignment
    JOIN public.schedules target_service ON target_service.id = target_assignment.schedule_id
    WHERE target_assignment.servant_id = v_second_servant_id
      AND target_service.service_date = v_service_date
      AND NOT EXISTS (
        SELECT 1 FROM public.servant_availability av
        WHERE av.servant_id = v_first_servant_id
          AND av.service_date = v_service_date
          AND av.status = 'available'
      )
      AND EXISTS (
        SELECT 1 FROM public.servant_availability_rules r
        WHERE r.servant_id = v_first_servant_id
          AND r.status = 'unavailable'
          AND r.effective_from <= v_service_date
          AND (r.effective_until IS NULL OR r.effective_until >= v_service_date)
          AND public.gms_availability_rule_matches(r, v_service_date)
      )
      AND NOT public.gms_servant_has_specific_date_service_allowance(
        v_first_servant_id, target_service.service_date,
        target_service.location_id, target_service.service_name
      )
  ) THEN
    RAISE EXCEPTION 'The swap is blocked by a recurring unavailability restriction on %', v_service_date;
  END IF;

  -- Church/service/time eligibility is checked separately for every incoming
  -- role, before the trigger repeats the same guard during the UPDATE.
  IF EXISTS (
    SELECT 1
    FROM public.assignments a
    JOIN public.schedules s ON s.id = a.schedule_id
    WHERE a.servant_id = v_first_servant_id
      AND s.service_date = v_service_date
      AND NOT public.gms_servant_matches_preferences(
        v_second_servant_id, s.service_date, s.location_id,
        s.service_name, s.start_time, s.end_time
      )
  ) OR EXISTS (
    SELECT 1
    FROM public.assignments a
    JOIN public.schedules s ON s.id = a.schedule_id
    WHERE a.servant_id = v_second_servant_id
      AND s.service_date = v_service_date
      AND NOT public.gms_servant_matches_preferences(
        v_first_servant_id, s.service_date, s.location_id,
        s.service_name, s.start_time, s.end_time
      )
  ) THEN
    RAISE EXCEPTION 'The complete swap violates a servant church, service or time eligibility rule';
  END IF;

  -- Neither servant may have another assignment on the preceding/following
  -- calendar day, regardless of church or publication state.
  IF EXISTS (
    SELECT 1
    FROM public.assignments a
    JOIN public.schedules s ON s.id = a.schedule_id
    WHERE a.servant_id IN (v_first_servant_id, v_second_servant_id)
      AND s.service_date IN (v_service_date - 1, v_service_date + 1)
  ) THEN
    RAISE EXCEPTION 'The complete swap would violate the no-consecutive-days serving rule';
  END IF;

  -- Check that the incoming groups do not contain overlapping services.
  IF EXISTS (
    SELECT 1
    FROM public.assignments a1
    JOIN public.schedules s1 ON s1.id = a1.schedule_id
    JOIN public.assignments a2
      ON a2.servant_id = a1.servant_id
     AND a2.id <> a1.id
    JOIN public.schedules s2 ON s2.id = a2.schedule_id
    WHERE a1.servant_id IN (v_first_servant_id, v_second_servant_id)
      AND s1.service_date = v_service_date
      AND s2.service_date = v_service_date
      AND s1.id < s2.id
      AND s1.start_time < s2.end_time
      AND s1.end_time > s2.start_time
  ) THEN
    RAISE EXCEPTION 'The complete swap would place a servant in overlapping services';
  END IF;

  -- Both servants' complete date blocks are exchanged in one statement.
  -- The transaction-scoped capability bypasses only the intermediate
  -- cross-church trigger; the availability/preference and other guards remain.
  INSERT INTO gms_internal.assignment_operation_context
    (transaction_id, allow_same_day_swap)
  VALUES (txid_current(), true)
  ON CONFLICT (transaction_id) DO UPDATE
    SET allow_same_day_swap = true;

  UPDATE public.assignments a
     SET servant_id = CASE
       WHEN a.servant_id = v_first_servant_id THEN v_second_servant_id
       WHEN a.servant_id = v_second_servant_id THEN v_first_servant_id
       ELSE a.servant_id
     END,
     confirmation_status = 'pending'
  FROM public.schedules s
  WHERE s.id = a.schedule_id
    AND s.service_date = v_service_date
    AND a.servant_id IN (v_first_servant_id, v_second_servant_id);

  DELETE FROM gms_internal.assignment_operation_context
  WHERE transaction_id = txid_current();

  -- One in-app notification per servant, anchored to the first updated
  -- service in their new church block to avoid a burst of per-service alerts.
  FOR v_notice IN
    SELECT sv.id AS servant_id, sv.auth_user_id, first_service.schedule_id
    FROM public.servants sv
    JOIN LATERAL (
      SELECT s.id AS schedule_id
      FROM public.assignments a
      JOIN public.schedules s ON s.id = a.schedule_id
      WHERE a.servant_id = sv.id
        AND s.service_date = v_service_date
      ORDER BY s.start_time, s.service_name
      LIMIT 1
    ) first_service ON true
    WHERE sv.id IN (v_first_servant_id, v_second_servant_id)
      AND sv.auth_user_id IS NOT NULL
  LOOP
    INSERT INTO public.serving_notifications
      (recipient_user_id, title, body, notification_type, schedule_id, is_read, event_key)
    VALUES (
      v_notice.auth_user_id,
      'Your serving assignments were swapped',
      'An administrator exchanged your complete serving block with another servant on ' ||
        v_service_date || '. Please review all your updated services in the GMS schedule.',
      'same_day_assignment_swapped',
      v_notice.schedule_id,
      false,
      'same-day-block-swap:' || v_notice.servant_id::text || ':' ||
        v_service_date::text || ':' || txid_current()::text
    )
    ON CONFLICT (event_key) WHERE event_key IS NOT NULL DO NOTHING;
  END LOOP;
END;
$function$;
ALTER FUNCTION public.admin_swap_same_day_assignments(uuid,uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.admin_swap_same_day_assignments(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.admin_swap_same_day_assignments(uuid,uuid) TO postgres;
GRANT EXECUTE ON FUNCTION public.admin_swap_same_day_assignments(uuid,uuid) TO authenticated;

-- Verified final Staging definition: admin_save_schedule_with_assignments(uuid,jsonb,jsonb)
CREATE OR REPLACE FUNCTION public.admin_save_schedule_with_assignments(p_schedule_id uuid, p_service jsonb, p_assignments jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_schedule_id uuid;
  v_existing public.schedules%rowtype;
  v_service_date date;
  v_location_id uuid;
  v_service_name text;
  v_is_special boolean := false;
  v_start_time time;
  v_end_time time;
  v_metadata_changed boolean := false;
  v_lock record;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can save schedules';
  END IF;

  IF p_service IS NULL OR jsonb_typeof(p_service) <> 'object' THEN
    RAISE EXCEPTION 'Schedule details must be supplied as an object';
  END IF;

  IF p_assignments IS NULL OR jsonb_typeof(p_assignments) <> 'array' THEN
    RAISE EXCEPTION 'Schedule assignments must be supplied as an array';
  END IF;

  IF jsonb_array_length(p_assignments) > 3 THEN
    RAISE EXCEPTION 'A schedule supports at most three role assignments';
  END IF;

  v_service_date := NULLIF(p_service->>'service_date', '')::date;
  v_location_id := NULLIF(p_service->>'location_id', '')::uuid;
  v_service_name := NULLIF(pg_catalog.btrim(p_service->>'service_name'), '');
  v_is_special := COALESCE(NULLIF(p_service->>'is_special', '')::boolean, false);
  v_start_time := NULLIF(p_service->>'start_time', '')::time;
  v_end_time := NULLIF(p_service->>'end_time', '')::time;

  IF v_service_date IS NULL
     OR v_location_id IS NULL
     OR v_service_name IS NULL
     OR v_start_time IS NULL
     OR v_end_time IS NULL THEN
    RAISE EXCEPTION 'Date, location, service name, start time and end time are required';
  END IF;

  IF v_start_time >= v_end_time THEN
    RAISE EXCEPTION 'The service end time must be later than its start time';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM jsonb_array_elements(p_assignments) AS x(entry)
    WHERE NULLIF(x.entry->>'role', '') IS NULL
       OR x.entry->>'role' NOT IN ('FOH', 'Monitor', 'Assistant')
       OR NULLIF(x.entry->>'servant_id', '') IS NULL
  ) THEN
    RAISE EXCEPTION 'Each assignment must contain a valid role and servant';
  END IF;

  IF EXISTS (
    SELECT x.entry->>'role'
    FROM jsonb_array_elements(p_assignments) AS x(entry)
    GROUP BY x.entry->>'role'
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'A role can be assigned only once in a service';
  END IF;

  IF EXISTS (
    SELECT x.entry->>'servant_id'
    FROM jsonb_array_elements(p_assignments) AS x(entry)
    GROUP BY x.entry->>'servant_id'
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'The same servant cannot fill more than one role in a service';
  END IF;

  CREATE TEMPORARY TABLE IF NOT EXISTS gms_schedule_assignment_stage (
    role text PRIMARY KEY,
    servant_id uuid NOT NULL
  ) ON COMMIT DROP;

  CREATE TEMPORARY TABLE IF NOT EXISTS gms_schedule_removed_assignment_ids (
    id uuid PRIMARY KEY
  ) ON COMMIT DROP;

  TRUNCATE TABLE pg_temp.gms_schedule_assignment_stage;
  TRUNCATE TABLE pg_temp.gms_schedule_removed_assignment_ids;

  INSERT INTO pg_temp.gms_schedule_assignment_stage(role, servant_id)
  SELECT x.entry->>'role', (x.entry->>'servant_id')::uuid
  FROM jsonb_array_elements(p_assignments) AS x(entry);

  IF p_schedule_id IS NOT NULL THEN
    SELECT *
      INTO v_existing
    FROM public.schedules
    WHERE id = p_schedule_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'The selected service no longer exists. Refresh and try again';
    END IF;

    v_metadata_changed :=
      v_existing.service_date IS DISTINCT FROM v_service_date
      OR v_existing.location_id IS DISTINCT FROM v_location_id
      OR v_existing.service_name IS DISTINCT FROM v_service_name
      OR v_existing.is_special IS DISTINCT FROM v_is_special
      OR v_existing.start_time IS DISTINCT FROM v_start_time
      OR v_existing.end_time IS DISTINCT FROM v_end_time;

    PERFORM a.id
    FROM public.assignments a
    WHERE a.schedule_id = p_schedule_id
    ORDER BY a.id
    FOR UPDATE;

    IF EXISTS (
      SELECT 1
      FROM public.serving_requests r
      WHERE r.status = 'pending'
        AND (r.schedule_id = p_schedule_id OR r.target_schedule_id = p_schedule_id)
    ) THEN
      RAISE EXCEPTION
        'Resolve pending replacement or swap requests for this service before editing it.';
    END IF;

    FOR v_lock IN
      SELECT DISTINCT scope.servant_id, scope.service_date
      FROM (
        SELECT a.servant_id, v_existing.service_date AS service_date
        FROM public.assignments a
        WHERE a.schedule_id = p_schedule_id
        UNION
        SELECT st.servant_id, v_service_date
        FROM pg_temp.gms_schedule_assignment_stage st
      ) AS scope
      ORDER BY scope.servant_id, scope.service_date
    LOOP
      PERFORM public.gms_lock_assignment_conflict_keys(
        NULL, NULL, v_lock.servant_id, v_lock.service_date
      );
    END LOOP;

    FOR v_lock IN
      SELECT DISTINCT scope.servant_id
      FROM (
        SELECT a.servant_id
        FROM public.assignments a
        WHERE a.schedule_id = p_schedule_id
        UNION
        SELECT st.servant_id
        FROM pg_temp.gms_schedule_assignment_stage st
      ) AS scope
      ORDER BY scope.servant_id
    LOOP
      PERFORM public.gms_lock_availability_servants(NULL, v_lock.servant_id);
    END LOOP;

    UPDATE public.schedules
       SET service_date = v_service_date,
           location_id = v_location_id,
           service_name = v_service_name,
           is_special = v_is_special,
           start_time = v_start_time,
           end_time = v_end_time,
           status = CASE WHEN status = 'published' THEN 'draft' ELSE status END,
           updated_at = now()
     WHERE id = p_schedule_id
     RETURNING id INTO v_schedule_id;
  ELSE
    INSERT INTO public.schedules(
      service_date, location_id, service_name, is_special, start_time, end_time, status
    )
    VALUES (
      v_service_date, v_location_id, v_service_name, v_is_special, v_start_time, v_end_time, 'draft'
    )
    RETURNING id INTO v_schedule_id;

    -- Conflict locks always precede availability locks throughout the app.
    FOR v_lock IN
      SELECT DISTINCT st.servant_id, v_service_date AS service_date
      FROM pg_temp.gms_schedule_assignment_stage st
      ORDER BY st.servant_id, service_date
    LOOP
      PERFORM public.gms_lock_assignment_conflict_keys(
        NULL, NULL, v_lock.servant_id, v_lock.service_date
      );
    END LOOP;

    FOR v_lock IN
      SELECT DISTINCT st.servant_id
      FROM pg_temp.gms_schedule_assignment_stage st
      ORDER BY st.servant_id
    LOOP
      PERFORM public.gms_lock_availability_servants(NULL, v_lock.servant_id);
    END LOOP;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_schedule_assignment_stage st
    LEFT JOIN public.servants sv ON sv.id = st.servant_id
    WHERE sv.id IS NULL OR sv.active IS DISTINCT FROM true
  ) THEN
    RAISE EXCEPTION 'A selected servant is inactive or no longer exists';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_schedule_assignment_stage st
    JOIN public.servant_availability av
      ON av.servant_id = st.servant_id
     AND av.service_date = v_service_date
     AND av.status = 'unavailable'
  ) THEN
    RAISE EXCEPTION 'A selected servant is marked unavailable on the service date';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_schedule_assignment_stage st
    JOIN public.servant_availability_rules r
      ON r.servant_id = st.servant_id
     AND r.status = 'unavailable'
     AND r.effective_from <= v_service_date
     AND (r.effective_until IS NULL OR r.effective_until >= v_service_date)
     AND public.gms_availability_rule_matches(r, v_service_date)
     AND NOT EXISTS (
       SELECT 1
       FROM public.servant_serving_preferences p
       WHERE p.servant_id = st.servant_id
         AND p.active
         AND p.rule_type = 'allowed_specific_service_date'
         AND p.specific_service_date = v_service_date
         AND p.location_id = v_location_id
         AND v_service_name = ANY(p.service_names)
     )
  ) THEN
    RAISE EXCEPTION 'A selected servant is unavailable under a recurring rule';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_schedule_assignment_stage st
    WHERE NOT public.gms_servant_matches_preferences(
      st.servant_id, v_service_date, v_location_id,
      v_service_name, v_start_time, v_end_time
    )
  ) THEN
    RAISE EXCEPTION 'A selected servant does not match their serving eligibility rules';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_schedule_assignment_stage st
    JOIN public.assignments a ON a.servant_id = st.servant_id
    JOIN public.schedules s ON s.id = a.schedule_id
    WHERE s.id <> v_schedule_id
      AND s.service_date = v_service_date
      AND s.location_id <> v_location_id
  ) THEN
    RAISE EXCEPTION
      'A selected servant is already assigned at another church location on the same date';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_schedule_assignment_stage st
    JOIN public.assignments a ON a.servant_id = st.servant_id
    JOIN public.schedules s ON s.id = a.schedule_id
    WHERE s.id <> v_schedule_id
      AND s.service_date = v_service_date
      AND s.location_id = v_location_id
      AND v_start_time < s.end_time
      AND v_end_time > s.start_time
  ) THEN
    RAISE EXCEPTION 'A selected servant has an overlapping service at this church';
  END IF;

  INSERT INTO pg_temp.gms_schedule_removed_assignment_ids(id)
  SELECT a.id
  FROM public.assignments a
  WHERE a.schedule_id = v_schedule_id
    AND NOT EXISTS (
      SELECT 1
      FROM pg_temp.gms_schedule_assignment_stage st
      WHERE st.role = a.role
        AND st.servant_id = a.servant_id
    );

  UPDATE public.serving_requests r
     SET target_assignment_id = NULL
   WHERE r.target_assignment_id IN (
     SELECT id FROM pg_temp.gms_schedule_removed_assignment_ids
   )
     AND r.status <> 'pending';

  -- If the service details changed, require servants to reconfirm the
  -- materially changed service while preserving their assignment IDs.
  IF v_metadata_changed THEN
    UPDATE public.assignments
       SET confirmation_status = 'pending'
     WHERE schedule_id = v_schedule_id
       AND confirmation_status IS DISTINCT FROM 'pending';
  END IF;

  DELETE FROM public.assignments a
  WHERE a.id IN (
    SELECT id FROM pg_temp.gms_schedule_removed_assignment_ids
  );

  INSERT INTO public.assignments(
    schedule_id, servant_id, role, confirmation_status
  )
  SELECT v_schedule_id, st.servant_id, st.role, 'pending'
  FROM pg_temp.gms_schedule_assignment_stage st
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.assignments existing
    WHERE existing.schedule_id = v_schedule_id
      AND existing.role = st.role
      AND existing.servant_id = st.servant_id
  )
  ORDER BY st.role;

  RETURN v_schedule_id;
END;
$function$;
ALTER FUNCTION public.admin_save_schedule_with_assignments(uuid,jsonb,jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.admin_save_schedule_with_assignments(uuid,jsonb,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.admin_save_schedule_with_assignments(uuid,jsonb,jsonb) TO postgres;
GRANT EXECUTE ON FUNCTION public.admin_save_schedule_with_assignments(uuid,jsonb,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_save_schedule_with_assignments(uuid,jsonb,jsonb) TO service_role;

-- Verified final Staging definition: admin_apply_monthly_schedule_plan(date,jsonb,jsonb,boolean)
CREATE OR REPLACE FUNCTION public.admin_apply_monthly_schedule_plan(p_month_start date, p_expected_state jsonb, p_plan jsonb, p_acknowledged_prefer_not boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_month_end date;
  v_expected_count integer;
  v_new_count integer;
  v_created_count integer := 0;
  v_plan_count integer := 0;
  v_inserted_count integer := 0;
  v_lock record;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can apply a monthly schedule plan';
  END IF;

  IF p_month_start IS NULL
     OR p_month_start <> pg_catalog.date_trunc('month', p_month_start)::date THEN
    RAISE EXCEPTION 'The monthly plan must start on the first day of a month';
  END IF;

  IF p_expected_state IS NULL OR pg_catalog.jsonb_typeof(p_expected_state) <> 'array' THEN
    RAISE EXCEPTION 'The expected monthly schedule snapshot must be an array';
  END IF;

  IF p_plan IS NULL OR pg_catalog.jsonb_typeof(p_plan) <> 'array' THEN
    RAISE EXCEPTION 'The proposed assignments must be an array';
  END IF;

  v_expected_count := pg_catalog.jsonb_array_length(p_expected_state);
  v_plan_count := pg_catalog.jsonb_array_length(p_plan);
  v_month_end := (p_month_start + INTERVAL '1 month')::date;

  IF v_expected_count < 1 OR v_expected_count > 500 THEN
    RAISE EXCEPTION 'A monthly plan must contain between 1 and 500 service slots';
  END IF;

  IF v_plan_count > 500 THEN
    RAISE EXCEPTION 'A monthly plan is limited to 500 role assignments';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_catalog.jsonb_array_elements(p_expected_state) AS item(value)
    WHERE pg_catalog.jsonb_typeof(item.value->'assignments') IS DISTINCT FROM 'array'
  ) THEN
    RAISE EXCEPTION 'Every expected service snapshot must include its assignment array';
  END IF;

  -- Drop any caller-precreated same-name temp relation before using it.
  -- This function is SECURITY DEFINER; never trust session temp objects.
  DROP TABLE IF EXISTS pg_temp.gms_monthly_expected_slots;
  CREATE TEMPORARY TABLE pg_temp.gms_monthly_expected_slots (
    template_id uuid,
    schedule_id uuid,
    service_date date NOT NULL,
    location_id uuid NOT NULL,
    service_name text NOT NULL,
    start_time time NOT NULL,
    end_time time NOT NULL,
    expected_status text NOT NULL,
    assignments jsonb NOT NULL,
    PRIMARY KEY (service_date, location_id, service_name)
  ) ON COMMIT DROP;

  -- Drop any caller-precreated same-name temp relation before using it.
  -- This function is SECURITY DEFINER; never trust session temp objects.
  DROP TABLE IF EXISTS pg_temp.gms_monthly_expected_assignments;
  CREATE TEMPORARY TABLE pg_temp.gms_monthly_expected_assignments (
    service_date date NOT NULL,
    location_id uuid NOT NULL,
    service_name text NOT NULL,
    assignment_id uuid PRIMARY KEY,
    role text NOT NULL,
    servant_id uuid NOT NULL,
    confirmation_status text NOT NULL
  ) ON COMMIT DROP;

  -- Drop any caller-precreated same-name temp relation before using it.
  -- This function is SECURITY DEFINER; never trust session temp objects.
  DROP TABLE IF EXISTS pg_temp.gms_monthly_plan;
  CREATE TEMPORARY TABLE pg_temp.gms_monthly_plan (
    service_date date NOT NULL,
    location_id uuid NOT NULL,
    service_name text NOT NULL,
    role text NOT NULL,
    servant_id uuid NOT NULL,
    PRIMARY KEY (service_date, location_id, service_name, role)
  ) ON COMMIT DROP;

  -- Drop any caller-precreated same-name temp relation before using it.
  -- This function is SECURITY DEFINER; never trust session temp objects.
  DROP TABLE IF EXISTS pg_temp.gms_monthly_created_slots;
  CREATE TEMPORARY TABLE pg_temp.gms_monthly_created_slots (
    service_date date NOT NULL,
    location_id uuid NOT NULL,
    service_name text NOT NULL,
    schedule_id uuid NOT NULL,
    PRIMARY KEY (service_date, location_id, service_name),
    UNIQUE (schedule_id)
  ) ON COMMIT DROP;

  -- Drop any caller-precreated same-name temp relation before using it.
  -- This function is SECURITY DEFINER; never trust session temp objects.
  DROP TABLE IF EXISTS pg_temp.gms_monthly_final_assignments;
  CREATE TEMPORARY TABLE pg_temp.gms_monthly_final_assignments (
    schedule_id uuid NOT NULL,
    service_date date NOT NULL,
    location_id uuid NOT NULL,
    service_name text NOT NULL,
    start_time time NOT NULL,
    end_time time NOT NULL,
    role text NOT NULL,
    servant_id uuid NOT NULL,
    source text NOT NULL
  ) ON COMMIT DROP;

  TRUNCATE TABLE
    pg_temp.gms_monthly_expected_slots,
    pg_temp.gms_monthly_expected_assignments,
    pg_temp.gms_monthly_plan,
    pg_temp.gms_monthly_created_slots,
    pg_temp.gms_monthly_final_assignments;

  INSERT INTO pg_temp.gms_monthly_expected_slots(
    template_id, schedule_id, service_date, location_id, service_name,
    start_time, end_time, expected_status, assignments
  )
  SELECT
    item.template_id,
    item.schedule_id,
    item.service_date,
    item.location_id,
    pg_catalog.btrim(item.service_name),
    item.start_time,
    item.end_time,
    item.expected_status,
    COALESCE(item.assignments, '[]'::jsonb)
  FROM pg_catalog.jsonb_to_recordset(p_expected_state) AS item(
    template_id uuid,
    schedule_id uuid,
    service_date date,
    location_id uuid,
    service_name text,
    start_time time,
    end_time time,
    expected_status text,
    assignments jsonb
  );

  IF (SELECT count(*) FROM pg_temp.gms_monthly_expected_slots) <> v_expected_count THEN
    RAISE EXCEPTION 'The expected monthly service snapshot contains duplicate or invalid slots';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_monthly_expected_slots e
    WHERE e.service_date < p_month_start
       OR e.service_date >= v_month_end
       OR (e.expected_status = 'new' AND extract(dow FROM e.service_date) NOT IN (0, 6))
       OR e.service_name IS NULL
       OR e.service_name = ''
       OR e.start_time >= e.end_time
       OR e.expected_status NOT IN ('new', 'new_special', 'draft')
       OR (e.expected_status = 'new' AND (e.schedule_id IS NOT NULL OR e.template_id IS NULL))
       OR (e.expected_status = 'new_special' AND (e.schedule_id IS NOT NULL OR e.template_id IS NOT NULL))
       OR (e.expected_status = 'draft' AND e.schedule_id IS NULL)
  ) THEN
    RAISE EXCEPTION 'The monthly service snapshot contains an invalid date, template, status or time range';
  END IF;

  INSERT INTO pg_temp.gms_monthly_expected_assignments(
    service_date, location_id, service_name, assignment_id,
    role, servant_id, confirmation_status
  )
  SELECT
    e.service_date,
    e.location_id,
    e.service_name,
    NULLIF(a.value->>'id', '')::uuid,
    a.value->>'role',
    NULLIF(a.value->>'servant_id', '')::uuid,
    a.value->>'confirmation_status'
  FROM pg_temp.gms_monthly_expected_slots e
  CROSS JOIN LATERAL pg_catalog.jsonb_array_elements(e.assignments) AS a(value);

  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_monthly_expected_assignments a
    WHERE a.assignment_id IS NULL
       OR a.role NOT IN ('FOH', 'Monitor', 'Assistant')
       OR a.servant_id IS NULL
       OR a.confirmation_status NOT IN ('pending', 'confirmed', 'declined')
       OR NOT EXISTS (
         SELECT 1
         FROM pg_temp.gms_monthly_expected_slots e
         WHERE e.service_date = a.service_date
           AND e.location_id = a.location_id
           AND e.service_name = a.service_name
           AND e.schedule_id IS NOT NULL
       )
  ) THEN
    RAISE EXCEPTION 'The expected assignment snapshot contains an invalid or unpersisted assignment';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_monthly_expected_assignments a
    GROUP BY a.service_date, a.location_id, a.service_name, a.role
    HAVING pg_catalog.count(*) > 1
  ) OR EXISTS (
    SELECT 1
    FROM pg_temp.gms_monthly_expected_assignments a
    GROUP BY a.service_date, a.location_id, a.service_name, a.servant_id
    HAVING pg_catalog.count(*) > 1
  ) THEN
    RAISE EXCEPTION 'The expected service snapshot contains duplicate roles or servants';
  END IF;

  INSERT INTO pg_temp.gms_monthly_plan(
    service_date, location_id, service_name, role, servant_id
  )
  SELECT
    item.service_date,
    item.location_id,
    pg_catalog.btrim(item.service_name),
    item.role,
    item.servant_id
  FROM pg_catalog.jsonb_to_recordset(p_plan) AS item(
    service_date date,
    location_id uuid,
    service_name text,
    role text,
    servant_id uuid
  );

  IF (SELECT count(*) FROM pg_temp.gms_monthly_plan) <> v_plan_count THEN
    RAISE EXCEPTION 'The proposed assignment list contains duplicate or invalid rows';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_monthly_plan p
    WHERE p.service_date < p_month_start
       OR p.service_date >= v_month_end
       OR p.role NOT IN ('FOH', 'Monitor', 'Assistant')
       OR p.servant_id IS NULL
       OR NOT EXISTS (
         SELECT 1
         FROM pg_temp.gms_monthly_expected_slots e
         WHERE e.service_date = p.service_date
           AND e.location_id = p.location_id
           AND e.service_name = p.service_name
       )
  ) THEN
    RAISE EXCEPTION 'A proposed assignment does not belong to the reviewed monthly service snapshot';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_monthly_plan p
    JOIN pg_temp.gms_monthly_expected_slots e
      ON e.service_date = p.service_date
     AND e.location_id = p.location_id
     AND e.service_name = p.service_name
    WHERE e.expected_status NOT IN ('new', 'new_special')
      AND e.schedule_id IS NULL
  ) THEN
    RAISE EXCEPTION 'The monthly plan contains an invalid draft service reference';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_monthly_plan p
    JOIN pg_temp.gms_monthly_expected_assignments a
      ON a.service_date = p.service_date
     AND a.location_id = p.location_id
     AND a.service_name = p.service_name
     AND a.role = p.role
  ) THEN
    RAISE EXCEPTION 'A proposed role is no longer vacant in the reviewed snapshot';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_monthly_plan p
    GROUP BY p.service_date, p.location_id, p.service_name, p.servant_id
    HAVING pg_catalog.count(*) > 1
  ) THEN
    RAISE EXCEPTION 'The same servant cannot fill multiple roles in one service';
  END IF;

  -- Lock existing schedule rows first, matching the established GMS mutation order.
  PERFORM s.id
  FROM public.schedules s
  JOIN pg_temp.gms_monthly_expected_slots e ON e.schedule_id = s.id
  ORDER BY s.id
  FOR UPDATE OF s;

  IF (
    SELECT pg_catalog.count(*)
    FROM public.schedules s
    JOIN pg_temp.gms_monthly_expected_slots e ON e.schedule_id = s.id
  ) <> (
    SELECT pg_catalog.count(*)
    FROM pg_temp.gms_monthly_expected_slots
    WHERE schedule_id IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'The monthly schedule preview is stale: a selected service no longer exists';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_monthly_expected_slots e
    JOIN public.schedules s ON s.id = e.schedule_id
    WHERE s.service_date IS DISTINCT FROM e.service_date
       OR s.location_id IS DISTINCT FROM e.location_id
       OR s.service_name IS DISTINCT FROM e.service_name
       OR s.start_time IS DISTINCT FROM e.start_time
       OR s.end_time IS DISTINCT FROM e.end_time
       OR s.status IS DISTINCT FROM 'draft'
  ) THEN
    RAISE EXCEPTION 'The monthly schedule preview is stale: service details or publication state changed';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_monthly_expected_slots e
    JOIN public.schedules s
      ON s.service_date = e.service_date
     AND s.location_id = e.location_id
     AND s.service_name = e.service_name
    WHERE e.schedule_id IS NULL
  ) THEN
    RAISE EXCEPTION 'The monthly schedule preview is stale: a new service was created after preview';
  END IF;

  -- Lock every assignment row belonging to the selected draft services.
  PERFORM a.id
  FROM public.assignments a
  JOIN pg_temp.gms_monthly_expected_slots e ON e.schedule_id = a.schedule_id
  ORDER BY a.id
  FOR UPDATE OF a;

  -- Compare both directions so new, removed, reassigned or reconfirmed rows
  -- invalidate the preview. Existing IDs and confirmation states are immutable.
  IF EXISTS (
    (
      SELECT
        s.service_date, s.location_id, s.service_name,
        a.id, a.role, a.servant_id, a.confirmation_status
      FROM public.assignments a
      JOIN public.schedules s ON s.id = a.schedule_id
      JOIN pg_temp.gms_monthly_expected_slots e ON e.schedule_id = s.id
    )
    EXCEPT
    (
      SELECT
        x.service_date, x.location_id, x.service_name,
        x.assignment_id, x.role, x.servant_id, x.confirmation_status
      FROM pg_temp.gms_monthly_expected_assignments x
    )
  ) OR EXISTS (
    (
      SELECT
        x.service_date, x.location_id, x.service_name,
        x.assignment_id, x.role, x.servant_id, x.confirmation_status
      FROM pg_temp.gms_monthly_expected_assignments x
    )
    EXCEPT
    (
      SELECT
        s.service_date, s.location_id, s.service_name,
        a.id, a.role, a.servant_id, a.confirmation_status
      FROM public.assignments a
      JOIN public.schedules s ON s.id = a.schedule_id
      JOIN pg_temp.gms_monthly_expected_slots e ON e.schedule_id = s.id
    )
  ) THEN
    RAISE EXCEPTION 'The monthly schedule preview is stale: existing assignments or confirmations changed';
  END IF;

  -- Freeze any service that acquired a pending swap or replacement after preview.
  IF EXISTS (
    SELECT 1
    FROM public.serving_requests r
    JOIN pg_temp.gms_monthly_expected_slots e
      ON e.schedule_id = r.schedule_id OR e.schedule_id = r.target_schedule_id
    WHERE r.status = 'pending'
  ) THEN
    RAISE EXCEPTION 'Resolve pending replacement or swap requests before applying this monthly plan';
  END IF;

  -- Template rows are also locked and rechecked. New schedules must still match
  -- the currently active weekend template; existing schedules may retain a
  -- manually customized time range.
  PERFORM t.id
  FROM public.service_templates t
  JOIN pg_temp.gms_monthly_expected_slots e ON e.template_id = t.id
  ORDER BY t.id
  FOR SHARE OF t;

  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_monthly_expected_slots e
    LEFT JOIN public.service_templates t ON t.id = e.template_id
    WHERE (
        e.template_id IS NOT NULL
        AND (
          t.id IS NULL
          OR t.active IS DISTINCT FROM true
          OR t.location_id IS DISTINCT FROM e.location_id
          OR t.service_name IS DISTINCT FROM e.service_name
          OR t.day_of_week IS DISTINCT FROM extract(dow FROM e.service_date)::smallint
          OR (
            e.expected_status = 'new'
            AND (
              t.start_time IS DISTINCT FROM e.start_time
              OR t.end_time IS DISTINCT FROM e.end_time
            )
          )
        )
      )
      OR (e.expected_status = 'new' AND e.template_id IS NULL)
  ) THEN
    RAISE EXCEPTION 'The monthly schedule preview is stale: one or more service templates changed';
  END IF;

  -- Insert missing service rows as drafts. ON CONFLICT is only a race guard:
  -- if another administrator created one after preview, the count mismatch
  -- below rejects the entire transaction instead of adopting or modifying it.
  WITH inserted AS (
    INSERT INTO public.schedules(
      service_date, location_id, service_name, start_time, end_time, status, is_special
    )
    SELECT
      e.service_date, e.location_id, e.service_name,
      e.start_time, e.end_time, 'draft', e.expected_status = 'new_special'
    FROM pg_temp.gms_monthly_expected_slots e
    WHERE e.expected_status IN ('new', 'new_special')
    ORDER BY e.service_date, e.location_id, e.service_name
    ON CONFLICT (service_date, location_id, service_name) DO NOTHING
    RETURNING id, service_date, location_id, service_name
  )
  INSERT INTO pg_temp.gms_monthly_created_slots(
    service_date, location_id, service_name, schedule_id
  )
  SELECT service_date, location_id, service_name, id
  FROM inserted;

  GET DIAGNOSTICS v_created_count = ROW_COUNT;

  SELECT pg_catalog.count(*)
    INTO v_new_count
  FROM pg_temp.gms_monthly_expected_slots
  WHERE expected_status IN ('new', 'new_special');

  IF v_created_count <> v_new_count THEN
    RAISE EXCEPTION 'The monthly schedule preview is stale: a new draft service was created concurrently';
  END IF;

  UPDATE pg_temp.gms_monthly_expected_slots e
     SET schedule_id = c.schedule_id
  FROM pg_temp.gms_monthly_created_slots c
  WHERE c.service_date = e.service_date
    AND c.location_id = e.location_id
    AND c.service_name = e.service_name;

  -- Reacquire the complete schedule lock set in deterministic order.
  PERFORM s.id
  FROM public.schedules s
  JOIN pg_temp.gms_monthly_expected_slots e ON e.schedule_id = s.id
  ORDER BY s.id
  FOR UPDATE OF s;

  IF EXISTS (
    SELECT 1
    FROM public.serving_requests r
    JOIN pg_temp.gms_monthly_expected_slots e
      ON e.schedule_id = r.schedule_id OR e.schedule_id = r.target_schedule_id
    WHERE r.status = 'pending'
  ) THEN
    RAISE EXCEPTION 'Resolve pending replacement or swap requests before applying this monthly plan';
  END IF;

  -- Serialize conflict and availability writes using the same advisory-lock
  -- namespaces as existing GMS assignment and availability triggers.
  FOR v_lock IN
    SELECT DISTINCT scope.servant_id, scope.service_date
    FROM (
      SELECT a.servant_id, a.service_date
      FROM pg_temp.gms_monthly_expected_assignments a
      UNION
      SELECT p.servant_id, p.service_date
      FROM pg_temp.gms_monthly_plan p
    ) AS scope
    ORDER BY scope.servant_id, scope.service_date
  LOOP
    PERFORM public.gms_lock_assignment_conflict_keys(
      NULL, NULL, v_lock.servant_id, v_lock.service_date
    );
  END LOOP;

  FOR v_lock IN
    SELECT DISTINCT scope.servant_id
    FROM (
      SELECT a.servant_id FROM pg_temp.gms_monthly_expected_assignments a
      UNION
      SELECT p.servant_id FROM pg_temp.gms_monthly_plan p
    ) AS scope
    ORDER BY scope.servant_id
  LOOP
    PERFORM public.gms_lock_availability_servants(NULL, v_lock.servant_id);
  END LOOP;

  -- Preference rows have no servant-scoped write trigger/advisory lock.
  -- A short SHARE table lock prevents a concurrent allow-list change from
  -- slipping between final preference validation and assignment insertion.
  LOCK TABLE public.servant_serving_preferences IN SHARE MODE;

  -- Share-lock servant rows so a concurrent deactivation cannot pass the
  -- final eligibility check while this transaction is applying the plan.
  PERFORM s.id
  FROM public.servants s
  WHERE s.id IN (
    SELECT a.servant_id FROM pg_temp.gms_monthly_expected_assignments a
    UNION
    SELECT p.servant_id FROM pg_temp.gms_monthly_plan p
  )
  ORDER BY s.id
  FOR SHARE OF s;

  -- Build the complete final assignment set for every reviewed service.
  INSERT INTO pg_temp.gms_monthly_final_assignments(
    schedule_id, service_date, location_id, service_name,
    start_time, end_time, role, servant_id, source
  )
  SELECT
    e.schedule_id, e.service_date, e.location_id, e.service_name,
    e.start_time, e.end_time, a.role, a.servant_id, 'existing'
  FROM pg_temp.gms_monthly_expected_assignments a
  JOIN pg_temp.gms_monthly_expected_slots e
    ON e.service_date = a.service_date
   AND e.location_id = a.location_id
   AND e.service_name = a.service_name;

  INSERT INTO pg_temp.gms_monthly_final_assignments(
    schedule_id, service_date, location_id, service_name,
    start_time, end_time, role, servant_id, source
  )
  SELECT
    e.schedule_id, e.service_date, e.location_id, e.service_name,
    e.start_time, e.end_time, p.role, p.servant_id, 'proposed'
  FROM pg_temp.gms_monthly_plan p
  JOIN pg_temp.gms_monthly_expected_slots e
    ON e.service_date = p.service_date
   AND e.location_id = p.location_id
   AND e.service_name = p.service_name;

  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_monthly_final_assignments f
    LEFT JOIN public.servants s ON s.id = f.servant_id
    WHERE s.id IS NULL OR s.active IS DISTINCT FROM true
  ) THEN
    RAISE EXCEPTION 'A selected servant is inactive or no longer exists';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_monthly_final_assignments f
    JOIN public.servants s ON s.id = f.servant_id
    WHERE f.source = 'proposed'
      AND NOT (f.role = ANY(s.qualified_roles))
  ) THEN
    RAISE EXCEPTION 'A selected servant is not qualified for the proposed sound role';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_monthly_final_assignments f
    JOIN public.servant_availability av
      ON av.servant_id = f.servant_id
     AND av.service_date = f.service_date
     AND av.status = 'unavailable'
  ) THEN
    RAISE EXCEPTION 'A selected servant is marked unavailable on a service date';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_monthly_final_assignments f
    JOIN public.servant_availability_rules r
      ON r.servant_id = f.servant_id
     AND r.status = 'unavailable'
     AND r.effective_from <= f.service_date
     AND (r.effective_until IS NULL OR r.effective_until >= f.service_date)
     AND public.gms_availability_rule_matches(
       r.pattern, f.service_date, r.weekday, r.ordinal
     )
  ) THEN
    RAISE EXCEPTION 'A selected servant is unavailable under a recurring rule';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_monthly_final_assignments f
    WHERE NOT public.gms_servant_matches_preferences(
      f.servant_id, f.service_date, f.location_id,
      f.service_name, f.start_time, f.end_time
    )
  ) THEN
    RAISE EXCEPTION 'A selected servant does not match their serving eligibility rules';
  END IF;

  IF NOT COALESCE(p_acknowledged_prefer_not, false) AND EXISTS (
    SELECT 1
    FROM pg_temp.gms_monthly_final_assignments f
    WHERE f.source = 'proposed'
      AND (
        EXISTS (
          SELECT 1
          FROM public.servant_availability av
          WHERE av.servant_id = f.servant_id
            AND av.service_date = f.service_date
            AND av.status = 'prefer_not'
        )
        OR EXISTS (
          SELECT 1
          FROM public.servant_availability_rules r
          WHERE r.servant_id = f.servant_id
            AND r.status = 'prefer_not'
            AND r.effective_from <= f.service_date
            AND (r.effective_until IS NULL OR r.effective_until >= f.service_date)
            AND public.gms_availability_rule_matches(
              r.pattern, f.service_date, r.weekday, r.ordinal
            )
        )
      )
  ) THEN
    RAISE EXCEPTION 'A prefer-not assignment requires administrator acknowledgement';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_monthly_final_assignments f
    GROUP BY f.schedule_id, f.role
    HAVING pg_catalog.count(*) > 1
  ) OR EXISTS (
    SELECT 1
    FROM pg_temp.gms_monthly_final_assignments f
    GROUP BY f.schedule_id, f.servant_id
    HAVING pg_catalog.count(*) > 1
  ) THEN
    RAISE EXCEPTION 'The final monthly plan contains a duplicate role or servant within a service';
  END IF;

  -- One church per day, including conflicts between two services in this batch.
  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_monthly_final_assignments a
    JOIN pg_temp.gms_monthly_final_assignments b
      ON b.servant_id = a.servant_id
     AND b.service_date = a.service_date
     AND b.schedule_id <> a.schedule_id
     AND b.location_id <> a.location_id
  ) OR EXISTS (
    SELECT 1
    FROM pg_temp.gms_monthly_final_assignments f
    JOIN public.assignments a ON a.servant_id = f.servant_id
    JOIN public.schedules s ON s.id = a.schedule_id
    WHERE s.service_date = f.service_date
      AND s.location_id <> f.location_id
      AND NOT EXISTS (
        SELECT 1
        FROM pg_temp.gms_monthly_expected_slots e
        WHERE e.schedule_id = s.id
      )
  ) THEN
    RAISE EXCEPTION 'A selected servant is already assigned at another church location on the same date';
  END IF;

  -- Non-overlapping services at the same church remain permitted.
  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_monthly_final_assignments a
    JOIN pg_temp.gms_monthly_final_assignments b
      ON b.servant_id = a.servant_id
     AND b.service_date = a.service_date
     AND b.location_id = a.location_id
     AND b.schedule_id <> a.schedule_id
     AND a.start_time < b.end_time
     AND a.end_time > b.start_time
  ) OR EXISTS (
    SELECT 1
    FROM pg_temp.gms_monthly_final_assignments f
    JOIN public.assignments a ON a.servant_id = f.servant_id
    JOIN public.schedules s ON s.id = a.schedule_id
    WHERE s.service_date = f.service_date
      AND s.location_id = f.location_id
      AND f.start_time < s.end_time
      AND f.end_time > s.start_time
      AND NOT EXISTS (
        SELECT 1
        FROM pg_temp.gms_monthly_expected_slots e
        WHERE e.schedule_id = s.id
      )
  ) THEN
    RAISE EXCEPTION 'A selected servant has an overlapping service at the same church';
  END IF;

  -- Every proposed role is still vacant after the exact snapshot check.
  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_monthly_plan p
    JOIN pg_temp.gms_monthly_expected_slots e
      ON e.service_date = p.service_date
     AND e.location_id = p.location_id
     AND e.service_name = p.service_name
    JOIN public.assignments a
      ON a.schedule_id = e.schedule_id
     AND a.role = p.role
  ) THEN
    RAISE EXCEPTION 'A proposed role is no longer vacant. Refresh and generate a new preview';
  END IF;

  -- Only INSERT. Assignment triggers remain enabled and independently recheck
  -- active servant, availability, preferences and cross-service conflicts.
  INSERT INTO public.assignments(
    schedule_id, servant_id, role, confirmation_status
  )
  SELECT
    e.schedule_id, p.servant_id, p.role, 'pending'
  FROM pg_temp.gms_monthly_plan p
  JOIN pg_temp.gms_monthly_expected_slots e
    ON e.service_date = p.service_date
   AND e.location_id = p.location_id
   AND e.service_name = p.service_name
  ORDER BY p.service_date, p.location_id, e.schedule_id, p.role;

  GET DIAGNOSTICS v_inserted_count = ROW_COUNT;

  RETURN pg_catalog.jsonb_build_object(
    'created_schedules', v_created_count,
    'inserted_assignments', v_inserted_count,
    'schedule_ids', COALESCE((
      SELECT pg_catalog.jsonb_agg(e.schedule_id ORDER BY e.service_date, e.location_id, e.service_name)
      FROM pg_temp.gms_monthly_expected_slots e
    ), '[]'::jsonb)
  );
END;
$function$;
ALTER FUNCTION public.admin_apply_monthly_schedule_plan(date,jsonb,jsonb,boolean) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.admin_apply_monthly_schedule_plan(date,jsonb,jsonb,boolean) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.admin_apply_monthly_schedule_plan(date,jsonb,jsonb,boolean) TO postgres;
GRANT EXECUTE ON FUNCTION public.admin_apply_monthly_schedule_plan(date,jsonb,jsonb,boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_apply_monthly_schedule_plan(date,jsonb,jsonb,boolean) TO service_role;

-- Verified final Staging definition: admin_publish_schedules_grouped(uuid,uuid[],text)
CREATE OR REPLACE FUNCTION public.admin_publish_schedules_grouped(p_location_id uuid DEFAULT NULL::uuid, p_schedule_ids uuid[] DEFAULT NULL::uuid[], p_status text DEFAULT 'published'::text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_changed integer;
  v_user record;
  v_count integer;
  v_title text;
  v_body text;
  v_type text;
  v_lock record;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can publish schedules';
  END IF;

  IF p_status NOT IN ('published','draft') THEN
    RAISE EXCEPTION 'Invalid schedule status';
  END IF;

  CREATE TEMPORARY TABLE IF NOT EXISTS gms_publish_candidates (
    schedule_id uuid PRIMARY KEY
  ) ON COMMIT DROP;

  CREATE TEMPORARY TABLE IF NOT EXISTS gms_publish_changed (
    schedule_id uuid PRIMARY KEY
  ) ON COMMIT DROP;

  TRUNCATE TABLE pg_temp.gms_publish_candidates;
  TRUNCATE TABLE pg_temp.gms_publish_changed;

  -- Lock the exact schedules whose status will change.
  INSERT INTO pg_temp.gms_publish_candidates(schedule_id)
  SELECT s.id
  FROM public.schedules s
  WHERE s.status IS DISTINCT FROM p_status
    AND (p_location_id IS NULL OR s.location_id = p_location_id)
    AND (p_schedule_ids IS NULL OR s.id = ANY(p_schedule_ids))
  ORDER BY s.id
  FOR UPDATE OF s;

  -- NULL location + NULL schedule IDs intentionally means all church locations,
  -- matching the existing bulk-publish UI.
  IF p_status = 'published' THEN
    -- Acquire conflict locks for every affected servant/date in a stable order,
    -- then availability locks, matching the assignment-trigger lock order.
    FOR v_lock IN
      SELECT DISTINCT a.servant_id, s.service_date
      FROM public.assignments a
      JOIN public.schedules s ON s.id = a.schedule_id
      WHERE s.id IN (SELECT schedule_id FROM pg_temp.gms_publish_candidates)
      ORDER BY a.servant_id, s.service_date
    LOOP
      PERFORM public.gms_lock_assignment_conflict_keys(
        NULL, NULL, v_lock.servant_id, v_lock.service_date
      );
    END LOOP;

    FOR v_lock IN
      SELECT DISTINCT a.servant_id
      FROM public.assignments a
      WHERE a.schedule_id IN (SELECT schedule_id FROM pg_temp.gms_publish_candidates)
      ORDER BY a.servant_id
    LOOP
      PERFORM public.gms_lock_availability_servants(NULL, v_lock.servant_id);
    END LOOP;

    -- A published service cannot contain an inactive servant.
    IF EXISTS (
      SELECT 1
      FROM public.assignments a
      JOIN public.schedules s ON s.id = a.schedule_id
      JOIN public.servants v ON v.id = a.servant_id
      WHERE s.id IN (SELECT schedule_id FROM pg_temp.gms_publish_candidates)
        AND v.active IS DISTINCT FROM true
    ) THEN
      RAISE EXCEPTION
        'Cannot publish: one or more assigned servants are inactive. Review the assignments first.';
    END IF;

    -- Recheck dated and recurring hard-unavailability at publish time.
    IF EXISTS (
      SELECT 1
      FROM public.assignments a
      JOIN public.schedules s ON s.id = a.schedule_id
      JOIN public.servant_availability av
        ON av.servant_id = a.servant_id
       AND av.service_date = s.service_date
       AND av.status = 'unavailable'
      WHERE s.id IN (SELECT schedule_id FROM pg_temp.gms_publish_candidates)
    ) THEN
      RAISE EXCEPTION
        'Cannot publish: one or more assigned servants are marked unavailable on the service date.';
    END IF;

    IF EXISTS (
      SELECT 1
      FROM public.assignments a
      JOIN public.schedules s ON s.id = a.schedule_id
      JOIN public.servant_availability_rules r
        ON r.servant_id = a.servant_id
       AND r.status = 'unavailable'
       AND r.effective_from <= s.service_date
       AND (r.effective_until IS NULL OR r.effective_until >= s.service_date)
       AND public.gms_availability_rule_matches(r, s.service_date)
       AND NOT public.gms_servant_has_specific_date_service_allowance(a.servant_id, s.service_date, s.location_id, s.service_name)
      WHERE s.id IN (SELECT schedule_id FROM pg_temp.gms_publish_candidates)
    ) THEN
      RAISE EXCEPTION
        'Cannot publish: one or more assigned servants are unavailable under a recurring rule.';
    END IF;

    -- Recheck active serving preferences at the final publication boundary.
    IF EXISTS (
      SELECT 1
      FROM public.assignments a
      JOIN public.schedules s ON s.id = a.schedule_id
      WHERE s.id IN (SELECT schedule_id FROM pg_temp.gms_publish_candidates)
        AND NOT public.gms_servant_matches_preferences(
          a.servant_id,
          s.service_date,
          s.location_id,
          s.service_name,
          s.start_time,
          s.end_time
        )
    ) THEN
      RAISE EXCEPTION
        'Cannot publish: one or more assigned servants do not match their serving eligibility rules.';
    END IF;

    -- Enforce the one-church-per-day rule against all other assignments,
    -- including other schedules in the same publishing batch.
    IF EXISTS (
      SELECT 1
      FROM public.assignments a
      JOIN public.schedules s ON s.id = a.schedule_id
      JOIN public.assignments other_a
        ON other_a.servant_id = a.servant_id
       AND other_a.id <> a.id
      JOIN public.schedules other_s ON other_s.id = other_a.schedule_id
      WHERE s.id IN (SELECT schedule_id FROM pg_temp.gms_publish_candidates)
        AND s.service_date = other_s.service_date
        AND s.location_id <> other_s.location_id
    ) THEN
      RAISE EXCEPTION
        'Cannot publish: one or more servants are assigned at another church location on the same date.';
    END IF;

    -- Enforce non-overlapping services at the same church.
    IF EXISTS (
      SELECT 1
      FROM public.assignments a
      JOIN public.schedules s ON s.id = a.schedule_id
      JOIN public.assignments other_a
        ON other_a.servant_id = a.servant_id
       AND other_a.id <> a.id
      JOIN public.schedules other_s ON other_s.id = other_a.schedule_id
      WHERE s.id IN (SELECT schedule_id FROM pg_temp.gms_publish_candidates)
        AND s.service_date = other_s.service_date
        AND s.location_id = other_s.location_id
        AND s.start_time < other_s.end_time
        AND s.end_time > other_s.start_time
    ) THEN
      RAISE EXCEPTION
        'Cannot publish: one or more servants have overlapping services at the same church.';
    END IF;
  END IF;

  PERFORM set_config('gms.suppress_assignment_notifications', 'on', true);

  WITH changed AS (
    UPDATE public.schedules s
       SET status = p_status
     WHERE s.id IN (SELECT schedule_id FROM pg_temp.gms_publish_candidates)
       AND s.status IS DISTINCT FROM p_status
    RETURNING s.id
  )
  INSERT INTO pg_temp.gms_publish_changed(schedule_id)
  SELECT id FROM changed;

  SELECT count(*) INTO v_changed
  FROM pg_temp.gms_publish_changed;

  IF v_changed = 0 THEN
    RETURN 0;
  END IF;

  v_title := CASE
    WHEN p_status = 'published' THEN 'Serving schedule published'
    ELSE 'Serving schedule unpublished'
  END;
  v_type := CASE
    WHEN p_status = 'published' THEN 'new_assignment'
    ELSE 'schedule_unpublished'
  END;

  FOR v_user IN
    SELECT v.auth_user_id, count(DISTINCT s.id)::integer AS service_count
    FROM public.schedules s
    JOIN public.assignments a ON a.schedule_id = s.id
    JOIN public.servants v ON v.id = a.servant_id
    WHERE v.auth_user_id IS NOT NULL
      AND s.id IN (SELECT schedule_id FROM pg_temp.gms_publish_changed)
    GROUP BY v.auth_user_id
  LOOP
    v_body := CASE
      WHEN p_status = 'published'
        THEN 'Your serving schedule has been published with '
          || v_user.service_count
          || ' service assignment(s). Open GMS to review all dates, locations and roles.'
      ELSE 'Your published schedule has been updated. '
        || v_user.service_count
        || ' service assignment(s) are now drafts. Open GMS to review.'
    END;

    PERFORM public.gms_emit_serving_notification(
      v_user.auth_user_id,
      v_title,
      v_body,
      v_type,
      'grouped-publish:' || txid_current() || ':' || v_user.auth_user_id::text,
      NULL,
      NULL
    );
  END LOOP;

  RETURN v_changed;
END;
$function$;
ALTER FUNCTION public.admin_publish_schedules_grouped(uuid,uuid[],text) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.admin_publish_schedules_grouped(uuid,uuid[],text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.admin_publish_schedules_grouped(uuid,uuid[],text) TO postgres;
GRANT EXECUTE ON FUNCTION public.admin_publish_schedules_grouped(uuid,uuid[],text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_publish_schedules_grouped(uuid,uuid[],text) TO service_role;

-- Verified final Staging definition: admin_replace_generated_weekend_schedules(jsonb)
CREATE OR REPLACE FUNCTION public.admin_replace_generated_weekend_schedules(p_rows jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_total integer;
  v_lock record;
  v_user record;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can replace generated weekend schedules';
  END IF;

  IF p_rows IS NULL OR jsonb_typeof(p_rows) <> 'array' THEN
    RAISE EXCEPTION 'Weekend replacement rows must be supplied as an array';
  END IF;

  v_total := jsonb_array_length(p_rows);
  IF v_total < 1 THEN
    RAISE EXCEPTION 'Select at least one weekend service to replace';
  END IF;
  IF v_total > 500 THEN
    RAISE EXCEPTION 'A single weekend replacement is limited to 500 service rows';
  END IF;

  CREATE TEMPORARY TABLE IF NOT EXISTS gms_weekend_replace_stage (
    service_date date NOT NULL,
    location_id uuid NOT NULL,
    service_name text NOT NULL,
    start_time time NOT NULL,
    end_time time NOT NULL,
    schedule_id uuid,
    old_status text,
    metadata_changed boolean NOT NULL DEFAULT false,
    PRIMARY KEY (service_date, location_id, service_name)
  ) ON COMMIT DROP;

  CREATE TEMPORARY TABLE IF NOT EXISTS gms_weekend_replace_recipients (
    user_id uuid PRIMARY KEY,
    service_count integer NOT NULL
  ) ON COMMIT DROP;

  TRUNCATE TABLE pg_temp.gms_weekend_replace_stage;
  TRUNCATE TABLE pg_temp.gms_weekend_replace_recipients;

  INSERT INTO pg_temp.gms_weekend_replace_stage(
    service_date, location_id, service_name, start_time, end_time
  )
  SELECT
    item.service_date,
    item.location_id,
    pg_catalog.btrim(item.service_name),
    item.start_time,
    item.end_time
  FROM pg_catalog.jsonb_to_recordset(p_rows) AS item(
    service_date date,
    location_id uuid,
    service_name text,
    start_time time,
    end_time time
  );

  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_weekend_replace_stage
    WHERE service_name = ''
       OR start_time >= end_time
       OR extract(dow FROM service_date) NOT IN (0, 6)
  ) THEN
    RAISE EXCEPTION 'Each replacement row must contain a weekend date, service name and valid time range';
  END IF;

  -- Create missing slots as drafts. Existing rows are matched with the same
  -- natural key used by the Add mode upsert; no existing assignments are touched.
  INSERT INTO public.schedules(
    service_date, location_id, service_name, start_time, end_time, status
  )
  SELECT
    st.service_date, st.location_id, st.service_name,
    st.start_time, st.end_time, 'draft'
  FROM pg_temp.gms_weekend_replace_stage st
  ORDER BY st.service_date, st.location_id, st.service_name
  ON CONFLICT (service_date, location_id, service_name) DO NOTHING;

  UPDATE pg_temp.gms_weekend_replace_stage st
     SET schedule_id = s.id,
         old_status = s.status
  FROM public.schedules s
  WHERE s.service_date = st.service_date
    AND s.location_id = st.location_id
    AND s.service_name = st.service_name;

  IF (SELECT count(*) FROM pg_temp.gms_weekend_replace_stage WHERE schedule_id IS NOT NULL) <> v_total THEN
    RAISE EXCEPTION 'One or more generated service slots could not be resolved';
  END IF;

  -- Follow the same lock order as the existing atomic schedule editor:
  -- schedule rows, assignment rows, conflict-key locks, then availability locks.
  PERFORM s.id
  FROM public.schedules s
  JOIN pg_temp.gms_weekend_replace_stage st ON st.schedule_id = s.id
  ORDER BY s.id
  FOR UPDATE OF s;

  -- Re-read after acquiring row locks so metadata comparisons and publication
  -- decisions use the latest committed schedule version.
  UPDATE pg_temp.gms_weekend_replace_stage st
     SET old_status = s.status,
         metadata_changed =
           s.service_date IS DISTINCT FROM st.service_date
           OR s.location_id IS DISTINCT FROM st.location_id
           OR s.service_name IS DISTINCT FROM st.service_name
           OR s.start_time IS DISTINCT FROM st.start_time
           OR s.end_time IS DISTINCT FROM st.end_time
  FROM public.schedules s
  WHERE s.id = st.schedule_id;

  PERFORM a.id
  FROM public.assignments a
  JOIN pg_temp.gms_weekend_replace_stage st ON st.schedule_id = a.schedule_id
  ORDER BY a.id
  FOR UPDATE OF a;

  -- Do not invalidate an unresolved request by changing its source or target service.
  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_weekend_replace_stage st
    JOIN public.serving_requests r
      ON r.status = 'pending'
     AND (r.schedule_id = st.schedule_id OR r.target_schedule_id = st.schedule_id)
    WHERE st.metadata_changed
  ) THEN
    RAISE EXCEPTION
      'Resolve pending replacement or swap requests for the affected services before replacing their times';
  END IF;

  FOR v_lock IN
    SELECT DISTINCT scope.servant_id, scope.service_date
    FROM (
      SELECT a.servant_id, s.service_date
      FROM public.assignments a
      JOIN public.schedules s ON s.id = a.schedule_id
      JOIN pg_temp.gms_weekend_replace_stage st ON st.schedule_id = s.id
      WHERE st.metadata_changed
      UNION
      SELECT a.servant_id, st.service_date
      FROM public.assignments a
      JOIN pg_temp.gms_weekend_replace_stage st ON st.schedule_id = a.schedule_id
      WHERE st.metadata_changed
    ) AS scope
    ORDER BY scope.servant_id, scope.service_date
  LOOP
    PERFORM public.gms_lock_assignment_conflict_keys(
      NULL, NULL, v_lock.servant_id, v_lock.service_date
    );
  END LOOP;

  FOR v_lock IN
    SELECT DISTINCT a.servant_id
    FROM public.assignments a
    JOIN pg_temp.gms_weekend_replace_stage st ON st.schedule_id = a.schedule_id
    WHERE st.metadata_changed
    ORDER BY a.servant_id
  LOOP
    PERFORM public.gms_lock_availability_servants(NULL, v_lock.servant_id);
  END LOOP;

  -- Revalidate the complete final assignment set for each changed service.
  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_weekend_replace_stage st
    JOIN public.assignments a ON a.schedule_id = st.schedule_id
    LEFT JOIN public.servants v ON v.id = a.servant_id
    WHERE st.metadata_changed
      AND (v.id IS NULL OR v.active IS DISTINCT FROM true)
  ) THEN
    RAISE EXCEPTION 'A selected servant is inactive or no longer exists';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_weekend_replace_stage st
    JOIN public.assignments a ON a.schedule_id = st.schedule_id
    JOIN public.servant_availability av
      ON av.servant_id = a.servant_id
     AND av.service_date = st.service_date
     AND av.status = 'unavailable'
    WHERE st.metadata_changed
  ) THEN
    RAISE EXCEPTION 'A selected servant is marked unavailable on the replacement service date';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_weekend_replace_stage st
    JOIN public.assignments a ON a.schedule_id = st.schedule_id
    JOIN public.servant_availability_rules r
      ON r.servant_id = a.servant_id
     AND r.status = 'unavailable'
     AND r.effective_from <= st.service_date
     AND (r.effective_until IS NULL OR r.effective_until >= st.service_date)
     AND public.gms_availability_rule_matches(r, st.service_date)
     AND NOT public.gms_servant_has_specific_date_service_allowance(a.servant_id, st.service_date, st.location_id, st.service_name)
    WHERE st.metadata_changed
  ) THEN
    RAISE EXCEPTION 'A selected servant is unavailable under a recurring rule';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_weekend_replace_stage st
    JOIN public.assignments a ON a.schedule_id = st.schedule_id
    WHERE st.metadata_changed
      AND NOT public.gms_servant_matches_preferences(
        a.servant_id, st.service_date, st.location_id,
        st.service_name, st.start_time, st.end_time
      )
  ) THEN
    RAISE EXCEPTION 'A selected servant does not match their serving eligibility rules';
  END IF;

  -- Compare the affected slots with the final metadata of every other affected
  -- slot, and with current metadata for schedules outside this batch. This
  -- permits valid time swaps inside the batch but rejects final-state conflicts.
  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_weekend_replace_stage st
    JOIN public.assignments a ON a.schedule_id = st.schedule_id
    JOIN public.assignments other_a
      ON other_a.servant_id = a.servant_id
     AND other_a.id <> a.id
    JOIN public.schedules other_s ON other_s.id = other_a.schedule_id
    LEFT JOIN pg_temp.gms_weekend_replace_stage other_st
      ON other_st.schedule_id = other_s.id
    WHERE st.metadata_changed
      AND st.service_date = COALESCE(other_st.service_date, other_s.service_date)
      AND st.location_id <> COALESCE(other_st.location_id, other_s.location_id)
  ) THEN
    RAISE EXCEPTION
      'A selected servant is already assigned at another church location on the same date';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_weekend_replace_stage st
    JOIN public.assignments a ON a.schedule_id = st.schedule_id
    JOIN public.assignments other_a
      ON other_a.servant_id = a.servant_id
     AND other_a.id <> a.id
    JOIN public.schedules other_s ON other_s.id = other_a.schedule_id
    LEFT JOIN pg_temp.gms_weekend_replace_stage other_st
      ON other_st.schedule_id = other_s.id
    WHERE st.metadata_changed
      AND st.service_date = COALESCE(other_st.service_date, other_s.service_date)
      AND st.location_id = COALESCE(other_st.location_id, other_s.location_id)
      AND st.start_time < COALESCE(other_st.end_time, other_s.end_time)
      AND st.end_time > COALESCE(other_st.start_time, other_s.start_time)
  ) THEN
    RAISE EXCEPTION
      'A selected servant has an overlapping service at the same church';
  END IF;

  -- Collect one notification per account for all previously published services
  -- that are changing. Per-row schedule notifications are suppressed below.
  INSERT INTO pg_temp.gms_weekend_replace_recipients(user_id, service_count)
  SELECT sv.auth_user_id, count(DISTINCT st.schedule_id)::integer
  FROM pg_temp.gms_weekend_replace_stage st
  JOIN public.assignments a ON a.schedule_id = st.schedule_id
  JOIN public.servants sv ON sv.id = a.servant_id
  WHERE st.metadata_changed
    AND st.old_status = 'published'
    AND sv.auth_user_id IS NOT NULL
  GROUP BY sv.auth_user_id;

  PERFORM pg_catalog.set_config('gms.suppress_assignment_notifications', 'on', true);

  -- Published services move back to draft when their metadata changes.
  -- Assignment IDs remain intact, but every assigned servant must reconfirm.
  UPDATE public.schedules s
     SET service_date = st.service_date,
         location_id = st.location_id,
         service_name = st.service_name,
         start_time = st.start_time,
         end_time = st.end_time,
         status = CASE WHEN st.old_status = 'published' THEN 'draft' ELSE s.status END,
         updated_at = pg_catalog.now()
  FROM pg_temp.gms_weekend_replace_stage st
  WHERE s.id = st.schedule_id
    AND st.metadata_changed;

  UPDATE public.assignments a
     SET confirmation_status = 'pending'
  FROM pg_temp.gms_weekend_replace_stage st
  WHERE st.schedule_id = a.schedule_id
    AND st.metadata_changed
    AND a.confirmation_status IS DISTINCT FROM 'pending';

  FOR v_user IN
    SELECT user_id, service_count
    FROM pg_temp.gms_weekend_replace_recipients
    ORDER BY user_id
  LOOP
    PERFORM public.gms_emit_serving_notification(
      v_user.user_id,
      'Serving schedule updated',
      'Your published schedule changed and moved back to draft. '
        || v_user.service_count
        || ' service(s) need your reconfirmation. Open GMS to review the updated times.',
      'schedule_unpublished',
      'weekend-replace:' || pg_catalog.txid_current() || ':' || v_user.user_id::text,
      NULL,
      NULL
    );
  END LOOP;

  RETURN v_total;
END;
$function$;
ALTER FUNCTION public.admin_replace_generated_weekend_schedules(jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.admin_replace_generated_weekend_schedules(jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.admin_replace_generated_weekend_schedules(jsonb) TO postgres;
GRANT EXECUTE ON FUNCTION public.admin_replace_generated_weekend_schedules(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_replace_generated_weekend_schedules(jsonb) TO service_role;

-- Verified final Staging definition: auto_confirm_d1_assignments()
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
ALTER FUNCTION public.auto_confirm_d1_assignments() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.auto_confirm_d1_assignments() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.auto_confirm_d1_assignments() TO postgres;

DO $postflight$ DECLARE v_count integer; BEGIN
 SELECT count(*) INTO v_count FROM cron.job WHERE jobname='gms-auto-confirm-d1' AND schedule='0 17 * * *' AND command ILIKE '%auto_confirm_d1_assignments%' AND active=true;
 IF v_count<>1 THEN RAISE EXCEPTION 'D-1 cron invariant failed after function promotion'; END IF;
 IF EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='auto_confirm_d1_assignments' AND (has_function_privilege('anon',p.oid,'EXECUTE') OR has_function_privilege('authenticated',p.oid,'EXECUTE') OR has_function_privilege('service_role',p.oid,'EXECUTE'))) THEN RAISE EXCEPTION 'D-1 function is executable by an API role'; END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='gms_internal' AND c.relname='assignment_operation_context' AND c.relrowsecurity AND pg_get_userbyid(c.relowner)='postgres') THEN RAISE EXCEPTION 'Private assignment context ownership/RLS invariant failed'; END IF;
 IF has_table_privilege('anon','gms_internal.assignment_operation_context','SELECT') OR has_table_privilege('authenticated','gms_internal.assignment_operation_context','SELECT') OR has_table_privilege('service_role','gms_internal.assignment_operation_context','SELECT') THEN RAISE EXCEPTION 'Private assignment context is readable by an API role'; END IF;
END; $postflight$;
COMMIT;
