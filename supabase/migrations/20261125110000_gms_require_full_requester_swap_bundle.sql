CREATE OR REPLACE FUNCTION gms_internal.create_grouped_swap_offer(
  p_source_assignment_ids uuid[],
  p_target_servant_id uuid,
  p_target_service_date date,
  p_target_location_id uuid,
  p_details text DEFAULT ''
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_requester_id uuid;
  v_source public.assignments%rowtype;
  v_source_schedule public.schedules%rowtype;
  v_source_count integer;
  v_target_count integer;
  v_request_id uuid;
  v_offer_id uuid;
  v_expected_ids uuid[];
BEGIN
  SELECT s.id INTO v_requester_id
  FROM public.servants s
  WHERE s.auth_user_id=auth.uid() AND coalesce(s.active,false)
  LIMIT 1;
  IF v_requester_id IS NULL THEN RAISE EXCEPTION 'Your servant profile is unavailable'; END IF;
  IF coalesce(cardinality(p_source_assignment_ids),0) NOT BETWEEN 1 AND 4
     OR (SELECT count(DISTINCT x) FROM unnest(p_source_assignment_ids) x) <> cardinality(p_source_assignment_ids) THEN
    RAISE EXCEPTION 'Select between one and four different services for your offer';
  END IF;

  SELECT a.* INTO v_source FROM public.assignments a
  WHERE a.id=p_source_assignment_ids[1] AND a.servant_id=v_requester_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Your source assignment is no longer available'; END IF;
  SELECT * INTO v_source_schedule FROM public.schedules
  WHERE id=v_source.schedule_id FOR UPDATE;
  IF v_source_schedule.status<>'published'
     OR (v_source_schedule.service_date+v_source_schedule.start_time) AT TIME ZONE 'Asia/Jakarta'<=now() THEN
    RAISE EXCEPTION 'Your source service must still be published and in the future';
  END IF;

  -- Every later upcoming service assigned to the requester at this church/date
  -- is mandatory in the exchange bundle; clients cannot submit a partial bundle.
  SELECT array_agg(a.id ORDER BY s.start_time,a.id) INTO v_expected_ids
  FROM public.assignments a
  JOIN public.schedules s ON s.id=a.schedule_id
  WHERE a.servant_id=v_requester_id
    AND s.service_date=v_source_schedule.service_date
    AND s.location_id=v_source_schedule.location_id
    AND s.status='published'
    AND s.start_time>=v_source_schedule.start_time
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>now();
  IF v_expected_ids IS DISTINCT FROM p_source_assignment_ids THEN
    RAISE EXCEPTION 'Your offer must include all your remaining upcoming services at this church on this date';
  END IF;

  SELECT count(*) INTO v_source_count
  FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
  WHERE a.id=ANY(p_source_assignment_ids) AND a.servant_id=v_requester_id
    AND s.service_date=v_source_schedule.service_date AND s.location_id=v_source_schedule.location_id
    AND s.status='published'
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>now();
  IF v_source_count<>cardinality(p_source_assignment_ids) THEN
    RAISE EXCEPTION 'One or more selected services are no longer available';
  END IF;
  IF p_target_service_date=v_source_schedule.service_date THEN RAISE EXCEPTION 'Choose a different service date'; END IF;

  IF EXISTS (
    SELECT 1 FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.servant_id=v_requester_id AND s.service_date=p_target_service_date
      AND s.location_id<>p_target_location_id
  ) THEN RAISE EXCEPTION 'You already have a service at another church on the date you would receive this swap'; END IF;
  IF EXISTS (
    SELECT 1 FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.servant_id=p_target_servant_id AND s.service_date=v_source_schedule.service_date
      AND s.location_id<>v_source_schedule.location_id
  ) THEN RAISE EXCEPTION 'The selected servant already has a service at another church on the date they would receive your service'; END IF;

  SELECT count(*) INTO v_target_count
  FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
  WHERE a.servant_id=p_target_servant_id AND s.service_date=p_target_service_date
    AND s.location_id=p_target_location_id AND s.status='published'
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>now();
  IF v_target_count NOT BETWEEN 1 AND 4 THEN
    RAISE EXCEPTION 'The selected servant must have between one and four upcoming published services at that church and date';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.serving_requests r
    WHERE r.status='pending' AND (
      r.assignment_id=ANY(p_source_assignment_ids)
      OR r.target_assignment_id IN (
        SELECT a.id FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
        WHERE a.servant_id=p_target_servant_id AND s.service_date=p_target_service_date AND s.location_id=p_target_location_id
      )
    )
  ) THEN RAISE EXCEPTION 'A pending request already involves one of these assignments'; END IF;

  INSERT INTO public.serving_requests
    (schedule_id,assignment_id,requester_servant_id,request_type,details,status,target_schedule_id,target_assignment_id,target_servant_id)
  SELECT v_source.schedule_id,v_source.id,v_requester_id,'swap',coalesce(p_details,''),'pending',s.id,a.id,p_target_servant_id
  FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
  WHERE a.servant_id=p_target_servant_id AND s.service_date=p_target_service_date
    AND s.location_id=p_target_location_id AND s.status='published'
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>now()
  ORDER BY s.start_time,a.id LIMIT 1 RETURNING id INTO v_request_id;

  INSERT INTO public.grouped_swap_offers
    (request_id,target_servant_id,target_service_date,target_location_id,source_assignment_ids)
  VALUES (v_request_id,p_target_servant_id,p_target_service_date,p_target_location_id,p_source_assignment_ids)
  RETURNING id INTO v_offer_id;

  INSERT INTO public.grouped_swap_offer_items(offer_id,target_assignment_id)
  SELECT v_offer_id,a.id FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
  WHERE a.servant_id=p_target_servant_id AND s.service_date=p_target_service_date
    AND s.location_id=p_target_location_id AND s.status='published'
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>now();
  RETURN v_offer_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.create_grouped_swap_offer(
  p_source_assignment_ids uuid[],
  p_target_servant_id uuid,
  p_target_service_date date,
  p_target_location_id uuid,
  p_details text DEFAULT ''
) RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $function$
  SELECT gms_internal.create_grouped_swap_offer($1,$2,$3,$4,$5)
$function$;
