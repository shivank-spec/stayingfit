-- Stayingfit: clients must not see other clients' names or how many clients there are.
-- leaderboard() (full list) is now staff-only. A client gets leaderboard_mine(): only their own rank.
-- Safe to re-run.

create or replace function public._lb_rows()
returns table (client_id uuid, label text, initials text, is_me boolean, loss_pct numeric, past_pct numeric, stars int, streak int)
language plpgsql stable security definer set search_path = public as $$
declare t date := public.today_ist();
begin
  return query
  select c.id,
         split_part(c.name, ' ', 1) || coalesce(' ' || nullif(left(split_part(c.name, ' ', 2), 1), '') || '.', ''),
         upper(left(split_part(c.name, ' ', 1), 1) || left(split_part(c.name, ' ', 2), 1)),
         c.user_id = auth.uid(),
         round((c.start_kg - coalesce(cw.kg, c.start_kg)) / c.start_kg * 100, 2),
         round((c.start_kg - coalesce(pw.kg, c.start_kg)) / c.start_kg * 100, 2),
         c.stars,
         case when c.last_log_date >= t - 1 then c.streak else 0 end
  from public.clients c
  left join lateral (select kg from public.weights w where w.client_id = c.id order by d desc limit 1) cw on true
  left join lateral (select kg from public.weights w where w.client_id = c.id and w.d <= t - 7 order by d desc limit 1) pw on true
  where c.consent_at is not null;
end $$;
revoke all on function public._lb_rows() from public, anon, authenticated;

-- team only: the full list (used by staff screens)
create or replace function public.leaderboard()
returns table (client_id uuid, label text, initials text, is_me boolean, loss_pct numeric, past_pct numeric, stars int, streak int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then return; end if;
  return query select * from public._lb_rows();
end $$;

-- a client: only their own place in each ranking. No names, no number of clients.
create or replace function public.leaderboard_mine()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare res jsonb;
begin
  if public.my_client_id() is null then return null; end if;
  with r as (select * from public._lb_rows()),
  ranked as (
    select is_me, loss_pct, stars, streak,
           rank() over (order by loss_pct desc) as rl,
           rank() over (order by stars desc) as rs,
           rank() over (order by streak desc) as rt
    from r)
  select jsonb_build_object('loss', rl, 'stars', rs, 'streak', rt, 'loss_pct', loss_pct, 'stars_v', stars, 'streak_v', streak)
    into res from ranked where is_me;
  return res;
end $$;

revoke all on function public.leaderboard() from public, anon;
grant execute on function public.leaderboard() to authenticated;
revoke all on function public.leaderboard_mine() from public, anon;
grant execute on function public.leaderboard_mine() to authenticated;
