-- Stayingfit: translations that keep up with the English text.
--  1. When the team changes the English text of a diet that is already saved, its Hindi, Bengali and Tamil
--     versions are dropped, because they were made from the old text. The app writes fresh ones straight
--     after the save and carries over the parts whose English did not change.
--  2. A translation is often longer than its English text, so a translated box may hold up to 2000 characters
--     (3000 for the note). The limits on the English text are not changed here.
-- Safe to re-run.

create or replace function public.save_diet(p_client uuid, p_start date, p_meals jsonb, p_notes text default null, p_morning text default null, p_night text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare did uuid; t date := public.today_ist(); m jsonb;
begin
  if not public.is_staff() then raise exception 'Only the team can write diets'; end if;
  if not exists (select 1 from public.clients where id = p_client) then raise exception 'Client not found'; end if;
  if p_start is null or p_start < t - 60 or p_start > t + 30 then raise exception 'Pick a start date close to today'; end if;
  if p_meals is null or jsonb_typeof(p_meals) <> 'array' or jsonb_array_length(p_meals) not between 4 and 5 then raise exception 'A diet has five meals'; end if;
  select jsonb_agg(left(coalesce(v, ''), 400)) into m from jsonb_array_elements_text(p_meals) v;
  if not exists (select 1 from jsonb_array_elements_text(m) v where length(trim(v)) > 0) then raise exception 'Write at least one meal'; end if;
  insert into public.diets as d (client_id, start_date, meals, notes, morning, night)
    values (p_client, p_start, m, nullif(left(trim(coalesce(p_notes, '')), 600), ''), nullif(left(trim(coalesce(p_morning, '')), 400), ''), nullif(left(trim(coalesce(p_night, '')), 400), ''))
    on conflict (client_id, start_date) do update set
      -- every right-hand side reads the row as it was before this save
      i18n = case when d.meals is distinct from excluded.meals or d.notes is distinct from excluded.notes
                    or d.morning is distinct from excluded.morning or d.night is distinct from excluded.night
                  then '{}'::jsonb else d.i18n end,
      meals = excluded.meals, notes = excluded.notes, morning = excluded.morning, night = excluded.night
    returning d.id into did;
  return did;
end $$;

revoke all on function public.save_diet(uuid, date, jsonb, text, text, text) from public, anon;
grant execute on function public.save_diet(uuid, date, jsonb, text, text, text) to authenticated;

create or replace function public.save_diet_translation(p_id uuid, p_lang text, p_morning text, p_meals jsonb, p_night text, p_notes text)
returns void language plpgsql security definer set search_path = public as $$
declare m jsonb;
begin
  if not public.is_staff() then raise exception 'Only the team can translate diets'; end if;
  if p_lang not in ('hi', 'bn', 'ta') then raise exception 'Unknown language'; end if;
  if not exists (select 1 from public.diets where id = p_id) then raise exception 'Diet not found'; end if;
  if p_meals is not null and (jsonb_typeof(p_meals) <> 'array' or jsonb_array_length(p_meals) not between 4 and 5) then raise exception 'A diet has five meals'; end if;
  select jsonb_agg(left(coalesce(v, ''), 2000)) into m from jsonb_array_elements_text(coalesce(p_meals, '[]'::jsonb)) v;
  update public.diets set i18n = i18n || jsonb_build_object(p_lang, jsonb_strip_nulls(jsonb_build_object(
      'morning', nullif(left(trim(coalesce(p_morning, '')), 2000), ''),
      'meals', m,
      'night', nullif(left(trim(coalesce(p_night, '')), 2000), ''),
      'notes', nullif(left(trim(coalesce(p_notes, '')), 3000), ''))))
    where id = p_id;
end $$;

revoke all on function public.save_diet_translation(uuid, text, text, jsonb, text, text) from public, anon;
grant execute on function public.save_diet_translation(uuid, text, text, jsonb, text, text) to authenticated;
