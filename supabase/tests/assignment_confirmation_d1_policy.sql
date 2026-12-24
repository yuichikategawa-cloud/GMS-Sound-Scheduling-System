-- Rollback-only integration regression for the D-1 automatic confirmation policy.
-- Requires 20261123083654_gms_harden_d1_confirmation_context_and_admin_notifications.sql.
-- Run manually in the Supabase SQL Editor as a database role allowed to call
-- SECURITY DEFINER routines. GitHub Actions currently checks SQL source only.

BEGIN;

DO $d1_confirmation_regression$
DECLARE
  v_admin_user_id uuid;
  v_servant_user_id uuid;
  v_servant_id uuid;
  v_location_id uuid;
  v_tomorrow_schedule_id uuid;
  v_future_schedule_id uuid;
  v_tomorrow_assignment_id uuid;
  v_future_assignment_id uuid;
  v_today_jakarta date := (pg_catalog.now() AT TIME ZONE 'Asia/Jakarta')::date;
  v_event_count bigint;
  v_admin_count bigint;
  v_message text;
  v_guard_definition text;
  v_confirmation_definition text;
BEGIN
  SELECT pg_catalog.pg_get_functiondef(
    'public.guard_servant_assignment_update()'::regprocedure
  ) INTO v_guard_definition;

  SELECT pg_catalog.pg_get_functiondef(
    'public.auto_confirm_d1_assignments()'::regprocedure
  ) INTO v_confirmation_definition;

  IF position('Assignments are automatically confirmed at D-1' IN v_guard_definition) = 0
     OR position('d1-admin-summary:' IN v_confirmation_definition) = 0
     OR position('p.id::text' IN v_confirmation_definition) = 0 THEN
    RAISE NOTICE 'D-1 integration regression skipped: the hardened D-1 migration is not yet applied to this database.';
    RETURN;
  END IF;

  -- The worker must obtain the global mutex, lock the assignments for the
  -- current D-1 date, and only then refresh its Jakarta date and wall clock.
  -- This guards the midnight-boundary lock-wait regression, not just the
  -- ordinary once-per-night happy path.
  IF position('gms_internal.acquire_scheduling_write_mutex()' IN v_confirmation_definition) = 0
     OR position('FOR UPDATE OF a' IN v_confirmation_definition) = 0
     OR position('v_next_due_date := v_jakarta_today + 1' IN v_confirmation_definition) = 0
     OR position('EXIT WHEN v_next_due_date = v_due_date' IN v_confirmation_definition) = 0
     OR position('> v_checked_at' IN v_confirmation_definition) = 0
     OR position('v_jakarta_today date :=' IN v_confirmation_definition) > 0
     OR length(v_confirmation_definition) - length(replace(v_confirmation_definition, 'clock_timestamp()', '')) < length('clock_timestamp()') * 2 THEN
    RAISE EXCEPTION 'D-1 worker must recalculate the Jakarta due date after row locks using wall-clock time';
  END IF;

  IF to_regnamespace('gms_internal') IS NULL
     OR to_regclass('gms_internal.assignment_operation_context') IS NULL THEN
    RAISE EXCEPTION 'Private assignment operation context is missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'gms_internal'
      AND c.relname = 'assignment_operation_context'
      AND c.relrowsecurity
  ) THEN
    RAISE EXCEPTION 'Private assignment operation context must have RLS enabled';
  END IF;

  -- Schema USAGE is intentionally granted to authenticated/service_role so
  -- SECURITY INVOKER public wrappers can resolve their private implementations.
  -- That does not grant access to the context table itself. Assert every table
  -- privilege is absent rather than incorrectly treating schema USAGE as table access.
  IF EXISTS (
    SELECT 1
    FROM unnest(ARRAY['anon', 'authenticated', 'service_role']) AS api_role(role_name)
    CROSS JOIN unnest(ARRAY[
      'SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER'
    ]) AS table_privilege(privilege_name)
    WHERE pg_catalog.has_table_privilege(
      api_role.role_name,
      'gms_internal.assignment_operation_context',
      table_privilege.privilege_name
    )
  ) THEN
    RAISE EXCEPTION 'API roles must not have table privileges on the private assignment operation context';
  END IF;

  IF to_regprocedure('public.auto_confirm_h7_assignments()') IS NOT NULL THEN
    RAISE EXCEPTION 'Obsolete H-7 confirmation function is still installed';
  END IF;
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'gms-auto-confirm-h7') THEN
    RAISE EXCEPTION 'Obsolete H-7 cron job is still active';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM cron.job
    WHERE jobname = 'gms-auto-confirm-d1'
      AND schedule = '0 17 * * *'
      AND command LIKE '%public.auto_confirm_d1_assignments()%'
      AND active
  ) THEN
    RAISE EXCEPTION 'D-1 cron job is missing, inactive or incorrectly scheduled';
  END IF;
  IF has_function_privilege('anon', 'public.auto_confirm_d1_assignments()', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.auto_confirm_d1_assignments()', 'EXECUTE')
     OR has_function_privilege('service_role', 'public.auto_confirm_d1_assignments()', 'EXECUTE') THEN
    RAISE EXCEPTION 'D-1 confirmation routine is executable by an API role';
  END IF;

  SELECT id INTO v_admin_user_id
  FROM public.profiles
  WHERE role = 'admin'
  ORDER BY created_at
  LIMIT 1;

  SELECT p.id INTO v_servant_user_id
  FROM public.profiles p
  WHERE p.role = 'servant'
    AND NOT EXISTS (
      SELECT 1
      FROM public.servants existing_servant
      WHERE existing_servant.auth_user_id = p.id
    )
  ORDER BY p.created_at
  LIMIT 1;

  SELECT id INTO v_location_id
  FROM public.locations
  ORDER BY name
  LIMIT 1;

  SELECT count(*) INTO v_admin_count FROM public.profiles WHERE role = 'admin';

  IF v_admin_user_id IS NULL OR v_servant_user_id IS NULL OR v_location_id IS NULL THEN
    RAISE EXCEPTION 'D-1 test requires an admin profile, an unlinked servant profile, and a location';
  END IF;

  INSERT INTO public.servants(full_name, active, auth_user_id)
  VALUES ('GMS rollback-only D-1 confirmation servant', true, v_servant_user_id)
  RETURNING id INTO v_servant_id;

  INSERT INTO public.servant_location_roles(servant_id, location_id, role)
  VALUES (v_servant_id, v_location_id, 'FOH')
  ON CONFLICT (servant_id, location_id, role) DO NOTHING;

  PERFORM set_config('request.jwt.claim.sub', v_admin_user_id::text, true);

  INSERT INTO public.schedules(service_date, location_id, service_name, start_time, end_time, status)
  VALUES (
    v_today_jakarta + 1, v_location_id, 'GMS_TEST_D1_' || gen_random_uuid()::text,
    time '09:00', time '10:00', 'draft'
  )
  RETURNING id INTO v_tomorrow_schedule_id;

  INSERT INTO public.schedules(service_date, location_id, service_name, start_time, end_time, status)
  VALUES (
    v_today_jakarta + 2, v_location_id, 'GMS_TEST_D2_' || gen_random_uuid()::text,
    time '09:00', time '10:00', 'draft'
  )
  RETURNING id INTO v_future_schedule_id;

  INSERT INTO public.assignments(schedule_id, servant_id, role, confirmation_status)
  VALUES (v_tomorrow_schedule_id, v_servant_id, 'FOH', 'pending')
  RETURNING id INTO v_tomorrow_assignment_id;

  INSERT INTO public.assignments(schedule_id, servant_id, role, confirmation_status)
  VALUES (v_future_schedule_id, v_servant_id, 'FOH', 'pending')
  RETURNING id INTO v_future_assignment_id;

  -- Publish through the production RPC so the test exercises the same
  -- integrity checks as normal administrator publishing.
  PERFORM public.admin_publish_schedules_grouped(
    v_location_id,
    ARRAY[v_tomorrow_schedule_id, v_future_schedule_id],
    'published'
  );

  -- Run as a servant identity to exercise the private transaction capability
  -- required by the assignment-update trigger.
  PERFORM set_config('request.jwt.claim.sub', v_servant_user_id::text, true);
  PERFORM public.auto_confirm_d1_assignments();

  IF (SELECT confirmation_status FROM public.assignments WHERE id = v_tomorrow_assignment_id)
     IS DISTINCT FROM 'confirmed' THEN
    RAISE EXCEPTION 'Published assignment for tomorrow was not automatically confirmed';
  END IF;

  IF (SELECT confirmation_status FROM public.assignments WHERE id = v_future_assignment_id)
     IS DISTINCT FROM 'pending' THEN
    RAISE EXCEPTION 'Assignment beyond D-1 was confirmed prematurely';
  END IF;

  SELECT count(*) INTO v_event_count
  FROM public.serving_notifications
  WHERE event_key = 'd1-auto-confirmed:' || v_tomorrow_assignment_id::text;

  IF v_event_count <> 1 THEN
    RAISE EXCEPTION 'Expected exactly one D-1 servant notification, found %', v_event_count;
  END IF;

  -- Every administrator must receive one recipient-specific summary key.
  SELECT count(*) INTO v_event_count
  FROM public.profiles p
  WHERE p.role = 'admin'
    AND (
      SELECT count(*)
      FROM public.serving_notifications n
      WHERE n.recipient_user_id = p.id
        AND n.event_key = 'd1-admin-summary:' || (v_today_jakarta + 1)::text || ':' || p.id::text
    ) = 1;

  IF v_event_count <> v_admin_count THEN
    RAISE EXCEPTION 'Expected one D-1 summary for each of % admins; found %', v_admin_count, v_event_count;
  END IF;

  -- A repeated run must not re-confirm or duplicate the notification.
  PERFORM public.auto_confirm_d1_assignments();

  SELECT count(*) INTO v_event_count
  FROM public.serving_notifications
  WHERE event_key = 'd1-auto-confirmed:' || v_tomorrow_assignment_id::text;

  IF v_event_count <> 1 THEN
    RAISE EXCEPTION 'Repeated D-1 execution duplicated its notification';
  END IF;

  SELECT count(*) INTO v_event_count
  FROM public.profiles p
  WHERE p.role = 'admin'
    AND (
      SELECT count(*)
      FROM public.serving_notifications n
      WHERE n.recipient_user_id = p.id
        AND n.event_key = 'd1-admin-summary:' || (v_today_jakarta + 1)::text || ':' || p.id::text
    ) = 1;

  IF v_event_count <> v_admin_count THEN
    RAISE EXCEPTION 'Repeated D-1 execution changed per-admin summary count';
  END IF;

  -- Manual servant confirmation remains prohibited outside the private job.
  BEGIN
    UPDATE public.assignments
       SET confirmation_status = 'confirmed'
     WHERE id = v_future_assignment_id;
    RAISE EXCEPTION USING ERRCODE = 'ZXD01', MESSAGE = 'Manual servant confirmation was accepted';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message NOT LIKE 'Assignments are automatically confirmed at D-1; manual servant confirmation is disabled%' THEN
      RAISE EXCEPTION 'Unexpected manual confirmation guard result: %', v_message;
    END IF;
  END;
END;
$d1_confirmation_regression$;

ROLLBACK;
