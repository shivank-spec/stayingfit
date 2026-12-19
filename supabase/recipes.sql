-- Stayingfit: recipes kept by the team (assistant and coach). Clients cannot see them. Safe to re-run.

create table if not exists public.recipes (
  id         uuid primary key default gen_random_uuid(),
  title      text not null check (length(trim(title)) between 1 and 120),
  body       text not null default '' check (length(body) <= 4000),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
alter table public.recipes enable row level security;

drop policy if exists "recipes: staff reads" on public.recipes;
create policy "recipes: staff reads" on public.recipes for select to authenticated using (public.is_staff());
drop policy if exists "recipes: staff adds" on public.recipes;
create policy "recipes: staff adds" on public.recipes for insert to authenticated with check (public.is_staff() and created_by = auth.uid());
drop policy if exists "recipes: staff deletes" on public.recipes;
create policy "recipes: staff deletes" on public.recipes for delete to authenticated using (public.is_staff());

revoke all on public.recipes from anon, authenticated;
grant select, insert, delete on public.recipes to authenticated;
