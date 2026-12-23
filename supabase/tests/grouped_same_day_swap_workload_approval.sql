-- The Phase 1 workflow wraps this fixture in BEGIN/ROLLBACK.
-- It creates only temporary future schedules, exercises requester -> recipient
-- -> administrator approval, and rolls back the entire transaction.
DO $test_grouped_same_day_swap_workload_approval$
DECLARE
  v_requester_id uuid := '15eef066-1d8b-4d30-ad9f-89e0f5db76f8';
  v_requester_auth uuid := 'b7f97da8-6a74-404c-8ad4-c0410d3965bd';
  v_target_servant_id uuid := '3eb2876c-8dbf-4aee-b4a7-ea72e0ac43b7';
  v_target_auth uuid := 'fab40e51-18b9-4126-9045-63f72621db1b';
  v_admin_auth uuid := '1468410d-fa38-441e-927b-9cdd26e092df';
  v_bsd_location_id uuid;
  v_karawaci_location_id uuid;
  v_service_date date;
  v_bsd_service_3 uuid;
  v_bsd_service_4 uuid;
  v_bsd_service_5 uuid;
  v_karawaci_service_1 uuid;
  v_karawaci_service_2 uuid;
  v_karawaci_service_3 uuid;
  v_karawaci_service_4 uuid;
  v_source_assignment_1 uuid;
  v_source_assignment_2 uuid;
  v_source_declined_assignment uuid;
  v_target_assignment_1 uuid;
  v_target_assignment_2 uuid;
  v_target_assignment_3 uuid;
  v_target_declined_assignment uuid;
  v_source_ids uuid[];
  v_target_ids uuid[];
  v_offer_id uuid;
  v_request_id uuid;
  v_status text;
  v_response_status text;
  v_reviewed_by uuid;
  v_context_count integer;
  v_notification_count integer;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.servants
    WHERE id=v_requester_id AND auth_user_id=v_requester_auth AND active IS TRUE
  ) OR NOT EXISTS (
    SELECT 1 FROM public.servants
    WHERE id=v_target_servant_id AND auth_user_id=v_target_auth AND active IS TRUE
  ) OR NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id=v_admin_auth AND role='admin'
  ) THEN
    RAISE EXCEPTION 'The linked Staging requester, recipient, or administrator fixture is unavailable';
  END IF;

  SELECT id INTO v_bsd_location_id FROM public.locations WHERE name='GMS BSD';
  SELECT id INTO v_karawaci_location_id FROM public.locations WHERE name='GMS Karawaci';
  IF v_bsd_location_id IS NULL OR v_karawaci_location_id IS NULL THEN
    RAISE EXCEPTION 'Required grouped-swap test locations are missing';
  END IF;

  IF (
    SELECT count(*) FROM public.servant_location_roles
    WHERE servant_id IN (v_requester_id,v_target_servant_id)
      AND location_id IN (v_bsd_location_id,v_karawaci_location_id)
      AND role='FOH'
  ) <> 4 THEN
    RAISE EXCEPTION 'Both test servants must have FOH qualifications at both locations';
  END IF;

  WITH slots(location_name,service_name,start_time,end_time) AS (
    VALUES
      ('GMS BSD','Service 3','13:00'::time,'15:00'::time),
      ('GMS BSD','Service 4','15:00'::time,'17:00'::time),
      ('GMS BSD','Service 5','17:00'::time,'19:00'::time),
      ('GMS Karawaci','Service 1','09:00'::time,'11:00'::time),
      ('GMS Karawaci','Service 2','11:00'::time,'13:00'::time),
      ('GMS Karawaci','Service 3','13:00'::time,'15:00'::time),
      ('GMS Karawaci','Service 4','17:00'::time,'19:00'::time)
  ), people(servant_id) AS (
    VALUES (v_requester_id),(v_target_servant_id)
  ), candidate_dates AS (
    SELECT d::date AS service_date
    FROM generate_series(current_date+8,current_date+180,interval '1 day') d
    WHERE extract(isodow FROM d::date)=7
      AND NOT EXISTS (
        SELECT 1 FROM public.assignments a
        JOIN public.schedules s ON s.id=a.schedule_id
        WHERE a.servant_id IN (v_requester_id,v_target_servant_id)
          AND s.service_date IN (d::date-1,d::date,d::date+1)
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.servant_availability av
        WHERE av.servant_id IN (v_requester_id,v_target_servant_id)
          AND av.service_date=d::date AND av.status='unavailable'
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.servant_availability_rules r
        WHERE r.servant_id IN (v_requester_id,v_target_servant_id)
          AND r.status='unavailable'
          AND public.gms_availability_rule_matches(r,d::date)
      )
      AND NOT EXISTS (
        SELECT 1 FROM slots sl
        JOIN public.locations l ON l.name=sl.location_name
        JOIN public.schedules s ON s.service_date=d::date
          AND s.location_id=l.id AND s.service_name=sl.service_name
      )
      AND NOT EXISTS (
        SELECT 1
        FROM people p CROSS JOIN slots sl
        JOIN public.locations l ON l.name=sl.location_name
        WHERE NOT public.gms_servant_matches_preferences(
          p.servant_id,d::date,l.id,sl.service_name,sl.start_time,sl.end_time
        )
      )
  )
  SELECT service_date INTO v_service_date
  FROM candidate_dates ORDER BY service_date LIMIT 1;

  IF v_service_date IS NULL THEN
    RAISE EXCEPTION 'No future Sunday satisfies both test servants’ schedule, availability, and preference constraints';
  END IF;

  INSERT INTO public.schedules(service_date,location_id,service_name,start_time,end_time,status,is_special)
  VALUES(v_service_date,v_bsd_location_id,'Service 3','13:00','15:00','published',false)
  RETURNING id INTO v_bsd_service_3;
  INSERT INTO public.schedules(service_date,location_id,service_name,start_time,end_time,status,is_special)
  VALUES(v_service_date,v_bsd_location_id,'Service 4','15:00','17:00','published',false)
  RETURNING id INTO v_bsd_service_4;
  INSERT INTO public.schedules(service_date,location_id,service_name,start_time,end_time,status,is_special)
  VALUES(v_service_date,v_karawaci_location_id,'Service 1','09:00','11:00','published',false)
  RETURNING id INTO v_karawaci_service_1;
  INSERT INTO public.schedules(service_date,location_id,service_name,start_time,end_time,status,is_special)
  VALUES(v_service_date,v_karawaci_location_id,'Service 2','11:00','13:00','published',false)
  RETURNING id INTO v_karawaci_service_2;
  INSERT INTO public.schedules(service_date,location_id,service_name,start_time,end_time,status,is_special)
  VALUES(v_service_date,v_karawaci_location_id,'Service 3','13:00','15:00','published',false)
  RETURNING id INTO v_karawaci_service_3;
  INSERT INTO public.schedules(service_date,location_id,service_name,start_time,end_time,status,is_special)
  VALUES(v_service_date,v_bsd_location_id,'Service 5','17:00','19:00','published',false)
  RETURNING id INTO v_bsd_service_5;
  INSERT INTO public.schedules(service_date,location_id,service_name,start_time,end_time,status,is_special)
  VALUES(v_service_date,v_karawaci_location_id,'Service 4','17:00','19:00','published',false)
  RETURNING id INTO v_karawaci_service_4;

  INSERT INTO public.assignments(schedule_id,servant_id,role)
  VALUES(v_bsd_service_3,v_requester_id,'FOH')
  RETURNING id INTO v_source_assignment_1;
  INSERT INTO public.assignments(schedule_id,servant_id,role)
  VALUES(v_bsd_service_4,v_requester_id,'FOH')
  RETURNING id INTO v_source_assignment_2;
  INSERT INTO public.assignments(schedule_id,servant_id,role)
  VALUES(v_karawaci_service_1,v_target_servant_id,'FOH')
  RETURNING id INTO v_target_assignment_1;
  INSERT INTO public.assignments(schedule_id,servant_id,role)
  VALUES(v_karawaci_service_2,v_target_servant_id,'FOH')
  RETURNING id INTO v_target_assignment_2;
  INSERT INTO public.assignments(schedule_id,servant_id,role)
  VALUES(v_karawaci_service_3,v_target_servant_id,'FOH')
  RETURNING id INTO v_target_assignment_3;
  INSERT INTO public.assignments(schedule_id,servant_id,role,confirmation_status)
  VALUES(v_bsd_service_5,v_requester_id,'FOH','declined')
  RETURNING id INTO v_source_declined_assignment;
  INSERT INTO public.assignments(schedule_id,servant_id,role,confirmation_status)
  VALUES(v_karawaci_service_4,v_target_servant_id,'FOH','declined')
  RETURNING id INTO v_target_declined_assignment;

  v_source_ids := ARRAY[v_source_assignment_1,v_source_assignment_2];
  v_target_ids := ARRAY[v_target_assignment_1,v_target_assignment_2,v_target_assignment_3];

  PERFORM pg_catalog.set_config('request.jwt.claim.sub',v_requester_auth::text,true);
  v_offer_id := public.create_grouped_swap_offer(
    v_source_ids,v_target_servant_id,v_service_date,v_karawaci_location_id,
    'Rollback-only regression: two services exchanged for three services'
  );
  IF v_offer_id IS NULL THEN
    RAISE EXCEPTION 'The 2-to-3 grouped same-day creator did not return an offer id';
  END IF;

  SELECT request_id INTO v_request_id
  FROM public.grouped_swap_offers
  WHERE id=v_offer_id AND source_assignment_ids=v_source_ids
    AND target_service_date=v_service_date AND target_location_id=v_karawaci_location_id;
  IF v_request_id IS NULL OR (
    SELECT count(*) FROM public.grouped_swap_offer_items
    WHERE offer_id=v_offer_id AND target_assignment_id=ANY(v_target_ids)
  ) <> 3 OR EXISTS (
    SELECT 1 FROM public.grouped_swap_offer_items
    WHERE offer_id=v_offer_id AND target_assignment_id=v_target_declined_assignment
  ) THEN
    RAISE EXCEPTION 'The grouped same-day offer did not capture the full three-service target block';
  END IF;

  PERFORM pg_catalog.set_config('request.jwt.claim.sub',v_target_auth::text,true);
  PERFORM public.respond_grouped_swap_offer(v_offer_id,true,v_target_ids);
  SELECT response_status INTO v_response_status
  FROM public.grouped_swap_offers WHERE id=v_offer_id;
  IF v_response_status IS DISTINCT FROM 'accepted' THEN
    RAISE EXCEPTION 'The recipient did not accept the complete three-service bundle';
  END IF;

  PERFORM pg_catalog.set_config('request.jwt.claim.sub',v_admin_auth::text,true);
  PERFORM public.admin_execute_grouped_swap_offer(v_offer_id);

  SELECT status,reviewed_by INTO v_status,v_reviewed_by
  FROM public.serving_requests WHERE id=v_request_id;
  IF v_status IS DISTINCT FROM 'approved' OR v_reviewed_by IS DISTINCT FROM v_admin_auth THEN
    RAISE EXCEPTION 'The administrator did not approve the accepted 2-to-3 grouped swap';
  END IF;
  IF (SELECT count(*) FROM public.assignments WHERE id=ANY(v_source_ids) AND servant_id=v_target_servant_id) <> 2
     OR (SELECT count(*) FROM public.assignments WHERE id=ANY(v_target_ids) AND servant_id=v_requester_id) <> 3 THEN
    RAISE EXCEPTION 'The approved grouped swap did not transfer both complete service blocks';
  END IF;
  IF (SELECT count(*) FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
      WHERE a.servant_id=v_requester_id AND s.service_date=v_service_date AND a.confirmation_status IS DISTINCT FROM 'declined') <> 3
     OR (SELECT count(*) FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
      WHERE a.servant_id=v_target_servant_id AND s.service_date=v_service_date AND a.confirmation_status IS DISTINCT FROM 'declined') <> 2 THEN
    RAISE EXCEPTION 'Final active service workloads are not three for the requester and two for the recipient';
  END IF;
  IF (SELECT servant_id FROM public.assignments WHERE id=v_source_declined_assignment) IS DISTINCT FROM v_requester_id
     OR (SELECT servant_id FROM public.assignments WHERE id=v_target_declined_assignment) IS DISTINCT FROM v_target_servant_id THEN
    RAISE EXCEPTION 'Declined assignments must remain with their original servants and stay outside the exchanged bundles';
  END IF;

  SELECT count(*) INTO v_notification_count
  FROM public.serving_notifications
  WHERE event_key IN (
    'grouped-swap-target:'||v_offer_id::text,
    'grouped-swap-requester:'||v_offer_id::text
  );
  IF v_notification_count <> 2 THEN
    RAISE EXCEPTION 'Expected two grouped-swap completion notifications, found %',v_notification_count;
  END IF;

  SELECT count(*) INTO v_context_count
  FROM gms_internal.grouped_swap_request_context
  WHERE transaction_id=pg_catalog.txid_current();
  IF v_context_count <> 0 THEN
    RAISE EXCEPTION 'The grouped-swap request context was not cleared';
  END IF;
  SELECT count(*) INTO v_context_count
  FROM gms_internal.assignment_operation_context
  WHERE transaction_id=pg_catalog.txid_current();
  IF v_context_count <> 0 THEN
    RAISE EXCEPTION 'The assignment operation context was not cleared';
  END IF;
END;
$test_grouped_same_day_swap_workload_approval$;
