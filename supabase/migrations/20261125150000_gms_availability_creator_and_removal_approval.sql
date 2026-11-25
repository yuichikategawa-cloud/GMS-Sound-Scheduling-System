-- Preserve who created dated availability and require admin approval to remove admin-created records.
BEGIN;

ALTER TABLE public.servant_availability
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.gms_set_availability_creator()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.created_by IS NULL THEN
    NEW.created_by := auth.uid();
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.created_by IS DISTINCT FROM auth.uid()
       AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin') THEN
      RAISE EXCEPTION 'This availability record was set by an administrator and cannot be edited by a servant.';
    END IF;
    NEW.created_by := OLD.created_by;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS gms_set_availability_creator_trigger ON public.servant_availability;
CREATE TRIGGER gms_set_availability_creator_trigger
BEFORE INSERT OR UPDATE ON public.servant_availability
FOR EACH ROW EXECUTE FUNCTION public.gms_set_availability_creator();

CREATE TABLE IF NOT EXISTS public.availability_removal_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  availability_id uuid NOT NULL,
  servant_id uuid NOT NULL REFERENCES public.servants(id) ON DELETE CASCADE,
  requested_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  service_date date NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','declined')),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by uuid REFERENCES auth.users(id),
  reviewed_at timestamptz,
  UNIQUE (availability_id, requested_by, status)
);
CREATE INDEX IF NOT EXISTS availability_removal_requests_status_idx
  ON public.availability_removal_requests(status, created_at DESC);

DROP POLICY IF EXISTS "servants delete own availability records" ON public.servant_availability;
CREATE POLICY "servants delete own availability records"
  ON public.servant_availability FOR DELETE TO authenticated
  USING (
    created_by = auth.uid()
    AND EXISTS (SELECT 1 FROM public.servants s WHERE s.id = servant_availability.servant_id AND s.auth_user_id = auth.uid())
  );

ALTER TABLE public.availability_removal_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admins read availability removal requests" ON public.availability_removal_requests;
CREATE POLICY "admins read availability removal requests"
  ON public.availability_removal_requests FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));
DROP POLICY IF EXISTS "servants read own availability removal requests" ON public.availability_removal_requests;
CREATE POLICY "servants read own availability removal requests"
  ON public.availability_removal_requests FOR SELECT TO authenticated
  USING (requested_by = auth.uid());
REVOKE INSERT, UPDATE, DELETE ON public.availability_removal_requests FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.request_availability_removal(p_availability_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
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
$$;

CREATE OR REPLACE FUNCTION public.admin_review_availability_removal(
  p_request_id uuid,
  p_approve boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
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
$$;

CREATE OR REPLACE FUNCTION public.gms_notify_admin_availability_removal_request()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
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
$$;

DROP TRIGGER IF EXISTS gms_notify_admin_availability_removal_request_trigger ON public.availability_removal_requests;
CREATE TRIGGER gms_notify_admin_availability_removal_request_trigger
AFTER INSERT ON public.availability_removal_requests
FOR EACH ROW EXECUTE FUNCTION public.gms_notify_admin_availability_removal_request();

REVOKE ALL ON FUNCTION public.gms_set_availability_creator() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.gms_notify_admin_availability_removal_request() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.request_availability_removal(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_availability_removal(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.admin_review_availability_removal(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_review_availability_removal(uuid, boolean) TO authenticated;

COMMIT;
