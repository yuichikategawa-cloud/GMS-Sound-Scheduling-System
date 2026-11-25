-- Keep weekend occurrence matching within the calendar month of each service date.
BEGIN;
CREATE OR REPLACE FUNCTION public.gms_availability_rule_matches(p_rule public.servant_availability_rules,p_service_date date)
RETURNS boolean LANGUAGE sql STABLE PARALLEL SAFE SET search_path TO 'pg_catalog'
AS $function$
SELECT CASE WHEN EXISTS (SELECT 1 FROM public.servant_availability av WHERE av.servant_id=(p_rule).servant_id AND av.service_date=p_service_date AND av.status='available') THEN false
ELSE CASE (p_rule).pattern
WHEN 'weekday' THEN extract(dow FROM p_service_date) BETWEEN 1 AND 5
WHEN 'saturday' THEN extract(dow FROM p_service_date)=6
WHEN 'sunday' THEN extract(dow FROM p_service_date)=0
WHEN 'first_week' THEN extract(day FROM p_service_date) BETWEEN 1 AND 7
WHEN 'second_week' THEN extract(day FROM p_service_date) BETWEEN 8 AND 14
WHEN 'third_week' THEN extract(day FROM p_service_date) BETWEEN 15 AND 21
WHEN 'last_week' THEN extract(day FROM p_service_date)>=22
WHEN 'month_edges' THEN extract(day FROM p_service_date)<=3 OR extract(day FROM p_service_date)>extract(day FROM (date_trunc('month',p_service_date)+interval '1 month - 1 day'))-3
WHEN 'nth_weekday' THEN extract(dow FROM p_service_date)=(p_rule).weekday AND CASE WHEN (p_rule).ordinal=5 THEN extract(day FROM p_service_date)::integer+7>extract(day FROM (date_trunc('month',p_service_date)+interval '1 month - 1 day'))::integer ELSE ceil(extract(day FROM p_service_date)/7.0)::integer=(p_rule).ordinal END
WHEN 'weekend_occurrence' THEN CASE WHEN extract(dow FROM p_service_date) IN (0,6) THEN
  CASE WHEN extract(month FROM p_service_date)=extract(month FROM CASE WHEN extract(dow FROM p_service_date)=6 THEN p_service_date+1 ELSE p_service_date END)
         AND extract(year FROM p_service_date)=extract(year FROM CASE WHEN extract(dow FROM p_service_date)=6 THEN p_service_date+1 ELSE p_service_date END)
  THEN CASE WHEN (p_rule).ordinal=5 THEN
    (date_trunc('month',CASE WHEN extract(dow FROM p_service_date)=6 THEN p_service_date+1 ELSE p_service_date END)::date+interval '1 month - 1 day')::date
      - extract(dow FROM (date_trunc('month',CASE WHEN extract(dow FROM p_service_date)=6 THEN p_service_date+1 ELSE p_service_date END)::date+interval '1 month - 1 day'))::integer
      = CASE WHEN extract(dow FROM p_service_date)=6 THEN p_service_date+1 ELSE p_service_date END
  ELSE ceil(extract(day FROM CASE WHEN extract(dow FROM p_service_date)=6 THEN p_service_date+1 ELSE p_service_date END)/7.0)::integer=(p_rule).ordinal END
  ELSE false END
ELSE false END
WHEN 'custom_weekly' THEN (p_rule).effective_from IS NOT NULL AND p_service_date >= (p_rule).effective_from AND COALESCE((p_rule).interval_weeks,0) BETWEEN 1 AND 52 AND extract(dow FROM p_service_date)::smallint=ANY(COALESCE((p_rule).weekdays,'{}'::smallint[])) AND (((p_service_date-date_trunc('week',(p_rule).effective_from)::date)/7)%(p_rule).interval_weeks::integer)=0
ELSE false END END;
$function$;
CREATE OR REPLACE FUNCTION public.gms_availability_rule_matches(p_pattern text,p_service_date date,p_weekday smallint,p_ordinal smallint)
RETURNS boolean LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path TO 'pg_catalog'
AS $function$
SELECT CASE p_pattern
WHEN 'weekday' THEN extract(dow FROM p_service_date) BETWEEN 1 AND 5
WHEN 'saturday' THEN extract(dow FROM p_service_date)=6
WHEN 'sunday' THEN extract(dow FROM p_service_date)=0
WHEN 'first_week' THEN extract(day FROM p_service_date) BETWEEN 1 AND 7
WHEN 'second_week' THEN extract(day FROM p_service_date) BETWEEN 8 AND 14
WHEN 'third_week' THEN extract(day FROM p_service_date) BETWEEN 15 AND 21
WHEN 'last_week' THEN extract(day FROM p_service_date)>=22
WHEN 'month_edges' THEN extract(day FROM p_service_date)<=3 OR extract(day FROM p_service_date)>extract(day FROM (date_trunc('month',p_service_date)+interval '1 month - 1 day'))-3
WHEN 'nth_weekday' THEN extract(dow FROM p_service_date)=p_weekday AND CASE WHEN p_ordinal=5 THEN extract(day FROM p_service_date)::integer+7>extract(day FROM (date_trunc('month',p_service_date)+interval '1 month - 1 day'))::integer ELSE ceil(extract(day FROM p_service_date)/7.0)::integer=p_ordinal END
WHEN 'weekend_occurrence' THEN CASE WHEN extract(dow FROM p_service_date) IN (0,6) THEN
  CASE WHEN extract(month FROM p_service_date)=extract(month FROM CASE WHEN extract(dow FROM p_service_date)=6 THEN p_service_date+1 ELSE p_service_date END)
         AND extract(year FROM p_service_date)=extract(year FROM CASE WHEN extract(dow FROM p_service_date)=6 THEN p_service_date+1 ELSE p_service_date END)
  THEN CASE WHEN p_ordinal=5 THEN
    (date_trunc('month',CASE WHEN extract(dow FROM p_service_date)=6 THEN p_service_date+1 ELSE p_service_date END)::date+interval '1 month - 1 day')::date
      - extract(dow FROM (date_trunc('month',CASE WHEN extract(dow FROM p_service_date)=6 THEN p_service_date+1 ELSE p_service_date END)::date+interval '1 month - 1 day'))::integer
      = CASE WHEN extract(dow FROM p_service_date)=6 THEN p_service_date+1 ELSE p_service_date END
  ELSE ceil(extract(day FROM CASE WHEN extract(dow FROM p_service_date)=6 THEN p_service_date+1 ELSE p_service_date END)/7.0)::integer=p_ordinal END
  ELSE false END
ELSE false END
ELSE false END;
$function$;
REVOKE ALL ON FUNCTION public.gms_availability_rule_matches(public.servant_availability_rules,date) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.gms_availability_rule_matches(text,date,smallint,smallint) FROM PUBLIC,anon,authenticated,service_role;
COMMIT;