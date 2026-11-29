-- Stayingfit: quick reactions (thumbs up, heart, clap) on a client's meal photo.
-- The team (coach and assistant) reacts; the client sees the reactions on her photo.
-- Safe to re-run.

create table if not exists public.photo_reactions (
  path       text not null check (length(path) <= 200),
  client_id  uuid not null references public.clients(id) on delete cascade,
  author     uuid not null,
  kind       text not null check (kind in ('thumbs', 'heart', 'clap')),
  created_at timestamptz not null default now(),
  primary key (path, author)  -- one reaction per person per photo
);
create index if not exists photo_reactions_client on public.photo_reactions (client_id, created_at);
alter table public.photo_reactions enable row level security;
drop policy if exists "photo_reactions: own or staff" on public.photo_reactions;
create policy "photo_reactions: own or staff" on public.photo_reactions for select to authenticated
  using (client_id = public.my_client_id() or public.is_staff());
revoke all on public.photo_reactions from anon, authenticated;
grant select on public.photo_reactions to authenticated;

-- tapping the same reaction again removes it; tapping a different one switches it
create or replace function public.react_photo(p_path text, p_kind text) returns text
language plpgsql security definer set search_path = public as $$
declare cid uuid; cur text;
begin
  if not public.is_staff() then raise exception 'Only the team can react to photos'; end if;
  if p_kind not in ('thumbs', 'heart', 'clap') then raise exception 'Unknown reaction'; end if;
  select l.client_id into cid from public.day_logs l where l.photos @> jsonb_build_array(jsonb_build_object('path', p_path)) limit 1;
  if cid is null then raise exception 'Photo not found'; end if;
  select r.kind into cur from public.photo_reactions r where r.path = p_path and r.author = auth.uid();
  if cur = p_kind then
    delete from public.photo_reactions where path = p_path and author = auth.uid();
    return null;
  end if;
  insert into public.photo_reactions (path, client_id, author, kind) values (p_path, cid, auth.uid(), p_kind)
    on conflict (path, author) do update set kind = excluded.kind, created_at = now();
  return p_kind;
end $$;

revoke all on function public.react_photo(text, text) from public, anon;
grant execute on function public.react_photo(text, text) to authenticated;

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin execute 'alter publication supabase_realtime add table public.photo_reactions'; exception when duplicate_object then null; end;
  end if;
end $$;
