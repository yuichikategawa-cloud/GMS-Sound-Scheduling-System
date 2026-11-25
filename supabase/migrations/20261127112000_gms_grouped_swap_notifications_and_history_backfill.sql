CREATE OR REPLACE FUNCTION gms_internal.notify_grouped_swap_offer_created()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, gms_internal
AS $$
DECLARE
  v_target_user uuid;
  v_schedule_id uuid;
BEGIN
  SELECT auth_user_id INTO v_target_user FROM public.servants WHERE id=NEW.target_servant_id;
  SELECT s.id INTO v_schedule_id
  FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
  WHERE a.servant_id=NEW.target_servant_id AND s.service_date=NEW.target_service_date
    AND s.location_id=NEW.target_location_id AND s.status='published'
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>now()
  ORDER BY s.start_time,a.id LIMIT 1;
  PERFORM public.gms_emit_serving_notification(
    v_target_user,'Grouped swap offer received',
    'A servant has offered a complete grouped service exchange for '||NEW.target_service_date::text||
    '. Open your Inbox to accept the entire offer or decline it.',
    'swap','grouped-swap-offer:'||NEW.id::text,v_schedule_id,NEW.request_id
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS grouped_swap_notify_recipient ON public.grouped_swap_offers;
CREATE TRIGGER grouped_swap_notify_recipient AFTER INSERT ON public.grouped_swap_offers
FOR EACH ROW EXECUTE FUNCTION gms_internal.notify_grouped_swap_offer_created();

CREATE OR REPLACE FUNCTION gms_internal.enforce_complete_grouped_swap_acceptance()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public, gms_internal
AS $$
DECLARE v_total integer; v_selected integer; v_valid integer;
BEGIN
  IF NEW.response_status='accepted' AND OLD.response_status='pending' THEN
    SELECT count(*) INTO v_total FROM public.grouped_swap_offer_items WHERE offer_id=NEW.id;
    SELECT count(DISTINCT x),count(*) FILTER (WHERE i.target_assignment_id IS NOT NULL)
      INTO v_selected,v_valid
    FROM unnest(coalesce(NEW.selected_assignment_ids,'{}'::uuid[])) x
    LEFT JOIN public.grouped_swap_offer_items i ON i.offer_id=NEW.id AND i.target_assignment_id=x;
    IF v_total NOT BETWEEN 1 AND 4 OR v_selected<>v_total
       OR v_valid<>cardinality(coalesce(NEW.selected_assignment_ids,'{}'::uuid[])) THEN
      RAISE EXCEPTION 'A grouped swap must be accepted in full. Partial acceptance is not allowed.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

UPDATE public.grouped_swap_offers o
SET transaction_snapshot=jsonb_build_object(
  'requester_servant_id',r.requester_servant_id,
  'requester_name',(SELECT full_name FROM public.servants WHERE id=r.requester_servant_id),
  'recipient_servant_id',o.target_servant_id,
  'recipient_name',(SELECT full_name FROM public.servants WHERE id=o.target_servant_id),
  'request_id',r.id,'created_at',o.created_at,
  'source_services',coalesce((
    SELECT jsonb_agg(jsonb_build_object('assignment_id',a.id,'schedule_id',s.id,'service_name',s.service_name,
      'service_date',s.service_date,'location_id',s.location_id,'location_name',l.name,'role',a.role,
      'start_time',s.start_time,'end_time',s.end_time,'original_servant_id',r.requester_servant_id)
      ORDER BY s.start_time,a.id)
    FROM unnest(coalesce(o.source_assignment_ids,ARRAY[r.assignment_id]::uuid[])) ids(id)
    JOIN public.assignments a ON a.id=ids.id JOIN public.schedules s ON s.id=a.schedule_id
    JOIN public.locations l ON l.id=s.location_id
  ),'[]'::jsonb),
  'recipient_services',coalesce((
    SELECT jsonb_agg(jsonb_build_object('assignment_id',a.id,'schedule_id',s.id,'service_name',s.service_name,
      'service_date',s.service_date,'location_id',s.location_id,'location_name',l.name,'role',a.role,
      'start_time',s.start_time,'end_time',s.end_time,'original_servant_id',o.target_servant_id)
      ORDER BY s.start_time,a.id)
    FROM public.grouped_swap_offer_items i JOIN public.assignments a ON a.id=i.target_assignment_id
    JOIN public.schedules s ON s.id=a.schedule_id JOIN public.locations l ON l.id=s.location_id
    WHERE i.offer_id=o.id
  ),'[]'::jsonb)
)
FROM public.serving_requests r
WHERE r.id=o.request_id AND o.transaction_snapshot IS NULL;
