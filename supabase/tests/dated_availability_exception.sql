-- Rollback-only regression for a date-specific Available exception to a
-- recurring Unavailable rule. Exercises the shared matcher, admin schedule
-- save RPC and admin publication RPC. All fixture rows are rolled back.

BEGIN;

CREATE TEMP TABLE gms_availability_exception_fixture (
  admin_id uuid NOT NULL,
  location_id uuid NOT NULL,
  servant_id uuid NOT NULL,
  schedule_id uuid
) ON COMMIT DROP;

WITH admin_row AS (
  SELECT id FROM public.profiles WHERE role = 'admin' ORDER BY created_at LIMIT 1
),
location_row AS (
  SELECT id FROM public.locations WHERE name = 'GMS Karawaci'
),
new_servant AS (
  INSERT INTO public.servants(full_name, active)
  VALUES ('GMS_TEST_AVAIL_EXCEPTION_' || left(md5(txid_current()::text), 10), true)
  RETURNING id
)
INSERT INTO gms_availability_exception_fixture(admin_id, location_id, servant_id)
SELECT admin_row.id, location_row.id, new_servant.id
FROM admin_row CROSS JOIN location_row CROSS JOIN new_servant;

INSERT INTO public.servant_location_roles(servant_id, location_id, role)
SELECT servant_id, location_id, 'FOH'
FROM gms_availability_exception_fixture;

INSERT INTO public.servant_availability_rules(
  servant_id, pattern, status, effective_from, effective_until, weekday, ordinal, notes
)
SELECT servant_id, 'saturday', 'unavailable',
       DATE '2099-01-01', DATE '2099-12-31', 6, 1,
       'rollback-only explicit exception test'
FROM gms_availability_exception_fixture;

-- Separate statement so the STABLE matcher sees the explicit-date exception
-- in its statement snapshot, just as the real app sees the saved row.
INSERT INTO public.servant_availability(servant_id, service_date, status, notes)
SELECT servant_id, DATE '2099-12-26', 'available',
       'rollback-only explicit exception test'
FROM gms_availability_exception_fixture;

DO $availability_exception_regression$
DECLARE
  v_fixture record;
  v_rule public.servant_availability_rules%rowtype;
  v_schedule uuid;
  v_message text;
BEGIN
  SELECT * INTO STRICT v_fixture FROM gms_availability_exception_fixture;
  PERFORM set_config('request.jwt.claim.sub', v_fixture.admin_id::text, true);

  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin JWT simulation failed';
  END IF;

  SELECT * INTO STRICT v_rule
  FROM public.servant_availability_rules
  WHERE servant_id = v_fixture.servant_id
    AND notes = 'rollback-only explicit exception test';

  IF public.gms_availability_rule_matches(v_rule, DATE '2099-12-26') THEN
    RAISE EXCEPTION 'The recurring matcher did not yield to the exact-date Available exception';
  END IF;

  IF NOT public.gms_availability_rule_matches(v_rule, DATE '2099-12-19') THEN
    RAISE EXCEPTION 'The recurring matcher failed to retain unavailability for a different Saturday';
  END IF;

  v_schedule := public.admin_save_schedule_with_assignments(
    NULL,
    jsonb_build_object(
      'service_date', '2099-12-26',
      'location_id', v_fixture.location_id,
      'service_name', 'GMS_TEST_AVAIL_EXCEPTION_' || left(md5(txid_current()::text), 10) || '_available',
      'start_time', '08:00',
      'end_time', '09:00'
    ),
    jsonb_build_array(jsonb_build_object('role', 'FOH', 'servant_id', v_fixture.servant_id))
  );

  IF NOT EXISTS (
    SELECT 1 FROM public.assignments
    WHERE schedule_id = v_schedule AND servant_id = v_fixture.servant_id AND role = 'FOH'
  ) THEN
    RAISE EXCEPTION 'A dated Available exception did not permit the Saturday assignment';
  END IF;

  UPDATE gms_availability_exception_fixture SET schedule_id = v_schedule;

  PERFORM public.admin_publish_schedules_grouped(
    NULL, ARRAY[v_schedule], 'published'
  );

  IF NOT EXISTS (
    SELECT 1 FROM public.schedules
    WHERE id = v_schedule AND status = 'published'
  ) THEN
    RAISE EXCEPTION 'The publish RPC failed to publish the assignment with an explicit Available exception';
  END IF;

  BEGIN
    PERFORM public.admin_save_schedule_with_assignments(
      NULL,
      jsonb_build_object(
        'service_date', '2099-12-19',
        'location_id', v_fixture.location_id,
        'service_name', 'GMS_TEST_AVAIL_EXCEPTION_' || left(md5(txid_current()::text), 10) || '_blocked_recurring',
        'start_time', '09:00',
        'end_time', '10:00'
      ),
      jsonb_build_array(jsonb_build_object('role', 'FOH', 'servant_id', v_fixture.servant_id))
    );
    RAISE EXCEPTION 'Recurring Unavailable incorrectly allowed an assignment without a dated Available exception';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message NOT LIKE 'A selected servant is unavailable under a recurring rule%' THEN
      RAISE EXCEPTION 'Unexpected recurring-unavailability result: %', v_message;
    END IF;
  END;
END;
$availability_exception_regression$;

-- A date-specific Unavailable record remains a hard block, even though this
-- servant has an Available exception for a different date.
INSERT INTO public.servant_availability(servant_id, service_date, status, notes)
SELECT servant_id, DATE '2099-12-27', 'unavailable',
       'rollback-only explicit exception test'
FROM gms_availability_exception_fixture;

DO $explicit_unavailable_regression$
DECLARE
  v_fixture record;
  v_message text;
BEGIN
  SELECT * INTO STRICT v_fixture FROM gms_availability_exception_fixture;
  PERFORM set_config('request.jwt.claim.sub', v_fixture.admin_id::text, true);

  BEGIN
    PERFORM public.admin_save_schedule_with_assignments(
      NULL,
      jsonb_build_object(
        'service_date', '2099-12-27',
        'location_id', v_fixture.location_id,
        'service_name', 'GMS_TEST_AVAIL_EXCEPTION_' || left(md5(txid_current()::text), 10) || '_blocked_explicit',
        'start_time', '10:00',
        'end_time', '11:00'
      ),
      jsonb_build_array(jsonb_build_object('role', 'FOH', 'servant_id', v_fixture.servant_id))
    );
    RAISE EXCEPTION 'An explicit date-specific Unavailable record was incorrectly bypassed';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message NOT LIKE 'A selected servant is marked unavailable on the service date%' THEN
      RAISE EXCEPTION 'Unexpected explicit-unavailability result: %', v_message;
    END IF;
  END;
END;
$explicit_unavailable_regression$;

ROLLBACK;
