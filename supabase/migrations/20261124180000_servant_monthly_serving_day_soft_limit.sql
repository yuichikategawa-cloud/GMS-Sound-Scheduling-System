-- Admin-managed warning threshold for unique serving dates in a calendar month.
-- NULL means no soft limit. This is advisory only and never blocks assignments.
ALTER TABLE public.servants
  ADD COLUMN monthly_serving_day_soft_limit integer;

ALTER TABLE public.servants
  ADD CONSTRAINT servants_monthly_serving_day_soft_limit_range
  CHECK (
    monthly_serving_day_soft_limit IS NULL
    OR monthly_serving_day_soft_limit BETWEEN 1 AND 31
  );
