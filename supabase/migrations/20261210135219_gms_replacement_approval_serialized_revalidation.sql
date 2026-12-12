-- Serialize replacement approval and revalidate the entire bundle after locks.
-- This closes the race between workload/adjacent-day reads and concurrent writes.
BEGIN;

CREATE OR REPLACE FUNCTION gms_internal.admin_resolve_replacement(
  p_request_id uuid,
  p_replacement_servant_id uuid
)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  req public.serving_requests%rowtype;
  v_assignment_ids uuid[];
  v_seed_assignment public.assignments%rowtype;
  v_seed_schedule public.schedules%rowtype;
  old_servant public.servants%rowtype;
  new_servant public.servants%rowtype;
  v_expected_ids uuid[];
  v_service_names text;
  v_schedule_count integer;
  v_bundle_schedule_count integer;
  v_lock_key bigint;
  v_seed_schedule_id uuid;
  v_seed_service_date date;
  v_seed_location_id uuid;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can assign a replacement';
  END IF;

  SELECT * INTO req
  FROM public.serving_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF NOT FOUND OR req.status <> 'pending' OR req.request_type <> 'replacement' THEN
    RAISE EXCEPTION 'Replacement request is no longer pending';
  END IF;

  v_assignment_ids := CASE
    WHEN coalesce(cardinality(req.assignment_ids), 0) > 0 THEN req.assignment_ids
    ELSE ARRAY[req.assignment_id]::uuid[]
  END;

  IF coalesce(cardinality(v_assignment_ids), 0) NOT BETWEEN 1 AND 4
     OR (SELECT count(DISTINCT selected_id) FROM unnest(v_assignment_ids) AS selected(selected_id)) <> cardinality(v_assignment_ids)
     OR req.assignment_id IS DISTINCT FROM v_assignment_ids[1] THEN
    RAISE EXCEPTION 'The replacement service bundle is invalid';
  END IF;

  IF p_replacement_servant_id IS NULL
     OR p_replacement_servant_id = req.requester_servant_id THEN
    RAISE EXCEPTION 'Choose a different replacement servant';
  END IF;

  -- Read only enough to establish the advisory-lock scope. These seed reads
  -- are intentionally unlocked; every protected validation is repeated after
  -- acquiring the conflict/availability locks and stable row locks below.
  SELECT a.* INTO v_seed_assignment
  FROM public.assignments a
  WHERE a.id = v_assignment_ids[1]
    AND a.servant_id = req.requester_servant_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The original assignment has already changed';
  END IF;

  SELECT s.* INTO v_seed_schedule
  FROM public.schedules s
  WHERE s.id = v_seed_assignment.schedule_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The original schedule could not be found';
  END IF;

  v_seed_schedule_id := v_seed_schedule.id;
  v_seed_service_date := v_seed_schedule.service_date;
  v_seed_location_id := v_seed_schedule.location_id;

  -- Serialize both servants on the source date and the incoming servant on
  -- both adjacent dates. All 64-bit conflict keys are acquired in one global
  -- order, matching gms_lock_assignment_conflict_keys and avoiding the
  -- deadlock risk of acquiring several independently sorted pairs.
  FOR v_lock_key IN
    SELECT DISTINCT
      pg_catalog.hashtextextended(
        scope.servant_id::text || ':' ||
        pg_catalog.to_char(scope.service_date, 'YYYYMMDD'),
        6172026
      ) AS lock_key
    FROM (
      VALUES
        (req.requester_servant_id, v_seed_service_date),
        (p_replacement_servant_id, v_seed_service_date),
        (p_replacement_servant_id, v_seed_service_date - 1),
        (p_replacement_servant_id, v_seed_service_date + 1)
    ) AS scope(servant_id, service_date)
    WHERE scope.servant_id IS NOT NULL
      AND scope.service_date IS NOT NULL
    ORDER BY lock_key
  LOOP
    PERFORM pg_catalog.pg_advisory_xact_lock(v_lock_key);
  END LOOP;

  -- Availability/eligibility writers use this second advisory-lock namespace.
  -- Keep the established ordering: conflict locks first, availability locks second.
  PERFORM public.gms_lock_availability_servants(
    req.requester_servant_id, p_replacement_servant_id
  );

  -- Lock all source-church schedules and every existing incoming-servant
  -- schedule on the source or adjacent dates. Lock rows and assignments in
  -- stable ID order before performing any eligibility/workload/conflict reads.
  PERFORM s.id
  FROM public.schedules s
  WHERE s.id = v_seed_schedule_id
     OR (
       s.service_date = v_seed_service_date
       AND s.location_id = v_seed_location_id
     )
     OR (
       s.service_date IN (
         v_seed_service_date - 1,
         v_seed_service_date,
         v_seed_service_date + 1
       )
       AND EXISTS (
         SELECT 1
         FROM public.assignments a
         WHERE a.schedule_id = s.id
           AND a.servant_id = p_replacement_servant_id
       )
     )
  ORDER BY s.id
  FOR UPDATE OF s;

  PERFORM a.id
  FROM public.assignments a
  JOIN public.schedules s ON s.id = a.schedule_id
  WHERE a.id = ANY(v_assignment_ids)
     OR (
       a.servant_id = req.requester_servant_id
       AND s.service_date = v_seed_service_date
       AND s.location_id = v_seed_location_id
     )
     OR (
       a.servant_id = p_replacement_servant_id
       AND s.service_date IN (
         v_seed_service_date - 1,
         v_seed_service_date,
         v_seed_service_date + 1
       )
     )
  ORDER BY a.id
  FOR UPDATE OF a;

  -- Re-read the source after all locks. If the seed moved while locks were
  -- being acquired, abort instead of validating against a stale lock scope.
  SELECT a.* INTO v_seed_assignment
  FROM public.assignments a
  WHERE a.id = v_assignment_ids[1];

  IF NOT FOUND
     OR v_seed_assignment.servant_id IS DISTINCT FROM req.requester_servant_id
     OR v_seed_assignment.schedule_id IS DISTINCT FROM v_seed_schedule_id THEN
    RAISE EXCEPTION 'The original assignment changed while preparing replacement approval'
      USING ERRCODE = '40001';
  END IF;

  SELECT s.* INTO v_seed_schedule
  FROM public.schedules s
  WHERE s.id = v_seed_schedule_id;

  IF NOT FOUND
     OR v_seed_schedule.service_date IS DISTINCT FROM v_seed_service_date
     OR v_seed_schedule.location_id IS DISTINCT FROM v_seed_location_id THEN
    RAISE EXCEPTION 'The original schedule changed while preparing replacement approval'
      USING ERRCODE = '40001';
  END IF;

  SELECT * INTO old_servant
  FROM public.servants
  WHERE id = req.requester_servant_id;

  SELECT * INTO new_servant
  FROM public.servants
  WHERE id = p_replacement_servant_id
    AND active = true;

  IF old_servant.id IS NULL OR new_servant.id IS NULL THEN
    RAISE EXCEPTION 'The original or replacement servant could not be found';
  END IF;

  -- The complete source bundle is authoritative only after the locks are held.
  SELECT array_agg(a.id ORDER BY s.start_time, a.id)
    INTO v_expected_ids
  FROM public.assignments a
  JOIN public.schedules s ON s.id = a.schedule_id
  WHERE a.servant_id = req.requester_servant_id
    AND s.service_date = v_seed_schedule.service_date
    AND s.location_id = v_seed_schedule.location_id
    AND s.status = 'published'
    AND (s.service_date + s.start_time) AT TIME ZONE 'Asia/Jakarta' > pg_catalog.now()
    AND a.confirmation_status IS DISTINCT FROM 'declined';

  IF v_expected_ids IS DISTINCT FROM v_assignment_ids THEN
    RAISE EXCEPTION 'The requester service block changed. Refresh and review the complete same-day group';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM unnest(v_assignment_ids) AS selected_id
    LEFT JOIN public.assignments a ON a.id = selected_id
    LEFT JOIN public.schedules s ON s.id = a.schedule_id
    WHERE a.id IS NULL
       OR a.servant_id IS DISTINCT FROM req.requester_servant_id
       OR s.service_date IS DISTINCT FROM v_seed_schedule.service_date
       OR s.location_id IS DISTINCT FROM v_seed_schedule.location_id
       OR s.status <> 'published'
       OR (s.service_date + s.start_time) AT TIME ZONE 'Asia/Jakarta' <= pg_catalog.now()
  ) THEN
    RAISE EXCEPTION 'One or more services in the replacement request are no longer published or upcoming';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM unnest(v_assignment_ids) AS selected_id
    LEFT JOIN public.assignments a ON a.id = selected_id
    LEFT JOIN public.schedules s ON s.id = a.schedule_id
    WHERE a.id IS NULL
       OR a.servant_id IS DISTINCT FROM req.requester_servant_id
       OR s.service_date IS DISTINCT FROM v_seed_schedule.service_date
       OR s.location_id IS DISTINCT FROM v_seed_schedule.location_id
       OR s.status <> 'published'
       OR (s.service_date + s.start_time) AT TIME ZONE 'Asia/Jakarta' <= pg_catalog.now()
  ) THEN
    RAISE EXCEPTION 'One or more services in the replacement request are no longer published or upcoming';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.assignments a
    JOIN public.schedules s ON s.id = a.schedule_id
    WHERE a.servant_id = req.requester_servant_id
      AND s.service_date = v_seed_schedule.service_date
      AND s.location_id <> v_seed_schedule.location_id
  ) THEN
    RAISE EXCEPTION 'The requester has a same-day assignment at another church. Resolve the schedule conflict first';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.assignments a
    JOIN public.schedules s ON s.id = a.schedule_id
    WHERE a.servant_id = new_servant.id
      AND s.service_date = v_seed_schedule.service_date
      AND s.location_id <> v_seed_schedule.location_id
  ) THEN
    RAISE EXCEPTION 'Replacement servant already serves at another church on this date';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.assignments source_a
    JOIN public.schedules source_s ON source_s.id = source_a.schedule_id
    JOIN public.assignments candidate_a ON candidate_a.servant_id = new_servant.id
    JOIN public.schedules candidate_s ON candidate_s.id = candidate_a.schedule_id
    WHERE source_a.id = ANY(v_assignment_ids)
      AND candidate_s.service_date = source_s.service_date
      AND (
        candidate_s.id = source_s.id
        OR (
          source_s.start_time < candidate_s.end_time
          AND source_s.end_time > candidate_s.start_time
        )
      )
  ) THEN
    RAISE EXCEPTION 'Replacement servant already has a role in or an overlapping service with this group';
  END IF;

  SELECT count(DISTINCT s.id)
    INTO v_schedule_count
  FROM public.assignments a
  JOIN public.schedules s ON s.id = a.schedule_id
  WHERE a.servant_id = new_servant.id
    AND s.service_date = v_seed_schedule.service_date;

  SELECT count(DISTINCT s.id)
    INTO v_bundle_schedule_count
  FROM public.assignments a
  JOIN public.schedules s ON s.id = a.schedule_id
  WHERE a.id = ANY(v_assignment_ids);

  IF v_schedule_count + v_bundle_schedule_count > 4 THEN
    RAISE EXCEPTION 'The replacement would exceed the four-services-per-day limit';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.assignments source_a
    JOIN public.schedules source_s ON source_s.id = source_a.schedule_id
    WHERE source_a.id = ANY(v_assignment_ids)
      AND NOT EXISTS (
        SELECT 1
        FROM public.servant_location_roles lr
        WHERE lr.servant_id = new_servant.id
          AND lr.location_id = source_s.location_id
          AND lr.role = source_a.role
      )
  ) THEN
    RAISE EXCEPTION 'Replacement servant is not qualified for every role in this service group';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.assignments source_a
    JOIN public.schedules source_s ON source_s.id = source_a.schedule_id
    WHERE source_a.id = ANY(v_assignment_ids)
      AND NOT public.gms_servant_matches_preferences(
        new_servant.id,
        source_s.service_date,
        source_s.location_id,
        source_s.service_name,
        source_s.start_time,
        source_s.end_time
      )
  ) THEN
    RAISE EXCEPTION 'Replacement servant does not meet the eligibility rules for every service in this group';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.servant_availability av
    WHERE av.servant_id = new_servant.id
      AND av.service_date = v_seed_schedule.service_date
      AND av.status = 'unavailable'
  ) OR (
    NOT EXISTS (
      SELECT 1 FROM public.servant_availability av
      WHERE av.servant_id = new_servant.id
        AND av.service_date = v_seed_schedule.service_date
        AND av.status = 'available'
    )
    AND EXISTS (
      SELECT 1
      FROM public.servant_availability_rules r
      WHERE r.servant_id = new_servant.id
        AND r.status = 'unavailable'
        AND r.effective_from <= v_seed_schedule.service_date
        AND (r.effective_until IS NULL OR r.effective_until >= v_seed_schedule.service_date)
        AND public.gms_availability_rule_matches(r, v_seed_schedule.service_date)
    )
  ) THEN
    RAISE EXCEPTION 'Replacement servant is unavailable on the requested service date';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.assignments a
    JOIN public.schedules s ON s.id = a.schedule_id
    WHERE a.servant_id = new_servant.id
      AND s.service_date IN (v_seed_schedule.service_date - 1, v_seed_schedule.service_date + 1)
  ) THEN
    RAISE EXCEPTION 'The replacement would violate the no-consecutive-days serving rule';
  END IF;

  SELECT string_agg(s.service_name, ', ' ORDER BY s.start_time, s.service_name)
    INTO v_service_names
  FROM public.assignments a
  JOIN public.schedules s ON s.id = a.schedule_id
  WHERE a.id = ANY(v_assignment_ids);

  -- One atomic assignment update: existing assignment guards still run for
  -- every row, while a single request/notification represents the whole block.
  UPDATE public.assignments
     SET servant_id = new_servant.id,
         confirmation_status = 'pending'
   WHERE id = ANY(v_assignment_ids);

  UPDATE public.serving_requests
     SET status = 'approved',
         replacement_servant_id = new_servant.id,
         reviewed_by = auth.uid(),
         reviewed_at = pg_catalog.now()
   WHERE id = req.id;

  IF old_servant.auth_user_id IS NOT NULL THEN
    INSERT INTO public.serving_notifications
      (recipient_user_id, title, body, notification_type, schedule_id, request_id)
    VALUES (
      old_servant.auth_user_id,
      'Replacement found',
      'Your assignments for ' || v_service_names || ' at ' || v_seed_schedule.service_date ||
        ' have been covered by ' || new_servant.full_name || '.',
      'replacement_found',
      v_seed_schedule.id,
      req.id
    );
  END IF;

  IF new_servant.auth_user_id IS NOT NULL THEN
    INSERT INTO public.serving_notifications
      (recipient_user_id, title, body, notification_type, schedule_id, request_id)
    VALUES (
      new_servant.auth_user_id,
      'New serving assignment',
      'You have been assigned as replacement for ' || old_servant.full_name ||
        ' in ' || v_service_names || ' at ' || v_seed_schedule.service_date ||
        '. Please confirm all your assignments.',
      'replacement_assigned',
      v_seed_schedule.id,
      req.id
    );
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION gms_internal.admin_resolve_replacement(uuid, uuid)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION gms_internal.admin_resolve_replacement(uuid, uuid)
  TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;