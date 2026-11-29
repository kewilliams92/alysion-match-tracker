-- First-run tour: set when a player finishes or skips the tour, so it shows only on their first sign-in.
alter table public.profiles add column if not exists tour_seen_at timestamptz;
-- everyone who already had an account when this shipped counts as having seen it
update public.profiles set tour_seen_at = now() where tour_seen_at is null;
