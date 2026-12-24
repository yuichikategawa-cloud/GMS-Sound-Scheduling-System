-- Keep the availability-removal RPC portable across environments.
--
-- Staging has an additional release-candidate scheduling mutex which is not
-- part of the canonical develop/Production migration baseline. Preserve that
-- serialization where it already exists, but do not make Production or a
-- clean replay depend on a helper that those environments do not have.
--
-- Also make future public-schema functions opt-in for client roles. Existing
-- RPC grants are untouched; future functions must explicitly grant the roles
-- that are intended to call them. service_role's existing default is retained.
BEGIN;

DO $portable_availability_mutex$
DECLARE
  v_signature text;
  v_oid oid;
  v_definition text;
  v_original_call text := 'PERFORM gms_internal.acquire_scheduling_write_mutex();';
  v_optional_call text :=
    E'IF pg_catalog.to_regprocedure(''gms_internal.acquire_scheduling_write_mutex()'') IS NOT NULL THEN\n'
    || E'    EXECUTE ''SELECT gms_internal.acquire_scheduling_write_mutex()'';\n'
    || E'  END IF;';
  v_occurrences integer;
  v_security_definer boolean;
  v_targets text[] := ARRAY[
    'gms_internal.request_availability_removal(uuid)',
    'gms_internal.admin_review_availability_removal(uuid,boolean)'
  ];
BEGIN
  FOREACH v_signature IN ARRAY v_targets LOOP
    v_oid := pg_catalog.to_regprocedure(v_signature);

    IF v_oid IS NULL THEN
      RAISE EXCEPTION 'Required private availability-removal function is missing: %', v_signature;
    END IF;

    SELECT p.prosecdef, pg_catalog.pg_get_functiondef(p.oid)
      INTO v_security_definer, v_definition
    FROM pg_catalog.pg_proc AS p
    WHERE p.oid = v_oid;

    IF v_security_definer IS DISTINCT FROM true THEN
      RAISE EXCEPTION 'Private availability-removal function must remain SECURITY DEFINER: %', v_signature;
    END IF;

    v_occurrences :=
      (pg_catalog.length(v_definition)
       - pg_catalog.length(pg_catalog.replace(v_definition, v_original_call, '')))
      / pg_catalog.length(v_original_call);

    IF v_occurrences <> 1 THEN
      RAISE EXCEPTION
        'Expected exactly one legacy optional-mutex call in %, found %',
        v_signature, v_occurrences;
    END IF;

    v_definition := pg_catalog.replace(v_definition, v_original_call, v_optional_call);
    EXECUTE v_definition;
  END LOOP;
END;
$portable_availability_mutex$;

-- PostgreSQL grants EXECUTE to PUBLIC on newly created functions by default.
-- Revoke that globally for functions created by postgres, and remove the
-- automatic anon/authenticated grants for the public schema. Existing object
-- ACLs are not changed; migrations must explicitly GRANT intended RPC access.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated;

COMMIT;
