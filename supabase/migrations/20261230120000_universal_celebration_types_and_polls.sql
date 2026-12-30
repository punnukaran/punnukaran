create table if not exists public.event_types (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,79}$'),
  name text not null,
  name_en text not null default '',
  icon text not null default '🎉',
  is_active boolean not null default true,
  is_custom boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.events add column if not exists event_type_id uuid references public.event_types(id) on delete set null;
create index if not exists events_event_type_id_idx on public.events(event_type_id);

insert into public.event_types (slug,name,name_en,icon,sort_order,is_custom)
values
 ('ramadan','റമദാൻ','Ramadan','🌙',10,false),('eid-al-fitr','ഈദുൽ ഫിത്ർ','Eid al-Fitr','🌙',20,false),
 ('eid-al-adha','ബലിപെരുന്നാൾ','Eid al-Adha','🐑',30,false),('onam','ഓണം','Onam','🌼',40,false),
 ('vishu','വിഷു','Vishu','🌸',50,false),('christmas','ക്രിസ്മസ്','Christmas','🎄',60,false),
 ('easter','ഈസ്റ്റർ','Easter','✝️',70,false),('new-year','പുതുവത്സരം','New Year','🎆',80,false),
 ('pooram','പൂരം','Pooram','🐘',90,false),('utsavam','ഉത്സവം','Utsavam','🪔',100,false),
 ('vela','വേല','Vela','🥁',110,false),('aarattu','ആറാട്ട്','Aarattu','🪷',120,false),
 ('nercha','നേർച്ച','Nercha','🕌',130,false),('perunnal','പെരുന്നാൾ','Perunnal','🌙',140,false),
 ('uroos','ഉറൂസ്','Uroos','🕌',150,false),('church-thirunal','പള്ളി തിരുനാൾ','Church Thirunal','⛪',160,false),
 ('shivaratri','മഹാശിവരാത്രി','Maha Shivaratri','🕉️',170,false),('navaratri','നവരാത്രി','Navaratri','🪔',180,false),
 ('deepavali','ദീപാവലി','Deepavali','🪔',190,false),('kerala-piravi','കേരളപ്പിറവി','Kerala Piravi','🌴',200,false),
 ('republic-day','റിപ്പബ്ലിക് ദിനം','Republic Day','🇮🇳',210,false),('independence-day','സ്വാതന്ത്ര്യദിനം','Independence Day','🇮🇳',220,false),
 ('school-fest','സ്കൂൾ / കോളേജ് ഫെസ്റ്റ്','School / College Fest','🎓',230,false),('cultural-fest','സാംസ്കാരികോത്സവം','Cultural Festival','🎭',240,false),
 ('sports-fest','കായികമേള','Sports Festival','🏆',250,false),('club-event','ക്ലബ് / സംഘടനാ പരിപാടി','Club / Organization Event','🤝',260,false),
 ('other','മറ്റുള്ളവ / പുതിയ തരം','Other / Custom Type','➕',999,true)
on conflict (slug) do update set name=excluded.name,name_en=excluded.name_en,icon=excluded.icon,sort_order=excluded.sort_order,is_custom=excluded.is_custom,updated_at=now();

update public.events e set event_type_id=t.id,updated_at=now()
from public.event_types t
where e.slug='edakkazhiyur-chandanakkudam-nercha-2027' and t.slug='nercha' and e.event_type_id is null;

create table if not exists public.event_polls (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  question text not null check (char_length(question) between 5 and 240),
  options jsonb not null check (jsonb_typeof(options)='array' and jsonb_array_length(options) between 2 and 6),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'draft' check (status in ('draft','published','paused','closed')),
  results_visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index if not exists event_polls_event_active_idx on public.event_polls(event_id,status,starts_at,ends_at);

create table if not exists public.event_poll_votes (
  id bigint generated always as identity primary key,
  poll_id uuid not null references public.event_polls(id) on delete cascade,
  option_index integer not null check (option_index >= 0),
  voter_hash text not null check (voter_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  unique (poll_id,voter_hash)
);
create index if not exists event_poll_votes_poll_idx on public.event_poll_votes(poll_id);

alter table public.event_types enable row level security;
alter table public.event_polls enable row level security;
alter table public.event_poll_votes enable row level security;

drop policy if exists "event types public read" on public.event_types;
create policy "event types public read" on public.event_types for select to anon,authenticated using (is_active or (select private.is_admin()));
drop policy if exists "event types admin all" on public.event_types;
create policy "event types admin all" on public.event_types for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

drop policy if exists "event polls public active read" on public.event_polls;
create policy "event polls public active read" on public.event_polls for select to anon,authenticated using (
 status='published' and starts_at<=now() and ends_at>now()
 and exists (select 1 from public.events e where e.id=event_polls.event_id and e.status='published' and e.ends_at>now())
);
drop policy if exists "event polls admin all" on public.event_polls;
create policy "event polls admin all" on public.event_polls for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

drop policy if exists "event poll votes admin read" on public.event_poll_votes;
create policy "event poll votes admin read" on public.event_poll_votes for select to authenticated using ((select private.is_admin()));

grant select on public.event_types to anon,authenticated;
grant insert,update,delete on public.event_types to authenticated;
grant select on public.event_polls to anon,authenticated;
grant insert,update,delete on public.event_polls to authenticated;
grant select on public.event_poll_votes to authenticated;

create or replace function private.cast_event_poll_vote(p_poll_id uuid,p_option_index integer,p_voter_hash text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare option_count integer; poll_row public.event_polls%rowtype;
begin
 if p_voter_hash is null or p_voter_hash !~ '^[0-9a-f]{64}$' then return jsonb_build_object('success',false,'reason','invalid_device'); end if;
 select * into poll_row from public.event_polls where id=p_poll_id;
 if not found or poll_row.status<>'published' or poll_row.starts_at>now() or poll_row.ends_at<=now() then return jsonb_build_object('success',false,'reason','poll_closed'); end if;
 option_count:=jsonb_array_length(poll_row.options);
 if p_option_index<0 or p_option_index>=option_count then return jsonb_build_object('success',false,'reason','invalid_option'); end if;
 insert into public.event_poll_votes(poll_id,option_index,voter_hash) values(p_poll_id,p_option_index,p_voter_hash) on conflict (poll_id,voter_hash) do nothing;
 if not found then return jsonb_build_object('success',false,'reason','already_voted'); end if;
 return jsonb_build_object('success',true,'reason','recorded');
end; $$;

create or replace function public.cast_event_poll_vote(p_poll_id uuid,p_option_index integer,p_voter_hash text)
returns jsonb language sql security invoker set search_path='' as $$ select private.cast_event_poll_vote($1,$2,$3); $$;

create or replace function private.get_event_poll_results(p_poll_id uuid)
returns table(option_index integer,votes_count bigint)
language sql stable security definer set search_path='' as $$
 select v.option_index,count(*)::bigint from public.event_poll_votes v
 join public.event_polls p on p.id=v.poll_id
 where v.poll_id=p_poll_id and ((p.results_visible and p.ends_at<=now()) or (select private.is_admin()))
 group by v.option_index order by v.option_index;
$$;

create or replace function public.get_event_poll_results(p_poll_id uuid)
returns table(option_index integer,votes_count bigint)
language sql stable security invoker set search_path='' as $$ select * from private.get_event_poll_results($1); $$;

grant usage on schema private to anon,authenticated;
revoke all on function private.cast_event_poll_vote(uuid,integer,text) from public;
grant execute on function private.cast_event_poll_vote(uuid,integer,text) to anon,authenticated;
grant execute on function public.cast_event_poll_vote(uuid,integer,text) to anon,authenticated;
revoke all on function private.get_event_poll_results(uuid) from public;
grant execute on function private.get_event_poll_results(uuid) to anon,authenticated;
grant execute on function public.get_event_poll_results(uuid) to anon,authenticated;
