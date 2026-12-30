alter table public.events
  add column if not exists campaign_starts_at timestamptz,
  add column if not exists campaign_ends_at timestamptz;

update public.events
set campaign_starts_at = '2026-12-29T18:30:00Z'::timestamptz,
    campaign_ends_at = '2027-01-11T18:29:59Z'::timestamptz
where slug = 'edakkazhiyur-chandanakkudam-nercha-2027'
  and (campaign_starts_at is null or campaign_ends_at is null);
