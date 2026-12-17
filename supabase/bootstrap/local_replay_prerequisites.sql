-- Local replay prerequisite only.
-- The historical setup used a separately configured Vault-backed push dispatcher.
-- Give the timestamped migration a local placeholder job to alter, but keep it
-- inactive so a clean replay can never call a hosted Edge Function.

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

DO $local_dispatch_job$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM cron.job
    WHERE jobname = 'gms-dispatch-web-push'
  ) THEN
    PERFORM cron.schedule(
      'gms-dispatch-web-push',
      '0 0 * * *',
      'SELECT 1;'
    );
  END IF;
END
$local_dispatch_job$;

DO $disable_dispatch$
DECLARE
  v_job_id bigint;
BEGIN
  SELECT jobid INTO v_job_id
  FROM cron.job
  WHERE jobname = 'gms-dispatch-web-push';

  IF v_job_id IS NOT NULL THEN
    PERFORM cron.alter_job(job_id := v_job_id, active := false);
  END IF;
END
$disable_dispatch$;
