drop policy if exists "event polls public active read" on public.event_polls;
create policy "event polls public active read" on public.event_polls for select to anon,authenticated using (
  (
    status='published' and starts_at<=now() and ends_at>now()
    and exists (select 1 from public.events e where e.id=event_polls.event_id and e.status='published' and e.ends_at>now())
  )
  or
  (status='closed' and results_visible and starts_at<=now())
);

create or replace function private.get_event_poll_results(p_poll_id uuid)
returns table(option_index integer,votes_count bigint)
language sql stable security definer set search_path=''
as $$
 select v.option_index,count(*)::bigint
 from public.event_poll_votes v
 join public.event_polls p on p.id=v.poll_id
 where v.poll_id=p_poll_id
   and ((p.results_visible and (p.ends_at<=now() or p.status='closed')) or (select private.is_admin()))
 group by v.option_index order by v.option_index;
$$;
