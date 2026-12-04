BEGIN;

ALTER FUNCTION public.admin_resolve_replacement(uuid, uuid) SET SCHEMA gms_internal;

CREATE OR REPLACE FUNCTION public.admin_resolve_replacement(
  p_request_id uuid,
  p_replacement_servant_id uuid
)
RETURNS void
LANGUAGE sql
VOLATILE
SECURITY INVOKER
SET search_path TO 'pg_catalog'
AS $wrapper$
  SELECT gms_internal.admin_resolve_replacement($1, $2);
$wrapper$;

REVOKE ALL ON FUNCTION gms_internal.admin_resolve_replacement(uuid, uuid)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION gms_internal.admin_resolve_replacement(uuid, uuid)
  TO postgres;

REVOKE ALL ON FUNCTION public.admin_resolve_replacement(uuid, uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_resolve_replacement(uuid, uuid)
  TO authenticated;

ALTER FUNCTION public.create_replacement_request_bundle(uuid[], text) SECURITY INVOKER;
ALTER FUNCTION public.create_replacement_request_bundle(uuid, uuid[], text) SECURITY INVOKER;

COMMIT;
