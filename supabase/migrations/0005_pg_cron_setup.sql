-- 0005_pg_cron_setup.sql
-- Configures Supabase pg_cron + pg_net to run the 10-minute reminder job
-- and daily retention job (birthdays & 45-day win-back) without Vercel Hobby cron.
--
-- Prerequisites in Supabase Dashboard -> Database -> Extensions:
--   1. Enable `pg_cron`
--   2. Enable `pg_net`
--   3. Store your project URL and CRON_SECRET in Supabase Vault:
--        SELECT vault.create_secret('https://<PROJECT_REF>.supabase.co', 'project_url');
--        SELECT vault.create_secret('<YOUR_CRON_SECRET>', 'cron_secret');

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron')
     AND EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_net') THEN

    -- Remove previous job definitions if re-running
    PERFORM cron.unschedule(jobid)
    FROM cron.job
    WHERE jobname IN ('royal_cut_reminders_10m', 'royal_cut_retention_daily');

    -- Every 10 minutes: invoke Supabase Edge Function `process-reminders`
    PERFORM cron.schedule(
      'royal_cut_reminders_10m',
      '*/10 * * * *',
      $cron$
      SELECT net.http_post(
        url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'project_url')
               || '/functions/v1/process-reminders',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'x-cron-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'cron_secret')
        ),
        body := '{}'::jsonb
      );
      $cron$
    );

    -- Daily at 09:00 IST (03:30 UTC): invoke Supabase Edge Function `daily-retention`
    PERFORM cron.schedule(
      'royal_cut_retention_daily',
      '30 3 * * *',
      $cron$
      SELECT net.http_post(
        url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'project_url')
               || '/functions/v1/daily-retention',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'x-cron-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'cron_secret')
        ),
        body := '{}'::jsonb
      );
      $cron$
    );
  ELSE
    RAISE NOTICE 'pg_cron or pg_net not enabled yet; skipping cron schedule registration.';
  END IF;
END $$;
