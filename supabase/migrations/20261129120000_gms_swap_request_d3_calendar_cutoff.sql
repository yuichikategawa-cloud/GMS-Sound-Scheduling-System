-- Enforce the D-3 calendar-day cutoff for newly created swap and replacement requests.
-- The cutoff is evaluated using the service calendar in Asia/Jakarta, not the
-- database session timezone or the servant's device timezone.
-- clock_timestamp() is intentional: unlike now(), it is evaluated at trigger
-- execution time, including after any lock wait that crosses the WIB cutoff.
BEGIN;

CREATE OR REPLACE FUNCTION public.gms_enforce_serving_request_d3_cutoff()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_service_date date;
BEGIN
  IF NEW.request_type NOT IN ('swap', 'replacement') THEN
    RETURN NEW;
  END IF;

  SELECT s.service_date INTO v_service_date
  FROM public.schedules s
  WHERE s.id = NEW.schedule_id;

  IF v_service_date IS NULL THEN
    RAISE EXCEPTION 'The original service for this serving request could not be found';
  END IF;

  IF v_service_date < ((clock_timestamp() AT TIME ZONE 'Asia/Jakarta')::date + 3) THEN
    RAISE EXCEPTION 'Swap and replacement requests must be submitted by 11:59 PM WIB on D-3 (three calendar days before the service). The submission window has closed';
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS serving_requests_d3_cutoff ON public.serving_requests;
CREATE TRIGGER serving_requests_d3_cutoff
BEFORE INSERT OR UPDATE OF request_type, schedule_id
ON public.serving_requests
FOR EACH ROW
EXECUTE FUNCTION public.gms_enforce_serving_request_d3_cutoff();

-- Trigger execution does not require exposing this SECURITY DEFINER function as an API.
REVOKE ALL ON FUNCTION public.gms_enforce_serving_request_d3_cutoff()
  FROM PUBLIC, anon, authenticated, service_role;

COMMIT;
