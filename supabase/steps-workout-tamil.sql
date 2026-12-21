-- NOTE (Dec 2026): do not run this file again on the live database. It holds older versions of functions that later files
-- replaced; if it is ever re-run, run leaderboard-privacy.sql and translation-v2.sql again afterwards.
-- Stayingfit: optional steps and a typed workout for each day (the client or the team can type them).
-- Diet translations also go into Tamil. Safe to re-run.

alter table public.day_logs add column if not exists steps int check (steps is null or steps between 0 and 200000);
alter table public.day_logs add column if not exists workout_note text check (workout_note is null or length(workout_note) <= 200);

-- the client types today's steps / workout; the team can type them for any of the last 14 days
create or replace function public.set_steps(p_client uuid, p_d date, p_steps int) returns void
language plpgsql security definer set search_path = public as $$
declare t date := public.today_ist(); me uuid := public.my_client_id();
begin
  if public.is_staff() then
    if p_d is null or p_d > t or p_d < t - 14 then raise exception 'Steps can be entered for the last 14 days only'; end if;
  elsif me is not null and me = p_client then
    if p_d <> t then raise exception 'You can only add steps for today'; end if;
  else raise exception 'Not allowed'; end if;
  if p_steps is not null and (p_steps < 0 or p_steps > 200000) then raise exception 'Steps look wrong'; end if;
  insert into public.day_logs (client_id, d, steps) values (p_client, p_d, p_steps)
    on conflict (client_id, d) do update set steps = excluded.steps;
end $$;

create or replace function public.set_workout(p_client uuid, p_d date, p_text text) returns void
language plpgsql security definer set search_path = public as $$
declare t date := public.today_ist(); me uuid := public.my_client_id(); v text := nullif(left(trim(coalesce(p_text, '')), 200), '');
begin
  if public.is_staff() then
    if p_d is null or p_d > t or p_d < t - 14 then raise exception 'Workouts can be entered for the last 14 days only'; end if;
  elsif me is not null and me = p_client then
    if p_d <> t then raise exception 'You can only add a workout for today'; end if;
  else raise exception 'Not allowed'; end if;
  insert into public.day_logs (client_id, d, workout_note) values (p_client, p_d, v)
    on conflict (client_id, d) do update set workout_note = excluded.workout_note;
end $$;

revoke all on function public.set_steps(uuid, date, int) from public, anon;
grant execute on function public.set_steps(uuid, date, int) to authenticated;
revoke all on function public.set_workout(uuid, date, text) from public, anon;
grant execute on function public.set_workout(uuid, date, text) to authenticated;

-- Tamil joins Hindi and Bengali for diet translations
create or replace function public.save_diet_translation(p_id uuid, p_lang text, p_morning text, p_meals jsonb, p_night text, p_notes text)
returns void language plpgsql security definer set search_path = public as $$
declare m jsonb;
begin
  if not public.is_staff() then raise exception 'Only the team can translate diets'; end if;
  if p_lang not in ('hi', 'bn', 'ta') then raise exception 'Unknown language'; end if;
  if not exists (select 1 from public.diets where id = p_id) then raise exception 'Diet not found'; end if;
  if p_meals is not null and (jsonb_typeof(p_meals) <> 'array' or jsonb_array_length(p_meals) not between 4 and 5) then raise exception 'A diet has five meals'; end if;
  select jsonb_agg(left(coalesce(v, ''), 400)) into m from jsonb_array_elements_text(coalesce(p_meals, '[]'::jsonb)) v;
  update public.diets set i18n = i18n || jsonb_build_object(p_lang, jsonb_strip_nulls(jsonb_build_object(
      'morning', nullif(left(trim(coalesce(p_morning, '')), 400), ''),
      'meals', m,
      'night', nullif(left(trim(coalesce(p_night, '')), 400), ''),
      'notes', nullif(left(trim(coalesce(p_notes, '')), 600), ''))))
    where id = p_id;
end $$;
