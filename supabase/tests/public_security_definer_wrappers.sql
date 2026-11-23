BEGIN;

DO $test$
DECLARE
  v_signature text;
  v_public_oid oid;
  v_private_oid oid;
  v_targets text[] := ARRAY[
    'public.admin_apply_monthly_schedule_plan(date,jsonb,jsonb,boolean)',
    'public.admin_bulk_assignments_grouped(jsonb,text)',
    'public.admin_execute_servant_swap(uuid)',
    'public.admin_link_servant_account(uuid,uuid,text)',
    'public.admin_publish_schedules_grouped(uuid,uuid[],text)',
    'public.admin_replace_generated_weekend_schedules(jsonb)',
    'public.admin_replace_weekend_schedules_atomic(jsonb)',
    'public.admin_resolve_replacement(uuid,uuid)',
    'public.admin_save_schedule_with_assignments(uuid,jsonb,jsonb)',
    'public.admin_set_servant_location_roles(uuid,jsonb)',
    'public.admin_swap_same_day_assignments(uuid,uuid)',
    'public.is_admin()',
    'public.notify_admin_assignment_confirmation(uuid)',
    'public.register_serving_push_subscription(text,text,text,text)'
  ];
BEGIN
  FOREACH v_signature IN ARRAY v_targets LOOP
    v_public_oid := pg_catalog.to_regprocedure(v_signature);

    IF v_public_oid IS NULL AND v_signature = 'public.admin_replace_weekend_schedules_atomic(jsonb)' THEN
      CONTINUE;
    ELSIF v_public_oid IS NULL THEN
      RAISE EXCEPTION 'Expected public RPC wrapper is missing: %', v_signature;
    END IF;

    IF (SELECT prosecdef FROM pg_catalog.pg_proc WHERE oid = v_public_oid) THEN
      RAISE EXCEPTION 'Public RPC wrapper must be SECURITY INVOKER: %', v_signature;
    END IF;

    IF NOT pg_catalog.has_function_privilege('authenticated', v_public_oid, 'EXECUTE') THEN
      RAISE EXCEPTION 'Authenticated lost its intended RPC permission: %', v_signature;
    END IF;

    IF pg_catalog.has_function_privilege('anon', v_public_oid, 'EXECUTE') THEN
      RAISE EXCEPTION 'Anonymous role can execute public RPC wrapper: %', v_signature;
    END IF;

    v_private_oid := pg_catalog.to_regprocedure(
      pg_catalog.replace(v_signature, 'public.', 'gms_internal.')
    );

    IF v_private_oid IS NULL THEN
      RAISE EXCEPTION 'Private implementation is missing for %', v_signature;
    END IF;

    IF NOT (SELECT prosecdef FROM pg_catalog.pg_proc WHERE oid = v_private_oid) THEN
      RAISE EXCEPTION 'Private implementation lost SECURITY DEFINER: %', v_signature;
    END IF;

    IF NOT pg_catalog.has_function_privilege('authenticated', v_private_oid, 'EXECUTE') THEN
      RAISE EXCEPTION 'Invoker wrapper cannot execute private implementation: %', v_signature;
    END IF;

    IF pg_catalog.has_function_privilege('anon', v_private_oid, 'EXECUTE') THEN
      RAISE EXCEPTION 'Anonymous role can execute private implementation: %', v_signature;
    END IF;
  END LOOP;

  IF NOT pg_catalog.has_schema_privilege('authenticated', 'gms_internal', 'USAGE') THEN
    RAISE EXCEPTION 'Authenticated role cannot resolve private implementations';
  END IF;
END;
$test$;

ROLLBACK;
