import { useCallback, useEffect, useRef, useState } from "react";
import { EMPTY_PROFILE, loadProfile, loadGames, saveProfileRow, insertGames, updateGame, deleteGame, markTourSeen, loadLock, LimitError } from "./api.js";
import { KNOWN } from "./decks.js";
import { SAMPLE_GAMES, SAMPLE_LOG } from "./sampleGames.js";

const withCustom = (p, names) => {
  const s = new Set(p.customDecks);
  for (const n of names) if (n && !KNOWN.includes(n)) s.add(n);
  return [...s].slice(0, 200);
};

export function useTracker(user) {
  if (user?.demo) return useDemoTracker(); // eslint-disable-line react-hooks/rules-of-hooks
  return useLiveTracker(user);
}

function useLiveTracker(user) {
  const uid = user?.id;
  const [games, setGames] = useState([]);
  const [profile, setProfile] = useState(EMPTY_PROFILE);
  const [status, setStatus] = useState("loading");
  const [lock, setLock] = useState(null);
  const profRef = useRef(profile); profRef.current = profile;

  // Loading right after sign-in can fail on phones (the network blips while switching back from the Discord app).
  // Try up to 3 times, then show an error with Try again; also retry by itself when the page comes back into view.
  const [loadKey, setLoadKey] = useState(0);
  const statusRef = useRef(status); statusRef.current = status;
  const reload = useCallback(() => setLoadKey((k) => k + 1), []);
  useEffect(() => {
    if (!uid) return;
    let off = false;
    setStatus("loading"); if (loadKey === 0) { setGames([]); setProfile(EMPTY_PROFILE); }
    (async () => {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const [p, g, l] = await Promise.all([loadProfile(uid), loadGames(uid), loadLock(uid)]);
          if (off) return;
          setProfile(p); setGames(g); setLock(l); setStatus("ready");
          return;
        } catch {
          if (off) return;
          await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
        }
      }
      if (!off) setStatus("error");
    })();
    return () => { off = true; };
  }, [uid, loadKey]);
  useEffect(() => {
    const back = () => { if (document.visibilityState === "visible" && statusRef.current === "error") reload(); };
    document.addEventListener("visibilitychange", back); window.addEventListener("online", back);
    return () => { document.removeEventListener("visibilitychange", back); window.removeEventListener("online", back); };
  }, [reload]);

  const saveProfile = useCallback(async (next) => {
    const cur = profRef.current;
    if (JSON.stringify(next) === JSON.stringify(cur)) return;
    setProfile(next); profRef.current = next;
    await saveProfileRow(uid, next);
  }, [uid]);

  const onLimit = useCallback(async (e) => { if (e instanceof LimitError && e.code === "account_locked") setLock((await loadLock(uid)) || { until: e.until }); }, [uid]);

  const log = useCallback(async (g) => {
    let saved;
    try { [saved] = await insertGames([g]); } catch (e) { await onLimit(e); throw e; }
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
    const upd = { myDeck: g.myDeck, oppDeck: g.oppDeck, result: g.result, order: g.order, rank: g.rank, t: g.t, note: g.note || "" };
    try { await updateGame(uid, g.id, upd); } catch (e) { await onLimit(e); throw e; }
    setGames((gs) => gs.map((x) => (x.id === g.id ? { ...x, ...upd } : x)));
    const p = profRef.current;
    await saveProfile({ ...p, customDecks: withCustom(p, [g.myDeck, g.oppDeck]) });
  }, [uid, saveProfile]);

  const importGames = useCallback(async (fresh, found) => {
    const added = [];
    try {
      for (let i = 0; i < fresh.length; i += 100) added.push(...(await insertGames(fresh.slice(i, i + 100)))); // small batches, so a limit keeps what fit
    } catch (e) {
      await onLimit(e);
      setGames((gs) => [...gs, ...added].sort((a, b) => b.t - a.t));
      return e instanceof LimitError ? { limit: e.code, added: added.length } : null;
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

  const tourDone = useCallback(async () => {
    if (profRef.current.tourSeen) return;
    const next = { ...profRef.current, tourSeen: true }; setProfile(next); profRef.current = next;
    await markTourSeen(uid);
  }, [uid]);

  return { games, profile, status, lock, log, remove, edit, importGames, startSeason, undoSeason, tourDone, reload };
}

// Demo page: everything lives in memory, starts empty, and the tour runs as for a new player.
let demoId = 0;
function useDemoTracker() {
  // demo.html?seed starts with the sample games and no tour (used for layout previews)
  const seeded = typeof location !== "undefined" && new URLSearchParams(location.search).has("seed");
  const [games, setGames] = useState(() => (seeded ? SAMPLE_GAMES.map((g) => ({ ...g, id: "demo-s" + g.id })) : []));
  const [profile, setProfile] = useState({ ...EMPTY_PROFILE, playerId: "AMT-DEMO42", tourSeen: seeded, lastMyDeck: seeded ? SAMPLE_LOG.myDeck : "" });
  const set = (f) => setProfile((p) => ({ ...p, ...f(p) }));
  const log = useCallback(async (g) => {
    const saved = { ...g, id: "demo-" + ++demoId };
    setGames((gs) => [saved, ...gs]);
    set((p) => ({ customDecks: withCustom(p, [g.myDeck, g.oppDeck]), lastMyDeck: g.myDeck, lastRank: g.rank, lastOrder: g.order }));
    return saved;
  }, []);
  const remove = useCallback(async (id) => setGames((gs) => gs.filter((x) => x.id !== id)), []);
  const edit = useCallback(async (g) => setGames((gs) => gs.map((x) => (x.id === g.id ? { ...x, ...g } : x))), []);
  const importGames = useCallback(async (fresh) => { const add = fresh.map((g) => ({ ...g, id: "demo-" + ++demoId })); setGames((gs) => [...gs, ...add].sort((a, b) => b.t - a.t)); return add.length; }, []);
  const startSeason = useCallback(async () => { const t = Date.now(); set((p) => ({ seasons: [...p.seasons, t] })); return t; }, []);
  const undoSeason = useCallback(async (t) => set((p) => ({ seasons: p.seasons.filter((x) => x !== t) })), []);
  const tourDone = useCallback(async () => set(() => ({ tourSeen: true })), []);
  return { games, profile, status: "ready", lock: null, log, remove, edit, importGames, startSeason, undoSeason, tourDone };
}
