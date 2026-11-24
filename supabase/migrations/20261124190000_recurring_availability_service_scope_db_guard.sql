-- Keep database enforcement aligned with recurring availability service scopes.
-- 'all' preserves legacy behavior; 'only' and 'except' filter by schedule service name.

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
      AND (
        r.service_scope_mode = 'all'
        OR (
          r.service_scope_mode = 'only'
          AND sc.service_name = ANY(r.service_names)
        )
        OR (
          r.service_scope_mode = 'except'
          AND NOT (sc.service_name = ANY(r.service_names))
        )
      )
      AND NOT public.gms_servant_has_specific_date_service_allowance(
        NEW.servant_id, sc.service_date, sc.location_id, sc.service_name
      )
  ) THEN
    RAISE EXCEPTION
      'Recurring availability rule: this servant is marked unavailable for this service on %.',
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

CREATE OR REPLACE FUNCTION public.gms_guard_recurring_availability_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_old_servant_id uuid;
  v_conflict_date date;
  v_deadline text;
  v_deadline_date date;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_old_servant_id := OLD.servant_id;
    PERFORM public.gms_lock_availability_servants(v_old_servant_id, v_old_servant_id);
  ELSE
    IF TG_OP = 'UPDATE' THEN
      v_old_servant_id := OLD.servant_id;
    END IF;
    PERFORM public.gms_lock_availability_servants(v_old_servant_id, NEW.servant_id);
  END IF;

  IF NOT public.is_admin() THEN
    SELECT ss.value INTO v_deadline
    FROM public.system_settings ss
    WHERE ss.key = 'availability_deadline';

    IF coalesce(v_deadline, '') <> '' THEN
      BEGIN
        v_deadline_date := v_deadline::date;
      EXCEPTION WHEN OTHERS THEN
        RAISE EXCEPTION 'Availability deadline is misconfigured; contact an administrator.';
      END;

      IF (pg_catalog.now() AT TIME ZONE 'Asia/Jakarta')::date > v_deadline_date THEN
        RAISE EXCEPTION 'The availability submission deadline has passed; contact an administrator.'
          USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  IF NEW.status = 'unavailable' THEN
    SELECT s.service_date INTO v_conflict_date
    FROM public.assignments a
    JOIN public.schedules s ON s.id = a.schedule_id
    WHERE a.servant_id = NEW.servant_id
      AND s.service_date >= NEW.effective_from
      AND (NEW.effective_until IS NULL OR s.service_date <= NEW.effective_until)
      AND public.gms_availability_rule_matches(NEW, s.service_date)
      AND (
        NEW.service_scope_mode = 'all'
        OR (
          NEW.service_scope_mode = 'only'
          AND s.service_name = ANY(NEW.service_names)
        )
        OR (
          NEW.service_scope_mode = 'except'
          AND NOT (s.service_name = ANY(NEW.service_names))
        )
      )
    ORDER BY s.service_date
    LIMIT 1;

    IF v_conflict_date IS NOT NULL THEN
      RAISE EXCEPTION
        'Cannot save this recurring unavailable rule because an assignment already exists on % for a service in its scope.',
        v_conflict_date
        USING ERRCODE = '23514';
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

-- Ensure edits to service scope re-run the existing assignment-conflict guard.
DROP TRIGGER IF EXISTS gms_guard_recurring_availability_write_trigger
  ON public.servant_availability_rules;

CREATE TRIGGER gms_guard_recurring_availability_write_trigger
BEFORE INSERT OR DELETE OR UPDATE OF
  servant_id, pattern, status, effective_from, effective_until,
  weekday, ordinal, weekdays, interval_weeks,
  service_scope_mode, service_names
ON public.servant_availability_rules
FOR EACH ROW
EXECUTE FUNCTION public.gms_guard_recurring_availability_write();
