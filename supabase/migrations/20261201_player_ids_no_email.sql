-- No emails: players sign in with Discord (username and avatar only).
-- Each player gets a player ID to quote when they contact the owner, a self-serve
-- "Delete my account", and suggestions say whether it's OK to reply on Discord.

-- Discord name from the sign-in data (works for the built-in and the custom Discord provider)
create or replace function private.discord_name(uid uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(
    nullif(i.identity_data->>'global_name', ''), nullif(i.identity_data->>'full_name', ''),
    nullif(i.identity_data->>'name', ''), nullif(i.identity_data->>'preferred_username', ''),
    nullif(i.identity_data->>'username', ''), nullif(i.identity_data->>'user_name', ''),
    nullif(i.identity_data->'custom_claims'->>'global_name', ''), nullif(i.identity_data->'custom_claims'->>'username', ''))
  from auth.identities i where i.user_id = uid
  order by i.last_sign_in_at desc nulls last limit 1
$$;
-- Discord username (the @handle), used to reply to a suggestion
create or replace function private.discord_handle(uid uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(
    nullif(i.identity_data->>'username', ''), nullif(i.identity_data->>'preferred_username', ''),
    nullif(i.identity_data->>'user_name', ''), nullif(i.identity_data->'custom_claims'->>'username', ''),
    nullif(i.identity_data->>'name', ''))
  from auth.identities i where i.user_id = uid
  order by i.last_sign_in_at desc nulls last limit 1
$$;

-- Player IDs: AMT- and 6 characters without look-alikes (no 0/O, 1/I)
create or replace function private.new_player_id() returns text
language plpgsql volatile security definer set search_path = '' as $$
declare a text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; s text;
begin
  loop
    s := 'AMT-';
    for k in 1..6 loop s := s || substr(a, 1 + floor(random() * length(a))::int, 1); end loop;
    exit when not exists (select 1 from public.profiles p where p.player_id = s);
  end loop;
  return s;
end $$;

alter table public.profiles add column if not exists player_id text;
update public.profiles set player_id = private.new_player_id() where player_id is null;
alter table public.profiles alter column player_id set not null;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_player_id_key') then
    alter table public.profiles add constraint profiles_player_id_key unique (player_id);
  end if;
end $$;

-- the server sets the player ID (and a display name) and players can't change it
create or replace function private.profile_ids() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.player_id := private.new_player_id();
    new.display_name := coalesce(nullif(new.display_name, ''), private.discord_name(new.id));
  else
    new.player_id := old.player_id;
  end if;
  return new;
end $$;
drop trigger if exists profiles_ids on public.profiles;
create trigger profiles_ids before insert or update on public.profiles
  for each row execute function private.profile_ids();

-- new-player alert shows the player ID instead of the account's internal id
create or replace function private.alert_signup() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.discord_alert(format(E'👋 New player on the Alysion tracker: **%s**\nPlayer ID: `%s`',
    coalesce(new.display_name, 'no name'), new.player_id));
  return new;
end $$;

-- Suggestions: who sent it (player ID) and, if they said OK, their Discord username to reply to
alter table public.suggestions add column if not exists player_id text;
alter table public.suggestions add column if not exists discord_name text;
comment on column public.suggestions.contact_ok is 'The player said it''s OK to message them on Discord about this';

create or replace function private.stamp_suggestion() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.player_id := (select p.player_id from public.profiles p where p.id = new.user_id);
  new.discord_name := case when new.contact_ok then private.discord_handle(new.user_id) end;
  return new;
end $$;
-- runs after suggestions_guard (triggers fire in name order)
drop trigger if exists suggestions_stamp on public.suggestions;
create trigger suggestions_stamp before insert on public.suggestions
  for each row execute function private.stamp_suggestion();

create or replace function private.alert_suggestion() returns trigger
language plpgsql security definer set search_path = '' as $$
declare who text; n int := cardinality(new.images);
begin
  select coalesce(p.display_name, 'no name') into who from public.profiles p where p.id = new.user_id;
  perform private.discord_alert(format(E'%s **%s** from **%s** (`%s`)%s%s\n>>> %s',
    case new.kind when 'bug' then '🐞' when 'idea' then '💡' else '✉️' end,
    case new.kind when 'bug' then 'Bug report' when 'idea' then 'Idea' else 'Message' end,
    coalesce(who, 'no name'), coalesce(new.player_id, 'no player ID'),
    case when new.contact_ok then format(' · OK to message on Discord: **%s**', coalesce(new.discord_name, 'username not found')) else '' end,
    case when n > 0 then format(' · 📎 %s screenshot%s (Supabase → Storage → suggestion-images)', n, case when n = 1 then '' else 's' end) else '' end,
    left(new.message, 1500)));
  return new;
end $$;

-- Delete my account: removes the sign-in and, through the foreign keys, every game,
-- the profile, suggestions and logging locks. Screenshots are removed by the app first.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- players can't call the helpers directly
revoke all on function private.discord_name(uuid), private.discord_handle(uuid), private.new_player_id(),
  private.profile_ids(), private.stamp_suggestion() from public, anon, authenticated;
