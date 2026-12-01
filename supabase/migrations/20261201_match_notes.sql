-- Game notes: an optional private note per game, written from Edit game (not from Log a game).
-- Same row-level rules as the rest of the game, so only the player can read or change it.
alter table public.matches
  add column if not exists note text
  constraint matches_note_len check (note is null or char_length(note) <= 500);
