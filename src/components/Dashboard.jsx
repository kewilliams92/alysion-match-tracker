import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { useTracker } from "../lib/useTracker.js";
import { useMedia } from "../lib/hooks.js";
import { KNOWN, TIERS, deckHue, bossName } from "../lib/decks.js";
import { seasonOf as seasonOfRaw, seasonLabel, plural, bestWorstVs } from "../lib/stats.js";
import { sb } from "../lib/api.js";
import LogCard from "./LogCard.jsx";
import Overview from "./Overview.jsx";
import FieldPie from "./FieldPie.jsx";
import { sliceSlots } from "../lib/pieGeo.js";
import TrendChart from "./TrendChart.jsx";
import { Matchups, MyDecks, History } from "./Tables.jsx";
import { EditDialog, Toast, DataTools } from "./Extras.jsx";
import ShareDialog from "./ShareDialog.jsx";
import Footer from "./Footer.jsx";
import Tour, { TOUR_STEPS } from "./Tour.jsx";
import { SAMPLE_GAMES, SAMPLE_CHECK, SAMPLE_PIN, SAMPLE_LOG } from "../lib/sampleGames.js";

const ALL = "__all__", RALL = "__allranks__", SCUR = "__cur__", SALL = "__allseasons__";
const SLOTS = ["--s1", "--s2", "--s3", "--s4", "--s5", "--s6", "--s7"];
const NO_SEASONS = [];
const limitMsg = (e) => (e?.code === "daily_limit" ? "You've logged 500 games in the last 24 hours, the daily limit. You can log more tomorrow." : e?.code === "game_limit" ? "Your account has reached the 10,000-game limit." : e?.code === "account_locked" ? "Logging is paused on your account. See the note in Log a game." : null);
const VIEWS = [["matchups", "Matchups"], ["mydecks", "My decks"], ["trends", "Trends"], ["history", "Recent games"]];

// One orchestrated entrance: cards rise in order on first load
const Reveal = ({ i, children, className }) => (
  <motion.div className={className} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 + i * 0.06, type: "spring", stiffness: 260, damping: 28 }}>
    {children}
  </motion.div>
);

export default function Dashboard({ user }) {
  const T = useTracker(user);
  const { games: realGames, profile, status, lock } = T;
  // first-run tour: shows sample games (look only) until it ends
  const [tour, setTour] = useState(null);
  const games = tour != null ? SAMPLE_GAMES : realGames;
  const seasons = tour != null ? NO_SEASONS : profile.seasons;
  const wide = useMedia("(min-width: 1380px)"), desk = useMedia("(min-width: 960px)");
  const [filters, setFilters] = useState({ fDeck: ALL, fRank: RALL, fSeason: SCUR });
  const [view, setView] = useState(() => { const h = location.hash.slice(1); return VIEWS.some(([v]) => v === h) ? h : "matchups"; });
  const [toast, setToast] = useState(null);
  const [editing, setEditing] = useState(null);
  const tTimer = useRef(null);
  const closeEdit = useCallback(() => setEditing(null), []);
  const [sharing, setSharing] = useState(false);
  const closeShare = useCallback(() => setSharing(false), []);

  useEffect(() => { if (!desk) history.replaceState(null, "", "#" + view); }, [view, desk]);

  // only a brand-new account (first sign-in) gets the tour automatically
  const started = useRef(false);
  useEffect(() => {
    if (started.current || status !== "ready" || profile.tourSeen) return;
    started.current = true; startTour();
  }, [status, profile.tourSeen]); // eslint-disable-line react-hooks/exhaustive-deps
  function startTour() {
    document.activeElement?.blur?.();
    setFilters({ fDeck: ALL, fRank: RALL, fSeason: SCUR }); setSharing(false); setEditing(null); setTour(0);
  }
  function endTour(how) {
    setTour(null); setFilters({ fDeck: ALL, fRank: RALL, fSeason: SCUR }); setView("matchups");
    T.tourDone();
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (how === "log") setTimeout(() => document.getElementById("myDeckQ")?.focus(), 450);
  }
  const tourId = tour != null ? TOUR_STEPS[tour].id : null;

  const notify = useCallback((msg, undo = null) => {
    clearTimeout(tTimer.current);
    setToast({ msg, undo, k: Date.now() });
    tTimer.current = setTimeout(() => setToast(null), 6000);
  }, []);

  const seasonOf = useCallback((t) => seasonOfRaw(seasons, t), [seasons]);
  const cur = seasons.length + 1;
  const other = useMemo(() => {
    const s = new Set(profile.customDecks); for (const g of games) { s.add(g.myDeck); s.add(g.oppDeck); }
    s.delete(""); for (const k of KNOWN) s.delete(k);
    return [...s].sort((a, b) => a.localeCompare(b));
  }, [games, profile.customDecks]);

  const inSeason = useMemo(() => {
    const v = filters.fSeason; if (v === SALL) return games;
    const n = v === SCUR ? cur : +v; return games.filter((g) => seasonOf(g.t) === n);
  }, [games, filters.fSeason, cur, seasonOf]);
  const mine = [...new Set(inSeason.map((g) => g.myDeck))].sort((a, b) => a.localeCompare(b));
  const groups = [...TIERS, "Master"].filter((r) => inSeason.some((g) => g.rank.startsWith(r)));
  const fDeck = filters.fDeck === ALL || mine.includes(filters.fDeck) ? filters.fDeck : ALL;
  const fRank = filters.fRank === RALL || groups.includes(filters.fRank) ? filters.fRank : RALL;
  const sr = inSeason.filter((g) => fRank === RALL || g.rank.startsWith(fRank));
  const list = sr.filter((g) => fDeck === ALL || g.myDeck === fDeck);

  const seasonChoices = [[SCUR, `${seasonLabel(seasons, cur)} · current`], ...Array.from({ length: cur - 1 }, (_, k) => cur - 1 - k).map((n) => [String(n), seasonLabel(seasons, n)]), ...(cur > 1 ? [[SALL, "All seasons"]] : [])];

  // Pie: every deck you face gets its own slice, coloured by the deck's card colour (white for two-colour decks)
  const field = useMemo(() => {
    const c = new Map(), won = new Map();
    for (const g of sr) { c.set(g.oppDeck, (c.get(g.oppDeck) || 0) + 1); if (g.result === "W") won.set(g.oppDeck, (won.get(g.oppDeck) || 0) + 1); }
    const ranked = [...c.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const all = new Map(); for (const g of games) all.set(g.oppDeck, (all.get(g.oppDeck) || 0) + 1);
    const overall = [...all.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map((x) => x[0]);
    const slots = sliceSlots(ranked.map(([d]) => { const k = overall.indexOf(d); return k >= 0 ? k : null; }));
    // what pressing a slice shows: your record with the selected deck, or your best and worst deck against it
    const bw = fDeck === ALL ? bestWorstVs(sr) : null;
    const pctTxt = (w, n) => `${Math.round((w / n) * 1000) / 10}%`;
    const recFor = (d) => {
      if (fDeck !== ALL) {
        const g = sr.filter((x) => x.myDeck === fDeck && x.oppDeck === d), w = g.filter((x) => x.result === "W").length;
        return g.length ? [{ t: `${w}–${g.length - w} · ${pctTxt(w, g.length)} won`, good: w / g.length >= 0.5 }] : [{ t: "No games against this deck", full: `No games against this deck using ${fDeck}`, good: null }, { t: `using ${bossName(fDeck)}`, full: "", good: null }];
      }
      const e = bw.get(d);
      if (!e) { const n = c.get(d), w = won.get(d) || 0; return [{ t: `${w}–${n - w} · ${pctTxt(w, n)} won`, good: w / n >= 0.5 }]; }
      const one = !e.worst, bp = e.best.w / e.best.n;
      const lines = [{ t: `${one ? "With" : "Best"} ${pctTxt(e.best.w, e.best.n)}: ${bossName(e.best.me)}`, full: `${one ? "With" : "Best:"} ${e.best.me} ${pctTxt(e.best.w, e.best.n)} (${e.best.w}–${e.best.n - e.best.w})`, good: one ? bp >= 0.5 : true }];
      if (e.worst) lines.push({ t: `Worst ${pctTxt(e.worst.w, e.worst.n)}: ${bossName(e.worst.me)}`, full: `Worst: ${e.worst.me} ${pctTxt(e.worst.w, e.worst.n)} (${e.worst.w}–${e.worst.n - e.worst.w})`, good: false });
      return lines;
    };
    const slices = ranked.map(([d, n], i) => {
      const hue = deckHue(d), color = hue ? `var(--d${hue})` : `var(${SLOTS[slots[i]]})`;
      return { d, n, rec: recFor(d), color, line: hue === "Multi" ? "var(--mute)" : color };
    });
    return { slices, total: sr.length, decks: ranked.length };
  }, [sr, games, fDeck]);

  const onLog = async (g) => {
    try {
      const saved = await T.log(g);
      notify(`Saved: ${g.result === "W" ? "win" : "loss"} vs ${g.oppDeck}`, async () => { setToast(null); try { await T.remove(saved.id); } catch { notify("Couldn't undo that game."); } });
      return true;
    } catch (e) { notify(limitMsg(e) || "Couldn't save that game. Check your connection and try again."); return false; }
  };
  const onDelete = async (id) => { try { await T.remove(id); } catch { notify("Couldn't delete that game."); } };
  const onEdit = async (g) => {
    try { await T.edit(g); notify(`Updated: ${g.result === "W" ? "win" : "loss"} vs ${g.oppDeck}`); return true; }
    catch (e) { notify(limitMsg(e) || "Couldn't save that change. Try again."); return false; }
  };
  const onNewSeason = async () => {
    const t = await T.startSeason(); setFilters((f) => ({ ...f, fSeason: SCUR }));
    notify(`Season ${cur + 1} started. Matchups are back to zero.`, async () => { setToast(null); await T.undoSeason(t); });
  };

  const emptyText = `No games logged${fDeck === ALL && fRank === RALL ? (filters.fSeason === SCUR && seasons.length ? " this season" : "") : " for this filter"} yet. Log your first game and your matchups appear here.`;
  const meta = user.user_metadata || {};
  const name = profile.displayName || meta.full_name || meta.name || meta.user_name || user.email || "you";
  const avatar = meta.avatar_url && /^https:\/\//.test(meta.avatar_url) ? meta.avatar_url : null;

  const blocks = {
    log: <LogCard key="log" profile={profile} other={other} onLog={onLog} notify={notify} status={status} preview={tour != null ? SAMPLE_LOG : null} lock={tour != null ? null : lock} />,
    overview: <Overview key="ov" list={list} filters={{ fDeck, fRank, fSeason: filters.fSeason }} setFilters={setFilters} wide={wide}
      deckChoices={[[ALL, "All my decks"], ...mine.map((d) => [d, d])]} rankChoices={[[RALL, "All ranks"], ...groups.map((r) => [r, r])]} seasonChoices={seasonChoices} onShare={() => setSharing(true)} />,
    field: (
      <section className="card" aria-labelledby="fh" data-tour="field">
        <h2 id="fh">What you're facing</h2>
        <p className="hint -mt-1.5 mb-2.5">Share of the decks you've played against{fRank === RALL ? "" : ` at ${fRank}`} this season. Hover or press a slice to see how you do against it: with the deck you picked above, or your best and worst deck when showing all decks. Click a slice to keep it highlighted.</p>
        {field.total ? <FieldPie slices={field.slices} total={field.total} autoPin={tourId === "field" ? SAMPLE_PIN : null} /> : <p className="empty">No games for these filters yet.</p>}
        {field.total > 0 && <p className="count">{plural(field.total, "game")} against {plural(field.decks, "deck")}</p>}
      </section>
    ),
    trend: (
      <section className="card" aria-labelledby="th" data-tour="trend">
        <h2 id="th">Win rate over time</h2>
        <p className="hint -mt-1.5 mb-2">Your overall win rate after each game, for the filters above. Hover or tap the line to see a game.</p>
        <TrendChart list={list} />
      </section>
    ),
    matchups: <Matchups list={list} srList={sr} allDecks={fDeck === ALL} deck={fDeck} emptyText={emptyText} onNewSeason={onNewSeason} nextSeason={cur + 1} demoPick={tourId === "matchups" ? SAMPLE_CHECK : null} />,
    mydecks: <MyDecks srList={sr} />,
    history: (
      <History list={list} onEdit={setEditing} onDelete={onDelete}>
        <DataTools games={games} seasonOf={seasonOf} onImport={T.importGames} />
      </History>
    ),
  };

  return (
    <div>
      <header className="housing pb-[72px] pt-7">
        <div className="wrap flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <motion.div initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4 }}>
            <h1 className="text-[clamp(28px,5vw,40px)]">Alysion Match Tracker</h1>
            <p className="m-0 mt-1.5 text-[15px] text-[#dbe3ff]">Log every game in two taps. See which matchups you win and which ones you struggle with.</p>
          </motion.div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm leading-snug text-[#dbe3ff]">
            {avatar && <img src={avatar} alt="" className="h-9 w-9 rounded-full bg-white/20 object-cover ring-2 ring-white/40" />}
            <span>Signed in as <b className="text-white">{name}</b><br /><small className="text-xs text-[#c3cdf5]">{user.demo ? "Demo: nothing is saved" : "Your games are private to you"}</small></span>
            <button type="button" className="ml-1.5 min-h-10 cursor-pointer rounded-xl border border-white/35 bg-transparent px-3 py-2 text-sm font-semibold text-white hover:bg-white/10" onClick={startTour}>Take the tour</button>
            {!user.demo && <button type="button" className="min-h-10 cursor-pointer rounded-xl border border-white/35 bg-white/10 px-3 py-2 text-sm font-semibold text-white hover:bg-white/20" onClick={() => sb.auth.signOut()}>Log out</button>}
          </div>
        </div>
      </header>

      <main className="wrap -mt-12 mb-12 grid gap-[18px]">
        {desk ? (
          <>
            <Reveal i={0}>{blocks.overview}</Reveal>
            {wide ? (
              <div className="grid grid-cols-[minmax(0,350px)_minmax(0,1fr)_minmax(0,1fr)] items-start gap-[18px]">
                <div className="grid gap-[18px]"><Reveal i={1}>{blocks.log}</Reveal><Reveal i={4}>{blocks.trend}</Reveal></div>
                <div className="grid gap-[18px]"><Reveal i={2}>{blocks.matchups}</Reveal><Reveal i={5}>{blocks.mydecks}</Reveal></div>
                <div className="grid gap-[18px]"><Reveal i={3}>{blocks.field}</Reveal><Reveal i={6}>{blocks.history}</Reveal></div>
              </div>
            ) : (
              <div className="grid grid-cols-[minmax(0,340px)_minmax(0,1fr)] items-start gap-[18px]">
                <div className="grid gap-[18px]"><Reveal i={1}>{blocks.log}</Reveal><Reveal i={3}>{blocks.trend}</Reveal></div>
                <div className="grid gap-[18px]"><Reveal i={2}>{blocks.field}</Reveal><Reveal i={4}>{blocks.matchups}</Reveal><Reveal i={5}>{blocks.mydecks}</Reveal><Reveal i={6}>{blocks.history}</Reveal></div>
              </div>
            )}
          </>
        ) : (
          <>
            <Reveal i={0}>{blocks.log}</Reveal>
            <Reveal i={1}>{blocks.overview}</Reveal>
            <nav aria-label="Views" className="flex flex-wrap gap-1.5">
              {VIEWS.map(([v, label]) => (
                <button key={v} type="button" aria-current={view === v ? "page" : undefined} onClick={() => setView(v)}
                  className={`relative cursor-pointer rounded-full border border-line px-3.5 py-2 text-[15px] font-semibold ${view === v ? "text-card" : "text-ink"}`}>
                  {view === v && <motion.span layoutId="tabPill" className="absolute inset-[-1px] -z-0 rounded-full bg-ink" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
                  <span className="relative">{label}</span>
                </button>
              ))}
            </nav>
            <motion.div key={view} className="grid gap-[18px]" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
              {view === "matchups" && blocks.matchups}
              {view === "mydecks" && blocks.mydecks}
              {view === "trends" && <>{blocks.field}{blocks.trend}</>}
              {view === "history" && blocks.history}
            </motion.div>
          </>
        )}
      </main>
      <Footer />
      <ShareDialog open={sharing} onClose={closeShare} games={games} seasons={seasons} seasonOf={seasonOf}
        initial={{ deck: fDeck, season: filters.fSeason, rank: fRank }} name={name} avatar={avatar} />
      <EditDialog game={editing} other={other} onClose={closeEdit} onSave={onEdit} />
      <Toast toast={toast} onUndo={() => toast?.undo?.()} />
      {tour != null && <Tour step={tour} setStep={setTour} onEnd={endTour} mobile={!desk} setView={setView} />}
    </div>
  );
}
