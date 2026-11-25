BEGIN;
CREATE OR REPLACE FUNCTION public.admin_execute_grouped_swap_offer(p_offer_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_offer public.grouped_swap_offers%rowtype;
  v_req public.serving_requests%rowtype;
  v_source public.assignments%rowtype;
  v_source_schedule public.schedules%rowtype;
  v_target_servant_user uuid;
  v_requester_user uuid;
  v_target_schedule_id uuid;
  v_selected_count integer;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Only administrators can execute swap offers'; END IF;
  SELECT * INTO v_offer FROM public.grouped_swap_offers WHERE id=p_offer_id FOR UPDATE;
  IF NOT FOUND OR v_offer.response_status <> 'accepted' THEN
    RAISE EXCEPTION 'The recipient must accept the swap offer before administrator approval';
  END IF;
  SELECT * INTO v_req FROM public.serving_requests WHERE id=v_offer.request_id AND status='pending' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'The swap request is no longer pending'; END IF;
  SELECT * INTO v_source FROM public.assignments WHERE id=v_req.assignment_id FOR UPDATE;
  SELECT * INTO v_source_schedule FROM public.schedules WHERE id=v_source.schedule_id FOR UPDATE;
  IF v_source.servant_id IS DISTINCT FROM v_req.requester_servant_id
     OR v_source_schedule.status <> 'published'
     OR (v_source_schedule.service_date+v_source_schedule.start_time) AT TIME ZONE 'Asia/Jakarta' <= now() THEN
    RAISE EXCEPTION 'The original assignment is no longer valid or upcoming';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.grouped_swap_offer_items i
    JOIN public.assignments a ON a.id=i.target_assignment_id
    JOIN public.schedules s ON s.id=a.schedule_id
    WHERE i.offer_id=p_offer_id AND a.servant_id IS DISTINCT FROM v_offer.target_servant_id
  ) THEN RAISE EXCEPTION 'A target assignment changed after the offer was created'; END IF;
  IF EXISTS (
    SELECT 1 FROM unnest(v_offer.selected_assignment_ids) x
    LEFT JOIN public.grouped_swap_offer_items i
      ON i.offer_id=p_offer_id AND i.target_assignment_id=x
    WHERE i.target_assignment_id IS NULL
  ) THEN RAISE EXCEPTION 'The accepted selection contains a service outside this offer'; END IF;

  SELECT count(*) INTO v_selected_count FROM unnest(v_offer.selected_assignment_ids);
  IF v_selected_count < 1 OR v_selected_count > 4 THEN RAISE EXCEPTION 'Invalid selected service count'; END IF;

  IF EXISTS (
    SELECT 1 FROM public.assignments a
    JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.servant_id=v_req.requester_servant_id
      AND s.service_date=v_offer.target_service_date
      AND s.location_id <> v_offer.target_location_id
  ) OR EXISTS (
    SELECT 1 FROM public.assignments a
    JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.servant_id=v_offer.target_servant_id
      AND s.service_date=v_source_schedule.service_date
      AND s.location_id <> v_source_schedule.location_id
  ) THEN
    RAISE EXCEPTION 'The grouped swap would create a same-day assignment at another church';
  END IF;

  IF (
    SELECT count(*) FROM public.assignments a
    JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.servant_id=v_offer.target_servant_id
      AND s.service_date=v_source_schedule.service_date
  ) + 1 > 4 THEN
    RAISE EXCEPTION 'The grouped swap would exceed four services for the recipient on the source date';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.assignments a
    JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.servant_id=v_req.requester_servant_id
      AND s.service_date IN (v_offer.target_service_date - 1, v_offer.target_service_date + 1)
  ) OR EXISTS (
    SELECT 1 FROM public.assignments a
    JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.servant_id=v_offer.target_servant_id
      AND s.service_date IN (v_source_schedule.service_date - 1, v_source_schedule.service_date + 1)
  ) THEN
    RAISE EXCEPTION 'The grouped swap would violate the no-consecutive-days serving rule';
  END IF;

  IF (
    SELECT count(*) FROM public.assignments a
    JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.servant_id=v_req.requester_servant_id
      AND s.service_date=v_offer.target_service_date
      AND a.id <> ALL(v_offer.selected_assignment_ids)
  ) + v_selected_count > 4 THEN
    RAISE EXCEPTION 'The grouped swap would exceed four services for the requester on the target date';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.assignments a
    JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.id=v_source.id
      AND NOT EXISTS (
        SELECT 1 FROM public.servant_location_roles lr
        WHERE lr.servant_id=v_offer.target_servant_id
          AND lr.location_id=s.location_id
          AND lr.role=a.role
      )
  ) OR EXISTS (
    SELECT 1 FROM public.assignments a
    JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.id=ANY(v_offer.selected_assignment_ids)
      AND NOT EXISTS (
        SELECT 1 FROM public.servant_location_roles lr
        WHERE lr.servant_id=v_req.requester_servant_id
          AND lr.location_id=s.location_id
          AND lr.role=a.role
      )
  ) THEN
    RAISE EXCEPTION 'A servant is not qualified for one or more incoming roles at the destination church';
  END IF;

  -- Lock every selected schedule and assignment in stable order before mutation.
  PERFORM s.id FROM public.schedules s
  JOIN public.assignments a ON a.schedule_id=s.id
  WHERE a.id=ANY(v_offer.selected_assignment_ids) OR s.id=v_source_schedule.id
  ORDER BY s.id FOR UPDATE OF s;
  PERFORM a.id FROM public.assignments a
  WHERE a.id=ANY(v_offer.selected_assignment_ids) OR a.id=v_source.id
  ORDER BY a.id FOR UPDATE;

  -- Re-read the locked rows and revalidate membership after acquiring locks;
  -- the pre-lock preview is not trusted as an execution snapshot.
  SELECT * INTO v_source FROM public.assignments WHERE id=v_req.assignment_id;
  IF v_source.id IS NULL
     OR v_source.servant_id IS DISTINCT FROM v_req.requester_servant_id THEN
    RAISE EXCEPTION 'The original assignment changed while preparing the grouped swap';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM unnest(v_offer.selected_assignment_ids) selected_id
    LEFT JOIN public.grouped_swap_offer_items i
      ON i.offer_id=p_offer_id AND i.target_assignment_id=selected_id
    LEFT JOIN public.assignments a ON a.id=selected_id
    LEFT JOIN public.schedules s ON s.id=a.schedule_id
    WHERE i.target_assignment_id IS NULL
       OR a.servant_id IS DISTINCT FROM v_offer.target_servant_id
       OR s.service_date IS DISTINCT FROM v_offer.target_service_date
       OR s.location_id IS DISTINCT FROM v_offer.target_location_id
       OR s.status <> 'published'
       OR (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta' <= now()
  ) THEN
    RAISE EXCEPTION 'A selected target service changed while preparing the grouped swap';
  END IF;

  -- Every accepted target service moves to the requester; the target servant
  -- receives the requester's original service. The transaction is all-or-nothing.
  UPDATE public.assignments SET servant_id=v_req.requester_servant_id,
    confirmation_status='pending'
  WHERE id=ANY(v_offer.selected_assignment_ids);
  UPDATE public.assignments SET servant_id=v_offer.target_servant_id,
    confirmation_status='pending'
  WHERE id=v_source.id;

  SELECT auth_user_id INTO v_target_servant_user FROM public.servants WHERE id=v_offer.target_servant_id;
  SELECT auth_user_id INTO v_requester_user FROM public.servants WHERE id=v_req.requester_servant_id;
  SELECT schedule_id INTO v_target_schedule_id FROM public.assignments WHERE id=ANY(v_offer.selected_assignment_ids) ORDER BY schedule_id LIMIT 1;
  IF v_target_servant_user IS NOT NULL THEN
    INSERT INTO public.serving_notifications
      (recipient_user_id,title,body,notification_type,schedule_id,is_read,event_key)
    VALUES (v_target_servant_user,'Grouped swap completed',
      'Your accepted swap was completed. You received the original service from the requester and kept any services you did not select.',
      'swap',v_source.schedule_id,false,
      'grouped-swap-target:'||p_offer_id::text)
    ON CONFLICT (event_key) WHERE event_key IS NOT NULL DO NOTHING;
  END IF;
  IF v_requester_user IS NOT NULL THEN
    INSERT INTO public.serving_notifications
      (recipient_user_id,title,body,notification_type,schedule_id,is_read,event_key)
    VALUES (v_requester_user,'Grouped swap completed',
      'Your accepted swap was completed. Review all updated assignments in your schedule.',
      'swap',v_target_schedule_id,false,
      'grouped-swap-requester:'||p_offer_id::text)
    ON CONFLICT (event_key) WHERE event_key IS NOT NULL DO NOTHING;
  END IF;
  UPDATE public.serving_requests SET status='approved',reviewed_by=auth.uid(),reviewed_at=now()
  WHERE id=v_req.id;
END;
$function$;
COMMIT;
