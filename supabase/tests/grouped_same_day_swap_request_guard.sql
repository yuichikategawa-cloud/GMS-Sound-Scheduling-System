-- The Phase 1 workflow wraps this fixture in BEGIN/ROLLBACK.
-- Use isolated future assignments so this guard test never claims or blocks
-- an existing member request on a seeded schedule.
DO $test_grouped_same_day_swap_request_guard$
DECLARE
  v_requester_id uuid := '15eef066-1d8b-4d30-ad9f-89e0f5db76f8';
  v_requester_auth uuid := 'b7f97da8-6a74-404c-8ad4-c0410d3965bd';
  v_target_servant_id uuid := '3eb2876c-8dbf-4aee-b4a7-ea72e0ac43b7';
  v_target_auth uuid := 'fab40e51-18b9-4126-9045-63f72621db1b';
  v_bsd_location_id uuid;
  v_karawaci_location_id uuid;
  v_service_date date;
  v_source_schedule_id uuid;
  v_target_schedule_id uuid;
  v_source_assignment_id uuid;
  v_target_assignment_id uuid;
  v_offer_id uuid;
  v_request_id uuid;
  v_item_count integer;
  v_context_count integer;
  v_direct_insert_error text;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.servants
    WHERE id=v_requester_id AND auth_user_id=v_requester_auth AND active IS TRUE
  ) OR NOT EXISTS (
    SELECT 1 FROM public.servants
    WHERE id=v_target_servant_id AND auth_user_id=v_target_auth AND active IS TRUE
  ) THEN
    RAISE EXCEPTION 'The linked Staging requester or recipient fixture is unavailable';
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

  WITH slots(location_id,service_name,start_time,end_time) AS (
    VALUES
      (v_bsd_location_id,'Service 3','13:00'::time,'15:00'::time),
      (v_karawaci_location_id,'Service 1','09:00'::time,'11:00'::time)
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
        JOIN public.schedules s ON s.service_date=d::date
          AND s.location_id=sl.location_id AND s.service_name=sl.service_name
      )
      AND NOT EXISTS (
        SELECT 1
        FROM people p CROSS JOIN slots sl
        WHERE NOT public.gms_servant_matches_preferences(
          p.servant_id,d::date,sl.location_id,sl.service_name,sl.start_time,sl.end_time
        )
      )
  )
  SELECT service_date INTO v_service_date
  FROM candidate_dates ORDER BY service_date LIMIT 1;

  IF v_service_date IS NULL THEN
    RAISE EXCEPTION 'No future Sunday satisfies the test servants’ schedule, availability, and preference constraints';
  END IF;

  INSERT INTO public.schedules(service_date,location_id,service_name,start_time,end_time,status,is_special)
  VALUES(v_service_date,v_bsd_location_id,'Service 3','13:00','15:00','published',false)
  RETURNING id INTO v_source_schedule_id;
  INSERT INTO public.schedules(service_date,location_id,service_name,start_time,end_time,status,is_special)
  VALUES(v_service_date,v_karawaci_location_id,'Service 1','09:00','11:00','published',false)
  RETURNING id INTO v_target_schedule_id;

  INSERT INTO public.assignments(schedule_id,servant_id,role)
  VALUES(v_source_schedule_id,v_requester_id,'FOH')
  RETURNING id INTO v_source_assignment_id;
  INSERT INTO public.assignments(schedule_id,servant_id,role)
  VALUES(v_target_schedule_id,v_target_servant_id,'FOH')
  RETURNING id INTO v_target_assignment_id;

  PERFORM pg_catalog.set_config('request.jwt.claim.sub',v_requester_auth::text,true);
  v_offer_id := public.create_grouped_swap_offer(
    ARRAY[v_source_assignment_id]::uuid[],
    v_target_servant_id,
    v_service_date,
    v_karawaci_location_id,
    'Rollback-only regression: trusted same-day request context'
  );
  IF v_offer_id IS NULL THEN
    RAISE EXCEPTION 'The grouped same-day offer RPC did not return an offer id';
  END IF;

  SELECT request_id INTO v_request_id
  FROM public.grouped_swap_offers
  WHERE id=v_offer_id
    AND source_assignment_ids=ARRAY[v_source_assignment_id]::uuid[]
    AND target_service_date=v_service_date
    AND target_location_id=v_karawaci_location_id;
  IF v_request_id IS NULL THEN
    RAISE EXCEPTION 'The same-day grouped offer did not persist the source assignment bundle';
  END IF;

  SELECT count(*) INTO v_item_count
  FROM public.grouped_swap_offer_items
  WHERE offer_id=v_offer_id AND target_assignment_id=v_target_assignment_id;
  IF v_item_count <> 1 THEN
    RAISE EXCEPTION 'The grouped offer did not capture the complete target service';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.serving_requests r
    JOIN public.schedules source_s ON source_s.id=r.schedule_id
    JOIN public.schedules target_s ON target_s.id=r.target_schedule_id
    WHERE r.id=v_request_id
      AND r.request_type='swap'
      AND source_s.service_date=target_s.service_date
      AND source_s.id<>target_s.id
  ) THEN
    RAISE EXCEPTION 'The request trigger did not permit the validated same-day, distinct-schedule request';
  END IF;

  SELECT count(*) INTO v_context_count
  FROM gms_internal.grouped_swap_request_context
  WHERE transaction_id=pg_catalog.txid_current();
  IF v_context_count <> 0 THEN
    RAISE EXCEPTION 'The grouped swap request context was not cleared after insertion';
  END IF;

  -- A direct same-day INSERT must remain rejected without the trusted context.
  BEGIN
    INSERT INTO public.serving_requests (
      schedule_id,assignment_id,requester_servant_id,request_type,details,status,
      target_schedule_id,target_assignment_id,target_servant_id
    )
    SELECT
      r.schedule_id,r.assignment_id,r.requester_servant_id,'swap',
      'Direct same-day insert must remain blocked','pending',
      r.target_schedule_id,r.target_assignment_id,r.target_servant_id
    FROM public.serving_requests r
    WHERE r.id=v_request_id;
  EXCEPTION WHEN OTHERS THEN
    v_direct_insert_error := SQLERRM;
  END;

  IF v_direct_insert_error IS DISTINCT FROM
     'Same-day swap requests must use the validated grouped swap offer flow.' THEN
    RAISE EXCEPTION 'Direct same-day insert was not blocked by the private context guard: %',
      coalesce(v_direct_insert_error,'insert unexpectedly succeeded');
  END IF;
END;
$test_grouped_same_day_swap_request_guard$;
