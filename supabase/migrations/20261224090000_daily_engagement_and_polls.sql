-- Punnukaran daily engagement analytics and scheduled polls.
create table if not exists public.item_views (
 id bigint generated always as identity primary key,
 item_id bigint not null references public.items(id) on delete cascade,
 visitor_id uuid not null,
 viewed_at timestamptz not null default now(),
 viewed_on date not null default ((now() at time zone 'utc')::date),
 unique(item_id,visitor_id,viewed_on)
);
create index if not exists item_views_viewed_at_idx on public.item_views(viewed_at desc);
create index if not exists item_views_item_day_idx on public.item_views(item_id,viewed_on desc);
alter table public.item_views enable row level security;
create policy "item views public insert" on public.item_views for insert to anon,authenticated
 with check (exists(select 1 from public.items i where i.id=item_id and i.status='published' and i.hidden=false));
create policy "item views admin read" on public.item_views for select to authenticated using ((select private.is_admin()));
grant insert on public.item_views to anon,authenticated;
grant select on public.item_views to authenticated;

create table if not exists public.search_events (
 id bigint generated always as identity primary key,
 category_id bigint not null references public.categories(id) on delete cascade,
 visitor_id uuid not null,
 event_day date not null default ((now() at time zone 'utc')::date),
 created_at timestamptz not null default now(),
 unique(category_id,visitor_id,event_day)
);
create index if not exists search_events_created_at_idx on public.search_events(created_at desc);
alter table public.search_events enable row level security;
create policy "search events public insert" on public.search_events for insert to anon,authenticated
 with check (exists(select 1 from public.categories c where c.id=category_id and c.hidden=false));
create policy "search events admin read" on public.search_events for select to authenticated using ((select private.is_admin()));
grant insert on public.search_events to anon,authenticated;
grant select on public.search_events to authenticated;

create table if not exists public.daily_polls (
 id uuid primary key default gen_random_uuid(),
 question text not null check(char_length(btrim(question)) between 5 and 240),
 options jsonb not null check(jsonb_typeof(options)='array' and jsonb_array_length(options) between 2 and 6),
 starts_at timestamptz not null,
 ends_at timestamptz not null,
 status text not null default 'draft' check(status in ('draft','scheduled','active','ended','cancelled')),
 notification_sent_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check(ends_at>starts_at)
);
create index if not exists daily_polls_schedule_idx on public.daily_polls(status,starts_at,ends_at);
alter table public.daily_polls enable row level security;
create policy "daily polls public active read" on public.daily_polls for select to anon,authenticated
 using(status='active' and starts_at<=now() and ends_at>now());
create policy "daily polls admin manage" on public.daily_polls for all to authenticated
 using((select private.is_admin())) with check((select private.is_admin()));
grant select on public.daily_polls to anon,authenticated;
grant insert,update,delete on public.daily_polls to authenticated;

create table if not exists public.daily_poll_votes (
 id bigint generated always as identity primary key,
 poll_id uuid not null references public.daily_polls(id) on delete cascade,
 option_index integer not null check(option_index>=0),
 voter_id uuid not null,
 created_at timestamptz not null default now(),
 unique(poll_id,voter_id)
);
create index if not exists daily_poll_votes_poll_idx on public.daily_poll_votes(poll_id);
alter table public.daily_poll_votes enable row level security;
revoke all on public.daily_poll_votes from anon,authenticated;

create or replace function public.get_most_viewed_items(p_days integer default 30,p_limit integer default 3)
returns table(id bigint,title text,place text,view_count bigint)
language sql stable security definer set search_path=''
as $$
 select i.id,i.title,coalesce(i.place,''),count(*)::bigint
 from public.items i join public.item_views v on v.item_id=i.id
 where i.status='published' and i.hidden=false
 and v.viewed_at>=now()-make_interval(days=>greatest(1,least(coalesce(p_days,30),90)))
 group by i.id,i.title,i.place order by count(*) desc,i.title
 limit greatest(1,least(coalesce(p_limit,3),5));
$$;
revoke all on function public.get_most_viewed_items(integer,integer) from public;
grant execute on function public.get_most_viewed_items(integer,integer) to anon,authenticated;

create or replace function public.get_popular_search_categories(p_days integer default 30,p_limit integer default 3)
returns table(category_id bigint,name text,search_count bigint)
language sql stable security definer set search_path=''
as $$
 select c.id,c.name,count(*)::bigint
 from public.categories c join public.search_events e on e.category_id=c.id
 where c.hidden=false and e.created_at>=now()-make_interval(days=>greatest(1,least(coalesce(p_days,30),90)))
 group by c.id,c.name order by count(*) desc,c.name
 limit greatest(1,least(coalesce(p_limit,3),5));
$$;
revoke all on function public.get_popular_search_categories(integer,integer) from public;
grant execute on function public.get_popular_search_categories(integer,integer) to anon,authenticated;

create or replace function public.cast_daily_poll_vote(p_poll_id uuid,p_option_index integer,p_voter_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare option_count integer; inserted_id bigint;
begin
 select jsonb_array_length(p.options) into option_count from public.daily_polls p
 where p.id=p_poll_id and p.status='active' and p.starts_at<=now() and p.ends_at>now();
 if option_count is null then return jsonb_build_object('accepted',false,'message','പോൾ ഇപ്പോൾ ലഭ്യമല്ല.'); end if;
 if p_option_index<0 or p_option_index>=option_count or p_voter_id is null then
  return jsonb_build_object('accepted',false,'message','തിരഞ്ഞെടുത്ത ഓപ്ഷൻ ശരിയല്ല.');
 end if;
 insert into public.daily_poll_votes(poll_id,option_index,voter_id) values(p_poll_id,p_option_index,p_voter_id)
 on conflict(poll_id,voter_id) do nothing returning id into inserted_id;
 if inserted_id is null then return jsonb_build_object('accepted',false,'message','ഈ പോളിൽ നിങ്ങൾ ഇതിനകം വോട്ട് ചെയ്തു.'); end if;
 return jsonb_build_object('accepted',true);
end;
$$;
revoke all on function public.cast_daily_poll_vote(uuid,integer,uuid) from public;
grant execute on function public.cast_daily_poll_vote(uuid,integer,uuid) to anon,authenticated;

create or replace function public.get_daily_poll_results(p_poll_id uuid)
returns table(option_index integer,votes_count bigint)
language sql stable security definer set search_path=''
as $$
 select n.option_index,count(v.id)::bigint
 from public.daily_polls p
 cross join lateral generate_series(0,jsonb_array_length(p.options)-1) as n(option_index)
 left join public.daily_poll_votes v on v.poll_id=p.id and v.option_index=n.option_index
 where p.id=p_poll_id and p.status in('active','ended')
 group by n.option_index order by n.option_index;
$$;
revoke all on function public.get_daily_poll_results(uuid) from public;
grant execute on function public.get_daily_poll_results(uuid) to anon,authenticated;

create or replace function private.dispatch_due_poll_pushes()
returns void language plpgsql security definer set search_path=''
as $$
declare p record; hook_secret text;
begin
 update public.daily_polls set status='ended',updated_at=now()
 where status='scheduled' and ends_at<=now();
 update public.daily_polls set status='active',updated_at=now()
 where status='scheduled' and starts_at<=now() and ends_at>now();
 update public.daily_polls set status='ended',updated_at=now()
 where status='active' and ends_at<=now();
 select decrypted_secret into hook_secret from vault.decrypted_secrets
 where name='punnukaran_slider_push_hook' limit 1;
 if hook_secret is null then raise warning 'Poll push secret is not configured'; return; end if;
 for p in select id,question from public.daily_polls
  where status='active' and notification_sent_at is null order by starts_at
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
revoke all on function private.dispatch_due_poll_pushes() from public,anon,authenticated;

create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
do $poll_cron$
begin
 if not exists(select 1 from cron.job where jobname='punnukaran-daily-poll-activation') then
  perform cron.schedule('punnukaran-daily-poll-activation','* * * * *','select private.dispatch_due_poll_pushes();');
 end if;
end
$poll_cron$;
