drop policy if exists "event polls public active read" on public.event_polls;
create policy "event polls public active read" on public.event_polls for select to anon,authenticated using (
  (
    status='published' and starts_at<=now() and ends_at>now()
    and exists (select 1 from public.events e where e.id=event_polls.event_id and e.status='published' and e.ends_at>now())
  )
  or
  (status in ('published','closed') and results_visible and starts_at<=now() and ends_at<=now())
  or
  (status='closed' and results_visible and starts_at<=now())
);
