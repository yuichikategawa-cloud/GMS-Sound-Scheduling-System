-- Admin-managed warning threshold for unique serving dates in a calendar month.
-- NULL means no soft limit. This is advisory only and never blocks assignments.
-- Idempotent because Production and Staging may already contain the equivalent
-- column/constraint under an earlier environment-specific migration version.
ALTER TABLE public.servants
  ADD COLUMN IF NOT EXISTS monthly_serving_day_soft_limit integer;

DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.servants'::regclass
      AND conname = 'servants_monthly_serving_day_soft_limit_range'
  ) THEN
    ALTER TABLE public.servants
      ADD CONSTRAINT servants_monthly_serving_day_soft_limit_range
      CHECK (
        monthly_serving_day_soft_limit IS NULL
        OR monthly_serving_day_soft_limit BETWEEN 1 AND 31
      );
  END IF;
END;
$migration$;
