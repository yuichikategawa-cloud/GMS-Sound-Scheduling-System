-- Local replay prerequisite only.
-- The historical setup used a separately configured Vault-backed push dispatcher.
-- Give the timestamped migration a local placeholder job to alter, but keep it
-- inactive so a clean replay can never call a hosted Edge Function.

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Reproduce the restricted function ACL defaults expected by later RPC
-- isolation migrations. Preserve explicit authenticated/service_role grants.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM anon;

DO $local_rpc_acl$
DECLARE
  v_function regprocedure;
BEGIN
  FOR v_function IN
    SELECT p.oid::regprocedure
    FROM pg_catalog.pg_proc AS p
    JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prokind = 'f'
      AND p.prosecdef
  LOOP
    EXECUTE pg_catalog.format(
      'REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon',
      v_function
    );
  END LOOP;
END
$local_rpc_acl$;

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
