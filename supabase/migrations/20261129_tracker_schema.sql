-- Applied to project kahjjgcgknwkwpljpvsp on 2026-11-29 (migration "tracker_schema")

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 60),
  custom_decks text[] not null default '{}',
  last_my_deck text not null default '' check (char_length(last_my_deck) <= 60),
  last_rank text not null default '' check (char_length(last_rank) <= 40),
  last_order text not null default '1st' check (last_order in ('1st','2nd')),
  seasons bigint[] not null default '{}',   -- season start times, ms since epoch
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  my_deck text not null check (char_length(my_deck) between 1 and 60),
  opp_deck text not null check (char_length(opp_deck) between 1 and 60),
  result text not null check (result in ('W','L')),
  turn_order text not null check (turn_order in ('1st','2nd')),
  rank text not null default '' check (char_length(rank) <= 40),
  played_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index matches_user_played_idx on public.matches (user_id, played_at desc);

alter table public.profiles enable row level security;
alter table public.matches enable row level security;

revoke all on public.profiles, public.matches from anon;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.matches to authenticated;

create policy "Players read their own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "Players create their own profile" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
create policy "Players update their own profile" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "Players read their own matches" on public.matches
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Players log their own matches" on public.matches
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Players edit their own matches" on public.matches
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Players delete their own matches" on public.matches
  for delete to authenticated using ((select auth.uid()) = user_id);

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end; $$;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

create schema if not exists private;
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', new.raw_user_meta_data->>'user_name', split_part(new.email,'@',1)), 60))
  on conflict (id) do nothing;
  return new;
end; $$;
revoke all on function private.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();
