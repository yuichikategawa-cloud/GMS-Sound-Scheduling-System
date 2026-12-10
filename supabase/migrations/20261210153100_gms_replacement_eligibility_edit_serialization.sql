-- Serialize preference and church-qualification edits with schedule eligibility checks.
-- Reuse the established per-servant availability lock namespace, preserving
-- the existing conflict-before-availability lock order for assignment writes.
BEGIN;

CREATE OR REPLACE FUNCTION gms_internal.lock_servant_eligibility_config_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_old_servant_id uuid;
  v_new_servant_id uuid;
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    v_old_servant_id := OLD.servant_id;
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    v_new_servant_id := NEW.servant_id;
  END IF;

  -- Share the established per-servant eligibility lock with assignment guards.
  PERFORM public.gms_lock_availability_servants(
    v_old_servant_id, v_new_servant_id
  );

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION gms_internal.lock_servant_eligibility_config_write()
  FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS gms_lock_serving_preferences_before_write
  ON public.servant_serving_preferences;
CREATE TRIGGER gms_lock_serving_preferences_before_write
BEFORE INSERT OR UPDATE OR DELETE ON public.servant_serving_preferences
FOR EACH ROW EXECUTE FUNCTION gms_internal.lock_servant_eligibility_config_write();

DROP TRIGGER IF EXISTS gms_lock_servant_location_roles_before_write
  ON public.servant_location_roles;
CREATE TRIGGER gms_lock_servant_location_roles_before_write
BEFORE INSERT OR UPDATE OR DELETE ON public.servant_location_roles
FOR EACH ROW EXECUTE FUNCTION gms_internal.lock_servant_eligibility_config_write();


DO $patch$
DECLARE
  v_definition text;
  v_anchor text := $anchor$  SELECT * INTO v_servant
    FROM public.servants
   WHERE id = p_servant_id
   FOR UPDATE;$anchor$;
  v_replacement text := $replacement$  IF p_execute THEN
    PERFORM public.gms_lock_availability_servants(p_servant_id, p_servant_id);
  END IF;

  SELECT * INTO v_servant
    FROM public.servants
   WHERE id = p_servant_id
   FOR UPDATE;$replacement$;
BEGIN
  SELECT pg_catalog.pg_get_functiondef('gms_internal.admin_delete_servant_record(uuid,boolean)'::regprocedure)
    INTO v_definition;

  IF (pg_catalog.length(v_definition) -
      pg_catalog.length(pg_catalog.replace(v_definition, v_anchor, '')))
      / pg_catalog.length(v_anchor) <> 1 THEN
    RAISE EXCEPTION 'Eligibility serialization anchor missing or ambiguous in gms_internal.admin_delete_servant_record(uuid,boolean)';
  END IF;

  v_definition := pg_catalog.replace(v_definition, v_anchor, v_replacement);
  EXECUTE v_definition;
END;
$patch$;

$patch$;

DO $patch$
DECLARE
  v_definition text;
  v_decl_anchor text := $decl_anchor$  v_lock record;$decl_anchor$;
  v_decl_replacement text := $decl_replacement$  v_lock record;
  v_source_servant_id uuid;$decl_replacement$;
  v_row_anchor text := $row_anchor$  PERFORM s.id
  FROM public.servants s
  WHERE s.id = p_servant_id OR s.auth_user_id = p_user_id
  ORDER BY s.id
  FOR UPDATE OF s;$row_anchor$;
  v_row_replacement text := $row_replacement$  SELECT s.id
    INTO v_source_servant_id
  FROM public.servants s
  WHERE s.auth_user_id = p_user_id;

  -- Acquire configuration locks before servant row locks so this RPC follows
  -- the same ordering as monthly schedule planning and replacement approval.
  PERFORM public.gms_lock_availability_servants(
    v_source_servant_id, p_servant_id
  );

  PERFORM s.id
  FROM public.servants s
  WHERE s.id = p_servant_id OR s.auth_user_id = p_user_id
  ORDER BY s.id
  FOR UPDATE OF s;$row_replacement$;
  v_source_anchor text := $source_anchor$  SELECT *
    INTO v_source
  FROM public.servants
  WHERE auth_user_id = p_user_id;$source_anchor$;
  v_source_replacement text := $source_replacement$  SELECT *
    INTO v_source
  FROM public.servants
  WHERE auth_user_id = p_user_id;

  IF v_source.id IS DISTINCT FROM v_source_servant_id THEN
    RAISE EXCEPTION 'The linked servant row changed while preparing account linking. Refresh and retry'
      USING ERRCODE = '40001';
  END IF;$source_replacement$;
BEGIN
  SELECT pg_catalog.pg_get_functiondef('gms_internal.admin_link_servant_account(uuid,uuid,text)'::regprocedure)
    INTO v_definition;

  IF (pg_catalog.length(v_definition) -
      pg_catalog.length(pg_catalog.replace(v_definition, v_decl_anchor, '')))
      / pg_catalog.length(v_decl_anchor) <> 1
     OR (pg_catalog.length(v_definition) -
      pg_catalog.length(pg_catalog.replace(v_definition, v_row_anchor, '')))
      / pg_catalog.length(v_row_anchor) <> 1
     OR (pg_catalog.length(v_definition) -
      pg_catalog.length(pg_catalog.replace(v_definition, v_source_anchor, '')))
      / pg_catalog.length(v_source_anchor) <> 1 THEN
    RAISE EXCEPTION 'Eligibility serialization anchors missing or ambiguous in admin_link_servant_account';
  END IF;

  v_definition := pg_catalog.replace(v_definition, v_decl_anchor, v_decl_replacement);
  v_definition := pg_catalog.replace(v_definition, v_row_anchor, v_row_replacement);
  v_definition := pg_catalog.replace(v_definition, v_source_anchor, v_source_replacement);
  EXECUTE v_definition;
END;
$patch$;

$patch$;

DO $patch$
DECLARE
  v_definition text;
  v_decl_anchor text := $decl_anchor$  v_future_preferences jsonb := '[]'::jsonb;$decl_anchor$;
  v_decl_replacement text := $decl_replacement$  v_future_preferences jsonb := '[]'::jsonb;
  v_lock_key bigint;
  v_assignment_dates date[];
  v_rechecked_dates date[];$decl_replacement$;
  v_row_anchor text := $row_anchor$  PERFORM s.id
    FROM public.servants s
   WHERE s.id IN (p_keep_servant_id, p_duplicate_servant_id)
   ORDER BY s.id
   FOR UPDATE;$row_anchor$;
  v_row_replacement text := $row_replacement$  IF p_execute THEN
    -- Capture affected assignment dates, then acquire every conflict key in
    -- global order before the shared availability locks. Recheck the scope
    -- before taking servant row locks or changing the roster records.
    SELECT COALESCE(
      pg_catalog.array_agg(DISTINCT s.service_date ORDER BY s.service_date),
      ARRAY[]::date[]
    )
    INTO v_assignment_dates
    FROM public.assignments a
    JOIN public.schedules s ON s.id = a.schedule_id
    WHERE a.servant_id IN (p_keep_servant_id, p_duplicate_servant_id);

    FOR v_lock_key IN
      SELECT DISTINCT
        pg_catalog.hashtextextended(
          roster.servant_id::text || ':' ||
          pg_catalog.to_char(dates.service_date, 'YYYYMMDD'),
          6172026
        ) AS lock_key
      FROM (VALUES (p_keep_servant_id), (p_duplicate_servant_id))
        AS roster(servant_id)
      CROSS JOIN pg_catalog.unnest(v_assignment_dates) AS dates(service_date)
      ORDER BY lock_key
    LOOP
      PERFORM pg_catalog.pg_advisory_xact_lock(v_lock_key);
    END LOOP;

    PERFORM public.gms_lock_availability_servants(
      p_keep_servant_id, p_duplicate_servant_id
    );

    SELECT COALESCE(
      pg_catalog.array_agg(DISTINCT s.service_date ORDER BY s.service_date),
      ARRAY[]::date[]
    )
    INTO v_rechecked_dates
    FROM public.assignments a
    JOIN public.schedules s ON s.id = a.schedule_id
    WHERE a.servant_id IN (p_keep_servant_id, p_duplicate_servant_id);

    IF v_rechecked_dates IS DISTINCT FROM v_assignment_dates THEN
      RAISE EXCEPTION 'Servant assignments changed while preparing merge. Refresh and retry'
        USING ERRCODE = '40001';
    END IF;
  END IF;

  PERFORM s.id
    FROM public.servants s
   WHERE s.id IN (p_keep_servant_id, p_duplicate_servant_id)
   ORDER BY s.id
   FOR UPDATE;$row_replacement$;
BEGIN
  SELECT pg_catalog.pg_get_functiondef(
    'gms_internal.admin_merge_servant_records(uuid,uuid,boolean,jsonb,boolean)'::regprocedure
  ) INTO v_definition;

  IF (pg_catalog.length(v_definition) -
      pg_catalog.length(pg_catalog.replace(v_definition, v_decl_anchor, '')))
      / pg_catalog.length(v_decl_anchor) <> 1
     OR (pg_catalog.length(v_definition) -
      pg_catalog.length(pg_catalog.replace(v_definition, v_row_anchor, '')))
      / pg_catalog.length(v_row_anchor) <> 1 THEN
    RAISE EXCEPTION 'Eligibility serialization anchors missing or ambiguous in admin_merge_servant_records';
  END IF;

  v_definition := pg_catalog.replace(v_definition, v_decl_anchor, v_decl_replacement);
  v_definition := pg_catalog.replace(v_definition, v_row_anchor, v_row_replacement);
  EXECUTE v_definition;
END;
$patch$;

$patch$;

DO $patch$
DECLARE
  v_definition text;
  v_anchor text := $anchor$  DELETE FROM public.servant_location_roles
  WHERE servant_id = p_servant_id;$anchor$;
  v_replacement text := $replacement$  PERFORM public.gms_lock_availability_servants(NULL, p_servant_id);

  DELETE FROM public.servant_location_roles
  WHERE servant_id = p_servant_id;$replacement$;
BEGIN
  SELECT pg_catalog.pg_get_functiondef('gms_internal.admin_set_servant_location_roles(uuid,jsonb)'::regprocedure)
    INTO v_definition;

  IF (pg_catalog.length(v_definition) -
      pg_catalog.length(pg_catalog.replace(v_definition, v_anchor, '')))
      / pg_catalog.length(v_anchor) <> 1 THEN
    RAISE EXCEPTION 'Eligibility serialization anchor missing or ambiguous in gms_internal.admin_set_servant_location_roles(uuid,jsonb)';
  END IF;

  v_definition := pg_catalog.replace(v_definition, v_anchor, v_replacement);
  EXECUTE v_definition;
END;
$patch$;

DO $patch$
DECLARE
  v_definition text;
  v_decl_anchor text := $decl_anchor$  v_lock record;$decl_anchor$;
  v_decl_replacement text := $decl_replacement$  v_conflict_lock_key bigint;
  v_availability_lock_key integer;$decl_replacement$;
  v_lock_anchor text := $lock_anchor$  -- Serialize conflict and availability writes using the same advisory-lock
  -- namespaces as existing GMS assignment and availability triggers.
  FOR v_lock IN
    SELECT DISTINCT scope.servant_id, scope.service_date
    FROM (
      SELECT a.servant_id, a.service_date
      FROM pg_temp.gms_monthly_expected_assignments a
      UNION
      SELECT p.servant_id, p.service_date
      FROM pg_temp.gms_monthly_plan p
    ) AS scope
    ORDER BY scope.servant_id, scope.service_date
  LOOP
    PERFORM public.gms_lock_assignment_conflict_keys(
      NULL, NULL, v_lock.servant_id, v_lock.service_date
    );
  END LOOP;

  FOR v_lock IN
    SELECT DISTINCT scope.servant_id
    FROM (
      SELECT a.servant_id FROM pg_temp.gms_monthly_expected_assignments a
      UNION
      SELECT p.servant_id FROM pg_temp.gms_monthly_plan p
    ) AS scope
    ORDER BY scope.servant_id
  LOOP
    PERFORM public.gms_lock_availability_servants(NULL, v_lock.servant_id);
  END LOOP;$lock_anchor$;
  v_lock_replacement text := $lock_replacement$  -- Acquire every conflict key across the complete plan in one global order.
  -- This matches the lock ordering used by assignment-update triggers and avoids
  -- deadlocks against a concurrent multi-servant operation.
  FOR v_conflict_lock_key IN
    SELECT DISTINCT pg_catalog.hashtextextended(
      scope.servant_id::text || ':' ||
      pg_catalog.to_char(scope.service_date, 'YYYYMMDD'),
      6172026
    ) AS lock_key
    FROM (
      SELECT a.servant_id, a.service_date
      FROM pg_temp.gms_monthly_expected_assignments a
      UNION
      SELECT p.servant_id, p.service_date
      FROM pg_temp.gms_monthly_plan p
    ) AS scope
    WHERE scope.servant_id IS NOT NULL
      AND scope.service_date IS NOT NULL
    ORDER BY lock_key
  LOOP
    PERFORM pg_catalog.pg_advisory_xact_lock(v_conflict_lock_key);
  END LOOP;

  -- Then acquire every per-servant availability key in hash order, exactly
  -- matching gms_lock_availability_servants for a multi-servant scope.
  FOR v_availability_lock_key IN
    SELECT DISTINCT pg_catalog.hashtext(scope.servant_id::text) AS lock_key
    FROM (
      SELECT a.servant_id FROM pg_temp.gms_monthly_expected_assignments a
      UNION
      SELECT p.servant_id FROM pg_temp.gms_monthly_plan p
    ) AS scope
    WHERE scope.servant_id IS NOT NULL
    ORDER BY lock_key
  LOOP
    PERFORM pg_catalog.pg_advisory_xact_lock(6172027, v_availability_lock_key);
  END LOOP;$lock_replacement$;
  v_table_anchor text := $table_anchor$  -- Preference rows have no servant-scoped write trigger/advisory lock.
  -- A short SHARE table lock prevents a concurrent allow-list change from
  -- slipping between final preference validation and assignment insertion.
  LOCK TABLE public.servant_serving_preferences IN SHARE MODE;$table_anchor$;
  v_table_replacement text := $table_replacement$  -- Preference and church-qualification writes take these same per-servant
  -- availability locks through row-level triggers. Avoid a table-wide SHARE
  -- lock here so configuration writes never form a table/advisory lock cycle.$table_replacement$;
BEGIN
  SELECT pg_catalog.pg_get_functiondef('gms_internal.admin_apply_monthly_schedule_plan(date,jsonb,jsonb,boolean)'::regprocedure)
    INTO v_definition;

  IF (pg_catalog.length(v_definition) -
      pg_catalog.length(pg_catalog.replace(v_definition, v_decl_anchor, '')))
      / pg_catalog.length(v_decl_anchor) <> 1
     OR (pg_catalog.length(v_definition) -
      pg_catalog.length(pg_catalog.replace(v_definition, v_lock_anchor, '')))
      / pg_catalog.length(v_lock_anchor) <> 1
     OR (pg_catalog.length(v_definition) -
      pg_catalog.length(pg_catalog.replace(v_definition, v_table_anchor, '')))
      / pg_catalog.length(v_table_anchor) <> 1 THEN
    RAISE EXCEPTION 'Eligibility serialization anchors missing or ambiguous in admin_apply_monthly_schedule_plan';
  END IF;

  v_definition := pg_catalog.replace(v_definition, v_decl_anchor, v_decl_replacement);
  v_definition := pg_catalog.replace(v_definition, v_lock_anchor, v_lock_replacement);
  v_definition := pg_catalog.replace(v_definition, v_table_anchor, v_table_replacement);
  EXECUTE v_definition;
END;
$patch$;

DO $patch$
DECLARE
  v_definition text;
  v_decl_anchor text := $decl_anchor$  v_location_id uuid;$decl_anchor$;
  v_decl_replacement text := $decl_replacement$  v_location_id uuid;
  v_servant_active boolean;$decl_replacement$;
  v_anchor text := $anchor$BEGIN
  SELECT s.location_id$anchor$;
  v_replacement text := $replacement$BEGIN
  -- The cross-location and overlap guards have already acquired conflict locks.
  -- Serialize church-role reads with role-matrix edits for this servant.
  PERFORM public.gms_lock_availability_servants(NULL, NEW.servant_id);

  SELECT sv.active
    INTO v_servant_active
  FROM public.servants sv
  WHERE sv.id = NEW.servant_id
  FOR SHARE;

  IF v_servant_active IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Inactive servants cannot receive assignments';
  END IF;

  SELECT s.location_id$replacement$;
BEGIN
  SELECT pg_catalog.pg_get_functiondef('public.gms_enforce_servant_location_role()'::regprocedure)
    INTO v_definition;

  IF (pg_catalog.length(v_definition) -
      pg_catalog.length(pg_catalog.replace(v_definition, v_decl_anchor, '')))
      / pg_catalog.length(v_decl_anchor) <> 1
     OR (pg_catalog.length(v_definition) -
      pg_catalog.length(pg_catalog.replace(v_definition, v_anchor, '')))
      / pg_catalog.length(v_anchor) <> 1 THEN
    RAISE EXCEPTION 'Eligibility serialization anchors missing or ambiguous in public.gms_enforce_servant_location_role';
  END IF;

  v_definition := pg_catalog.replace(v_definition, v_decl_anchor, v_decl_replacement);
  v_definition := pg_catalog.replace(v_definition, v_anchor, v_replacement);
  EXECUTE v_definition;
END;
$patch$;
  v_replacement text := $replacement$BEGIN
  -- The cross-location and overlap guards have already acquired conflict locks.
  -- Serialize church-role reads with role-matrix edits for this servant.
  PERFORM public.gms_lock_availability_servants(NULL, NEW.servant_id);

  SELECT s.location_id$replacement$;
BEGIN
  SELECT pg_catalog.pg_get_functiondef('public.gms_enforce_servant_location_role()'::regprocedure)
    INTO v_definition;

  IF (pg_catalog.length(v_definition) -
      pg_catalog.length(pg_catalog.replace(v_definition, v_anchor, '')))
      / pg_catalog.length(v_anchor) <> 1 THEN
    RAISE EXCEPTION 'Eligibility serialization anchor missing or ambiguous in public.gms_enforce_servant_location_role()';
  END IF;

  v_definition := pg_catalog.replace(v_definition, v_anchor, v_replacement);
  EXECUTE v_definition;
END;
$patch$;

NOTIFY pgrst, 'reload schema';
COMMIT;
