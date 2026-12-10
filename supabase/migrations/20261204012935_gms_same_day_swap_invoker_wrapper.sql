BEGIN;
CREATE OR REPLACE FUNCTION public.admin_swap_same_day_assignments(
  p_first_assignment_id uuid,
  p_second_assignment_id uuid
)
RETURNS void
LANGUAGE sql
VOLATILE
SECURITY INVOKER
SET search_path TO 'pg_catalog'
AS $wrapper$
  SELECT gms_internal.admin_swap_same_day_assignments($1, $2);
$wrapper$;
GRANT USAGE ON SCHEMA gms_internal TO authenticated;
GRANT EXECUTE ON FUNCTION gms_internal.admin_swap_same_day_assignments(uuid, uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.admin_swap_same_day_assignments(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_swap_same_day_assignments(uuid, uuid) TO authenticated;
COMMIT;