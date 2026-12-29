-- Avoid overlapping permissive policies: app users use anon, Admin uses authenticated.
drop policy if exists "daily poll comments public read" on public.daily_poll_comments;
create policy "daily poll comments public read"
  on public.daily_poll_comments for select to anon
  using (
    status='published' and exists (
      select 1 from public.daily_polls p
      where p.id=poll_id and p.status in ('active','ended')
    )
  );

drop policy if exists "daily poll comments public insert" on public.daily_poll_comments;
create policy "daily poll comments public insert"
  on public.daily_poll_comments for insert to anon
  with check (
    status='published'
    and exists (
      select 1 from public.daily_polls p
      where p.id=poll_id and p.status='active'
        and p.comments_enabled=true and p.starts_at<=now() and p.ends_at>now()
    )
  );
