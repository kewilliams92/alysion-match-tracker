-- Suggestions: bug reports and ideas sent from /suggestions.
-- Signed-in players can add their own; nobody can read them through the API (the owner reads them in Supabase).
-- Each new one is posted to the owner's Discord alerts. Limit: 5 per player per 24 hours.
create table if not exists public.suggestions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('bug', 'idea', 'other')),
  message text not null check (char_length(btrim(message)) between 1 and 2000),
  contact_ok boolean not null default false,
  status text not null default 'new' check (status in ('new', 'read', 'planned', 'done', 'wont_do')),
  created_at timestamptz not null default now()
);
create index if not exists suggestions_user_created on public.suggestions (user_id, created_at desc);

alter table public.suggestions enable row level security;
revoke all on public.suggestions from anon, authenticated;
grant insert on public.suggestions to authenticated;
drop policy if exists "players add their own suggestions" on public.suggestions;
create policy "players add their own suggestions" on public.suggestions
  for insert to authenticated with check (user_id = (select auth.uid()));

-- force the owner, status and time; enforce the daily limit
create or replace function private.guard_suggestions()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.user_id := auth.uid();
  new.status := 'new';
  new.created_at := now();
  new.message := btrim(new.message);
  if new.user_id is null then raise exception 'not_signed_in'; end if;
  if (select count(*) from public.suggestions s where s.user_id = new.user_id and s.created_at > now() - interval '24 hours') >= 5 then
    raise exception 'suggestion_limit' using hint = 'You can send 5 suggestions a day.';
  end if;
  return new;
end; $$;
drop trigger if exists suggestions_guard on public.suggestions;
create trigger suggestions_guard before insert on public.suggestions for each row execute function private.guard_suggestions();

-- ping the owner's Discord
create or replace function private.alert_suggestion()
returns trigger language plpgsql security definer set search_path = '' as $$
declare who text;
begin
  select coalesce(p.display_name, 'no name') into who from public.profiles p where p.id = new.user_id;
  perform private.discord_alert(format(E'%s **%s** from **%s**%s\n>>> %s',
    case new.kind when 'bug' then '🐞' when 'idea' then '💡' else '✉️' end,
    case new.kind when 'bug' then 'Bug report' when 'idea' then 'Idea' else 'Message' end,
    coalesce(who, 'no name'),
    case when new.contact_ok then ' (ok to email)' else '' end,
    left(new.message, 1500)));
  return new;
end; $$;
drop trigger if exists suggestions_alert on public.suggestions;
create trigger suggestions_alert after insert on public.suggestions for each row execute function private.alert_suggestion();
