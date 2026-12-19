BEGIN;

-- The schedule-bound replacement entry point is also a public invoker wrapper.
-- Its private implementation remains SECURITY DEFINER and performs identity,
-- ownership, date, location and complete-service-block validation.
ALTER FUNCTION public.create_replacement_request_bundle(uuid, uuid[], text) SECURITY INVOKER;
GRANT EXECUTE ON FUNCTION gms_internal.create_replacement_request_bundle(uuid[], text) TO authenticated;
GRANT USAGE ON SCHEMA gms_internal TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
