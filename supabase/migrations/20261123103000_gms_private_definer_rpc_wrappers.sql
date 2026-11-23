-- Move authenticated-callable SECURITY DEFINER RPC implementations out of the exposed public schema.
-- Public RPC names/signatures/ACLs remain stable as SECURITY INVOKER wrappers.
-- The privileged implementations remain private in gms_internal and retain their
-- existing identity/admin checks and row-level behavior.

DO $migration$
DECLARE
  v_signature text;
  v_oid oid;
  v_name text;
  v_identity_types text;
  v_full_arguments text;
  v_result_type text;
  v_call_arguments text;
  v_volatility text;
  v_strict text;
  v_is_strict boolean;
  v_parallel text;
  v_acl aclitem[];
  v_owner oid;
  v_arg_count integer;
  v_old_search_path text;
  v_role record;
  v_public_regprocedure text;
  v_private_regprocedure text;
  v_wrapper_sql text;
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
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_namespace WHERE nspname = 'gms_internal'
  ) THEN
    RAISE EXCEPTION 'Private gms_internal schema is missing; refusing to move privileged RPCs';
  END IF;

  FOREACH v_signature IN ARRAY v_targets LOOP
    v_oid := pg_catalog.to_regprocedure(v_signature);

    -- The legacy atomic weekend replacement RPC is Staging-only and optional.
    IF v_oid IS NULL AND v_signature = 'public.admin_replace_weekend_schedules_atomic(jsonb)' THEN
      CONTINUE;
    ELSIF v_oid IS NULL THEN
      RAISE EXCEPTION 'Required public RPC is missing: %', v_signature;
    END IF;

    SELECT
      p.proname,
      pg_catalog.oidvectortypes(p.proargtypes),
      pg_catalog.pg_get_function_arguments(p.oid),
      pg_catalog.pg_get_function_result(p.oid),
      p.proacl,
      p.proowner,
      p.pronargs,
      p.provolatile,
      p.proisstrict,
      p.proparallel,
      (
        SELECT pg_catalog.split_part(cfg.setting, '=', 2)
        FROM pg_catalog.unnest(p.proconfig) AS cfg(setting)
        WHERE cfg.setting LIKE 'search_path=%'
        LIMIT 1
      )
    INTO
      v_name,
      v_identity_types,
      v_full_arguments,
      v_result_type,
      v_acl,
      v_owner,
      v_arg_count,
      v_volatility,
      v_is_strict,
      v_parallel,
      v_old_search_path
    FROM pg_catalog.pg_proc p
    WHERE p.oid = v_oid
      AND p.prokind = 'f'
      AND p.prosecdef;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Expected SECURITY DEFINER function was not found: %', v_signature;
    END IF;

    IF NOT pg_catalog.has_function_privilege('authenticated', v_oid, 'EXECUTE') THEN
      RAISE EXCEPTION 'Authenticated role does not currently have EXECUTE on %', v_signature;
    END IF;

    -- Never carry a PUBLIC or anon EXECUTE grant into the private implementation.
    IF EXISTS (
      SELECT 1
      FROM pg_catalog.aclexplode(
        COALESCE(v_acl, pg_catalog.acldefault('f', v_owner))
      ) AS acl
      WHERE acl.privilege_type = 'EXECUTE'
        AND (
          acl.grantee = 0
          OR acl.grantee = (SELECT oid FROM pg_catalog.pg_roles WHERE rolname = 'anon')
        )
    ) THEN
      RAISE EXCEPTION 'Unexpected PUBLIC/anon EXECUTE grant on %; review manually', v_signature;
    END IF;

    v_public_regprocedure := v_oid::regprocedure::text;

    SELECT COALESCE(
      pg_catalog.string_agg('$' || argument_number::text, ', ' ORDER BY argument_number),
      ''
    )
    INTO v_call_arguments
    FROM pg_catalog.generate_series(1, v_arg_count) AS argument_number;

    v_volatility := CASE v_volatility
      WHEN 'i' THEN 'IMMUTABLE'
      WHEN 's' THEN 'STABLE'
      ELSE 'VOLATILE'
    END;
    v_strict := CASE WHEN v_is_strict THEN ' STRICT' ELSE '' END;
    v_parallel := CASE v_parallel
      WHEN 's' THEN ' PARALLEL SAFE'
      WHEN 'r' THEN ' PARALLEL RESTRICTED'
      ELSE ' PARALLEL UNSAFE'
    END;

    -- Move the existing implementation, preserving its OID, owner and ACL.
    EXECUTE pg_catalog.format(
      'ALTER FUNCTION %s SET SCHEMA gms_internal',
      v_public_regprocedure
    );

    v_private_regprocedure := pg_catalog.format(
      'gms_internal.%I(%s)',
      v_name,
      v_identity_types
    );

    -- SECURITY DEFINER implementations use a pinned path. Explicit pg_temp at
    -- the end prevents caller temp objects from shadowing application objects.
    IF v_old_search_path IS DISTINCT FROM '""' THEN
      EXECUTE pg_catalog.format(
        'ALTER FUNCTION %s SET search_path TO pg_catalog, public, pg_temp',
        v_private_regprocedure
      );
    END IF;

    -- Keep the public PostgREST RPC stable, but execute it as the caller.
    v_wrapper_sql := pg_catalog.format(
      'CREATE FUNCTION public.%I(%s) RETURNS %s LANGUAGE sql %s%s%s SECURITY INVOKER SET search_path TO pg_catalog AS $gms_wrapper$ SELECT gms_internal.%I(%s) $gms_wrapper$',
      v_name,
      v_full_arguments,
      v_result_type,
      v_volatility,
      v_strict,
      v_parallel,
      v_name,
      v_call_arguments
    );
    EXECUTE v_wrapper_sql;

    -- CREATE FUNCTION may inherit permissive Supabase default ACLs. Start from
    -- deny and then copy only the previously reviewed explicit role grants.
    EXECUTE pg_catalog.format(
      'REVOKE ALL ON FUNCTION public.%I(%s) FROM PUBLIC, anon, authenticated, service_role',
      v_name,
      v_identity_types
    );

    FOR v_role IN
      SELECT DISTINCT roles.rolname
      FROM pg_catalog.aclexplode(
        COALESCE(v_acl, pg_catalog.acldefault('f', v_owner))
      ) AS acl
      JOIN pg_catalog.pg_roles AS roles ON roles.oid = acl.grantee
      WHERE acl.privilege_type = 'EXECUTE'
        AND acl.grantee <> v_owner
        AND roles.rolname IN ('authenticated', 'service_role')
    LOOP
      EXECUTE pg_catalog.format(
        'GRANT EXECUTE ON FUNCTION public.%I(%s) TO %I',
        v_name,
        v_identity_types,
        v_role.rolname
      );
    END LOOP;

    -- The invoker wrapper must be able to reach its private implementation.
    EXECUTE pg_catalog.format(
      'GRANT EXECUTE ON FUNCTION %s TO authenticated',
      v_private_regprocedure
    );
    IF EXISTS (
      SELECT 1
      FROM pg_catalog.aclexplode(
        COALESCE(v_acl, pg_catalog.acldefault('f', v_owner))
      ) AS acl
      JOIN pg_catalog.pg_roles AS roles ON roles.oid = acl.grantee
      WHERE acl.privilege_type = 'EXECUTE'
        AND roles.rolname = 'service_role'
    ) THEN
      EXECUTE pg_catalog.format(
        'GRANT EXECUTE ON FUNCTION %s TO service_role',
        v_private_regprocedure
      );
    END IF;
  END LOOP;

  GRANT USAGE ON SCHEMA gms_internal TO authenticated, service_role;
END;
$migration$;

-- Refresh PostgREST's function metadata while preserving the public RPC surface.
NOTIFY pgrst, 'reload schema';
