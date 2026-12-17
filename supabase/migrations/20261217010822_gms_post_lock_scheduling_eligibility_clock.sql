-- Revalidate scheduling eligibility against wall-clock time after lock waits.
-- The changes are intentionally limited to eligibility/deadline checks. Audit
-- timestamps such as reviewed_at and updated_at retain transaction_timestamp().
-- The D-1 worker also locks its candidate assignments and recalculates the
-- Asia/Jakarta due date if midnight passes while it is waiting for those rows.

BEGIN;

CREATE OR REPLACE FUNCTION gms_internal.create_grouped_swap_offer(p_source_assignment_ids uuid[], p_target_servant_id uuid, p_target_service_date date, p_target_location_id uuid, p_details text DEFAULT ''::text)
 RETURNS uuid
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
  v_checked_at timestamptz;
BEGIN  PERFORM gms_internal.acquire_scheduling_write_mutex();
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
  v_checked_at := pg_catalog.clock_timestamp();
  IF v_source_schedule.status<>'published'
     OR (v_source_schedule.service_date+v_source_schedule.start_time) AT TIME ZONE 'Asia/Jakarta'<=v_checked_at THEN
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
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>v_checked_at;
  IF v_expected_ids IS DISTINCT FROM p_source_assignment_ids THEN
    RAISE EXCEPTION 'Your offer must include all your upcoming services at this church on this date';
  END IF;

  SELECT count(*) INTO v_source_count
  FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
  WHERE a.id=ANY(p_source_assignment_ids) AND a.servant_id=v_requester_id
    AND s.service_date=v_source_schedule.service_date AND s.location_id=v_source_schedule.location_id
    AND s.status='published'
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>v_checked_at;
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
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>v_checked_at;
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
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>v_checked_at
  ORDER BY s.start_time,a.id LIMIT 1 RETURNING id INTO v_request_id;

  INSERT INTO public.grouped_swap_offers
    (request_id,target_servant_id,target_service_date,target_location_id,source_assignment_ids)
  VALUES (v_request_id,p_target_servant_id,p_target_service_date,p_target_location_id,p_source_assignment_ids)
  RETURNING id INTO v_offer_id;

  INSERT INTO public.grouped_swap_offer_items(offer_id,target_assignment_id)
  SELECT v_offer_id,a.id FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
  WHERE a.servant_id=p_target_servant_id AND s.service_date=p_target_service_date
    AND s.location_id=p_target_location_id AND s.status='published'
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>v_checked_at;
  RETURN v_offer_id;
END;
$function$;

CREATE OR REPLACE FUNCTION gms_internal.admin_execute_grouped_swap_offer(p_offer_id uuid)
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
  v_source_ids uuid[];
  v_target_servant_user uuid;
  v_requester_user uuid;
  v_target_schedule_id uuid;
  v_selected_count integer;
  v_source_count integer;
  v_expected_source_ids uuid[];
  v_checked_at timestamptz;
BEGIN  PERFORM gms_internal.acquire_scheduling_write_mutex();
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

  v_checked_at := pg_catalog.clock_timestamp();

  SELECT array_agg(a.id ORDER BY s.start_time,a.id)
    INTO v_expected_source_ids
  FROM public.assignments a
  JOIN public.schedules s ON s.id=a.schedule_id
  WHERE a.servant_id=v_req.requester_servant_id
    AND s.service_date=v_source_schedule.service_date
    AND s.location_id=v_source_schedule.location_id
    AND s.status='published'
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>v_checked_at;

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
      OR (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'<=v_checked_at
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
      OR (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'<=v_checked_at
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

CREATE OR REPLACE FUNCTION gms_internal.create_replacement_request_bundle(p_assignment_ids uuid[], p_details text DEFAULT ''::text)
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
  v_checked_at timestamptz;
BEGIN  PERFORM gms_internal.acquire_scheduling_write_mutex();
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

  v_checked_at := pg_catalog.clock_timestamp();
  IF (v_source_schedule.service_date + v_source_schedule.start_time) AT TIME ZONE 'Asia/Jakarta' <= v_checked_at THEN
    RAISE EXCEPTION 'The selected service must still be published and in the future';
  END IF;

  SELECT array_agg(a.id ORDER BY s.start_time, a.id)
    INTO v_expected_ids
  FROM public.assignments a
  JOIN public.schedules s ON s.id = a.schedule_id
  WHERE a.servant_id = v_requester_id
    AND s.service_date = v_source_schedule.service_date
    AND s.location_id = v_source_schedule.location_id
    AND s.status = 'published'
    AND (s.service_date + s.start_time) AT TIME ZONE 'Asia/Jakarta' > v_checked_at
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

CREATE OR REPLACE FUNCTION gms_internal.admin_resolve_replacement(p_request_id uuid, p_replacement_servant_id uuid)
 RETURNS void
 LANGUAGE plpgsql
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
  v_checked_at timestamptz;
BEGIN  PERFORM gms_internal.acquire_scheduling_write_mutex();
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

  v_checked_at := pg_catalog.clock_timestamp();

  -- The complete source bundle is authoritative only after the locks are held.
  SELECT array_agg(a.id ORDER BY s.start_time, a.id)
    INTO v_expected_ids
  FROM public.assignments a
  JOIN public.schedules s ON s.id = a.schedule_id
  WHERE a.servant_id = req.requester_servant_id
    AND s.service_date = v_seed_schedule.service_date
    AND s.location_id = v_seed_schedule.location_id
    AND s.status = 'published'
    AND (s.service_date + s.start_time) AT TIME ZONE 'Asia/Jakarta' > v_checked_at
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
       OR (s.service_date + s.start_time) AT TIME ZONE 'Asia/Jakarta' <= v_checked_at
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
       OR (s.service_date + s.start_time) AT TIME ZONE 'Asia/Jakarta' <= v_checked_at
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

CREATE OR REPLACE FUNCTION gms_internal.admin_execute_servant_swap(p_request_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  req public.serving_requests%rowtype;
  src public.schedules%rowtype;
  dst public.schedules%rowtype;
  src_assignment public.assignments%rowtype;
  dst_assignment public.assignments%rowtype;
  v_checked_at timestamptz;
BEGIN  PERFORM gms_internal.acquire_scheduling_write_mutex();
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can approve and execute swaps';
  END IF;

  SELECT * INTO req FROM public.serving_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND OR req.status <> 'pending' OR req.request_type <> 'swap' THEN
    RAISE EXCEPTION 'Swap request is unavailable or no longer pending';
  END IF;
  IF req.target_schedule_id IS NULL OR req.target_assignment_id IS NULL THEN
    RAISE EXCEPTION 'Swap request is missing its target assignment';
  END IF;

  PERFORM s.id
  FROM public.schedules s
  WHERE s.id IN (req.schedule_id, req.target_schedule_id)
  ORDER BY s.id
  FOR UPDATE OF s;

  SELECT * INTO src FROM public.schedules WHERE id = req.schedule_id;
  SELECT * INTO dst FROM public.schedules WHERE id = req.target_schedule_id;

  -- Lock assignment rows in a stable order to avoid opposing-swap deadlocks.
  PERFORM a.id
  FROM public.assignments a
  WHERE a.id IN (req.assignment_id, req.target_assignment_id)
  ORDER BY a.id
  FOR UPDATE OF a;

  SELECT * INTO src_assignment FROM public.assignments WHERE id = req.assignment_id;
  SELECT * INTO dst_assignment FROM public.assignments WHERE id = req.target_assignment_id;

  v_checked_at := pg_catalog.clock_timestamp();

  IF src.id IS NULL OR dst.id IS NULL OR src_assignment.id IS NULL OR dst_assignment.id IS NULL THEN
    RAISE EXCEPTION 'One of the selected services or assignments no longer exists';
  END IF;
  IF src.status <> 'published' OR dst.status <> 'published' THEN
    RAISE EXCEPTION 'Both services must still be published';
  END IF;
  IF (src.service_date + src.start_time) AT TIME ZONE 'Asia/Jakarta' <= v_checked_at
     OR (dst.service_date + dst.start_time) AT TIME ZONE 'Asia/Jakarta' <= v_checked_at THEN
    RAISE EXCEPTION 'Both services must still be in the future to execute a swap.';
  END IF;
  IF src.service_date = dst.service_date THEN
    RAISE EXCEPTION 'Choose a different service date for a cross-date swap';
  END IF;
  IF src_assignment.servant_id <> req.requester_servant_id THEN
    RAISE EXCEPTION 'The requester is no longer assigned to the original service';
  END IF;
  IF dst_assignment.servant_id IS NULL
     OR dst_assignment.servant_id = req.requester_servant_id
     OR dst_assignment.servant_id IS DISTINCT FROM req.target_servant_id THEN
    RAISE EXCEPTION 'The target assignment is no longer valid or no longer belongs to the requested target servant';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.assignments a JOIN public.schedules s ON s.id = a.schedule_id
    WHERE a.servant_id = dst_assignment.servant_id
      AND s.service_date = src.service_date AND s.location_id <> src.location_id
      AND s.id NOT IN (src.id, dst.id)
  ) THEN
    RAISE EXCEPTION 'Target servant already has an assignment at another church on the first date';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.assignments a JOIN public.schedules s ON s.id = a.schedule_id
    WHERE a.servant_id = src_assignment.servant_id
      AND s.service_date = dst.service_date AND s.location_id <> dst.location_id
      AND s.id NOT IN (src.id, dst.id)
  ) THEN
    RAISE EXCEPTION 'Requester already has an assignment at another church on the second date';
  END IF;

  UPDATE public.assignments SET servant_id = dst_assignment.servant_id, confirmation_status = 'pending' WHERE id = src_assignment.id;
  UPDATE public.assignments SET servant_id = src_assignment.servant_id, confirmation_status = 'pending' WHERE id = dst_assignment.id;
  UPDATE public.serving_requests SET status = 'approved', reviewed_by = auth.uid(), reviewed_at = pg_catalog.now() WHERE id = req.id;
END;
$function$;

CREATE OR REPLACE FUNCTION gms_internal.admin_swap_same_day_assignments(p_first_assignment_id uuid, p_second_assignment_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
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
  v_checked_at timestamptz;
BEGIN  PERFORM gms_internal.acquire_scheduling_write_mutex();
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
      THEN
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

  v_checked_at := pg_catalog.clock_timestamp();

  IF v_first_schedule.service_date IS DISTINCT FROM v_service_date
     OR v_second_schedule.service_date IS DISTINCT FROM v_service_date
     
     OR v_first_schedule.status <> 'published'
     OR v_second_schedule.status <> 'published'
     OR (v_service_date + v_first_schedule.start_time) AT TIME ZONE 'Asia/Jakarta' <= v_checked_at
     OR (v_service_date + v_second_schedule.start_time) AT TIME ZONE 'Asia/Jakarta' <= v_checked_at THEN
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
    RAISE EXCEPTION 'A complete swap requires each servant to have one non-overlapping block of at most four services at a different church';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.assignments a
    JOIN public.schedules s ON s.id = a.schedule_id
    WHERE a.servant_id IN (v_first_servant_id, v_second_servant_id)
      AND s.service_date = v_service_date
      AND (s.status <> 'published'
        OR (s.service_date + s.start_time) AT TIME ZONE 'Asia/Jakarta' <= v_checked_at)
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

  IF EXISTS (
    SELECT 1
    FROM public.assignments target_assignment
    JOIN public.schedules target_service ON target_service.id = target_assignment.schedule_id
    WHERE target_assignment.servant_id = v_first_servant_id
      AND target_service.service_date = v_service_date
      AND NOT EXISTS (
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
      AND NOT public.gms_servant_has_specific_date_service_allowance(
        v_second_servant_id, target_service.service_date,
        target_service.location_id, target_service.service_name
      )
  ) OR EXISTS (
    SELECT 1
    FROM public.assignments target_assignment
    JOIN public.schedules target_service ON target_service.id = target_assignment.schedule_id
    WHERE target_assignment.servant_id = v_second_servant_id
      AND target_service.service_date = v_service_date
      AND NOT EXISTS (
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
      AND NOT public.gms_servant_has_specific_date_service_allowance(
        v_first_servant_id, target_service.service_date,
        target_service.location_id, target_service.service_name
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

CREATE OR REPLACE FUNCTION public.gms_validate_serving_request_insert()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_source_schedule public.schedules%rowtype;
  v_target_schedule public.schedules%rowtype;
  v_source_assignment public.assignments%rowtype;
  v_target_assignment public.assignments%rowtype;
  v_target_servant public.servants%rowtype;

  v_checked_at timestamptz;
BEGIN
  IF NEW.status IS DISTINCT FROM 'pending'
     OR NEW.reviewed_by IS NOT NULL
     OR NEW.reviewed_at IS NOT NULL
     OR NEW.replacement_servant_id IS NOT NULL THEN
    RAISE EXCEPTION 'A new serving request must be pending and cannot contain review or replacement metadata.';
  END IF;

  IF NEW.requester_servant_id IS NULL OR NEW.schedule_id IS NULL OR NEW.assignment_id IS NULL THEN
    RAISE EXCEPTION 'A serving request must reference the requester, service and original assignment.';
  END IF;

  IF NOT public.is_admin() AND NOT EXISTS (
    SELECT 1 FROM public.servants sv
    WHERE sv.id = NEW.requester_servant_id
      AND sv.auth_user_id = auth.uid()
      AND sv.active = true
  ) THEN
    RAISE EXCEPTION 'You may submit a serving request only for your own active servant profile.';
  END IF;

  PERFORM s.id
  FROM public.schedules s
  WHERE s.id = NEW.schedule_id OR s.id = NEW.target_schedule_id
  ORDER BY s.id
  FOR UPDATE OF s;

  SELECT * INTO v_source_schedule
  FROM public.schedules WHERE id = NEW.schedule_id;

  IF NOT FOUND OR v_source_schedule.status <> 'published' THEN
    RAISE EXCEPTION 'The original service must still exist and be published.';
  END IF;

  IF (v_source_schedule.service_date + v_source_schedule.start_time)
       AT TIME ZONE 'Asia/Jakarta' <= pg_catalog.now() THEN
    RAISE EXCEPTION 'The original service has already started; serving requests are closed.';
  END IF;

  PERFORM a.id
  FROM public.assignments a
  WHERE a.id = NEW.assignment_id OR a.id = NEW.target_assignment_id
  ORDER BY a.id
  FOR UPDATE OF a;

  SELECT * INTO v_source_assignment
  FROM public.assignments
  WHERE id = NEW.assignment_id AND schedule_id = NEW.schedule_id;

  IF NOT FOUND OR v_source_assignment.servant_id IS DISTINCT FROM NEW.requester_servant_id THEN
    RAISE EXCEPTION 'The original assignment must belong to the requester and the selected service.';
  END IF;

  v_checked_at := pg_catalog.clock_timestamp();
  IF (v_source_schedule.service_date + v_source_schedule.start_time) AT TIME ZONE 'Asia/Jakarta' <= v_checked_at THEN
    RAISE EXCEPTION 'The original service has already started; serving requests are closed.';
  END IF;

  IF NEW.request_type = 'replacement' THEN
    IF NEW.target_schedule_id IS NOT NULL OR NEW.target_assignment_id IS NOT NULL OR NEW.target_servant_id IS NOT NULL THEN
      RAISE EXCEPTION 'A replacement request cannot contain swap target details.';
    END IF;
  ELSIF NEW.request_type = 'swap' THEN
    IF NEW.target_schedule_id IS NULL OR NEW.target_assignment_id IS NULL OR NEW.target_servant_id IS NULL THEN
      RAISE EXCEPTION 'A swap request must include its target service, assignment and servant.';
    END IF;

    SELECT * INTO v_target_schedule
    FROM public.schedules WHERE id = NEW.target_schedule_id;

    IF NOT FOUND OR v_target_schedule.status <> 'published' THEN
      RAISE EXCEPTION 'The target service must still exist and be published.';
    END IF;

    IF (v_target_schedule.service_date + v_target_schedule.start_time)
         AT TIME ZONE 'Asia/Jakarta' <= v_checked_at THEN
      RAISE EXCEPTION 'The target service has already started; serving requests are closed.';
    END IF;

    IF v_target_schedule.id = v_source_schedule.id OR v_target_schedule.service_date = v_source_schedule.service_date THEN
      RAISE EXCEPTION 'A swap request must target a different service date.';
    END IF;

    SELECT * INTO v_target_assignment
    FROM public.assignments
    WHERE id = NEW.target_assignment_id AND schedule_id = NEW.target_schedule_id;

    IF NOT FOUND OR v_target_assignment.servant_id IS NULL
       OR v_target_assignment.servant_id IS DISTINCT FROM NEW.target_servant_id THEN
      RAISE EXCEPTION 'The target assignment and target servant must belong to the selected target service.';
    END IF;

    IF NEW.target_servant_id = NEW.requester_servant_id THEN
      RAISE EXCEPTION 'A servant cannot submit a swap request with themselves.';
    END IF;

    SELECT * INTO v_target_servant
    FROM public.servants WHERE id = NEW.target_servant_id AND active = true;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'The target servant must still be active.';
    END IF;
  ELSE
    RAISE EXCEPTION 'Unsupported serving request type.';
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.guard_servant_assignment_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_service_date date;
  v_start_time time;

  v_checked_at timestamptz;
BEGIN
  IF NOT public.is_admin() THEN
    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.schedule_id IS DISTINCT FROM OLD.schedule_id
       OR NEW.servant_id IS DISTINCT FROM OLD.servant_id
       OR NEW.role IS DISTINCT FROM OLD.role
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Servants may only update their own assignment confirmation status.'
        USING ERRCODE = '42501';
    END IF;

    IF NEW.confirmation_status IS DISTINCT FROM OLD.confirmation_status THEN
      IF NOT EXISTS (
        SELECT 1
        FROM gms_internal.assignment_operation_context ctx
        WHERE ctx.transaction_id = txid_current()
          AND ctx.allow_d1_confirmation
      ) THEN
        RAISE EXCEPTION 'Assignments are automatically confirmed at D-1; manual servant confirmation is disabled.'
          USING ERRCODE = '42501';
      END IF;

      SELECT s.service_date, s.start_time
        INTO v_service_date, v_start_time
      FROM public.schedules s
      WHERE s.id = OLD.schedule_id;

      v_checked_at := pg_catalog.clock_timestamp();

      IF NOT FOUND
         OR v_service_date <> (v_checked_at AT TIME ZONE 'Asia/Jakarta')::date + 1
         OR (v_service_date + v_start_time) AT TIME ZONE 'Asia/Jakarta' <= v_checked_at THEN
        RAISE EXCEPTION 'Automatic D-1 confirmation is valid only for a future service scheduled for tomorrow.'
          USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.gms_guard_dated_availability_write()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_old_servant_id uuid;
  v_deadline text;
  v_deadline_date date;

  v_checked_at timestamptz;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_old_servant_id := OLD.servant_id;
    PERFORM public.gms_lock_availability_servants(v_old_servant_id, v_old_servant_id);
  ELSE
    IF TG_OP = 'UPDATE' THEN
      v_old_servant_id := OLD.servant_id;
    END IF;
    PERFORM public.gms_lock_availability_servants(v_old_servant_id, NEW.servant_id);
  END IF;

  IF NOT public.is_admin() THEN
    v_checked_at := pg_catalog.clock_timestamp();

    SELECT ss.value INTO v_deadline
    FROM public.system_settings ss
    WHERE ss.key = 'availability_deadline';

    IF coalesce(v_deadline, '') <> '' THEN
      BEGIN
        v_deadline_date := v_deadline::date;
      EXCEPTION WHEN OTHERS THEN
        RAISE EXCEPTION 'Availability deadline is misconfigured; contact an administrator.';
      END;

      IF (v_checked_at AT TIME ZONE 'Asia/Jakarta')::date > v_deadline_date THEN
        RAISE EXCEPTION 'The availability submission deadline has passed; contact an administrator.'
          USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  IF NEW.status = 'unavailable' AND EXISTS (
    SELECT 1
    FROM public.assignments a
    JOIN public.schedules s ON s.id = a.schedule_id
    WHERE a.servant_id = NEW.servant_id AND s.service_date = NEW.service_date
  ) THEN
    RAISE EXCEPTION 'Cannot mark this servant unavailable on % because an assignment already exists.', NEW.service_date
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.gms_guard_recurring_availability_write()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_old_servant_id uuid;
  v_conflict_date date;
  v_deadline text;
  v_deadline_date date;

  v_checked_at timestamptz;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_old_servant_id := OLD.servant_id;
    PERFORM public.gms_lock_availability_servants(v_old_servant_id, v_old_servant_id);
  ELSE
    IF TG_OP = 'UPDATE' THEN v_old_servant_id := OLD.servant_id; END IF;
    PERFORM public.gms_lock_availability_servants(v_old_servant_id, NEW.servant_id);
  END IF;
  IF NOT public.is_admin() THEN
  v_checked_at := pg_catalog.clock_timestamp();

    SELECT ss.value INTO v_deadline FROM public.system_settings ss WHERE ss.key = 'availability_deadline';
    IF coalesce(v_deadline, '') <> '' THEN
      BEGIN v_deadline_date := v_deadline::date;
      EXCEPTION WHEN OTHERS THEN RAISE EXCEPTION 'Availability deadline is misconfigured; contact an administrator.';
      END;
      IF (v_checked_at AT TIME ZONE 'Asia/Jakarta')::date > v_deadline_date THEN
        RAISE EXCEPTION 'The availability submission deadline has passed; contact an administrator.' USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  IF NEW.status = 'unavailable' THEN
    SELECT s.service_date INTO v_conflict_date
    FROM public.assignments a
    JOIN public.schedules s ON s.id = a.schedule_id
    WHERE a.servant_id = NEW.servant_id
      AND s.service_date >= NEW.effective_from
      AND (NEW.effective_until IS NULL OR s.service_date <= NEW.effective_until)
      AND public.gms_availability_rule_matches(NEW, s.service_date)
      AND (
        NEW.service_scope_mode = 'all'
        OR (NEW.service_scope_mode = 'only' AND s.service_name = ANY(NEW.service_names))
        OR (NEW.service_scope_mode = 'except' AND NOT (s.service_name = ANY(NEW.service_names)))
      )
    ORDER BY s.service_date LIMIT 1;
    IF v_conflict_date IS NOT NULL THEN
      RAISE EXCEPTION 'Cannot save this recurring unavailable rule because an assignment already exists on % for a service in its scope.', v_conflict_date
        USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.auto_confirm_d1_assignments()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_jakarta_today date;
  v_due_date date;
  v_next_due_date date;
  v_checked_at timestamptz;
  v_affected integer := 0;
BEGIN  PERFORM gms_internal.acquire_scheduling_write_mutex();

  v_checked_at := pg_catalog.clock_timestamp();
  v_jakarta_today := (v_checked_at AT TIME ZONE 'Asia/Jakarta')::date;
  v_due_date := v_jakarta_today + 1;

  LOOP
    PERFORM a.id
    FROM public.assignments a
    JOIN public.schedules s ON s.id = a.schedule_id
    WHERE s.status = 'published'
      AND s.service_date = v_due_date
      AND coalesce(a.confirmation_status, 'pending') = 'pending'
    ORDER BY a.id
    FOR UPDATE OF a;

    v_checked_at := pg_catalog.clock_timestamp();
    v_jakarta_today := (v_checked_at AT TIME ZONE 'Asia/Jakarta')::date;
    v_next_due_date := v_jakarta_today + 1;
    EXIT WHEN v_next_due_date = v_due_date;
    v_due_date := v_next_due_date;
  END LOOP;

  INSERT INTO gms_internal.assignment_operation_context
    (transaction_id, allow_d1_confirmation)
  VALUES (txid_current(), true)
  ON CONFLICT (transaction_id) DO UPDATE
    SET allow_d1_confirmation = true;

  WITH due AS MATERIALIZED (
    SELECT
      a.id AS assignment_id,
      a.schedule_id,
      a.role,
      a.servant_id,
      sv.auth_user_id,
      s.service_date,
      s.service_name,
      s.start_time,
      s.end_time,
      l.name AS location_name
    FROM public.assignments a
    JOIN public.schedules s ON s.id = a.schedule_id
    JOIN public.locations l ON l.id = s.location_id
    JOIN public.servants sv ON sv.id = a.servant_id
    WHERE s.status = 'published'
      AND s.service_date = v_due_date
      AND (s.service_date + s.start_time) AT TIME ZONE 'Asia/Jakarta' > v_checked_at
      AND coalesce(a.confirmation_status, 'pending') = 'pending'
  ),
  updated AS (
    UPDATE public.assignments a
       SET confirmation_status = 'confirmed'
      FROM due d
     WHERE a.id = d.assignment_id
    RETURNING a.id
  ),
  servant_notifications AS (
    INSERT INTO public.serving_notifications
      (recipient_user_id, title, body, notification_type, schedule_id, is_read, event_key)
    SELECT
      d.auth_user_id,
      'Assignment automatically confirmed',
      'Your ' || d.role || ' assignment for ' || d.service_name || ' at ' ||
        d.location_name || ' on ' || d.service_date ||
        ' was automatically confirmed at the D-1 checkpoint.',
      'assignment_confirmed',
      d.schedule_id,
      false,
      'd1-auto-confirmed:' || d.assignment_id::text
    FROM due d
    JOIN updated u ON u.id = d.assignment_id
    WHERE d.auth_user_id IS NOT NULL
    ON CONFLICT (event_key) WHERE event_key IS NOT NULL DO NOTHING
    RETURNING 1
  ),
  admin_notifications AS (
    INSERT INTO public.serving_notifications
      (recipient_user_id, title, body, notification_type, is_read, event_key)
    SELECT
      p.id,
      'D-1 assignments automatically confirmed',
      (SELECT count(*) FROM updated) ||
        ' pending assignment(s) were automatically confirmed for services tomorrow.',
      'assignment_confirmed',
      false,
      'd1-admin-summary:' || v_due_date::text || ':' || p.id::text
    FROM public.profiles p
    WHERE p.role = 'admin'
      AND EXISTS (SELECT 1 FROM updated)
    ON CONFLICT (event_key) WHERE event_key IS NOT NULL DO NOTHING
    RETURNING 1
  )
  SELECT count(*) INTO v_affected FROM updated;

  DELETE FROM gms_internal.assignment_operation_context
  WHERE transaction_id = txid_current();

  RETURN v_affected;
END;
$function$;

COMMIT;
