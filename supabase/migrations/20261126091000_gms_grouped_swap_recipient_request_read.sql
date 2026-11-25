BEGIN;

CREATE OR REPLACE FUNCTION gms_internal.is_grouped_swap_recipient(p_request_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.grouped_swap_offers o
    JOIN public.servants s ON s.id=o.target_servant_id
    WHERE o.request_id=p_request_id
      AND s.auth_user_id=(SELECT auth.uid())
      AND coalesce(s.active,false)
  );
$function$;

REVOKE ALL ON FUNCTION gms_internal.is_grouped_swap_recipient(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION gms_internal.is_grouped_swap_recipient(uuid) TO authenticated;

CREATE POLICY "grouped swap recipients read their serving request"
ON public.serving_requests
FOR SELECT TO authenticated
USING (gms_internal.is_grouped_swap_recipient(id));

COMMIT;
