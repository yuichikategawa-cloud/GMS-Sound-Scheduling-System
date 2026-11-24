-- Rollback-only authorization and input validation tests for the dedicated servant merge RPC.
BEGIN;
DO $merge_rpc_tests$
DECLARE
  v_admin uuid;
  v_servant uuid;
  v_message text;
  v_result jsonb;
BEGIN
  IF to_regprocedure('public.admin_merge_servant_records(uuid,uuid,boolean)') IS NULL
     OR to_regprocedure('gms_internal.admin_merge_servant_records(uuid,uuid,boolean)') IS NULL THEN
    RAISE EXCEPTION 'Dedicated servant merge RPC is missing';
  END IF;
  IF NOT has_function_privilege('authenticated',
      'public.admin_merge_servant_records(uuid,uuid,boolean)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Authenticated role cannot call the public merge wrapper';
  END IF;
  IF has_function_privilege('anon',
      'public.admin_merge_servant_records(uuid,uuid,boolean)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Anonymous role must not execute the merge wrapper';
  END IF;

  SELECT id INTO v_admin FROM public.profiles WHERE role='admin' ORDER BY created_at LIMIT 1;
  SELECT id INTO v_servant FROM public.profiles WHERE role='servant' ORDER BY created_at LIMIT 1;
  IF v_admin IS NULL OR v_servant IS NULL THEN
    RAISE EXCEPTION 'Existing admin and servant profiles are required for merge RPC tests';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', v_servant::text, true);
  BEGIN
    PERFORM public.admin_merge_servant_records(
      '00000000-0000-0000-0000-000000000001'::uuid,
      '00000000-0000-0000-0000-000000000002'::uuid,
      false
    );
    RAISE EXCEPTION USING ERRCODE='ZX941', MESSAGE='Servant identity unexpectedly executed merge RPC';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_message=MESSAGE_TEXT;
    IF v_message <> 'Only administrators can merge servant records' THEN RAISE; END IF;
  END;

  PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
  BEGIN
    PERFORM public.admin_merge_servant_records(NULL, NULL, false);
    RAISE EXCEPTION USING ERRCODE='ZX942', MESSAGE='Merge RPC accepted missing IDs';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_message=MESSAGE_TEXT;
    IF v_message <> 'Select two different servant records' THEN RAISE; END IF;
  END;

  BEGIN
    PERFORM public.admin_merge_servant_records(
      '00000000-0000-0000-0000-000000000001'::uuid,
      '00000000-0000-0000-0000-000000000001'::uuid,
      false
    );
    RAISE EXCEPTION USING ERRCODE='ZX943', MESSAGE='Merge RPC accepted identical IDs';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_message=MESSAGE_TEXT;
    IF v_message <> 'Select two different servant records' THEN RAISE; END IF;
  END;
END;
$merge_rpc_tests$;
ROLLBACK;
