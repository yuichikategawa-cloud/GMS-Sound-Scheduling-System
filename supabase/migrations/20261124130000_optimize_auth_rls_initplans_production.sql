-- Production release: optimize the 22 verified public RLS policies flagged by auth_rls_initplan.
-- This is the exact policy rewrite successfully rehearsed on Staging.
-- Only wraps auth.uid() in a scalar subquery; policy logic and permissions are unchanged.
-- The baseline guard aborts rather than applying to an unexpected schema.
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
    );

  IF v_before <> 22 THEN
    RAISE EXCEPTION
      'Expected 22 public RLS policies with direct auth.uid() calls; found %. Aborting without changes.',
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
      'Expected to optimize 22 policies, changed %. Aborting transaction.',
      v_changed;
  END IF;
END;
$migration$;

COMMIT;
