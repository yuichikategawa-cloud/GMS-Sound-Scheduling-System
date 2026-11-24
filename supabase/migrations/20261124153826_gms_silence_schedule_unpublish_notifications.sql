-- Do not notify servants when an administrator returns a published schedule to draft.
-- Publish notifications remain enabled and are still grouped by recipient in
-- gms_internal.admin_publish_schedules_grouped (one event per auth user).

CREATE OR REPLACE FUNCTION public.gms_emit_serving_notification(
  p_user_id uuid,
  p_title text,
  p_body text,
  p_type text,
  p_event_key text,
  p_schedule_id uuid DEFAULT NULL,
  p_request_id uuid DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
  IF p_user_id IS NULL THEN
    RETURN;
  END IF;

  -- Both the single-service trigger and the grouped admin publisher use this
  -- event type for unpublishing. Return before inserting Inbox or push-queue
  -- rows, so unpublish remains completely silent for servants.
  IF p_type = 'schedule_unpublished' THEN
    RETURN;
  END IF;

  INSERT INTO public.serving_notifications(
    recipient_user_id,
    title,
    body,
    notification_type,
    schedule_id,
    request_id,
    event_key
  )
  VALUES (
    p_user_id,
    p_title,
    p_body,
    p_type,
    p_schedule_id,
    p_request_id,
    p_event_key
  )
  ON CONFLICT DO NOTHING;
END;
$function$;
