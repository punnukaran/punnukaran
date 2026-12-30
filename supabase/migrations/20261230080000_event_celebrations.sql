-- Dedicated, event-scoped celebration system. Does not modify the legacy directory theme fields.
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,100}$'),
  title text not null check (char_length(btrim(title)) between 3 and 180),
  edition_label text not null default '',
  year integer not null,
  venue text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  timezone text not null default 'Asia/Kolkata',
  history text not null default '',
  summary text not null default '',
  background_url text,
  theme jsonb not null default '{"enabled":true,"style":"2d-mosque","primary":"#5b1024","accent":"#d8b65b","surface":"#fff8e9"}'::jsonb,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  show_on_home boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create table if not exists public.event_sights (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 180),
  origin text not null default '',
  description text not null default '',
  features text[] not null default '{}',
  media_urls jsonb not null default '[]'::jsonb,
  sort_order integer not null default 100,
  status text not null default 'draft' check (status in ('draft','published','hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.event_programs (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 2 and 180),
  details text not null default '',
  starts_at timestamptz,
  ends_at timestamptz,
  venue text not null default '',
  sort_order integer not null default 100,
  status text not null default 'draft' check (status in ('draft','published','hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);
create table if not exists public.event_notices (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 2 and 180),
  body text not null default '',
  priority text not null default 'normal' check (priority in ('normal','important','urgent')),
  status text not null default 'draft' check (status in ('draft','published','hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.event_push_schedules (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 2 and 100),
  body text not null check (char_length(btrim(body)) between 2 and 3500),
  scheduled_at timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled','sending','sent','failed','cancelled')),
  sent_at timestamptz,
  sent_count integer not null default 0,
  failed_count integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists event_sights_event_sort_idx on public.event_sights(event_id,status,sort_order);
create index if not exists event_programs_event_sort_idx on public.event_programs(event_id,status,sort_order);
create index if not exists event_notices_event_status_idx on public.event_notices(event_id,status,created_at desc);
create index if not exists event_push_due_idx on public.event_push_schedules(scheduled_at) where status='scheduled';
alter table public.events enable row level security;
alter table public.event_sights enable row level security;
alter table public.event_programs enable row level security;
alter table public.event_notices enable row level security;
alter table public.event_push_schedules enable row level security;
create policy "events public read" on public.events for select to anon, authenticated using (status='published' and ends_at>now());
create policy "events admin all" on public.events for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "event sights public read" on public.event_sights for select to anon, authenticated using (status='published' and exists(select 1 from public.events e where e.id=event_id and e.status='published' and e.ends_at>now()));
create policy "event sights admin all" on public.event_sights for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "event programs public read" on public.event_programs for select to anon, authenticated using (status='published' and exists(select 1 from public.events e where e.id=event_id and e.status='published' and e.ends_at>now()));
create policy "event programs admin all" on public.event_programs for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "event notices public read" on public.event_notices for select to anon, authenticated using (status='published' and exists(select 1 from public.events e where e.id=event_id and e.status='published' and e.ends_at>now()));
create policy "event notices admin all" on public.event_notices for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "event push admin all" on public.event_push_schedules for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
grant select on public.events,public.event_sights,public.event_programs,public.event_notices to anon,authenticated;
grant insert,update,delete,select on public.events,public.event_sights,public.event_programs,public.event_notices,public.event_push_schedules to authenticated;
insert into public.events(slug,title,edition_label,year,venue,starts_at,ends_at,timezone,history,summary,theme,status,show_on_home)
values (
 'edakkazhiyur-chandanakkudam-nercha-2027',
 'എടക്കഴിയൂർ ചന്ദനക്കുടം നേർച്ച','169-ാമത്',2027,'എടക്കഴിയൂർ',
 '2027-01-10 00:00:00+05:30','2027-01-11 23:59:59+05:30','Asia/Kolkata',
 'എടക്കഴിയൂർ ജുമാ മസ്ജിദിന് സമീപം അന്ത്യവിശ്രമം കൊള്ളുന്ന മർഹൂം സയ്യിദ് ഹൈദ്രോസ് ഇമ്പിച്ചിക്കോയ തങ്ങളുടെയും സഹോദരി ബീകുഞ്ഞി ബീവിയുടെയും സ്മരണാർത്ഥം ജാതി മത ഭേദമന്യേ വർഷം തോറും നടത്തപ്പെടുന്ന ആണ്ട് നേർച്ച.',
 'ആനകളും ചെണ്ട-വാദ്യമേളങ്ങളും അകമ്പടിയായി വിവിധ ഭാഗങ്ങളിൽ നിന്നുള്ള ഏകദേശം 21 സംഘടനകളുടെയും ക്ലബ്ബുകളുടെയും കാഴ്ചകൾ ജാറം അങ്കണത്തിലെത്തുന്ന വാർഷിക നേർച്ച.',
 '{"enabled":true,"style":"2d-mosque","primary":"#5b1024","accent":"#d8b65b","surface":"#fff8e9","text":"#fffaf0"}'::jsonb,
 'published',true
) on conflict(slug) do nothing;
