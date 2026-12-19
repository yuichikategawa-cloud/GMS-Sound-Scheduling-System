-- Allow servant-facing grouped swap offers to exchange same-day blocks.
-- The recipient still accepts the offer and an administrator still approves
-- execution. Same-day exchange is committed atomically and retains existing
-- church, role, availability, preference, overlap, workload and adjacent-day
-- guards.
BEGIN;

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
  IF p_target_servant_id IS NULL OR p_target_servant_id = v_requester_id THEN
    RAISE EXCEPTION 'Choose another servant for the swap';
  END IF;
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

  -- Every upcoming published service assigned to the requester at this
  -- church/date is mandatory in the exchange bundle. The clicked service is
  -- only the entry point; it does not decide which other same-day services
  -- must be included.
  SELECT array_agg(a.id ORDER BY s.start_time,a.id) INTO v_expected_ids
  FROM public.assignments a
  JOIN public.schedules s ON s.id=a.schedule_id
  WHERE a.servant_id=v_requester_id
    AND s.service_date=v_source_schedule.service_date
    AND s.location_id=v_source_schedule.location_id
    AND s.status='published'
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>now();
  IF v_expected_ids IS DISTINCT FROM p_source_assignment_ids THEN
    RAISE EXCEPTION 'Your offer must include all your upcoming services at this church on this date';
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
  -- The swap may target the same service date. Source and recipient blocks
  -- are the assignments that will move; unrelated same-day assignments at a
  -- different church remain a hard conflict.
  IF EXISTS (
    SELECT 1 FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.servant_id=v_requester_id
      AND s.service_date=p_target_service_date
      AND s.location_id<>p_target_location_id
      AND NOT (
        s.service_date=v_source_schedule.service_date
        AND s.location_id=v_source_schedule.location_id
        AND a.id=ANY(p_source_assignment_ids)
      )
  ) THEN RAISE EXCEPTION 'You already have another assignment at a different church on the date you would receive this swap'; END IF;
  IF EXISTS (
    SELECT 1 FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.servant_id=p_target_servant_id
      AND s.service_date=v_source_schedule.service_date
      AND s.location_id<>v_source_schedule.location_id
      AND NOT (
        s.service_date=p_target_service_date
        AND s.location_id=p_target_location_id
      )
  ) THEN RAISE EXCEPTION 'The selected servant has another assignment at a different church on the date they would receive your service'; END IF;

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

CREATE OR REPLACE FUNCTION gms_internal.admin_execute_grouped_swap_offer(p_offer_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog','public'
AS $function$
DECLARE
  v_offer public.grouped_swap_offers%rowtype;
  v_req public.serving_requests%rowtype;
  v_source public.assignments%rowtype;
  v_source_schedule public.schedules%rowtype;
  v_source_ids uuid[];
  v_target_servant_user uuid;
  v_requester_user uuid;
  v_target_schedule_id uuid;
  v_selected_count integer;
  v_source_count integer;
  v_expected_source_ids uuid[];
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Only administrators can execute swap offers'; END IF;
  SELECT * INTO v_offer FROM public.grouped_swap_offers WHERE id=p_offer_id FOR UPDATE;
  IF NOT FOUND OR v_offer.response_status<>'accepted' THEN
    RAISE EXCEPTION 'The recipient must accept the swap offer before administrator approval';
  END IF;
  SELECT * INTO v_req FROM public.serving_requests WHERE id=v_offer.request_id AND status='pending' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'The swap request is no longer pending'; END IF;

  v_source_ids:=CASE WHEN cardinality(v_offer.source_assignment_ids)>0
    THEN v_offer.source_assignment_ids ELSE ARRAY[v_req.assignment_id]::uuid[] END;
  IF cardinality(v_source_ids) NOT BETWEEN 1 AND 4
     OR (SELECT count(DISTINCT x) FROM unnest(v_source_ids) x)<>cardinality(v_source_ids) THEN
    RAISE EXCEPTION 'The requester service bundle is invalid';
  END IF;
  SELECT a.* INTO v_source FROM public.assignments a
  WHERE a.id=v_source_ids[1] AND a.servant_id=v_req.requester_servant_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'The original assignment is no longer valid'; END IF;
  SELECT * INTO v_source_schedule FROM public.schedules WHERE id=v_source.schedule_id;

  SELECT count(*) INTO v_source_count
  FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
  WHERE a.id=ANY(v_source_ids) AND a.servant_id=v_req.requester_servant_id
    AND s.service_date=v_source_schedule.service_date AND s.location_id=v_source_schedule.location_id
    AND s.status='published'
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>now();
  IF v_source_count<>cardinality(v_source_ids) THEN
    RAISE EXCEPTION 'One or more requester services changed or are no longer upcoming';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.grouped_swap_offer_items i
    JOIN public.assignments a ON a.id=i.target_assignment_id
    WHERE i.offer_id=p_offer_id AND a.servant_id IS DISTINCT FROM v_offer.target_servant_id
  ) THEN RAISE EXCEPTION 'A target assignment changed after the offer was created'; END IF;
  IF EXISTS (
    SELECT 1 FROM unnest(v_offer.selected_assignment_ids) x
    LEFT JOIN public.grouped_swap_offer_items i ON i.offer_id=p_offer_id AND i.target_assignment_id=x
    WHERE i.target_assignment_id IS NULL
  ) THEN RAISE EXCEPTION 'The accepted selection contains a service outside this offer'; END IF;
  SELECT count(*) INTO v_selected_count FROM unnest(v_offer.selected_assignment_ids);
  IF v_selected_count NOT BETWEEN 1 AND 4 THEN RAISE EXCEPTION 'Invalid selected service count'; END IF;

  IF EXISTS (
    SELECT 1 FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.servant_id=v_req.requester_servant_id
      AND s.service_date=v_offer.target_service_date
      AND s.location_id<>v_offer.target_location_id
      AND a.id<>ALL(v_source_ids)
  ) OR EXISTS (
    SELECT 1 FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.servant_id=v_offer.target_servant_id
      AND s.service_date=v_source_schedule.service_date
      AND s.location_id<>v_source_schedule.location_id
      AND a.id<>ALL(v_offer.selected_assignment_ids)
  ) THEN RAISE EXCEPTION 'The grouped swap would leave a same-day assignment at another church'; END IF;

  -- Same-day swaps are checked for overlaps against each servant's retained
  -- assignments. The exchanged blocks themselves are excluded from the
  -- retained side of each comparison.
  IF v_offer.target_service_date=v_source_schedule.service_date AND (
    EXISTS (
      SELECT 1
      FROM public.assignments incoming
      JOIN public.schedules incoming_s ON incoming_s.id=incoming.schedule_id
      JOIN public.assignments retained ON retained.servant_id=v_req.requester_servant_id
        AND retained.id<>ALL(v_source_ids)
      JOIN public.schedules retained_s ON retained_s.id=retained.schedule_id
      WHERE incoming.id=ANY(v_offer.selected_assignment_ids)
        AND retained_s.service_date=v_source_schedule.service_date
        AND incoming_s.start_time<retained_s.end_time
        AND incoming_s.end_time>retained_s.start_time
    )
    OR EXISTS (
      SELECT 1
      FROM public.assignments incoming
      JOIN public.schedules incoming_s ON incoming_s.id=incoming.schedule_id
      JOIN public.assignments retained ON retained.servant_id=v_offer.target_servant_id
        AND retained.id<>ALL(v_offer.selected_assignment_ids)
      JOIN public.schedules retained_s ON retained_s.id=retained.schedule_id
      WHERE incoming.id=ANY(v_source_ids)
        AND retained_s.service_date=v_source_schedule.service_date
        AND incoming_s.start_time<retained_s.end_time
        AND incoming_s.end_time>retained_s.start_time
    )
  ) THEN
    RAISE EXCEPTION 'The same-day swap would create an overlapping service for one of the servants';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.servant_id=v_req.requester_servant_id
      AND s.service_date IN (v_offer.target_service_date-1,v_offer.target_service_date+1)
  ) OR EXISTS (
    SELECT 1 FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.servant_id=v_offer.target_servant_id
      AND s.service_date IN (v_source_schedule.service_date-1,v_source_schedule.service_date+1)
  ) THEN RAISE EXCEPTION 'The grouped swap would violate the no-consecutive-days serving rule'; END IF;

  IF (
    SELECT count(*) FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.servant_id=v_req.requester_servant_id AND s.service_date=v_offer.target_service_date
      AND a.id<>ALL(v_offer.selected_assignment_ids)
  )+v_selected_count>4 THEN
    RAISE EXCEPTION 'The grouped swap would exceed four services for the requester on the target date';
  END IF;
  IF (
    SELECT count(*) FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.servant_id=v_offer.target_servant_id AND s.service_date=v_source_schedule.service_date
      AND a.id<>ALL(v_source_ids)
  )+cardinality(v_source_ids)>4 THEN
    RAISE EXCEPTION 'The grouped swap would exceed four services for the recipient on the source date';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.id=ANY(v_source_ids) AND NOT EXISTS (
      SELECT 1 FROM public.servant_location_roles lr
      WHERE lr.servant_id=v_offer.target_servant_id AND lr.location_id=s.location_id AND lr.role=a.role
    )
  ) OR EXISTS (
    SELECT 1 FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.id=ANY(v_offer.selected_assignment_ids) AND NOT EXISTS (
      SELECT 1 FROM public.servant_location_roles lr
      WHERE lr.servant_id=v_req.requester_servant_id AND lr.location_id=s.location_id AND lr.role=a.role
    )
  ) THEN RAISE EXCEPTION 'A servant is not qualified for one or more incoming roles at the destination church'; END IF;

  -- Serialize all writes that could affect either servant on the two
  -- exchange dates, then lock their existing schedules and assignments in a
  -- stable order before the final eligibility and conflict checks.
  PERFORM public.gms_lock_assignment_conflict_keys(
    v_req.requester_servant_id,
    v_source_schedule.service_date,
    v_offer.target_servant_id,
    v_offer.target_service_date
  );
  PERFORM public.gms_lock_availability_servants(
    v_req.requester_servant_id,
    v_offer.target_servant_id
  );

  PERFORM s.id
  FROM public.schedules s
  WHERE s.id IN (
    SELECT a.schedule_id
    FROM public.assignments a
    WHERE a.id=ANY(v_source_ids||v_offer.selected_assignment_ids)
  ) OR (
    s.service_date IN (v_source_schedule.service_date,v_offer.target_service_date)
    AND EXISTS (
      SELECT 1
      FROM public.assignments a
      WHERE a.schedule_id=s.id
        AND a.servant_id IN (v_req.requester_servant_id,v_offer.target_servant_id)
    )
  )
  ORDER BY s.id
  FOR UPDATE OF s;

  PERFORM a.id
  FROM public.assignments a
  JOIN public.schedules s ON s.id=a.schedule_id
  WHERE a.id=ANY(v_source_ids||v_offer.selected_assignment_ids)
     OR (
       a.servant_id IN (v_req.requester_servant_id,v_offer.target_servant_id)
       AND s.service_date IN (v_source_schedule.service_date,v_offer.target_service_date)
     )
  ORDER BY a.id
  FOR UPDATE OF a;

  SELECT * INTO v_source
  FROM public.assignments
  WHERE id=v_source_ids[1];
  IF v_source.id IS NULL OR v_source.servant_id IS DISTINCT FROM v_req.requester_servant_id THEN
    RAISE EXCEPTION 'The original assignment changed while preparing the grouped swap';
  END IF;
  SELECT * INTO v_source_schedule
  FROM public.schedules
  WHERE id=v_source.schedule_id;
  IF v_source_schedule.id IS NULL THEN
    RAISE EXCEPTION 'The original service could not be found';
  END IF;

  SELECT array_agg(a.id ORDER BY s.start_time,a.id)
    INTO v_expected_source_ids
  FROM public.assignments a
  JOIN public.schedules s ON s.id=a.schedule_id
  WHERE a.servant_id=v_req.requester_servant_id
    AND s.service_date=v_source_schedule.service_date
    AND s.location_id=v_source_schedule.location_id
    AND s.status='published'
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>now();

  IF v_expected_source_ids IS DISTINCT FROM v_source_ids THEN
    RAISE EXCEPTION 'The requester service bundle changed after the offer was created. Refresh and submit a new offer';
  END IF;

  IF EXISTS (
    SELECT 1 FROM unnest(v_source_ids) source_id
    LEFT JOIN public.assignments a ON a.id=source_id
    LEFT JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.id IS NULL OR a.servant_id IS DISTINCT FROM v_req.requester_servant_id
      OR s.service_date IS DISTINCT FROM v_source_schedule.service_date
      OR s.location_id IS DISTINCT FROM v_source_schedule.location_id
      OR s.status<>'published'
      OR (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'<=now()
  ) OR EXISTS (
    SELECT 1 FROM unnest(v_offer.selected_assignment_ids) target_id
    LEFT JOIN public.grouped_swap_offer_items i ON i.offer_id=p_offer_id AND i.target_assignment_id=target_id
    LEFT JOIN public.assignments a ON a.id=target_id
    LEFT JOIN public.schedules s ON s.id=a.schedule_id
    WHERE i.target_assignment_id IS NULL OR a.id IS NULL
      OR a.servant_id IS DISTINCT FROM v_offer.target_servant_id
      OR s.service_date IS DISTINCT FROM v_offer.target_service_date
      OR s.location_id IS DISTINCT FROM v_offer.target_location_id
      OR s.status<>'published'
      OR (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'<=now()
  ) THEN RAISE EXCEPTION 'One or more assignments changed while preparing the grouped swap'; END IF;

  -- Recheck cross-church and overlap constraints after advisory and row locks.
  IF EXISTS (
    SELECT 1 FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.servant_id=v_req.requester_servant_id
      AND s.service_date=v_offer.target_service_date
      AND s.location_id<>v_offer.target_location_id
      AND a.id<>ALL(v_source_ids)
  ) OR EXISTS (
    SELECT 1 FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.servant_id=v_offer.target_servant_id
      AND s.service_date=v_source_schedule.service_date
      AND s.location_id<>v_source_schedule.location_id
      AND a.id<>ALL(v_offer.selected_assignment_ids)
  ) THEN
    RAISE EXCEPTION 'The grouped swap would leave a same-day assignment at another church';
  END IF;

  IF v_offer.target_service_date=v_source_schedule.service_date AND (
    EXISTS (
      SELECT 1
      FROM public.assignments incoming
      JOIN public.schedules incoming_s ON incoming_s.id=incoming.schedule_id
      JOIN public.assignments retained ON retained.servant_id=v_req.requester_servant_id
        AND retained.id<>ALL(v_source_ids)
      JOIN public.schedules retained_s ON retained_s.id=retained.schedule_id
      WHERE incoming.id=ANY(v_offer.selected_assignment_ids)
        AND retained_s.service_date=v_source_schedule.service_date
        AND incoming_s.start_time<retained_s.end_time
        AND incoming_s.end_time>retained_s.start_time
    )
    OR EXISTS (
      SELECT 1
      FROM public.assignments incoming
      JOIN public.schedules incoming_s ON incoming_s.id=incoming.schedule_id
      JOIN public.assignments retained ON retained.servant_id=v_offer.target_servant_id
        AND retained.id<>ALL(v_offer.selected_assignment_ids)
      JOIN public.schedules retained_s ON retained_s.id=retained.schedule_id
      WHERE incoming.id=ANY(v_source_ids)
        AND retained_s.service_date=v_source_schedule.service_date
        AND incoming_s.start_time<retained_s.end_time
        AND incoming_s.end_time>retained_s.start_time
    )
  ) THEN
    RAISE EXCEPTION 'The same-day swap would create an overlapping service for one of the servants';
  END IF;

  IF v_offer.target_service_date=v_source_schedule.service_date THEN
    -- Both blocks move in one statement. The transaction context bypasses
    -- only the intermediate same-day cross-church check; the normal
    -- availability, qualification, preference, overlap and workload guards
    -- continue to run for every affected assignment.
    INSERT INTO gms_internal.assignment_operation_context(transaction_id,allow_same_day_swap)
    VALUES (txid_current(),true)
    ON CONFLICT (transaction_id) DO UPDATE SET allow_same_day_swap=true;

    UPDATE public.assignments a
       SET servant_id=CASE
         WHEN a.id=ANY(v_source_ids) THEN v_offer.target_servant_id
         WHEN a.id=ANY(v_offer.selected_assignment_ids) THEN v_req.requester_servant_id
         ELSE a.servant_id
       END,
       confirmation_status='pending'
     WHERE a.id=ANY(v_source_ids||v_offer.selected_assignment_ids);

    DELETE FROM gms_internal.assignment_operation_context
    WHERE transaction_id=txid_current();
  ELSE
    UPDATE public.assignments SET servant_id=v_req.requester_servant_id,confirmation_status='pending'
    WHERE id=ANY(v_offer.selected_assignment_ids);
    UPDATE public.assignments SET servant_id=v_offer.target_servant_id,confirmation_status='pending'
    WHERE id=ANY(v_source_ids);
  END IF;

  SELECT auth_user_id INTO v_target_servant_user FROM public.servants WHERE id=v_offer.target_servant_id;
  SELECT auth_user_id INTO v_requester_user FROM public.servants WHERE id=v_req.requester_servant_id;
  SELECT schedule_id INTO v_target_schedule_id FROM public.assignments
  WHERE id=ANY(v_offer.selected_assignment_ids) ORDER BY schedule_id LIMIT 1;
  IF v_target_servant_user IS NOT NULL THEN
    INSERT INTO public.serving_notifications(recipient_user_id,title,body,notification_type,schedule_id,is_read,event_key)
    VALUES(v_target_servant_user,'Grouped swap completed',
      'Your accepted swap was completed. You received the requester’s selected service bundle.',
      'swap',v_source.schedule_id,false,'grouped-swap-target:'||p_offer_id::text)
    ON CONFLICT(event_key) WHERE event_key IS NOT NULL DO NOTHING;
  END IF;
  IF v_requester_user IS NOT NULL THEN
    INSERT INTO public.serving_notifications(recipient_user_id,title,body,notification_type,schedule_id,is_read,event_key)
    VALUES(v_requester_user,'Grouped swap completed',
      'Your accepted swap was completed. Review all updated assignments in your schedule.',
      'swap',v_target_schedule_id,false,'grouped-swap-requester:'||p_offer_id::text)
    ON CONFLICT(event_key) WHERE event_key IS NOT NULL DO NOTHING;
  END IF;
  UPDATE public.serving_requests SET status='approved',reviewed_by=auth.uid(),reviewed_at=now()
  WHERE id=v_req.id;
END;
$function$;

COMMIT;
