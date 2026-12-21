-- NOTE (Dec 2026): do not run this file again on the live database. It holds older versions of functions that later files
-- replaced; if it is ever re-run, run leaderboard-privacy.sql and translation-v2.sql again afterwards.
-- Stayingfit: Hindi and Bengali versions of a diet, written by the team next to the English one.
-- The client picks a language in the app; where a translation is missing the English text shows.
-- Safe to re-run.

alter table public.diets add column if not exists i18n jsonb not null default '{}'::jsonb;
alter table public.diets drop constraint if exists diets_i18n_check;
alter table public.diets add constraint diets_i18n_check check (jsonb_typeof(i18n) = 'object');

create or replace function public.save_diet_translation(p_id uuid, p_lang text, p_morning text, p_meals jsonb, p_night text, p_notes text)
returns void language plpgsql security definer set search_path = public as $$
declare m jsonb;
begin
  if not public.is_staff() then raise exception 'Only the team can translate diets'; end if;
  if p_lang not in ('hi', 'bn') then raise exception 'Unknown language'; end if;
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

revoke all on function public.save_diet_translation(uuid, text, text, jsonb, text, text) from public, anon;
grant execute on function public.save_diet_translation(uuid, text, text, jsonb, text, text) to authenticated;
