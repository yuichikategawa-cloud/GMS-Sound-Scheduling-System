-- Keep all scheduled work inactive in the disposable local replay database.
-- pg_cron exposes cron.job as a restricted view; use its supported API rather
-- than attempting direct UPDATEs against that view.
DO $disable_jobs$
DECLARE
  v_job_id bigint;
BEGIN
  FOR v_job_id IN
    SELECT jobid FROM cron.job
  LOOP
    PERFORM cron.alter_job(job_id := v_job_id, active := false);
  END LOOP;
END
$disable_jobs$;
