-- Add service-level scope to recurring availability restrictions.
-- Existing rows retain the default scope of all services.
ALTER TABLE public.servant_availability_rules
  ADD COLUMN IF NOT EXISTS service_scope_mode text NOT NULL DEFAULT 'all',
  ADD COLUMN IF NOT EXISTS service_names text[] NOT NULL DEFAULT '{}';

ALTER TABLE public.servant_availability_rules
  DROP CONSTRAINT IF EXISTS servant_availability_rules_service_scope_mode_check;

ALTER TABLE public.servant_availability_rules
  ADD CONSTRAINT servant_availability_rules_service_scope_mode_check
  CHECK (service_scope_mode IN ('all', 'only', 'except'));

ALTER TABLE public.servant_availability_rules
  DROP CONSTRAINT IF EXISTS servant_availability_rules_service_scope_names_check;

ALTER TABLE public.servant_availability_rules
  ADD CONSTRAINT servant_availability_rules_service_scope_names_check
  CHECK (
    (service_scope_mode = 'all' AND cardinality(service_names) = 0)
    OR
    (service_scope_mode IN ('only', 'except')
      AND cardinality(service_names) > 0
      AND array_position(service_names, NULL) IS NULL
      AND array_position(service_names, '') IS NULL)
  );
