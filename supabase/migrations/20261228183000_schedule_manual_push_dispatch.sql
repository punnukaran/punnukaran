-- Run independently scheduled admin push slots every minute.
-- The dispatcher is a no-op when none of the six slots is due.
select cron.schedule(
  'manual-push-notification-dispatch',
  '* * * * *',
  $job$
    select net.http_post(
      url := 'https://pdmozsdmcobmifjfrtkq.supabase.co/functions/v1/manual-push-dispatch',
      body := '{}'::jsonb,
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-slider-secret', (
          select decrypted_secret
          from vault.decrypted_secrets
          where name = 'punnukaran_slider_push_hook'
          limit 1
        )
      ),
      timeout_milliseconds := 10000
    );
  $job$
);
