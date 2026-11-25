BEGIN;

ALTER TABLE public.grouped_swap_offers
  ADD COLUMN IF NOT EXISTS transaction_snapshot jsonb;

CREATE OR REPLACE FUNCTION gms_internal.capture_grouped_swap_offer_snapshot()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, gms_internal
AS $$
DECLARE
  v_request public.serving_requests%rowtype;
  v_requester_name text;
  v_recipient_name text;
  v_snapshot jsonb;
BEGIN
  SELECT * INTO v_request FROM public.serving_requests WHERE id = NEW.request_id;
  SELECT full_name INTO v_requester_name FROM public.servants WHERE id = v_request.requester_servant_id;
  SELECT full_name INTO v_recipient_name FROM public.servants WHERE id = NEW.target_servant_id;

  SELECT jsonb_build_object(
    'requester_servant_id', v_request.requester_servant_id,
    'requester_name', coalesce(v_requester_name, 'Unknown servant'),
    'recipient_servant_id', NEW.target_servant_id,
    'recipient_name', coalesce(v_recipient_name, 'Unknown servant'),
    'request_id', NEW.request_id,
    'created_at', NEW.created_at,
    'source_services', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'assignment_id', a.id, 'schedule_id', s.id,
        'service_name', s.service_name, 'service_date', s.service_date,
        'location_id', s.location_id, 'location_name', l.name,
        'role', a.role, 'start_time', s.start_time, 'end_time', s.end_time,
        'original_servant_id', a.servant_id
      ) ORDER BY s.start_time, a.id)
      FROM unnest(coalesce(NEW.source_assignment_ids, ARRAY[v_request.assignment_id]::uuid[])) ids(id)
      JOIN public.assignments a ON a.id = ids.id
      JOIN public.schedules s ON s.id = a.schedule_id
      JOIN public.locations l ON l.id = s.location_id
    ), '[]'::jsonb),
    'recipient_services', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'assignment_id', a.id, 'schedule_id', s.id,
        'service_name', s.service_name, 'service_date', s.service_date,
        'location_id', s.location_id, 'location_name', l.name,
        'role', a.role, 'start_time', s.start_time, 'end_time', s.end_time,
        'original_servant_id', a.servant_id
      ) ORDER BY s.start_time, a.id)
      FROM public.grouped_swap_offer_items i
      JOIN public.assignments a ON a.id = i.target_assignment_id
      JOIN public.schedules s ON s.id = a.schedule_id
      JOIN public.locations l ON l.id = s.location_id
      WHERE i.offer_id = NEW.id
    ), '[]'::jsonb)
  ) INTO v_snapshot;

  NEW.transaction_snapshot := v_snapshot;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS grouped_swap_capture_snapshot ON public.grouped_swap_offers;
CREATE TRIGGER grouped_swap_capture_snapshot
BEFORE INSERT ON public.grouped_swap_offers
FOR EACH ROW EXECUTE FUNCTION gms_internal.capture_grouped_swap_offer_snapshot();

CREATE OR REPLACE FUNCTION gms_internal.enforce_complete_grouped_swap_acceptance()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public, gms_internal
AS $$
DECLARE
  v_all_ids uuid[];
BEGIN
  IF NEW.response_status = 'accepted' AND OLD.response_status = 'pending' THEN
    SELECT array_agg(target_assignment_id ORDER BY target_assignment_id)
      INTO v_all_ids
    FROM public.grouped_swap_offer_items
    WHERE offer_id = NEW.id;

    IF coalesce(NEW.selected_assignment_ids, '{}'::uuid[]) IS DISTINCT FROM coalesce(v_all_ids, '{}'::uuid[]) THEN
      RAISE EXCEPTION 'A grouped swap must be accepted in full. Partial acceptance is not allowed.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS grouped_swap_require_full_acceptance ON public.grouped_swap_offers;
CREATE TRIGGER grouped_swap_require_full_acceptance
BEFORE UPDATE OF response_status, selected_assignment_ids ON public.grouped_swap_offers
FOR EACH ROW EXECUTE FUNCTION gms_internal.enforce_complete_grouped_swap_acceptance();


CREATE OR REPLACE FUNCTION gms_internal.refresh_grouped_swap_snapshot_recipient_services()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, gms_internal
AS $gms$

BEGIN
  UPDATE public.grouped_swap_offers o
  SET transaction_snapshot = jsonb_set(
    coalesce(o.transaction_snapshot, '{}'::jsonb),
    '{recipient_services}',
    coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'assignment_id', a.id, 'schedule_id', s.id,
        'service_name', s.service_name, 'service_date', s.service_date,
        'location_id', s.location_id, 'location_name', l.name,
        'role', a.role, 'start_time', s.start_time, 'end_time', s.end_time,
        'original_servant_id', a.servant_id
      ) ORDER BY s.start_time, a.id)
      FROM public.grouped_swap_offer_items i
      JOIN public.assignments a ON a.id = i.target_assignment_id
      JOIN public.schedules s ON s.id = a.schedule_id
      JOIN public.locations l ON l.id = s.location_id
      WHERE i.offer_id = NEW.offer_id
    ), '[]'::jsonb),
    true
  )
  WHERE o.id = NEW.offer_id;
  RETURN NEW;
END;
$gms$;

DROP TRIGGER IF EXISTS grouped_swap_refresh_snapshot_items ON public.grouped_swap_offer_items;
CREATE TRIGGER grouped_swap_refresh_snapshot_items
AFTER INSERT ON public.grouped_swap_offer_items
FOR EACH ROW EXECUTE FUNCTION gms_internal.refresh_grouped_swap_snapshot_recipient_services();

COMMIT;