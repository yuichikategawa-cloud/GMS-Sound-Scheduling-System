-- Tighten the admin-managed monthly serving-day warning threshold to a maximum of 10.
-- NULL remains unlimited; this constraint does not block schedule assignments.
-- Skip the DDL when the environment already has the exact maximum-10 constraint.
DO $migration$
DECLARE
  v_definition text;
BEGIN
  SELECT pg_catalog.pg_get_constraintdef(oid)
    INTO v_definition
  FROM pg_catalog.pg_constraint
  WHERE conrelid = 'public.servants'::regclass
    AND conname = 'servants_monthly_serving_day_soft_limit_range';

  IF v_definition IS NOT NULL
     AND v_definition LIKE '%>= 1%'
     AND v_definition LIKE '%<= 10%' THEN
    RAISE NOTICE 'Monthly serving-day soft-limit maximum of 10 is already enforced.';
  ELSE
    ALTER TABLE public.servants
      DROP CONSTRAINT IF EXISTS servants_monthly_serving_day_soft_limit_range;

    ALTER TABLE public.servants
      ADD CONSTRAINT servants_monthly_serving_day_soft_limit_range
      CHECK (
        monthly_serving_day_soft_limit IS NULL
        OR monthly_serving_day_soft_limit BETWEEN 1 AND 10
      );
  END IF;
END;
$migration$;
