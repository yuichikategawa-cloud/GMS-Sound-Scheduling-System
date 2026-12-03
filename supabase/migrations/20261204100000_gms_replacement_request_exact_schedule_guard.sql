-- Bind replacement requests to the exact schedule selected by the servant.
-- The legacy two-argument RPC remains available for older clients, but the
-- current client uses this explicit schedule-bound entry point.
BEGIN;

CREATE OR REPLACE FUNCTION public.create_replacement_request_bundle(
  p_schedule_id uuid,
  p_assignment_ids uuid[],
  p_details text DEFAULT ''
)
RETURNS uuid
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_requester_id uuid;
  v_first_assignment public.assignments%rowtype;
  v_schedule public.schedules%rowtype;
BEGIN
  SELECT sv.id INTO v_requester_id
  FROM public.servants sv
  WHERE sv.auth_user_id = auth.uid()
    AND coalesce(sv.active, false)
  LIMIT 1;

  IF v_requester_id IS NULL THEN
    RAISE EXCEPTION 'Your active servant profile could not be found';
  END IF;

  IF p_schedule_id IS NULL OR coalesce(cardinality(p_assignment_ids), 0) = 0 THEN
    RAISE EXCEPTION 'Select the service you want replaced before submitting the request';
  END IF;

  SELECT * INTO v_first_assignment
  FROM public.assignments
  WHERE id = p_assignment_ids[1]
    AND servant_id = v_requester_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The selected assignment is no longer assigned to you';
  END IF;

  SELECT * INTO v_schedule
  FROM public.schedules
  WHERE id = p_schedule_id;

  IF NOT FOUND OR v_schedule.status <> 'published'
     OR NOT EXISTS (
       SELECT 1
       FROM public.assignments selected
       WHERE selected.id = ANY(p_assignment_ids)
         AND selected.servant_id = v_requester_id
         AND selected.schedule_id = p_schedule_id
     )
     OR v_schedule.service_date IS DISTINCT FROM (
       SELECT seed.service_date
       FROM public.schedules seed
       WHERE seed.id = v_first_assignment.schedule_id
     )
     OR v_schedule.location_id IS DISTINCT FROM (
       SELECT seed.location_id
       FROM public.schedules seed
       WHERE seed.id = v_first_assignment.schedule_id
     ) THEN
    RAISE EXCEPTION 'The selected schedule does not match the requested assignment group. Refresh the schedule and try again';
  END IF;

  RETURN gms_internal.create_replacement_request_bundle(p_assignment_ids, p_details);
END;
$function$;

REVOKE ALL ON FUNCTION public.create_replacement_request_bundle(uuid, uuid[], text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_replacement_request_bundle(uuid, uuid[], text)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.gms_guard_replacement_request_assignment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_assignment public.assignments%rowtype;
  v_schedule public.schedules%rowtype;
BEGIN
  IF NEW.request_type = 'replacement'
     AND OLD.status = 'pending'
     AND NEW.status = 'approved' THEN
    SELECT * INTO v_assignment
    FROM public.assignments
    WHERE id = NEW.assignment_id;

    IF NOT FOUND
       OR v_assignment.servant_id IS DISTINCT FROM NEW.requester_servant_id THEN
      RAISE EXCEPTION 'Replacement request no longer points to the requester original assignment';
    END IF;

    SELECT * INTO v_schedule
    FROM public.schedules
    WHERE id = v_assignment.schedule_id;

    IF NOT FOUND OR v_schedule.id IS DISTINCT FROM NEW.schedule_id THEN
      RAISE EXCEPTION 'Replacement request schedule does not match its original assignment. No assignment was changed';
    END IF;

    IF coalesce(cardinality(NEW.assignment_ids), 0) > 0
       AND (
         NEW.assignment_id IS DISTINCT FROM NEW.assignment_ids[1]
         OR EXISTS (
           SELECT 1
           FROM unnest(NEW.assignment_ids) selected_id
           LEFT JOIN public.assignments a ON a.id = selected_id
           LEFT JOIN public.schedules s ON s.id = a.schedule_id
           WHERE a.id IS NULL
              OR a.servant_id IS DISTINCT FROM NEW.requester_servant_id
              OR s.service_date IS DISTINCT FROM v_schedule.service_date
              OR s.location_id IS DISTINCT FROM v_schedule.location_id
         )
       ) THEN
      RAISE EXCEPTION 'Replacement request contains an assignment outside the requesters selected service block';
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS serving_requests_guard_replacement_assignment
  ON public.serving_requests;

CREATE TRIGGER serving_requests_guard_replacement_assignment
BEFORE UPDATE OF status ON public.serving_requests
FOR EACH ROW
EXECUTE FUNCTION public.gms_guard_replacement_request_assignment();

REVOKE ALL ON FUNCTION public.gms_guard_replacement_request_assignment()
  FROM PUBLIC, anon, authenticated, service_role;

COMMIT;
