-- Rollback-only behavioral regression tests for safe inactive-servant deletion.
-- All fixture rows are created and removed by the enclosing transaction rollback.
BEGIN;
DO $delete_servant_tests$
DECLARE
  v_admin uuid;
  v_servant_profile uuid;
  v_clean_auth uuid := gen_random_uuid();
  v_schedule uuid;
  v_test_schedule uuid;
  v_request_assignment uuid;
  v_rule uuid;
  v_preference uuid;
  v_location uuid;
  v_active uuid := gen_random_uuid();
  v_assignment_blocked uuid := gen_random_uuid();
  v_request_blocked uuid := gen_random_uuid();
  v_clean uuid := gen_random_uuid();
  v_result jsonb;
  v_message text;
  v_audit_count integer;
BEGIN
  IF to_regprocedure('public.admin_delete_servant_record(uuid,boolean)') IS NULL
     OR to_regprocedure('gms_internal.admin_delete_servant_record(uuid,boolean)') IS NULL THEN
    RAISE EXCEPTION 'Dedicated servant deletion RPC is missing';
  END IF;
  IF NOT has_function_privilege('authenticated','public.admin_delete_servant_record(uuid,boolean)','EXECUTE')
     OR has_function_privilege('anon','public.admin_delete_servant_record(uuid,boolean)','EXECUTE')
     OR has_function_privilege('authenticated','gms_internal.admin_delete_servant_record(uuid,boolean)','EXECUTE') IS FALSE THEN
    RAISE EXCEPTION 'Deletion RPC grants are not correctly configured';
  END IF;

  SELECT id INTO v_admin FROM public.profiles WHERE role='admin' ORDER BY created_at LIMIT 1;
  SELECT id INTO v_servant_profile FROM public.profiles WHERE role='servant' ORDER BY created_at LIMIT 1;
  SELECT id, location_id INTO v_schedule, v_location FROM public.schedules ORDER BY service_date DESC LIMIT 1;
  IF v_admin IS NULL OR v_servant_profile IS NULL OR v_schedule IS NULL THEN
    RAISE EXCEPTION 'Test requires existing admin/servant profiles and at least one schedule';
  END IF;
  INSERT INTO public.schedules(service_date, location_id, service_name, start_time, end_time)
  VALUES (current_date + 30, v_location, 'Deletion Regression Fixture', '08:00', '10:00')
  RETURNING id INTO v_test_schedule;

  INSERT INTO public.servants(id, full_name, active, auth_user_id)
  VALUES
    (v_active, 'Deletion Test Active', true, NULL),
    (v_assignment_blocked, 'Deletion Test Assignment History', false, NULL),
    (v_request_blocked, 'Deletion Test Request History', false, NULL),
    (v_clean, 'Deletion Test Clean Record', false, NULL);

  -- Give the clean deletion fixture its own retained Auth/profile account.
  INSERT INTO auth.users(
    id,aud,role,email,encrypted_password,email_confirmed_at,
    raw_app_meta_data,raw_user_meta_data,created_at,updated_at,is_sso_user,is_anonymous
  ) VALUES (
    v_clean_auth,'authenticated','authenticated',
    'delete-clean-'||v_clean_auth||'@example.invalid','',now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"username":"deleteclean","display_name":"Deletion Test Clean Record"}'::jsonb,
    now(),now(),false,false
  );
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id=v_clean_auth) THEN
    RAISE EXCEPTION 'Auth profile creation trigger did not create the clean fixture profile';
  END IF;
  UPDATE public.servants SET auth_user_id=v_clean_auth WHERE id=v_clean;

  -- Non-admin callers must be rejected before record lookup.
  PERFORM set_config('request.jwt.claim.sub', v_servant_profile::text, true);
  BEGIN
    PERFORM public.admin_delete_servant_record(v_active, false);
    RAISE EXCEPTION USING ERRCODE='ZX951', MESSAGE='Non-admin identity unexpectedly passed deletion authorization';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_message=MESSAGE_TEXT;
    IF v_message <> 'Only administrators can delete servant records' THEN RAISE; END IF;
  END;

  PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);

  -- Active records are never eligible, even for preview.
  BEGIN
    PERFORM public.admin_delete_servant_record(v_active, false);
    RAISE EXCEPTION USING ERRCODE='ZX952', MESSAGE='Active servant unexpectedly passed deletion guard';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_message=MESSAGE_TEXT;
    IF v_message <> 'Servant must be inactive before deletion' THEN RAISE; END IF;
  END;

  -- Any assignment history blocks deletion. Satisfy the normal role guard first.
  INSERT INTO public.servant_location_roles(servant_id, location_id, role)
  VALUES (v_assignment_blocked, v_location, 'FOH');
  INSERT INTO public.assignments(schedule_id, servant_id, role)
  VALUES (v_test_schedule, v_assignment_blocked, 'FOH');
  v_result := public.admin_delete_servant_record(v_assignment_blocked, false);
  IF (v_result->>'ready')::boolean IS DISTINCT FROM false
     OR (v_result->>'assignments_found')::integer <> 1 THEN
    RAISE EXCEPTION 'Assignment history was not detected by deletion preview: %', v_result;
  END IF;

  -- Even a cancelled historical serving request blocks deletion; create its original assignment.
  INSERT INTO public.servant_location_roles(servant_id, location_id, role)
  VALUES (v_request_blocked, v_location, 'Monitor');
  INSERT INTO public.assignments(schedule_id, servant_id, role)
  VALUES (v_test_schedule, v_request_blocked, 'Monitor')
  RETURNING id INTO v_request_assignment;
  UPDATE public.schedules SET status='published' WHERE id=v_test_schedule;
  INSERT INTO public.serving_requests(schedule_id, assignment_id, requester_servant_id, request_type, status)
  VALUES (v_test_schedule, v_request_assignment, v_request_blocked, 'replacement', 'pending');
  UPDATE public.serving_requests SET status='cancelled' WHERE requester_servant_id=v_request_blocked AND assignment_id=v_request_assignment;
  v_result := public.admin_delete_servant_record(v_request_blocked, false);
  IF (v_result->>'ready')::boolean IS DISTINCT FROM false
     OR (v_result->>'serving_requests_found')::integer <> 1 THEN
    RAISE EXCEPTION 'Serving-request history was not detected by deletion preview: %', v_result;
  END IF;

  -- A clean inactive record can be previewed, then deleted; linked profile remains.
  INSERT INTO public.servant_availability(servant_id, service_date, status)
  VALUES (v_clean, current_date + 14, 'available');
  INSERT INTO public.servant_location_roles(servant_id, location_id, role)
  VALUES (v_clean, v_location, 'FOH');
  INSERT INTO public.servant_availability_rules(
    servant_id, pattern, status, effective_from, effective_until,
    weekday, ordinal, weekdays, interval_weeks, notes, created_by
  ) VALUES (
    v_clean, 'saturday', 'unavailable', current_date + 30, NULL,
    6, 2, ARRAY[6]::smallint[], 1, 'Deletion cleanup regression', v_admin
  ) RETURNING id INTO v_rule;
  INSERT INTO public.servant_serving_preferences(
    servant_id, rule_type, days_of_week, start_time, end_time,
    location_id, service_names, specific_service_date, notes, active, created_by
  ) VALUES (
    v_clean, 'allowed_specific_service_date', ARRAY[]::smallint[],
    NULL, NULL, v_location, ARRAY['Deletion Cleanup Fixture']::text[], current_date + 45,
    'Deletion cleanup regression', true, v_admin
  ) RETURNING id INTO v_preference;

  v_result := public.admin_delete_servant_record(v_clean, false);
  IF (v_result->>'ready')::boolean IS DISTINCT FROM true
     OR (v_result->>'linked_account_preserved')::boolean IS DISTINCT FROM true
     OR (v_result->>'availability_entries_to_remove')::integer <> 1
     OR (v_result->>'recurring_rules_to_remove')::integer <> 1
     OR (v_result->>'preferences_to_remove')::integer <> 1
     OR (v_result->>'church_qualifications_to_remove')::integer <> 1 THEN
    RAISE EXCEPTION 'Eligible inactive servant preview is incorrect: %', v_result;
  END IF;

  v_result := public.admin_delete_servant_record(v_clean, true);
  IF (v_result->>'executed')::boolean IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Eligible inactive servant deletion did not execute: %', v_result;
  END IF;
  IF EXISTS (SELECT 1 FROM public.servants WHERE id=v_clean) THEN
    RAISE EXCEPTION 'Servant row remains after successful deletion';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id=v_clean_auth)
     OR NOT EXISTS (SELECT 1 FROM auth.users WHERE id=v_clean_auth) THEN
    RAISE EXCEPTION 'Linked login/profile was deleted unexpectedly';
  END IF;
  IF EXISTS (SELECT 1 FROM public.servant_availability WHERE servant_id=v_clean)
     OR EXISTS (SELECT 1 FROM public.servant_availability_rules WHERE servant_id=v_clean)
     OR EXISTS (SELECT 1 FROM public.servant_serving_preferences WHERE servant_id=v_clean)
     OR EXISTS (SELECT 1 FROM public.servant_location_roles WHERE servant_id=v_clean) THEN
    RAISE EXCEPTION 'Servant-specific availability, rules, preferences or qualifications were not cleaned up';
  END IF;
  IF EXISTS (SELECT 1 FROM public.servant_availability_rules WHERE id=v_rule)
     OR EXISTS (SELECT 1 FROM public.servant_serving_preferences WHERE id=v_preference) THEN
    RAISE EXCEPTION 'Explicit cleanup did not remove the fixture rule and preference rows';
  END IF;
  SELECT count(*) INTO v_audit_count
    FROM public.audit_logs
   WHERE table_name='servants'
     AND record_id=v_clean::text
     AND action='DELETE_INACTIVE_SERVANT';
  IF v_audit_count <> 1 THEN
    RAISE EXCEPTION 'Expected exactly one deletion audit entry, found %', v_audit_count;
  END IF;
END;
$delete_servant_tests$;
ROLLBACK;
