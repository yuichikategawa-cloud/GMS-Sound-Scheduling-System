-- Safe, audited deletion for inactive servant records only.
-- Assignment and serving-request history is protected and must be empty.
-- Linked auth/profile accounts are intentionally retained.
BEGIN;

CREATE OR REPLACE FUNCTION gms_internal.admin_delete_servant_record(
  p_servant_id uuid,
  p_execute boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_servant public.servants%rowtype;
  v_assignments integer;
  v_requests integer;
  v_availability integer;
  v_rules integer;
  v_roles integer;
  v_preferences integer;
  v_ready boolean;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can delete servant records';
  END IF;
  IF p_servant_id IS NULL THEN
    RAISE EXCEPTION 'Select a servant record to delete';
  END IF;

  SELECT * INTO v_servant
    FROM public.servants
   WHERE id = p_servant_id
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Servant record was not found';
  END IF;
  IF v_servant.active IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'Servant must be inactive before deletion';
  END IF;

  SELECT count(*) INTO v_assignments
    FROM public.assignments WHERE servant_id = p_servant_id;
  SELECT count(*) INTO v_requests
    FROM public.serving_requests
   WHERE requester_servant_id = p_servant_id
      OR target_servant_id = p_servant_id
      OR replacement_servant_id = p_servant_id;
  SELECT count(*) INTO v_availability FROM public.servant_availability WHERE servant_id = p_servant_id;
  SELECT count(*) INTO v_rules FROM public.servant_availability_rules WHERE servant_id = p_servant_id;
  SELECT count(*) INTO v_roles FROM public.servant_location_roles WHERE servant_id = p_servant_id;
  SELECT count(*) INTO v_preferences FROM public.servant_serving_preferences WHERE servant_id = p_servant_id;

  v_ready := v_assignments = 0 AND v_requests = 0;

  IF NOT v_ready AND p_execute THEN
    RAISE EXCEPTION 'Deletion blocked: servant has % assignment(s) and % serving request(s). Preserve history or resolve dependencies first',
      v_assignments, v_requests;
  END IF;

  IF NOT p_execute THEN
    RETURN jsonb_build_object(
      'ready', v_ready,
      'servant_name', v_servant.full_name,
      'assignments_found', v_assignments,
      'serving_requests_found', v_requests,
      'availability_entries_to_remove', v_availability,
      'recurring_rules_to_remove', v_rules,
      'church_qualifications_to_remove', v_roles,
      'preferences_to_remove', v_preferences,
      'linked_account_preserved', v_servant.auth_user_id IS NOT NULL,
      'block_reason', CASE
        WHEN v_assignments > 0 OR v_requests > 0
        THEN 'This servant has assignment or serving-request history. Deletion is blocked to preserve the audit trail.'
        ELSE NULL
      END
    );
  END IF;

  INSERT INTO public.audit_logs(actor_id, table_name, record_id, action, old_data, new_data)
  VALUES (
    auth.uid(),
    'servants',
    p_servant_id::text,
    'DELETE_INACTIVE_SERVANT',
    jsonb_build_object(
      'id', v_servant.id,
      'full_name', v_servant.full_name,
      'active', v_servant.active,
      'auth_user_id', v_servant.auth_user_id
    ),
    jsonb_build_object(
      'deleted', true,
      'availability_entries_deleted', v_availability,
      'recurring_rules_deleted', v_rules,
      'church_qualifications_deleted', v_roles,
      'preferences_deleted', v_preferences,
      'linked_account_preserved', v_servant.auth_user_id IS NOT NULL
    )
  );

  -- Delete only the servant-owned configuration rows explicitly. This avoids
  -- relying on implicit FK cascade behavior and makes the cleanup contract testable.
  DELETE FROM public.servant_availability WHERE servant_id = p_servant_id;
  DELETE FROM public.servant_availability_rules WHERE servant_id = p_servant_id;
  DELETE FROM public.servant_serving_preferences WHERE servant_id = p_servant_id;
  DELETE FROM public.servant_location_roles WHERE servant_id = p_servant_id;

  DELETE FROM public.servants WHERE id = p_servant_id;

  IF EXISTS (SELECT 1 FROM public.servant_availability WHERE servant_id = p_servant_id)
     OR EXISTS (SELECT 1 FROM public.servant_availability_rules WHERE servant_id = p_servant_id)
     OR EXISTS (SELECT 1 FROM public.servant_serving_preferences WHERE servant_id = p_servant_id)
     OR EXISTS (SELECT 1 FROM public.servant_location_roles WHERE servant_id = p_servant_id) THEN
    RAISE EXCEPTION 'Deletion cleanup failed: servant-owned configuration rows remain';
  END IF;

  RETURN jsonb_build_object(
    'ready', true,
    'executed', true,
    'servant_name', v_servant.full_name,
    'linked_account_preserved', v_servant.auth_user_id IS NOT NULL,
    'availability_entries_deleted', v_availability,
    'recurring_rules_deleted', v_rules,
    'church_qualifications_deleted', v_roles,
    'preferences_deleted', v_preferences
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_delete_servant_record(
  p_servant_id uuid,
  p_execute boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE sql
SECURITY INVOKER
SET search_path TO 'pg_catalog'
AS $wrapper$
  SELECT gms_internal.admin_delete_servant_record($1, $2)
$wrapper$;

REVOKE ALL ON FUNCTION public.admin_delete_servant_record(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_servant_record(uuid, boolean) TO authenticated;
REVOKE ALL ON FUNCTION gms_internal.admin_delete_servant_record(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION gms_internal.admin_delete_servant_record(uuid, boolean) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
