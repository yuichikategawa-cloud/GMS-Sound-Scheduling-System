-- Rollback-only Staging regression for availability-removal RPC hardening.
-- Run only against the existing GMS Staging database.
BEGIN;

DO $gms_availability_removal_security_tests$
DECLARE
  v_admin_user uuid;
  v_servant_user uuid;
  v_servant_id uuid;
  v_other_user uuid;
  v_service_date date;
  v_decline_availability_id uuid;
  v_approve_availability_id uuid;
  v_own_availability_id uuid;
  v_legacy_availability_id uuid;
  v_decline_request_id uuid;
  v_repeat_request_id uuid;
  v_approve_request_id uuid;
  v_public_request_oid oid;
  v_public_review_oid oid;
  v_internal_request_oid oid;
  v_internal_review_oid oid;
  v_function_oid oid;
  v_message text;
  v_status text;
  v_count integer;
BEGIN
  -- Verify the wrappers and their internal implementations before behavior tests.
  v_public_request_oid := pg_catalog.to_regprocedure('public.request_availability_removal(uuid)');
  v_public_review_oid := pg_catalog.to_regprocedure('public.admin_review_availability_removal(uuid,boolean)');
  v_internal_request_oid := pg_catalog.to_regprocedure('gms_internal.request_availability_removal(uuid)');
  v_internal_review_oid := pg_catalog.to_regprocedure('gms_internal.admin_review_availability_removal(uuid,boolean)');

  IF v_public_request_oid IS NULL OR v_public_review_oid IS NULL
     OR v_internal_request_oid IS NULL OR v_internal_review_oid IS NULL THEN
    RAISE EXCEPTION 'Availability-removal wrapper or internal implementation is missing.';
  END IF;

  IF (SELECT p.prosecdef FROM pg_catalog.pg_proc AS p WHERE p.oid = v_public_request_oid)
     OR (SELECT p.prosecdef FROM pg_catalog.pg_proc AS p WHERE p.oid = v_public_review_oid) THEN
    RAISE EXCEPTION 'Public availability-removal RPC wrappers must be SECURITY INVOKER.';
  END IF;

  IF NOT (SELECT p.prosecdef FROM pg_catalog.pg_proc AS p WHERE p.oid = v_internal_request_oid)
     OR NOT (SELECT p.prosecdef FROM pg_catalog.pg_proc AS p WHERE p.oid = v_internal_review_oid) THEN
    RAISE EXCEPTION 'Private availability-removal implementations must remain SECURITY DEFINER.';
  END IF;

  IF (SELECT p.proconfig IS DISTINCT FROM ARRAY['search_path=pg_catalog']::text[]
      FROM pg_catalog.pg_proc AS p WHERE p.oid = v_public_request_oid)
     OR (SELECT p.proconfig IS DISTINCT FROM ARRAY['search_path=pg_catalog']::text[]
         FROM pg_catalog.pg_proc AS p WHERE p.oid = v_public_review_oid)
     OR (SELECT p.proconfig IS DISTINCT FROM ARRAY['search_path=pg_catalog']::text[]
         FROM pg_catalog.pg_proc AS p WHERE p.oid = v_internal_request_oid)
     OR (SELECT p.proconfig IS DISTINCT FROM ARRAY['search_path=pg_catalog']::text[]
         FROM pg_catalog.pg_proc AS p WHERE p.oid = v_internal_review_oid) THEN
    RAISE EXCEPTION 'Availability-removal functions must pin search_path to pg_catalog only.';
  END IF;

  IF pg_catalog.strpos(
       (SELECT p.prosrc FROM pg_catalog.pg_proc AS p WHERE p.oid = v_public_request_oid),
       'gms_internal.request_availability_removal'
     ) = 0
     OR pg_catalog.strpos(
       (SELECT p.prosrc FROM pg_catalog.pg_proc AS p WHERE p.oid = v_public_review_oid),
       'gms_internal.admin_review_availability_removal'
     ) = 0 THEN
    RAISE EXCEPTION 'Public wrappers do not delegate to the matching private implementation.';
  END IF;

  FOREACH v_function_oid IN ARRAY ARRAY[
    v_public_request_oid,
    v_public_review_oid,
    v_internal_request_oid,
    v_internal_review_oid
  ] LOOP
    IF pg_catalog.has_function_privilege('anon', v_function_oid, 'EXECUTE') THEN
      RAISE EXCEPTION 'Anonymous execution is unexpectedly granted on %.', v_function_oid::regprocedure;
    END IF;

    IF NOT pg_catalog.has_function_privilege('authenticated', v_function_oid, 'EXECUTE') THEN
      RAISE EXCEPTION 'Authenticated execution is missing on %.', v_function_oid::regprocedure;
    END IF;

    IF NOT pg_catalog.has_function_privilege('service_role', v_function_oid, 'EXECUTE') THEN
      RAISE EXCEPTION 'Service-role execution is missing on %.', v_function_oid::regprocedure;
    END IF;

    IF EXISTS (
      SELECT 1
      FROM pg_catalog.pg_proc AS p
      CROSS JOIN LATERAL pg_catalog.aclexplode(p.proacl) AS acl
      WHERE p.oid = v_function_oid
        AND acl.grantee = 0
        AND acl.privilege_type = 'EXECUTE'
    ) THEN
      RAISE EXCEPTION 'PUBLIC execution must be revoked on %.', v_function_oid::regprocedure;
    END IF;
  END LOOP;

  IF NOT pg_catalog.has_schema_privilege('authenticated', 'gms_internal', 'USAGE')
     OR NOT pg_catalog.has_schema_privilege('service_role', 'gms_internal', 'USAGE') THEN
    RAISE EXCEPTION 'Required caller roles cannot resolve gms_internal implementations.';
  END IF;

  -- Use existing linked Staging identities. All test data is created inside
  -- this transaction and is removed by the final ROLLBACK.
  SELECT p.id
  INTO v_admin_user
  FROM public.profiles AS p
  WHERE p.role = 'admin'
  ORDER BY p.id
  LIMIT 1;

  SELECT s.id, s.auth_user_id
  INTO v_servant_id, v_servant_user
  FROM public.servants AS s
  JOIN public.profiles AS p
    ON p.id = s.auth_user_id
   AND p.role = 'servant'
  WHERE s.active IS TRUE
    AND s.auth_user_id IS NOT NULL
  ORDER BY s.id
  LIMIT 1;

  SELECT s.auth_user_id
  INTO v_other_user
  FROM public.servants AS s
  JOIN public.profiles AS p
    ON p.id = s.auth_user_id
   AND p.role = 'servant'
  WHERE s.active IS TRUE
    AND s.auth_user_id IS NOT NULL
    AND s.auth_user_id IS DISTINCT FROM v_servant_user
  ORDER BY s.id
  LIMIT 1;

  IF v_admin_user IS NULL OR v_servant_user IS NULL
     OR v_servant_id IS NULL OR v_other_user IS NULL THEN
    RAISE EXCEPTION 'The Staging test requires one admin and two active linked servant accounts.';
  END IF;

  v_service_date := DATE '2099-01-01'
    + (pg_catalog.txid_current() % 60000)::integer;

  WHILE EXISTS (
    SELECT 1
    FROM public.servant_availability AS av
    WHERE av.servant_id = v_servant_id
      AND av.service_date BETWEEN v_service_date AND v_service_date + 3
  ) LOOP
    v_service_date := v_service_date + 10;
  END LOOP;

  -- Admin-created rows: one for decline, one for approval.
  PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_admin_user::text, true);
  PERFORM pg_catalog.set_config(
    'request.jwt.claims',
    pg_catalog.json_build_object('sub', v_admin_user::text, 'role', 'authenticated')::text,
    true
  );

  INSERT INTO public.servant_availability (servant_id, service_date, status, notes)
  VALUES (v_servant_id, v_service_date, 'unavailable', 'Rollback-only removal security test: decline')
  RETURNING id INTO v_decline_availability_id;

  INSERT INTO public.servant_availability (servant_id, service_date, status, notes)
  VALUES (v_servant_id, v_service_date + 1, 'unavailable', 'Rollback-only removal security test: approve')
  RETURNING id INTO v_approve_availability_id;

  -- A servant-created row must remain ineligible for the approval workflow.
  PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_servant_user::text, true);
  PERFORM pg_catalog.set_config(
    'request.jwt.claims',
    pg_catalog.json_build_object('sub', v_servant_user::text, 'role', 'authenticated')::text,
    true
  );

  INSERT INTO public.servant_availability (servant_id, service_date, status, notes)
  VALUES (v_servant_id, v_service_date + 2, 'unavailable', 'Rollback-only removal security test: self-created')
  RETURNING id INTO v_own_availability_id;

  -- A legacy row with no creator is simulated by inserting without a JWT subject.
  PERFORM pg_catalog.set_config('request.jwt.claim.sub', '', true);
  PERFORM pg_catalog.set_config('request.jwt.claims', '{}', true);

  INSERT INTO public.servant_availability (servant_id, service_date, status, notes)
  VALUES (v_servant_id, v_service_date + 3, 'unavailable', 'Rollback-only removal security test: legacy')
  RETURNING id INTO v_legacy_availability_id;

  -- Linked servant can request removal of an admin-created record; repeats are idempotent.
  PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_servant_user::text, true);
  PERFORM pg_catalog.set_config(
    'request.jwt.claims',
    pg_catalog.json_build_object('sub', v_servant_user::text, 'role', 'authenticated')::text,
    true
  );

  v_decline_request_id := public.request_availability_removal(v_decline_availability_id);
  v_repeat_request_id := public.request_availability_removal(v_decline_availability_id);

  IF v_decline_request_id IS NULL OR v_repeat_request_id IS DISTINCT FROM v_decline_request_id THEN
    RAISE EXCEPTION 'Repeated pending removal requests did not return the same request ID.';
  END IF;

  -- A different linked account cannot request removal for another servant.
  PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_other_user::text, true);
  PERFORM pg_catalog.set_config(
    'request.jwt.claims',
    pg_catalog.json_build_object('sub', v_other_user::text, 'role', 'authenticated')::text,
    true
  );

  BEGIN
    PERFORM public.request_availability_removal(v_decline_availability_id);
    RAISE EXCEPTION USING ERRCODE = 'ZX901', MESSAGE = 'TEST_UNEXPECTED_CROSS_ACCOUNT_SUCCESS';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message <> 'You can only request removal of your own availability record.' THEN
      RAISE EXCEPTION 'Unexpected cross-account result: %', v_message;
    END IF;
  END;

  PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_servant_user::text, true);
  PERFORM pg_catalog.set_config(
    'request.jwt.claims',
    pg_catalog.json_build_object('sub', v_servant_user::text, 'role', 'authenticated')::text,
    true
  );

  BEGIN
    PERFORM public.request_availability_removal(v_own_availability_id);
    RAISE EXCEPTION USING ERRCODE = 'ZX902', MESSAGE = 'TEST_UNEXPECTED_SELF_CREATED_SUCCESS';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message <> 'This is your own record. You can remove it directly.' THEN
      RAISE EXCEPTION 'Unexpected self-created record result: %', v_message;
    END IF;
  END;

  BEGIN
    PERFORM public.request_availability_removal(v_legacy_availability_id);
    RAISE EXCEPTION USING ERRCODE = 'ZX903', MESSAGE = 'TEST_UNEXPECTED_LEGACY_ROW_SUCCESS';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message <> 'The creator of this older record is unknown. Please contact an administrator.' THEN
      RAISE EXCEPTION 'Unexpected legacy record result: %', v_message;
    END IF;
  END;

  -- A servant cannot review the pending request.
  BEGIN
    PERFORM public.admin_review_availability_removal(v_decline_request_id, false);
    RAISE EXCEPTION USING ERRCODE = 'ZX904', MESSAGE = 'TEST_UNEXPECTED_NON_ADMIN_REVIEW_SUCCESS';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message <> 'Administrator approval is required.' THEN
      RAISE EXCEPTION 'Unexpected non-admin review result: %', v_message;
    END IF;
  END;

  -- Decline leaves the availability row in place and emits the existing decision notification.
  PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_admin_user::text, true);
  PERFORM pg_catalog.set_config(
    'request.jwt.claims',
    pg_catalog.json_build_object('sub', v_admin_user::text, 'role', 'authenticated')::text,
    true
  );

  PERFORM public.admin_review_availability_removal(v_decline_request_id, false);

  SELECT r.status INTO v_status
  FROM public.availability_removal_requests AS r
  WHERE r.id = v_decline_request_id;

  IF v_status IS DISTINCT FROM 'declined'
     OR NOT EXISTS (
       SELECT 1 FROM public.servant_availability AS av
       WHERE av.id = v_decline_availability_id
         AND av.servant_id = v_servant_id
     ) THEN
    RAISE EXCEPTION 'Decline must retain the original availability row and mark the request declined.';
  END IF;

  SELECT pg_catalog.count(*)::integer INTO v_count
  FROM public.serving_notifications AS n
  WHERE n.recipient_user_id = v_servant_user
    AND n.event_key = 'availability-removal-decision:' || v_decline_request_id::text || ':declined';

  IF v_count <> 1 THEN
    RAISE EXCEPTION 'Decline should create exactly one requester notification; found %.', v_count;
  END IF;

  BEGIN
    PERFORM public.admin_review_availability_removal(v_decline_request_id, true);
    RAISE EXCEPTION USING ERRCODE = 'ZX905', MESSAGE = 'TEST_UNEXPECTED_SECOND_REVIEW_SUCCESS';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message <> 'This removal request has already been reviewed.' THEN
      RAISE EXCEPTION 'Unexpected repeated-review result: %', v_message;
    END IF;
  END;

  -- Approval removes only the matching availability row and emits its decision notification.
  PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_servant_user::text, true);
  PERFORM pg_catalog.set_config(
    'request.jwt.claims',
    pg_catalog.json_build_object('sub', v_servant_user::text, 'role', 'authenticated')::text,
    true
  );

  v_approve_request_id := public.request_availability_removal(v_approve_availability_id);

  PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_admin_user::text, true);
  PERFORM pg_catalog.set_config(
    'request.jwt.claims',
    pg_catalog.json_build_object('sub', v_admin_user::text, 'role', 'authenticated')::text,
    true
  );

  PERFORM public.admin_review_availability_removal(v_approve_request_id, true);

  SELECT r.status INTO v_status
  FROM public.availability_removal_requests AS r
  WHERE r.id = v_approve_request_id;

  IF v_status IS DISTINCT FROM 'approved'
     OR EXISTS (
       SELECT 1 FROM public.servant_availability AS av
       WHERE av.id = v_approve_availability_id
     ) THEN
    RAISE EXCEPTION 'Approval must remove only the matching availability row and mark the request approved.';
  END IF;

  SELECT pg_catalog.count(*)::integer INTO v_count
  FROM public.serving_notifications AS n
  WHERE n.recipient_user_id = v_servant_user
    AND n.event_key = 'availability-removal-decision:' || v_approve_request_id::text || ':approved';

  IF v_count <> 1 THEN
    RAISE EXCEPTION 'Approval should create exactly one requester notification; found %.', v_count;
  END IF;
END;
$gms_availability_removal_security_tests$;

ROLLBACK;

SELECT 'availability_removal_security_tests_passed' AS result;
