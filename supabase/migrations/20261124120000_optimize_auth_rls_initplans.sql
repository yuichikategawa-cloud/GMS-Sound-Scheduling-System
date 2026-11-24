-- Optimize request-scoped auth.uid() evaluation in the 22 Staging-verified RLS policies.
-- This migration changes expression evaluation only. It preserves policy names,
-- commands, roles, USING predicates, and WITH CHECK predicates.
BEGIN;

DO $migration$
DECLARE
  v_policy record;
  v_before integer;
  v_changed integer := 0;
  v_using text;
  v_check text;
  v_statement text;
BEGIN
  SELECT count(*)
    INTO v_before
  FROM pg_catalog.pg_policies p
  WHERE p.schemaname = 'public'
    AND (
      coalesce(p.qual, '') ~ 'auth[.]uid[[:space:]]*[(][[:space:]]*[)]'
      OR coalesce(p.with_check, '') ~ 'auth[.]uid[[:space:]]*[(][[:space:]]*[)]'
    )
    AND (
      coalesce(p.qual, '') !~ '[)][[:space:]]*=[[:space:]]*user_id'
      OR true
    );

  IF v_before <> 22 THEN
    RAISE EXCEPTION
      'Expected 22 public RLS policies with direct auth.uid() calls; found %. Stop and re-audit before applying.',
      v_before;
  END IF;

  FOR v_policy IN
    SELECT p.schemaname, p.tablename, p.policyname, p.qual, p.with_check
    FROM pg_catalog.pg_policies p
    WHERE p.schemaname = 'public'
      AND (
        coalesce(p.qual, '') ~ 'auth[.]uid[[:space:]]*[(][[:space:]]*[)]'
        OR coalesce(p.with_check, '') ~ 'auth[.]uid[[:space:]]*[(][[:space:]]*[)]'
      )
    ORDER BY p.schemaname, p.tablename, p.policyname
  LOOP
    v_using := CASE
      WHEN v_policy.qual IS NULL THEN NULL
      ELSE regexp_replace(
        v_policy.qual,
        'auth[.]uid[[:space:]]*[(][[:space:]]*[)]',
        '(select auth.uid())',
        'g'
      )
    END;
    v_check := CASE
      WHEN v_policy.with_check IS NULL THEN NULL
      ELSE regexp_replace(
        v_policy.with_check,
        'auth[.]uid[[:space:]]*[(][[:space:]]*[)]',
        '(select auth.uid())',
        'g'
      )
    END;

    v_statement := format(
      'ALTER POLICY %I ON %I.%I',
      v_policy.policyname,
      v_policy.schemaname,
      v_policy.tablename
    );
    IF v_using IS NOT NULL THEN
      v_statement := v_statement || format(' USING (%s)', v_using);
    END IF;
    IF v_check IS NOT NULL THEN
      v_statement := v_statement || format(' WITH CHECK (%s)', v_check);
    END IF;

    EXECUTE v_statement;
    v_changed := v_changed + 1;
  END LOOP;

  IF v_changed <> 22 THEN
    RAISE EXCEPTION
      'Expected to optimize 22 policies, changed %; transaction will roll back.',
      v_changed;
  END IF;
END;
$migration$;

-- Postcondition: no direct auth.uid() calls remain in the targeted public policies.
DO $verify$
DECLARE
  v_remaining integer;
BEGIN
  SELECT count(*)
    INTO v_remaining
  FROM pg_catalog.pg_policies p
  WHERE p.schemaname = 'public'
    AND (
      coalesce(p.qual, '') ~ 'auth[.]uid[[:space:]]*[(][[:space:]]*[)]'
      OR coalesce(p.with_check, '') ~ 'auth[.]uid[[:space:]]*[(][[:space:]]*[)]'
    )
    AND (
      coalesce(p.qual, '') !~ '[)][[:space:]]*=[[:space:]]*user_id'
      OR true
    );

  IF v_remaining <> 0 THEN
    RAISE EXCEPTION
      'RLS initplan verification failed: % direct auth.uid() policy expressions remain.',
      v_remaining;
  END IF;
END;
$verify$;

COMMIT;
