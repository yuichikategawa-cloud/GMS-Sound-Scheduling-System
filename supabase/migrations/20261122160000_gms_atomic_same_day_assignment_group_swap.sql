-- Replace one-to-one same-day swaps with a complete, atomic exchange of
-- both servants' entire assignment blocks for the selected date.
-- The public RPC signature is intentionally preserved for the existing UI.
-- Also ensure the assignment guard uses the composite recurring-rule matcher
-- so custom_weekly restrictions remain enforced after the prior migration.

BEGIN;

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

REVOKE ALL ON FUNCTION public.gms_guard_assignment_preferences()
  FROM PUBLIC, anon, authenticated, service_role;

COMMENT ON FUNCTION public.gms_guard_assignment_preferences() IS
  'Explicit unavailable dates remain blocking. A dated Available submission overrides a matching recurring Unavailable rule for that date only. The composite matcher preserves custom weekly recurrence; serving eligibility and all other assignment guards remain hard constraints.';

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
     OR v_first_service_count <> (
       SELECT count(*)
       FROM public.assignments a
       JOIN public.schedules s ON s.id = a.schedule_id
       WHERE a.servant_id = v_first_servant_id
         AND s.service_date = v_service_date
     )
     OR v_second_service_count <> (
       SELECT count(*)
       FROM public.assignments a
       JOIN public.schedules s ON s.id = a.schedule_id
       WHERE a.servant_id = v_second_servant_id
         AND s.service_date = v_service_date
     )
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

  IF (
    NOT EXISTS (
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
  ) OR (
    NOT EXISTS (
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

REVOKE ALL ON FUNCTION public.admin_swap_same_day_assignments(uuid, uuid)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.admin_swap_same_day_assignments(uuid, uuid)
  TO authenticated;

COMMENT ON FUNCTION public.admin_swap_same_day_assignments(uuid, uuid) IS
  'Admin-only atomic same-day exchange of both servants'' complete assignment blocks across two churches. Validates published future services, one church per servant, qualifications, availability exceptions, preferences, pending requests, no consecutive days, non-overlap and four-services-per-day.';

COMMIT;
