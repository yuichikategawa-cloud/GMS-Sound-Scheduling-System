-- Production drift-only promotion:
-- Add only the 15 FK-supporting indexes present in Staging but missing from
-- Production. Definitions and names are copied from the Staging catalog.
-- Tables are small in the Production snapshot (largest estimated table:
-- audit_logs ~1.3k rows); regular CREATE INDEX is appropriate here.
-- IF NOT EXISTS makes the migration safe to rehearse in Staging, which already
-- has these exact indexes.

BEGIN;

CREATE INDEX IF NOT EXISTS audit_logs_actor_id_idx
  ON public.audit_logs USING btree (actor_id);

CREATE INDEX IF NOT EXISTS servant_availability_rules_created_by_idx
  ON public.servant_availability_rules USING btree (created_by);

CREATE INDEX IF NOT EXISTS servant_serving_preferences_created_by_idx
  ON public.servant_serving_preferences USING btree (created_by);

CREATE INDEX IF NOT EXISTS servant_serving_preferences_location_id_idx
  ON public.servant_serving_preferences USING btree (location_id);

CREATE INDEX IF NOT EXISTS serving_notifications_request_id_idx
  ON public.serving_notifications USING btree (request_id);

CREATE INDEX IF NOT EXISTS serving_notifications_schedule_id_idx
  ON public.serving_notifications USING btree (schedule_id);

CREATE INDEX IF NOT EXISTS serving_request_reads_user_id_idx
  ON public.serving_request_reads USING btree (user_id);

CREATE INDEX IF NOT EXISTS serving_requests_assignment_id_idx
  ON public.serving_requests USING btree (assignment_id);

CREATE INDEX IF NOT EXISTS serving_requests_replacement_servant_id_idx
  ON public.serving_requests USING btree (replacement_servant_id);

CREATE INDEX IF NOT EXISTS serving_requests_requester_servant_id_idx
  ON public.serving_requests USING btree (requester_servant_id);

CREATE INDEX IF NOT EXISTS serving_requests_reviewed_by_idx
  ON public.serving_requests USING btree (reviewed_by);

CREATE INDEX IF NOT EXISTS serving_requests_target_assignment_id_idx
  ON public.serving_requests USING btree (target_assignment_id);

CREATE INDEX IF NOT EXISTS serving_requests_target_schedule_id_idx
  ON public.serving_requests USING btree (target_schedule_id);

CREATE INDEX IF NOT EXISTS serving_requests_target_servant_id_idx
  ON public.serving_requests USING btree (target_servant_id);

CREATE INDEX IF NOT EXISTS system_settings_updated_by_idx
  ON public.system_settings USING btree (updated_by);

COMMIT;
