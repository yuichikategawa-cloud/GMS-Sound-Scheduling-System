BEGIN;

-- The post-lock hardening migrations replace the public executor body.
-- Move that final privileged body back into the private schema and restore
-- the stable SECURITY INVOKER PostgREST entry point.
DROP FUNCTION gms_internal.admin_execute_grouped_swap_offer(uuid);
ALTER FUNCTION public.admin_execute_grouped_swap_offer(uuid) SET SCHEMA gms_internal;
ALTER FUNCTION gms_internal.admin_execute_grouped_swap_offer(uuid)
  SET search_path TO pg_catalog, public, pg_temp;

CREATE FUNCTION public.admin_execute_grouped_swap_offer(p_offer_id uuid)
RETURNS void
LANGUAGE sql
VOLATILE
SECURITY INVOKER
SET search_path TO pg_catalog
AS $wrapper$
  SELECT gms_internal.admin_execute_grouped_swap_offer($1)
$wrapper$;

REVOKE ALL ON FUNCTION public.admin_execute_grouped_swap_offer(uuid)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION gms_internal.admin_execute_grouped_swap_offer(uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_execute_grouped_swap_offer(uuid)
  TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
