-- Applied 2026-11-29. Posts to the owner's Discord channel when a player is locked for spam or a new player signs up.
-- The webhook URL lives in Supabase Vault as the secret 'discord_alert_webhook'; with no secret, nothing is sent.
-- Functions: private.discord_alert(text), private.alert_lock(), private.alert_signup()
-- Triggers: match_locks_alert on public.match_locks, profiles_signup_alert on public.profiles
-- (full SQL in the Supabase migration "discord_alerts")
create extension if not exists pg_net with schema extensions;
