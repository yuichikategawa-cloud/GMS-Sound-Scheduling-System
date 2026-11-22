-- Rollback-only regression for exact-date church/service allowances over
-- recurring Unavailable rules. An explicit date-specific Unavailable remains
-- a hard block and a narrow exception must not leak to another service,
-- location or date.

BEGIN;

CREATE TEMP TABLE gms_specific_service_override_fixture (
  scenario text PRIMARY KEY,
  admin_id uuid NOT NULL,
  servant_id uuid NOT NULL,
  karawaci_id uuid NOT NULL,
  alam_id uuid NOT NULL,
  prefix text NOT NULL
) ON COMMIT DROP;

DO $specific_service_override_setup$
DECLARE
  v_admin uuid;
  v_karawaci uuid;
  v_alam uuid;
  v_prefix text := 'GMS_TEST_SPECIFIC_SERVICE_OVERRIDE_' || left(md5(txid_current()::text), 10);
  v_servant_id uuid;
  v_scenario text;
BEGIN
  SELECT id INTO v_admin
  FROM public.profiles
  WHERE role = 'admin'
  ORDER BY created_at
  LIMIT 1;

  SELECT id INTO v_karawaci FROM public.locations WHERE name = 'GMS Karawaci';
  SELECT id INTO v_alam FROM public.locations WHERE name = 'GMS Alam Sutera';

  IF v_admin IS NULL OR v_karawaci IS NULL OR v_alam IS NULL THEN
    RAISE EXCEPTION 'Staging requires an administrator and both test church locations';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);

  FOREACH v_scenario IN ARRAY ARRAY['allow', 'other_church', 'explicit_unavailable'] LOOP
    INSERT INTO public.servants(full_name, active)
    VALUES (v_prefix || '_' || v_scenario, true)
    RETURNING id INTO v_servant_id;

    INSERT INTO gms_specific_service_override_fixture(
      scenario, admin_id, servant_id, karawaci_id, alam_id, prefix
    ) VALUES (
      v_scenario, v_admin, v_servant_id, v_karawaci, v_alam, v_prefix
    );

    -- Each test servant is role-qualified at both churches so any failure
    -- below is specifically caused by the availability rule under test.
    INSERT INTO public.servant_location_roles(servant_id, location_id, role)
    VALUES
      (v_servant_id, v_karawaci, 'FOH'),
      (v_servant_id, v_alam, 'FOH');

    INSERT INTO public.servant_availability_rules(
      servant_id, pattern, status, effective_from, effective_until, notes
    ) VALUES (
      v_servant_id, 'saturday', 'unavailable',
      DATE '2099-01-01', DATE '2099-12-31',
      'rollback-only specific service override test'
    );

    INSERT INTO public.servant_serving_preferences(
      servant_id, rule_type, specific_service_date, location_id,
      service_names, active, created_by, notes
    ) VALUES (
      v_servant_id, 'allowed_specific_service_date', DATE '2099-12-26',
      v_karawaci, ARRAY['AOG']::text[], true, v_admin,
      'rollback-only AOG at Karawaci exact-date override test'
    );
  END LOOP;

  -- This third servant has both the exact scoped preference and an explicit
  -- date-specific Unavailable record. That record must remain authoritative.
  SELECT servant_id INTO v_servant_id
  FROM gms_specific_service_override_fixture
  WHERE scenario = 'explicit_unavailable';

  INSERT INTO public.servant_availability(servant_id, service_date, status, notes)
  VALUES (
    v_servant_id, DATE '2099-12-26', 'unavailable',
    'rollback-only explicit unavailable must remain a hard block'
  );
END;
$specific_service_override_setup$;

-- Run in a separate SQL statement from fixture creation so STABLE helpers
-- see the saved fixture rows, matching the real application write sequence.
DO $specific_service_override_regression$
DECLARE
  v_fixture record;
  v_schedule_id uuid;
  v_message text;
BEGIN
  SELECT * INTO STRICT v_fixture
  FROM gms_specific_service_override_fixture
  WHERE scenario = 'allow';

  PERFORM set_config('request.jwt.claim.sub', v_fixture.admin_id::text, true);

  -- A specific-date Unavailable submission remains a hard block even when
  -- the matching exact-date AOG/Karawaci allowance exists.
  SELECT * INTO STRICT v_fixture
  FROM gms_specific_service_override_fixture
  WHERE scenario = 'explicit_unavailable';

  BEGIN
    PERFORM public.admin_save_schedule_with_assignments(
      NULL,
      jsonb_build_object(
        'service_date', '2099-12-26',
        'location_id', v_fixture.karawaci_id,
        'service_name', 'AOG',
        'start_time', '16:00',
        'end_time', '18:00'
      ),
      jsonb_build_array(jsonb_build_object('role', 'FOH', 'servant_id', v_fixture.servant_id))
    );
    RAISE EXCEPTION 'The specific-date AOG allowance incorrectly bypassed explicit Unavailable';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message NOT LIKE 'A selected servant is marked unavailable on the service date%' THEN
      RAISE EXCEPTION 'Unexpected explicit-unavailable result: %', v_message;
    END IF;
  END;

  SELECT * INTO STRICT v_fixture
  FROM gms_specific_service_override_fixture
  WHERE scenario = 'allow';

  -- Matching exact date + Karawaci + AOG must be allowed despite the recurring
  -- Saturday Unavailable rule, through the real admin schedule-save RPC.
  v_schedule_id := public.admin_save_schedule_with_assignments(
    NULL,
    jsonb_build_object(
      'service_date', '2099-12-26',
      'location_id', v_fixture.karawaci_id,
      'service_name', 'AOG',
      'start_time', '16:00',
      'end_time', '18:00'
    ),
    jsonb_build_array(jsonb_build_object('role', 'FOH', 'servant_id', v_fixture.servant_id))
  );

  IF NOT EXISTS (
    SELECT 1 FROM public.assignments
    WHERE schedule_id = v_schedule_id
      AND servant_id = v_fixture.servant_id
      AND role = 'FOH'
  ) THEN
    RAISE EXCEPTION 'The matching specific-date AOG/Karawaci exception did not allow assignment';
  END IF;

  -- The actual publication RPC must use the same exception semantics.
  PERFORM public.admin_publish_schedules_grouped(NULL, ARRAY[v_schedule_id], 'published');

  IF NOT EXISTS (
    SELECT 1 FROM public.schedules
    WHERE id = v_schedule_id AND status = 'published'
  ) THEN
    RAISE EXCEPTION 'The matching AOG/Karawaci exception did not permit publication';
  END IF;

  -- Same servant, same date and same church, but another service: blocked.
  BEGIN
    PERFORM public.admin_save_schedule_with_assignments(
      NULL,
      jsonb_build_object(
        'service_date', '2099-12-26',
        'location_id', v_fixture.karawaci_id,
        'service_name', 'Service 1',
        'start_time', '09:00',
        'end_time', '11:00'
      ),
      jsonb_build_array(jsonb_build_object('role', 'FOH', 'servant_id', v_fixture.servant_id))
    );
    RAISE EXCEPTION 'AOG exception incorrectly allowed Service 1 on the same date';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message NOT LIKE 'A selected servant is unavailable under a recurring rule%' THEN
      RAISE EXCEPTION 'Unexpected other-service result: %', v_message;
    END IF;
  END;

  -- Same service and date, but another church: blocked.
  SELECT * INTO STRICT v_fixture
  FROM gms_specific_service_override_fixture
  WHERE scenario = 'other_church';

  BEGIN
    PERFORM public.admin_save_schedule_with_assignments(
      NULL,
      jsonb_build_object(
        'service_date', '2099-12-26',
        'location_id', v_fixture.alam_id,
        'service_name', 'AOG',
        'start_time', '16:00',
        'end_time', '18:00'
      ),
      jsonb_build_array(jsonb_build_object('role', 'FOH', 'servant_id', v_fixture.servant_id))
    );
    RAISE EXCEPTION 'Karawaci exception incorrectly allowed AOG at Alam Sutera';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message NOT LIKE 'A selected servant is unavailable under a recurring rule%' THEN
      RAISE EXCEPTION 'Unexpected other-church result: %', v_message;
    END IF;
  END;

  -- Same service and church, but a different Saturday: blocked.
  BEGIN
    PERFORM public.admin_save_schedule_with_assignments(
      NULL,
      jsonb_build_object(
        'service_date', '2099-12-19',
        'location_id', v_fixture.karawaci_id,
        'service_name', 'AOG',
        'start_time', '16:00',
        'end_time', '18:00'
      ),
      jsonb_build_array(jsonb_build_object('role', 'FOH', 'servant_id', v_fixture.servant_id))
    );
    RAISE EXCEPTION 'The Dec 26 exception incorrectly allowed AOG on Dec 19';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message NOT LIKE 'A selected servant is unavailable under a recurring rule%' THEN
      RAISE EXCEPTION 'Unexpected other-date result: %', v_message;
    END IF;
  END;

END;
$specific_service_override_regression$;

ROLLBACK;
