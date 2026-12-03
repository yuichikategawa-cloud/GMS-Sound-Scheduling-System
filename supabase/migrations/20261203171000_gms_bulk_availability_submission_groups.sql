-- Keep individual date rows for schedule validation while representing one
-- bulk availability action with a shared submission ID in the admin overview
-- and a single notification in the administrator Inbox.
BEGIN;

ALTER TABLE public.servant_availability
  ADD COLUMN IF NOT EXISTS submission_group_id uuid;

CREATE INDEX IF NOT EXISTS servant_availability_submission_group_idx
  ON public.servant_availability(submission_group_id, servant_id, service_date)
  WHERE submission_group_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.gms_notify_availability_submission()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_servant_name text;
  v_status_label text;
  v_group_status text;
  v_servant_count integer;
  v_status_count integer;
  v_admin record;
  v_event_key text;
  v_date_count integer;
  v_first_date date;
  v_last_date date;
BEGIN
  -- Avoid generating admin alerts for changes made by an administrator.
  IF auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.role = 'admin'
  ) THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE'
     AND OLD.servant_id IS NOT DISTINCT FROM NEW.servant_id
     AND OLD.service_date IS NOT DISTINCT FROM NEW.service_date
     AND OLD.status IS NOT DISTINCT FROM NEW.status
     AND OLD.notes IS NOT DISTINCT FROM NEW.notes
     AND OLD.submission_group_id IS NOT DISTINCT FROM NEW.submission_group_id THEN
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

  IF NEW.submission_group_id IS NOT NULL THEN
    -- A bulk action may contain several servants. Aggregate over the whole
    -- submission group and use one idempotency key for the complete action.
    SELECT
      count(DISTINCT av.servant_id)::integer,
      count(DISTINCT av.service_date)::integer,
      min(av.service_date),
      max(av.service_date),
      count(DISTINCT av.status::text)::integer,
      max(av.status::text)
    INTO
      v_servant_count,
      v_date_count,
      v_first_date,
      v_last_date,
      v_status_count,
      v_group_status
    FROM public.servant_availability av
    WHERE av.submission_group_id = NEW.submission_group_id;

    IF v_servant_count = 1 THEN
      SELECT min(s.full_name) INTO v_servant_name
      FROM public.servants s
      WHERE s.id IN (
        SELECT DISTINCT av.servant_id
        FROM public.servant_availability av
        WHERE av.submission_group_id = NEW.submission_group_id
      );
    ELSE
      v_servant_name := v_servant_count::text || ' servants';
    END IF;

    v_status_label := CASE
      WHEN v_status_count <> 1 THEN 'multiple availability statuses'
      ELSE CASE v_group_status
        WHEN 'unavailable' THEN 'Unavailable'
        WHEN 'prefer_not' THEN 'Prefer not to serve'
        ELSE 'Available'
      END
    END;

    v_event_key := 'availability-bulk-submission:' ||
      NEW.submission_group_id::text;
  ELSE
    v_date_count := 1;
    v_first_date := NEW.service_date;
    v_last_date := NEW.service_date;
    v_event_key := 'availability-submission:' || NEW.id::text || ':' || txid_current()::text;
  END IF;

  FOR v_admin IN
    SELECT p.id
    FROM public.profiles p
    WHERE p.role = 'admin'
  LOOP
    PERFORM public.gms_emit_serving_notification(
      v_admin.id,
      CASE WHEN NEW.submission_group_id IS NULL
        THEN 'Servant availability updated'
        ELSE 'Bulk availability submitted'
      END,
      CASE WHEN NEW.submission_group_id IS NULL THEN
        coalesce(v_servant_name, 'A servant') || ' marked ' || v_status_label ||
          ' for ' || to_char(NEW.service_date, 'DD Mon YYYY') ||
          CASE WHEN nullif(btrim(coalesce(NEW.notes, '')), '') IS NOT NULL
            THEN '. Note: ' || btrim(NEW.notes)
            ELSE '.'
          END
      ELSE
        coalesce(v_servant_name, 'A servant') || ' submitted ' || v_status_label ||
          ' for ' || v_date_count || ' date' || CASE WHEN v_date_count = 1 THEN '' ELSE 's' END ||
          ' from ' || to_char(v_first_date, 'DD Mon YYYY') ||
          CASE WHEN v_last_date IS DISTINCT FROM v_first_date
            THEN ' to ' || to_char(v_last_date, 'DD Mon YYYY')
            ELSE ''
          END ||
          CASE WHEN nullif(btrim(coalesce(NEW.notes, '')), '') IS NOT NULL
            THEN '. Note: ' || btrim(NEW.notes)
            ELSE '.'
          END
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

REVOKE ALL ON FUNCTION public.gms_notify_availability_submission()
  FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS gms_notify_availability_submission_trigger
  ON public.servant_availability;

CREATE TRIGGER gms_notify_availability_submission_trigger
AFTER INSERT OR UPDATE OF servant_id, service_date, status, notes, submission_group_id
ON public.servant_availability
FOR EACH ROW
EXECUTE FUNCTION public.gms_notify_availability_submission();

COMMENT ON FUNCTION public.gms_notify_availability_submission() IS
  'Creates one admin notification per bulk availability submission across all selected servants, or one per single dated availability change.';

COMMIT;