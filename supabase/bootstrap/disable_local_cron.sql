-- Keep all scheduled work inactive in the disposable local replay database.
-- In particular, never execute the Vault-backed push dispatcher against a hosted URL.
UPDATE cron.job SET active = false;
