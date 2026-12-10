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
  v_admin record;
  v_event_key text;
BEGIN
  -- Bulk rows are handled once by the statement-level trigger below.
  IF NEW.submission_group_id IS NOT NULL THEN
    RETURN NEW;
  END IF;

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

CREATE OR REPLACE FUNCTION public.gms_notify_bulk_availability_submission()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_group record;
  v_servant_count integer;
  v_date_count integer;
  v_status_count integer;
  v_status_label text;
  v_servant_label text;
  v_first_date date;
  v_last_date date;
  v_notes text;
  v_admin record;
  v_event_key text;
BEGIN
  -- The transition table contains every row written by this INSERT or UPDATE
  -- statement. Querying the base table below gives the complete saved date
  -- range, not just the first row encountered by an AFTER ROW trigger.
  IF auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.role = 'admin'
  ) THEN
    RETURN NULL;
  END IF;

  FOR v_group IN
    SELECT DISTINCT new_rows.submission_group_id
    FROM new_rows
    WHERE new_rows.submission_group_id IS NOT NULL
  LOOP
    SELECT
      count(DISTINCT av.servant_id)::integer,
      count(DISTINCT av.service_date)::integer,
      min(av.service_date),
      max(av.service_date),
      count(DISTINCT av.status::text)::integer,
      string_agg(DISTINCT nullif(btrim(coalesce(av.notes, '')), ''), '; ')
    INTO
      v_servant_count,
      v_date_count,
      v_first_date,
      v_last_date,
      v_status_count,
      v_notes
    FROM public.servant_availability av
    WHERE av.submission_group_id = v_group.submission_group_id;

    SELECT string_agg(DISTINCT s.full_name, ', ' ORDER BY s.full_name)
    INTO v_servant_label
    FROM public.servants s
    WHERE s.id IN (
      SELECT DISTINCT av.servant_id
      FROM public.servant_availability av
      WHERE av.submission_group_id = v_group.submission_group_id
    );

    SELECT max(av.status::text)
    INTO v_status_label
    FROM public.servant_availability av
    WHERE av.submission_group_id = v_group.submission_group_id;

    v_status_label := CASE
      WHEN v_status_count <> 1 THEN 'multiple availability statuses'
      ELSE CASE v_status_label
        WHEN 'unavailable' THEN 'Unavailable'
        WHEN 'prefer_not' THEN 'Prefer not to serve'
        ELSE 'Available'
      END
    END;

    v_event_key := 'availability-bulk-submission:' ||
      v_group.submission_group_id::text;

    FOR v_admin IN
      SELECT p.id
      FROM public.profiles p
      WHERE p.role = 'admin'
    LOOP
      PERFORM public.gms_emit_serving_notification(
        v_admin.id,
        'Bulk availability submitted',
        coalesce(v_servant_label, v_servant_count::text || ' servants') ||
          ' submitted ' || v_status_label ||
          ' for ' || v_date_count || ' date' || CASE WHEN v_date_count = 1 THEN '' ELSE 's' END ||
          ' from ' || to_char(v_first_date, 'DD Mon YYYY') ||
          CASE WHEN v_last_date IS DISTINCT FROM v_first_date
            THEN ' to ' || to_char(v_last_date, 'DD Mon YYYY')
            ELSE ''
          END ||
          CASE WHEN nullif(btrim(coalesce(v_notes, '')), '') IS NOT NULL
            THEN '. Note: ' || v_notes
            ELSE '.'
          END,
        'availability',
        v_event_key || ':' || v_admin.id::text,
        NULL,
        NULL
      );
    END LOOP;
  END LOOP;

  RETURN NULL;
END;
$function$;

REVOKE ALL ON FUNCTION public.gms_notify_availability_submission()
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.gms_notify_bulk_availability_submission()
  FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS gms_notify_availability_submission_trigger
  ON public.servant_availability;
DROP TRIGGER IF EXISTS gms_notify_bulk_availability_insert_trigger
  ON public.servant_availability;
DROP TRIGGER IF EXISTS gms_notify_bulk_availability_update_trigger
  ON public.servant_availability;

-- Single-date records keep the existing one-row notification behavior.
CREATE TRIGGER gms_notify_availability_submission_trigger
AFTER INSERT OR UPDATE ON public.servant_availability
FOR EACH ROW
EXECUTE FUNCTION public.gms_notify_availability_submission();

-- Bulk summaries run after the complete DML statement, so every date in the
-- submission is visible before its single administrator notification is built.
CREATE TRIGGER gms_notify_bulk_availability_insert_trigger
AFTER INSERT ON public.servant_availability
REFERENCING NEW TABLE AS new_rows
FOR EACH STATEMENT
EXECUTE FUNCTION public.gms_notify_bulk_availability_submission();

CREATE TRIGGER gms_notify_bulk_availability_update_trigger
AFTER UPDATE ON public.servant_availability
REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows
FOR EACH STATEMENT
EXECUTE FUNCTION public.gms_notify_bulk_availability_submission();

COMMENT ON FUNCTION public.gms_notify_availability_submission() IS
  'Creates one admin notification for each single dated availability change.';
COMMENT ON FUNCTION public.gms_notify_bulk_availability_submission() IS
  'Creates one complete admin summary notification per bulk availability submission after all rows have been written.';
COMMIT;