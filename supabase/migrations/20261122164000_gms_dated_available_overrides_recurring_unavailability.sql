-- Make the date-specific Available exception consistent across every
-- server-side scheduling path that uses the shared recurring-rule matcher.
--
-- The matcher is STABLE rather than IMMUTABLE because it reads the dated
-- availability table. Its execute privilege remains owner-only; it is called
-- by existing SECURITY DEFINER assignment/admin functions and trigger guards.

BEGIN;

CREATE OR REPLACE FUNCTION public.gms_availability_rule_matches(
  p_rule public.servant_availability_rules,
  p_service_date date
)
RETURNS boolean
LANGUAGE sql
STABLE
PARALLEL SAFE
SECURITY INVOKER
SET search_path TO 'pg_catalog'
AS $function$
  SELECT CASE
    -- A date-specific Available entry cancels only this recurring rule's
    -- unavailability for the matching servant/date. Explicit dated
    -- Unavailable is still enforced independently by the assignment guards.
    WHEN EXISTS (
      SELECT 1
      FROM public.servant_availability av
      WHERE av.servant_id = (p_rule).servant_id
        AND av.service_date = p_service_date
        AND av.status = 'available'
    ) THEN false
    ELSE CASE (p_rule).pattern
      WHEN 'weekday' THEN
        extract(dow FROM p_service_date) BETWEEN 1 AND 5
      WHEN 'saturday' THEN
        extract(dow FROM p_service_date) = 6
      WHEN 'sunday' THEN
        extract(dow FROM p_service_date) = 0
      WHEN 'second_week' THEN
        extract(day FROM p_service_date) BETWEEN 8 AND 14
      WHEN 'month_edges' THEN
        extract(day FROM p_service_date) <= 3
        OR extract(day FROM p_service_date) >
           extract(day FROM (
             date_trunc('month', p_service_date) + interval '1 month - 1 day'
           )) - 3
      WHEN 'nth_weekday' THEN
        extract(dow FROM p_service_date) = (p_rule).weekday
        AND CASE
          WHEN (p_rule).ordinal = 5 THEN
            extract(day FROM p_service_date)::integer + 7 >
            extract(day FROM (
              date_trunc('month', p_service_date) + interval '1 month - 1 day'
            ))::integer
          ELSE
            ceil(extract(day FROM p_service_date) / 7.0)::integer = (p_rule).ordinal
        END
      WHEN 'custom_weekly' THEN
        (p_rule).effective_from IS NOT NULL
        AND p_service_date >= (p_rule).effective_from
        AND COALESCE((p_rule).interval_weeks, 0) BETWEEN 1 AND 52
        AND extract(dow FROM p_service_date)::smallint =
            ANY(COALESCE((p_rule).weekdays, '{}'::smallint[]))
        AND (
          ((p_service_date - date_trunc('week', (p_rule).effective_from)::date) / 7)
          % (p_rule).interval_weeks::integer
        ) = 0
      ELSE false
    END
  END;
$function$;

REVOKE ALL ON FUNCTION public.gms_availability_rule_matches(
  public.servant_availability_rules, date
) FROM PUBLIC, anon, authenticated, service_role;

COMMENT ON FUNCTION public.gms_availability_rule_matches(
  public.servant_availability_rules, date
) IS
'Matches supported recurring patterns including custom_weekly. A date-specific Available row overrides the matching recurring Unavailable rule for that servant/date only; explicit date-specific Unavailable and all other assignment guards remain authoritative.';

COMMIT;
