-- Keep saved service allow-lists limited to active recurring templates.
-- Special and one-off schedule instances remain auto-assignable and do not
-- inherit restrictions configured for recurring template services.
BEGIN;

DO $service_eligibility_setter_patch$
DECLARE
  v_oid oid := pg_catalog.to_regprocedure(
    'gms_internal.admin_set_servant_location_role_service_eligibility(uuid,jsonb)'
  );
  v_definition text;
  v_old text;
  v_new text;
  v_count integer;
BEGIN
  IF v_oid IS NULL THEN
    RAISE EXCEPTION 'Private service eligibility setter is missing';
  END IF;
  v_definition := pg_catalog.pg_get_functiondef(v_oid);

  v_old := '  DELETE FROM public.servant_location_role_service_eligibility WHERE servant_id = p_servant_id;';
  v_new := '  IF EXISTS (
    SELECT 1
    FROM pg_catalog.jsonb_each(p_eligibility_by_location) AS l(location_key, roles)
    CROSS JOIN LATERAL pg_catalog.jsonb_each(l.roles) AS r(role_key, service_names)
    CROSS JOIN LATERAL pg_catalog.jsonb_array_elements_text(r.service_names) AS s(service_name)
    WHERE NOT EXISTS (
      SELECT 1
      FROM public.service_templates t
      WHERE t.location_id = l.location_key::uuid
        AND t.service_name = s.service_name
        AND t.active IS TRUE
    )
  ) THEN
    RAISE EXCEPTION ''Service eligibility may include only active recurring service templates'';
  END IF;

' || v_old;

  v_count := (
    pg_catalog.length(v_definition) -
    pg_catalog.length(pg_catalog.replace(v_definition, v_old, ''))
  ) / pg_catalog.length(v_old);
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'Service eligibility setter validation anchor changed';
  END IF;
  v_definition := pg_catalog.replace(v_definition, v_old, v_new);
  EXECUTE v_definition;
END;
$service_eligibility_setter_patch$;

DO $monthly_plan_special_service_patch$
DECLARE
  v_oid oid := pg_catalog.to_regprocedure(
    'gms_internal.admin_apply_monthly_schedule_plan(date,jsonb,jsonb,boolean)'
  );
  v_definition text;
  v_old text;
  v_new text;
  v_count integer;
BEGIN
  IF v_oid IS NULL THEN
    RAISE EXCEPTION 'Private monthly schedule plan RPC is missing';
  END IF;
  v_definition := pg_catalog.pg_get_functiondef(v_oid);

  v_old := '  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_monthly_final_assignments f
    JOIN public.servant_location_role_service_eligibility e
      ON e.servant_id = f.servant_id
     AND e.location_id = f.location_id
     AND e.role = f.role
    WHERE f.source = ''proposed''
      AND NOT f.service_eligibility_override
      AND NOT (f.service_name = ANY(e.allowed_service_names))
  ) THEN
    RAISE EXCEPTION ''A selected servant is not allowed to serve this role at this service'';
  END IF;';

  v_new := '  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_monthly_final_assignments f
    JOIN pg_temp.gms_monthly_expected_slots slot
      ON slot.service_date = f.service_date
     AND slot.location_id = f.location_id
     AND slot.service_name = f.service_name
    JOIN public.schedules s ON s.id = f.schedule_id
    JOIN public.servant_location_role_service_eligibility eligibility
      ON eligibility.servant_id = f.servant_id
     AND eligibility.location_id = f.location_id
     AND eligibility.role = f.role
    WHERE f.source = ''proposed''
      AND NOT f.service_eligibility_override
      AND slot.template_id IS NOT NULL
      AND s.is_special IS NOT TRUE
      AND NOT (f.service_name = ANY(eligibility.allowed_service_names))
  ) THEN
    RAISE EXCEPTION ''A selected servant is not allowed to serve this role at this service'';
  END IF;';

  v_count := (
    pg_catalog.length(v_definition) -
    pg_catalog.length(pg_catalog.replace(v_definition, v_old, ''))
  ) / pg_catalog.length(v_old);
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'Monthly special-service eligibility validation anchor changed';
  END IF;
  v_definition := pg_catalog.replace(v_definition, v_old, v_new);
  EXECUTE v_definition;
END;
$monthly_plan_special_service_patch$;

NOTIFY pgrst, 'reload schema';
COMMIT;
