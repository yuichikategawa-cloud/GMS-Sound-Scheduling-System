-- Exact service allow-lists scoped by servant, church and sound role.
-- Missing role rows mean unrestricted; an explicit empty array means none.
BEGIN;

CREATE TABLE IF NOT EXISTS public.servant_location_role_service_eligibility (
  servant_id uuid NOT NULL REFERENCES public.servants(id) ON DELETE CASCADE,
  location_id uuid NOT NULL REFERENCES public.locations(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('FOH', 'Monitor', 'Assistant')),
  allowed_service_names text[] NOT NULL DEFAULT ARRAY[]::text[],
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (servant_id, location_id, role),
  CHECK (array_position(allowed_service_names, NULL) IS NULL)
);
CREATE INDEX IF NOT EXISTS servant_location_role_service_eligibility_lookup_idx
  ON public.servant_location_role_service_eligibility (location_id, role, servant_id);

ALTER TABLE public.servant_location_role_service_eligibility ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS servant_location_role_service_eligibility_authenticated_read
  ON public.servant_location_role_service_eligibility;
CREATE POLICY servant_location_role_service_eligibility_authenticated_read
  ON public.servant_location_role_service_eligibility
  FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
REVOKE ALL ON public.servant_location_role_service_eligibility
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.servant_location_role_service_eligibility TO authenticated;

CREATE OR REPLACE FUNCTION gms_internal.admin_set_servant_location_role_service_eligibility(
  p_servant_id uuid, p_eligibility_by_location jsonb
)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_location_count integer;
  v_rule_count integer;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can update service-specific servant eligibility';
  END IF;

  -- Use the same table-before-servant lock order as monthly plan application:
  -- this serializes eligibility edits without a table/servant-row deadlock.
  LOCK TABLE public.servant_location_role_service_eligibility IN ROW EXCLUSIVE MODE;

  IF p_servant_id IS NULL THEN RAISE EXCEPTION 'A servant must be selected'; END IF;
  PERFORM 1 FROM public.servants WHERE id = p_servant_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'The selected servant does not exist'; END IF;
  IF p_eligibility_by_location IS NULL
     OR pg_catalog.jsonb_typeof(p_eligibility_by_location) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Service eligibility must be a location-to-role object';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM pg_catalog.jsonb_each(p_eligibility_by_location) AS l(location_key, roles)
    WHERE l.location_key !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       OR pg_catalog.jsonb_typeof(l.roles) IS DISTINCT FROM 'object'
       OR NOT EXISTS (SELECT 1 FROM public.locations WHERE id = l.location_key::uuid)
  ) THEN RAISE EXCEPTION 'Service eligibility contains an invalid church or role map'; END IF;
  SELECT pg_catalog.count(*) INTO v_location_count
  FROM pg_catalog.jsonb_each(p_eligibility_by_location);
  IF v_location_count <> (SELECT pg_catalog.count(*) FROM public.locations)
     OR EXISTS (SELECT 1 FROM public.locations l WHERE NOT (p_eligibility_by_location ? l.id::text)) THEN
    RAISE EXCEPTION 'Service eligibility must include exactly the current church locations';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM pg_catalog.jsonb_each(p_eligibility_by_location) AS l(location_key, roles)
    CROSS JOIN LATERAL pg_catalog.jsonb_each(l.roles) AS r(role_key, service_names)
    WHERE r.role_key NOT IN ('FOH', 'Monitor', 'Assistant')
       OR pg_catalog.jsonb_typeof(r.service_names) IS DISTINCT FROM 'array'
       OR EXISTS (
         SELECT 1 FROM pg_catalog.jsonb_array_elements(r.service_names) AS s(value)
         WHERE pg_catalog.jsonb_typeof(s.value) IS DISTINCT FROM 'string'
            OR pg_catalog.btrim(s.value #>> '{}') = ''
            OR pg_catalog.btrim(s.value #>> '{}') <> s.value #>> '{}'
       )
       OR (SELECT pg_catalog.count(*) FROM pg_catalog.jsonb_array_elements_text(r.service_names) s(name))
          <> (SELECT pg_catalog.count(DISTINCT s.name) FROM pg_catalog.jsonb_array_elements_text(r.service_names) s(name))
  ) THEN RAISE EXCEPTION 'Service eligibility contains an invalid role, blank service or duplicate service name'; END IF;

  DELETE FROM public.servant_location_role_service_eligibility WHERE servant_id = p_servant_id;
  INSERT INTO public.servant_location_role_service_eligibility (
    servant_id, location_id, role, allowed_service_names, updated_at
  )
  SELECT p_servant_id, l.location_key::uuid, r.role_key,
    ARRAY(SELECT s.service_name FROM pg_catalog.jsonb_array_elements_text(r.service_names) s(service_name) ORDER BY s.service_name),
    pg_catalog.now()
  FROM pg_catalog.jsonb_each(p_eligibility_by_location) AS l(location_key, roles)
  CROSS JOIN LATERAL pg_catalog.jsonb_each(l.roles) AS r(role_key, service_names);
  GET DIAGNOSTICS v_rule_count = ROW_COUNT;
  RETURN pg_catalog.jsonb_build_object('servant_id', p_servant_id, 'location_count', v_location_count, 'service_role_rules', v_rule_count);
END;
$function$;
REVOKE ALL ON FUNCTION gms_internal.admin_set_servant_location_role_service_eligibility(uuid,jsonb)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION gms_internal.admin_set_servant_location_role_service_eligibility(uuid,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_set_servant_location_role_service_eligibility(
  p_servant_id uuid, p_eligibility_by_location jsonb
)
RETURNS jsonb LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path TO pg_catalog
AS $wrapper$ SELECT gms_internal.admin_set_servant_location_role_service_eligibility($1,$2) $wrapper$;
REVOKE ALL ON FUNCTION public.admin_set_servant_location_role_service_eligibility(uuid,jsonb)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_set_servant_location_role_service_eligibility(uuid,jsonb) TO authenticated;

-- Patch, rather than replace, the current private monthly-plan function.
-- Every expected anchor must be present exactly once, otherwise roll back.
DO $monthly_plan_patch$
DECLARE
  v_oid oid := pg_catalog.to_regprocedure('gms_internal.admin_apply_monthly_schedule_plan(date,jsonb,jsonb,boolean)');
  v_definition text;
  v_old text;
  v_new text;
  v_count integer;
BEGIN
  IF v_oid IS NULL THEN RAISE EXCEPTION 'Private monthly schedule plan RPC is missing'; END IF;
  v_definition := pg_catalog.pg_get_functiondef(v_oid);

  v_old := 'CREATE TEMPORARY TABLE pg_temp.gms_monthly_plan (
    service_date date NOT NULL,
    location_id uuid NOT NULL,
    service_name text NOT NULL,
    role text NOT NULL,
    servant_id uuid NOT NULL,
    PRIMARY KEY (service_date, location_id, service_name, role)
  ) ON COMMIT DROP;';
  v_new := 'CREATE TEMPORARY TABLE pg_temp.gms_monthly_plan (
    service_date date NOT NULL,
    location_id uuid NOT NULL,
    service_name text NOT NULL,
    role text NOT NULL,
    servant_id uuid NOT NULL,
    service_eligibility_override boolean NOT NULL DEFAULT false,
    PRIMARY KEY (service_date, location_id, service_name, role)
  ) ON COMMIT DROP;';
  v_count := (pg_catalog.length(v_definition)-pg_catalog.length(pg_catalog.replace(v_definition,v_old,'')))/pg_catalog.length(v_old);
  IF v_count <> 1 THEN RAISE EXCEPTION 'Monthly plan staging table definition changed'; END IF;
  v_definition := pg_catalog.replace(v_definition,v_old,v_new);

  v_old := 'CREATE TEMPORARY TABLE pg_temp.gms_monthly_final_assignments (
    schedule_id uuid NOT NULL,
    service_date date NOT NULL,
    location_id uuid NOT NULL,
    service_name text NOT NULL,
    start_time time NOT NULL,
    end_time time NOT NULL,
    role text NOT NULL,
    servant_id uuid NOT NULL,
    source text NOT NULL
  ) ON COMMIT DROP;';
  v_new := 'CREATE TEMPORARY TABLE pg_temp.gms_monthly_final_assignments (
    schedule_id uuid NOT NULL,
    service_date date NOT NULL,
    location_id uuid NOT NULL,
    service_name text NOT NULL,
    start_time time NOT NULL,
    end_time time NOT NULL,
    role text NOT NULL,
    servant_id uuid NOT NULL,
    source text NOT NULL,
    service_eligibility_override boolean NOT NULL DEFAULT false
  ) ON COMMIT DROP;';
  v_count := (pg_catalog.length(v_definition)-pg_catalog.length(pg_catalog.replace(v_definition,v_old,'')))/pg_catalog.length(v_old);
  IF v_count <> 1 THEN RAISE EXCEPTION 'Monthly final assignment table definition changed'; END IF;
  v_definition := pg_catalog.replace(v_definition,v_old,v_new);

  v_old := 'INSERT INTO pg_temp.gms_monthly_plan(
    service_date, location_id, service_name, role, servant_id
  )
  SELECT
    item.service_date,
    item.location_id,
    pg_catalog.btrim(item.service_name),
    item.role,
    item.servant_id
  FROM pg_catalog.jsonb_to_recordset(p_plan) AS item(
    service_date date,
    location_id uuid,
    service_name text,
    role text,
    servant_id uuid
  );';
  v_new := 'INSERT INTO pg_temp.gms_monthly_plan(
    service_date, location_id, service_name, role, servant_id, service_eligibility_override
  )
  SELECT item.service_date, item.location_id, pg_catalog.btrim(item.service_name), item.role,
    item.servant_id, COALESCE(item.service_eligibility_override, false)
  FROM pg_catalog.jsonb_to_recordset(p_plan) AS item(
    service_date date, location_id uuid, service_name text, role text, servant_id uuid,
    service_eligibility_override boolean
  );';
  v_count := (pg_catalog.length(v_definition)-pg_catalog.length(pg_catalog.replace(v_definition,v_old,'')))/pg_catalog.length(v_old);
  IF v_count <> 1 THEN RAISE EXCEPTION 'Monthly plan JSON parser changed'; END IF;
  v_definition := pg_catalog.replace(v_definition,v_old,v_new);

  v_old := 'INSERT INTO pg_temp.gms_monthly_final_assignments(
    schedule_id, service_date, location_id, service_name,
    start_time, end_time, role, servant_id, source
  )
  SELECT
    e.schedule_id, e.service_date, e.location_id, e.service_name,
    e.start_time, e.end_time, a.role, a.servant_id, ''existing''
  FROM pg_temp.gms_monthly_expected_assignments a';
  v_new := 'INSERT INTO pg_temp.gms_monthly_final_assignments(
    schedule_id, service_date, location_id, service_name,
    start_time, end_time, role, servant_id, source, service_eligibility_override
  )
  SELECT e.schedule_id, e.service_date, e.location_id, e.service_name,
    e.start_time, e.end_time, a.role, a.servant_id, ''existing'', false
  FROM pg_temp.gms_monthly_expected_assignments a';
  v_count := (pg_catalog.length(v_definition)-pg_catalog.length(pg_catalog.replace(v_definition,v_old,'')))/pg_catalog.length(v_old);
  IF v_count <> 1 THEN RAISE EXCEPTION 'Monthly existing assignment projection changed'; END IF;
  v_definition := pg_catalog.replace(v_definition,v_old,v_new);

  v_old := 'INSERT INTO pg_temp.gms_monthly_final_assignments(
    schedule_id, service_date, location_id, service_name,
    start_time, end_time, role, servant_id, source
  )
  SELECT
    e.schedule_id, e.service_date, e.location_id, e.service_name,
    e.start_time, e.end_time, p.role, p.servant_id, ''proposed''
  FROM pg_temp.gms_monthly_plan p';
  v_new := 'INSERT INTO pg_temp.gms_monthly_final_assignments(
    schedule_id, service_date, location_id, service_name,
    start_time, end_time, role, servant_id, source, service_eligibility_override
  )
  SELECT e.schedule_id, e.service_date, e.location_id, e.service_name,
    e.start_time, e.end_time, p.role, p.servant_id, ''proposed'', p.service_eligibility_override
  FROM pg_temp.gms_monthly_plan p';
  v_count := (pg_catalog.length(v_definition)-pg_catalog.length(pg_catalog.replace(v_definition,v_old,'')))/pg_catalog.length(v_old);
  IF v_count <> 1 THEN RAISE EXCEPTION 'Monthly proposed assignment projection changed'; END IF;
  v_definition := pg_catalog.replace(v_definition,v_old,v_new);

  -- Both the canonical branch and Staging may have different preference-lock
  -- implementations. The servant-row share lock is the stable common point:
  -- acquire the eligibility table lock immediately before it, preserving the
  -- table-before-servant order used by the admin eligibility RPC.
  v_old := '  -- Share-lock servant rows so a concurrent deactivation cannot pass the
  -- final eligibility check while this transaction is applying the plan.
  PERFORM s.id
  FROM public.servants s
  WHERE s.id IN (
    SELECT a.servant_id FROM pg_temp.gms_monthly_expected_assignments a
    UNION
    SELECT p.servant_id FROM pg_temp.gms_monthly_plan p
  )
  ORDER BY s.id
  FOR SHARE OF s;';
  v_new := '  LOCK TABLE public.servant_location_role_service_eligibility IN SHARE MODE;

' || v_old;
  v_count := (pg_catalog.length(v_definition)-pg_catalog.length(pg_catalog.replace(v_definition,v_old,'')))/pg_catalog.length(v_old);
  IF v_count <> 1 THEN RAISE EXCEPTION 'Monthly eligibility servant-lock anchor changed'; END IF;
  v_definition := pg_catalog.replace(v_definition,v_old,v_new);

  v_old := '  IF EXISTS (
    SELECT 1
    FROM pg_temp.gms_monthly_final_assignments f
    WHERE NOT public.gms_servant_matches_preferences(
      f.servant_id, f.service_date, f.location_id,
      f.service_name, f.start_time, f.end_time
    )
  ) THEN
    RAISE EXCEPTION ''A selected servant does not match their serving eligibility rules'';
  END IF;';
  v_new := v_old || E'\n\n  IF EXISTS (\n    SELECT 1\n    FROM pg_temp.gms_monthly_final_assignments f\n    JOIN public.servant_location_role_service_eligibility e\n      ON e.servant_id = f.servant_id\n     AND e.location_id = f.location_id\n     AND e.role = f.role\n    WHERE f.source = ''proposed''\n      AND NOT f.service_eligibility_override\n      AND NOT (f.service_name = ANY(e.allowed_service_names))\n  ) THEN\n    RAISE EXCEPTION ''A selected servant is not allowed to serve this role at this service'';\n  END IF;';
  v_count := (pg_catalog.length(v_definition)-pg_catalog.length(pg_catalog.replace(v_definition,v_old,'')))/pg_catalog.length(v_old);
  IF v_count <> 1 THEN RAISE EXCEPTION 'Monthly serving-preference validation point changed'; END IF;
  v_definition := pg_catalog.replace(v_definition,v_old,v_new);

  EXECUTE v_definition;
END;
$monthly_plan_patch$;

NOTIFY pgrst, 'reload schema';
COMMIT;
