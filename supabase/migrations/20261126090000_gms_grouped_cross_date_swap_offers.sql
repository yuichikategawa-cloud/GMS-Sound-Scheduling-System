BEGIN;

CREATE TABLE public.grouped_swap_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL UNIQUE REFERENCES public.serving_requests(id) ON DELETE CASCADE,
  target_servant_id uuid NOT NULL REFERENCES public.servants(id),
  target_service_date date NOT NULL,
  target_location_id uuid NOT NULL REFERENCES public.locations(id),
  response_status text NOT NULL DEFAULT 'pending'
    CHECK (response_status IN ('pending', 'accepted', 'declined')),
  selected_assignment_ids uuid[] NOT NULL DEFAULT '{}',
  responded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (response_status = 'pending' AND cardinality(selected_assignment_ids) = 0 AND responded_at IS NULL)
    OR
    (response_status = 'accepted' AND cardinality(selected_assignment_ids) BETWEEN 1 AND 4 AND responded_at IS NOT NULL)
    OR
    (response_status = 'declined' AND cardinality(selected_assignment_ids) = 0 AND responded_at IS NOT NULL)
  )
);

CREATE TABLE public.grouped_swap_offer_items (
  offer_id uuid NOT NULL REFERENCES public.grouped_swap_offers(id) ON DELETE CASCADE,
  target_assignment_id uuid NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  PRIMARY KEY (offer_id, target_assignment_id),
  UNIQUE (target_assignment_id)
);

ALTER TABLE public.grouped_swap_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grouped_swap_offer_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "swap participants and admins read grouped offers"
ON public.grouped_swap_offers FOR SELECT TO authenticated
USING (
  public.is_admin()
  OR EXISTS (
    SELECT 1 FROM public.serving_requests r
    JOIN public.servants s ON s.id = r.requester_servant_id
    WHERE r.id = grouped_swap_offers.request_id
      AND s.auth_user_id = (SELECT auth.uid())
  )
  OR EXISTS (
    SELECT 1 FROM public.servants s
    WHERE s.id = grouped_swap_offers.target_servant_id
      AND s.auth_user_id = (SELECT auth.uid())
  )
);

CREATE POLICY "swap participants and admins read grouped offer items"
ON public.grouped_swap_offer_items FOR SELECT TO authenticated
USING (
  public.is_admin()
  OR EXISTS (
    SELECT 1 FROM public.grouped_swap_offers o
    JOIN public.serving_requests r ON r.id = o.request_id
    JOIN public.servants s ON s.id = r.requester_servant_id
    WHERE o.id = grouped_swap_offer_items.offer_id
      AND s.auth_user_id = (SELECT auth.uid())
  )
  OR EXISTS (
    SELECT 1 FROM public.grouped_swap_offers o
    JOIN public.servants s ON s.id = o.target_servant_id
    WHERE o.id = grouped_swap_offer_items.offer_id
      AND s.auth_user_id = (SELECT auth.uid())
  )
);

CREATE OR REPLACE FUNCTION public.create_grouped_swap_offer(
  p_source_assignment_id uuid,
  p_target_servant_id uuid,
  p_target_service_date date,
  p_target_location_id uuid,
  p_details text DEFAULT ''
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_requester_id uuid;
  v_source public.assignments%rowtype;
  v_source_schedule public.schedules%rowtype;
  v_target_count integer;
  v_request_id uuid;
  v_offer_id uuid;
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

  RETURN v_offer_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.respond_grouped_swap_offer(
  p_offer_id uuid,
  p_accept boolean,
  p_selected_assignment_ids uuid[] DEFAULT '{}'
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_offer public.grouped_swap_offers%rowtype;
  v_servant_id uuid;
  
  v_selected_count integer;
BEGIN
  SELECT s.id INTO v_servant_id FROM public.servants s
  WHERE s.auth_user_id=auth.uid() AND coalesce(s.active,false) LIMIT 1;
  SELECT * INTO v_offer FROM public.grouped_swap_offers
  WHERE id=p_offer_id FOR UPDATE;
  IF NOT FOUND OR v_offer.target_servant_id IS DISTINCT FROM v_servant_id
     OR v_offer.response_status <> 'pending' THEN
    RAISE EXCEPTION 'This swap offer is unavailable or no longer awaiting your response';
  END IF;
  IF NOT p_accept THEN
    UPDATE public.grouped_swap_offers SET response_status='declined',
      selected_assignment_ids='{}',responded_at=now() WHERE id=p_offer_id;
    UPDATE public.serving_requests SET status='declined',reviewed_at=now()
    WHERE id=v_offer.request_id AND status='pending';
    RETURN;
  END IF;

  SELECT count(DISTINCT x) INTO v_selected_count
  FROM unnest(coalesce(p_selected_assignment_ids,'{}')) x
  JOIN public.grouped_swap_offer_items i
    ON i.offer_id=p_offer_id AND i.target_assignment_id=x;
  IF v_selected_count < 1 OR v_selected_count > 4
     OR v_selected_count <> cardinality(coalesce(p_selected_assignment_ids,'{}')) THEN
    RAISE EXCEPTION 'Select one or more services from this offer';
  END IF;
  UPDATE public.grouped_swap_offers
  SET response_status='accepted',
      selected_assignment_ids=p_selected_assignment_ids,
      responded_at=now()
  WHERE id=p_offer_id;
END;
$function$;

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

REVOKE ALL ON FUNCTION public.create_grouped_swap_offer(uuid,uuid,date,uuid,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.respond_grouped_swap_offer(uuid,boolean,uuid[]) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.admin_execute_grouped_swap_offer(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_grouped_swap_offer(uuid,uuid,date,uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_grouped_swap_offer(uuid,boolean,uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_execute_grouped_swap_offer(uuid) TO authenticated;

COMMIT;
