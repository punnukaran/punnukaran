
drop policy if exists "event types admin all" on public.event_types;
drop policy if exists "event types admin insert" on public.event_types;
drop policy if exists "event types admin update" on public.event_types;
drop policy if exists "event types admin delete" on public.event_types;
create policy "event types admin insert" on public.event_types for insert to authenticated with check ((select private.is_admin()));
create policy "event types admin update" on public.event_types for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "event types admin delete" on public.event_types for delete to authenticated using ((select private.is_admin()));

drop policy if exists "event polls admin all" on public.event_polls;
drop policy if exists "event polls admin insert" on public.event_polls;
drop policy if exists "event polls admin update" on public.event_polls;
drop policy if exists "event polls admin delete" on public.event_polls;
create policy "event polls admin insert" on public.event_polls for insert to authenticated with check ((select private.is_admin()));
create policy "event polls admin update" on public.event_polls for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "event polls admin delete" on public.event_polls for delete to authenticated using ((select private.is_admin()));

drop policy if exists "event polls public active read" on public.event_polls;
create policy "event polls public active read" on public.event_polls for select to anon,authenticated using (
  (select private.is_admin())
  or (
    status='published' and starts_at<=now() and ends_at>now()
    and exists (select 1 from public.events e where e.id=event_polls.event_id and e.status='published' and e.ends_at>now())
  )
  or
  (status in ('published','closed') and results_visible and starts_at<=now() and ends_at<=now())
  or
  (status='closed' and results_visible and starts_at<=now())
);
