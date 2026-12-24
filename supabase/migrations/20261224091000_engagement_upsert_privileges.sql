-- Upsert conflict checks need table SELECT privilege; RLS still denies public row reads.
grant select on public.item_views, public.search_events to anon;