-- Screenshots on suggestions: up to 3 per suggestion, stored privately in the suggestion-images bucket.
-- The browser shrinks each image and re-saves it as a JPEG (which also drops GPS and other photo data).
-- Files live under <player id>/<random id>.jpg. Players can add and remove only their own; only the owner
-- (in the Supabase dashboard) can browse them. At most 15 uploads per player per 24 hours.

alter table public.suggestions add column if not exists images text[] not null default '{}';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('suggestion-images', 'suggestion-images', false, 2097152, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg'];

drop policy if exists "players upload suggestion images" on storage.objects;
create policy "players upload suggestion images" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'suggestion-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'
    and (select count(*) from storage.objects o
         where o.bucket_id = 'suggestion-images' and o.owner_id = (select auth.uid())::text
           and o.created_at > now() - interval '24 hours') < 15
  );
-- needed so a player's browser can remove an upload if sending the suggestion fails
drop policy if exists "players see their own suggestion images" on storage.objects;
create policy "players see their own suggestion images" on storage.objects for select to authenticated
  using (bucket_id = 'suggestion-images' and owner_id = (select auth.uid())::text);
drop policy if exists "players remove their own suggestion images" on storage.objects;
create policy "players remove their own suggestion images" on storage.objects for delete to authenticated
  using (bucket_id = 'suggestion-images' and owner_id = (select auth.uid())::text);

-- the suggestion may only point at the player's own files, at most 3
create or replace function private.guard_suggestions()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.user_id := auth.uid();
  new.status := 'new';
  new.created_at := now();
  new.message := btrim(new.message);
  new.images := coalesce(new.images, '{}');
  if new.user_id is null then raise exception 'not_signed_in'; end if;
  if cardinality(new.images) > 3 then raise exception 'too_many_images'; end if;
  if exists (select 1 from unnest(new.images) p where p !~ ('^' || new.user_id::text || '/[0-9a-f-]{36}\.jpg$')) then
    raise exception 'bad_image_path';
  end if;
  if (select count(*) from public.suggestions s where s.user_id = new.user_id and s.created_at > now() - interval '24 hours') >= 5 then
    raise exception 'suggestion_limit' using hint = 'You can send 5 suggestions a day.';
  end if;
  return new;
end; $$;

-- Discord alert mentions screenshots
create or replace function private.alert_suggestion()
returns trigger language plpgsql security definer set search_path = '' as $$
declare who text; n int := cardinality(new.images);
begin
  select coalesce(p.display_name, 'no name') into who from public.profiles p where p.id = new.user_id;
  perform private.discord_alert(format(E'%s **%s** from **%s**%s%s\n>>> %s',
    case new.kind when 'bug' then '🐞' when 'idea' then '💡' else '✉️' end,
    case new.kind when 'bug' then 'Bug report' when 'idea' then 'Idea' else 'Message' end,
    coalesce(who, 'no name'),
    case when new.contact_ok then ' (ok to email)' else '' end,
    case when n > 0 then format(' · 📎 %s screenshot%s (Supabase → Storage → suggestion-images)', n, case when n = 1 then '' else 's' end) else '' end,
    left(new.message, 1500)));
  return new;
end; $$;

-- Fix: counting uploads inside the storage policy re-ran the storage policies (infinite recursion).
-- Count in a helper that bypasses them instead.
create or replace function private.suggestion_uploads_today(uid uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::int from storage.objects o
  where o.bucket_id = 'suggestion-images' and o.owner_id = uid::text and o.created_at > now() - interval '24 hours';
$$;
revoke all on function private.suggestion_uploads_today(uuid) from public;
grant execute on function private.suggestion_uploads_today(uuid) to authenticated;
grant usage on schema private to authenticated;
drop policy if exists "players upload suggestion images" on storage.objects;
create policy "players upload suggestion images" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'suggestion-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'
    and private.suggestion_uploads_today((select auth.uid())) < 15
  );
-- trigger functions are never called directly
revoke all on function private.alert_suggestion() from public, anon, authenticated;
revoke all on function private.guard_suggestions() from public, anon, authenticated;
