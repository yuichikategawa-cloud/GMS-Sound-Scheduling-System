-- Post-migration assertions. This file is run after each application of the
-- timestamped migration inside one outer transaction that is rolled back.
DO $assert_post_lock_scheduling_eligibility_clock$
DECLARE
  v_resolver text;
  v_d1 text;
  v_checked_at_count integer;
  v_clock_count integer;
  v_now_count integer;
  v_guard_count integer;
  v_signature text;
  v_oid oid;
  v_definition text;
  v_targets text[] := ARRAY[
    'gms_internal.create_grouped_swap_offer(uuid[],uuid,date,uuid,text)',
    'gms_internal.admin_execute_grouped_swap_offer(uuid)',
    'gms_internal.create_replacement_request_bundle(uuid[],text)',
    'gms_internal.admin_resolve_replacement(uuid,uuid)',
    'gms_internal.admin_execute_servant_swap(uuid)',
    'gms_internal.admin_swap_same_day_assignments(uuid,uuid)',
    'public.gms_validate_serving_request_insert()',
    'public.guard_servant_assignment_update()',
    'public.gms_guard_dated_availability_write()',
    'public.gms_guard_recurring_availability_write()'
  ];
BEGIN
  v_oid := pg_catalog.to_regprocedure(
    'gms_internal.admin_resolve_replacement(uuid,uuid)'
  );
  IF v_oid IS NULL THEN
    RAISE EXCEPTION 'Post-migration replacement resolver is missing';
  END IF;
  v_resolver := pg_catalog.pg_get_functiondef(v_oid);

  v_checked_at_count :=
    (pg_catalog.length(v_resolver)
     - pg_catalog.length(pg_catalog.replace(v_resolver, 'v_checked_at', '')))
    / pg_catalog.length('v_checked_at');
  v_clock_count :=
    (pg_catalog.length(v_resolver)
     - pg_catalog.length(pg_catalog.replace(v_resolver, 'clock_timestamp()', '')))
    / pg_catalog.length('clock_timestamp()');
  v_now_count :=
    (pg_catalog.length(v_resolver)
     - pg_catalog.length(pg_catalog.replace(v_resolver, 'pg_catalog.now()', '')))
    / pg_catalog.length('pg_catalog.now()');
  v_guard_count :=
    (pg_catalog.length(v_resolver)
     - pg_catalog.length(pg_catalog.replace(
         v_resolver,
         'One or more services in the replacement request are no longer published or upcoming',
         ''
       )))
    / pg_catalog.length('One or more services in the replacement request are no longer published or upcoming');

  IF v_checked_at_count <> 4 THEN
    RAISE EXCEPTION 'Expected 4 resolver wall-clock references after migration; found %', v_checked_at_count;
  END IF;
  IF v_clock_count <> 1 THEN
    RAISE EXCEPTION 'Expected one resolver clock_timestamp assignment; found %', v_clock_count;
  END IF;
  IF v_now_count <> 1 THEN
    RAISE EXCEPTION 'Only reviewed_at may retain pg_catalog.now(); found % uses', v_now_count;
  END IF;
  IF v_guard_count <> 1 THEN
    RAISE EXCEPTION 'Expected one replacement deadline guard after deduplication; found %', v_guard_count;
  END IF;
  IF pg_catalog.strpos(v_resolver, 'reviewed_at = pg_catalog.now()') = 0
     OR pg_catalog.strpos(v_resolver, '> v_checked_at') = 0
     OR pg_catalog.strpos(v_resolver, '<= v_checked_at') = 0 THEN
    RAISE EXCEPTION 'Replacement eligibility or audit timestamp semantics are incorrect';
  END IF;

  FOREACH v_signature IN ARRAY v_targets LOOP
    v_oid := pg_catalog.to_regprocedure(v_signature);
    IF v_oid IS NULL THEN
      RAISE EXCEPTION 'Required post-lock scheduling target is missing: %', v_signature;
    END IF;
    v_definition := pg_catalog.pg_get_functiondef(v_oid);
    IF pg_catalog.strpos(v_definition, 'v_checked_at := pg_catalog.clock_timestamp();') = 0 THEN
      RAISE EXCEPTION 'Post-lock wall-clock assignment is missing from %', v_signature;
    END IF;
  END LOOP;

  v_oid := pg_catalog.to_regprocedure('public.auto_confirm_d1_assignments()');
  IF v_oid IS NULL THEN
    RAISE EXCEPTION 'D-1 automatic confirmation worker is missing';
  END IF;
  v_d1 := pg_catalog.pg_get_functiondef(v_oid);
  IF pg_catalog.strpos(v_d1, 'EXIT WHEN v_next_due_date = v_due_date') = 0
     OR pg_catalog.strpos(v_d1, 'FOR UPDATE OF a') = 0
     OR pg_catalog.strpos(v_d1, '> v_checked_at') = 0
     OR pg_catalog.strpos(v_d1, 'clock_timestamp()') = 0 THEN
    RAISE EXCEPTION 'D-1 post-lock recalculation/row-lock markers are incomplete';
  END IF;
END;
$assert_post_lock_scheduling_eligibility_clock$;
