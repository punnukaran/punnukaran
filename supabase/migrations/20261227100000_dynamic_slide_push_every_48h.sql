-- Send the automatic home-slide push at most once every 48 hours.
-- Supabase runs this job daily at 08:00 Saudi Arabia time (05:00 UTC).

create extension if not exists pg_cron;
create extension if not exists pg_net;

create table if not exists public.dynamic_slide_push_schedule (
  id smallint primary key check (id = 1),
  last_sent_at timestamptz not null
);
alter table public.dynamic_slide_push_schedule enable row level security;
revoke all on table public.dynamic_slide_push_schedule from public, anon, authenticated;
grant all on table public.dynamic_slide_push_schedule to service_role;

create or replace function public.claim_dynamic_slide_push()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  did_claim boolean := false;
begin
  insert into public.dynamic_slide_push_schedule (id, last_sent_at)
  values (1, now())
  on conflict (id) do update
    set last_sent_at = now()
    where public.dynamic_slide_push_schedule.last_sent_at <= now() - interval '48 hours'
  returning true into did_claim;
  return coalesce(did_claim, false);
end;
$$;
revoke all on function public.claim_dynamic_slide_push() from public, anon, authenticated;
grant execute on function public.claim_dynamic_slide_push() to service_role;

do $$
declare
  hook_secret text;
  existing_job bigint;
begin
  select decrypted_secret into hook_secret
  from vault.decrypted_secrets
  where name = 'punnukaran_slider_push_hook'
  limit 1;
  if hook_secret is null then
    raise exception 'Punnukaran push hook secret is not configured in Vault';
  end if;
  for existing_job in
    select jobid from cron.job where jobname = 'punnukaran-dynamic-slide-morning'
  loop
    perform cron.unschedule(existing_job);
  end loop;
  perform cron.schedule(
    'punnukaran-dynamic-slide-morning',
    '0 5 * * *',
    format($job$
      select net.http_post(
        url := 'https://pdmozsdmcobmifjfrtkq.supabase.co/functions/v1/dynamic-home-slide',
        body := '{"action":"scheduled_push"}'::jsonb,
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'x-slider-secret', %L
        ),
        timeout_milliseconds := 10000
      );
    $job$, hook_secret)
  );
end;
$$;
