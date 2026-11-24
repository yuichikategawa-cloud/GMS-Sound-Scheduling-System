-- Rollback-only integration coverage for a successful servant-record merge.
-- Creates isolated auth/profile/servant/schedule fixtures. The outer transaction
-- rolls every fixture and audit row back after assertions complete.
BEGIN;
DO $merge_integration_tests$
DECLARE
  v_admin uuid;
  v_keep_auth uuid := gen_random_uuid();
  v_duplicate_auth uuid := gen_random_uuid();
  v_keep_servant uuid := gen_random_uuid();
  v_duplicate_servant uuid := gen_random_uuid();
  v_location uuid;
  v_schedule uuid;
  v_assignment uuid;
  v_pending_request uuid;
  v_availability uuid;
  v_available_override uuid;
  v_retained_availability uuid;
  v_rule uuid;
  v_retained_rule uuid;
  v_preference uuid;
  v_retained_preference uuid;
  v_transfer_selection jsonb;
  v_preview jsonb;
  v_result jsonb;
  v_message text;
  v_conflicting_preference uuid;
  v_assignment_after public.assignments%rowtype;
  v_audit_primary integer;
  v_audit_duplicate integer;
BEGIN
  IF to_regprocedure('public.admin_merge_servant_records(uuid,uuid,boolean,jsonb,boolean)') IS NULL
     OR to_regprocedure('gms_internal.admin_merge_servant_records(uuid,uuid,boolean,jsonb,boolean)') IS NULL THEN
    RAISE EXCEPTION 'Dedicated servant merge RPC is missing';
  END IF;

  SELECT id INTO v_admin FROM public.profiles WHERE role='admin' ORDER BY created_at LIMIT 1;
  SELECT id INTO v_location FROM public.locations ORDER BY created_at NULLS LAST LIMIT 1;
  IF v_admin IS NULL OR v_location IS NULL THEN
    RAISE EXCEPTION 'Integration test requires an existing admin profile and church location';
  END IF;

  -- Supabase's normal auth trigger creates the corresponding profiles.
  INSERT INTO auth.users(
    id,aud,role,email,encrypted_password,email_confirmed_at,
    raw_app_meta_data,raw_user_meta_data,created_at,updated_at,is_sso_user,is_anonymous
  ) VALUES
    (v_keep_auth,'authenticated','authenticated',
     'merge-keep-'||v_keep_auth||'@example.invalid','',now(),
     '{"provider":"email","providers":["email"]}'::jsonb,
     '{"username":"mergekeep","display_name":"Merge Integration Fixture"}'::jsonb,
     now(),now(),false,false),
    (v_duplicate_auth,'authenticated','authenticated',
     'merge-duplicate-'||v_duplicate_auth||'@example.invalid','',now(),
     '{"provider":"email","providers":["email"]}'::jsonb,
     '{"username":"mergeduplicate","display_name":"Merge Integration Fixture"}'::jsonb,
     now(),now(),false,false);

  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id=v_keep_auth)
     OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id=v_duplicate_auth) THEN
    RAISE EXCEPTION 'Auth profile creation trigger did not create both fixture profiles';
  END IF;

  INSERT INTO public.servants(id,full_name,active,auth_user_id,qualified_roles)
  VALUES
    (v_keep_servant,'Merge Integration Fixture',true,v_keep_auth,ARRAY['FOH']::text[]),
    (v_duplicate_servant,'Merge Integration Fixture',true,v_duplicate_auth,ARRAY['Monitor']::text[]);

  INSERT INTO public.servant_location_roles(servant_id,location_id,role)
  VALUES
    (v_keep_servant,v_location,'FOH'),
    (v_duplicate_servant,v_location,'Monitor');

  INSERT INTO public.schedules(service_date,location_id,service_name,start_time,end_time,status)
  VALUES(current_date + 90,v_location,'Merge Integration Fixture','10:00','12:00','draft')
  RETURNING id INTO v_schedule;

  INSERT INTO public.servant_availability(servant_id,service_date,status,notes)
  VALUES(v_duplicate_servant,current_date + 120,'available','Transfer fixture')
  RETURNING id INTO v_availability;
  INSERT INTO public.servant_availability_rules(
    servant_id,pattern,status,effective_from,effective_until,
    weekday,ordinal,weekdays,interval_weeks,notes,created_by
  ) VALUES (
    v_duplicate_servant,'custom_weekly','unavailable',current_date + 90,NULL,
    extract(dow FROM current_date + 90)::smallint,1,ARRAY[extract(dow FROM current_date + 90)::smallint],1,'Transfer fixture',v_admin
  ) RETURNING id INTO v_rule;
  INSERT INTO public.servant_availability(servant_id,service_date,status,notes)
  VALUES(v_duplicate_servant,current_date + 90,'available','Selected dated override for recurring unavailability')
  RETURNING id INTO v_available_override;

  -- Insert the assignment only after the recurring rule and its dated Available
  -- override exist, so the existing database guard accepts this valid fixture.
  INSERT INTO public.assignments(schedule_id,servant_id,role,confirmation_status)
  VALUES(v_schedule,v_duplicate_servant,'Monitor','confirmed')
  RETURNING id INTO v_assignment;

  -- A pending request tied to the duplicate must block merge before any mutation.
  -- The serving-request insert guard requires the requester to be the signed-in servant.
  PERFORM set_config('request.jwt.claim.sub',v_duplicate_auth::text,true);
  UPDATE public.schedules SET status='published' WHERE id=v_schedule;
  INSERT INTO public.serving_requests(
    schedule_id,assignment_id,requester_servant_id,request_type,status
  ) VALUES(v_schedule,v_assignment,v_duplicate_servant,'replacement','pending')
  RETURNING id INTO v_pending_request;

  INSERT INTO public.servant_serving_preferences(
    servant_id,rule_type,days_of_week,start_time,end_time,
    location_id,service_names,specific_service_date,notes,active,created_by
  ) VALUES (
    v_duplicate_servant,'allowed_specific_service_date',ARRAY[]::smallint[],
    NULL,NULL,v_location,ARRAY['Other Future Fixture']::text[],
    current_date + 200,'Transfer fixture',true,v_admin
  ) RETURNING id INTO v_preference;

  -- This selected allow-list preference would invalidate the duplicate's
  -- existing assignment because it allows the matching service only on a different date.
  INSERT INTO public.servant_serving_preferences(
    servant_id,rule_type,days_of_week,start_time,end_time,
    location_id,service_names,specific_service_date,notes,active,created_by
  ) VALUES (
    v_duplicate_servant,'allowed_specific_service_date',ARRAY[]::smallint[],
    NULL,NULL,v_location,ARRAY['Merge Integration Fixture']::text[],
    current_date + 200,'Preview conflict fixture',true,v_admin
  ) RETURNING id INTO v_conflicting_preference;

  INSERT INTO public.servant_availability(servant_id,service_date,status,notes)
  VALUES(v_duplicate_servant,current_date + 121,'unavailable','Leave on duplicate fixture')
  RETURNING id INTO v_retained_availability;
  INSERT INTO public.servant_availability_rules(
    servant_id,pattern,status,effective_from,effective_until,
    weekday,ordinal,weekdays,interval_weeks,notes,created_by
  ) VALUES (
    v_duplicate_servant,'sunday','unavailable',current_date + 181,NULL,
    0,2,ARRAY[0]::smallint[],1,'Leave on duplicate fixture',v_admin
  ) RETURNING id INTO v_retained_rule;
  INSERT INTO public.servant_serving_preferences(
    servant_id,rule_type,days_of_week,start_time,end_time,
    location_id,service_names,specific_service_date,notes,active,created_by
  ) VALUES (
    v_duplicate_servant,'allowed_specific_service_date',ARRAY[]::smallint[],
    NULL,NULL,v_location,ARRAY['Retained Fixture']::text[],
    current_date + 201,'Leave on duplicate fixture',true,v_admin
  ) RETURNING id INTO v_retained_preference;

  v_transfer_selection := jsonb_build_object(
    'availability_ids',jsonb_build_array(v_availability,v_available_override),
    'rule_ids',jsonb_build_array(v_rule),
    'preference_ids',jsonb_build_array(v_preference,v_conflicting_preference)
  );

  -- A servant login cannot call the admin-only merge RPC, even with valid record IDs.
  PERFORM set_config('request.jwt.claim.sub',v_duplicate_auth::text,true);
  BEGIN
    PERFORM public.admin_merge_servant_records(v_keep_servant,v_duplicate_servant,false,v_transfer_selection,false);
    RAISE EXCEPTION USING ERRCODE='ZX952', MESSAGE='Non-admin identity unexpectedly passed merge authorization';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_message=MESSAGE_TEXT;
    IF v_message <> 'Only administrators can merge servant records' THEN RAISE; END IF;
  END;

  -- Exercise the same authenticated admin identity used by the application.
  PERFORM set_config('request.jwt.claim.sub',v_admin::text,true);

  BEGIN
    PERFORM public.admin_merge_servant_records(v_keep_servant,v_duplicate_servant,false,v_transfer_selection,false);
    RAISE EXCEPTION USING ERRCODE='ZX955', MESSAGE='Merge unexpectedly accepted a pending serving request';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_message=MESSAGE_TEXT;
    IF v_message <> 'The duplicate record has 1 pending serving request(s). Resolve them before merging' THEN
      RAISE;
    END IF;
  END;

  DELETE FROM public.serving_requests WHERE id=v_pending_request;
  UPDATE public.schedules SET status='draft' WHERE id=v_schedule;

  BEGIN
    PERFORM public.admin_merge_servant_records(v_keep_servant,v_duplicate_servant,false,v_transfer_selection,false);
    RAISE EXCEPTION USING ERRCODE='ZX953', MESSAGE='Preview unexpectedly accepted a selected preference that conflicts with an existing assignment';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_message=MESSAGE_TEXT;
    IF v_message NOT LIKE 'Merge blocked:%schedule, availability or preference conflict%' THEN
      RAISE;
    END IF;
  END;

  -- Removing the conflicting preference still leaves a recurring-unavailability
  -- conflict because its selected dated Available override has not been selected.
  v_transfer_selection := jsonb_set(
    v_transfer_selection,
    '{preference_ids}',
    jsonb_build_array(v_preference)
  );
  v_transfer_selection := jsonb_set(v_transfer_selection,'{availability_ids}',jsonb_build_array(v_availability));
  BEGIN
    PERFORM public.admin_merge_servant_records(v_keep_servant,v_duplicate_servant,false,v_transfer_selection,false);
    RAISE EXCEPTION USING ERRCODE='ZX954', MESSAGE='Preview unexpectedly ignored a selected recurring unavailability rule';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_message=MESSAGE_TEXT;
    IF v_message NOT LIKE 'Merge blocked:%schedule, availability or preference conflict%' THEN
      RAISE;
    END IF;
  END;

  -- With the conflicting preference removed, omit the dated Available override
  -- and verify the selected recurring Unavailable rule is independently rejected.
  v_transfer_selection := jsonb_set(
    v_transfer_selection,
    '{availability_ids}',
    jsonb_build_array(v_availability)
  );
  BEGIN
    PERFORM public.admin_merge_servant_records(v_keep_servant,v_duplicate_servant,false,v_transfer_selection,false);
    RAISE EXCEPTION USING ERRCODE='ZX954', MESSAGE='Preview unexpectedly ignored a selected recurring unavailability rule';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_message=MESSAGE_TEXT;
    IF v_message NOT LIKE 'Merge blocked:%schedule, availability or preference conflict%' THEN
      RAISE;
    END IF;
  END;

  -- Selecting the matching dated Available override makes that recurring rule
  -- non-conflicting, exactly as the assignment guard does after merge.
  v_transfer_selection := jsonb_set(
    v_transfer_selection,
    '{availability_ids}',
    jsonb_build_array(v_availability,v_available_override)
  );
  v_preview := public.admin_merge_servant_records(v_keep_servant,v_duplicate_servant,false,v_transfer_selection,false);
  IF (v_preview->>'ready')::boolean IS DISTINCT FROM true
     OR (v_preview->>'executed')::boolean IS DISTINCT FROM false
     OR (v_preview->>'assignments_to_move')::integer <> 1
     OR (v_preview->>'church_qualifications_to_copy')::integer <> 1 THEN
    RAISE EXCEPTION 'Merge preview did not report expected ready state: %',v_preview;
  END IF;

  -- Preview must not mutate either servant or the assignment.
  IF NOT EXISTS (SELECT 1 FROM public.assignments
                  WHERE id=v_assignment AND servant_id=v_duplicate_servant
                    AND confirmation_status='confirmed')
     OR NOT EXISTS (SELECT 1 FROM public.servants
                     WHERE id=v_duplicate_servant AND active=true) THEN
    RAISE EXCEPTION 'Merge preview unexpectedly changed source data';
  END IF;

  IF jsonb_array_length(v_preview->'future_availability') <> 3
     OR jsonb_array_length(v_preview->'future_recurring_rules') <> 2
     OR jsonb_array_length(v_preview->'future_serving_preferences') <> 3 THEN
    RAISE EXCEPTION 'Merge preview did not expose the three future-data categories: %',v_preview;
  END IF;

  BEGIN
    PERFORM public.admin_merge_servant_records(v_keep_servant,v_duplicate_servant,true,v_transfer_selection,false);
    RAISE EXCEPTION 'Merge unexpectedly executed without explicit identity confirmation';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_message=MESSAGE_TEXT;
    IF v_message <> 'Confirm that both linked accounts belong to the same person before executing this merge' THEN
      RAISE;
    END IF;
  END;

  IF NOT EXISTS (SELECT 1 FROM public.assignments
                  WHERE id=v_assignment AND servant_id=v_duplicate_servant
                    AND confirmation_status='confirmed') THEN
    RAISE EXCEPTION 'Rejected merge changed the duplicate assignment';
  END IF;

  v_result := public.admin_merge_servant_records(v_keep_servant,v_duplicate_servant,true,v_transfer_selection,true);
  IF (v_result->>'executed')::boolean IS DISTINCT FROM true
     OR (v_result->>'duplicate_deactivated')::boolean IS DISTINCT FROM true
     OR (v_result->>'assignments_moved')::integer <> 1 THEN
    RAISE EXCEPTION 'Merge execution returned unexpected result: %',v_result;
  END IF;

  SELECT * INTO v_assignment_after FROM public.assignments WHERE id=v_assignment;
  IF NOT FOUND
     OR v_assignment_after.servant_id IS DISTINCT FROM v_keep_servant
     OR v_assignment_after.confirmation_status IS DISTINCT FROM 'confirmed' THEN
    RAISE EXCEPTION 'Assignment ID or confirmation status was not preserved after merge';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.servant_availability WHERE id=v_availability AND servant_id=v_keep_servant)
     OR NOT EXISTS (SELECT 1 FROM public.servant_availability WHERE id=v_available_override AND servant_id=v_keep_servant)
     OR NOT EXISTS (SELECT 1 FROM public.servant_availability_rules WHERE id=v_rule AND servant_id=v_keep_servant)
     OR NOT EXISTS (SELECT 1 FROM public.servant_serving_preferences WHERE id=v_preference AND servant_id=v_keep_servant) THEN
    RAISE EXCEPTION 'Selected future availability, recurring rule or serving preference was not transferred';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.servant_availability WHERE id=v_retained_availability AND servant_id=v_duplicate_servant)
     OR NOT EXISTS (SELECT 1 FROM public.servant_availability_rules WHERE id=v_retained_rule AND servant_id=v_duplicate_servant)
     OR NOT EXISTS (SELECT 1 FROM public.servant_serving_preferences WHERE id=v_retained_preference AND servant_id=v_duplicate_servant) THEN
    RAISE EXCEPTION 'Unchecked future availability, recurring rule or preference was not retained on the duplicate';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.servant_location_roles
                  WHERE servant_id=v_keep_servant AND location_id=v_location AND role='Monitor')
     OR NOT EXISTS (SELECT 1 FROM public.servants
                     WHERE id=v_keep_servant AND qualified_roles @> ARRAY['FOH','Monitor']::text[]) THEN
    RAISE EXCEPTION 'Church-specific or legacy qualifications were not unioned onto primary servant';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.servants
                  WHERE id=v_duplicate_servant AND active=false AND auth_user_id=v_duplicate_auth)
     OR NOT EXISTS (SELECT 1 FROM public.servants
                     WHERE id=v_keep_servant AND active=true AND auth_user_id=v_keep_auth)
     OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id=v_keep_auth)
     OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id=v_duplicate_auth)
     OR NOT EXISTS (SELECT 1 FROM auth.users WHERE id=v_keep_auth)
     OR NOT EXISTS (SELECT 1 FROM auth.users WHERE id=v_duplicate_auth) THEN
    RAISE EXCEPTION 'Primary/duplicate account preservation or duplicate deactivation failed';
  END IF;

  SELECT count(*) INTO v_audit_primary
    FROM public.audit_logs
   WHERE table_name='servants' AND record_id=v_keep_servant::text
     AND action='MERGE_SERVANT_PRIMARY';
  SELECT count(*) INTO v_audit_duplicate
    FROM public.audit_logs
   WHERE table_name='servants' AND record_id=v_duplicate_servant::text
     AND action='MERGE_SERVANT_DUPLICATE';
  IF v_audit_primary <> 1 OR v_audit_duplicate <> 1 THEN
    RAISE EXCEPTION 'Expected both merge audit records; primary %, duplicate %',
      v_audit_primary,v_audit_duplicate;
  END IF;
END;
$merge_integration_tests$;
ROLLBACK;
