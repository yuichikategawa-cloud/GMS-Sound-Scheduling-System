-- A narrow, exact-date serving eligibility preference is also an override
-- to a recurring Unavailable rule, but only for the selected church/service.
-- An explicit date-specific Unavailable submission remains a hard block.

BEGIN;

CREATE OR REPLACE FUNCTION public.gms_servant_has_specific_date_service_allowance(
  p_servant_id uuid,
  p_service_date date,
  p_location_id uuid,
  p_service_name text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO 'pg_catalog'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.servant_serving_preferences r
    WHERE r.servant_id = p_servant_id
      AND r.active = true
      AND r.rule_type = 'allowed_specific_service_date'
      AND r.specific_service_date = p_service_date
      AND r.location_id = p_location_id
      AND p_service_name = ANY(r.service_names)
  );
$function$;

REVOKE ALL ON FUNCTION public.gms_servant_has_specific_date_service_allowance(uuid, date, uuid, text)
  FROM PUBLIC, anon, authenticated, service_role;

COMMENT ON FUNCTION public.gms_servant_has_specific_date_service_allowance(uuid, date, uuid, text) IS
'Returns true only for an active allowed_specific_service_date rule matching the exact servant, date, church and service. Used solely to waive recurring unavailability for that one service; explicit dated Unavailable remains blocking.';

-- Keep the existing assignment/admin RPC implementations intact and patch
-- only the recurring-unavailability predicates. Each replacement asserts the
-- expected function body is present exactly once so schema drift fails closed.
DO $specific_date_availability_overrides$
DECLARE
  v_target record;
  v_definition text;
  v_old text;
  v_new text;
  v_count integer;
  v_expected_count integer;
BEGIN
  -- Production uses admin_replace_generated_weekend_schedules(jsonb). The
  -- atomic legacy RPC exists in the current Staging catalog, but not in
  -- Production. Patch that compatibility RPC only when it is present; all
  -- required scheduling functions above and below remain fail-closed.
  FOR v_target IN
    SELECT *
    FROM (VALUES
      (
        'public.admin_save_schedule_with_assignments(uuid,jsonb,jsonb)',
        'AND public.gms_availability_rule_matches(r, v_service_date)',
        'AND public.gms_availability_rule_matches(r, v_service_date)' || E'\n     AND NOT public.gms_servant_has_specific_date_service_allowance(st.servant_id, v_service_date, v_location_id, v_service_name)',
        1
      ),
      (
        'public.admin_apply_monthly_schedule_plan(date,jsonb,jsonb,boolean)',
        'AND public.gms_availability_rule_matches(r, f.service_date)',
        'AND public.gms_availability_rule_matches(r, f.service_date)' || E'\n     AND NOT public.gms_servant_has_specific_date_service_allowance(f.servant_id, f.service_date, f.location_id, f.service_name)',
        2
      ),
      (
        'public.admin_publish_schedules_grouped(uuid,uuid[],text)',
        'AND public.gms_availability_rule_matches(r, s.service_date)',
        'AND public.gms_availability_rule_matches(r, s.service_date)' || E'\n       AND NOT public.gms_servant_has_specific_date_service_allowance(a.servant_id, s.service_date, s.location_id, s.service_name)',
        1
      ),
      (
        'public.admin_replace_generated_weekend_schedules(jsonb)',
        'AND public.gms_availability_rule_matches(r, st.service_date)',
        'AND public.gms_availability_rule_matches(r, st.service_date)' || E'\n     AND NOT public.gms_servant_has_specific_date_service_allowance(a.servant_id, st.service_date, st.location_id, st.service_name)',
        1
      ),
      (
        'public.admin_replace_weekend_schedules_atomic(jsonb)',
        'AND public.gms_availability_rule_matches(r, s.service_date)',
        'AND public.gms_availability_rule_matches(r, s.service_date)' || E'\n     AND NOT public.gms_servant_has_specific_date_service_allowance(a.servant_id, s.service_date, s.location_id, s.service_name)',
        1
      ),
      (
        'public.gms_guard_assignment_preferences()',
        'AND public.gms_availability_rule_matches(r, sc.service_date)',
        'AND public.gms_availability_rule_matches(r, sc.service_date)' || E'\n      AND NOT public.gms_servant_has_specific_date_service_allowance(NEW.servant_id, sc.service_date, sc.location_id, sc.service_name)',
        1
      )
    ) AS targets(signature, old_fragment, new_fragment, expected_count)
    WHERE targets.signature <> 'public.admin_replace_weekend_schedules_atomic(jsonb)'
       OR pg_catalog.to_regprocedure(targets.signature) IS NOT NULL
  LOOP
    v_definition := pg_catalog.pg_get_functiondef(v_target.signature::regprocedure);
    v_old := v_target.old_fragment;
    v_new := v_target.new_fragment;
    v_expected_count := v_target.expected_count;

    v_count := (
      pg_catalog.length(v_definition) -
      pg_catalog.length(pg_catalog.replace(v_definition, v_old, ''))
    ) / pg_catalog.length(v_old);

    IF v_count <> v_expected_count THEN
      RAISE EXCEPTION
        'Expected % recurring-availability checks in %, found %',
        v_expected_count, v_target.signature, v_count;
    END IF;

    v_definition := pg_catalog.replace(v_definition, v_old, v_new);
    EXECUTE v_definition;
  END LOOP;

  -- Cross-church block swaps move each servant into the other servant's
  -- complete service block. Evaluate recurring availability against every
  -- destination service so a specific-date exception cannot leak to another
  -- service or church on the same date.
  v_definition := pg_catalog.pg_get_functiondef(
    'public.admin_swap_same_day_assignments(uuid,uuid)'::regprocedure
  );

  v_old := $old$
  IF (
    NOT EXISTS (
      SELECT 1 FROM public.servant_availability av
      WHERE av.servant_id = v_second_servant_id
        AND av.service_date = v_service_date
        AND av.status = 'available'
    )
    AND EXISTS (
      SELECT 1 FROM public.servant_availability_rules r
      WHERE r.servant_id = v_second_servant_id
        AND r.status = 'unavailable'
        AND r.effective_from <= v_service_date
        AND (r.effective_until IS NULL OR r.effective_until >= v_service_date)
        AND public.gms_availability_rule_matches(r, v_service_date)
    )
  ) OR (
    NOT EXISTS (
      SELECT 1 FROM public.servant_availability av
      WHERE av.servant_id = v_first_servant_id
        AND av.service_date = v_service_date
        AND av.status = 'available'
    )
    AND EXISTS (
      SELECT 1 FROM public.servant_availability_rules r
      WHERE r.servant_id = v_first_servant_id
        AND r.status = 'unavailable'
        AND r.effective_from <= v_service_date
        AND (r.effective_until IS NULL OR r.effective_until >= v_service_date)
        AND public.gms_availability_rule_matches(r, v_service_date)
    )
  ) THEN
    RAISE EXCEPTION 'The swap is blocked by a recurring unavailability restriction on %', v_service_date;
  END IF;
$old$;

  v_new := $new$
  IF EXISTS (
    SELECT 1
    FROM public.assignments target_assignment
    JOIN public.schedules target_service ON target_service.id = target_assignment.schedule_id
    WHERE target_assignment.servant_id = v_first_servant_id
      AND target_service.service_date = v_service_date
      AND NOT EXISTS (
        SELECT 1 FROM public.servant_availability av
        WHERE av.servant_id = v_second_servant_id
          AND av.service_date = v_service_date
          AND av.status = 'available'
      )
      AND EXISTS (
        SELECT 1 FROM public.servant_availability_rules r
        WHERE r.servant_id = v_second_servant_id
          AND r.status = 'unavailable'
          AND r.effective_from <= v_service_date
          AND (r.effective_until IS NULL OR r.effective_until >= v_service_date)
          AND public.gms_availability_rule_matches(r, v_service_date)
      )
      AND NOT public.gms_servant_has_specific_date_service_allowance(
        v_second_servant_id, target_service.service_date,
        target_service.location_id, target_service.service_name
      )
  ) OR EXISTS (
    SELECT 1
    FROM public.assignments target_assignment
    JOIN public.schedules target_service ON target_service.id = target_assignment.schedule_id
    WHERE target_assignment.servant_id = v_second_servant_id
      AND target_service.service_date = v_service_date
      AND NOT EXISTS (
        SELECT 1 FROM public.servant_availability av
        WHERE av.servant_id = v_first_servant_id
          AND av.service_date = v_service_date
          AND av.status = 'available'
      )
      AND EXISTS (
        SELECT 1 FROM public.servant_availability_rules r
        WHERE r.servant_id = v_first_servant_id
          AND r.status = 'unavailable'
          AND r.effective_from <= v_service_date
          AND (r.effective_until IS NULL OR r.effective_until >= v_service_date)
          AND public.gms_availability_rule_matches(r, v_service_date)
      )
      AND NOT public.gms_servant_has_specific_date_service_allowance(
        v_first_servant_id, target_service.service_date,
        target_service.location_id, target_service.service_name
      )
  ) THEN
    RAISE EXCEPTION 'The swap is blocked by a recurring unavailability restriction on %', v_service_date;
  END IF;
$new$;

  v_count := (
    pg_catalog.length(v_definition) -
    pg_catalog.length(pg_catalog.replace(v_definition, v_old, ''))
  ) / pg_catalog.length(v_old);

  IF v_count <> 1 THEN
    RAISE EXCEPTION
      'Expected exactly one recurring-availability block in admin_swap_same_day_assignments, found %',
      v_count;
  END IF;

  v_definition := pg_catalog.replace(v_definition, v_old, v_new);
  EXECUTE v_definition;
END;
$specific_date_availability_overrides$;

COMMIT;
