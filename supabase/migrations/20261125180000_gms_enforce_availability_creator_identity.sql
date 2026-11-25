-- Authenticated clients cannot spoof availability creator provenance.
-- Service-role/system inserts with no JWT subject retain their supplied creator value.
BEGIN;

CREATE OR REPLACE FUNCTION public.gms_set_availability_creator()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NOT NULL THEN
      NEW.created_by := auth.uid();
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.created_by IS DISTINCT FROM auth.uid()
       AND NOT EXISTS (
         SELECT 1
         FROM public.profiles p
         WHERE p.id = auth.uid()
           AND p.role = 'admin'
       ) THEN
      RAISE EXCEPTION 'This availability record was set by an administrator and cannot be edited by a servant.';
    END IF;
    -- Creator identity is immutable after insertion, including for admins.
    NEW.created_by := OLD.created_by;
  END IF;
  RETURN NEW;
END;
$$;

COMMIT;
