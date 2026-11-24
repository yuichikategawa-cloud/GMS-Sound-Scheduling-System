-- Verify unpublish is silent, publish notifications still enqueue normally,
-- and the grouped publication RPC still aggregates by authenticated user.
BEGIN;

DO $schedule_publication_notification_policy$
DECLARE
  v_recipient_user_id uuid;
  v_unpublish_key text := 'schedule-publication-policy-unpublish:' || txid_current()::text;
  v_publish_key text := 'schedule-publication-policy-publish:' || txid_current()::text;
  v_count bigint;
  v_publish_rpc regprocedure :=
    to_regprocedure('gms_internal.admin_publish_schedules_grouped(uuid,uuid[],text)');
  v_publish_definition text;
  v_emitter regprocedure :=
    to_regprocedure('public.gms_emit_serving_notification(uuid,text,text,text,text,uuid,uuid)');
BEGIN
  SELECT id
    INTO v_recipient_user_id
  FROM public.profiles
  WHERE role = 'servant'
  ORDER BY created_at
  LIMIT 1;

  IF v_recipient_user_id IS NULL THEN
    RAISE EXCEPTION 'A staging servant profile is required for the publication notification regression';
  END IF;

  IF v_publish_rpc IS NULL THEN
    RAISE EXCEPTION 'The private grouped publication RPC is missing';
  END IF;

  IF v_emitter IS NULL THEN
    RAISE EXCEPTION 'The serving notification emitter is missing';
  END IF;

  v_publish_definition := pg_get_functiondef(v_publish_rpc);
  IF position('GROUP BY v.auth_user_id' IN v_publish_definition) = 0 THEN
    RAISE EXCEPTION 'Publish All no longer groups notifications by affected account';
  END IF;

  -- Unpublish must not create an Inbox row or, through its notification trigger,
  -- a push-queue row.
  PERFORM public.gms_emit_serving_notification(
    v_recipient_user_id,
    'Schedule unpublished regression',
    'This message must never be inserted.',
    'schedule_unpublished',
    v_unpublish_key,
    NULL,
    NULL
  );

  SELECT count(*)
    INTO v_count
  FROM public.serving_notifications
  WHERE event_key = v_unpublish_key;

  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Unpublishing unexpectedly created % notification row(s)', v_count;
  END IF;

  -- A subsequent publish still creates one regular notification and one push
  -- queue entry. Duplicate event keys remain idempotent.
  PERFORM public.gms_emit_serving_notification(
    v_recipient_user_id,
    'Schedule published regression',
    'This publish event should be retained.',
    'new_assignment',
    v_publish_key,
    NULL,
    NULL
  );

  PERFORM public.gms_emit_serving_notification(
    v_recipient_user_id,
    'Schedule published regression',
    'Duplicate delivery must be ignored.',
    'new_assignment',
    v_publish_key,
    NULL,
    NULL
  );

  SELECT count(*)
    INTO v_count
  FROM public.serving_notifications
  WHERE event_key = v_publish_key;

  IF v_count <> 1 THEN
    RAISE EXCEPTION 'Publish must retain exactly one notification for the same event key; found %', v_count;
  END IF;

  SELECT count(*)
    INTO v_count
  FROM public.serving_push_queue q
  JOIN public.serving_notifications n ON n.id = q.notification_id
  WHERE n.event_key = v_publish_key;

  IF v_count <> 1 THEN
    RAISE EXCEPTION 'Publish must enqueue exactly one push event for the notification; found %', v_count;
  END IF;
END;
$schedule_publication_notification_policy$;

ROLLBACK;
