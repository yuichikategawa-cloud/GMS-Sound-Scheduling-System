-- Tighten the admin-managed monthly serving-day warning threshold to a maximum of 10.
-- NULL remains unlimited; this constraint does not block schedule assignments.
ALTER TABLE public.servants
  DROP CONSTRAINT IF EXISTS servants_monthly_serving_day_soft_limit_range;

ALTER TABLE public.servants
  ADD CONSTRAINT servants_monthly_serving_day_soft_limit_range
  CHECK (
    monthly_serving_day_soft_limit IS NULL
    OR monthly_serving_day_soft_limit BETWEEN 1 AND 10
  );
