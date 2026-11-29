import { useCallback, useEffect, useRef, useState } from "react";
import { EMPTY_PROFILE, loadProfile, loadGames, saveProfileRow, insertGames, updateGame, deleteGame } from "./api.js";
import { KNOWN } from "./decks.js";

const withCustom = (p, names) => {
  const s = new Set(p.customDecks);
  for (const n of names) if (n && !KNOWN.includes(n)) s.add(n);
  return [...s].slice(0, 200);
};

export function useTracker(user) {
  const uid = user?.id;
  const [games, setGames] = useState([]);
  const [profile, setProfile] = useState(EMPTY_PROFILE);
  const [status, setStatus] = useState("loading");
  const profRef = useRef(profile); profRef.current = profile;

  useEffect(() => {
    if (!uid) return;
    let off = false;
    setStatus("loading"); setGames([]); setProfile(EMPTY_PROFILE);
    (async () => {
      try {
        const [p, g] = await Promise.all([loadProfile(uid), loadGames(uid)]);
        if (off) return;
        setProfile(p); setGames(g); setStatus("ready");
      } catch { if (!off) setStatus("error"); }
    })();
    return () => { off = true; };
  }, [uid]);

  const saveProfile = useCallback(async (next) => {
    const cur = profRef.current;
    if (JSON.stringify(next) === JSON.stringify(cur)) return;
    setProfile(next); profRef.current = next;
    await saveProfileRow(uid, next);
  }, [uid]);

  const log = useCallback(async (g) => {
    const [saved] = await insertGames([g]);
    setGames((gs) => [saved, ...gs]);
    const p = profRef.current;
    await saveProfile({ ...p, customDecks: withCustom(p, [g.myDeck, g.oppDeck]), lastMyDeck: g.myDeck, lastRank: g.rank, lastOrder: g.order });
    return saved;
  }, [saveProfile]);

  const remove = useCallback(async (id) => {
    await deleteGame(uid, id);
    setGames((gs) => gs.filter((x) => x.id !== id));
  }, [uid]);

  const edit = useCallback(async (g) => {
    const upd = { myDeck: g.myDeck, oppDeck: g.oppDeck, result: g.result, order: g.order, rank: g.rank, t: g.t };
    await updateGame(uid, g.id, upd);
    setGames((gs) => gs.map((x) => (x.id === g.id ? { ...x, ...upd } : x)));
    const p = profRef.current;
    await saveProfile({ ...p, customDecks: withCustom(p, [g.myDeck, g.oppDeck]) });
  }, [uid, saveProfile]);

  const importGames = useCallback(async (fresh, found) => {
    const added = [];
    try {
      for (let i = 0; i < fresh.length; i += 500) added.push(...(await insertGames(fresh.slice(i, i + 500))));
    } catch {
      setGames((gs) => [...gs, ...added].sort((a, b) => b.t - a.t));
      return null;
    }
    setGames((gs) => [...gs, ...added].sort((a, b) => b.t - a.t));
    // Rebuild season start times from the file if this account has none yet
    const p = profRef.current; let seasons = p.seasons;
    const maxS = Math.max(1, ...found.map((g) => g.season));
    if (!seasons.length && maxS > 1) {
      seasons = [];
      for (let n = 2; n <= maxS; n++) { const ts = found.filter((g) => g.season === n).map((g) => g.t); if (ts.length) seasons.push(Math.min(...ts)); }
      seasons.sort((a, b) => a - b);
    }
    await saveProfile({ ...p, seasons, customDecks: withCustom(p, added.flatMap((g) => [g.myDeck, g.oppDeck])) });
    return added.length;
  }, [saveProfile]);

  const startSeason = useCallback(async () => {
    const t = Date.now(), p = profRef.current;
    await saveProfile({ ...p, seasons: [...p.seasons, t] });
    return t;
  }, [saveProfile]);
  const undoSeason = useCallback(async (t) => {
    const p = profRef.current;
    await saveProfile({ ...p, seasons: p.seasons.filter((x) => x !== t) });
  }, [saveProfile]);

  return { games, profile, status, log, remove, edit, importGames, startSeason, undoSeason };
}
