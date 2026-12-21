-- Punnukaran: isolated storage for Android push registration and idempotency.
create table if not exists public.push_devices (
  token text primary key,
  platform text not null check (platform = 'android'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.push_devices enable row level security;
revoke all on table public.push_devices from anon, authenticated;
grant all on table public.push_devices to service_role;

create table if not exists public.push_notification_events (
  event_id uuid primary key,
  created_at timestamptz not null default now()
);
alter table public.push_notification_events enable row level security;
revoke all on table public.push_notification_events from anon, authenticated;
grant all on table public.push_notification_events to service_role;

do $$
begin
  if not exists (select 1 from vault.secrets where name = 'punnukaran_slider_push_hook') then
    perform vault.create_secret(
      encode(gen_random_bytes(32), 'hex'),
      'punnukaran_slider_push_hook',
      'Authenticates database-triggered home slider push events'
    );
  end if;
end
$$;

create or replace function public.get_push_hook_secret()
returns text language sql security definer set search_path = ''
as $$
  select decrypted_secret from vault.decrypted_secrets
  where name = 'punnukaran_slider_push_hook' limit 1;
$$;
revoke all on function public.get_push_hook_secret() from public, anon, authenticated;
grant execute on function public.get_push_hook_secret() to service_role;

create or replace function public.dispatch_home_slider_push()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  hook_secret text;
  public_anon_key constant text := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBkbW96c2RtY29ibWlmamZydGtxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc0MTY5NDYsImV4cCI6MjExMjk5Mjk0Nn0.YcOTnFdZr1aHyxVUxPZHAikaRYxMJU76-sU75es6wk0';
begin
  select decrypted_secret into hook_secret from vault.decrypted_secrets
  where name = 'punnukaran_slider_push_hook' limit 1;
  if hook_secret is null then
    raise warning 'Punnukaran slider push hook secret is not configured';
    return new;
  end if;
  perform net.http_post(
    url := 'https://pdmozsdmcobmifjfrtkq.supabase.co/functions/v1/push-notifications',
    body := pg_catalog.jsonb_build_object(
      'type', 'UPDATE', 'schema', 'public', 'table', 'settings',
      'record', pg_catalog.to_jsonb(new), 'old_record', pg_catalog.to_jsonb(old),
      'event_id', pg_catalog.gen_random_uuid()::text
    ),
    headers := pg_catalog.jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', public_anon_key,
      'Authorization', 'Bearer ' || public_anon_key,
      'x-slider-secret', hook_secret
    ),
    timeout_milliseconds := 10000
  );
  return new;
end;
$$;
revoke all on function public.dispatch_home_slider_push() from public, anon, authenticated;

drop trigger if exists punnukaran_home_slider_push on public.settings;
create trigger punnukaran_home_slider_push
after update of value on public.settings
for each row
when (
  old.key = 'home_slider_images'
  and new.key = 'home_slider_images'
  and old.value is distinct from new.value
)
execute function public.dispatch_home_slider_push();
