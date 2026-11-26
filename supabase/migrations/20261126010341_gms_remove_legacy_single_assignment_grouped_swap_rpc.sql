-- Staging-only cleanup: the current application uses the array-based,
-- multi-service grouped-swap RPC. Remove the obsolete single-assignment
-- overloads so operators do not mistake them for the supported interface.
-- RESTRICT is intentional: fail if any dependent object is introduced later.
DROP FUNCTION IF EXISTS public.create_grouped_swap_offer(uuid, uuid, date, uuid, text) RESTRICT;
DROP FUNCTION IF EXISTS gms_internal.create_grouped_swap_offer(uuid, uuid, date, uuid, text) RESTRICT;

NOTIFY pgrst, 'reload schema';
