BEGIN;

-- Preserve the existing private SECURITY DEFINER implementations. Public
-- PostgREST endpoints remain SECURITY INVOKER wrappers, matching the
-- established gms_internal wrapper contract used by this project.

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

ALTER FUNCTION public.create_replacement_request_bundle(uuid[], text) SECURITY INVOKER;
ALTER FUNCTION public.create_replacement_request_bundle(uuid, uuid[], text) SECURITY INVOKER;

GRANT USAGE ON SCHEMA gms_internal TO authenticated;
GRANT EXECUTE ON FUNCTION gms_internal.admin_resolve_replacement(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION gms_internal.create_replacement_request_bundle(uuid[], text) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_resolve_replacement(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_resolve_replacement(uuid, uuid) TO authenticated;

COMMIT;
