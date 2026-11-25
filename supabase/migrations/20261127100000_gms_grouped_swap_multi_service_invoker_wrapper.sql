BEGIN;

-- The multi-service implementation is private in gms_internal. Keep the
-- PostgREST entry point as SECURITY INVOKER so caller privileges are honored.
CREATE OR REPLACE FUNCTION public.create_grouped_swap_offer(
  p_source_assignment_ids uuid[],
  p_target_servant_id uuid,
  p_target_service_date date,
  p_target_location_id uuid,
  p_details text DEFAULT ''
)
RETURNS uuid
LANGUAGE sql
VOLATILE
SECURITY INVOKER
SET search_path TO pg_catalog
AS $wrapper$
  SELECT gms_internal.create_grouped_swap_offer($1,$2,$3,$4,$5)
$wrapper$;

-- Reassert the executor's public wrapper as INVOKER as well. The private
-- implementation retains the administrator authorization check.
CREATE OR REPLACE FUNCTION public.admin_execute_grouped_swap_offer(p_offer_id uuid)
RETURNS void
LANGUAGE sql
VOLATILE
SECURITY INVOKER
SET search_path TO pg_catalog
AS $wrapper$
  SELECT gms_internal.admin_execute_grouped_swap_offer($1)
$wrapper$;

REVOKE ALL ON FUNCTION public.create_grouped_swap_offer(uuid[],uuid,date,uuid,text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION gms_internal.create_grouped_swap_offer(uuid[],uuid,date,uuid,text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_grouped_swap_offer(uuid[],uuid,date,uuid,text)
  TO authenticated;

REVOKE ALL ON FUNCTION public.admin_execute_grouped_swap_offer(uuid)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION gms_internal.admin_execute_grouped_swap_offer(uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_execute_grouped_swap_offer(uuid)
  TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
