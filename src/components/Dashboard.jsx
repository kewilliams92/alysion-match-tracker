import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { useTracker } from "../lib/useTracker.js";
import { useMedia } from "../lib/hooks.js";
import { KNOWN, TIERS, deckHue, bossName } from "../lib/decks.js";
import { seasonOf as seasonOfRaw, seasonLabel, plural, bestWorstVs, streak } from "../lib/stats.js";
import { sb } from "../lib/api.js";
import LogCard from "./LogCard.jsx";
import Overview, { LastTen } from "./Overview.jsx";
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
const TABS = [["matchups", "Matchups"], ["mydecks", "My decks"], ["history", "Recent games"]];

// Dashboard side card: today's record, last 10 and streak
function FormCard({ list }) {
  const day = new Date().toDateString(), today = list.filter((g) => new Date(g.t).toDateString() === day);
  const tw = today.filter((g) => g.result === "W").length, st = streak(list);
  return (
    <section className="card flex min-h-[150px] flex-1 flex-col overflow-hidden" aria-labelledby="frh">
      <div className="mb-2.5 flex items-baseline justify-between gap-2">
        <h2 id="frh" className="mb-0!">Recent form</h2>
        {list.length > 0 && <span className="text-sm text-mute">Today {today.length ? <b className="text-ink">{tw}–{today.length - tw}</b> : "–"}</span>}
      </div>
      {list.length ? (
        <>
          <LastTen list={list} />
          <p className="m-0 mt-2 text-sm text-mute">Last {Math.min(10, list.length)}, oldest first · Streak <b className="text-ink">{st.k} {st.result === "W" ? (st.k === 1 ? "win" : "wins") : st.k === 1 ? "loss" : "losses"}</b></p>
          {/* taller screens: the latest games fill the rest of the card */}
          <ul className="m-0 mt-3 min-h-0 flex-1 list-none overflow-hidden border-t border-line p-0 pt-1 text-sm">
            {list.slice(0, 12).map((g) => (
              <li key={g.id} className="flex items-center gap-2 border-b border-line py-1.5 last:border-0">
                <b className={`w-8 shrink-0 ${g.result === "W" ? "text-win" : "text-loss"}`}>{g.result === "W" ? "Win" : "Loss"}</b>
                <span className="min-w-0 flex-1 truncate" title={`${g.myDeck} vs ${g.oppDeck}`}><span className="text-mute">vs</span> {g.oppDeck}</span>
                <span className="shrink-0 text-xs text-mute">{new Date(g.t).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</span>
              </li>
            ))}
          </ul>
        </>
      ) : <p className="hint m-0">Your last 10 games and streak show here.</p>}
    </section>
  );
}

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
  // dashboard: laptops and desktops get a one-screen layout
  const dash = useMedia("(min-width: 1100px)");
  const tall = useMedia("(min-height: 960px)"), mid = useMedia("(min-height: 860px)");
  const pieR = tall ? 126 : mid ? 108 : 90;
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
    log: <LogCard key="log" compact={dash} profile={profile} other={other} onLog={onLog} notify={notify} status={status} preview={tour != null ? SAMPLE_LOG : null} lock={tour != null ? null : lock} />,
    overview: <Overview key="ov" list={list} filters={{ fDeck, fRank, fSeason: filters.fSeason }} setFilters={setFilters} wide={wide} strip={dash}
      deckChoices={[[ALL, "All my decks"], ...mine.map((d) => [d, d])]} rankChoices={[[RALL, "All ranks"], ...groups.map((r) => [r, r])]} seasonChoices={seasonChoices} onShare={() => setSharing(true)} />,
    field: dash ? (
      <section className="card flex flex-col" aria-labelledby="fh" data-tour="field">
        <div className="mb-2 flex items-baseline justify-between gap-3" title="Hover or press a slice for your record against it. Click to keep it highlighted."><h2 id="fh" className="mb-0!">What you're facing</h2>{field.total > 0 && <span className="count m-0 whitespace-nowrap">{plural(field.total, "game")} · {plural(field.decks, "deck")}</span>}</div>
        {field.total ? <div className="flex flex-1 items-center"><div className="w-full"><FieldPie side maxR={pieR} slices={field.slices} total={field.total} autoPin={tourId === "field" ? SAMPLE_PIN : null} /></div></div> : <p className="empty">No games for these filters yet.</p>}
      </section>
    ) : (
      <section className="card" aria-labelledby="fh" data-tour="field">
        <h2 id="fh">What you're facing</h2>
        <p className="hint -mt-1.5 mb-2.5">Share of the decks you've played against{fRank === RALL ? "" : ` at ${fRank}`} this season. Hover or press a slice to see how you do against it: with the deck you picked above, or your best and worst deck when showing all decks. Click a slice to keep it highlighted.</p>
        {field.total ? <FieldPie slices={field.slices} total={field.total} autoPin={tourId === "field" ? SAMPLE_PIN : null} /> : <p className="empty">No games for these filters yet.</p>}
        {field.total > 0 && <p className="count">{plural(field.total, "game")} against {plural(field.decks, "deck")}</p>}
      </section>
    ),
    trend: dash ? (
      <section className="card flex flex-col" aria-labelledby="th" data-tour="trend">
        <h2 id="th">Win rate over time</h2>
        <div className="flex flex-1 items-center"><div className="w-full"><TrendChart list={list} height={pieR * 2 + 4} /></div></div>
      </section>
    ) : (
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

  const tab = TABS.some(([v]) => v === view) ? view : "matchups";
  const userBox = (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm leading-snug text-[#dbe3ff]">
      {avatar && <img src={avatar} alt="" className={`${dash ? "h-8 w-8" : "h-9 w-9"} rounded-full bg-white/20 object-cover ring-2 ring-white/40`} />}
      <span>Signed in as <b className="text-white">{name}</b><br /><small className="text-xs text-[#c3cdf5]">{user.demo ? "Demo: nothing is saved" : "Your games are private to you"}</small></span>
      <button type="button" className={`ml-1.5 ${dash ? "min-h-9" : "min-h-10"} cursor-pointer rounded-xl border border-white/35 bg-transparent px-3 py-1.5 text-sm font-semibold text-white hover:bg-white/10`} onClick={startTour}>Take the tour</button>
      {!user.demo && <button type="button" className={`${dash ? "min-h-9" : "min-h-10"} cursor-pointer rounded-xl border border-white/35 bg-white/10 px-3 py-1.5 text-sm font-semibold text-white hover:bg-white/20`} onClick={() => sb.auth.signOut()}>Log out</button>}
    </div>
  );
  const dialogs = (
    <>
      <ShareDialog open={sharing} onClose={closeShare} games={games} seasons={seasons} seasonOf={seasonOf}
        initial={{ deck: fDeck, season: filters.fSeason, rank: fRank }} name={name} avatar={avatar} />
      <EditDialog game={editing} other={other} onClose={closeEdit} onSave={onEdit} />
      <Toast toast={toast} onUndo={() => toast?.undo?.()} />
      {tour != null && <Tour step={tour} setStep={setTour} onEnd={endTour} mobile={!desk} setView={!desk || dash ? setView : null} />}
    </>
  );

  if (dash) return (
    <div className="dash">
      {/* one screen: slim header, a summary strip, then the panels; long lists scroll inside their panel */}
      <div className="flex h-dvh min-h-[680px] flex-col">
        <header className="housing pb-10 pt-2.5">
          <div className="dash-wrap flex items-center justify-between gap-6">
            <h1 className="text-[28px]">Alysion Match Tracker</h1>
            {userBox}
          </div>
        </header>
        <div className="dash-wrap -mt-8"><Reveal i={0}>{blocks.overview}</Reveal></div>
        <main className="dash-wrap mb-3 mt-3 grid min-h-0 flex-1 grid-cols-[316px_minmax(0,1fr)] gap-3">
          <div className="flex min-h-0 flex-col gap-3 overflow-y-auto [scrollbar-color:var(--cob2)_transparent] [scrollbar-width:thin]">
            <Reveal i={1}>{blocks.log}</Reveal>
            <Reveal i={2} className="flex flex-1 flex-col"><FormCard list={list} /></Reveal>
          </div>
          <div className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)] gap-3">
            <div className="grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-3">
              <Reveal i={3} className="grid">{blocks.field}</Reveal>
              <Reveal i={4} className="grid">{blocks.trend}</Reveal>
            </div>
            <Reveal i={5} className="flex min-h-0 flex-col">
              <section className="card dash-tabs flex min-h-0 flex-1 flex-col p-0!" aria-label="Tables" data-tour={tab}>
                <nav aria-label="Tables" className="flex gap-1 border-b border-line px-3 pt-2.5">
                  {TABS.map(([v, label]) => (
                    <button key={v} type="button" aria-current={tab === v ? "page" : undefined} onClick={() => setView(v)}
                      className={`relative -mb-px cursor-pointer border-0 bg-transparent px-3.5 pb-2.5 pt-1.5 font-display text-[21px] font-bold ${tab === v ? "text-ink" : "text-mute hover:text-ink"}`}>
                      {label}
                      {tab === v && <motion.span layoutId="dashTab" className="absolute inset-x-2 bottom-0 h-[3px] rounded-full bg-accent" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
                    </button>
                  ))}
                  {tab === "matchups" && fDeck !== ALL && <span className="ml-auto self-center pb-1.5 text-sm text-mute">Showing {fDeck}</span>}
                </nav>
                <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 [scrollbar-color:var(--cob2)_transparent] [scrollbar-width:thin]">
                  <motion.div key={tab} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}>
                    {blocks[tab]}
                  </motion.div>
                </div>
              </section>
            </Reveal>
          </div>
        </main>
      </div>
      <Footer />
      {dialogs}
    </div>
  );

  return (
    <div>
      <header className="housing pb-[72px] pt-7">
        <div className="wrap flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <motion.div initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4 }}>
            <h1 className="text-[clamp(28px,5vw,40px)]">Alysion Match Tracker</h1>
            <p className="m-0 mt-1.5 text-[15px] text-[#dbe3ff]">Log every game in two taps. See which matchups you win and which ones you struggle with.</p>
          </motion.div>
          {userBox}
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
      {dialogs}
    </div>
  );
}
