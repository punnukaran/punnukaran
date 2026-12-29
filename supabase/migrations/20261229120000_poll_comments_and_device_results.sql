-- Lightweight community poll comments and privacy-gated results.
alter table public.daily_polls
  add column if not exists notification_enabled boolean not null default true,
  add column if not exists comments_enabled boolean not null default true;

alter table public.daily_polls drop constraint if exists daily_polls_status_check;
alter table public.daily_polls
  add constraint daily_polls_status_check
  check (status in ('draft','scheduled','active','paused','ended','cancelled'));

create table if not exists public.daily_poll_comments (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.daily_polls(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 2 and 60),
  place text not null check (char_length(btrim(place)) between 2 and 100),
  body text not null check (char_length(btrim(body)) between 2 and 800),
  device_id uuid not null,
  status text not null default 'published' check (status in ('published','hidden')),
  created_at timestamptz not null default now()
);
create index if not exists daily_poll_comments_poll_created_idx
  on public.daily_poll_comments(poll_id, created_at desc) where status='published';
create index if not exists daily_poll_comments_device_created_idx
  on public.daily_poll_comments(device_id, created_at desc);

alter table public.daily_poll_comments enable row level security;
grant select, insert on public.daily_poll_comments to anon, authenticated;
grant update, delete on public.daily_poll_comments to authenticated;

drop policy if exists "daily poll comments public read" on public.daily_poll_comments;
create policy "daily poll comments public read"
  on public.daily_poll_comments for select to anon, authenticated
  using (
    status='published' and exists (
      select 1 from public.daily_polls p
      where p.id=poll_id and p.status in ('active','ended')
    )
  );
drop policy if exists "daily poll comments public insert" on public.daily_poll_comments;
create policy "daily poll comments public insert"
  on public.daily_poll_comments for insert to anon, authenticated
  with check (
    status='published'
    and exists (
      select 1 from public.daily_polls p
      where p.id=poll_id and p.status='active'
        and p.comments_enabled=true and p.starts_at<=now() and p.ends_at>now()
    )
  );
drop policy if exists "daily poll comments admin manage" on public.daily_poll_comments;
create policy "daily poll comments admin manage"
  on public.daily_poll_comments for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create or replace function private.enforce_daily_poll_comment_rate_limit()
returns trigger
language plpgsql
security definer
set search_path=''
as $$
declare recent_count integer;
begin
  if new.display_name is null or new.place is null or new.body is null or new.device_id is null then
    raise exception 'പേര്, സ്ഥലം, അഭിപ്രായം എന്നിവ നൽകണം.';
  end if;
  select count(*) into recent_count
  from public.daily_poll_comments c
  where c.device_id=new.device_id
    and c.created_at > now()-interval '60 seconds';
  if recent_count >= 4 then
    raise exception 'കുറച്ച് സമയം കഴിഞ്ഞ് വീണ്ടും കമന്റ് ചെയ്യൂ.';
  end if;
  return new;
end;
$$;
revoke all on function private.enforce_daily_poll_comment_rate_limit() from public, anon, authenticated;
drop trigger if exists daily_poll_comments_rate_limit on public.daily_poll_comments;
create trigger daily_poll_comments_rate_limit
  before insert on public.daily_poll_comments
  for each row execute function private.enforce_daily_poll_comment_rate_limit();

-- Public results are returned only to a device that has already voted.
create or replace function private.get_daily_poll_results(p_poll_id uuid, p_voter_id uuid)
returns table(option_index integer, votes_count bigint)
language sql
stable
security definer
set search_path=''
as $$
  select n.option_index, count(v.id)::bigint
  from public.daily_polls p
  cross join lateral generate_series(0, jsonb_array_length(p.options)-1) as n(option_index)
  left join public.daily_poll_votes v on v.poll_id=p.id and v.option_index=n.option_index
  where p.id=p_poll_id
    and p.status in ('active','ended')
    and exists (
      select 1 from public.daily_poll_votes mine
      where mine.poll_id=p.id and mine.voter_id=p_voter_id
    )
  group by n.option_index
  order by n.option_index;
$$;
revoke all on function private.get_daily_poll_results(uuid,uuid) from public;
grant execute on function private.get_daily_poll_results(uuid,uuid) to anon, authenticated;
create or replace function public.get_daily_poll_results(p_poll_id uuid, p_voter_id uuid)
returns table(option_index integer, votes_count bigint)
language sql
stable
security invoker
set search_path=''
as $$ select * from private.get_daily_poll_results($1,$2); $$;
revoke all on function public.get_daily_poll_results(uuid,uuid) from public;
grant execute on function public.get_daily_poll_results(uuid,uuid) to anon, authenticated;

-- The old one-argument function exposed results before voting; retire public access.
revoke all on function public.get_daily_poll_results(uuid) from public, anon, authenticated;

create or replace function private.get_daily_poll_admin_results(p_poll_id uuid)
returns table(option_index integer, votes_count bigint)
language plpgsql
stable
security definer
set search_path=''
as $$
begin
  if not (select private.is_admin()) then
    raise exception 'Not authorized';
  end if;
  return query
    select n.option_index, count(v.id)::bigint
    from public.daily_polls p
    cross join lateral generate_series(0, jsonb_array_length(p.options)-1) as n(option_index)
    left join public.daily_poll_votes v on v.poll_id=p.id and v.option_index=n.option_index
    where p.id=p_poll_id
    group by n.option_index
    order by n.option_index;
end;
$$;
revoke all on function private.get_daily_poll_admin_results(uuid) from public;
grant execute on function private.get_daily_poll_admin_results(uuid) to authenticated;
create or replace function public.get_daily_poll_admin_results(p_poll_id uuid)
returns table(option_index integer, votes_count bigint)
language sql
stable
security invoker
set search_path=''
as $$ select * from private.get_daily_poll_admin_results($1); $$;
revoke all on function public.get_daily_poll_admin_results(uuid) from public;
grant execute on function public.get_daily_poll_admin_results(uuid) to authenticated;

-- Do not send a push for polls where the administrator disabled notifications.
create or replace function private.dispatch_due_poll_pushes()
returns void
language plpgsql
security definer
set search_path=''
as $$
declare p record; hook_secret text;
begin
  update public.daily_polls set status='ended', updated_at=now()
  where status='scheduled' and ends_at<=now();
  update public.daily_polls set status='active', updated_at=now()
  where status='scheduled' and starts_at<=now() and ends_at>now();
  update public.daily_polls set status='ended', updated_at=now()
  where status='active' and ends_at<=now();

  select decrypted_secret into hook_secret
  from vault.decrypted_secrets
  where name='punnukaran_slider_push_hook'
  limit 1;
  if hook_secret is null then
    raise warning 'Poll push secret is not configured';
    return;
  end if;

  for p in
    select id, question from public.daily_polls
    where status='active' and notification_sent_at is null
      and notification_enabled=true
    order by starts_at
  loop
    perform net.http_post(
      url:='https://pdmozsdmcobmifjfrtkq.supabase.co/functions/v1/push-notifications',
      body:=pg_catalog.jsonb_build_object('action','poll_started','event_id',p.id::text,'question',p.question),
      headers:=pg_catalog.jsonb_build_object('Content-Type','application/json','x-slider-secret',hook_secret),
      timeout_milliseconds:=10000
    );
  end loop;
end;
$$;
revoke all on function private.dispatch_due_poll_pushes() from public, anon, authenticated;
