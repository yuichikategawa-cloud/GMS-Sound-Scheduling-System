-- Rollback-only integration regression for complete same-day assignment
-- block swaps. Run after the group-swap migration on Staging.
-- Every servant, service, assignment, notification and qualification change
-- in this test is reverted by the final ROLLBACK.

BEGIN;

DO $same_day_assignment_group_swap$
DECLARE
  v_admin uuid;
  v_non_admin uuid;
  v_karawaci uuid;
  v_alam uuid;
  v_michael uuid;
  v_alvino uuid;
  v_monitor_karawaci uuid;
  v_monitor_alam uuid;
  v_prefix text;
  v_karawaci_services uuid[] := ARRAY[]::uuid[];
  v_alam_services uuid[] := ARRAY[]::uuid[];
  v_karawaci_assignments uuid[] := ARRAY[]::uuid[];
  v_alam_assignments uuid[] := ARRAY[]::uuid[];
  v_schedule_id uuid;
  v_seed_first uuid;
  v_seed_second uuid;
  v_message text;
  v_index integer;
BEGIN
  SELECT id INTO v_admin
  FROM public.profiles
  WHERE role = 'admin'
  ORDER BY created_at
  LIMIT 1;

  SELECT id INTO v_karawaci FROM public.locations WHERE name = 'GMS Karawaci';
  SELECT id INTO v_alam FROM public.locations WHERE name = 'GMS Alam Sutera';

  IF v_admin IS NULL OR v_karawaci IS NULL OR v_alam IS NULL THEN
    RAISE EXCEPTION 'A Staging administrator and both church locations are required';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin JWT simulation failed';
  END IF;

  -- Verify the exposed SECURITY DEFINER RPC rejects a signed-in non-admin.
  SELECT id INTO v_non_admin
  FROM public.profiles
  WHERE role <> 'admin'
  ORDER BY created_at
  LIMIT 1;

  IF v_non_admin IS NOT NULL THEN
    PERFORM set_config('request.jwt.claim.sub', v_non_admin::text, true);
    BEGIN
      PERFORM public.admin_swap_same_day_assignments(gen_random_uuid(), gen_random_uuid());
      RAISE EXCEPTION 'A non-admin was allowed to invoke the direct assignment-block swap';
    EXCEPTION WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
      IF v_message NOT LIKE 'Only administrators can perform direct assignment swaps%' THEN
        RAISE EXCEPTION 'Unexpected non-admin swap authorization result: %', v_message;
      END IF;
    END;
    PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
  END IF;

  v_prefix := 'GMS_TEST_GROUP_SWAP_' || left(md5(txid_current()::text), 10);

  INSERT INTO public.servants(full_name, active)
  VALUES (v_prefix || '_Michael', true)
  RETURNING id INTO v_michael;

  INSERT INTO public.servants(full_name, active)
  VALUES (v_prefix || '_Alvino', true)
  RETURNING id INTO v_alvino;

  INSERT INTO public.servants(full_name, active)
  VALUES (v_prefix || '_Karawaci_Monitor', true)
  RETURNING id INTO v_monitor_karawaci;

  INSERT INTO public.servants(full_name, active)
  VALUES (v_prefix || '_Alam_Monitor', true)
  RETURNING id INTO v_monitor_alam;

  INSERT INTO public.servant_location_roles (servant_id, location_id, role)
  VALUES
    (v_michael, v_karawaci, 'FOH'),
    (v_michael, v_alam, 'FOH'),
    (v_alvino, v_karawaci, 'FOH'),
    (v_alvino, v_alam, 'FOH'),
    (v_monitor_karawaci, v_karawaci, 'Monitor'),
    (v_monitor_alam, v_alam, 'Monitor');

  -- Create three sequential services for each servant at their original church.
  FOR v_index IN 1..3 LOOP
    v_schedule_id := public.admin_save_schedule_with_assignments(
      NULL,
      jsonb_build_object(
        'service_date', '2099-12-26',
        'location_id', v_karawaci,
        'service_name', v_prefix || '_K' || v_index,
        'start_time', to_char(time '07:00' + ((v_index - 1) * interval '2 hours'), 'HH24:MI'),
        'end_time', to_char(time '09:00' + ((v_index - 1) * interval '2 hours'), 'HH24:MI')
      ),
      jsonb_build_array(
        jsonb_build_object('role', 'FOH', 'servant_id', v_michael),
        jsonb_build_object('role', 'Monitor', 'servant_id', v_monitor_karawaci)
      )
    );
    v_karawaci_services := array_append(v_karawaci_services, v_schedule_id);

    v_schedule_id := public.admin_save_schedule_with_assignments(
      NULL,
      jsonb_build_object(
        'service_date', '2099-12-26',
        'location_id', v_alam,
        'service_name', v_prefix || '_A' || v_index,
        'start_time', to_char(time '07:00' + ((v_index - 1) * interval '2 hours'), 'HH24:MI'),
        'end_time', to_char(time '09:00' + ((v_index - 1) * interval '2 hours'), 'HH24:MI')
      ),
      jsonb_build_array(
        jsonb_build_object('role', 'FOH', 'servant_id', v_alvino),
        jsonb_build_object('role', 'Monitor', 'servant_id', v_monitor_alam)
      )
    );
    v_alam_services := array_append(v_alam_services, v_schedule_id);
  END LOOP;

  PERFORM public.admin_publish_schedules_grouped(
    NULL, v_karawaci_services || v_alam_services, 'published'
  );

  SELECT array_agg(a.id ORDER BY s.start_time)
  INTO v_karawaci_assignments
  FROM public.assignments a
  JOIN public.schedules s ON s.id = a.schedule_id
  WHERE a.schedule_id = ANY(v_karawaci_services)
    AND a.servant_id = v_michael;

  SELECT array_agg(a.id ORDER BY s.start_time)
  INTO v_alam_assignments
  FROM public.assignments a
  JOIN public.schedules s ON s.id = a.schedule_id
  WHERE a.schedule_id = ANY(v_alam_services)
    AND a.servant_id = v_alvino;

  IF cardinality(v_karawaci_assignments) <> 3 OR cardinality(v_alam_assignments) <> 3 THEN
    RAISE EXCEPTION 'The swap fixtures did not create three assignments per church';
  END IF;

  v_seed_first := v_karawaci_assignments[1];
  v_seed_second := v_alam_assignments[1];

  UPDATE public.assignments
  SET confirmation_status = 'confirmed'
  WHERE id = ANY(v_karawaci_assignments) OR id = ANY(v_alam_assignments);

  -- One seed assignment must exchange all three services in both blocks.
  PERFORM public.admin_swap_same_day_assignments(v_seed_first, v_seed_second);

  IF (
    SELECT count(*) FROM public.assignments
    WHERE schedule_id = ANY(v_karawaci_services) AND servant_id = v_alvino
  ) <> 3 OR (
    SELECT count(*) FROM public.assignments
    WHERE schedule_id = ANY(v_alam_services) AND servant_id = v_michael
  ) <> 3 THEN
    RAISE EXCEPTION 'The RPC did not exchange all six assignments across the two churches';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.assignments
    WHERE (schedule_id = ANY(v_karawaci_services) OR schedule_id = ANY(v_alam_services))
      AND confirmation_status <> 'pending'
  ) THEN
    RAISE EXCEPTION 'All affected assignment confirmations must reset to pending';
  END IF;

  -- Remove Michael's qualification at Karawaci, then attempt to reverse the
  -- exchange. The RPC must reject the entire block without moving any row.
  DELETE FROM public.servant_location_roles
  WHERE servant_id = v_michael
    AND location_id = v_karawaci
    AND role = 'FOH';

  BEGIN
    PERFORM public.admin_swap_same_day_assignments(v_seed_first, v_seed_second);
    RAISE EXCEPTION 'The reverse group swap should have failed role qualification validation';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message NOT LIKE 'The complete swap would assign a servant to a role they are not qualified%' THEN
      RAISE EXCEPTION 'Unexpected reverse-swap error: %', v_message;
    END IF;
  END;

  IF (
    SELECT count(*) FROM public.assignments
    WHERE schedule_id = ANY(v_karawaci_services) AND servant_id = v_alvino
  ) <> 3 OR (
    SELECT count(*) FROM public.assignments
    WHERE schedule_id = ANY(v_alam_services) AND servant_id = v_michael
  ) <> 3 THEN
    RAISE EXCEPTION 'A rejected group swap partially changed assignment data';
  END IF;
END;
$same_day_assignment_group_swap$;

ROLLBACK;
