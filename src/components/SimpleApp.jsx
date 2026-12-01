import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTracker } from "../lib/useTracker.js";
import { useMedia } from "../lib/hooks.js";
import { KNOWN, TIERS, deckHue, bossName } from "../lib/decks.js";
import { seasonOf as seasonOfRaw, seasonLabel, plural, bestWorstVs } from "../lib/stats.js";
import { sb } from "../lib/api.js";
import FieldPie from "./FieldPie.jsx";
import { sliceSlots } from "../lib/pieGeo.js";
import { Matchups, MyDecks, History } from "./Tables.jsx";
import { EditDialog, Toast, DataTools } from "./Extras.jsx";
import ShareDialog from "./ShareDialog.jsx";
import Footer from "./Footer.jsx";
import Tour, { TOUR_STEPS } from "./Tour.jsx";
import { SAMPLE_GAMES, SAMPLE_CHECK, SAMPLE_PIN, SAMPLE_LOG } from "../lib/sampleGames.js";
import { Select } from "@/components/base/select/select";
import { Button } from "@/components/base/buttons/button";
import { Avatar } from "@/components/base/avatar/avatar";
import { Dropdown } from "@/components/base/dropdown/dropdown";
import { Tabs, TabList, Tab, TabPanel } from "@/components/application/tabs/tabs";
import { Button as AriaButton } from "react-aria-components";
import { LogOut01, Compass03, ArrowLeft, ArrowRight, Lightbulb02, InfoCircle, XClose } from "@untitledui/icons";
import { useTheme, ThemeSwitch } from "./simple/Theme.jsx";
import { navigate } from "../lib/route.jsx";
import { signInInfo, providerName } from "../lib/signins.js";
import { DeckAvatar } from "./FieldPie.jsx";
import LogBox from "./simple/LogBox.jsx";
import NumbersCard from "./simple/NumbersCard.jsx";

const ALL = "__all__", RALL = "__allranks__", SCUR = "__cur__", SALL = "__allseasons__";
const SLOTS = ["--s1", "--s2", "--s3", "--s4", "--s5", "--s6", "--s7"];
const NO_SEASONS = [];
const limitMsg = (e) => (e?.code === "daily_limit" ? "You've logged 500 games in the last 24 hours, the daily limit. You can log more tomorrow." : e?.code === "game_limit" ? "Your account has reached the 10,000-game limit." : e?.code === "account_locked" ? "Logging is paused on your account. See the note in Log a game." : null);
const TABS = [["matchups", "Matchups"], ["mydecks", "My decks"], ["history", "All games"]];

function Filter({ label, value, choices, onChange }) {
  return (
    <Select aria-label={label} size="sm" selectedKey={value} onSelectionChange={(k) => onChange(String(k))} items={choices.map(([id, l]) => ({ id, label: l }))} className="min-w-0">
      {(item) => <Select.Item id={item.id}>{item.label}</Select.Item>}
    </Select>
  );
}

export default function SimpleApp({ user }) {
  const [themeMode, setThemeMode] = useTheme();
  const T = useTracker(user);
  const { games: realGames, profile, status, lock, reload } = T;
  // first-run tour: shows sample games (look only) until it ends
  const [tour, setTour] = useState(null);
  const games = tour != null ? SAMPLE_GAMES : realGames;
  const seasons = tour != null ? NO_SEASONS : profile.seasons;
  const desk = useMedia("(min-width: 960px)");
  const [filters, setFilters] = useState({ fDeck: ALL, fRank: RALL, fSeason: SCUR });
  // the deck picked in Log a game: the stats follow it, even before its first game
  const [picked, setPicked] = useState("");
  const onDeckChange = useCallback((d) => { setPicked(d || ""); setFilters((f) => ({ ...f, fDeck: d || ALL })); }, []);
  // same for the rank: "Gold III" in Log a game shows your Gold stats
  const [pickedTier, setPickedTier] = useState("");
  const onRankChange = useCallback((r) => {
    const tier = [...TIERS, "Master"].find((t) => (r || "").startsWith(t)) || "";
    setPickedTier(tier); setFilters((f) => ({ ...f, fRank: tier || RALL }));
  }, []);
  const [view, setView] = useState("matchups");
  // two pages: home (log a game + numbers) and details (#details); the browser's back button works too
  const [page, setPage] = useState(() => (location.hash === "#details" ? "details" : "home"));
  useEffect(() => {
    const on = () => setPage(location.hash === "#details" ? "details" : "home");
    addEventListener("hashchange", on); return () => removeEventListener("hashchange", on);
  }, []);
  const go = useCallback((p) => {
    const want = p === "details" ? "#details" : "";
    if (location.hash !== want) { if (want) location.hash = "details"; else history.pushState(null, "", location.pathname + location.search); }
    setPage(p); window.scrollTo({ top: 0 });
  }, []);
  // the tour moves between pages and tabs
  const tourView = useCallback((v) => {
    if (v === "matchups" || v === "mydecks" || v === "history") { setView(v); go("details"); }
    else if (v === "field") go("details");
    else go("home");
  }, [go]);
  const [toast, setToast] = useState(null);
  const [editing, setEditing] = useState(null);
  const tTimer = useRef(null);
  const closeEdit = useCallback(() => setEditing(null), []);
  const [sharing, setSharing] = useState(false);
  const closeShare = useCallback(() => setSharing(false), []);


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
    setTour(null); setFilters({ fDeck: ALL, fRank: RALL, fSeason: SCUR }); setView("matchups"); go("home");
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
  const fDeck = filters.fDeck === ALL || mine.includes(filters.fDeck) || (picked && filters.fDeck === picked) ? filters.fDeck : ALL;
  const fRank = filters.fRank === RALL || groups.includes(filters.fRank) || (pickedTier && filters.fRank === pickedTier) ? filters.fRank : RALL;
  const sr = inSeason.filter((g) => fRank === RALL || g.rank.startsWith(fRank));
  const list = sr.filter((g) => fDeck === ALL || g.myDeck === fDeck);

  const seasonChoices = [[SCUR, `${seasonLabel(seasons, cur)} · current`], ...Array.from({ length: cur - 1 }, (_, k) => cur - 1 - k).map((n) => [String(n), seasonLabel(seasons, n)]), ...(cur > 1 ? [[SALL, "All seasons"]] : [])];

  // Pie: every deck you face gets its own slice, coloured by the deck's card colour (white for two-colour decks).
  // With one of your decks picked, it shows only the decks you've faced with that deck.
  const field = useMemo(() => {
    const src = fDeck === ALL ? sr : list;
    const c = new Map(), won = new Map();
    for (const g of src) { c.set(g.oppDeck, (c.get(g.oppDeck) || 0) + 1); if (g.result === "W") won.set(g.oppDeck, (won.get(g.oppDeck) || 0) + 1); }
    const ranked = [...c.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const all = new Map(); for (const g of games) all.set(g.oppDeck, (all.get(g.oppDeck) || 0) + 1);
    const overall = [...all.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map((x) => x[0]);
    const slots = sliceSlots(ranked.map(([d]) => { const k = overall.indexOf(d); return k >= 0 ? k : null; }));
    // what pressing a slice shows: your record with the selected deck, or your best and worst deck against it
    const bw = fDeck === ALL ? bestWorstVs(sr) : null;
    const pctTxt = (w, n) => `${Math.round((w / n) * 1000) / 10}%`;
    const recFor = (d) => {
      if (fDeck !== ALL) {
        const g = src.filter((x) => x.oppDeck === d), w = g.filter((x) => x.result === "W").length;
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
    return { slices, total: src.length, decks: ranked.length };
  }, [sr, list, games, fDeck]);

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
  // sign-in methods: fresh from the server, since a new method may have just been connected
  const [authUser, setAuthUser] = useState(user);
  useEffect(() => { if (!user.demo) sb.auth.getUser().then(({ data }) => { if (data?.user) setAuthUser(data.user); }); }, [user]);
  const signin = signInInfo(authUser);
  const [linkNote, setLinkNote] = useState(false);
  useEffect(() => {
    if (!signin?.justLinked) return;
    const k = "amt-linked-" + signin.key;
    try { if (localStorage.getItem(k)) return; localStorage.setItem(k, "1"); } catch { /* storage off: show it anyway */ }
    setLinkNote(true);
  }, [signin?.justLinked, signin?.key]);
  const meta = user.user_metadata || {};
  const name = profile.displayName || meta.full_name || meta.name || meta.user_name || user.email || "you";
  const avatar = meta.avatar_url && /^https:\/\//.test(meta.avatar_url) ? meta.avatar_url : null;


  const first = String(name).split(/\s+/)[0];
  const deckChoices = [[ALL, "All my decks"], ...[...mine, ...(fDeck !== ALL && !mine.includes(fDeck) ? [fDeck] : [])].sort((a, b) => a.localeCompare(b)).map((d) => [d, d])];
  const rankChoices = [[RALL, "All ranks"], ...[...TIERS, "Master"].filter((r) => groups.includes(r) || r === fRank).map((r) => [r, r])];
  const card = "rounded-xl bg-primary shadow-xs ring-1 ring-secondary";
  const filtersEl = (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:w-[600px]">
      <div className="col-span-2 sm:col-span-1"><Filter label="Show stats for" value={fDeck} choices={deckChoices} onChange={(v) => setFilters((f) => ({ ...f, fDeck: v }))} /></div>
      <Filter label="At rank" value={fRank} choices={rankChoices} onChange={(v) => setFilters((f) => ({ ...f, fRank: v }))} />
      <Filter label="Season" value={filters.fSeason} choices={seasonChoices} onChange={(v) => setFilters((f) => ({ ...f, fSeason: v }))} />
    </div>
  );

  return (
    <div className="flex min-h-dvh flex-col bg-secondary">
      <header className="border-b border-secondary bg-primary">
        <div className="mx-auto flex w-full max-w-[1200px] items-center gap-3 px-4 py-3 md:px-8">
          <a href="#" onClick={(e) => { e.preventDefault(); go("home"); }} className="flex items-center gap-3 rounded-lg outline-focus-ring focus-visible:outline-2 focus-visible:outline-offset-4">
            <span className="grid size-9 place-items-center rounded-lg bg-[var(--offwhite)] font-display text-xl font-bold text-[var(--on-offwhite)] ring-1 ring-[#e2ddd1] dark:ring-transparent">A</span>
            <span className="font-display text-[22px] leading-none font-bold text-primary">Alysion Match Tracker</span>
          </a>
          <div className="ml-auto flex items-center gap-2">
            <ThemeSwitch mode={themeMode} setMode={setThemeMode} />
            <span className="hidden sm:inline-flex"><Button size="sm" color="tertiary" iconLeading={Compass03} onClick={startTour}>Take the tour</Button></span>
            <Dropdown.Root>
              <AriaButton aria-label="Account" className="cursor-pointer rounded-full outline-focus-ring focus-visible:outline-2 focus-visible:outline-offset-2">
                <Avatar size="sm" src={avatar} alt={name} initials={first.slice(0, 1).toUpperCase()} />
              </AriaButton>
              <Dropdown.Popover className="w-60">
                <div className="border-b border-secondary px-4 py-3 text-sm"><b className="block text-primary">{name}</b><span className="text-tertiary">{user.demo ? "Demo: nothing is saved" : "Your games are private to you"}</span>
                  {signin && <span className="mt-1.5 block text-tertiary">Signed in with <b className="text-secondary">{providerName(signin.current)}</b>{signin.others.length > 0 && <><br />{signin.others.map(providerName).join(" and ")} also connected</>}</span>}</div>
                <Dropdown.Menu onAction={(k) => { if (k === "tour") startTour(); if (k === "out") sb.auth.signOut(); if (k === "about") navigate("/about"); if (k === "ideas") navigate("/suggestions"); }} disabledKeys={user.demo ? ["out"] : []}>
                  <Dropdown.Item id="tour" icon={Compass03} label="Take the tour" />
                  <Dropdown.Item id="about" icon={InfoCircle} label="About" />
                  <Dropdown.Item id="ideas" icon={Lightbulb02} label="Suggestions" />
                  <Dropdown.Item id="out" icon={LogOut01} label={user.demo ? "Log out (off in the demo)" : "Log out"} />
                </Dropdown.Menu>
              </Dropdown.Popover>
            </Dropdown.Root>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 md:px-8 md:py-8">
        {linkNote && signin && (
          <div role="status" className="mb-6 flex items-start gap-3 rounded-xl bg-primary px-4 py-3.5 shadow-xs ring-1 ring-secondary">
            <InfoCircle className="mt-0.5 size-5 shrink-0 text-fg-brand-primary" aria-hidden="true" />
            <p className="m-0 flex-1 text-[15px] text-secondary">
              You signed in with <b className="text-primary">{providerName(signin.current)}</b>. It uses the same email as your {signin.others.map(providerName).join(" and ")} sign-in, so you're in your existing account and all your games are here. You can sign in with either one from now on.
            </p>
            <button type="button" aria-label="Dismiss" onClick={() => setLinkNote(false)} className="-m-1 cursor-pointer rounded-md border-0 bg-transparent p-1 text-fg-quaternary hover:text-fg-secondary"><XClose className="size-5" /></button>
          </div>
        )}
        {(status === "loading" || status === "error") && tour == null && (
          <div role="status" className={`mb-6 flex items-center gap-3 rounded-xl px-4 py-3.5 shadow-xs ring-1 ${status === "error" ? "bg-error-primary ring-error_subtle" : "bg-primary ring-secondary"}`}>
            {status === "loading"
              ? <span className="size-4 shrink-0 animate-spin rounded-full border-2 border-secondary border-t-[var(--solid)]" aria-hidden="true" />
              : <InfoCircle className="size-5 shrink-0 text-fg-error-primary" aria-hidden="true" />}
            <p className="m-0 flex-1 text-[15px] text-secondary">
              {status === "loading" ? "Loading your games…" : "Couldn't load your games. They're still saved; this is usually a weak connection."}
            </p>
            {status === "error" && <Button size="sm" color="secondary" onClick={reload}>Try again</Button>}
          </div>
        )}
        {page === "home" ? (
          <>
            <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <h1 className="font-display text-[30px] leading-tight font-bold text-primary md:text-[34px]">Welcome back, {first}</h1>
                <p className="m-0 mt-1 text-md text-tertiary">{seasonLabel(seasons, cur)} · {plural(inSeason.length, "game")} logged this season</p>
              </div>
              {filtersEl}
            </div>
            <div className="grid gap-6 lg:grid-cols-[380px_minmax(0,1fr)]">
              <LogBox onDeckChange={onDeckChange} onRankChange={onRankChange} profile={profile} other={other} onLog={onLog} notify={notify} status={status} lock={tour != null ? null : lock} preview={tour != null ? SAMPLE_LOG : null} />
              <NumbersCard list={list} onShare={() => setSharing(true)} />
            </div>
            {/* the way into the details page */}
            <section data-tour="details" className={`${card} mt-6 flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center`} aria-labelledby="dth">
              {field.slices.length > 0 && (
                <div className="flex shrink-0 -space-x-2" aria-hidden="true">
                  {field.slices.slice(0, 4).map((x) => <span key={x.d} className="rounded-full ring-2 ring-bg-primary"><DeckAvatar deck={x.d} color={x.color} size={40} /></span>)}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h2 id="dth" className="font-display text-[22px] leading-none text-primary">Matchups and all games</h2>
                <p className="m-0 mt-1 text-sm text-tertiary">{field.total ? `What you're facing (${plural(field.decks, "deck")}), how each matchup is going, and all ${plural(list.length, "game")}.` : "What you're facing, how each matchup is going, and every game you've logged."}</p>
              </div>
              <Button size="lg" color="primary" iconTrailing={ArrowRight} onClick={() => go("details")} className="sm:shrink-0">See details</Button>
            </section>
          </>
        ) : (
          <>
            <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <span data-tour="back" className="inline-flex"><Button size="md" color="secondary" iconLeading={ArrowLeft} onClick={() => go("home")}>Back to log a game</Button></span>
                <h1 className="mt-4 font-display text-[30px] leading-tight font-bold text-primary md:text-[34px]">Matchups and games</h1>
                <p className="m-0 mt-1 text-md text-tertiary">{seasonLabel(seasons, cur)} · {plural(list.length, "game")} for these filters</p>
              </div>
              {filtersEl}
            </div>
            <section className={card} aria-labelledby="fh" data-tour="field">
              <div className="border-b border-secondary px-5 py-4">
                <h2 id="fh" className="font-display text-[24px] leading-none text-primary">What you're facing</h2>
                <p className="m-0 mt-1 text-sm text-tertiary">{field.total ? `${plural(field.total, "game")}${fDeck !== ALL ? ` with ${fDeck}` : ""} against ${plural(field.decks, "deck")}. Hover or press a slice for your record; click to keep it highlighted.` : fDeck !== ALL ? `No games with ${fDeck} for these filters yet.` : "The decks you play against show here."}</p>
              </div>
              <div className="px-5 py-5">{field.total ? <FieldPie slices={field.slices} total={field.total} autoPin={tourId === "field" ? SAMPLE_PIN : null} /> : <p className="py-8 text-center text-sm text-tertiary">No games for these filters yet.</p>}</div>
            </section>
            <section className={`${card} legacy mt-6`} aria-label="Matchups, decks and games">
              <Tabs selectedKey={view} onSelectionChange={(k) => setView(String(k))}>
                <div className="px-5 pt-3">
                  <TabList type="underline" size="md" aria-label="Tables">
                    {TABS.map(([id, label]) => <Tab key={id} id={id} label={label} />)}
                  </TabList>
                </div>
                <TabPanel id="matchups" className="px-5 pb-5"><Matchups srList={sr} allDecks={fDeck === ALL} deck={fDeck} onPickDeck={(d) => setFilters((f) => ({ ...f, fDeck: d }))} emptyText={emptyText} onNewSeason={onNewSeason} nextSeason={cur + 1} demoPick={tourId === "matchups" ? SAMPLE_CHECK : null} /></TabPanel>
                <TabPanel id="mydecks" className="px-5 pb-5"><MyDecks srList={sr} /></TabPanel>
                <TabPanel id="history" className="px-5 pb-5"><History list={list} onEdit={setEditing} onDelete={onDelete}><DataTools games={games} seasonOf={seasonOf} onImport={T.importGames} /></History></TabPanel>
              </Tabs>
            </section>
            <div className="mt-6 flex justify-center"><Button size="md" color="secondary" iconLeading={ArrowLeft} onClick={() => go("home")}>Back to log a game</Button></div>
          </>
        )}
      </main>
      <Footer />

      <ShareDialog open={sharing} onClose={closeShare} games={games} seasons={seasons} seasonOf={seasonOf}
        initial={{ deck: fDeck, season: filters.fSeason, rank: fRank }} name={name} avatar={avatar} />
      <EditDialog game={editing} other={other} onClose={closeEdit} onSave={onEdit} />
      <Toast toast={toast} onUndo={() => toast?.undo?.()} />
      {tour != null && <Tour step={tour} setStep={setTour} onEnd={endTour} mobile={!desk} setView={tourView} />}
    </div>
  );
}
