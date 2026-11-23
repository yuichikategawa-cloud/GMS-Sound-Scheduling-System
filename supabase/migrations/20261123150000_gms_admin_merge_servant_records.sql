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
  SELECT count(*) INTO v_roles
    FROM public.servant_location_roles source_role
   WHERE source_role.servant_id = p_duplicate_servant_id
     AND NOT EXISTS (
       SELECT 1 FROM public.servant_location_roles keep_role
        WHERE keep_role.servant_id = p_keep_servant_id
          AND keep_role.location_id = source_role.location_id
          AND keep_role.role = source_role.role
     );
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


  IF v_pending_requests > 0 THEN
    RAISE EXCEPTION 'The duplicate record has % pending serving request(s). Resolve them before merging', v_pending_requests;
  END IF;
  -- Match the assignment preference/availability trigger for the primary record
  -- so the preview can identify blockers before any row is changed.
  SELECT v_conflicts + count(*) INTO v_conflicts
    FROM public.assignments source_a
    JOIN public.schedules source_s ON source_s.id = source_a.schedule_id
   WHERE source_a.servant_id = p_duplicate_servant_id
     AND (
       EXISTS (
         SELECT 1 FROM public.servant_availability av
          WHERE av.servant_id = p_keep_servant_id
            AND av.service_date = source_s.service_date
            AND av.status = 'unavailable'
       )
       OR (
         NOT EXISTS (
           SELECT 1 FROM public.servant_availability av
            WHERE av.servant_id = p_keep_servant_id
              AND av.service_date = source_s.service_date
              AND av.status = 'available'
         )
         AND EXISTS (
           SELECT 1 FROM public.servant_availability_rules rule
            WHERE rule.servant_id = p_keep_servant_id
              AND rule.status = 'unavailable'
              AND rule.effective_from <= source_s.service_date
              AND (rule.effective_until IS NULL OR rule.effective_until >= source_s.service_date)
              AND public.gms_availability_rule_matches(rule, source_s.service_date)
              AND NOT public.gms_servant_has_specific_date_service_allowance(
                p_keep_servant_id, source_s.service_date, source_s.location_id, source_s.service_name
              )
         )
       )
       OR NOT public.gms_servant_matches_preferences(
         p_keep_servant_id, source_s.service_date, source_s.location_id,
         source_s.service_name, source_s.start_time, source_s.end_time
       )
     ); 

  IF v_conflicts > 0 THEN
    RAISE EXCEPTION 'Merge blocked: % schedule, availability or preference conflict(s) must be resolved first', v_conflicts;
  END IF;

  IF NOT p_execute THEN
    RETURN jsonb_build_object(
      'ready', true,
      'executed', false,
      'primary_name', v_keep.full_name,
      'duplicate_name', v_duplicate.full_name,
      'assignments_to_move', v_assignments,
      'church_qualifications_to_copy', v_roles,
      'availability_entries_retained_on_duplicate', v_availability,
      'recurring_rules_retained_on_duplicate', v_rules,
      'serving_preferences_retained_on_duplicate', v_preferences,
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


  -- Avoid sending one push/inbox notification per assignment during consolidation.
  PERFORM set_config('gms.suppress_assignment_notifications', 'on', true);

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
    'availability_entries_retained_on_duplicate', v_availability,
    'recurring_rules_retained_on_duplicate', v_rules,
    'serving_preferences_retained_on_duplicate', v_preferences,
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
