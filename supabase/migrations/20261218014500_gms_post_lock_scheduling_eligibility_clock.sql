-- Revalidate time-sensitive scheduling eligibility with wall-clock time
-- captured after the locks used by each operation have been acquired.
--
-- IMPORTANT: this migration patches each database's existing function body
-- instead of copying a Staging snapshot. Staging may already contain newer
-- release-candidate code that is not part of develop; pg_get_functiondef keeps
-- those environment-specific changes intact and applies only the clock fix.
-- Eligibility windows use v_checked_at. Audit metadata such as reviewed_at
-- continues to use transaction_timestamp()/now().

BEGIN;

-- The release-branch resolver has two identical copies of this guard in the
-- migration-11 definition. Clean-develop has only one. Remove exactly one copy
-- when present, whether the function is still transaction-time based or has
-- already received the PR #345 clock patch. Mixed or unexpected definitions
-- fail closed rather than being rewritten heuristically.
DO $dedupe_duplicate_replacement_deadline_guard$
DECLARE
  v_oid oid;
  v_definition text;
  v_now_guard text := $guard$IF EXISTS (
    SELECT 1
    FROM unnest(v_assignment_ids) AS selected_id
    LEFT JOIN public.assignments a ON a.id = selected_id
    LEFT JOIN public.schedules s ON s.id = a.schedule_id
    WHERE a.id IS NULL
       OR a.servant_id IS DISTINCT FROM req.requester_servant_id
       OR s.service_date IS DISTINCT FROM v_seed_schedule.service_date
       OR s.location_id IS DISTINCT FROM v_seed_schedule.location_id
       OR s.status <> 'published'
       OR (s.service_date + s.start_time) AT TIME ZONE 'Asia/Jakarta' <= pg_catalog.now()
  ) THEN
    RAISE EXCEPTION 'One or more services in the replacement request are no longer published or upcoming';
  END IF;$guard$;
  v_checked_guard text := $guard$IF EXISTS (
    SELECT 1
    FROM unnest(v_assignment_ids) AS selected_id
    LEFT JOIN public.assignments a ON a.id = selected_id
    LEFT JOIN public.schedules s ON s.id = a.schedule_id
    WHERE a.id IS NULL
       OR a.servant_id IS DISTINCT FROM req.requester_servant_id
       OR s.service_date IS DISTINCT FROM v_seed_schedule.service_date
       OR s.location_id IS DISTINCT FROM v_seed_schedule.location_id
       OR s.status <> 'published'
       OR (s.service_date + s.start_time) AT TIME ZONE 'Asia/Jakarta' <= v_checked_at
  ) THEN
    RAISE EXCEPTION 'One or more services in the replacement request are no longer published or upcoming';
  END IF;$guard$;
  v_now_count integer;
  v_checked_count integer;
  v_guard text;
  v_count integer;
  v_first_position integer;
  v_second_relative integer;
  v_second_position integer;
BEGIN
  v_oid := pg_catalog.to_regprocedure(
    'gms_internal.admin_resolve_replacement(uuid,uuid)'
  );
  IF v_oid IS NULL THEN
    RAISE EXCEPTION 'Required replacement resolver is missing';
  END IF;

  v_definition := pg_catalog.pg_get_functiondef(v_oid);
  v_now_count :=
    (pg_catalog.length(v_definition)
     - pg_catalog.length(pg_catalog.replace(v_definition, v_now_guard, '')))
    / pg_catalog.length(v_now_guard);
  v_checked_count :=
    (pg_catalog.length(v_definition)
     - pg_catalog.length(pg_catalog.replace(v_definition, v_checked_guard, '')))
    / pg_catalog.length(v_checked_guard);

  IF v_now_count > 0 AND v_checked_count > 0 THEN
    RAISE EXCEPTION 'Replacement resolver has mixed transaction-time and wall-clock duplicate guards';
  END IF;

  IF v_now_count = 2 THEN
    v_guard := v_now_guard;
    v_count := v_now_count;
  ELSIF v_checked_count = 2 THEN
    v_guard := v_checked_guard;
    v_count := v_checked_count;
  ELSIF v_now_count = 1 OR v_checked_count = 1 THEN
    v_guard := NULL;
    v_count := 1;
  ELSE
    RAISE EXCEPTION
      'Expected one or two identical replacement deadline guards; found now=% checked_at=%',
      v_now_count, v_checked_count;
  END IF;

  IF v_count = 2 THEN
    v_first_position := pg_catalog.strpos(v_definition, v_guard);
    v_second_relative := pg_catalog.strpos(
      pg_catalog.substr(v_definition, v_first_position + pg_catalog.length(v_guard)),
      v_guard
    );
    IF v_first_position = 0 OR v_second_relative = 0 THEN
      RAISE EXCEPTION 'Could not locate both duplicate replacement deadline guards';
    END IF;

    v_second_position := v_first_position
      + pg_catalog.length(v_guard)
      + v_second_relative - 1;
    v_definition :=
      pg_catalog.substr(v_definition, 1, v_second_position - 1)
      || pg_catalog.substr(v_definition, v_second_position + pg_catalog.length(v_guard));

    EXECUTE v_definition;
  END IF;
END;
$dedupe_duplicate_replacement_deadline_guard$;

CREATE TEMP TABLE _gms_post_lock_clock_patch_plan (
  function_signature text PRIMARY KEY,
  insert_anchor text NOT NULL,
  insert_position text NOT NULL CHECK (insert_position IN ('before','after')),
  stop_anchor text NOT NULL,
  expected_temporal_checks integer NOT NULL,
  extra_sql text
) ON COMMIT DROP;

INSERT INTO _gms_post_lock_clock_patch_plan
  (function_signature, insert_anchor, insert_position, stop_anchor, expected_temporal_checks, extra_sql)
VALUES
(
  'gms_internal.create_grouped_swap_offer(uuid[],uuid,date,uuid,text)',
  $anchor$WHERE id=v_source.schedule_id FOR UPDATE;$anchor$,
  'after',
  $stop$  RETURN v_offer_id;$stop$,
  6,
  NULL
),
(
  'gms_internal.admin_execute_grouped_swap_offer(uuid)',
  $anchor$  SELECT array_agg(a.id ORDER BY s.start_time,a.id)
    INTO v_expected_source_ids$anchor$,
  'before',
  $stop$  UPDATE public.serving_requests SET status='approved'$stop$,
  3,
  NULL
),
(
  'gms_internal.create_replacement_request_bundle(uuid[],text)',
  $anchor$  ORDER BY a.id
  FOR UPDATE OF a;$anchor$,
  'after',
  $stop$  INSERT INTO public.serving_requests$stop$,
  1,
  NULL
),
(
  'gms_internal.admin_resolve_replacement(uuid,uuid)',
  $anchor$  SELECT array_agg(a.id ORDER BY s.start_time, a.id)
    INTO v_expected_ids$anchor$,
  'before',
  $stop$  UPDATE public.assignments$stop$,
  2,
  NULL
),
(
  'gms_internal.admin_execute_servant_swap(uuid)',
  $anchor$  IF src.id IS NULL OR dst.id IS NULL OR src_assignment.id IS NULL OR dst_assignment.id IS NULL THEN$anchor$,
  'before',
  $stop$  UPDATE public.assignments SET servant_id = dst_assignment.servant_id$stop$,
  2,
  NULL
),
(
  'gms_internal.admin_swap_same_day_assignments(uuid,uuid)',
  $anchor$  IF v_first_schedule.service_date IS DISTINCT FROM v_service_date$anchor$,
  'before',
  $stop$  INSERT INTO gms_internal.assignment_operation_context$stop$,
  3,
  NULL
),
(
  'public.gms_validate_serving_request_insert()',
  $anchor$  IF NOT FOUND OR v_source_assignment.servant_id IS DISTINCT FROM NEW.requester_servant_id THEN
    RAISE EXCEPTION 'The original assignment must belong to the requester and the selected service.';
  END IF;$anchor$,
  'after',
  $stop$  RETURN NEW;$stop$,
  1,
  $extra$  IF (v_source_schedule.service_date + v_source_schedule.start_time) AT TIME ZONE 'Asia/Jakarta' <= v_checked_at THEN
    RAISE EXCEPTION 'The original service has already started; serving requests are closed.';
  END IF;$extra$
),
(
  'public.guard_servant_assignment_update()',
  $anchor$WHERE s.id = OLD.schedule_id;$anchor$,
  'after',
  $stop$  RETURN NEW;$stop$,
  2,
  NULL
),
(
  'public.gms_guard_dated_availability_write()',
  $anchor$  IF NOT public.is_admin() THEN$anchor$,
  'after',
  $stop$  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;$stop$,
  1,
  NULL
),
(
  'public.gms_guard_recurring_availability_write()',
  $anchor$  IF NOT public.is_admin() THEN$anchor$,
  'after',
  $stop$  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;$stop$,
  1,
  NULL
);

DO $patch_time_sensitive_functions$
DECLARE
  v_patch record;
  v_oid oid;
  v_definition text;
  v_anchor_position integer;
  v_insert_position integer;
  v_timestamp_assignment text := 'v_checked_at := pg_catalog.clock_timestamp();';
  v_inserted_sql text;
  v_segment_start integer;
  v_segment_end integer;
  v_segment text;
  v_remaining_segment text;
  v_patched_segment text;
  v_pg_now_count integer;
  v_now_count integer;
  v_actual_count integer;
BEGIN
  FOR v_patch IN
    SELECT *
    FROM _gms_post_lock_clock_patch_plan
    ORDER BY function_signature
  LOOP
    v_oid := pg_catalog.to_regprocedure(v_patch.function_signature);
    IF v_oid IS NULL THEN
      RAISE EXCEPTION 'Required scheduling function is missing: %', v_patch.function_signature;
    END IF;

    v_definition := pg_catalog.pg_get_functiondef(v_oid);

    IF pg_catalog.strpos(v_definition, 'v_checked_at := pg_catalog.clock_timestamp();') > 0 THEN
      v_actual_count :=
        (pg_catalog.length(v_definition) -
         pg_catalog.length(pg_catalog.replace(v_definition, 'v_checked_at', '')))
        / pg_catalog.length('v_checked_at');
      IF v_actual_count < v_patch.expected_temporal_checks + 2 THEN
        RAISE EXCEPTION 'Previously patched function is missing expected wall-clock references: %',
          v_patch.function_signature;
      END IF;
      CONTINUE;
    END IF;

    IF pg_catalog.strpos(v_definition, E'\nDECLARE\n') = 0 THEN
      RAISE EXCEPTION 'Could not locate PL/pgSQL declaration section in %', v_patch.function_signature;
    END IF;
    v_definition := pg_catalog.replace(
      v_definition,
      E'\nDECLARE\n',
      E'\nDECLARE\n  v_checked_at timestamptz;\n'
    );

    IF (pg_catalog.length(v_definition) -
        pg_catalog.length(pg_catalog.replace(v_definition, v_patch.insert_anchor, '')))
       <> pg_catalog.length(v_patch.insert_anchor) THEN
      RAISE EXCEPTION 'Expected exactly one lock/revalidation anchor in %: %',
        v_patch.function_signature, v_patch.insert_anchor;
    END IF;

    v_anchor_position := pg_catalog.strpos(v_definition, v_patch.insert_anchor);
    IF v_patch.insert_position = 'after' THEN
      v_insert_position := v_anchor_position + pg_catalog.length(v_patch.insert_anchor);
    ELSE
      v_insert_position := v_anchor_position;
    END IF;

    v_inserted_sql := E'\n  ' || v_timestamp_assignment || E'\n'
      || coalesce(v_patch.extra_sql, '');

    v_definition :=
      pg_catalog.substr(v_definition, 1, v_insert_position - 1)
      || v_inserted_sql
      || pg_catalog.substr(v_definition, v_insert_position);

    v_segment_start := v_insert_position + pg_catalog.length(v_inserted_sql);
    v_segment_end := v_segment_start
      + pg_catalog.strpos(
          pg_catalog.substr(v_definition, v_segment_start),
          v_patch.stop_anchor
        ) - 1;

    IF v_segment_end < v_segment_start THEN
      RAISE EXCEPTION 'Could not locate the end of the post-lock eligibility region in %',
        v_patch.function_signature;
    END IF;

    v_segment := pg_catalog.substr(
      v_definition,
      v_segment_start,
      v_segment_end - v_segment_start
    );

    v_remaining_segment := pg_catalog.replace(v_segment, 'pg_catalog.now()', '');
    v_pg_now_count :=
      (pg_catalog.length(v_segment) - pg_catalog.length(v_remaining_segment))
      / pg_catalog.length('pg_catalog.now()');

    v_now_count :=
      (pg_catalog.length(v_remaining_segment)
       - pg_catalog.length(pg_catalog.replace(v_remaining_segment, 'now()', '')))
      / pg_catalog.length('now()');

    v_actual_count := v_pg_now_count + v_now_count;
    IF v_actual_count <> v_patch.expected_temporal_checks THEN
      RAISE EXCEPTION 'Expected % post-lock time checks in %, found %',
        v_patch.expected_temporal_checks, v_patch.function_signature, v_actual_count;
    END IF;

    v_patched_segment := pg_catalog.replace(v_segment, 'pg_catalog.now()', 'v_checked_at');
    v_patched_segment := pg_catalog.replace(v_patched_segment, 'now()', 'v_checked_at');

    v_definition :=
      pg_catalog.substr(v_definition, 1, v_segment_start - 1)
      || v_patched_segment
      || pg_catalog.substr(v_definition, v_segment_end);

    EXECUTE v_definition;
  END LOOP;
END;
$patch_time_sensitive_functions$;

-- The D-1 worker has a separate date-boundary fix. Its initial date is no
-- longer captured in DECLARE. It first acquires any existing mutex (on
-- databases that have one), locks the candidate day's pending assignments,
-- then recalculates the Jakarta date. If midnight passed while waiting, it
-- repeats for the newly due date before confirming anything.
DO $patch_d1_worker$
DECLARE
  v_oid oid;
  v_definition text;
  v_old_due_line text := '  v_due_date := v_jakarta_today + 1;';
  v_new_due_block text;
  v_old_declaration text :=
    '  v_jakarta_today date := (pg_catalog.now() AT TIME ZONE ''Asia/Jakarta'')::date;';
  v_new_declaration text := '  v_jakarta_today date;';
BEGIN
  v_oid := pg_catalog.to_regprocedure('public.auto_confirm_d1_assignments()');
  IF v_oid IS NULL THEN
    RAISE EXCEPTION 'Required D-1 automatic confirmation worker is missing';
  END IF;

  v_definition := pg_catalog.pg_get_functiondef(v_oid);

  IF pg_catalog.strpos(v_definition, 'EXIT WHEN v_next_due_date = v_due_date') > 0 THEN
    IF pg_catalog.strpos(v_definition, 'FOR UPDATE OF a') = 0
       OR pg_catalog.strpos(v_definition, '> v_checked_at') = 0
       OR pg_catalog.strpos(v_definition, 'clock_timestamp()') = 0 THEN
      RAISE EXCEPTION 'Previously patched D-1 worker is missing its post-lock validation markers';
    END IF;
    RETURN;
  END IF;

  IF pg_catalog.strpos(v_definition, v_old_declaration) = 0 THEN
    RAISE EXCEPTION 'Could not locate the D-1 worker transaction-time date initializer';
  END IF;
  v_definition := pg_catalog.replace(v_definition, v_old_declaration, v_new_declaration);

  IF pg_catalog.strpos(v_definition, '  v_due_date date;') = 0 THEN
    RAISE EXCEPTION 'Could not locate the D-1 due-date declaration';
  END IF;
  v_definition := pg_catalog.replace(
    v_definition,
    '  v_due_date date;',
    '  v_due_date date;' || E'\n  v_next_due_date date;\n  v_checked_at timestamptz;'
  );

  v_new_due_block := E'  v_checked_at := pg_catalog.clock_timestamp();\n'
    || E'  v_jakarta_today := (v_checked_at AT TIME ZONE ''Asia/Jakarta'')::date;\n'
    || E'  v_due_date := v_jakarta_today + 1;\n\n'
    || E'  LOOP\n'
    || E'    PERFORM a.id\n'
    || E'    FROM public.assignments a\n'
    || E'    JOIN public.schedules s ON s.id = a.schedule_id\n'
    || E'    WHERE s.status = ''published''\n'
    || E'      AND s.service_date = v_due_date\n'
    || E'      AND coalesce(a.confirmation_status, ''pending'') = ''pending''\n'
    || E'    ORDER BY a.id\n'
    || E'    FOR UPDATE OF a;\n\n'
    || E'    v_checked_at := pg_catalog.clock_timestamp();\n'
    || E'    v_jakarta_today := (v_checked_at AT TIME ZONE ''Asia/Jakarta'')::date;\n'
    || E'    v_next_due_date := v_jakarta_today + 1;\n'
    || E'    EXIT WHEN v_next_due_date = v_due_date;\n'
    || E'    v_due_date := v_next_due_date;\n'
    || E'  END LOOP;';

  IF (pg_catalog.length(v_definition) -
      pg_catalog.length(pg_catalog.replace(v_definition, v_old_due_line, '')))
     <> pg_catalog.length(v_old_due_line) THEN
    RAISE EXCEPTION 'Expected exactly one D-1 due-date initialization';
  END IF;
  v_definition := pg_catalog.replace(v_definition, v_old_due_line, v_new_due_block);

  IF (pg_catalog.length(v_definition) -
      pg_catalog.length(pg_catalog.replace(v_definition, 'pg_catalog.now()', '')))
     <> pg_catalog.length('pg_catalog.now()') THEN
    RAISE EXCEPTION 'Expected one remaining D-1 eligibility timestamp comparison';
  END IF;
  v_definition := pg_catalog.replace(v_definition, 'pg_catalog.now()', 'v_checked_at');

  EXECUTE v_definition;
END;
$patch_d1_worker$;

DROP TABLE _gms_post_lock_clock_patch_plan;

COMMIT;