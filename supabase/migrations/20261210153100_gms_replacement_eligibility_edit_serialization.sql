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
  v_anchor text := $anchor$  IF v_servant.active IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'Servant must be inactive before deletion';
  END IF;

$anchor$;
  v_replacement text := $replacement$  IF v_servant.active IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'Servant must be inactive before deletion';
  END IF;

  IF p_execute THEN
    PERFORM public.gms_lock_availability_servants(p_servant_id, p_servant_id);
  END IF;

$replacement$;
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

DO $patch$
DECLARE
  v_definition text;
  v_anchor text := $anchor$  IF FOUND AND v_source.id <> p_servant_id THEN
$anchor$;
  v_replacement text := $replacement$  IF FOUND AND v_source.id <> p_servant_id THEN
    -- Serialize account linking with replacement approval and assignment checks.
    PERFORM public.gms_lock_availability_servants(v_source.id, p_servant_id);

$replacement$;
BEGIN
  SELECT pg_catalog.pg_get_functiondef('gms_internal.admin_link_servant_account(uuid,uuid,text)'::regprocedure)
    INTO v_definition;

  IF (pg_catalog.length(v_definition) -
      pg_catalog.length(pg_catalog.replace(v_definition, v_anchor, '')))
      / pg_catalog.length(v_anchor) <> 1 THEN
    RAISE EXCEPTION 'Eligibility serialization anchor missing or ambiguous in gms_internal.admin_link_servant_account(uuid,uuid,text)';
  END IF;

  v_definition := pg_catalog.replace(v_definition, v_anchor, v_replacement);
  EXECUTE v_definition;
END;
$patch$;

DO $patch$
DECLARE
  v_definition text;
  v_decl_anchor text := $decl_anchor$  v_future_preferences jsonb := '[]'::jsonb;$decl_anchor$;
  v_decl_replacement text := $decl_replacement$  v_future_preferences jsonb := '[]'::jsonb;
  v_lock_key bigint;$decl_replacement$;
  v_body_anchor text := $body_anchor$  IF lower(btrim(v_keep.full_name)) <> lower(btrim(v_duplicate.full_name)) THEN
    RAISE EXCEPTION 'Servant names do not match. Verify identity before merging';
  END IF;

$body_anchor$;
  v_body_replacement text := $body_replacement$  IF lower(btrim(v_keep.full_name)) <> lower(btrim(v_duplicate.full_name)) THEN
    RAISE EXCEPTION 'Servant names do not match. Verify identity before merging';
  END IF;

  IF p_execute THEN
    -- Acquire every conflict key for both records in one global order before
    -- availability/eligibility locks. The merge later moves the duplicate's
    -- assignments, so both source and destination date keys must already be held.
    FOR v_lock_key IN
      SELECT DISTINCT
        pg_catalog.hashtextextended(
          scope.servant_id::text || ':' ||
          pg_catalog.to_char(scope.service_date, 'YYYYMMDD'),
          6172026
        ) AS lock_key
      FROM (
        SELECT roster.servant_id, date_scope.service_date
        FROM (VALUES (p_keep_servant_id), (p_duplicate_servant_id))
          AS roster(servant_id)
        CROSS JOIN (
          SELECT DISTINCT s.service_date
          FROM public.assignments a
          JOIN public.schedules s ON s.id = a.schedule_id
          WHERE a.servant_id IN (p_keep_servant_id, p_duplicate_servant_id)
        ) AS date_scope
      ) AS scope
      ORDER BY lock_key
    LOOP
      PERFORM pg_catalog.pg_advisory_xact_lock(v_lock_key);
    END LOOP;

    PERFORM public.gms_lock_availability_servants(
      p_keep_servant_id, p_duplicate_servant_id
    );
  END IF;

$body_replacement$;
BEGIN
  SELECT pg_catalog.pg_get_functiondef(
    'gms_internal.admin_merge_servant_records(uuid,uuid,boolean,jsonb,boolean)'::regprocedure
  ) INTO v_definition;

  IF (pg_catalog.length(v_definition) -
      pg_catalog.length(pg_catalog.replace(v_definition, v_decl_anchor, '')))
      / pg_catalog.length(v_decl_anchor) <> 1
     OR (pg_catalog.length(v_definition) -
      pg_catalog.length(pg_catalog.replace(v_definition, v_body_anchor, '')))
      / pg_catalog.length(v_body_anchor) <> 1 THEN
    RAISE EXCEPTION 'Eligibility serialization anchor missing or ambiguous in admin_merge_servant_records';
  END IF;

  v_definition := pg_catalog.replace(v_definition, v_decl_anchor, v_decl_replacement);
  v_definition := pg_catalog.replace(v_definition, v_body_anchor, v_body_replacement);
  EXECUTE v_definition;
END;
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
  v_anchor text := $anchor$BEGIN
  SELECT s.location_id$anchor$;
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
