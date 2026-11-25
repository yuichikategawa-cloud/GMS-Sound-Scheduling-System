-- Reject malformed service names in scoped recurring availability rules.
-- This is additive so environments that already applied the original scope migration
-- can safely receive the stronger integrity constraint without replaying it.
ALTER TABLE public.servant_availability_rules
  DROP CONSTRAINT IF EXISTS servant_availability_rules_service_scope_names_check;

ALTER TABLE public.servant_availability_rules
  ADD CONSTRAINT servant_availability_rules_service_scope_names_check
  CHECK (
    (service_scope_mode = 'all' AND cardinality(service_names) = 0)
    OR
    (
      service_scope_mode IN ('only', 'except')
      AND cardinality(service_names) > 0
      AND array_position(service_names, NULL) IS NULL
      AND array_position(service_names, '') IS NULL
    )
  );
