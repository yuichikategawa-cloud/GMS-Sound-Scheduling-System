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
    -- This active local placeholder satisfies the later migration guard.
    -- The first tracked dispatcher migration replaces this harmless command
    -- with its normal queue-gated command. The clean replay has no queue rows
    -- and no Vault secrets, so no outbound request can be made. All cron jobs
    -- are disabled again before the local stack is stopped.
    PERFORM cron.schedule(
      'gms-dispatch-web-push',
      '0 0 * * *',
      'SELECT 1;'
    );
  END IF;
END
$local_dispatch_job$;
