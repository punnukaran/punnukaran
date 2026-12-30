create or replace function public.is_current_user_admin()
returns boolean
language sql
stable
security invoker
set search_path=''
as $$ select private.is_admin(); $$;
grant execute on function public.is_current_user_admin() to authenticated;

create table if not exists public.event_push_log (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references public.events(id) on delete set null,
  title text not null,
  body text not null,
  sent_count integer not null default 0,
  failed_count integer not null default 0,
  total_devices integer not null default 0,
  actor_id uuid,
  created_at timestamptz not null default now()
);
create index if not exists event_push_log_event_created_idx on public.event_push_log(event_id,created_at desc);
alter table public.event_push_log enable row level security;
drop policy if exists "event push log admin read" on public.event_push_log;
create policy "event push log admin read" on public.event_push_log for select to authenticated using ((select private.is_admin()));
grant select on public.event_push_log to authenticated;
