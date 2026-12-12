-- Serialize scheduling and eligibility mutations behind one transaction mutex.
--
-- The previous per-servant lock protocol could deadlock because several writers
-- locked schedule/assignment/request rows before taking advisory locks, while
-- other writers took advisory locks first. A transaction-wide mutex is acquired
-- before row locks by each RPC entry point and by BEFORE STATEMENT triggers for
-- direct table writes. This intentionally trades write concurrency for a
-- deterministic lock order and correct cross-table eligibility revalidation.
--
-- Keep this migration unapplied until the lock protocol and its operational
-- impact have been explicitly reviewed and approved.

BEGIN;

CREATE OR REPLACE FUNCTION gms_internal.acquire_scheduling_write_mutex()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $function$
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(6172028, 1);
END;
$function$;

REVOKE ALL ON FUNCTION gms_internal.acquire_scheduling_write_mutex()
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION gms_internal.acquire_scheduling_write_mutex()
  TO authenticated, service_role;

CREATE OR REPLACE FUNCTION gms_internal.serialize_scheduling_table_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'gms_internal'
AS $function$
BEGIN
  PERFORM gms_internal.acquire_scheduling_write_mutex();
  RETURN NULL;
END;
$function$;

REVOKE ALL ON FUNCTION gms_internal.serialize_scheduling_table_write()
  FROM PUBLIC, anon, authenticated, service_role;

-- A statement trigger runs before PostgreSQL starts locking or changing rows
-- for the statement. This also protects direct PostgREST table writes.
DO $triggers$
DECLARE
  v_table text;
  v_tables text[] := ARRAY[
    'assignments',
    'schedules',
    'servants',
    'servant_availability',
    'servant_availability_rules',
    'servant_serving_preferences',
    'servant_location_roles',
    'serving_requests',
    'grouped_swap_offers',
    'grouped_swap_offer_items',
    'availability_removal_requests',
    'service_templates',
    'locations',
    'member_profiles',
    'profiles'
  ];
BEGIN
  FOREACH v_table IN ARRAY v_tables LOOP
    IF pg_catalog.to_regclass('public.' || v_table) IS NULL THEN
      RAISE EXCEPTION 'Scheduling mutex table public.% does not exist', v_table;
    END IF;

    EXECUTE pg_catalog.format(
      'DROP TRIGGER IF EXISTS gms_scheduling_write_mutex ON public.%I',
      v_table
    );
    EXECUTE pg_catalog.format(
      'CREATE TRIGGER gms_scheduling_write_mutex
       BEFORE INSERT OR UPDATE OR DELETE ON public.%I
       FOR EACH STATEMENT
       EXECUTE FUNCTION gms_internal.serialize_scheduling_table_write()',
      v_table
    );
  END LOOP;
END;
$triggers$;

-- RPCs that lock rows before their first DML statement must acquire the same
-- mutex at function entry. The three optional overloads exist only in Staging
-- or have historically differed between the Staging and Production schemas.
DO $rpc_locks$
DECLARE
  v_signature text;
  v_function regprocedure;
  v_definition text;
  v_patched_definition text;
  v_optional_signatures text[] := ARRAY[
    'gms_internal.admin_replace_weekend_schedules_atomic(jsonb)',
    'gms_internal.create_replacement_request_bundle(uuid[],text)',
    'public.create_replacement_request_bundle(uuid,uuid[],text)'
  ];
  v_signatures text[] := ARRAY[
    'gms_internal.admin_apply_monthly_schedule_plan(date,jsonb,jsonb,boolean)',
    'gms_internal.admin_bulk_assignments_grouped(jsonb,text)',
    'gms_internal.admin_delete_servant_record(uuid,boolean)',
    'gms_internal.admin_execute_grouped_swap_offer(uuid)',
    'gms_internal.admin_execute_servant_swap(uuid)',
    'gms_internal.admin_link_servant_account(uuid,uuid,text)',
    'gms_internal.admin_merge_servant_records(uuid,uuid,boolean,jsonb,boolean)',
    'gms_internal.admin_publish_schedules_grouped(uuid,uuid[],text)',
    'gms_internal.admin_replace_generated_weekend_schedules(jsonb)',
    'gms_internal.admin_replace_weekend_schedules_atomic(jsonb)',
    'gms_internal.admin_resolve_replacement(uuid,uuid)',
    'gms_internal.admin_save_schedule_with_assignments(uuid,jsonb,jsonb)',
    'gms_internal.admin_set_servant_location_roles(uuid,jsonb)',
    'gms_internal.admin_swap_same_day_assignments(uuid,uuid)',
    'gms_internal.create_grouped_swap_offer(uuid[],uuid,date,uuid,text)',
    'gms_internal.create_replacement_request_bundle(uuid[],text)',
    'gms_internal.respond_grouped_swap_offer(uuid,boolean,uuid[])',
    'public.create_replacement_request_bundle(uuid,uuid[],text)',
    'public.request_availability_removal(uuid)',
    'public.admin_review_availability_removal(uuid,boolean)',
    'public.auto_confirm_d1_assignments()',
    'public.cleanup_expired_servant_availability()',
    'public.handle_new_user()',
    'public.sync_member_profile_name()'
  ];
BEGIN
  FOREACH v_signature IN ARRAY v_signatures LOOP
    v_function := pg_catalog.to_regprocedure(v_signature);

    IF v_function IS NULL THEN
      IF v_signature = ANY(v_optional_signatures) THEN
        RAISE NOTICE 'Skipping environment-specific scheduling RPC %', v_signature;
        CONTINUE;
      END IF;
      RAISE EXCEPTION 'Required scheduling RPC % does not exist', v_signature;
    END IF;

    v_definition := pg_catalog.replace(
      pg_catalog.pg_get_functiondef(v_function),
      pg_catalog.chr(13) || pg_catalog.chr(10),
      pg_catalog.chr(10)
    );

    IF pg_catalog.strpos(
      v_definition,
      'gms_internal.acquire_scheduling_write_mutex()'
    ) > 0 THEN
      CONTINUE;
    END IF;

    -- Replace only the first BEGIN: this is the outer function body, before
    -- any SELECT ... FOR UPDATE, row-changing statement, or nested block.
    v_patched_definition := pg_catalog.regexp_replace(
      v_definition,
      pg_catalog.chr(10) || '([[:blank:]]*BEGIN[[:blank:]]*)' || pg_catalog.chr(10),
      E'\\1  PERFORM gms_internal.acquire_scheduling_write_mutex();' || pg_catalog.chr(10),
      'i'
    );

    IF v_patched_definition = v_definition THEN
      RAISE EXCEPTION 'Could not insert scheduling mutex at function entry: %', v_signature;
    END IF;

    EXECUTE v_patched_definition;
  END LOOP;
END;
$rpc_locks$;

-- Account linking verifies the profile role while holding the global mutex.
-- Share-lock that profile row as well, without serializing unrelated profile writes.
DO $profile_role_lock$
DECLARE
  v_definition text;
  v_anchor text := $anchor$  SELECT role
    INTO v_role
  FROM public.profiles
  WHERE id = p_user_id;$anchor$;
  v_replacement text := $replacement$  SELECT role
    INTO v_role
  FROM public.profiles
  WHERE id = p_user_id
  FOR SHARE;$replacement$;
BEGIN
  SELECT pg_catalog.replace(
    pg_catalog.pg_get_functiondef(
      'gms_internal.admin_link_servant_account(uuid,uuid,text)'::regprocedure
    ),
    pg_catalog.chr(13) || pg_catalog.chr(10),
    pg_catalog.chr(10)
  ) INTO v_definition;

  IF (pg_catalog.length(v_definition) -
      pg_catalog.length(pg_catalog.replace(v_definition, v_anchor, '')))
      / pg_catalog.length(v_anchor) <> 1 THEN
    RAISE EXCEPTION 'Account-link profile-role lock anchor is missing or ambiguous';
  END IF;

  v_definition := pg_catalog.replace(v_definition, v_anchor, v_replacement);
  EXECUTE v_definition;
END;
$profile_role_lock$;

-- Eligibility table edits also retain the existing per-servant advisory lock.
-- The statement mutex above is the cross-table serialization boundary; these
-- row triggers preserve compatibility with existing assignment/availability
-- guards which use the established availability-lock namespace.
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

-- Reject assignments to inactive servants. The transaction mutex means this
-- share lock cannot race with a concurrent deactivation/merge/delete writer.
DO $role_guard$
DECLARE
  v_definition text;
  v_decl_anchor text := $anchor$DECLARE
  v_location_id uuid;$anchor$;
  v_decl_replacement text := $replacement$DECLARE
  v_location_id uuid;
  v_servant_active boolean;$replacement$;
  v_body_anchor text := $body_anchor$BEGIN
  SELECT s.location_id$body_anchor$;
  v_body_replacement text := $body_replacement$BEGIN
  SELECT sv.active
    INTO v_servant_active
  FROM public.servants sv
  WHERE sv.id = NEW.servant_id
  FOR SHARE;

  IF v_servant_active IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Inactive servants cannot receive assignments';
  END IF;

  SELECT s.location_id$body_replacement$;
BEGIN
  SELECT pg_catalog.replace(
    pg_catalog.pg_get_functiondef('public.gms_enforce_servant_location_role()'::regprocedure),
    pg_catalog.chr(13) || pg_catalog.chr(10),
    pg_catalog.chr(10)
  ) INTO v_definition;

  IF (pg_catalog.length(v_definition) -
      pg_catalog.length(pg_catalog.replace(v_definition, v_decl_anchor, '')))
      / pg_catalog.length(v_decl_anchor) <> 1
     OR (pg_catalog.length(v_definition) -
      pg_catalog.length(pg_catalog.replace(v_definition, v_body_anchor, '')))
      / pg_catalog.length(v_body_anchor) <> 1 THEN
    RAISE EXCEPTION 'Inactive-servant guard anchors are missing or ambiguous in public.gms_enforce_servant_location_role()';
  END IF;

  v_definition := pg_catalog.replace(v_definition, v_decl_anchor, v_decl_replacement);
  v_definition := pg_catalog.replace(v_definition, v_body_anchor, v_body_replacement);
  EXECUTE v_definition;
END;
$role_guard$;

-- Remove the obsolete monthly preference table lock. Preference mutations now
-- acquire the same transaction mutex before the statement can lock a row.
DO $monthly_lock$
DECLARE
  v_definition text;
  v_anchor text := $anchor$  LOCK TABLE public.servant_serving_preferences IN SHARE MODE;$anchor$;
BEGIN
  SELECT pg_catalog.replace(
    pg_catalog.pg_get_functiondef(
      'gms_internal.admin_apply_monthly_schedule_plan(date,jsonb,jsonb,boolean)'::regprocedure
    ),
    pg_catalog.chr(13) || pg_catalog.chr(10),
    pg_catalog.chr(10)
  ) INTO v_definition;

  IF pg_catalog.strpos(v_definition, v_anchor) > 0 THEN
    v_definition := pg_catalog.replace(v_definition, v_anchor, '');
    EXECUTE v_definition;
  END IF;
END;
$monthly_lock$;

NOTIFY pgrst, 'reload schema';
COMMIT;
