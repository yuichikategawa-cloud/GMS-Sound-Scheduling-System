BEGIN;

-- A recipient may decline an expired offer, but may only accept while
-- the parent request is still pending and every source/target service
-- remains published and upcoming in Asia/Jakarta.
CREATE OR REPLACE FUNCTION gms_internal.respond_grouped_swap_offer(
  p_offer_id uuid,
  p_accept boolean,
  p_selected_assignment_ids uuid[] DEFAULT '{}'::uuid[]
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_offer public.grouped_swap_offers%rowtype;
  v_request public.serving_requests%rowtype;
  v_servant_id uuid;
  v_source_ids uuid[];
  v_target_ids uuid[];
  v_source_count integer;
  v_source_distinct_count integer;
  v_target_count integer;
  v_valid_source_count integer;
  v_valid_target_count integer;
  v_selected_count integer;
  v_checked_at timestamptz;
BEGIN
  -- This private RPC is part of the serialized scheduling write protocol.
  PERFORM gms_internal.acquire_scheduling_write_mutex();

  SELECT s.id INTO v_servant_id
  FROM public.servants s
  WHERE s.auth_user_id = auth.uid()
    AND coalesce(s.active, false)
  LIMIT 1;

  SELECT *
  INTO v_offer
  FROM public.grouped_swap_offers
  WHERE id = p_offer_id
  FOR UPDATE;

  IF NOT FOUND
     OR v_offer.target_servant_id IS DISTINCT FROM v_servant_id
     OR v_offer.response_status <> 'pending' THEN
    RAISE EXCEPTION 'This swap offer is unavailable or no longer awaiting your response';
  END IF;

  IF p_accept IS NULL THEN
    RAISE EXCEPTION 'Choose whether to accept or decline this swap offer';
  END IF;

  -- Declining remains available even after a service starts or the
  -- parent request has already been resolved.
  IF NOT p_accept THEN
    UPDATE public.grouped_swap_offers
    SET response_status = 'declined',
        selected_assignment_ids = '{}'::uuid[],
        responded_at = clock_timestamp()
    WHERE id = p_offer_id;

    UPDATE public.serving_requests
    SET status = 'declined',
        reviewed_at = clock_timestamp()
    WHERE id = v_offer.request_id
      AND status = 'pending';
    RETURN;
  END IF;

  SELECT *
  INTO v_request
  FROM public.serving_requests
  WHERE id = v_offer.request_id
  FOR UPDATE;

  IF NOT FOUND OR v_request.status IS DISTINCT FROM 'pending' THEN
    RAISE EXCEPTION 'This swap request is no longer pending; the offer can no longer be accepted';
  END IF;

  -- Preserve support for older single-source offers that predate
  -- source_assignment_ids.
  v_source_ids := CASE
    WHEN cardinality(coalesce(v_offer.source_assignment_ids, '{}'::uuid[])) > 0
      THEN v_offer.source_assignment_ids
    ELSE ARRAY[v_request.assignment_id]::uuid[]
  END;

  SELECT coalesce(array_agg(i.target_assignment_id ORDER BY i.target_assignment_id), '{}'::uuid[])
  INTO v_target_ids
  FROM public.grouped_swap_offer_items i
  WHERE i.offer_id = p_offer_id;

  v_source_count := cardinality(coalesce(v_source_ids, '{}'::uuid[]));
  v_target_count := cardinality(coalesce(v_target_ids, '{}'::uuid[]));

  IF v_source_count NOT BETWEEN 1 AND 4
     OR v_target_count NOT BETWEEN 1 AND 4 THEN
    RAISE EXCEPTION 'One or more services in this offer are no longer available';
  END IF;

  SELECT count(DISTINCT source_id)
  INTO v_source_distinct_count
  FROM unnest(v_source_ids) AS source_rows(source_id)
  WHERE source_id IS NOT NULL;

  IF v_source_distinct_count <> v_source_count THEN
    RAISE EXCEPTION 'The original service group in this offer is invalid';
  END IF;

  -- Acquire row locks in a stable order after the global mutex. The
  -- timestamp is captured after any lock wait, so the test uses wall
  -- clock time rather than the transaction-start value of now().
  PERFORM s.id
  FROM public.schedules s
  WHERE s.id IN (
    SELECT a.schedule_id
    FROM public.assignments a
    WHERE a.id = ANY(v_source_ids || v_target_ids)
  )
  ORDER BY s.id
  FOR UPDATE;

  PERFORM a.id
  FROM public.assignments a
  WHERE a.id = ANY(v_source_ids || v_target_ids)
  ORDER BY a.id
  FOR UPDATE;

  v_checked_at := clock_timestamp();

  SELECT count(DISTINCT a.id)
  INTO v_valid_source_count
  FROM unnest(v_source_ids) AS source_rows(source_id)
  JOIN public.assignments a ON a.id = source_rows.source_id
  JOIN public.schedules s ON s.id = a.schedule_id
  WHERE a.servant_id = v_request.requester_servant_id
    AND s.status = 'published'
    AND (s.service_date + s.start_time) AT TIME ZONE 'Asia/Jakarta' > v_checked_at;

  IF v_valid_source_count <> v_source_count THEN
    RAISE EXCEPTION 'One or more original services have already started or are no longer available';
  END IF;

  -- Every service offered to the recipient must still exist, belong
  -- to the recipient, match the offer date/location, be published,
  -- and remain upcoming. The existing acceptance trigger continues
  -- to require the complete offer rather than a partial selection.
  SELECT count(DISTINCT a.id)
  INTO v_valid_target_count
  FROM public.grouped_swap_offer_items i
  JOIN public.assignments a ON a.id = i.target_assignment_id
  JOIN public.schedules s ON s.id = a.schedule_id
  WHERE i.offer_id = p_offer_id
    AND a.servant_id = v_offer.target_servant_id
    AND s.service_date = v_offer.target_service_date
    AND s.location_id = v_offer.target_location_id
    AND s.status = 'published'
    AND (s.service_date + s.start_time) AT TIME ZONE 'Asia/Jakarta' > v_checked_at;

  IF v_valid_target_count <> v_target_count THEN
    RAISE EXCEPTION 'One or more offered services have already started or are no longer available';
  END IF;

  SELECT count(DISTINCT selected_id)
  INTO v_selected_count
  FROM unnest(coalesce(p_selected_assignment_ids, '{}'::uuid[])) AS selections(selected_id)
  JOIN public.grouped_swap_offer_items i
    ON i.offer_id = p_offer_id
   AND i.target_assignment_id = selections.selected_id;

  IF v_selected_count < 1
     OR v_selected_count > 4
     OR v_selected_count <> cardinality(coalesce(p_selected_assignment_ids, '{}'::uuid[])) THEN
    RAISE EXCEPTION 'Select one or more services from this offer';
  END IF;

  UPDATE public.grouped_swap_offers
  SET response_status = 'accepted',
      selected_assignment_ids = p_selected_assignment_ids,
      responded_at = v_checked_at
  WHERE id = p_offer_id;
END;
$function$;

COMMIT;
