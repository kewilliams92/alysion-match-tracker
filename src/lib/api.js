import { createClient } from "@supabase/supabase-js";
import { canon } from "./decks.js";

// Public project settings. The publishable key is meant to be in the browser; row-level security protects the data.
export const CONFIG = { url: "https://kahjjgcgknwkwpljpvsp.supabase.co", key: "sb_publishable_YgbC8YEKYE1v4lgZRCaazA_kfZBtUpg" };
export const sb = createClient(CONFIG.url, CONFIG.key, {
  auth: { flowType: "pkce", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

const COLS = "id,my_deck,opp_deck,result,turn_order,rank,played_at";
export const fromRow = (r) => ({
  id: r.id, myDeck: canon(r.my_deck), oppDeck: canon(r.opp_deck), result: r.result === "W" ? "W" : "L",
  order: r.turn_order === "2nd" ? "2nd" : "1st", rank: r.rank || "", t: Date.parse(r.played_at),
});
export const toRow = (g) => ({
  my_deck: g.myDeck, opp_deck: g.oppDeck, result: g.result, turn_order: g.order, rank: g.rank || "", played_at: new Date(g.t).toISOString(),
});
export const EMPTY_PROFILE = { displayName: "", customDecks: [], lastMyDeck: "", lastRank: "", lastOrder: "1st", seasons: [] };

export async function loadProfile(uid) {
  const { data: p, error } = await sb.from("profiles").select("display_name,custom_decks,last_my_deck,last_rank,last_order,seasons").eq("id", uid).maybeSingle();
  if (!error && !p) { await sb.from("profiles").insert({ id: uid }); return { ...EMPTY_PROFILE }; }
  if (!p) return { ...EMPTY_PROFILE };
  return {
    displayName: p.display_name || "",
    customDecks: [...new Set((p.custom_decks || []).map((x) => canon(String(x))))],
    lastMyDeck: canon(p.last_my_deck || ""), lastRank: p.last_rank || "", lastOrder: p.last_order === "2nd" ? "2nd" : "1st",
    seasons: (p.seasons || []).map(Number).filter((x) => x > 0).sort((a, b) => a - b),
  };
}
export async function saveProfileRow(uid, p) {
  const { error } = await sb.from("profiles").update({
    custom_decks: p.customDecks, last_my_deck: p.lastMyDeck, last_rank: p.lastRank, last_order: p.lastOrder, seasons: p.seasons,
  }).eq("id", uid);
  if (error) console.warn("profile save failed", error.message);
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
export async function insertGames(list) {
  const { data, error } = await sb.from("matches").insert(list.map(toRow)).select(COLS);
  if (error) throw error;
  return data.map(fromRow);
}
export async function updateGame(uid, id, g) {
  const { error } = await sb.from("matches").update(toRow(g)).eq("id", id).eq("user_id", uid);
  if (error) throw error;
}
export async function deleteGame(uid, id) {
  const { error } = await sb.from("matches").delete().eq("id", id).eq("user_id", uid);
  if (error) throw error;
}
export async function enabledProviders() {
  try {
    const r = await fetch(CONFIG.url + "/auth/v1/settings", { headers: { apikey: CONFIG.key } });
    if (r.ok) return (await r.json()).external || {};
  } catch { /* offline: assume Discord */ }
  return { discord: true };
}
