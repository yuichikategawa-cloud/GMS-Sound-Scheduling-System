-- Production drift-only promotion:
-- Add the admin-managed monthly unique serving-day soft limit.
-- Staging already has this column and the 1..10 constraint; the migration is
-- intentionally repeatable so it can be rehearsed in Staging and then applied
-- once to Production without replaying the earlier 1..31 intermediate schema.

BEGIN;

ALTER TABLE public.servants
  ADD COLUMN IF NOT EXISTS monthly_serving_day_soft_limit integer;

DO $validation$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.servants
    WHERE monthly_serving_day_soft_limit IS NOT NULL
      AND monthly_serving_day_soft_limit NOT BETWEEN 1 AND 10
  ) THEN
    RAISE EXCEPTION
      'Monthly serving-day soft limit contains values outside 1..10. Reconcile the data before applying this migration.';
  END IF;
END;
$validation$;

ALTER TABLE public.servants
  DROP CONSTRAINT IF EXISTS servants_monthly_serving_day_soft_limit_range;

ALTER TABLE public.servants
  ADD CONSTRAINT servants_monthly_serving_day_soft_limit_range
  CHECK (
    monthly_serving_day_soft_limit IS NULL
    OR monthly_serving_day_soft_limit BETWEEN 1 AND 10
  );

COMMIT;
