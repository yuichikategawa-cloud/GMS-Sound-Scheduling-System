-- This regression uses the same seeded source/recipient group shown in the QA report.
-- The outer test transaction is supplied by the Phase 1 workflow and is rolled back.
--
-- Disable only the separate D-3 cutoff trigger within this rollback-only test so
-- the fixture remains valid after its calendar cutoff passes. The date-cutoff
-- guard has its own regression suite; this test isolates same-day request routing.
ALTER TABLE public.serving_requests DISABLE TRIGGER serving_requests_d3_cutoff;

DO $test_grouped_same_day_swap_request_guard$
DECLARE
  v_requester_id uuid := '15eef066-1d8b-4d30-ad9f-89e0f5db76f8';
  v_requester_auth uuid := 'b7f97da8-6a74-404c-8ad4-c0410d3965bd';
  v_target_servant_id uuid := '3eb2876c-8dbf-4aee-b4a7-ea72e0ac43b7';
  v_target_location_id uuid;
  v_source_ids uuid[] := ARRAY[
    'dc4b7d66-4581-45e0-9714-4ee6946c66db'::uuid,
    '4c9ef961-0931-40e8-bd5d-44f2fae67eed'::uuid
  ];
  v_target_ids uuid[] := ARRAY[
    '4a65491f-e5c2-48f2-95b7-d36bda2b22e2'::uuid,
    '6b88edcc-3fe8-4802-9c62-78aacb0d0775'::uuid,
    '97a949cc-8b73-4298-8547-4dd9b43202c3'::uuid
  ];
  v_offer_id uuid;
  v_request_id uuid;
  v_item_count integer;
  v_context_count integer;
  v_direct_insert_error text;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.servants
    WHERE id = v_requester_id AND auth_user_id = v_requester_auth AND active IS TRUE
  ) OR NOT EXISTS (
    SELECT 1 FROM public.servants
    WHERE id = v_target_servant_id AND active IS TRUE
  ) THEN
    RAISE EXCEPTION 'The known grouped same-day swap fixture servants are unavailable';
  END IF;

  SELECT id INTO v_target_location_id
  FROM public.locations WHERE name = 'GMS Karawaci';
  IF v_target_location_id IS NULL THEN
    RAISE EXCEPTION 'The GMS Karawaci test location is missing';
  END IF;

  IF (SELECT array_agg(a.id ORDER BY s.start_time,a.id)
      FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
      WHERE a.servant_id=v_requester_id
        AND s.service_date=DATE '2026-12-27'
        AND s.location_id=(SELECT id FROM public.locations WHERE name='GMS BSD')
        AND s.status='published'
        AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta' > pg_catalog.clock_timestamp())
      IS DISTINCT FROM v_source_ids THEN
    RAISE EXCEPTION 'The requester two-service source group no longer matches the QA fixture';
  END IF;

  IF (SELECT array_agg(a.id ORDER BY s.start_time,a.id)
      FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
      WHERE a.servant_id=v_target_servant_id
        AND s.service_date=DATE '2026-12-27'
        AND s.location_id=v_target_location_id
        AND s.status='published'
        AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta' > pg_catalog.clock_timestamp())
      IS DISTINCT FROM v_target_ids THEN
    RAISE EXCEPTION 'The recipient three-service target group no longer matches the QA fixture';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.serving_requests r
    WHERE r.status='pending'
      AND (r.assignment_id=ANY(v_source_ids) OR r.target_assignment_id=ANY(v_source_ids)
        OR r.assignment_id=ANY(v_target_ids) OR r.target_assignment_id=ANY(v_target_ids))
  ) THEN
    RAISE EXCEPTION 'A pending request now involves one of the test assignments';
  END IF;

  PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_requester_auth::text, true);

  v_offer_id := public.create_grouped_swap_offer(
    v_source_ids,
    v_target_servant_id,
    DATE '2026-12-27',
    v_target_location_id,
    'QA regression: same-day grouped swap request trigger'
  );
  IF v_offer_id IS NULL THEN
    RAISE EXCEPTION 'The grouped same-day offer RPC did not return an offer id';
  END IF;

  SELECT request_id INTO v_request_id
  FROM public.grouped_swap_offers
  WHERE id = v_offer_id
    AND target_service_date = DATE '2026-12-27'
    AND target_location_id = v_target_location_id
    AND source_assignment_ids = v_source_ids;
  IF v_request_id IS NULL THEN
    RAISE EXCEPTION 'The same-day grouped offer was not persisted with the original complete source bundle';
  END IF;

  SELECT count(*) INTO v_item_count
  FROM public.grouped_swap_offer_items
  WHERE offer_id = v_offer_id AND target_assignment_id = ANY(v_target_ids);
  IF v_item_count <> 3 THEN
    RAISE EXCEPTION 'Expected all three recipient services in the grouped offer, found %', v_item_count;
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

  -- The context is private and short-lived: a direct same-day insert without
  -- the trusted grouped-offer RPC must still be rejected by the generic guard.
  BEGIN
    INSERT INTO public.serving_requests (
      schedule_id,assignment_id,requester_servant_id,request_type,details,status,
      target_schedule_id,target_assignment_id,target_servant_id
    )
    SELECT
      r.schedule_id,r.assignment_id,r.requester_servant_id,'swap',
      'QA regression: direct same-day insert must remain blocked','pending',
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

ALTER TABLE public.serving_requests ENABLE TRIGGER serving_requests_d3_cutoff;
