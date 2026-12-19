-- Transfer the complete same-day replacement bundle atomically.
-- The request's assignment_ids is authoritative; assignment_id remains its
-- primary/first assignment for compatibility with existing request readers.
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
  source_assignment public.assignments%rowtype;
  source_schedule public.schedules%rowtype;
  old_servant public.servants%rowtype;
  new_servant public.servants%rowtype;
  v_assignment_ids uuid[];
  v_expected_ids uuid[];
  v_assignment_count integer;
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
     OR (SELECT count(DISTINCT selected_id)
         FROM unnest(v_assignment_ids) AS selected(selected_id))
        <> cardinality(v_assignment_ids)
     OR v_assignment_ids[1] IS DISTINCT FROM req.assignment_id THEN
    RAISE EXCEPTION 'Replacement request has an invalid service bundle';
  END IF;

  SELECT * INTO source_assignment
  FROM public.assignments
  WHERE id = req.assignment_id
  FOR UPDATE;

  SELECT * INTO source_schedule
  FROM public.schedules
  WHERE id = req.schedule_id
  FOR UPDATE;

  SELECT * INTO old_servant
  FROM public.servants
  WHERE id = req.requester_servant_id;

  SELECT * INTO new_servant
  FROM public.servants
  WHERE id = p_replacement_servant_id
    AND active = true;

  IF source_assignment.id IS NULL OR source_schedule.id IS NULL
     OR old_servant.id IS NULL OR new_servant.id IS NULL THEN
    RAISE EXCEPTION 'Schedule, assignment or servant not found';
  END IF;

  IF source_assignment.servant_id <> req.requester_servant_id THEN
    RAISE EXCEPTION 'Original assignment has already changed';
  END IF;

  IF source_assignment.schedule_id <> req.schedule_id THEN
    RAISE EXCEPTION 'Replacement request does not point to its original schedule';
  END IF;

  IF new_servant.id = old_servant.id THEN
    RAISE EXCEPTION 'Choose a different replacement servant';
  END IF;

  -- Lock the requested rows in a stable order before validating and updating.
  PERFORM a.id
  FROM public.assignments a
  WHERE a.id = ANY(v_assignment_ids)
  ORDER BY a.id
  FOR UPDATE;

  SELECT count(*) INTO v_assignment_count
  FROM public.assignments a
  JOIN public.schedules s ON s.id = a.schedule_id
  WHERE a.id = ANY(v_assignment_ids)
    AND a.servant_id = req.requester_servant_id
    AND s.status = 'published'
    AND s.service_date = source_schedule.service_date
    AND s.location_id = source_schedule.location_id
    AND (s.service_date + s.start_time) AT TIME ZONE 'Asia/Jakarta' > pg_catalog.now();

  IF v_assignment_count <> cardinality(v_assignment_ids) THEN
    RAISE EXCEPTION 'One or more requested services have changed, are no longer published, or are no longer assigned to the requester';
  END IF;

  SELECT array_agg(a.id ORDER BY s.start_time, a.id)
    INTO v_expected_ids
  FROM public.assignments a
  JOIN public.schedules s ON s.id = a.schedule_id
  WHERE a.servant_id = req.requester_servant_id
    AND s.service_date = source_schedule.service_date
    AND s.location_id = source_schedule.location_id
    AND s.status = 'published'
    AND (s.service_date + s.start_time) AT TIME ZONE 'Asia/Jakarta' > pg_catalog.now()
    AND a.confirmation_status IS DISTINCT FROM 'declined';

  IF v_expected_ids IS DISTINCT FROM v_assignment_ids THEN
    RAISE EXCEPTION 'The replacement request no longer contains the complete same-day service group. Refresh and resubmit the request';
  END IF;

  -- The replacement servant must not already hold another role in any
  -- schedule being transferred.
  IF EXISTS (
    SELECT 1
    FROM public.assignments existing
    JOIN public.schedules existing_schedule ON existing_schedule.id = existing.schedule_id
    JOIN public.assignments selected ON selected.id = ANY(v_assignment_ids)
    WHERE existing.servant_id = new_servant.id
      AND existing.schedule_id = selected.schedule_id
      AND existing.id <> ALL(v_assignment_ids)
  ) THEN
    RAISE EXCEPTION 'Replacement servant already has another role in one of these services';
  END IF;

  -- A replacement cannot be split across churches on the same date.
  IF EXISTS (
    SELECT 1
    FROM public.assignments existing
    JOIN public.schedules existing_schedule ON existing_schedule.id = existing.schedule_id
    WHERE existing.servant_id = new_servant.id
      AND existing_schedule.service_date = source_schedule.service_date
      AND existing_schedule.location_id <> source_schedule.location_id
  ) THEN
    RAISE EXCEPTION 'Replacement servant already serves at another church on this date';
  END IF;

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
END;
$function$;

REVOKE ALL ON FUNCTION gms_internal.admin_resolve_replacement(uuid, uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION gms_internal.admin_resolve_replacement(uuid, uuid)
  TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
