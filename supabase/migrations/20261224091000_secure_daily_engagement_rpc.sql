-- Keep privileged engagement reads/writes behind non-exposed SECURITY DEFINER helpers.
create or replace function private.get_most_viewed_items(p_days integer default 30,p_limit integer default 3)
returns table(id bigint,title text,place text,view_count bigint)
language sql stable security definer set search_path=''
as $$
 select i.id,i.title,coalesce(i.place,''),count(*)::bigint
 from public.items i join public.item_views v on v.item_id=i.id
 where i.status='published' and i.hidden=false
 and v.viewed_at>=now()-make_interval(days=>greatest(1,least(coalesce(p_days,30),90)))
 group by i.id,i.title,i.place order by count(*) desc,i.title
 limit greatest(1,least(coalesce(p_limit,3),5));
$$;
revoke all on function private.get_most_viewed_items(integer,integer) from public;
grant execute on function private.get_most_viewed_items(integer,integer) to anon,authenticated;
create or replace function public.get_most_viewed_items(p_days integer default 30,p_limit integer default 3)
returns table(id bigint,title text,place text,view_count bigint)
language sql stable security invoker set search_path=''
as $$ select * from private.get_most_viewed_items($1,$2); $$;
revoke all on function public.get_most_viewed_items(integer,integer) from public;
grant execute on function public.get_most_viewed_items(integer,integer) to anon,authenticated;

create or replace function private.get_popular_search_categories(p_days integer default 30,p_limit integer default 3)
returns table(category_id bigint,name text,search_count bigint)
language sql stable security definer set search_path=''
as $$
 select c.id,c.name,count(*)::bigint
 from public.categories c join public.search_events e on e.category_id=c.id
 where c.hidden=false and e.created_at>=now()-make_interval(days=>greatest(1,least(coalesce(p_days,30),90)))
 group by c.id,c.name order by count(*) desc,c.name
 limit greatest(1,least(coalesce(p_limit,3),5));
$$;
revoke all on function private.get_popular_search_categories(integer,integer) from public;
grant execute on function private.get_popular_search_categories(integer,integer) to anon,authenticated;
create or replace function public.get_popular_search_categories(p_days integer default 30,p_limit integer default 3)
returns table(category_id bigint,name text,search_count bigint)
language sql stable security invoker set search_path=''
as $$ select * from private.get_popular_search_categories($1,$2); $$;
revoke all on function public.get_popular_search_categories(integer,integer) from public;
grant execute on function public.get_popular_search_categories(integer,integer) to anon,authenticated;

create or replace function private.cast_daily_poll_vote(p_poll_id uuid,p_option_index integer,p_voter_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare option_count integer; inserted_id bigint;
begin
 select jsonb_array_length(p.options) into option_count from public.daily_polls p
 where p.id=p_poll_id and p.status='active' and p.starts_at<=now() and p.ends_at>now();
 if option_count is null then return jsonb_build_object('accepted',false,'message','പോൾ ഇപ്പോൾ ലഭ്യമല്ല.'); end if;
 if p_option_index<0 or p_option_index>=option_count or p_voter_id is null then
  return jsonb_build_object('accepted',false,'message','തിരഞ്ഞെടുത്ത ഓപ്ഷൻ ശരിയല്ല.');
 end if;
 insert into public.daily_poll_votes(poll_id,option_index,voter_id) values(p_poll_id,p_option_index,p_voter_id)
 on conflict(poll_id,voter_id) do nothing returning id into inserted_id;
 if inserted_id is null then return jsonb_build_object('accepted',false,'message','ഈ പോളിൽ നിങ്ങൾ ഇതിനകം വോട്ട് ചെയ്തു.'); end if;
 return jsonb_build_object('accepted',true);
end;
$$;
revoke all on function private.cast_daily_poll_vote(uuid,integer,uuid) from public;
grant execute on function private.cast_daily_poll_vote(uuid,integer,uuid) to anon,authenticated;
create or replace function public.cast_daily_poll_vote(p_poll_id uuid,p_option_index integer,p_voter_id uuid)
returns jsonb language sql security invoker set search_path=''
as $$ select private.cast_daily_poll_vote($1,$2,$3); $$;
revoke all on function public.cast_daily_poll_vote(uuid,integer,uuid) from public;
grant execute on function public.cast_daily_poll_vote(uuid,integer,uuid) to anon,authenticated;

create or replace function private.get_daily_poll_results(p_poll_id uuid)
returns table(option_index integer,votes_count bigint)
language sql stable security definer set search_path=''
as $$
 select n.option_index,count(v.id)::bigint
 from public.daily_polls p
 cross join lateral generate_series(0,jsonb_array_length(p.options)-1) as n(option_index)
 left join public.daily_poll_votes v on v.poll_id=p.id and v.option_index=n.option_index
 where p.id=p_poll_id and p.status in('active','ended')
 group by n.option_index order by n.option_index;
$$;
revoke all on function private.get_daily_poll_results(uuid) from public;
grant execute on function private.get_daily_poll_results(uuid) to anon,authenticated;
create or replace function public.get_daily_poll_results(p_poll_id uuid)
returns table(option_index integer,votes_count bigint)
language sql stable security invoker set search_path=''
as $$ select * from private.get_daily_poll_results($1); $$;
revoke all on function public.get_daily_poll_results(uuid) from public;
grant execute on function public.get_daily_poll_results(uuid) to anon,authenticated;
