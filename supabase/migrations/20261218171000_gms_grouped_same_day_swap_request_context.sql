-- Permit same-day grouped swap requests only through the trusted grouped-offer RPC.
--
-- The grouped swap executor already supports a same-day exchange, but the
-- generic serving-request INSERT guard still rejected every same-date swap.
-- A transaction-scoped private context now lets only
-- gms_internal.create_grouped_swap_offer() cross that guard. Direct same-day
-- serving_requests inserts and same-schedule swaps remain rejected.
BEGIN;

CREATE TABLE IF NOT EXISTS gms_internal.grouped_swap_request_context (
  transaction_id bigint PRIMARY KEY,
  requester_servant_id uuid NOT NULL,
  source_assignment_ids uuid[] NOT NULL,
  source_schedule_id uuid NOT NULL,
  source_service_date date NOT NULL,
  target_servant_id uuid NOT NULL,
  target_service_date date NOT NULL,
  target_location_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp(),
  CHECK (pg_catalog.cardinality(source_assignment_ids) BETWEEN 1 AND 4),
  CHECK (source_assignment_ids[1] IS NOT NULL),
  CHECK (source_service_date = target_service_date)
);

COMMENT ON TABLE gms_internal.grouped_swap_request_context IS
  'Transaction-scoped authorization context used only while the trusted grouped-swap RPC inserts its serving_requests row. Rows must be deleted before the RPC returns and never committed.';

REVOKE ALL ON TABLE gms_internal.grouped_swap_request_context
  FROM PUBLIC, anon, authenticated;

DO $patch_grouped_swap_offer_context$
DECLARE
  v_oid oid;
  v_definition text;
  v_insert_anchor text := $anchor$  INSERT INTO public.serving_requests
    (schedule_id,assignment_id,requester_servant_id,request_type,details,status,target_schedule_id,target_assignment_id,target_servant_id)$anchor$;
  v_returning_anchor text := $anchor$  ORDER BY s.start_time,a.id LIMIT 1 RETURNING id INTO v_request_id;$anchor$;
  v_context_insert text := $insert_context$  IF p_target_service_date = v_source_schedule.service_date THEN
    INSERT INTO gms_internal.grouped_swap_request_context (
      transaction_id,
      requester_servant_id,
      source_assignment_ids,
      source_schedule_id,
      source_service_date,
      target_servant_id,
      target_service_date,
      target_location_id
    ) VALUES (
      pg_catalog.txid_current(),
      v_requester_id,
      p_source_assignment_ids,
      v_source.schedule_id,
      v_source_schedule.service_date,
      p_target_servant_id,
      p_target_service_date,
      p_target_location_id
    );
  END IF;

$insert_context$;
  v_context_cleanup text := $cleanup_context$
  IF p_target_service_date = v_source_schedule.service_date THEN
    DELETE FROM gms_internal.grouped_swap_request_context
    WHERE transaction_id = pg_catalog.txid_current();
  END IF;$cleanup_context$;
  v_insert_count integer;
  v_returning_count integer;
  v_has_insert_context boolean;
  v_has_cleanup_context boolean;
BEGIN
  v_oid := pg_catalog.to_regprocedure(
    'gms_internal.create_grouped_swap_offer(uuid[],uuid,date,uuid,text)'
  );
  IF v_oid IS NULL THEN
    RAISE EXCEPTION 'Required grouped swap offer creator is missing';
  END IF;

  v_definition := pg_catalog.pg_get_functiondef(v_oid);
  v_has_insert_context :=
    pg_catalog.strpos(v_definition, 'INSERT INTO gms_internal.grouped_swap_request_context') > 0;
  v_has_cleanup_context :=
    pg_catalog.strpos(v_definition, 'DELETE FROM gms_internal.grouped_swap_request_context') > 0;

  IF v_has_insert_context AND v_has_cleanup_context THEN
    RETURN;
  ELSIF v_has_insert_context OR v_has_cleanup_context THEN
    RAISE EXCEPTION 'Grouped swap creator has a partial same-day context patch';
  END IF;

  v_insert_count :=
    (pg_catalog.length(v_definition)
     - pg_catalog.length(pg_catalog.replace(v_definition, v_insert_anchor, '')))
    / pg_catalog.length(v_insert_anchor);
  v_returning_count :=
    (pg_catalog.length(v_definition)
     - pg_catalog.length(pg_catalog.replace(v_definition, v_returning_anchor, '')))
    / pg_catalog.length(v_returning_anchor);

  IF v_insert_count <> 1 OR v_returning_count <> 1 THEN
    RAISE EXCEPTION
      'Expected one grouped serving-request insert and RETURNING anchor; found insert %, returning %',
      v_insert_count, v_returning_count;
  END IF;

  v_definition := pg_catalog.replace(
    v_definition,
    v_insert_anchor,
    v_context_insert || v_insert_anchor
  );
  v_definition := pg_catalog.replace(
    v_definition,
    v_returning_anchor,
    v_returning_anchor || v_context_cleanup
  );

  EXECUTE v_definition;
END;
$patch_grouped_swap_offer_context$;

DO $patch_serving_request_same_day_guard$
DECLARE
  v_oid oid;
  v_definition text;
  v_compact_guard text := $old_guard$    IF v_target_schedule.id = v_source_schedule.id OR v_target_schedule.service_date = v_source_schedule.service_date THEN
      RAISE EXCEPTION 'A swap request must target a different service date.';
    END IF;$old_guard$;
  v_split_guard text := $old_guard$    IF v_target_schedule.id = v_source_schedule.id
       OR v_target_schedule.service_date = v_source_schedule.service_date THEN
      RAISE EXCEPTION
        'A swap request must target a different service date.';
    END IF;$old_guard$;
  v_new_guard text := $new_guard$    IF v_target_schedule.id = v_source_schedule.id THEN
      RAISE EXCEPTION 'A swap request must target a different service schedule.';
    END IF;

    IF v_target_schedule.service_date = v_source_schedule.service_date
       AND NOT EXISTS (
         SELECT 1
         FROM gms_internal.grouped_swap_request_context AS swap_context
         WHERE swap_context.transaction_id = pg_catalog.txid_current()
           AND swap_context.requester_servant_id = NEW.requester_servant_id
           AND swap_context.source_schedule_id = NEW.schedule_id
           AND swap_context.source_service_date = v_source_schedule.service_date
           AND swap_context.source_assignment_ids[1] = NEW.assignment_id
           AND NEW.assignment_id = ANY(swap_context.source_assignment_ids)
           AND swap_context.target_servant_id = NEW.target_servant_id
           AND swap_context.target_service_date = v_target_schedule.service_date
           AND swap_context.target_location_id = v_target_schedule.location_id
       ) THEN
      RAISE EXCEPTION 'Same-day swap requests must use the validated grouped swap offer flow.';
    END IF;$new_guard$;
  v_compact_count integer;
  v_split_count integer;
BEGIN
  v_oid := pg_catalog.to_regprocedure('public.gms_validate_serving_request_insert()');
  IF v_oid IS NULL THEN
    RAISE EXCEPTION 'Required serving-request INSERT guard is missing';
  END IF;

  v_definition := pg_catalog.pg_get_functiondef(v_oid);
  IF pg_catalog.strpos(v_definition, 'gms_internal.grouped_swap_request_context') > 0
     AND pg_catalog.strpos(v_definition, 'Same-day swap requests must use the validated grouped swap offer flow.') > 0 THEN
    RETURN;
  END IF;

  v_compact_count :=
    (pg_catalog.length(v_definition)
     - pg_catalog.length(pg_catalog.replace(v_definition, v_compact_guard, '')))
    / pg_catalog.length(v_compact_guard);
  v_split_count :=
    (pg_catalog.length(v_definition)
     - pg_catalog.length(pg_catalog.replace(v_definition, v_split_guard, '')))
    / pg_catalog.length(v_split_guard);

  IF v_compact_count + v_split_count <> 1 THEN
    RAISE EXCEPTION
      'Expected exactly one legacy same-date swap guard in gms_validate_serving_request_insert(); found compact %, split %',
      v_compact_count, v_split_count;
  END IF;

  IF v_compact_count = 1 THEN
    v_definition := pg_catalog.replace(v_definition, v_compact_guard, v_new_guard);
  ELSE
    v_definition := pg_catalog.replace(v_definition, v_split_guard, v_new_guard);
  END IF;

  EXECUTE v_definition;
END;
$patch_serving_request_same_day_guard$;

COMMIT;
