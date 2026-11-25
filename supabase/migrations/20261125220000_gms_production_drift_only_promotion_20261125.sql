-- Production drift-only promotion candidate (2026-11-25).
-- Canonical function bodies are captured from the live Staging catalog.
--
-- REQUIRED ORDER:
--   1. 20261125180000_gms_enforce_availability_creator_identity.sql (PR #152)
--   2. This migration.
--
-- Scope: availability creator/removal workflow and policy, current multi-service
-- grouped cross-date swap APIs, and first/third/last-week/weekend-occurrence
-- recurring availability patterns.
--
-- Excluded: history-table normalization, existing Production capabilities,
-- legacy single-service grouped-swap overloads, unused weekend-replacement RPC,
-- unrelated D-1/push/auth-link/cron/reminder deltas, Vercel, Edge Functions,
-- secrets, and Staging data copying.
--
-- Existing Production availability rows retain created_by = NULL: historical
-- creator identity cannot be reconstructed safely.

BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '120s';

DO $preflight$
BEGIN
  IF to_regclass('public.servant_availability') IS NULL
     OR to_regclass('public.servant_availability_rules') IS NULL
     OR to_regclass('public.servants') IS NULL
     OR to_regclass('public.profiles') IS NULL
     OR to_regclass('public.serving_requests') IS NULL
     OR to_regclass('public.assignments') IS NULL
     OR to_regclass('public.schedules') IS NULL
     OR to_regclass('public.locations') IS NULL
     OR to_regclass('public.servant_location_roles') IS NULL
     OR to_regclass('public.serving_notifications') IS NULL THEN
    RAISE EXCEPTION 'Preflight failed: required GMS tables are missing.';
  END IF;
  IF to_regnamespace('gms_internal') IS NULL
     OR to_regprocedure('public.is_admin()') IS NULL
     OR to_regprocedure('public.gms_emit_serving_notification(uuid,text,text,text,text,uuid,uuid)') IS NULL
     OR to_regprocedure('public.gms_set_availability_creator()') IS NULL THEN
    RAISE EXCEPTION 'Preflight failed: PR #152 or required helper functions are missing.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.servant_availability_rules'::regclass
      AND conname='servant_availability_rules_pattern_check'
  ) THEN
    RAISE EXCEPTION 'Preflight failed: recurring availability pattern constraint is missing.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.servant_availability_rules
    WHERE pattern NOT IN (
      'weekday','saturday','sunday','first_week','second_week','third_week',
      'last_week','nth_weekday','month_edges','custom_weekly','weekend_occurrence'
    )
  ) THEN
    RAISE EXCEPTION 'Preflight failed: unsupported recurring availability pattern exists.';
  END IF;
END;
$preflight$;

-- 1. Availability ownership. Existing rows are deliberately not backfilled.
ALTER TABLE public.servant_availability
  ADD COLUMN IF NOT EXISTS created_by uuid;

DO $creator_fk$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.servant_availability'::regclass
      AND conname='servant_availability_created_by_fkey'
  ) THEN
    ALTER TABLE public.servant_availability
      ADD CONSTRAINT servant_availability_created_by_fkey
      FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
  END IF;
END;
$creator_fk$;

CREATE INDEX IF NOT EXISTS servant_availability_created_by_idx
  ON public.servant_availability USING btree (created_by);

-- 2. Availability-removal approvals. availability_id intentionally has no FK
-- so the request history survives removal of the underlying availability row.
CREATE TABLE IF NOT EXISTS public.availability_removal_requests (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  availability_id uuid NOT NULL,
  servant_id uuid NOT NULL,
  requested_by uuid NOT NULL,
  service_date date NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by uuid,
  reviewed_at timestamptz,
  CONSTRAINT availability_removal_requests_pkey PRIMARY KEY (id),
  CONSTRAINT availability_removal_requests_availability_id_requested_by__key
    UNIQUE (availability_id, requested_by, status),
  CONSTRAINT availability_removal_requests_status_check
    CHECK (status IN ('pending','approved','declined')),
  CONSTRAINT availability_removal_requests_servant_id_fkey
    FOREIGN KEY (servant_id) REFERENCES public.servants(id) ON DELETE CASCADE,
  CONSTRAINT availability_removal_requests_requested_by_fkey
    FOREIGN KEY (requested_by) REFERENCES auth.users(id) ON DELETE CASCADE,
  CONSTRAINT availability_removal_requests_reviewed_by_fkey
    FOREIGN KEY (reviewed_by) REFERENCES auth.users(id)
);

CREATE INDEX IF NOT EXISTS availability_removal_requests_requested_by_idx
  ON public.availability_removal_requests USING btree (requested_by);
CREATE INDEX IF NOT EXISTS availability_removal_requests_reviewed_by_idx
  ON public.availability_removal_requests USING btree (reviewed_by);
CREATE INDEX IF NOT EXISTS availability_removal_requests_servant_id_idx
  ON public.availability_removal_requests USING btree (servant_id);
CREATE INDEX IF NOT EXISTS availability_removal_requests_status_idx
  ON public.availability_removal_requests USING btree (status, created_at DESC);

-- 3. Current multi-service grouped cross-date swaps.
-- No Staging offer/request rows are copied into Production.
CREATE TABLE IF NOT EXISTS public.grouped_swap_offers (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL,
  target_servant_id uuid NOT NULL,
  target_service_date date NOT NULL,
  target_location_id uuid NOT NULL,
  response_status text NOT NULL DEFAULT 'pending',
  selected_assignment_ids uuid[] NOT NULL DEFAULT '{}'::uuid[],
  responded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  source_assignment_ids uuid[] NOT NULL DEFAULT '{}'::uuid[],
  transaction_snapshot jsonb,
  CONSTRAINT grouped_swap_offers_pkey PRIMARY KEY (id),
  CONSTRAINT grouped_swap_offers_request_id_key UNIQUE (request_id),
  CONSTRAINT grouped_swap_offers_response_status_check
    CHECK (response_status IN ('pending','accepted','declined')),
  CONSTRAINT grouped_swap_offers_check CHECK (
    (response_status='pending' AND cardinality(selected_assignment_ids)=0 AND responded_at IS NULL)
    OR
    (response_status='accepted' AND cardinality(selected_assignment_ids) BETWEEN 1 AND 4 AND responded_at IS NOT NULL)
    OR
    (response_status='declined' AND cardinality(selected_assignment_ids)=0 AND responded_at IS NOT NULL)
  ),
  CONSTRAINT grouped_swap_offers_request_id_fkey
    FOREIGN KEY (request_id) REFERENCES public.serving_requests(id) ON DELETE CASCADE,
  CONSTRAINT grouped_swap_offers_target_servant_id_fkey
    FOREIGN KEY (target_servant_id) REFERENCES public.servants(id),
  CONSTRAINT grouped_swap_offers_target_location_id_fkey
    FOREIGN KEY (target_location_id) REFERENCES public.locations(id)
);

CREATE TABLE IF NOT EXISTS public.grouped_swap_offer_items (
  offer_id uuid NOT NULL,
  target_assignment_id uuid NOT NULL,
  CONSTRAINT grouped_swap_offer_items_pkey PRIMARY KEY (offer_id,target_assignment_id),
  CONSTRAINT grouped_swap_offer_items_target_assignment_id_key UNIQUE (target_assignment_id),
  CONSTRAINT grouped_swap_offer_items_offer_id_fkey
    FOREIGN KEY (offer_id) REFERENCES public.grouped_swap_offers(id) ON DELETE CASCADE,
  CONSTRAINT grouped_swap_offer_items_target_assignment_id_fkey
    FOREIGN KEY (target_assignment_id) REFERENCES public.assignments(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS grouped_swap_offers_target_location_id_idx
  ON public.grouped_swap_offers USING btree (target_location_id);
CREATE INDEX IF NOT EXISTS grouped_swap_offers_target_servant_id_idx
  ON public.grouped_swap_offers USING btree (target_servant_id);

DO $table_shape$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='grouped_swap_offers'
      AND column_name='source_assignment_ids' AND data_type='ARRAY' AND is_nullable='NO'
  ) OR NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='grouped_swap_offers'
      AND column_name='transaction_snapshot' AND data_type='jsonb'
  ) OR NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='grouped_swap_offer_items'
      AND column_name='target_assignment_id' AND data_type='uuid'
  ) THEN
    RAISE EXCEPTION 'Preflight failed: grouped-swap tables do not match reviewed Staging structure.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.availability_removal_requests'::regclass
      AND conname='availability_removal_requests_availability_id_requested_by__key'
  ) THEN
    RAISE EXCEPTION 'Preflight failed: removal-request uniqueness constraint is missing.';
  END IF;
END;
$table_shape$;

-- 4. Recurring availability pattern expansion; preserve all existing scope logic.
ALTER TABLE public.servant_availability_rules
  DROP CONSTRAINT IF EXISTS servant_availability_rules_pattern_check;
ALTER TABLE public.servant_availability_rules
  ADD CONSTRAINT servant_availability_rules_pattern_check
  CHECK (pattern = ANY (ARRAY[
    'weekday'::text,'saturday'::text,'sunday'::text,
    'first_week'::text,'second_week'::text,'third_week'::text,'last_week'::text,
    'nth_weekday'::text,'month_edges'::text,'custom_weekly'::text,
    'weekend_occurrence'::text
  ]));

-- 5. Function bodies captured from the live Staging catalog.
CREATE OR REPLACE FUNCTION public.gms_availability_rule_matches(p_pattern text, p_service_date date, p_weekday smallint, p_ordinal smallint)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
 SET search_path TO 'pg_catalog'
AS $function$;
SELECT CASE p_pattern
WHEN 'weekday' THEN extract(dow FROM p_service_date) BETWEEN 1 AND 5
WHEN 'saturday' THEN extract(dow FROM p_service_date)=6
WHEN 'sunday' THEN extract(dow FROM p_service_date)=0
WHEN 'first_week' THEN extract(day FROM p_service_date) BETWEEN 1 AND 7
WHEN 'second_week' THEN extract(day FROM p_service_date) BETWEEN 8 AND 14
WHEN 'third_week' THEN extract(day FROM p_service_date) BETWEEN 15 AND 21
WHEN 'last_week' THEN extract(day FROM p_service_date)>=22
WHEN 'month_edges' THEN extract(day FROM p_service_date)<=3 OR extract(day FROM p_service_date)>extract(day FROM (date_trunc('month',p_service_date)+interval '1 month - 1 day'))-3
WHEN 'nth_weekday' THEN extract(dow FROM p_service_date)=p_weekday AND CASE WHEN p_ordinal=5 THEN extract(day FROM p_service_date)::integer+7>extract(day FROM (date_trunc('month',p_service_date)+interval '1 month - 1 day'))::integer ELSE ceil(extract(day FROM p_service_date)/7.0)::integer=p_ordinal END
WHEN 'weekend_occurrence' THEN CASE WHEN extract(dow FROM p_service_date) IN (0,6) THEN
  CASE WHEN extract(month FROM p_service_date)=extract(month FROM CASE WHEN extract(dow FROM p_service_date)=6 THEN p_service_date+1 ELSE p_service_date END)
         AND extract(year FROM p_service_date)=extract(year FROM CASE WHEN extract(dow FROM p_service_date)=6 THEN p_service_date+1 ELSE p_service_date END)
  THEN CASE WHEN p_ordinal=5 THEN
    (date_trunc('month',CASE WHEN extract(dow FROM p_service_date)=6 THEN p_service_date+1 ELSE p_service_date END)::date+interval '1 month - 1 day')::date
      - extract(dow FROM (date_trunc('month',CASE WHEN extract(dow FROM p_service_date)=6 THEN p_service_date+1 ELSE p_service_date END)::date+interval '1 month - 1 day'))::integer
      = CASE WHEN extract(dow FROM p_service_date)=6 THEN p_service_date+1 ELSE p_service_date END
  ELSE ceil(extract(day FROM CASE WHEN extract(dow FROM p_service_date)=6 THEN p_service_date+1 ELSE p_service_date END)/7.0)::integer=p_ordinal END
  ELSE false END
ELSE false END
ELSE false END;
$function$;


CREATE OR REPLACE FUNCTION public.gms_availability_rule_matches(p_rule servant_availability_rules, p_service_date date)
 RETURNS boolean
 LANGUAGE sql
 STABLE PARALLEL SAFE
 SET search_path TO 'pg_catalog'
AS $function$;
SELECT CASE WHEN EXISTS (SELECT 1 FROM public.servant_availability av WHERE av.servant_id=(p_rule).servant_id AND av.service_date=p_service_date AND av.status='available') THEN false
ELSE CASE (p_rule).pattern
WHEN 'weekday' THEN extract(dow FROM p_service_date) BETWEEN 1 AND 5
WHEN 'saturday' THEN extract(dow FROM p_service_date)=6
WHEN 'sunday' THEN extract(dow FROM p_service_date)=0
WHEN 'first_week' THEN extract(day FROM p_service_date) BETWEEN 1 AND 7
WHEN 'second_week' THEN extract(day FROM p_service_date) BETWEEN 8 AND 14
WHEN 'third_week' THEN extract(day FROM p_service_date) BETWEEN 15 AND 21
WHEN 'last_week' THEN extract(day FROM p_service_date)>=22
WHEN 'month_edges' THEN extract(day FROM p_service_date)<=3 OR extract(day FROM p_service_date)>extract(day FROM (date_trunc('month',p_service_date)+interval '1 month - 1 day'))-3
WHEN 'nth_weekday' THEN extract(dow FROM p_service_date)=(p_rule).weekday AND CASE WHEN (p_rule).ordinal=5 THEN extract(day FROM p_service_date)::integer+7>extract(day FROM (date_trunc('month',p_service_date)+interval '1 month - 1 day'))::integer ELSE ceil(extract(day FROM p_service_date)/7.0)::integer=(p_rule).ordinal END
WHEN 'weekend_occurrence' THEN CASE WHEN extract(dow FROM p_service_date) IN (0,6) THEN
  CASE WHEN extract(month FROM p_service_date)=extract(month FROM CASE WHEN extract(dow FROM p_service_date)=6 THEN p_service_date+1 ELSE p_service_date END)
         AND extract(year FROM p_service_date)=extract(year FROM CASE WHEN extract(dow FROM p_service_date)=6 THEN p_service_date+1 ELSE p_service_date END)
  THEN CASE WHEN (p_rule).ordinal=5 THEN
    (date_trunc('month',CASE WHEN extract(dow FROM p_service_date)=6 THEN p_service_date+1 ELSE p_service_date END)::date+interval '1 month - 1 day')::date
      - extract(dow FROM (date_trunc('month',CASE WHEN extract(dow FROM p_service_date)=6 THEN p_service_date+1 ELSE p_service_date END)::date+interval '1 month - 1 day'))::integer
      = CASE WHEN extract(dow FROM p_service_date)=6 THEN p_service_date+1 ELSE p_service_date END
  ELSE ceil(extract(day FROM CASE WHEN extract(dow FROM p_service_date)=6 THEN p_service_date+1 ELSE p_service_date END)/7.0)::integer=(p_rule).ordinal END
  ELSE false END
ELSE false END
WHEN 'custom_weekly' THEN (p_rule).effective_from IS NOT NULL AND p_service_date >= (p_rule).effective_from AND COALESCE((p_rule).interval_weeks,0) BETWEEN 1 AND 52 AND extract(dow FROM p_service_date)::smallint=ANY(COALESCE((p_rule).weekdays,'{}'::smallint[])) AND (((p_service_date-date_trunc('week',(p_rule).effective_from)::date)/7)%(p_rule).interval_weeks::integer)=0
ELSE false END END;
$function$;


CREATE OR REPLACE FUNCTION public.gms_notify_availability_submission()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$;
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


CREATE OR REPLACE FUNCTION public.gms_notify_admin_availability_removal_request()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$;
DECLARE
  v_name text;
  v_admin record;
BEGIN
  SELECT s.full_name INTO v_name FROM public.servants s WHERE s.id = NEW.servant_id;
  FOR v_admin IN SELECT p.id FROM public.profiles p WHERE p.role = 'admin' LOOP
    PERFORM public.gms_emit_serving_notification(
      v_admin.id,
      'Availability removal requested',
      coalesce(v_name, 'A servant') || ' requested removal of an administrator-set availability record for ' ||
      to_char(NEW.service_date, 'DD Mon YYYY') || '. Please review the request.',
      'availability',
      'availability-removal:' || NEW.id::text || ':' || v_admin.id::text,
      NULL,
      NULL
    );
  END LOOP;
  RETURN NEW;
END;
$function$;


CREATE OR REPLACE FUNCTION public.gms_notify_availability_removal_decision()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$;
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


CREATE OR REPLACE FUNCTION public.request_availability_removal(p_availability_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$;
DECLARE
  v_row public.servant_availability%ROWTYPE;
  v_servant_auth_user_id uuid;
  v_request_id uuid;
BEGIN
  SELECT * INTO v_row
  FROM public.servant_availability
  WHERE id = p_availability_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Availability record no longer exists.'; END IF;

  SELECT s.auth_user_id INTO v_servant_auth_user_id
  FROM public.servants s WHERE s.id = v_row.servant_id;
  IF v_servant_auth_user_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'You can only request removal of your own availability record.';
  END IF;
  IF v_row.created_by IS NOT DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'This is your own record. You can remove it directly.';
  END IF;
  IF v_row.created_by IS NULL THEN
    RAISE EXCEPTION 'The creator of this older record is unknown. Please contact an administrator.';
  END IF;

  INSERT INTO public.availability_removal_requests
    (availability_id, servant_id, requested_by, service_date)
  VALUES (v_row.id, v_row.servant_id, auth.uid(), v_row.service_date)
  ON CONFLICT (availability_id, requested_by, status) DO NOTHING
  RETURNING id INTO v_request_id;

  IF v_request_id IS NULL THEN
    SELECT id INTO v_request_id FROM public.availability_removal_requests
    WHERE availability_id = p_availability_id AND requested_by = auth.uid() AND status = 'pending'
    ORDER BY created_at DESC LIMIT 1;
  END IF;
  RETURN v_request_id;
END;
$function$;


CREATE OR REPLACE FUNCTION public.admin_review_availability_removal(p_request_id uuid, p_approve boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$;
DECLARE
  v_request public.availability_removal_requests%ROWTYPE;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin') THEN
    RAISE EXCEPTION 'Administrator approval is required.';
  END IF;

  SELECT * INTO v_request FROM public.availability_removal_requests
  WHERE id = p_request_id AND status = 'pending' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'This removal request has already been reviewed.'; END IF;

  UPDATE public.availability_removal_requests
  SET status = CASE WHEN p_approve THEN 'approved' ELSE 'declined' END,
      reviewed_by = auth.uid(), reviewed_at = now()
  WHERE id = p_request_id;

  IF p_approve THEN
    DELETE FROM public.servant_availability
    WHERE id = v_request.availability_id AND servant_id = v_request.servant_id;
  END IF;
END;
$function$;


CREATE OR REPLACE FUNCTION gms_internal.capture_grouped_swap_offer_snapshot()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'gms_internal'
AS $function$;
DECLARE v_request public.serving_requests%rowtype; v_requester_name text; v_recipient_name text;
BEGIN
  SELECT * INTO v_request FROM public.serving_requests WHERE id=NEW.request_id;
  SELECT full_name INTO v_requester_name FROM public.servants WHERE id=v_request.requester_servant_id;
  SELECT full_name INTO v_recipient_name FROM public.servants WHERE id=NEW.target_servant_id;
  SELECT jsonb_build_object(
    'requester_servant_id',v_request.requester_servant_id,'requester_name',coalesce(v_requester_name,'Unknown servant'),
    'recipient_servant_id',NEW.target_servant_id,'recipient_name',coalesce(v_recipient_name,'Unknown servant'),
    'request_id',NEW.request_id,'created_at',NEW.created_at,
    'source_services',coalesce((SELECT jsonb_agg(jsonb_build_object('assignment_id',a.id,'schedule_id',s.id,'service_name',s.service_name,'service_date',s.service_date,'location_id',s.location_id,'location_name',l.name,'role',a.role,'start_time',s.start_time,'end_time',s.end_time,'original_servant_id',a.servant_id) ORDER BY s.start_time,a.id) FROM unnest(coalesce(NEW.source_assignment_ids,ARRAY[v_request.assignment_id]::uuid[])) ids(id) JOIN public.assignments a ON a.id=ids.id JOIN public.schedules s ON s.id=a.schedule_id JOIN public.locations l ON l.id=s.location_id),'[]'::jsonb),
    'recipient_services','[]'::jsonb
  ) INTO NEW.transaction_snapshot;
  RETURN NEW;
END $function$;


CREATE OR REPLACE FUNCTION gms_internal.enforce_complete_grouped_swap_acceptance()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'gms_internal'
AS $function$;
DECLARE
  v_total integer;
  v_selected integer;
  v_valid integer;
BEGIN
  IF NEW.response_status='accepted' AND OLD.response_status='pending' THEN
    SELECT count(*) INTO v_total FROM public.grouped_swap_offer_items WHERE offer_id=NEW.id;
    SELECT count(DISTINCT x),count(*) FILTER (WHERE i.target_assignment_id IS NOT NULL)
      INTO v_selected,v_valid
    FROM unnest(coalesce(NEW.selected_assignment_ids,'{}'::uuid[])) x
    LEFT JOIN public.grouped_swap_offer_items i
      ON i.offer_id=NEW.id AND i.target_assignment_id=x;
    IF v_total NOT BETWEEN 1 AND 4 OR v_selected<>v_total
       OR v_valid<>cardinality(coalesce(NEW.selected_assignment_ids,'{}'::uuid[])) THEN
      RAISE EXCEPTION 'A grouped swap must be accepted in full. Partial acceptance is not allowed.';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;


CREATE OR REPLACE FUNCTION gms_internal.notify_grouped_swap_offer_created()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'gms_internal'
AS $function$;
DECLARE
  v_target_user uuid;
  v_schedule_id uuid;
BEGIN
  SELECT auth_user_id INTO v_target_user FROM public.servants WHERE id=NEW.target_servant_id;
  SELECT s.id INTO v_schedule_id
  FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
  WHERE a.servant_id=NEW.target_servant_id
    AND s.service_date=NEW.target_service_date
    AND s.location_id=NEW.target_location_id
    AND s.status='published'
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>now()
  ORDER BY s.start_time,a.id LIMIT 1;

  PERFORM public.gms_emit_serving_notification(
    v_target_user,
    'Grouped swap offer received',
    'A servant has offered a complete grouped service exchange for '||
      NEW.target_service_date::text||'. Open your Inbox to accept the entire offer or decline it.',
    'swap',
    'grouped-swap-offer:'||NEW.id::text,
    v_schedule_id,
    NEW.request_id
  );
  RETURN NEW;
END;
$function$;


CREATE OR REPLACE FUNCTION gms_internal.refresh_grouped_swap_snapshot_recipient_services()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'gms_internal'
AS $function$;
BEGIN
 UPDATE public.grouped_swap_offers o SET transaction_snapshot=jsonb_set(coalesce(o.transaction_snapshot,'{}'::jsonb),'{recipient_services}',
  coalesce((SELECT jsonb_agg(jsonb_build_object('assignment_id',a.id,'schedule_id',s.id,'service_name',s.service_name,'service_date',s.service_date,'location_id',s.location_id,'location_name',l.name,'role',a.role,'start_time',s.start_time,'end_time',s.end_time,'original_servant_id',a.servant_id) ORDER BY s.start_time,a.id) FROM public.grouped_swap_offer_items i JOIN public.assignments a ON a.id=i.target_assignment_id JOIN public.schedules s ON s.id=a.schedule_id JOIN public.locations l ON l.id=s.location_id WHERE i.offer_id=NEW.offer_id),'[]'::jsonb),true)
 WHERE o.id=NEW.offer_id;
 RETURN NEW;
END $function$;


CREATE OR REPLACE FUNCTION gms_internal.is_grouped_swap_recipient(p_request_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$;
  SELECT EXISTS (
    SELECT 1
    FROM public.grouped_swap_offers o
    JOIN public.servants s ON s.id=o.target_servant_id
    WHERE o.request_id=p_request_id
      AND s.auth_user_id=(SELECT auth.uid())
      AND coalesce(s.active,false)
  );
$function$;


CREATE OR REPLACE FUNCTION gms_internal.create_grouped_swap_offer(p_source_assignment_ids uuid[], p_target_servant_id uuid, p_target_service_date date, p_target_location_id uuid, p_details text DEFAULT ''::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$;
DECLARE
  v_requester_id uuid;
  v_source public.assignments%rowtype;
  v_source_schedule public.schedules%rowtype;
  v_source_count integer;
  v_target_count integer;
  v_request_id uuid;
  v_offer_id uuid;
  v_expected_ids uuid[];
  v_target_user_id uuid;
  v_target_schedule_id uuid;
BEGIN
  SELECT s.id INTO v_requester_id
  FROM public.servants s
  WHERE s.auth_user_id=auth.uid() AND coalesce(s.active,false)
  LIMIT 1;
  IF v_requester_id IS NULL THEN RAISE EXCEPTION 'Your servant profile is unavailable'; END IF;
  IF coalesce(cardinality(p_source_assignment_ids),0) NOT BETWEEN 1 AND 4
     OR (SELECT count(DISTINCT x) FROM unnest(p_source_assignment_ids) x) <> cardinality(p_source_assignment_ids) THEN
    RAISE EXCEPTION 'Select between one and four different services for your offer';
  END IF;

  SELECT a.* INTO v_source
  FROM public.assignments a
  WHERE a.id=p_source_assignment_ids[1] AND a.servant_id=v_requester_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Your source assignment is no longer available'; END IF;
  SELECT * INTO v_source_schedule FROM public.schedules
  WHERE id=v_source.schedule_id FOR UPDATE;
  IF v_source_schedule.status<>'published'
     OR (v_source_schedule.service_date+v_source_schedule.start_time) AT TIME ZONE 'Asia/Jakarta'<=now() THEN
    RAISE EXCEPTION 'Your source service must still be published and in the future';
  END IF;

  SELECT array_agg(a.id ORDER BY s.start_time,a.id) INTO v_expected_ids
  FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
  WHERE a.servant_id=v_requester_id
    AND s.service_date=v_source_schedule.service_date
    AND s.location_id=v_source_schedule.location_id
    AND s.status='published'
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>now()
    AND a.id=ANY(p_source_assignment_ids);
  IF v_expected_ids IS DISTINCT FROM p_source_assignment_ids THEN
    RAISE EXCEPTION 'Selected services must be in chronological order at the same church and date';
  END IF;
  SELECT count(*) INTO v_source_count
  FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
  WHERE a.id=ANY(p_source_assignment_ids) AND a.servant_id=v_requester_id
    AND s.service_date=v_source_schedule.service_date AND s.location_id=v_source_schedule.location_id
    AND s.status='published'
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>now();
  IF v_source_count<>cardinality(p_source_assignment_ids) THEN
    RAISE EXCEPTION 'One or more selected services are no longer available';
  END IF;
  IF p_target_service_date=v_source_schedule.service_date THEN RAISE EXCEPTION 'Choose a different service date'; END IF;
  IF EXISTS (
    SELECT 1 FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.servant_id=v_requester_id AND s.service_date=v_source_schedule.service_date
      AND s.location_id<>v_source_schedule.location_id
  ) THEN RAISE EXCEPTION 'You already have an assignment at another church on the source date'; END IF;
  IF EXISTS (
    SELECT 1 FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.servant_id=p_target_servant_id AND s.service_date=p_target_service_date
      AND s.location_id<>p_target_location_id
  ) THEN RAISE EXCEPTION 'The selected servant already has an assignment at another church on the target date'; END IF;
  -- Validate the post-swap same-day locations before notifying the recipient.
  -- The requester must not retain a different-church assignment on the date
  -- they would receive, and the recipient must not retain one on the date
  -- they would receive the requester's bundle.
  IF EXISTS (
    SELECT 1 FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.servant_id=v_requester_id
      AND s.service_date=p_target_service_date
      AND s.location_id<>p_target_location_id
  ) THEN
    RAISE EXCEPTION 'You already have a service at another church on the date you would receive this swap';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.servant_id=p_target_servant_id
      AND s.service_date=v_source_schedule.service_date
      AND s.location_id<>v_source_schedule.location_id
  ) THEN
    RAISE EXCEPTION 'The selected servant already has a service at another church on the date they would receive your service';
  END IF;

  SELECT count(*) INTO v_target_count
  FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
  WHERE a.servant_id=p_target_servant_id AND s.service_date=p_target_service_date
    AND s.location_id=p_target_location_id AND s.status='published'
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>now();
  IF v_target_count NOT BETWEEN 1 AND 4 THEN
    RAISE EXCEPTION 'The selected servant must have between one and four upcoming published services at that church and date';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.serving_requests r
    WHERE r.status='pending' AND (
      r.assignment_id=ANY(p_source_assignment_ids)
      OR r.target_assignment_id IN (
        SELECT a.id FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
        WHERE a.servant_id=p_target_servant_id AND s.service_date=p_target_service_date AND s.location_id=p_target_location_id
      )
    )
  ) THEN RAISE EXCEPTION 'A pending request already involves one of these assignments'; END IF;

  INSERT INTO public.serving_requests
    (schedule_id,assignment_id,requester_servant_id,request_type,details,status,target_schedule_id,target_assignment_id,target_servant_id)
  SELECT v_source.schedule_id,v_source.id,v_requester_id,'swap',coalesce(p_details,''),'pending',s.id,a.id,p_target_servant_id
  FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
  WHERE a.servant_id=p_target_servant_id AND s.service_date=p_target_service_date
    AND s.location_id=p_target_location_id AND s.status='published'
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>now()
  ORDER BY s.start_time,a.id LIMIT 1 RETURNING id INTO v_request_id;

  INSERT INTO public.grouped_swap_offers
    (request_id,target_servant_id,target_service_date,target_location_id,source_assignment_ids)
  VALUES (v_request_id,p_target_servant_id,p_target_service_date,p_target_location_id,p_source_assignment_ids)
  RETURNING id INTO v_offer_id;

  INSERT INTO public.grouped_swap_offer_items(offer_id,target_assignment_id)
  SELECT v_offer_id,a.id FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
  WHERE a.servant_id=p_target_servant_id AND s.service_date=p_target_service_date
    AND s.location_id=p_target_location_id AND s.status='published'
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>now();
  SELECT auth_user_id INTO v_target_user_id FROM public.servants WHERE id=p_target_servant_id;
  SELECT s.id INTO v_target_schedule_id
  FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
  WHERE a.servant_id=p_target_servant_id AND s.service_date=p_target_service_date
    AND s.location_id=p_target_location_id AND s.status='published'
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>now()
  ORDER BY s.start_time,a.id LIMIT 1;
  PERFORM public.gms_emit_serving_notification(
    v_target_user_id,
    'Grouped swap offer received',
    'A servant has offered to exchange their '||v_source_count::text||
      ' selected service(s) at '||coalesce((SELECT name FROM public.locations WHERE id=v_source_schedule.location_id),'their church')||
      ' on '||v_source_schedule.service_date::text||
      '. Open your Inbox to accept all services, choose individual services, or decline.',
    'swap',
    'grouped-swap-offer:'||v_offer_id::text,
    v_target_schedule_id,
    v_request_id
  );
  RETURN v_offer_id;
END;
$function$;


CREATE OR REPLACE FUNCTION gms_internal.respond_grouped_swap_offer(p_offer_id uuid, p_accept boolean, p_selected_assignment_ids uuid[] DEFAULT '{}'::uuid[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$;
DECLARE
  v_offer public.grouped_swap_offers%rowtype;
  v_servant_id uuid;
  
  v_selected_count integer;
BEGIN
  SELECT s.id INTO v_servant_id FROM public.servants s
  WHERE s.auth_user_id=auth.uid() AND coalesce(s.active,false) LIMIT 1;
  SELECT * INTO v_offer FROM public.grouped_swap_offers
  WHERE id=p_offer_id FOR UPDATE;
  IF NOT FOUND OR v_offer.target_servant_id IS DISTINCT FROM v_servant_id
     OR v_offer.response_status <> 'pending' THEN
    RAISE EXCEPTION 'This swap offer is unavailable or no longer awaiting your response';
  END IF;
  IF NOT p_accept THEN
    UPDATE public.grouped_swap_offers SET response_status='declined',
      selected_assignment_ids='{}',responded_at=now() WHERE id=p_offer_id;
    UPDATE public.serving_requests SET status='declined',reviewed_at=now()
    WHERE id=v_offer.request_id AND status='pending';
    RETURN;
  END IF;

  SELECT count(DISTINCT x) INTO v_selected_count
  FROM unnest(coalesce(p_selected_assignment_ids,'{}')) x
  JOIN public.grouped_swap_offer_items i
    ON i.offer_id=p_offer_id AND i.target_assignment_id=x;
  IF v_selected_count < 1 OR v_selected_count > 4
     OR v_selected_count <> cardinality(coalesce(p_selected_assignment_ids,'{}')) THEN
    RAISE EXCEPTION 'Select one or more services from this offer';
  END IF;
  UPDATE public.grouped_swap_offers
  SET response_status='accepted',
      selected_assignment_ids=p_selected_assignment_ids,
      responded_at=now()
  WHERE id=p_offer_id;
END;
$function$;


CREATE OR REPLACE FUNCTION gms_internal.admin_execute_grouped_swap_offer(p_offer_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$;
DECLARE
  v_offer public.grouped_swap_offers%rowtype;
  v_req public.serving_requests%rowtype;
  v_source public.assignments%rowtype;
  v_source_schedule public.schedules%rowtype;
  v_source_ids uuid[];
  v_target_servant_user uuid;
  v_requester_user uuid;
  v_target_schedule_id uuid;
  v_selected_count integer;
  v_source_count integer;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Only administrators can execute swap offers'; END IF;
  SELECT * INTO v_offer FROM public.grouped_swap_offers WHERE id=p_offer_id FOR UPDATE;
  IF NOT FOUND OR v_offer.response_status<>'accepted' THEN
    RAISE EXCEPTION 'The recipient must accept the swap offer before administrator approval';
  END IF;
  SELECT * INTO v_req FROM public.serving_requests WHERE id=v_offer.request_id AND status='pending' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'The swap request is no longer pending'; END IF;

  v_source_ids:=CASE WHEN cardinality(v_offer.source_assignment_ids)>0
    THEN v_offer.source_assignment_ids ELSE ARRAY[v_req.assignment_id]::uuid[] END;
  IF cardinality(v_source_ids) NOT BETWEEN 1 AND 4
     OR (SELECT count(DISTINCT x) FROM unnest(v_source_ids) x)<>cardinality(v_source_ids) THEN
    RAISE EXCEPTION 'The requester service bundle is invalid';
  END IF;
  SELECT a.* INTO v_source FROM public.assignments a
  WHERE a.id=v_source_ids[1] AND a.servant_id=v_req.requester_servant_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'The original assignment is no longer valid'; END IF;
  SELECT * INTO v_source_schedule FROM public.schedules WHERE id=v_source.schedule_id FOR UPDATE;

  SELECT count(*) INTO v_source_count
  FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
  WHERE a.id=ANY(v_source_ids) AND a.servant_id=v_req.requester_servant_id
    AND s.service_date=v_source_schedule.service_date AND s.location_id=v_source_schedule.location_id
    AND s.status='published'
    AND (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'>now();
  IF v_source_count<>cardinality(v_source_ids) THEN
    RAISE EXCEPTION 'One or more requester services changed or are no longer upcoming';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.grouped_swap_offer_items i
    JOIN public.assignments a ON a.id=i.target_assignment_id
    WHERE i.offer_id=p_offer_id AND a.servant_id IS DISTINCT FROM v_offer.target_servant_id
  ) THEN RAISE EXCEPTION 'A target assignment changed after the offer was created'; END IF;
  IF EXISTS (
    SELECT 1 FROM unnest(v_offer.selected_assignment_ids) x
    LEFT JOIN public.grouped_swap_offer_items i ON i.offer_id=p_offer_id AND i.target_assignment_id=x
    WHERE i.target_assignment_id IS NULL
  ) THEN RAISE EXCEPTION 'The accepted selection contains a service outside this offer'; END IF;
  SELECT count(*) INTO v_selected_count FROM unnest(v_offer.selected_assignment_ids);
  IF v_selected_count NOT BETWEEN 1 AND 4 THEN RAISE EXCEPTION 'Invalid selected service count'; END IF;

  IF EXISTS (
    SELECT 1 FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.servant_id=v_req.requester_servant_id AND s.service_date=v_offer.target_service_date
      AND s.location_id<>v_offer.target_location_id
  ) OR EXISTS (
    SELECT 1 FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.servant_id=v_offer.target_servant_id AND s.service_date=v_source_schedule.service_date
      AND s.location_id<>v_source_schedule.location_id
  ) THEN RAISE EXCEPTION 'The grouped swap would create a same-day assignment at another church'; END IF;

  IF EXISTS (
    SELECT 1 FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.servant_id=v_req.requester_servant_id
      AND s.service_date IN (v_offer.target_service_date-1,v_offer.target_service_date+1)
  ) OR EXISTS (
    SELECT 1 FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.servant_id=v_offer.target_servant_id
      AND s.service_date IN (v_source_schedule.service_date-1,v_source_schedule.service_date+1)
  ) THEN RAISE EXCEPTION 'The grouped swap would violate the no-consecutive-days serving rule'; END IF;

  IF (
    SELECT count(*) FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.servant_id=v_req.requester_servant_id AND s.service_date=v_offer.target_service_date
      AND a.id<>ALL(v_offer.selected_assignment_ids)
  )+v_selected_count>4 THEN
    RAISE EXCEPTION 'The grouped swap would exceed four services for the requester on the target date';
  END IF;
  IF (
    SELECT count(*) FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.servant_id=v_offer.target_servant_id AND s.service_date=v_source_schedule.service_date
      AND a.id<>ALL(v_source_ids)
  )+cardinality(v_source_ids)>4 THEN
    RAISE EXCEPTION 'The grouped swap would exceed four services for the recipient on the source date';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.id=ANY(v_source_ids) AND NOT EXISTS (
      SELECT 1 FROM public.servant_location_roles lr
      WHERE lr.servant_id=v_offer.target_servant_id AND lr.location_id=s.location_id AND lr.role=a.role
    )
  ) OR EXISTS (
    SELECT 1 FROM public.assignments a JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.id=ANY(v_offer.selected_assignment_ids) AND NOT EXISTS (
      SELECT 1 FROM public.servant_location_roles lr
      WHERE lr.servant_id=v_req.requester_servant_id AND lr.location_id=s.location_id AND lr.role=a.role
    )
  ) THEN RAISE EXCEPTION 'A servant is not qualified for one or more incoming roles at the destination church'; END IF;

  PERFORM s.id FROM public.schedules s JOIN public.assignments a ON a.schedule_id=s.id
  WHERE a.id=ANY(v_source_ids) OR a.id=ANY(v_offer.selected_assignment_ids)
  ORDER BY s.id FOR UPDATE OF s;
  PERFORM a.id FROM public.assignments a
  WHERE a.id=ANY(v_source_ids) OR a.id=ANY(v_offer.selected_assignment_ids)
  ORDER BY a.id FOR UPDATE;

  IF EXISTS (
    SELECT 1 FROM unnest(v_source_ids) source_id
    LEFT JOIN public.assignments a ON a.id=source_id
    LEFT JOIN public.schedules s ON s.id=a.schedule_id
    WHERE a.id IS NULL OR a.servant_id IS DISTINCT FROM v_req.requester_servant_id
      OR s.service_date IS DISTINCT FROM v_source_schedule.service_date
      OR s.location_id IS DISTINCT FROM v_source_schedule.location_id
      OR s.status<>'published'
      OR (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'<=now()
  ) OR EXISTS (
    SELECT 1 FROM unnest(v_offer.selected_assignment_ids) target_id
    LEFT JOIN public.grouped_swap_offer_items i ON i.offer_id=p_offer_id AND i.target_assignment_id=target_id
    LEFT JOIN public.assignments a ON a.id=target_id
    LEFT JOIN public.schedules s ON s.id=a.schedule_id
    WHERE i.target_assignment_id IS NULL OR a.id IS NULL
      OR a.servant_id IS DISTINCT FROM v_offer.target_servant_id
      OR s.service_date IS DISTINCT FROM v_offer.target_service_date
      OR s.location_id IS DISTINCT FROM v_offer.target_location_id
      OR s.status<>'published'
      OR (s.service_date+s.start_time) AT TIME ZONE 'Asia/Jakarta'<=now()
  ) THEN RAISE EXCEPTION 'One or more assignments changed while preparing the grouped swap'; END IF;

  UPDATE public.assignments SET servant_id=v_req.requester_servant_id,confirmation_status='pending'
  WHERE id=ANY(v_offer.selected_assignment_ids);
  UPDATE public.assignments SET servant_id=v_offer.target_servant_id,confirmation_status='pending'
  WHERE id=ANY(v_source_ids);

  SELECT auth_user_id INTO v_target_servant_user FROM public.servants WHERE id=v_offer.target_servant_id;
  SELECT auth_user_id INTO v_requester_user FROM public.servants WHERE id=v_req.requester_servant_id;
  SELECT schedule_id INTO v_target_schedule_id FROM public.assignments
  WHERE id=ANY(v_offer.selected_assignment_ids) ORDER BY schedule_id LIMIT 1;
  IF v_target_servant_user IS NOT NULL THEN
    INSERT INTO public.serving_notifications(recipient_user_id,title,body,notification_type,schedule_id,is_read,event_key)
    VALUES(v_target_servant_user,'Grouped swap completed',
      'Your accepted swap was completed. You received the requester’s selected service bundle.',
      'swap',v_source.schedule_id,false,'grouped-swap-target:'||p_offer_id::text)
    ON CONFLICT(event_key) WHERE event_key IS NOT NULL DO NOTHING;
  END IF;
  IF v_requester_user IS NOT NULL THEN
    INSERT INTO public.serving_notifications(recipient_user_id,title,body,notification_type,schedule_id,is_read,event_key)
    VALUES(v_requester_user,'Grouped swap completed',
      'Your accepted swap was completed. Review all updated assignments in your schedule.',
      'swap',v_target_schedule_id,false,'grouped-swap-requester:'||p_offer_id::text)
    ON CONFLICT(event_key) WHERE event_key IS NOT NULL DO NOTHING;
  END IF;
  UPDATE public.serving_requests SET status='approved',reviewed_by=auth.uid(),reviewed_at=now()
  WHERE id=v_req.id;
END;
$function$;


CREATE OR REPLACE FUNCTION public.create_grouped_swap_offer(p_source_assignment_ids uuid[], p_target_servant_id uuid, p_target_service_date date, p_target_location_id uuid, p_details text DEFAULT ''::text)
 RETURNS uuid
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$;
  SELECT gms_internal.create_grouped_swap_offer($1,$2,$3,$4,$5)
$function$;


CREATE OR REPLACE FUNCTION public.respond_grouped_swap_offer(p_offer_id uuid, p_accept boolean, p_selected_assignment_ids uuid[] DEFAULT '{}'::uuid[])
 RETURNS void
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ SELECT gms_internal.respond_grouped_swap_offer($1,$2,$3) $function$;


CREATE OR REPLACE FUNCTION public.admin_execute_grouped_swap_offer(p_offer_id uuid)
 RETURNS void
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$;
  SELECT gms_internal.admin_execute_grouped_swap_offer($1)
$function$;



-- Explicit stable ownership for all promoted functions.
ALTER FUNCTION public.gms_availability_rule_matches(text,date,smallint,smallint) OWNER TO postgres;
ALTER FUNCTION public.gms_availability_rule_matches(public.servant_availability_rules,date) OWNER TO postgres;
ALTER FUNCTION public.gms_notify_availability_submission() OWNER TO postgres;
ALTER FUNCTION public.gms_notify_admin_availability_removal_request() OWNER TO postgres;
ALTER FUNCTION public.gms_notify_availability_removal_decision() OWNER TO postgres;
ALTER FUNCTION public.request_availability_removal(uuid) OWNER TO postgres;
ALTER FUNCTION public.admin_review_availability_removal(uuid,boolean) OWNER TO postgres;
ALTER FUNCTION gms_internal.capture_grouped_swap_offer_snapshot() OWNER TO postgres;
ALTER FUNCTION gms_internal.enforce_complete_grouped_swap_acceptance() OWNER TO postgres;
ALTER FUNCTION gms_internal.notify_grouped_swap_offer_created() OWNER TO postgres;
ALTER FUNCTION gms_internal.refresh_grouped_swap_snapshot_recipient_services() OWNER TO postgres;
ALTER FUNCTION gms_internal.is_grouped_swap_recipient(uuid) OWNER TO postgres;
ALTER FUNCTION gms_internal.create_grouped_swap_offer(uuid[],uuid,date,uuid,text) OWNER TO postgres;
ALTER FUNCTION gms_internal.respond_grouped_swap_offer(uuid,boolean,uuid[]) OWNER TO postgres;
ALTER FUNCTION gms_internal.admin_execute_grouped_swap_offer(uuid) OWNER TO postgres;
ALTER FUNCTION public.create_grouped_swap_offer(uuid[],uuid,date,uuid,text) OWNER TO postgres;
ALTER FUNCTION public.respond_grouped_swap_offer(uuid,boolean,uuid[]) OWNER TO postgres;
ALTER FUNCTION public.admin_execute_grouped_swap_offer(uuid) OWNER TO postgres;

-- 6. Function ACLs. Trigger helpers remain non-callable as RPCs.
REVOKE ALL ON FUNCTION public.gms_availability_rule_matches(text,date,smallint,smallint)
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.gms_availability_rule_matches(public.servant_availability_rules,date)
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.gms_notify_availability_submission()
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.gms_notify_admin_availability_removal_request()
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.gms_notify_availability_removal_decision()
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.gms_set_availability_creator()
  FROM PUBLIC, anon, authenticated, service_role;

REVOKE ALL ON FUNCTION gms_internal.capture_grouped_swap_offer_snapshot()
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION gms_internal.enforce_complete_grouped_swap_acceptance()
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION gms_internal.notify_grouped_swap_offer_created()
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION gms_internal.refresh_grouped_swap_snapshot_recipient_services()
  FROM PUBLIC, anon, authenticated, service_role;

REVOKE ALL ON FUNCTION gms_internal.is_grouped_swap_recipient(uuid)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION gms_internal.is_grouped_swap_recipient(uuid) TO authenticated;

REVOKE ALL ON FUNCTION gms_internal.create_grouped_swap_offer(uuid[],uuid,date,uuid,text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION gms_internal.create_grouped_swap_offer(uuid[],uuid,date,uuid,text)
  TO authenticated;

REVOKE ALL ON FUNCTION gms_internal.respond_grouped_swap_offer(uuid,boolean,uuid[])
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION gms_internal.respond_grouped_swap_offer(uuid,boolean,uuid[])
  TO authenticated, service_role;

REVOKE ALL ON FUNCTION gms_internal.admin_execute_grouped_swap_offer(uuid)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION gms_internal.admin_execute_grouped_swap_offer(uuid)
  TO authenticated;

REVOKE ALL ON FUNCTION public.create_grouped_swap_offer(uuid[],uuid,date,uuid,text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_grouped_swap_offer(uuid[],uuid,date,uuid,text)
  TO authenticated;
REVOKE ALL ON FUNCTION public.respond_grouped_swap_offer(uuid,boolean,uuid[])
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.respond_grouped_swap_offer(uuid,boolean,uuid[])
  TO authenticated;
REVOKE ALL ON FUNCTION public.admin_execute_grouped_swap_offer(uuid)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_execute_grouped_swap_offer(uuid)
  TO authenticated;

REVOKE ALL ON FUNCTION public.request_availability_removal(uuid)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.request_availability_removal(uuid)
  TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.admin_review_availability_removal(uuid,boolean)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_review_availability_removal(uuid,boolean)
  TO authenticated, service_role;

-- 7. RLS and table access.
ALTER TABLE public.availability_removal_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grouped_swap_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grouped_swap_offer_items ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.availability_removal_requests FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.availability_removal_requests TO authenticated;
GRANT ALL ON TABLE public.availability_removal_requests TO service_role;
REVOKE ALL ON TABLE public.grouped_swap_offers FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.grouped_swap_offer_items FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.grouped_swap_offers TO authenticated;
GRANT SELECT ON TABLE public.grouped_swap_offer_items TO authenticated;
GRANT ALL ON TABLE public.grouped_swap_offers TO service_role;
GRANT ALL ON TABLE public.grouped_swap_offer_items TO service_role;

DROP POLICY IF EXISTS "admins and servants read availability removal requests"
  ON public.availability_removal_requests;
CREATE POLICY "admins and servants read availability removal requests"
  ON public.availability_removal_requests FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id=(SELECT auth.uid()) AND p.role='admin'
    )
    OR requested_by=(SELECT auth.uid())
  );

DROP POLICY IF EXISTS "swap participants and admins read grouped offers"
  ON public.grouped_swap_offers;
CREATE POLICY "swap participants and admins read grouped offers"
  ON public.grouped_swap_offers FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.serving_requests r
      JOIN public.servants s ON s.id=r.requester_servant_id
      WHERE r.id=grouped_swap_offers.request_id
        AND s.auth_user_id=(SELECT auth.uid())
    )
    OR EXISTS (
      SELECT 1 FROM public.servants s
      WHERE s.id=grouped_swap_offers.target_servant_id
        AND s.auth_user_id=(SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "swap participants and admins read grouped offer items"
  ON public.grouped_swap_offer_items;
CREATE POLICY "swap participants and admins read grouped offer items"
  ON public.grouped_swap_offer_items FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.grouped_swap_offers o
      JOIN public.serving_requests r ON r.id=o.request_id
      JOIN public.servants s ON s.id=r.requester_servant_id
      WHERE o.id=grouped_swap_offer_items.offer_id
        AND s.auth_user_id=(SELECT auth.uid())
    )
    OR EXISTS (
      SELECT 1
      FROM public.grouped_swap_offers o
      JOIN public.servants s ON s.id=o.target_servant_id
      WHERE o.id=grouped_swap_offer_items.offer_id
        AND s.auth_user_id=(SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "admins and servants read serving requests" ON public.serving_requests;
DROP POLICY IF EXISTS "admins requesters and swap recipients read serving requests" ON public.serving_requests;
CREATE POLICY "admins requesters and swap recipients read serving requests"
  ON public.serving_requests FOR SELECT TO authenticated
  USING (
    gms_internal.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.servants s
      WHERE s.id=serving_requests.requester_servant_id
        AND s.auth_user_id=(SELECT auth.uid())
    )
    OR gms_internal.is_grouped_swap_recipient(id)
  );

-- Critical correction: permissive policies OR together; both legacy variants
-- must be removed before installing the creator-scoped DELETE policy.
DROP POLICY IF EXISTS "admins and servants delete availability" ON public.servant_availability;
DROP POLICY IF EXISTS "servants delete own availability records" ON public.servant_availability;
DROP POLICY IF EXISTS "admins and creators delete availability" ON public.servant_availability;
CREATE POLICY "admins and creators delete availability"
  ON public.servant_availability FOR DELETE TO authenticated
  USING (
    gms_internal.is_admin()
    OR (
      created_by=(SELECT auth.uid())
      AND EXISTS (
        SELECT 1 FROM public.servants s
        WHERE s.id=servant_availability.servant_id
          AND s.auth_user_id=(SELECT auth.uid())
      )
    )
  );

-- 8. Recreate only triggers belonging to promoted capabilities.
DROP TRIGGER IF EXISTS gms_set_availability_creator_trigger ON public.servant_availability;
CREATE TRIGGER gms_set_availability_creator_trigger
  BEFORE INSERT OR UPDATE ON public.servant_availability
  FOR EACH ROW EXECUTE FUNCTION public.gms_set_availability_creator();

DROP TRIGGER IF EXISTS gms_notify_availability_submission_trigger ON public.servant_availability;
CREATE TRIGGER gms_notify_availability_submission_trigger
  AFTER INSERT OR UPDATE OF servant_id,service_date,status,notes
  ON public.servant_availability
  FOR EACH ROW EXECUTE FUNCTION public.gms_notify_availability_submission();

DROP TRIGGER IF EXISTS gms_notify_admin_availability_removal_request_trigger
  ON public.availability_removal_requests;
CREATE TRIGGER gms_notify_admin_availability_removal_request_trigger
  AFTER INSERT ON public.availability_removal_requests
  FOR EACH ROW EXECUTE FUNCTION public.gms_notify_admin_availability_removal_request();

DROP TRIGGER IF EXISTS gms_notify_availability_removal_decision_trigger
  ON public.availability_removal_requests;
CREATE TRIGGER gms_notify_availability_removal_decision_trigger
  AFTER UPDATE OF status ON public.availability_removal_requests
  FOR EACH ROW EXECUTE FUNCTION public.gms_notify_availability_removal_decision();

DROP TRIGGER IF EXISTS grouped_swap_capture_snapshot ON public.grouped_swap_offers;
CREATE TRIGGER grouped_swap_capture_snapshot
  BEFORE INSERT ON public.grouped_swap_offers
  FOR EACH ROW EXECUTE FUNCTION gms_internal.capture_grouped_swap_offer_snapshot();

DROP TRIGGER IF EXISTS grouped_swap_notify_recipient ON public.grouped_swap_offers;
CREATE TRIGGER grouped_swap_notify_recipient
  AFTER INSERT ON public.grouped_swap_offers
  FOR EACH ROW EXECUTE FUNCTION gms_internal.notify_grouped_swap_offer_created();

DROP TRIGGER IF EXISTS grouped_swap_require_full_acceptance ON public.grouped_swap_offers;
CREATE TRIGGER grouped_swap_require_full_acceptance
  BEFORE UPDATE OF response_status,selected_assignment_ids ON public.grouped_swap_offers
  FOR EACH ROW EXECUTE FUNCTION gms_internal.enforce_complete_grouped_swap_acceptance();

DROP TRIGGER IF EXISTS grouped_swap_refresh_snapshot_items ON public.grouped_swap_offer_items;
CREATE TRIGGER grouped_swap_refresh_snapshot_items
  AFTER INSERT ON public.grouped_swap_offer_items
  FOR EACH ROW EXECUTE FUNCTION gms_internal.refresh_grouped_swap_snapshot_recipient_services();

-- 9. Atomic postconditions.
DO $postflight$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='servant_availability'
      AND column_name='created_by' AND data_type='uuid'
  ) THEN
    RAISE EXCEPTION 'Postflight failed: servant_availability.created_by is missing.';
  END IF;
  IF to_regclass('public.availability_removal_requests') IS NULL
     OR to_regclass('public.grouped_swap_offers') IS NULL
     OR to_regclass('public.grouped_swap_offer_items') IS NULL THEN
    RAISE EXCEPTION 'Postflight failed: a workflow table is missing.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='servant_availability'
      AND policyname='admins and creators delete availability' AND cmd='DELETE'
  ) OR EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='servant_availability'
      AND policyname IN ('admins and servants delete availability','servants delete own availability records')
      AND cmd='DELETE'
  ) THEN
    RAISE EXCEPTION 'Postflight failed: availability DELETE policy is not creator-scoped.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='serving_requests'
      AND policyname='admins requesters and swap recipients read serving requests'
      AND cmd='SELECT'
  ) THEN
    RAISE EXCEPTION 'Postflight failed: grouped-swap recipient request visibility is missing.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.servant_availability_rules'::regclass
      AND conname='servant_availability_rules_pattern_check'
      AND pg_get_constraintdef(oid) LIKE '%weekend_occurrence%'
  ) THEN
    RAISE EXCEPTION 'Postflight failed: weekend-occurrence recurring pattern is missing.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid='public.grouped_swap_offers'::regclass
      AND tgname='grouped_swap_capture_snapshot' AND NOT tgisinternal
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid='public.grouped_swap_offer_items'::regclass
      AND tgname='grouped_swap_refresh_snapshot_items' AND NOT tgisinternal
  ) THEN
    RAISE EXCEPTION 'Postflight failed: grouped-swap history triggers are missing.';
  END IF;
  IF has_function_privilege('anon','public.create_grouped_swap_offer(uuid[],uuid,date,uuid,text)','EXECUTE')
     OR has_function_privilege('anon','public.respond_grouped_swap_offer(uuid,boolean,uuid[])','EXECUTE')
     OR has_function_privilege('anon','public.admin_execute_grouped_swap_offer(uuid)','EXECUTE')
     OR has_function_privilege('anon','public.request_availability_removal(uuid)','EXECUTE')
     OR has_function_privilege('anon','public.admin_review_availability_removal(uuid,boolean)','EXECUTE') THEN
    RAISE EXCEPTION 'Postflight failed: an anonymous RPC grant remains.';
  END IF;
END;
$postflight$;

NOTIFY pgrst, 'reload schema';
COMMIT;
