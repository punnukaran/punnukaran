-- Allow the trusted Edge Function service role to read and update slot settings.
grant select, insert, update, delete on table public.settings to service_role;

-- Run independently scheduled admin push slots every minute.
-- The dispatcher uses the service role to read/update the settings JSON.
grant select, update on table public.settings to service_role;

insert into public.settings(key,value)
values ('manual_push_slots','[{"id":1,"status":"draft"},{"id":2,"status":"draft"},{"id":3,"status":"draft"},{"id":4,"status":"draft"},{"id":5,"status":"draft"},{"id":6,"status":"draft"}]')
on conflict (key) do nothing;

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
