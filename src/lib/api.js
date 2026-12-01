import { createClient } from "@supabase/supabase-js";
import { canon } from "./decks.js";

// Public project settings. The publishable key is meant to be in the browser; row-level security protects the data.
export const CONFIG = { url: "https://kahjjgcgknwkwpljpvsp.supabase.co", key: "sb_publishable_YgbC8YEKYE1v4lgZRCaazA_kfZBtUpg" };
const DEMO = import.meta.env.VITE_DEMO === "1"; // the standalone demo page never signs in
export const sb = createClient(CONFIG.url, CONFIG.key, {
  auth: DEMO ? { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
    : { flowType: "pkce", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

// a game note: trimmed, at most 500 characters, empty saved as null
export const NOTE_MAX = 500;
export const cleanNote = (v) => String(v ?? "").trim().slice(0, NOTE_MAX) || null;
const COLS = "id,my_deck,opp_deck,result,turn_order,rank,played_at,note";
export const fromRow = (r) => ({
  id: r.id, myDeck: canon(r.my_deck), oppDeck: canon(r.opp_deck), result: r.result === "W" ? "W" : "L",
  order: r.turn_order === "2nd" ? "2nd" : "1st", rank: r.rank || "", t: Date.parse(r.played_at), note: r.note || "",
});
export const toRow = (g) => ({
  my_deck: g.myDeck, opp_deck: g.oppDeck, result: g.result, turn_order: g.order, rank: g.rank || "", played_at: new Date(g.t).toISOString(), note: cleanNote(g.note),
});
export const EMPTY_PROFILE = { displayName: "", playerId: "", customDecks: [], lastMyDeck: "", lastRank: "", lastOrder: "1st", seasons: [], tourSeen: true };

export async function loadProfile(uid) {
  const { data: p, error } = await sb.from("profiles").select("display_name,player_id,custom_decks,last_my_deck,last_rank,last_order,seasons,tour_seen_at").eq("id", uid).maybeSingle();
  // a failed read must not look like an empty profile, or a later save could wipe the real one
  if (error) throw error;
  // first sign-in: the database gives the new profile its player ID and Discord name
  if (!p) { const { data: n } = await sb.from("profiles").insert({ id: uid }).select("display_name,player_id").maybeSingle(); return { ...EMPTY_PROFILE, displayName: n?.display_name || "", playerId: n?.player_id || "", tourSeen: false }; }
  return {
    displayName: p.display_name || "",
    playerId: p.player_id || "",
    customDecks: [...new Set((p.custom_decks || []).map((x) => canon(String(x))))],
    lastMyDeck: canon(p.last_my_deck || ""), lastRank: p.last_rank || "", lastOrder: p.last_order === "2nd" ? "2nd" : "1st",
    seasons: (p.seasons || []).map(Number).filter((x) => x > 0).sort((a, b) => a - b),
    tourSeen: !!p.tour_seen_at,
  };
}
export async function saveProfileRow(uid, p) {
  const { error } = await sb.from("profiles").update({
    custom_decks: p.customDecks, last_my_deck: p.lastMyDeck, last_rank: p.lastRank, last_order: p.lastOrder, seasons: p.seasons,
  }).eq("id", uid);
  if (error) console.warn("profile save failed", error.message);
}
export async function markTourSeen(uid) {
  const { error } = await sb.from("profiles").update({ tour_seen_at: new Date().toISOString() }).eq("id", uid);
  if (error) console.warn("tour flag save failed", error.message);
}
export async function loadGames(uid) {
  const all = [];
  for (let from = 0; from < 20000; from += 1000) {
    const { data, error } = await sb.from("matches").select(COLS).eq("user_id", uid).order("played_at", { ascending: false }).range(from, from + 999);
    if (error) throw error;
    all.push(...data); if (data.length < 1000) break;
  }
  return all.map(fromRow);
}
// Errors the database raises for its logging limits
export class LimitError extends Error { constructor(code, until) { super(code); this.code = code; this.until = until; } }
const limitOf = (error) => (["daily_limit", "game_limit", "account_locked"].find((c) => error?.message?.includes(c)) || null);
export async function loadLock(uid) {
  const { data } = await sb.from("match_locks").select("locked_until,reason").eq("user_id", uid).maybeSingle();
  return data && Date.parse(data.locked_until) > Date.now() ? { until: Date.parse(data.locked_until), reason: data.reason } : null;
}
export async function insertGames(list) {
  const { data, error } = await sb.from("matches").insert(list.map(toRow)).select(COLS);
  if (error) { const c = limitOf(error); throw c ? new LimitError(c) : error; }
  // a locked account's rows are skipped by the database, so fewer come back
  if (data.length < list.length) { const lock = await loadLock((await sb.auth.getUser()).data.user?.id); throw new LimitError("account_locked", lock?.until); }
  return data.map(fromRow);
}
export async function updateGame(uid, id, g) {
  const { error } = await sb.from("matches").update(toRow(g)).eq("id", id).eq("user_id", uid);
  if (error) { const c = limitOf(error); throw c ? new LimitError(c) : error; }
}
export async function deleteGame(uid, id) {
  const { error } = await sb.from("matches").delete().eq("id", id).eq("user_id", uid);
  if (error) throw error;
}
/** Delete my account: screenshots first (the database can't remove files), then the account and,
 *  through the database, every game, note, setting and suggestion. */
export async function deleteAccount(uid) {
  try {
    const { data: files } = await sb.storage.from("suggestion-images").list(uid, { limit: 1000 });
    if (files?.length) await sb.storage.from("suggestion-images").remove(files.map((f) => `${uid}/${f.name}`));
  } catch { /* no screenshots, or storage unreachable: carry on */ }
  const { error } = await sb.rpc("delete_my_account");
  if (error) return false;
  await sb.auth.signOut({ scope: "local" }).catch(() => {});
  return true;
}


/** Send a bug report or idea, with up to 3 screenshots (already shrunk to JPEG).
 *  Returns { ok } or { ok: false, error } with a message for the player. */
export async function sendSuggestion({ kind, message, contactOk, images = [], userId }) {
  const paths = [];
  for (const blob of images.slice(0, 3)) {
    const path = `${userId}/${crypto.randomUUID()}.jpg`;
    const { error } = await sb.storage.from("suggestion-images").upload(path, blob, { contentType: "image/jpeg", upsert: false });
    if (error) {
      if (paths.length) await sb.storage.from("suggestion-images").remove(paths);
      return { ok: false, error: /exceeded|too large|size/i.test(error.message) ? "One of the images is too large. Try a smaller screenshot." : /row-level|policy|security/i.test(error.message) ? "You've uploaded the most screenshots allowed today. Send it without images, or try tomorrow." : "A screenshot didn't upload. Check your connection and try again." };
    }
    paths.push(path);
  }
  const { error } = await sb.from("suggestions").insert({ kind, message, contact_ok: !!contactOk, images: paths });
  if (!error) return { ok: true };
  if (paths.length) await sb.storage.from("suggestion-images").remove(paths); // don't leave orphaned files
  const m = `${error.message} ${error.hint || ""}`;
  if (m.includes("suggestion_limit")) return { ok: false, error: "You've sent 5 suggestions in the last 24 hours, the daily limit. You can send more tomorrow." };
  if (m.includes("not_signed_in") || error.code === "42501") return { ok: false, error: "Sign in again, then send your suggestion." };
  return { ok: false, error: "It didn't send. Check your connection and try again." };
}
