-- Notify the requesting servant when an administrator approves or declines removal.
BEGIN;

CREATE OR REPLACE FUNCTION public.gms_notify_availability_removal_decision()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_title text;
  v_message text;
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status
     AND OLD.status = 'pending'
     AND NEW.status IN ('approved', 'declined') THEN
    v_title := CASE NEW.status
      WHEN 'approved' THEN 'Availability removal approved'
      ELSE 'Availability removal declined'
    END;
    v_message := CASE NEW.status
      WHEN 'approved' THEN 'Your request to remove the administrator-set availability entry for '
      ELSE 'Your request to remove the administrator-set availability entry for '
    END || to_char(NEW.service_date, 'DD Mon YYYY') ||
      CASE NEW.status
        WHEN 'approved' THEN ' was approved. The availability entry has been removed.'
        ELSE ' was declined. The availability entry remains on your schedule.'
      END;

    PERFORM public.gms_emit_serving_notification(
      NEW.requested_by,
      v_title,
      v_message,
      'availability',
      'availability-removal-decision:' || NEW.id::text || ':' || NEW.status,
      NULL,
      NULL
    );
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.gms_notify_availability_removal_decision() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS gms_notify_availability_removal_decision_trigger ON public.availability_removal_requests;
CREATE TRIGGER gms_notify_availability_removal_decision_trigger
AFTER UPDATE OF status ON public.availability_removal_requests
FOR EACH ROW
EXECUTE FUNCTION public.gms_notify_availability_removal_decision();

COMMENT ON FUNCTION public.gms_notify_availability_removal_decision() IS
  'Sends an in-app Inbox notification to the servant after an administrator approves or declines an availability removal request.';

COMMIT;
