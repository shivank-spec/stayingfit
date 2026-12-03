-- Stayingfit: the team (coach and assistant) enters a client's weight by hand, for a day in the last 14.
-- For today it also counts as "weighed in today". It does not add stars or change the streak.
-- Safe to re-run.

create or replace function public.staff_log_weight(p_client uuid, p_d date, p_kg numeric) returns void
language plpgsql security definer set search_path = public as $$
declare t date := public.today_ist(); c public.clients;
begin
  if not public.is_staff() then raise exception 'Only the team can enter weights'; end if;
  select * into c from public.clients where id = p_client;
  if not found then raise exception 'Client not found'; end if;
  if p_d is null or p_d > t then raise exception 'The weigh-in day can''t be in the future'; end if;
  if p_d < t - 14 then raise exception 'Weights can be entered for the last 14 days only'; end if;
  if p_kg is null or p_kg < 30 or p_kg > 250 then raise exception 'Weight must be between 30 and 250 kg'; end if;
  insert into public.weights (client_id, d, kg, at) values (p_client, p_d, round(p_kg, 1), now())
    on conflict (client_id, d) do update set kg = excluded.kg, at = now();
  if p_d = t and c.last_log_date is distinct from t then
    update public.clients set last_log_date = t where id = p_client;
  end if;
end $$;

revoke all on function public.staff_log_weight(uuid, date, numeric) from public, anon;
grant execute on function public.staff_log_weight(uuid, date, numeric) to authenticated;
