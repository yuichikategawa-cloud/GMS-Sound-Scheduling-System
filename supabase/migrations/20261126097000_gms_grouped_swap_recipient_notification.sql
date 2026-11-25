BEGIN;
CREATE OR REPLACE FUNCTION gms_internal.create_grouped_swap_offer(
  p_source_assignment_id uuid,
  p_target_servant_id uuid,
  p_target_service_date date,
  p_target_location_id uuid,
  p_details text DEFAULT ''
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_requester_id uuid;
  v_source public.assignments%rowtype;
  v_source_schedule public.schedules%rowtype;
  v_target_count integer;
  v_request_id uuid;
  v_offer_id uuid;
  v_target_user_id uuid;
  v_target_schedule_id uuid;
BEGIN
  SELECT s.id INTO v_requester_id
  FROM public.servants s
  WHERE s.auth_user_id = auth.uid() AND coalesce(s.active, false)
  LIMIT 1;
  IF v_requester_id IS NULL THEN
    RAISE EXCEPTION 'Your servant profile is unavailable';
  END IF;

  SELECT * INTO v_source FROM public.assignments
  WHERE id = p_source_assignment_id AND servant_id = v_requester_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Your source assignment is no longer available'; END IF;
  SELECT * INTO v_source_schedule FROM public.schedules WHERE id = v_source.schedule_id FOR UPDATE;
  IF v_source_schedule.status <> 'published'
     OR (v_source_schedule.service_date + v_source_schedule.start_time) AT TIME ZONE 'Asia/Jakarta' <= now() THEN
    RAISE EXCEPTION 'Your source service must still be published and in the future';
  END IF;
  IF p_target_service_date = v_source_schedule.service_date THEN
    RAISE EXCEPTION 'Choose a different service date';
  END IF;

  SELECT count(*) INTO v_target_count
  FROM public.assignments a
  JOIN public.schedules s ON s.id = a.schedule_id
  WHERE a.servant_id = p_target_servant_id
    AND s.service_date = p_target_service_date
    AND s.location_id = p_target_location_id
    AND s.status = 'published'
    AND (s.service_date + s.start_time) AT TIME ZONE 'Asia/Jakarta' > now();

  IF v_target_count < 1 OR v_target_count > 4 THEN
    RAISE EXCEPTION 'The selected servant must have between one and four upcoming published services at that church and date';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.serving_requests r
    WHERE r.status = 'pending'
      AND (r.assignment_id = p_source_assignment_id OR r.target_assignment_id IN (
        SELECT a.id FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
        WHERE a.servant_id=p_target_servant_id AND s.service_date=p_target_service_date AND s.location_id=p_target_location_id
      ))
  ) THEN RAISE EXCEPTION 'A pending request already involves one of these assignments'; END IF;

  INSERT INTO public.serving_requests
    (schedule_id, assignment_id, requester_servant_id, request_type, details, status,
     target_schedule_id, target_assignment_id, target_servant_id)
  SELECT v_source.schedule_id, v_source.id, v_requester_id, 'swap',
    coalesce(p_details, ''), 'pending',
    s.id, a.id, p_target_servant_id
  FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
  WHERE a.servant_id=p_target_servant_id
    AND s.service_date=p_target_service_date
    AND s.location_id=p_target_location_id
    AND s.status='published'
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta' > now()
  ORDER BY s.start_time, a.id
  LIMIT 1
  RETURNING id INTO v_request_id;

  INSERT INTO public.grouped_swap_offers
    (request_id,target_servant_id,target_service_date,target_location_id)
  VALUES (v_request_id,p_target_servant_id,p_target_service_date,p_target_location_id)
  RETURNING id INTO v_offer_id;

  INSERT INTO public.grouped_swap_offer_items(offer_id,target_assignment_id)
  SELECT v_offer_id,a.id
  FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
  WHERE a.servant_id=p_target_servant_id
    AND s.service_date=p_target_service_date AND s.location_id=p_target_location_id
    AND s.status='published'
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta' > now();
  GET DIAGNOSTICS v_target_count = ROW_COUNT;

  SELECT auth_user_id INTO v_target_user_id
  FROM public.servants WHERE id=p_target_servant_id;
  SELECT s.id INTO v_target_schedule_id
  FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
  WHERE a.servant_id=p_target_servant_id
    AND s.service_date=p_target_service_date AND s.location_id=p_target_location_id
    AND s.status='published'
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta' > now()
  ORDER BY s.start_time, a.id LIMIT 1;

  PERFORM public.gms_emit_serving_notification(
    v_target_user_id,
    'Grouped swap offer received',
    'A servant has offered to exchange their assignment for '||v_target_count::text||
      ' service(s) at '||coalesce((SELECT name FROM public.locations WHERE id=p_target_location_id),'your church')||
      ' on '||p_target_service_date::text||
      '. Open your Inbox to accept all services, choose individual services, or decline.',
    'swap',
    'grouped-swap-offer:'||v_offer_id::text,
    v_target_schedule_id,
    v_request_id
  );

  RETURN v_offer_id;
END;
$function$;
COMMIT;
