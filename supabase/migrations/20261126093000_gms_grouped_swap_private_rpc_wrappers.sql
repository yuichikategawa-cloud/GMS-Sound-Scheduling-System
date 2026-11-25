BEGIN;
ALTER FUNCTION public.create_grouped_swap_offer(uuid,uuid,date,uuid,text) SET SCHEMA gms_internal;
ALTER FUNCTION public.respond_grouped_swap_offer(uuid,boolean,uuid[]) SET SCHEMA gms_internal;
ALTER FUNCTION public.admin_execute_grouped_swap_offer(uuid) SET SCHEMA gms_internal;
ALTER FUNCTION gms_internal.create_grouped_swap_offer(uuid,uuid,date,uuid,text) SET search_path TO pg_catalog, public, pg_temp;
ALTER FUNCTION gms_internal.respond_grouped_swap_offer(uuid,boolean,uuid[]) SET search_path TO pg_catalog, public, pg_temp;
ALTER FUNCTION gms_internal.admin_execute_grouped_swap_offer(uuid) SET search_path TO pg_catalog, public, pg_temp;
CREATE FUNCTION public.create_grouped_swap_offer(p_source_assignment_id uuid,p_target_servant_id uuid,p_target_service_date date,p_target_location_id uuid,p_details text DEFAULT '')
RETURNS uuid LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path TO pg_catalog
AS $wrapper$ SELECT gms_internal.create_grouped_swap_offer($1,$2,$3,$4,$5) $wrapper$;
CREATE FUNCTION public.respond_grouped_swap_offer(p_offer_id uuid,p_accept boolean,p_selected_assignment_ids uuid[] DEFAULT '{}')
RETURNS void LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path TO pg_catalog
AS $wrapper$ SELECT gms_internal.respond_grouped_swap_offer($1,$2,$3) $wrapper$;
CREATE FUNCTION public.admin_execute_grouped_swap_offer(p_offer_id uuid)
RETURNS void LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path TO pg_catalog
AS $wrapper$ SELECT gms_internal.admin_execute_grouped_swap_offer($1) $wrapper$;
REVOKE ALL ON FUNCTION public.create_grouped_swap_offer(uuid,uuid,date,uuid,text) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.respond_grouped_swap_offer(uuid,boolean,uuid[]) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.admin_execute_grouped_swap_offer(uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION gms_internal.create_grouped_swap_offer(uuid,uuid,date,uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION gms_internal.respond_grouped_swap_offer(uuid,boolean,uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION gms_internal.admin_execute_grouped_swap_offer(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_grouped_swap_offer(uuid,uuid,date,uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_grouped_swap_offer(uuid,boolean,uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_execute_grouped_swap_offer(uuid) TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;