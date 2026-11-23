-- Dedicated, audited merge for two existing servant roster records.
-- Keeps the selected primary servant and both auth accounts; moves schedule and
-- self-service data, unions qualifications, and deactivates (never deletes) the duplicate.
BEGIN;

CREATE OR REPLACE FUNCTION gms_internal.admin_merge_servant_records(
  p_keep_servant_id uuid,
  p_duplicate_servant_id uuid,
  p_execute boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_keep public.servants%rowtype;
  v_duplicate public.servants%rowtype;
  v_assignments integer;
  v_roles integer;
  v_availability integer;
  v_rules integer;
  v_preferences integer;
  v_pending_requests integer;
  v_conflicts integer;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can merge servant records';
  END IF;
  IF p_keep_servant_id IS NULL OR p_duplicate_servant_id IS NULL
     OR p_keep_servant_id = p_duplicate_servant_id THEN
    RAISE EXCEPTION 'Select two different servant records';
  END IF;

  PERFORM s.id
    FROM public.servants s
   WHERE s.id IN (p_keep_servant_id, p_duplicate_servant_id)
   ORDER BY s.id
   FOR UPDATE;

  SELECT * INTO v_keep FROM public.servants WHERE id = p_keep_servant_id;
  IF NOT FOUND OR v_keep.active IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'The primary servant record must exist and be active';
  END IF;
  SELECT * INTO v_duplicate FROM public.servants WHERE id = p_duplicate_servant_id;
  IF NOT FOUND OR v_duplicate.active IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'The duplicate servant record must exist and be active';
  END IF;
  IF v_keep.auth_user_id IS NULL OR v_duplicate.auth_user_id IS NULL THEN
    RAISE EXCEPTION 'Both records must have linked accounts for this merge operation';
  END IF;
  IF v_keep.auth_user_id = v_duplicate.auth_user_id THEN
    RAISE EXCEPTION 'Both records point to the same login; use account-link repair instead';
  END IF;
  IF lower(btrim(v_keep.full_name)) <> lower(btrim(v_duplicate.full_name)) THEN
    RAISE EXCEPTION 'Servant names do not match. Verify identity before merging';
  END IF;

  SELECT count(*) INTO v_assignments FROM public.assignments WHERE servant_id = p_duplicate_servant_id;
  SELECT count(*) INTO v_roles FROM public.servant_location_roles WHERE servant_id = p_duplicate_servant_id;
  SELECT count(*) INTO v_availability FROM public.servant_availability WHERE servant_id = p_duplicate_servant_id;
  SELECT count(*) INTO v_rules FROM public.servant_availability_rules WHERE servant_id = p_duplicate_servant_id;
  SELECT count(*) INTO v_preferences FROM public.servant_serving_preferences WHERE servant_id = p_duplicate_servant_id;

  SELECT count(*) INTO v_pending_requests
    FROM public.serving_requests r
   WHERE r.status = 'pending'
     AND (r.requester_servant_id = p_duplicate_servant_id
       OR r.target_servant_id = p_duplicate_servant_id
       OR r.replacement_servant_id = p_duplicate_servant_id);

  -- A same-day assignment at another church, or an overlapping service at
  -- the same church, would become a conflict after consolidation.
  SELECT count(*) INTO v_conflicts
    FROM public.assignments source_a
    JOIN public.schedules source_s ON source_s.id = source_a.schedule_id
    JOIN public.assignments keep_a ON keep_a.servant_id = p_keep_servant_id
    JOIN public.schedules keep_s ON keep_s.id = keep_a.schedule_id
   WHERE source_a.servant_id = p_duplicate_servant_id
     AND source_s.service_date = keep_s.service_date
     AND (
       source_s.location_id <> keep_s.location_id
       OR (source_s.location_id = keep_s.location_id
         AND source_s.start_time < keep_s.end_time
         AND source_s.end_time > keep_s.start_time)
     );

  IF EXISTS (
    SELECT 1
      FROM public.servant_availability source_av
      JOIN public.servant_availability keep_av
        ON keep_av.servant_id = p_keep_servant_id
       AND keep_av.service_date = source_av.service_date
     WHERE source_av.servant_id = p_duplicate_servant_id
  ) THEN
    v_conflicts := v_conflicts + 1;
  END IF;

  IF EXISTS (
    SELECT 1
      FROM public.servant_availability_rules source_rule
      JOIN public.servant_availability_rules keep_rule
        ON keep_rule.servant_id = p_keep_servant_id
       AND source_rule.status <> keep_rule.status
       AND (source_rule.effective_until IS NULL OR source_rule.effective_until >= keep_rule.effective_from)
       AND (keep_rule.effective_until IS NULL OR keep_rule.effective_until >= source_rule.effective_from)
     WHERE source_rule.servant_id = p_duplicate_servant_id
  ) THEN
    v_conflicts := v_conflicts + 1;
  END IF;

  IF v_pending_requests > 0 THEN
    RAISE EXCEPTION 'The duplicate record has % pending serving request(s). Resolve them before merging', v_pending_requests;
  END IF;
  IF v_conflicts > 0 THEN
    RAISE EXCEPTION 'Merge blocked: % schedule or availability conflict(s) must be resolved first', v_conflicts;
  END IF;

  IF NOT p_execute THEN
    RETURN jsonb_build_object(
      'ready', true,
      'executed', false,
      'primary_name', v_keep.full_name,
      'duplicate_name', v_duplicate.full_name,
      'assignments_to_move', v_assignments,
      'church_qualifications_to_copy', v_roles,
      'availability_entries_to_move', v_availability,
      'recurring_rules_to_move', v_rules,
      'serving_preferences_to_move', v_preferences,
      'pending_requests', v_pending_requests,
      'conflicts', v_conflicts
    );
  END IF;

  -- Copy church qualifications first so the assignment eligibility trigger
  -- remains enabled and can validate every moved assignment normally.
  INSERT INTO public.servant_location_roles(servant_id, location_id, role, created_at)
  SELECT p_keep_servant_id, location_id, role, created_at
    FROM public.servant_location_roles
   WHERE servant_id = p_duplicate_servant_id
  ON CONFLICT (servant_id, location_id, role) DO NOTHING;

  UPDATE public.servants target
     SET qualified_roles = COALESCE((
       SELECT array_agg(role ORDER BY role)
         FROM (
           SELECT unnest(COALESCE(v_keep.qualified_roles, ARRAY[]::text[])
                         || COALESCE(v_duplicate.qualified_roles, ARRAY[]::text[])) AS role
           UNION
           SELECT r.role FROM public.servant_location_roles r
            WHERE r.servant_id = p_keep_servant_id
         ) merged
     ), ARRAY[]::text[])
   WHERE target.id = p_keep_servant_id;

  UPDATE public.servant_availability
     SET servant_id = p_keep_servant_id
   WHERE servant_id = p_duplicate_servant_id;

  UPDATE public.servant_availability_rules
     SET servant_id = p_keep_servant_id
   WHERE servant_id = p_duplicate_servant_id;

  UPDATE public.servant_serving_preferences
     SET servant_id = p_keep_servant_id
   WHERE servant_id = p_duplicate_servant_id;

  UPDATE public.assignments
     SET servant_id = p_keep_servant_id
   WHERE servant_id = p_duplicate_servant_id;

  -- Keep the duplicate servant row and its auth link for traceability, but
  -- prevent it from receiving future assignments.
  UPDATE public.servants
     SET active = false
   WHERE id = p_duplicate_servant_id;

  INSERT INTO public.audit_logs(actor_id, table_name, record_id, action, old_data, new_data)
  VALUES
    (auth.uid(), 'servants', p_keep_servant_id::text, 'MERGE_SERVANT_PRIMARY',
     to_jsonb(v_keep),
     jsonb_build_object('merged_duplicate_servant_id', p_duplicate_servant_id,
                        'assignments_moved', v_assignments,
                        'qualifications_copied', v_roles)),
    (auth.uid(), 'servants', p_duplicate_servant_id::text, 'MERGE_SERVANT_DUPLICATE',
     to_jsonb(v_duplicate),
     jsonb_build_object('merged_into_servant_id', p_keep_servant_id,
                        'deactivated', true));

  RETURN jsonb_build_object(
    'ready', true,
    'executed', true,
    'primary_name', v_keep.full_name,
    'duplicate_name', v_duplicate.full_name,
    'assignments_moved', v_assignments,
    'church_qualifications_copied', v_roles,
    'availability_entries_moved', v_availability,
    'recurring_rules_moved', v_rules,
    'serving_preferences_moved', v_preferences,
    'duplicate_deactivated', true
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_merge_servant_records(
  p_keep_servant_id uuid,
  p_duplicate_servant_id uuid,
  p_execute boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE sql
SECURITY INVOKER
SET search_path TO 'pg_catalog'
AS $wrapper$
  SELECT gms_internal.admin_merge_servant_records($1, $2, $3)
$wrapper$;

REVOKE ALL ON FUNCTION public.admin_merge_servant_records(uuid, uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_merge_servant_records(uuid, uuid, boolean) TO authenticated;
REVOKE ALL ON FUNCTION gms_internal.admin_merge_servant_records(uuid, uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION gms_internal.admin_merge_servant_records(uuid, uuid, boolean) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
