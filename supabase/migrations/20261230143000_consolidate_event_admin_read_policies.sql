
drop policy if exists "events admin all" on public.events;
create policy "events admin insert" on public.events for insert to authenticated with check ((select private.is_admin()));
create policy "events admin update" on public.events for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "events admin delete" on public.events for delete to authenticated using ((select private.is_admin()));
drop policy if exists "events public read" on public.events;
create policy "events public read" on public.events for select to anon,authenticated using ((select private.is_admin()) or (status='published' and ends_at>now()));

drop policy if exists "event notices admin all" on public.event_notices;
create policy "event notices admin insert" on public.event_notices for insert to authenticated with check ((select private.is_admin()));
create policy "event notices admin update" on public.event_notices for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "event notices admin delete" on public.event_notices for delete to authenticated using ((select private.is_admin()));
drop policy if exists "event notices public read" on public.event_notices;
create policy "event notices public read" on public.event_notices for select to anon,authenticated using (
  (select private.is_admin()) or
  (status='published' and exists (select 1 from public.events e where e.id=event_notices.event_id and e.status='published' and e.ends_at>now()))
);

drop policy if exists "event programs admin all" on public.event_programs;
create policy "event programs admin insert" on public.event_programs for insert to authenticated with check ((select private.is_admin()));
create policy "event programs admin update" on public.event_programs for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "event programs admin delete" on public.event_programs for delete to authenticated using ((select private.is_admin()));
drop policy if exists "event programs public read" on public.event_programs;
create policy "event programs public read" on public.event_programs for select to anon,authenticated using (
  (select private.is_admin()) or
  (status='published' and exists (select 1 from public.events e where e.id=event_programs.event_id and e.status='published' and e.ends_at>now()))
);

drop policy if exists "event sights admin all" on public.event_sights;
create policy "event sights admin insert" on public.event_sights for insert to authenticated with check ((select private.is_admin()));
create policy "event sights admin update" on public.event_sights for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "event sights admin delete" on public.event_sights for delete to authenticated using ((select private.is_admin()));
drop policy if exists "event sights public read" on public.event_sights;
create policy "event sights public read" on public.event_sights for select to anon,authenticated using (
  (select private.is_admin()) or
  (status='published' and exists (select 1 from public.events e where e.id=event_sights.event_id and e.status='published' and e.ends_at>now()))
);
