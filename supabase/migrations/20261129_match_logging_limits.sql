-- Applied 2026-11-29. Limits on logging games, enforced in the database so they can't be skipped from the browser:
--  * 10,000 games per player, 500 new games per 24 hours (imports included)
--  * 60 games logged as "just played" within 5 minutes locks logging and editing for 24 hours
--  * the server sets user_id and created_at; played_at can't be in the future
--  * locks live in match_locks, which players can read (their own row) but not change
create table if not exists public.match_locks (
  user_id uuid primary key references auth.users (id) on delete cascade,
  locked_until timestamptz not null,
  reason text not null,
  locked_at timestamptz not null default now()
);
alter table public.match_locks enable row level security;
revoke all on public.match_locks from anon, authenticated;
grant select on public.match_locks to authenticated;
create policy "Players see their own lock" on public.match_locks
  for select to authenticated using ((select auth.uid()) = user_id);
create index if not exists matches_user_created_idx on public.matches (user_id, created_at desc);
-- private.guard_matches() and trigger matches_guard: see the Supabase migration "match_logging_limits".

-- Profiles stay small.
create or replace function private.short_texts(arr text[], max_len int) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(bool_and(char_length(x) <= max_len), true) from unnest(arr) x
$$;
alter table public.profiles
  add constraint profiles_custom_decks_small check (cardinality(custom_decks) <= 200 and private.short_texts(custom_decks, 60)),
  add constraint profiles_seasons_small check (cardinality(seasons) <= 200);
