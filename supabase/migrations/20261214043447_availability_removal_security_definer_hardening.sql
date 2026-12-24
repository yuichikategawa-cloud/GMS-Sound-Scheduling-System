-- Move privileged availability-removal RPC bodies into the non-exposed internal schema.
-- Preserve the public RPC contract, authorization checks, mutex ordering, and service-role ACL.
BEGIN;

CREATE OR REPLACE FUNCTION gms_internal.request_availability_removal(
  p_availability_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO pg_catalog
AS $function$
DECLARE
  v_row public.servant_availability%ROWTYPE;
  v_servant_auth_user_id uuid;
  v_request_id uuid;
BEGIN
  PERFORM gms_internal.acquire_scheduling_write_mutex();

  SELECT *
  INTO v_row
  FROM public.servant_availability
  WHERE id = p_availability_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Availability record no longer exists.';
  END IF;

  SELECT s.auth_user_id
  INTO v_servant_auth_user_id
  FROM public.servants AS s
  WHERE s.id = v_row.servant_id;

  IF v_servant_auth_user_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'You can only request removal of your own availability record.';
  END IF;

  IF v_row.created_by IS NOT DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'This is your own record. You can remove it directly.';
  END IF;

  IF v_row.created_by IS NULL THEN
    RAISE EXCEPTION 'The creator of this older record is unknown. Please contact an administrator.';
  END IF;

  INSERT INTO public.availability_removal_requests
    (availability_id, servant_id, requested_by, service_date)
  VALUES
    (v_row.id, v_row.servant_id, auth.uid(), v_row.service_date)
  ON CONFLICT (availability_id, requested_by, status) DO NOTHING
  RETURNING id INTO v_request_id;

  IF v_request_id IS NULL THEN
    SELECT r.id
    INTO v_request_id
    FROM public.availability_removal_requests AS r
    WHERE r.availability_id = p_availability_id
      AND r.requested_by = auth.uid()
      AND r.status = 'pending'
    ORDER BY r.created_at DESC
    LIMIT 1;
  END IF;

  RETURN v_request_id;
END;
$function$;

CREATE OR REPLACE FUNCTION gms_internal.admin_review_availability_removal(
  p_request_id uuid,
  p_approve boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO pg_catalog
AS $function$
DECLARE
  v_request public.availability_removal_requests%ROWTYPE;
BEGIN
  PERFORM gms_internal.acquire_scheduling_write_mutex();

  IF NOT EXISTS (
    SELECT 1
    FROM public.profiles AS p
    WHERE p.id = auth.uid()
      AND p.role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Administrator approval is required.';
  END IF;

  SELECT *
  INTO v_request
  FROM public.availability_removal_requests AS r
  WHERE r.id = p_request_id
    AND r.status = 'pending'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'This removal request has already been reviewed.';
  END IF;

  UPDATE public.availability_removal_requests
  SET status = CASE WHEN p_approve THEN 'approved' ELSE 'declined' END,
      reviewed_by = auth.uid(),
      reviewed_at = pg_catalog.now()
  WHERE id = p_request_id;

  IF p_approve THEN
    DELETE FROM public.servant_availability
    WHERE id = v_request.availability_id
      AND servant_id = v_request.servant_id;
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION gms_internal.request_availability_removal(uuid)
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION gms_internal.admin_review_availability_removal(uuid, boolean)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION gms_internal.request_availability_removal(uuid)
  TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION gms_internal.admin_review_availability_removal(uuid, boolean)
  TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.request_availability_removal(
  p_availability_id uuid
)
RETURNS uuid
LANGUAGE sql
VOLATILE
SECURITY INVOKER
SET search_path TO pg_catalog
AS $wrapper$
  SELECT gms_internal.request_availability_removal($1)
$wrapper$;

CREATE OR REPLACE FUNCTION public.admin_review_availability_removal(
  p_request_id uuid,
  p_approve boolean
)
RETURNS void
LANGUAGE sql
VOLATILE
SECURITY INVOKER
SET search_path TO pg_catalog
AS $wrapper$
  SELECT gms_internal.admin_review_availability_removal($1, $2)
$wrapper$;

REVOKE ALL ON FUNCTION public.request_availability_removal(uuid)
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.admin_review_availability_removal(uuid, boolean)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.request_availability_removal(uuid)
  TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_review_availability_removal(uuid, boolean)
  TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
