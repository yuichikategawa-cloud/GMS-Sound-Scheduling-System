-- Align the cross-location assignment guard with the existing private,
-- transaction-scoped capability used by the atomic same-day swap RPC.
-- This is intentionally a narrow function replacement: it does not alter
-- assignments, RPCs, table permissions, or other scheduling guards.

BEGIN;

CREATE OR REPLACE FUNCTION public.prevent_cross_location_same_day_assignment()
RETURNS trigger
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_new_date date;
  v_new_location uuid;
  v_old_date date;
  v_old_servant_id uuid;
BEGIN
  SELECT s.service_date, s.location_id
    INTO v_new_date, v_new_location
  FROM public.schedules s
  WHERE s.id = NEW.schedule_id;

  IF TG_OP = 'UPDATE' THEN
    SELECT s.service_date
      INTO v_old_date
    FROM public.schedules s
    WHERE s.id = OLD.schedule_id;

    v_old_servant_id := OLD.servant_id;
  END IF;

  PERFORM public.gms_lock_assignment_conflict_keys(
    v_old_servant_id,
    v_old_date,
    NEW.servant_id,
    v_new_date
  );

  -- Only the trusted SECURITY DEFINER swap RPC can set this private marker.
  -- Ordinary assignment writes still pass through the cross-location check.
  IF EXISTS (
    SELECT 1
    FROM gms_internal.assignment_operation_context ctx
    WHERE ctx.transaction_id = txid_current()
      AND ctx.allow_same_day_swap
  ) THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.assignments a
    JOIN public.schedules s ON s.id = a.schedule_id
    WHERE a.servant_id = NEW.servant_id
      AND a.id <> NEW.id
      AND s.service_date = v_new_date
      AND s.location_id <> v_new_location
  ) THEN
    RAISE EXCEPTION
      'Serving conflict: this person is already assigned at another church location on %.',
      v_new_date
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$function$;

COMMIT;
