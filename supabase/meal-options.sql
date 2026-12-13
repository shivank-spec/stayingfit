-- Stayingfit: editable dropdown options for each meal in a diet (the team can rewrite any list).
-- Clients only see the diet text that was saved; the lists are for the team. Safe to re-run.

create table if not exists public.meal_options (
  id         uuid primary key default gen_random_uuid(),
  category   text not null check (category in ('Breakfast', 'Mid meal', 'Lunch', 'Snack', 'Dinner')),
  label      text not null check (length(trim(label)) between 1 and 400),
  sort       int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists meal_options_cat on public.meal_options (category, sort);
alter table public.meal_options enable row level security;
drop policy if exists "meal_options: staff reads" on public.meal_options;
create policy "meal_options: staff reads" on public.meal_options for select to authenticated using (public.is_staff());
revoke all on public.meal_options from anon, authenticated;
grant select on public.meal_options to authenticated;

-- the team replaces the whole list for one meal (one option per line in the app)
create or replace function public.set_meal_options(p_category text, p_items text[]) returns int
language plpgsql security definer set search_path = public as $$
declare it text; n int := 0;
begin
  if not public.is_staff() then raise exception 'Only the team can edit the meal lists'; end if;
  if p_category not in ('Breakfast', 'Mid meal', 'Lunch', 'Snack', 'Dinner') then raise exception 'Unknown meal'; end if;
  if coalesce(array_length(p_items, 1), 0) > 60 then raise exception 'Up to 60 options for each meal'; end if;
  delete from public.meal_options where category = p_category;
  foreach it in array coalesce(p_items, '{}') loop
    if length(trim(it)) > 0 then
      insert into public.meal_options (category, label, sort) values (p_category, left(trim(it), 400), n);
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;

revoke all on function public.set_meal_options(text, text[]) from public, anon;
grant execute on function public.set_meal_options(text, text[]) to authenticated;

-- starting lists, read from the team's handwritten notes (they can change any of these in the app)
insert into public.meal_options (category, label, sort)
select * from (values
  ('Breakfast', 'Overnight oats with berries or apple (1 katori)', 0),
  ('Breakfast', 'Savoury oats with onion and tomato (1 katori)', 1),
  ('Breakfast', 'Veg vermicelli upma (1 katori)', 2),
  ('Breakfast', 'Paneer tikki (2 pc)', 3),
  ('Breakfast', 'Sabudana tikki (2 pc)', 4),
  ('Breakfast', 'Ragi dosa (1 pc)', 5),
  ('Breakfast', 'Jowar veg chilla (1-2 pc, medium)', 6),
  ('Lunch', 'Roti (2 pc) + veg + salad (1 cucumber, 1 tomato, 1 carrot)', 0),
  ('Lunch', 'Veg roti wrap (2 pc)', 1),
  ('Lunch', 'Paneer stuffed roti (2 pc)', 2),
  ('Lunch', 'Veg pulao (150 g rice, 1 katori veggies)', 3),
  ('Lunch', 'Sattu stuffed roti (2 pc)', 4),
  ('Lunch', 'Besan stuffed chilla (2 pc, medium)', 5),
  ('Lunch', 'Rajma or chole with roti (2 pc)', 6),
  ('Lunch', 'Rajma or chole with rice (1 katori, 30-150 g) + salad', 7)
) as v(category, label, sort)
where not exists (select 1 from public.meal_options);
