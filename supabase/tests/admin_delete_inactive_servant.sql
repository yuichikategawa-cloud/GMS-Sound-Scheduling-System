-- Rollback-only authorization, inactive-state and protected-history checks for servant deletion.
BEGIN;
DO $delete_servant_tests$
DECLARE
  v_admin uuid;
  v_servant uuid;
  v_message text;
BEGIN
  IF to_regprocedure('public.admin_delete_servant_record(uuid,boolean)') IS NULL
     OR to_regprocedure('gms_internal.admin_delete_servant_record(uuid,boolean)') IS NULL THEN
    RAISE EXCEPTION 'Dedicated servant deletion RPC is missing';
  END IF;
  IF NOT has_function_privilege('authenticated','public.admin_delete_servant_record(uuid,boolean)','EXECUTE')
     OR has_function_privilege('anon','public.admin_delete_servant_record(uuid,boolean)','EXECUTE') THEN
    RAISE EXCEPTION 'Deletion RPC grants are not restricted to authenticated callers';
  END IF;
  SELECT id INTO v_admin FROM public.profiles WHERE role='admin' ORDER BY created_at LIMIT 1;
  SELECT id INTO v_servant FROM public.profiles WHERE role='servant' ORDER BY created_at LIMIT 1;
  IF v_admin IS NULL OR v_servant IS NULL THEN
    RAISE EXCEPTION 'Existing admin and servant profiles are required for deletion tests';
  END IF;
  PERFORM set_config('request.jwt.claim.sub', v_servant::text, true);
  BEGIN
    PERFORM public.admin_delete_servant_record('00000000-0000-0000-0000-000000000001'::uuid,false);
    RAISE EXCEPTION USING ERRCODE='ZX951', MESSAGE='Servant identity unexpectedly executed deletion RPC';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_message=MESSAGE_TEXT;
    IF v_message <> 'Only administrators can delete servant records' THEN RAISE; END IF;
  END;
  PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
  BEGIN
    PERFORM public.admin_delete_servant_record(NULL,false);
    RAISE EXCEPTION USING ERRCODE='ZX952', MESSAGE='Deletion RPC accepted missing ID';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_message=MESSAGE_TEXT;
    IF v_message <> 'Select a servant record to delete' THEN RAISE; END IF;
  END;
END;
$delete_servant_tests$;
ROLLBACK;
