-- Assertions for the local, clean-database replay.
DO $clean_replay$
BEGIN
  IF to_regclass('public.profiles') IS NULL
    OR to_regclass('public.locations') IS NULL
    OR to_regclass('public.servants') IS NULL
    OR to_regclass('public.schedules') IS NULL
    OR to_regclass('public.assignments') IS NULL
    OR to_regclass('public.serving_requests') IS NULL
    OR to_regclass('public.serving_notifications') IS NULL
    OR to_regclass('public.serving_push_queue') IS NULL
    OR to_regclass('public.grouped_swap_offers') IS NULL
    OR to_regclass('public.grouped_swap_offer_items') IS NULL
  THEN
    RAISE EXCEPTION 'Clean replay is missing one or more required application tables';
  END IF;

  IF to_regprocedure('public.auto_confirm_d1_assignments()') IS NULL
    OR to_regprocedure('public.admin_bulk_assignments_grouped(jsonb,text)') IS NULL
    OR to_regprocedure('public.admin_apply_monthly_schedule_plan(date,jsonb,jsonb,boolean)') IS NULL
    OR to_regprocedure('public.admin_replace_generated_weekend_schedules(jsonb)') IS NULL
  THEN
    RAISE EXCEPTION 'Clean replay is missing one or more required scheduling RPCs';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'schedules'
      AND column_name = 'status'
  ) OR NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'assignments'
      AND column_name = 'confirmation_status'
  ) OR NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'servants'
      AND column_name = 'qualified_roles'
  )
  THEN
    RAISE EXCEPTION 'Clean replay is missing a required application column';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron')
    OR NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_net')
  THEN
    RAISE EXCEPTION 'Clean replay is missing pg_cron or pg_net';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM cron.job
    WHERE jobname = 'gms-auto-confirm-d1'
      AND command ILIKE '%auto_confirm_d1_assignments%'
  ) THEN
    RAISE EXCEPTION 'Clean replay is missing the D-1 automatic-confirmation cron job';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM cron.job
    WHERE jobname = 'gms-dispatch-web-push'
      AND command ILIKE '%net.http_post%'
  ) THEN
    RAISE EXCEPTION 'Clean replay did not apply the push-dispatch migration';
  END IF;

  -- A clean replay has no users, assignments, or notification seed data.
  -- Keep the queue empty while the historical dispatcher migration checks
  -- require an active cron job; the runner disables every cron job next.
  IF EXISTS (SELECT 1 FROM public.serving_push_queue) THEN
    RAISE EXCEPTION 'Clean replay unexpectedly created push queue rows';
  END IF;
END
$clean_replay$;


-- Verify availability-removal RPC portability on a genuinely clean database.
-- The application fixture is empty, so these calls must reach their first
-- expected validation error rather than fail on an absent Staging-only mutex.
DO $availability_removal_portability$
DECLARE
  v_message text;
  v_probe_oid oid;
BEGIN
  IF to_regprocedure('public.request_availability_removal(uuid)') IS NULL
     OR to_regprocedure('public.admin_review_availability_removal(uuid,boolean)') IS NULL
     OR to_regprocedure('gms_internal.request_availability_removal(uuid)') IS NULL
     OR to_regprocedure('gms_internal.admin_review_availability_removal(uuid,boolean)') IS NULL THEN
    RAISE EXCEPTION 'Clean replay is missing the availability-removal wrappers or private implementations';
  END IF;

  IF (SELECT p.prosecdef FROM pg_catalog.pg_proc AS p
      WHERE p.oid = to_regprocedure('public.request_availability_removal(uuid)'))
     OR (SELECT p.prosecdef FROM pg_catalog.pg_proc AS p
         WHERE p.oid = to_regprocedure('public.admin_review_availability_removal(uuid,boolean)')) THEN
    RAISE EXCEPTION 'Public availability-removal wrappers must be SECURITY INVOKER';
  END IF;

  IF NOT (SELECT p.prosecdef FROM pg_catalog.pg_proc AS p
          WHERE p.oid = to_regprocedure('gms_internal.request_availability_removal(uuid)'))
     OR NOT (SELECT p.prosecdef FROM pg_catalog.pg_proc AS p
             WHERE p.oid = to_regprocedure('gms_internal.admin_review_availability_removal(uuid,boolean)')) THEN
    RAISE EXCEPTION 'Private availability-removal implementations must remain SECURITY DEFINER';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc AS p
    CROSS JOIN LATERAL pg_catalog.aclexplode(
      COALESCE(p.proacl, pg_catalog.acldefault('f', p.proowner))
    ) AS acl
    WHERE p.oid IN (
      to_regprocedure('public.request_availability_removal(uuid)'),
      to_regprocedure('public.admin_review_availability_removal(uuid,boolean)'),
      to_regprocedure('gms_internal.request_availability_removal(uuid)'),
      to_regprocedure('gms_internal.admin_review_availability_removal(uuid,boolean)')
    )
      AND acl.privilege_type = 'EXECUTE'
      AND acl.grantee = 0
  ) OR has_function_privilege('anon', 'public.request_availability_removal(uuid)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.admin_review_availability_removal(uuid,boolean)', 'EXECUTE')
    OR has_function_privilege('anon', 'gms_internal.request_availability_removal(uuid)', 'EXECUTE')
    OR has_function_privilege('anon', 'gms_internal.admin_review_availability_removal(uuid,boolean)', 'EXECUTE') THEN
    RAISE EXCEPTION 'PUBLIC or anon must not execute availability-removal functions';
  END IF;

  IF NOT has_function_privilege('authenticated', 'public.request_availability_removal(uuid)', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'public.admin_review_availability_removal(uuid,boolean)', 'EXECUTE')
     OR NOT has_function_privilege('service_role', 'public.request_availability_removal(uuid)', 'EXECUTE')
     OR NOT has_function_privilege('service_role', 'public.admin_review_availability_removal(uuid,boolean)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Availability-removal RPC wrapper grants were not preserved';
  END IF;

  BEGIN
    PERFORM public.request_availability_removal('00000000-0000-0000-0000-000000000001'::uuid);
    RAISE EXCEPTION 'TEST_UNEXPECTED_AVAILABILITY_REMOVAL_SUCCESS';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message <> 'Availability record no longer exists.' THEN
      RAISE EXCEPTION 'Availability-removal request failed before its expected missing-row guard: %', v_message;
    END IF;
  END;

  BEGIN
    PERFORM public.admin_review_availability_removal(
      '00000000-0000-0000-0000-000000000001'::uuid,
      false
    );
    RAISE EXCEPTION 'TEST_UNEXPECTED_AVAILABILITY_REVIEW_SUCCESS';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
    IF v_message <> 'Administrator approval is required.' THEN
      RAISE EXCEPTION 'Availability-removal review failed before its expected admin guard: %', v_message;
    END IF;
  END;
END;
$availability_removal_portability$;

-- Prove newly created public functions inherit the hardened defaults:
-- no PUBLIC/anon/authenticated EXECUTE, while service_role remains available.
CREATE FUNCTION public.__gms_clean_replay_acl_probe()
RETURNS integer
LANGUAGE sql
IMMUTABLE
AS 'SELECT 1';

DO $future_function_acl$
DECLARE
  v_oid oid := to_regprocedure('public.__gms_clean_replay_acl_probe()');
BEGIN
  IF v_oid IS NULL THEN
    RAISE EXCEPTION 'Could not create the future-function ACL probe';
  END IF;

  IF has_function_privilege('anon', v_oid, 'EXECUTE')
     OR has_function_privilege('authenticated', v_oid, 'EXECUTE')
     OR EXISTS (
       SELECT 1
       FROM pg_catalog.pg_proc AS p
       CROSS JOIN LATERAL pg_catalog.aclexplode(p.proacl) AS acl
       WHERE p.oid = v_oid
         AND acl.grantee = 0
         AND acl.privilege_type = 'EXECUTE'
     ) THEN
    RAISE EXCEPTION 'New public functions still inherit PUBLIC, anon, or authenticated EXECUTE';
  END IF;

  IF NOT has_function_privilege('service_role', v_oid, 'EXECUTE') THEN
    RAISE EXCEPTION 'The service_role default EXECUTE privilege was not preserved';
  END IF;
END;
$future_function_acl$;

DROP FUNCTION public.__gms_clean_replay_acl_probe();
