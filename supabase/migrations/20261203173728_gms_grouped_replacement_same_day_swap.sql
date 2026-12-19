-- Support a single replacement request for a servant's complete upcoming
-- same-day service block, and allow complete same-day swaps between blocks
-- at the same church as well as between different local churches.
BEGIN;

ALTER TABLE public.serving_requests
  ADD COLUMN IF NOT EXISTS assignment_ids uuid[] NOT NULL DEFAULT '{}';

COMMENT ON COLUMN public.serving_requests.assignment_ids IS
  'All source assignment IDs included in one replacement request. Empty means a legacy single-assignment request.';

CREATE OR REPLACE FUNCTION gms_internal.create_replacement_request_bundle(
  p_assignment_ids uuid[],
  p_details text DEFAULT ''
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_requester_id uuid;
  v_source_assignment public.assignments%rowtype;
  v_source_schedule public.schedules%rowtype;
  v_expected_ids uuid[];
  v_request_id uuid;
  v_count integer;
BEGIN
  SELECT sv.id INTO v_requester_id
  FROM public.servants sv
  WHERE sv.auth_user_id = auth.uid()
    AND coalesce(sv.active, false)
  LIMIT 1;

  IF v_requester_id IS NULL THEN
    RAISE EXCEPTION 'Your active servant profile could not be found';
  END IF;

  IF coalesce(cardinality(p_assignment_ids), 0) NOT BETWEEN 1 AND 4
     OR (SELECT count(DISTINCT selected_id) FROM unnest(p_assignment_ids) AS selected(selected_id)) <> cardinality(p_assignment_ids) THEN
    RAISE EXCEPTION 'A replacement request must include between one and four different services';
  END IF;

  SELECT a.* INTO v_source_assignment
  FROM public.assignments a
  WHERE a.id = p_assignment_ids[1]
    AND a.servant_id = v_requester_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The selected service assignment is no longer available';
  END IF;

  SELECT s.* INTO v_source_schedule
  FROM public.schedules s
  WHERE s.id = v_source_assignment.schedule_id
  FOR UPDATE;

  IF v_source_schedule.id IS NULL
     OR v_source_schedule.status <> 'published'
     OR (v_source_schedule.service_date + v_source_schedule.start_time) AT TIME ZONE 'Asia/Jakarta' <= pg_catalog.now() THEN
    RAISE EXCEPTION 'The selected service must still be published and in the future';
  END IF;

  -- Lock all same-day source schedules/assignments in a stable order before
  -- calculating the required complete block.
  PERFORM s.id
  FROM public.schedules s
  WHERE s.service_date = v_source_schedule.service_date
    AND s.location_id = v_source_schedule.location_id
  ORDER BY s.id
  FOR UPDATE OF s;

  PERFORM a.id
  FROM public.assignments a
  JOIN public.schedules s ON s.id = a.schedule_id
  WHERE a.servant_id = v_requester_id
    AND s.service_date = v_source_schedule.service_date
    AND s.location_id = v_source_schedule.location_id
    AND s.status = 'published'
    AND (s.service_date + s.start_time) AT TIME ZONE 'Asia/Jakarta' > pg_catalog.now()
    AND a.confirmation_status IS DISTINCT FROM 'declined'
  ORDER BY a.id
  FOR UPDATE OF a;

  SELECT array_agg(a.id ORDER BY s.start_time, a.id)
    INTO v_expected_ids
  FROM public.assignments a
  JOIN public.schedules s ON s.id = a.schedule_id
  WHERE a.servant_id = v_requester_id
    AND s.service_date = v_source_schedule.service_date
    AND s.location_id = v_source_schedule.location_id
    AND s.status = 'published'
    AND (s.service_date + s.start_time) AT TIME ZONE 'Asia/Jakarta' > pg_catalog.now()
    AND a.confirmation_status IS DISTINCT FROM 'declined';

  IF v_expected_ids IS DISTINCT FROM p_assignment_ids THEN
    RAISE EXCEPTION 'Select the complete set of your upcoming published services at this church on the same date';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.assignments a
    JOIN public.schedules s ON s.id = a.schedule_id
    WHERE a.servant_id = v_requester_id
      AND s.service_date = v_source_schedule.service_date
      AND s.location_id <> v_source_schedule.location_id
  ) THEN
    RAISE EXCEPTION 'Your existing same-day assignments span more than one church. Ask an administrator to review the schedule';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.serving_requests r
    WHERE r.status = 'pending'
      AND (
        r.assignment_id = ANY(p_assignment_ids)
        OR r.target_assignment_id = ANY(p_assignment_ids)
        OR coalesce(r.assignment_ids, '{}'::uuid[]) && p_assignment_ids
        OR r.schedule_id IN (
          SELECT a.schedule_id FROM public.assignments a WHERE a.id = ANY(p_assignment_ids)
        )
        OR r.target_schedule_id IN (
          SELECT a.schedule_id FROM public.assignments a WHERE a.id = ANY(p_assignment_ids)
        )
      )
  ) THEN
    RAISE EXCEPTION 'A pending request already involves one of these services';
  END IF;

  INSERT INTO public.serving_requests (
    schedule_id,
    assignment_id,
    assignment_ids,
    requester_servant_id,
    request_type,
    details,
    status
  )
  VALUES (
    v_source_assignment.schedule_id,
    v_source_assignment.id,
    p_assignment_ids,
    v_requester_id,
    'replacement',
    coalesce(p_details, ''),
    'pending'
  )
  RETURNING id INTO v_request_id;

  RETURN v_request_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.create_replacement_request_bundle(
  p_assignment_ids uuid[],
  p_details text DEFAULT ''
)
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $wrapper$
  SELECT gms_internal.create_replacement_request_bundle($1, $2);
$wrapper$;

REVOKE ALL ON FUNCTION gms_internal.create_replacement_request_bundle(uuid[], text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION gms_internal.create_replacement_request_bundle(uuid[], text)
  TO postgres;

REVOKE ALL ON FUNCTION public.create_replacement_request_bundle(uuid[], text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_replacement_request_bundle(uuid[], text)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_resolve_replacement(
  p_request_id uuid,
  p_replacement_servant_id uuid
)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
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

  SELECT a.* INTO v_seed_assignment
  FROM public.assignments a
  WHERE a.id = v_assignment_ids[1]
    AND a.servant_id = req.requester_servant_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The original assignment has already changed';
  END IF;

  SELECT s.* INTO v_seed_schedule
  FROM public.schedules s
  WHERE s.id = v_seed_assignment.schedule_id
  FOR UPDATE;

  IF v_seed_schedule.id IS NULL THEN
    RAISE EXCEPTION 'The original schedule could not be found';
  END IF;

  PERFORM s.id
  FROM public.schedules s
  WHERE s.service_date = v_seed_schedule.service_date
    AND s.location_id = v_seed_schedule.location_id
  ORDER BY s.id
  FOR UPDATE OF s;

  PERFORM a.id
  FROM public.assignments a
  JOIN public.schedules s ON s.id = a.schedule_id
  WHERE a.id = ANY(v_assignment_ids)
     OR (
       a.servant_id = req.requester_servant_id
       AND s.service_date = v_seed_schedule.service_date
       AND s.location_id = v_seed_schedule.location_id
     )
  ORDER BY a.id
  FOR UPDATE OF a;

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
    FROM public.assignments a
    JOIN public.schedules s ON s.id = a.schedule_id
    WHERE a.servant_id = req.requester_servant_id
      AND s.service_date = v_seed_schedule.service_date
      AND s.location_id <> v_seed_schedule.location_id
  ) THEN
    RAISE EXCEPTION 'The requester has a same-day assignment at another church. Resolve the schedule conflict first';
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

  IF new_servant.id = old_servant.id THEN
    RAISE EXCEPTION 'Choose a different replacement servant';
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

REVOKE ALL ON FUNCTION public.admin_resolve_replacement(uuid, uuid)
  FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_resolve_replacement(uuid, uuid)
  TO authenticated;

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
     OR v_first_schedule_id = v_second_schedule_id
     OR v_first_schedule.service_date <> v_second_schedule.service_date THEN
    RAISE EXCEPTION 'Choose assignments from two different services on the same service date';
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
     THEN
    RAISE EXCEPTION 'A complete swap requires each servant to have one non-overlapping block of at most four services at one church';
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
  'Admin-only atomic same-day exchange of both servants'' complete assignment blocks. Each servant must retain a single church location for that date; the two blocks may be at the same or different churches. Validates published future services, one church per servant, qualifications, availability exceptions, preferences, pending requests, no consecutive days, non-overlap and four-services-per-day.';

COMMIT;