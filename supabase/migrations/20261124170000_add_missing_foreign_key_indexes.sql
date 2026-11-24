-- Add indexes for the 15 foreign keys reported by the Production Performance Advisor.
-- These indexes are deliberately separate from the RLS policy release.
-- All target tables are small in the current Production snapshot; CREATE INDEX is
-- transactional here and avoids the operational complexity of CONCURRENTLY.
DO $$
DECLARE
  expected_fk_count integer;
BEGIN
  SELECT count(*) INTO expected_fk_count
  FROM information_schema.table_constraints tc
  JOIN information_schema.key_column_usage kcu
    ON tc.constraint_name = kcu.constraint_name
   AND tc.constraint_schema = kcu.constraint_schema
  WHERE tc.constraint_type = 'FOREIGN KEY'
    AND tc.table_schema = 'public'
    AND (tc.table_name, kcu.column_name) IN (
      ('audit_logs','actor_id'),
      ('servant_availability_rules','created_by'),
      ('servant_serving_preferences','created_by'),
      ('servant_serving_preferences','location_id'),
      ('serving_notifications','request_id'),
      ('serving_notifications','schedule_id'),
      ('serving_request_reads','user_id'),
      ('serving_requests','assignment_id'),
      ('serving_requests','replacement_servant_id'),
      ('serving_requests','requester_servant_id'),
      ('serving_requests','reviewed_by'),
      ('serving_requests','target_assignment_id'),
      ('serving_requests','target_schedule_id'),
      ('serving_requests','target_servant_id'),
      ('system_settings','updated_by')
    );

  IF expected_fk_count <> 15 THEN
    RAISE EXCEPTION 'Expected 15 targeted foreign keys, found %; aborting index migration', expected_fk_count;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS audit_logs_actor_id_idx
  ON public.audit_logs (actor_id);

CREATE INDEX IF NOT EXISTS servant_availability_rules_created_by_idx
  ON public.servant_availability_rules (created_by);

CREATE INDEX IF NOT EXISTS servant_serving_preferences_created_by_idx
  ON public.servant_serving_preferences (created_by);

CREATE INDEX IF NOT EXISTS servant_serving_preferences_location_id_idx
  ON public.servant_serving_preferences (location_id);

CREATE INDEX IF NOT EXISTS serving_notifications_request_id_idx
  ON public.serving_notifications (request_id);

CREATE INDEX IF NOT EXISTS serving_notifications_schedule_id_idx
  ON public.serving_notifications (schedule_id);

CREATE INDEX IF NOT EXISTS serving_request_reads_user_id_idx
  ON public.serving_request_reads (user_id);

CREATE INDEX IF NOT EXISTS serving_requests_assignment_id_idx
  ON public.serving_requests (assignment_id);

CREATE INDEX IF NOT EXISTS serving_requests_replacement_servant_id_idx
  ON public.serving_requests (replacement_servant_id);

CREATE INDEX IF NOT EXISTS serving_requests_requester_servant_id_idx
  ON public.serving_requests (requester_servant_id);

CREATE INDEX IF NOT EXISTS serving_requests_reviewed_by_idx
  ON public.serving_requests (reviewed_by);

CREATE INDEX IF NOT EXISTS serving_requests_target_assignment_id_idx
  ON public.serving_requests (target_assignment_id);

CREATE INDEX IF NOT EXISTS serving_requests_target_schedule_id_idx
  ON public.serving_requests (target_schedule_id);

CREATE INDEX IF NOT EXISTS serving_requests_target_servant_id_idx
  ON public.serving_requests (target_servant_id);

CREATE INDEX IF NOT EXISTS system_settings_updated_by_idx
  ON public.system_settings (updated_by);
