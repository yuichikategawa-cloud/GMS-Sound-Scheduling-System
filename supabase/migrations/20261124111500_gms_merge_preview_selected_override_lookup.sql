-- Correct merge preview to honor selected dated Available overrides for recurring unavailability.
-- Replaces the merge RPC without changing its signature or access grants.
BEGIN;
-- Extend the audited merge with explicit, administrator-selected future self-service data transfer.
-- Historical assignments/requests remain protected; unchecked availability and preferences
-- stay on the deactivated duplicate. Both linked Auth accounts are retained.

CREATE OR REPLACE FUNCTION gms_internal.admin_merge_servant_records(
  p_keep_servant_id uuid,
  p_duplicate_servant_id uuid,
  p_execute boolean DEFAULT false,
  p_transfer_selection jsonb DEFAULT '{}'::jsonb,
  p_identity_verified boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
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
  v_availability_ids uuid[] := ARRAY[]::uuid[];
  v_rule_ids uuid[] := ARRAY[]::uuid[];
  v_preference_ids uuid[] := ARRAY[]::uuid[];
  v_future_availability jsonb := '[]'::jsonb;
  v_future_rules jsonb := '[]'::jsonb;
  v_future_preferences jsonb := '[]'::jsonb;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can merge servant records';
  END IF;

  IF p_transfer_selection IS NULL OR jsonb_typeof(p_transfer_selection) <> 'object'
     OR (p_transfer_selection ? 'availability_ids' AND jsonb_typeof(p_transfer_selection->'availability_ids') <> 'array')
     OR (p_transfer_selection ? 'rule_ids' AND jsonb_typeof(p_transfer_selection->'rule_ids') <> 'array')
     OR (p_transfer_selection ? 'preference_ids' AND jsonb_typeof(p_transfer_selection->'preference_ids') <> 'array') THEN
    RAISE EXCEPTION 'Merge transfer selection must contain arrays of record IDs';
  END IF;

  SELECT COALESCE(array_agg(value::uuid), ARRAY[]::uuid[]) INTO v_availability_ids
    FROM jsonb_array_elements_text(COALESCE(p_transfer_selection->'availability_ids', '[]'::jsonb)) AS ids(value);
  SELECT COALESCE(array_agg(value::uuid), ARRAY[]::uuid[]) INTO v_rule_ids
    FROM jsonb_array_elements_text(COALESCE(p_transfer_selection->'rule_ids', '[]'::jsonb)) AS ids(value);
  SELECT COALESCE(array_agg(value::uuid), ARRAY[]::uuid[]) INTO v_preference_ids
    FROM jsonb_array_elements_text(COALESCE(p_transfer_selection->'preference_ids', '[]'::jsonb)) AS ids(value);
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

  SELECT COALESCE(jsonb_agg(to_jsonb(av) ORDER BY av.service_date, av.id), '[]'::jsonb)
    INTO v_future_availability
    FROM public.servant_availability av
   WHERE av.servant_id = p_duplicate_servant_id
     AND av.service_date >= current_date;
  SELECT COALESCE(jsonb_agg(to_jsonb(rule) ORDER BY rule.effective_from, rule.id), '[]'::jsonb)
    INTO v_future_rules
    FROM public.servant_availability_rules rule
   WHERE rule.servant_id = p_duplicate_servant_id
     AND (rule.effective_until IS NULL OR rule.effective_until >= current_date);
  SELECT COALESCE(jsonb_agg(to_jsonb(pref) ORDER BY pref.created_at, pref.id), '[]'::jsonb)
    INTO v_future_preferences
    FROM public.servant_serving_preferences pref
   WHERE pref.servant_id = p_duplicate_servant_id
     AND pref.active IS TRUE
     AND (pref.effective_until IS NULL OR pref.effective_until >= current_date)
     AND (pref.specific_service_date IS NULL OR pref.specific_service_date >= current_date);

  IF cardinality(v_availability_ids) <> (
    SELECT count(*) FROM public.servant_availability av
     WHERE av.id = ANY(v_availability_ids) AND av.servant_id = p_duplicate_servant_id
       AND av.service_date >= current_date
  ) OR cardinality(v_rule_ids) <> (
    SELECT count(*) FROM public.servant_availability_rules rule
     WHERE rule.id = ANY(v_rule_ids) AND rule.servant_id = p_duplicate_servant_id
       AND (rule.effective_until IS NULL OR rule.effective_until >= current_date)
  ) OR cardinality(v_preference_ids) <> (
    SELECT count(*) FROM public.servant_serving_preferences pref
     WHERE pref.id = ANY(v_preference_ids) AND pref.servant_id = p_duplicate_servant_id
       AND pref.active IS TRUE
       AND (pref.effective_until IS NULL OR pref.effective_until >= current_date)
       AND (pref.specific_service_date IS NULL OR pref.specific_service_date >= current_date)
  ) THEN
    RAISE EXCEPTION 'Selected transfer records must belong to the duplicate and be current or future records';
  END IF;

  IF EXISTS (
    SELECT 1
      FROM public.servant_availability source_av
      JOIN public.servant_availability keep_av
        ON keep_av.servant_id = p_keep_servant_id
       AND keep_av.service_date = source_av.service_date
     WHERE source_av.id = ANY(v_availability_ids)
  ) THEN
    RAISE EXCEPTION 'Selected dated availability conflicts with an entry on the primary servant. Resolve the duplicate date before merging';
  END IF;

  IF EXISTS (
    SELECT 1
      FROM public.servant_availability_rules source_rule
      JOIN public.servant_availability_rules keep_rule
        ON keep_rule.servant_id = p_keep_servant_id
       AND keep_rule.status <> source_rule.status
       AND (keep_rule.effective_until IS NULL OR keep_rule.effective_until >= source_rule.effective_from)
       AND (source_rule.effective_until IS NULL OR source_rule.effective_until >= keep_rule.effective_from)
     WHERE source_rule.id = ANY(v_rule_ids)
  ) THEN
    RAISE EXCEPTION 'Selected recurring rules conflict with a primary-servant rule. Resolve the overlapping rules before merging';
  END IF;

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

  -- Simulate the post-merge state during preview as well as execution.
  -- The selected rows are still owned by the duplicate at this point, so combine
  -- them with the primary's rows explicitly instead of relying on the current
  -- primary-only helper evaluation.
  WITH candidate_assignments AS (
    SELECT a.id, s.service_date, s.location_id, s.service_name, s.start_time, s.end_time
      FROM public.assignments a
      JOIN public.schedules s ON s.id = a.schedule_id
     WHERE a.servant_id IN (p_keep_servant_id, p_duplicate_servant_id)
  ),
  merged_preferences AS (
    SELECT pref.* FROM public.servant_serving_preferences pref
     WHERE pref.servant_id = p_keep_servant_id
    UNION ALL
    SELECT pref.* FROM public.servant_serving_preferences pref
     WHERE pref.id = ANY(v_preference_ids)
  )
  SELECT v_conflicts + count(*) INTO v_conflicts
    FROM candidate_assignments ca
   WHERE
     EXISTS (
       SELECT 1 FROM public.servant_availability av
        WHERE av.service_date = ca.service_date
          AND av.status = 'unavailable'
          AND (av.servant_id = p_keep_servant_id OR av.id = ANY(v_availability_ids))
     )
     OR (
       NOT EXISTS (
         SELECT 1 FROM public.servant_availability av
          WHERE av.service_date = ca.service_date
            AND av.status = 'available'
            AND (av.servant_id = p_keep_servant_id OR av.id = ANY(v_availability_ids))
       )
       AND EXISTS (
         SELECT 1
           FROM (
             SELECT r.* FROM public.servant_availability_rules r
              WHERE r.servant_id = p_keep_servant_id
             UNION ALL
             SELECT r.* FROM public.servant_availability_rules r
              WHERE r.id = ANY(v_rule_ids)
           ) rule
          WHERE rule.status = 'unavailable'
            AND rule.effective_from <= ca.service_date
            AND (rule.effective_until IS NULL OR rule.effective_until >= ca.service_date)
            AND (
              (rule.pattern <> 'custom_weekly'
                AND public.gms_availability_rule_matches(
                  rule.pattern, ca.service_date, rule.weekday, rule.ordinal
                ))
              OR (rule.pattern = 'custom_weekly'
                AND rule.effective_from IS NOT NULL
                AND ca.service_date >= rule.effective_from
                AND COALESCE(rule.interval_weeks, 0) BETWEEN 1 AND 52
                AND extract(dow FROM ca.service_date)::smallint = ANY(rule.weekdays)
                AND (((ca.service_date - date_trunc('week', rule.effective_from)::date) / 7)
                     % rule.interval_weeks::integer) = 0)
            )
            -- Match the assignment guard: a dated Available entry on the merged
            -- primary record overrides a recurring Unavailable rule for that date.
            AND NOT EXISTS (
              SELECT 1 FROM public.servant_availability available_override
               WHERE (available_override.servant_id = p_keep_servant_id
                       OR available_override.id = ANY(v_availability_ids))
                 AND available_override.service_date = ca.service_date
                 AND available_override.status = 'available'
            )
            AND NOT public.gms_servant_has_specific_date_service_allowance(
              p_keep_servant_id, ca.service_date, ca.location_id, ca.service_name
            )
            AND NOT EXISTS (
              SELECT 1 FROM merged_preferences allowance
               WHERE allowance.active
                 AND allowance.rule_type = 'allowed_specific_service_date'
                 AND allowance.location_id = ca.location_id
                 AND ca.service_name = ANY(allowance.service_names)
                 AND allowance.specific_service_date = ca.service_date
            )
       )
     )
     OR (
       EXISTS (
         SELECT 1 FROM merged_preferences r
          WHERE r.active AND r.rule_type = 'allowed_time_window'
            AND (r.effective_from IS NULL OR r.effective_from <= ca.service_date)
            AND (r.effective_until IS NULL OR r.effective_until >= ca.service_date)
       )
       AND NOT EXISTS (
         SELECT 1 FROM merged_preferences r
          WHERE r.active AND r.rule_type = 'allowed_time_window'
            AND (r.effective_from IS NULL OR r.effective_from <= ca.service_date)
            AND (r.effective_until IS NULL OR r.effective_until >= ca.service_date)
            AND (cardinality(r.days_of_week) = 0 OR extract(dow FROM ca.service_date)::integer = ANY(r.days_of_week))
            AND ca.start_time >= r.start_time AND ca.end_time <= r.end_time
       )
     )
     OR (
       EXISTS (
         SELECT 1 FROM merged_preferences r
          WHERE r.active AND r.rule_type = 'allowed_specific_service_date'
            AND r.location_id = ca.location_id
            AND ca.service_name = ANY(r.service_names)
       )
       AND NOT EXISTS (
         SELECT 1 FROM merged_preferences r
          WHERE r.active AND r.rule_type = 'allowed_specific_service_date'
            AND r.location_id = ca.location_id
            AND ca.service_name = ANY(r.service_names)
            AND r.specific_service_date = ca.service_date
       )
     )
     OR (
       NOT EXISTS (
         SELECT 1 FROM merged_preferences r
          WHERE r.active AND r.rule_type = 'allowed_specific_service_date'
            AND r.location_id = ca.location_id
            AND ca.service_name = ANY(r.service_names)
       )
       AND EXISTS (
         SELECT 1 FROM merged_preferences r
          WHERE r.active AND r.rule_type = 'allowed_service_scope'
            AND (r.effective_from IS NULL OR r.effective_from <= ca.service_date)
            AND (r.effective_until IS NULL OR r.effective_until >= ca.service_date)
       )
       AND NOT EXISTS (
         SELECT 1 FROM merged_preferences r
          WHERE r.active AND r.rule_type = 'allowed_service_scope'
            AND (r.effective_from IS NULL OR r.effective_from <= ca.service_date)
            AND (r.effective_until IS NULL OR r.effective_until >= ca.service_date)
            AND r.location_id = ca.location_id
            AND ca.service_name = ANY(r.service_names)
       )
     );

  IF v_conflicts > 0 THEN
    RAISE EXCEPTION 'Merge blocked: % schedule, availability or preference conflict(s) must be resolved first', v_conflicts;
  END IF;

  IF p_execute AND p_identity_verified IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Confirm that both linked accounts belong to the same person before executing this merge';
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
      'future_availability', v_future_availability,
      'future_recurring_rules', v_future_rules,
      'future_serving_preferences', v_future_preferences,
      'pending_requests', v_pending_requests,
      'conflicts', v_conflicts
    );
  END IF;

  -- Move only the future self-service rows explicitly selected in the review preview.
  -- Each selected ID was revalidated against the duplicate and current/future date window above.
  UPDATE public.servant_availability
     SET servant_id = p_keep_servant_id
   WHERE id = ANY(v_availability_ids);

  UPDATE public.servant_availability_rules
     SET servant_id = p_keep_servant_id
   WHERE id = ANY(v_rule_ids);

  UPDATE public.servant_serving_preferences
     SET servant_id = p_keep_servant_id
   WHERE id = ANY(v_preference_ids);

  -- The selected future restrictions must remain compatible with both the
  -- primary record's existing assignments and the duplicate's assignments
  -- that are about to move. Any violation aborts the entire transaction.
  IF EXISTS (
    SELECT 1
      FROM public.assignments a
      JOIN public.schedules s ON s.id = a.schedule_id
     WHERE a.servant_id IN (p_keep_servant_id, p_duplicate_servant_id)
       AND (
         EXISTS (
           SELECT 1 FROM public.servant_availability av
            WHERE av.servant_id = p_keep_servant_id
              AND av.service_date = s.service_date
              AND av.status = 'unavailable'
         )
         OR (
           NOT EXISTS (
             SELECT 1 FROM public.servant_availability av
              WHERE av.servant_id = p_keep_servant_id
                AND av.service_date = s.service_date
                AND av.status = 'available'
           )
           AND EXISTS (
             SELECT 1 FROM public.servant_availability_rules rule
              WHERE rule.servant_id = p_keep_servant_id
                AND rule.status = 'unavailable'
                AND rule.effective_from <= s.service_date
                AND (rule.effective_until IS NULL OR rule.effective_until >= s.service_date)
                AND public.gms_availability_rule_matches(rule, s.service_date)
                AND NOT public.gms_servant_has_specific_date_service_allowance(
                  p_keep_servant_id, s.service_date, s.location_id, s.service_name
                )
           )
         )
         OR NOT public.gms_servant_matches_preferences(
           p_keep_servant_id, s.service_date, s.location_id,
           s.service_name, s.start_time, s.end_time
         )
       )
  ) THEN
    RAISE EXCEPTION 'Selected future availability or preferences conflict with an existing assignment. Resolve the conflict or leave those records on the duplicate';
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
                        'qualifications_copied', v_roles,
                        'dated_availability_transferred', cardinality(v_availability_ids),
                        'recurring_rules_transferred', cardinality(v_rule_ids),
                        'serving_preferences_transferred', cardinality(v_preference_ids),
                        'availability_ids_transferred', to_jsonb(v_availability_ids),
                        'rule_ids_transferred', to_jsonb(v_rule_ids),
                        'preference_ids_transferred', to_jsonb(v_preference_ids),
                        'availability_entries_retained_on_duplicate', v_availability - cardinality(v_availability_ids),
                        'recurring_rules_retained_on_duplicate', v_rules - cardinality(v_rule_ids),
                        'serving_preferences_retained_on_duplicate', v_preferences - cardinality(v_preference_ids))),
    (auth.uid(), 'servants', p_duplicate_servant_id::text, 'MERGE_SERVANT_DUPLICATE',
     to_jsonb(v_duplicate),
     jsonb_build_object('merged_into_servant_id', p_keep_servant_id,
                        'deactivated', true,
                        'dated_availability_transferred', cardinality(v_availability_ids),
                        'recurring_rules_transferred', cardinality(v_rule_ids),
                        'serving_preferences_transferred', cardinality(v_preference_ids),
                        'availability_ids_transferred', to_jsonb(v_availability_ids),
                        'rule_ids_transferred', to_jsonb(v_rule_ids),
                        'preference_ids_transferred', to_jsonb(v_preference_ids),
                        'availability_entries_retained_on_duplicate', v_availability - cardinality(v_availability_ids),
                        'recurring_rules_retained_on_duplicate', v_rules - cardinality(v_rule_ids),
                        'serving_preferences_retained_on_duplicate', v_preferences - cardinality(v_preference_ids)));

  RETURN jsonb_build_object(
    'ready', true,
    'executed', true,
    'primary_name', v_keep.full_name,
    'duplicate_name', v_duplicate.full_name,
    'assignments_moved', v_assignments,
    'church_qualifications_copied', v_roles,
    'availability_entries_retained_on_duplicate', v_availability - cardinality(v_availability_ids),
    'recurring_rules_retained_on_duplicate', v_rules - cardinality(v_rule_ids),
    'serving_preferences_retained_on_duplicate', v_preferences - cardinality(v_preference_ids),
    'dated_availability_transferred', cardinality(v_availability_ids),
    'recurring_rules_transferred', cardinality(v_rule_ids),
    'serving_preferences_transferred', cardinality(v_preference_ids),
    'duplicate_deactivated', true
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_merge_servant_records(
  p_keep_servant_id uuid,
  p_duplicate_servant_id uuid,
  p_execute boolean DEFAULT false,
  p_transfer_selection jsonb DEFAULT '{}'::jsonb,
  p_identity_verified boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE sql
SECURITY INVOKER
SET search_path TO 'pg_catalog'
AS $wrapper$
  SELECT gms_internal.admin_merge_servant_records($1, $2, $3, $4, $5)
$wrapper$;

REVOKE ALL ON FUNCTION public.admin_merge_servant_records(uuid, uuid, boolean, jsonb, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_merge_servant_records(uuid, uuid, boolean, jsonb, boolean) TO authenticated;
REVOKE ALL ON FUNCTION gms_internal.admin_merge_servant_records(uuid, uuid, boolean, jsonb, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION gms_internal.admin_merge_servant_records(uuid, uuid, boolean, jsonb, boolean) TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
