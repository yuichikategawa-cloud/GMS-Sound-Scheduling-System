-- Notify every administrator when a servant submits or changes dated availability.
-- The in-app Inbox is the source of truth; the existing notification trigger queues push delivery.
BEGIN;

CREATE OR REPLACE FUNCTION public.gms_notify_availability_submission()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_servant_name text;
  v_status_label text;
  v_admin record;
  v_event_key text;
BEGIN
  -- Avoid generating admin alerts for changes made by an administrator.
  IF auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'
  ) THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE'
     AND OLD.servant_id IS NOT DISTINCT FROM NEW.servant_id
     AND OLD.service_date IS NOT DISTINCT FROM NEW.service_date
     AND OLD.status IS NOT DISTINCT FROM NEW.status
     AND OLD.notes IS NOT DISTINCT FROM NEW.notes THEN
    RETURN NEW;
  END IF;

  SELECT s.full_name INTO v_servant_name
  FROM public.servants s
  WHERE s.id = NEW.servant_id;

  v_status_label := CASE NEW.status
    WHEN 'unavailable' THEN 'Unavailable'
    WHEN 'prefer_not' THEN 'Prefer not to serve'
    ELSE 'Available'
  END;

  v_event_key := 'availability-submission:' || NEW.id::text || ':' || txid_current()::text;

  FOR v_admin IN
    SELECT p.id
    FROM public.profiles p
    WHERE p.role = 'admin'
  LOOP
    PERFORM public.gms_emit_serving_notification(
      v_admin.id,
      'Servant availability updated',
      coalesce(v_servant_name, 'A servant') || ' marked ' || v_status_label ||
        ' for ' || to_char(NEW.service_date, 'DD Mon YYYY') ||
        CASE WHEN nullif(btrim(coalesce(NEW.notes, '')), '') IS NOT NULL
          THEN '. Note: ' || btrim(NEW.notes)
          ELSE '.'
        END,
      'availability',
      v_event_key || ':' || v_admin.id::text,
      NULL,
      NULL
    );
  END LOOP;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.gms_notify_availability_submission() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS gms_notify_availability_submission_trigger ON public.servant_availability;
CREATE TRIGGER gms_notify_availability_submission_trigger
AFTER INSERT OR UPDATE OF servant_id, service_date, status, notes
ON public.servant_availability
FOR EACH ROW
EXECUTE FUNCTION public.gms_notify_availability_submission();

COMMENT ON FUNCTION public.gms_notify_availability_submission() IS
  'Creates one in-app admin notification for each servant-originated dated availability submission/change.';

COMMIT;
