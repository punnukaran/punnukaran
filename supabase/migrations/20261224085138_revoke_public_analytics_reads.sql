-- Keep anonymous analytics rows private; only public RPC aggregates are exposed.
revoke select on public.item_views, public.search_events from anon;
