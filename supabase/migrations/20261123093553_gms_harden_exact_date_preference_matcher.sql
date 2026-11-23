-- Reconcile Production's preference matcher with the final Staging implementation.
-- The earlier parity bundle is already applied in Staging; this additive follow-up
-- is intentionally separate so applied migration history remains immutable.
BEGIN;
DO $preflight$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='servant_serving_preferences' AND column_name='specific_service_date') THEN
   RAISE EXCEPTION 'specific_service_date prerequisite missing; apply the parity bundle first';
 END IF;
 IF to_regprocedure('public.gms_servant_has_specific_date_service_allowance(uuid,date,uuid,text)') IS NULL THEN
   RAISE EXCEPTION 'Exact-date allowance helper missing; apply the parity bundle first';
 END IF;
END; $preflight$;
CREATE OR REPLACE FUNCTION public.gms_servant_matches_preferences(p_servant_id uuid, p_service_date date, p_location_id uuid, p_service_name text, p_start_time time without time zone, p_end_time time without time zone)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_count integer;
  v_dow integer;
BEGIN
  v_dow := extract(dow FROM p_service_date)::integer;

  SELECT count(*) INTO v_count
  FROM public.servant_serving_preferences
  WHERE servant_id = p_servant_id AND active AND rule_type = 'allowed_time_window'
    AND (effective_from IS NULL OR effective_from <= p_service_date)
    AND (effective_until IS NULL OR effective_until >= p_service_date);

  IF v_count > 0 AND NOT EXISTS (
    SELECT 1 FROM public.servant_serving_preferences r
    WHERE r.servant_id = p_servant_id AND r.active AND r.rule_type = 'allowed_time_window'
      AND (r.effective_from IS NULL OR r.effective_from <= p_service_date)
      AND (r.effective_until IS NULL OR r.effective_until >= p_service_date)
      AND (cardinality(r.days_of_week) = 0 OR v_dow = ANY(r.days_of_week))
      AND p_start_time >= r.start_time AND p_end_time <= r.end_time
  ) THEN RETURN false; END IF;

  -- An exact-date allow-list applies only to its matching church/service scope.
  SELECT count(*) INTO v_count
  FROM public.servant_serving_preferences r
  WHERE r.servant_id = p_servant_id AND r.active
    AND r.rule_type = 'allowed_specific_service_date'
    AND r.location_id = p_location_id AND p_service_name = ANY(r.service_names);

  IF v_count > 0 THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.servant_serving_preferences r
      WHERE r.servant_id = p_servant_id AND r.active
        AND r.rule_type = 'allowed_specific_service_date'
        AND r.location_id = p_location_id AND p_service_name = ANY(r.service_names)
        AND r.specific_service_date = p_service_date
    ) THEN RETURN false; END IF;
  ELSE
    SELECT count(*) INTO v_count
    FROM public.servant_serving_preferences
    WHERE servant_id = p_servant_id AND active AND rule_type = 'allowed_service_scope'
      AND (effective_from IS NULL OR effective_from <= p_service_date)
      AND (effective_until IS NULL OR effective_until >= p_service_date);

    IF v_count > 0 AND NOT EXISTS (
      SELECT 1 FROM public.servant_serving_preferences r
      WHERE r.servant_id = p_servant_id AND r.active AND r.rule_type = 'allowed_service_scope'
        AND (r.effective_from IS NULL OR r.effective_from <= p_service_date)
        AND (r.effective_until IS NULL OR r.effective_until >= p_service_date)
        AND r.location_id = p_location_id AND p_service_name = ANY(r.service_names)
    ) THEN RETURN false; END IF;
  END IF;
  RETURN true;
END;
$function$;
ALTER FUNCTION public.gms_servant_matches_preferences(uuid,date,uuid,text,time without time zone,time without time zone) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.gms_servant_matches_preferences(uuid,date,uuid,text,time without time zone,time without time zone) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.gms_servant_matches_preferences(uuid,date,uuid,text,time without time zone,time without time zone) TO postgres;
DO $postflight$ BEGIN
 IF has_function_privilege('anon','public.gms_servant_matches_preferences(uuid,date,uuid,text,time without time zone,time without time zone)','EXECUTE')
 OR has_function_privilege('authenticated','public.gms_servant_matches_preferences(uuid,date,uuid,text,time without time zone,time without time zone)','EXECUTE')
 OR has_function_privilege('service_role','public.gms_servant_matches_preferences(uuid,date,uuid,text,time without time zone,time without time zone)','EXECUTE') THEN
   RAISE EXCEPTION 'Preference matcher remains executable by an API role';
 END IF;
END; $postflight$;
COMMIT;
