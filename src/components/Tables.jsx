import { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { InfoCircle } from "@untitledui/icons";
import { pct, fmtD, matchupRows, myDeckRows, plural, verdict, VERDICT_MIN, evenGap, matchupLevel, VERDICT_LABEL, vsUsual, matchupTrend } from "../lib/stats.js";
import { hay } from "../lib/decks.js";

const TAG = { Favored: "good", Even: "even", Unfavored: "bad" };
const DeckCell = ({ o }) => o
  ? <span><b className="font-semibold">{o.d ?? o.me}</b><br /><span className="whitespace-nowrap text-xs text-mute">{pct(o.w, o.n)} in {o.n}</span></span>
  : <span className="text-xs text-mute">–</span>;

const ALL_MINE = "__all_my_decks__";
const LEVEL_COLOR = (k) => (k >= 2 ? "var(--win)" : k <= -2 ? "var(--loss)" : k === 1 ? "#5fc79a" : k === -1 ? "#ef8a96" : "var(--mute)");

/** "Check a matchup": closed until opened; the meter only shows once both decks are picked. */
function MatchupCheck({ srList, me, mixed, pick, setPick, open, setOpen, boxRef }) {
  // mixed: "All my decks combined", every game counts whatever deck the player used
  const mine = (x) => mixed || x.myDeck === me, on = mixed || !!me;
  const opps = on ? [...new Set(srList.filter(mine).map((g) => g.oppDeck))].sort((a, b) => a.localeCompare(b)) : [];
  const opp = opps.includes(pick.opp) ? pick.opp : "";
  const g = on && opp ? srList.filter((x) => mine(x) && x.oppDeck === opp) : [];
  const n = g.length, w = g.filter((x) => x.result === "W").length, l = n - w;
  const L = n ? matchupLevel(w, n) : null;
  // turn order: each side needs 3+ games before we call one better, and a gap of 15+ points
  const side = (o) => { const x = g.filter((y) => y.order === o), xw = x.filter((y) => y.result === "W").length; return { n: x.length, w: xw }; };
  const g1 = side("1st"), g2 = side("2nd");
  let orderNote;
  if (g1.n < 3 || g2.n < 3) orderNote = `Not enough games going ${g1.n < 3 && g2.n < 3 ? "1st or 2nd" : g1.n < 3 ? "1st" : "2nd"} yet to compare turn order (3+ each).`;
  else {
    const p1 = g1.w / g1.n, p2 = g2.w / g2.n;
    orderNote = Math.abs(p1 - p2) < 0.15 ? "Turn order hasn't made much difference so far."
      : (() => { const [hi, lo] = p1 > p2 ? [g1, g2] : [g2, g1]; return `You've done better going ${p1 > p2 ? "1st" : "2nd"} (${pct(hi.w, hi.n)} vs ${pct(lo.w, lo.n)}).`; })();
  }
  const zone = n ? (evenGap(n) / (2 * n)) * 100 : 0; // half-width of the even zone, in win-rate points
  const U = on && opp ? vsUsual(srList, mixed ? null : me, opp) : null;
  const T = on && opp ? matchupTrend(srList, mixed ? null : me, opp) : null;
  const usualWith = mixed ? "across all your decks" : <>with {me}</>;
  const usualNote = !U ? null : Math.abs(U.diff) < 8
    ? <>That's close to how you usually do {usualWith} ({Math.round(U.usual)}%), so this matchup isn't the main thing holding you back.</>
    : U.diff < 0
      ? <>That's <b className="font-semibold text-loss">{-U.diff} points below</b> how you usually do {usualWith} ({Math.round(U.usual)}% against other decks), so this matchup is worth practising.</>
      : <>That's <b className="font-semibold text-win">{U.diff} points above</b> how you usually do {usualWith} ({Math.round(U.usual)}% against other decks).</>;
  return (
    <div ref={boxRef} className="mb-4 overflow-hidden rounded-2xl border border-line">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
        className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-x-3 gap-y-0.5 border-0 bg-bg px-4 py-3 text-left text-ink">
        <span className="whitespace-nowrap font-display text-[20px] font-bold">Check a matchup</span>
        <span className="ml-auto whitespace-nowrap text-sm text-mute">{open ? "Hide" : "Pick their deck"} <span aria-hidden="true">{open ? "▴" : "▾"}</span></span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }}>
            <div className="p-4">
              <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-2">
                <div><span className="lbl mt-0">{mixed ? "Your decks" : "Your deck"}</span><p className="m-0 flex min-h-11 items-center truncate rounded-lg bg-bg px-3 font-semibold">{mixed ? "All combined" : me}</p></div>
                <span className="pb-3 text-sm text-mute">vs</span>
                <div><label htmlFor="chkOpp" className="lbl mt-0">Their deck</label>
                  <select id="chkOpp" className="field" value={opp} onChange={(e) => setPick({ opp: e.target.value })}>
                    <option value="">Choose…</option>{opps.map((d) => <option key={d}>{d}</option>)}
                  </select></div>
              </div>
              {!L && <p className="hint mb-0 mt-3">Pick the deck you faced to see how the matchup is going. You can also tap a row in the table below.</p>}
              {L && (
                <motion.div key={me + opp} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-4">
                  {n < VERDICT_MIN ? (
                    <div className="rounded-xl bg-bg px-4 py-3">
                      <p className="m-0 text-[15px]"><b>{w}–{l}</b> <span className="text-mute">· {pct(w, n)} in {plural(n, "game")} against {opp}</span></p>
                      <div className="mt-2.5 flex items-center gap-3">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={VERDICT_MIN} aria-valuenow={n} aria-label="Games played toward a rating">
                          <motion.i className="block h-full rounded-full bg-cob2" initial={{ width: 0 }} animate={{ width: `${(n / VERDICT_MIN) * 100}%` }} transition={{ duration: 0.5 }} />
                        </div>
                        <span className="shrink-0 text-sm text-mute">{n} of {VERDICT_MIN} games</span>
                      </div>
                      <p className="mb-0 mt-2.5 text-sm text-mute">Too early to rate this matchup. The scale shows up after {VERDICT_MIN} games against this deck: {plural(VERDICT_MIN - n, "more game")} to go.</p>
                    </div>
                  ) : (
                    <>
                  <div className="mb-2 flex justify-between gap-3 text-[13px] text-mute">
                    <span>{w}–{l} · {pct(w, n)} in {plural(n, "game")}</span>
                    <b className="font-display text-[15px]" style={{ color: LEVEL_COLOR(L.k) }}>{L.word[0].toUpperCase() + L.word.slice(1)}</b>
                  </div>
                  <div className="relative h-3.5 rounded-full" style={{ background: "linear-gradient(90deg,#ff6b7a,#7a3c56 30%,#3a4675 50%,#2d6e57 70%,#3ad38a)" }}
                    role="img" aria-label={`Win rate ${pct(w, n)}, ${L.word}${U ? `; your usual ${mixed ? "across all your decks" : "with this deck"} is ${Math.round(U.usual)}%` : ""}`}>
                    {U && (
                      <div className="absolute -inset-y-2.5 w-0.5 -translate-x-1/2 rounded bg-ink/80" style={{ left: `${U.usual}%` }} aria-hidden="true">
                        <span className="absolute bottom-full left-1/2 mb-0.5 -translate-x-1/2 whitespace-nowrap text-[11px] font-semibold text-ink">Your usual</span>
                      </div>
                    )}
                    <motion.div className="absolute -inset-y-1 rounded-lg border-2 border-white/55 bg-white/10" title="Even zone: results inside it could still be luck"
                      animate={{ left: `${Math.max(0, 50 - zone)}%`, width: `${Math.min(100, 2 * zone)}%` }} transition={{ type: "spring", stiffness: 200, damping: 26 }} />
                    <motion.div className={`absolute top-1/2 h-[22px] w-[22px] -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-card bg-white shadow-[0_0_0_2px_#fff]`}
                      initial={{ left: "50%" }} animate={{ left: `${(w / n) * 100}%` }} transition={{ type: "spring", stiffness: 160, damping: 20 }} />
                  </div>
                  <div className="mt-2 flex justify-between text-xs text-mute"><span>Struggling</span><span>Even</span><span>Doing well</span></div>
                  <p className="mb-0 mt-3 text-[15px] leading-snug">
                    {mixed ? <>Across all your decks against <b className="font-semibold">{opp}</b>, you've been</> : <>With <b className="font-semibold">{me}</b> against <b className="font-semibold">{opp}</b>, you've been</>} <b className="font-semibold" style={{ color: LEVEL_COLOR(L.k) }}>{L.word}</b> so far.
                    {L.unsure && <span className="text-sm text-mute"> Keep playing this matchup to really know.</span>}
                  </p>
                  {usualNote && <p className="mb-0 mt-2 text-[15px] leading-snug">{usualNote}</p>}
                  {T && (
                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-bg px-3 py-2.5 text-sm">
                      <span className="text-mute">Earlier {T.early.n}: <b className="font-num text-ink">{T.early.w}–{T.early.n - T.early.w}</b></span>
                      <span aria-hidden="true" className="text-mute">→</span>
                      <span className="text-mute">Last {T.late.n}: <b className="font-num text-ink">{T.late.w}–{T.late.n - T.late.w}</b></span>
                      <b className={`ml-auto ${T.dir === "up" ? "text-win" : T.dir === "down" ? "text-loss" : "text-mute"}`}>
                        {T.dir === "up" ? "↑ Getting better at it" : T.dir === "down" ? "↓ Slipping lately" : "About the same"}
                      </b>
                    </div>
                  )}
                    </>
                  )}
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    {[["Going 1st", g1], ["Going 2nd", g2]].map(([lbl, x]) => (
                      <div key={lbl} className="rounded-xl bg-bg px-3 py-2">
                        <b className="block font-num text-[22px] leading-tight" style={{ color: x.n ? (x.w / x.n >= 0.5 ? "var(--win)" : "var(--loss)") : "var(--mute)" }}>{x.n ? pct(x.w, x.n) : "–"}</b>
                        <span className="text-xs text-mute">{lbl} · {x.w}–{x.n - x.w}</span>
                      </div>
                    ))}
                  </div>
                  <p className="mb-0 mt-2 text-sm">{orderNote}</p>
                  {n >= VERDICT_MIN && <p className="hint mb-0 mt-2">This is your record, not a verdict on the matchup: it reflects how these games went for you, including how you played them. The white box is the even zone, where results could still be luck.</p>}
                </motion.div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Matchups({ srList, allDecks, deck, emptyText, onNewSeason, nextSeason, demoPick, onPickDeck }) {
  // Matchups are for one deck by default: a record that mixes decks hides how each one really does.
  // "All my decks combined" is a separate, clearly labelled view: how the player does against each deck, whatever they used.
  const counts = new Map(); for (const g of srList) counts.set(g.myDeck, (counts.get(g.myDeck) || 0) + 1);
  const mine = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map((x) => x[0]);
  const [mixedPick, setMixed] = useState(false);
  useEffect(() => { setMixed(false); }, [deck]);
  const mixed = mixedPick && mine.length > 1;
  const one = !allDecks && counts.has(deck) ? deck : mine[0] || "";
  const me = mixed ? null : one;
  const list = mixed ? srList : srList.filter((g) => g.myDeck === me);
  const rows = matchupRows(list);
  const pool = rows.map((r) => ({ ...r, opp: r.d, key: r.d }));
  const good = pool.filter((r) => verdict(r.w, r.n) === "Favored").sort((a, b) => b.w / b.n - a.w / a.n || b.n - a.n).slice(0, 5);
  const bad = pool.filter((r) => verdict(r.w, r.n) === "Unfavored").sort((a, b) => a.w / a.n - b.w / b.n || b.n - a.n).slice(0, 5);
  const [arm, setArm] = useState(false); const t = useRef(null);
  const [checkOpen, setCheckOpen] = useState(false), checkRef = useRef(null);
  const [pick, setPick] = useState({ opp: "" });
  // the tour opens the check on a sample matchup, and closes it again afterwards
  useEffect(() => { if (demoPick) { setPick({ opp: demoPick.opp }); setCheckOpen(true); } else { setCheckOpen(false); setPick({ opp: "" }); } }, [demoPick]);
  useEffect(() => { setPick({ opp: "" }); }, [me, mixed]);
  const openRow = (opp) => {
    setPick({ opp }); setCheckOpen(true);
    setTimeout(() => checkRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 60);
  };
  const Line = ({ r }) => (
    <p className="my-1 text-sm leading-snug">
      {r.opp}
      {" · "}<b>{pct(r.w, r.n)}</b> ({r.w}–{r.n - r.w})
    </p>
  );
  return (
    <section className="card" aria-labelledby="mh" data-tour="matchups">
      <h2 id="mh">Matchups{(me || mixed) && <span className="text-mute">: {mixed ? "All my decks combined" : me}</span>}</h2>
      {mine.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
          <label htmlFor="mxDeck" className="text-sm font-medium text-mute">Matchups for</label>
          <select id="mxDeck" className="field w-auto! min-w-[240px] font-semibold" value={mixed ? ALL_MINE : one}
            onChange={(e) => { if (e.target.value === ALL_MINE) setMixed(true); else { setMixed(false); onPickDeck?.(e.target.value); } }}>
            {mine.map((d) => <option key={d} value={d}>{d} ({counts.get(d)})</option>)}
            {mine.length > 1 && <option value={ALL_MINE}>All my decks combined ({srList.length})</option>}
          </select>
          {!mixed && allDecks && mine.length > 1 && <span className="text-sm text-mute">Your most-played deck. Pick another to see its matchups.</span>}
        </div>
      )}
      {mixed && (
        <div role="note" className="mb-4 flex gap-2.5 rounded-xl border border-line bg-bg px-3.5 py-3 text-sm leading-snug">
          <InfoCircle className="mt-0.5 size-4 shrink-0 text-mute" aria-hidden="true" />
          <p className="m-0"><b>All your decks combined.</b> This shows how you're doing against each deck as a player, whatever you brought. It mixes your decks together, so these aren't any one deck's matchups. To see those, pick one of your decks above.</p>
        </div>
      )}
      {/* very wide panels (big dashboards): summaries and the check sit left of the table */}
      <div className="@container"><div className="@min-[1150px]:grid @min-[1150px]:grid-cols-[minmax(0,380px)_minmax(0,1fr)] @min-[1150px]:items-start @min-[1150px]:gap-5"><div className="@min-[1150px]:sticky @min-[1150px]:top-0">
      <div className="mb-4 grid gap-3 sm:grid-cols-2 @min-[1150px]:grid-cols-1">
        <div className="rounded-2xl bg-bg p-3">
          <h3 className="mb-1.5 text-base">You're doing well against</h3>
          {good.length ? good.map((r) => <Line key={r.key} r={r} />) : <p className="hint m-0">Shows here after {VERDICT_MIN}+ games, when you're winning by more than luck alone explains.</p>}
        </div>
        <div className="rounded-2xl bg-bg p-3">
          <h3 className="mb-1.5 text-base">You're struggling against</h3>
          {bad.length ? bad.map((r) => <Line key={r.key} r={r} />) : <p className="hint m-0">Shows here after {VERDICT_MIN}+ games, when you're losing by more than luck alone explains.</p>}
        </div>
      </div>
      {(me || mixed) && <MatchupCheck srList={srList} me={me} mixed={mixed} pick={pick} setPick={setPick} open={checkOpen} boxRef={checkRef} setOpen={setCheckOpen} />}
      </div><div>
      {rows.length ? (
        <>
          <div className="mini" role="region" aria-label="Matchups table">
            <table className="tbl stack">
              <thead><tr><th>Opponent deck</th><th className="n">Games</th><th className="n">W–L</th><th className="n">Win %</th><th className="n" title={mixed ? "This deck compared with your win rate against every other deck, across all your decks" : "This matchup compared with your win rate with this deck against every other deck"}>vs your usual</th><th className="n">1st / 2nd</th><th></th></tr></thead>
              <tbody>
                {rows.map((r) => {
                  const p = r.w / r.n, v = verdict(r.w, r.n), tag = v ? <span className={`tag ${TAG[v]}`}>{VERDICT_LABEL[v]}</span> : null;
                  const u = vsUsual(srList, mixed ? null : me, r.d);
                  return (
                    <tr key={r.d} className="cursor-pointer hover:bg-bg" tabIndex={0} title="Check this matchup" onClick={() => openRow(r.d)} onKeyDown={(e) => { if (e.key === "Enter") openRow(r.d); }}>
                      <td className="full font-semibold sm:font-normal">{r.d}{tag}</td>
                      <td className="n" data-l="Games">{r.n}</td>
                      <td className="n" data-l="W–L">{r.w}–{r.n - r.w}</td>
                      <td className="n" data-l="Win %"><b>{pct(r.w, r.n)}</b></td>
                      <td className="n" data-l="vs your usual">{u ? <span className={`font-num ${u.diff >= 8 ? "text-win" : u.diff <= -8 ? "text-loss" : "text-mute"}`}>{u.diff > 0 ? "+" : u.diff < 0 ? "−" : "±"}{Math.abs(u.diff)} pts</span> : <span className="text-mute">–</span>}</td>
                      <td className="n" data-l="1st / 2nd">{pct(r.w1, r.n1)} / {pct(r.w2, r.n2)}</td>
                      <td className="full">
                        <div className="h-2 min-w-[60px] overflow-hidden rounded-full bg-lossbg" aria-hidden="true"><motion.i className="block h-full bg-win" initial={{ width: 0 }} animate={{ width: `${Math.round(p * 100)}%` }} transition={{ duration: 0.6 }} /></div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="count">{plural(rows.length, "opponent deck")}</p>
        </>
      ) : <p className="empty">{emptyText}</p>}
      </div></div></div>
      <div className="mt-4 border-t border-line pt-3.5">
        <button type="button" className={`btn-ghost ${arm ? "border-brand! text-brand!" : ""}`}
          onClick={() => {
            if (!arm) { setArm(true); clearTimeout(t.current); t.current = setTimeout(() => setArm(false), 4000); return; }
            setArm(false); onNewSeason();
          }}>
          {arm ? `Tap again to start Season ${nextSeason}` : "Start a new season"}
        </button>
        <p className="hint mt-2">Resets your matchups to zero for the new season. Old games aren't deleted: pick an earlier season above to see them.</p>
      </div>
    </section>
  );
}

export function MyDecks({ srList }) {
  const rows = myDeckRows(srList);
  return (
    <section className="card" aria-labelledby="mdh" data-tour="mydecks">
      <h2 id="mdh">My decks</h2>
      <p className="hint -mt-1.5 mb-3">Your record with each deck, and which decks you're doing well and struggling against with it (2+ games).</p>
      {rows.length ? (
        <>
          <div className="mini" role="region" aria-label="My decks table">
            <table className="tbl stack">
              <thead><tr><th>Your deck</th><th className="n">Games</th><th className="n">W–L</th><th className="n">Win %</th><th>Doing well against</th><th>Struggling against</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.d}>
                    <td className="full"><b className="font-semibold">{r.d}</b></td>
                    <td className="n" data-l="Games">{r.n}</td>
                    <td className="n" data-l="W–L">{r.w}–{r.n - r.w}</td>
                    <td className="n" data-l="Win %"><b>{pct(r.w, r.n)}</b></td>
                    <td className="full" data-l="Doing well against"><DeckCell o={r.best} /></td>
                    <td className="full" data-l="Struggling against"><DeckCell o={r.worst} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="count">{plural(rows.length, "deck")}</p>
        </>
      ) : <p className="empty">Log a game and your decks show here.</p>}
    </section>
  );
}

const IcNote = () => <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-px shrink-0"><path d="M4 4h16v12H8l-4 4Z" /></svg>;
const IcEdit = () => <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>;
const IcDel = () => <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M19 6l-1 14H6L5 6" /></svg>;

function DelButton({ onDelete }) {
  const [arm, setArm] = useState(false); const t = useRef(null);
  return (
    <motion.button type="button" layout className={`icon-btn ${arm ? "armed" : ""}`} aria-label={arm ? "Tap again to delete" : "Delete game"} title="Delete"
      onClick={() => { if (arm) { onDelete(); return; } setArm(true); clearTimeout(t.current); t.current = setTimeout(() => setArm(false), 3000); }}>
      {arm ? "Delete?" : <IcDel />}
    </motion.button>
  );
}

const PER = 15;
export function History({ list, onEdit, onDelete, children }) {
  const [q, setQ] = useState("");
  const [pg, setPg] = useState(0);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hl = words.length ? list.filter((g) => words.every((x) => (hay(g.myDeck) + " " + hay(g.oppDeck) + " " + (g.note || "").toLowerCase()).includes(x))) : list;
  // pages of 15 instead of one long list
  const pages = Math.max(1, Math.ceil(hl.length / PER)), p = Math.min(pg, pages - 1);
  const shown = hl.slice(p * PER, p * PER + PER);
  const turn = (d) => { setPg(Math.max(0, Math.min(pages - 1, p + d))); document.getElementById("hh")?.closest("section")?.scrollIntoView({ block: "start", behavior: "smooth" }); };
  return (
    <section className="card @container" aria-labelledby="hh" data-tour="history">
      <h2 id="hh">All games</h2>
      <label htmlFor="hq" className="sr-only">Search games</label>
      <input id="hq" type="search" className="field mb-3" placeholder="Search by deck or note, e.g. nidhogg" autoComplete="off" value={q} onChange={(e) => { setQ(e.target.value); setPg(0); }} />
      {hl.length ? (
        <>
          <div className="mini" role="region" aria-label="Recent games">
            <table className="tbl stack">
              <thead><tr><th>Date</th><th>Result</th><th>Your deck</th><th>Opponent</th><th className="hidden @[660px]:table-cell">Rank</th><th></th></tr></thead>
              <tbody>
                <AnimatePresence initial={false}>
                  {shown.map((g) => (
                    <motion.tr key={g.id} layout="position" initial={{ opacity: 0, backgroundColor: "rgba(58,211,138,0.25)" }} animate={{ opacity: 1, backgroundColor: "rgba(0,0,0,0)" }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}>
                      <td className="nw" data-l="Date">{fmtD(g.t)}</td>
                      <td className="nw" data-l="Result"><b className={g.result === "W" ? "text-win" : "text-loss"}>{g.result === "W" ? "Win" : "Loss"}</b><br /><span className="text-xs text-mute">went {g.order}</span></td>
                      <td data-l="Your deck">{g.myDeck}</td>
                      <td data-l="Opponent">{g.oppDeck}
                        {g.note && <button type="button" className="note-wide mt-0.5 flex max-w-full cursor-pointer items-start gap-1 border-0 bg-transparent p-0 text-left text-xs text-mute hover:text-ink" style={{ fontFamily: "var(--font-sans)" }} title={g.note} aria-label={`Note: ${g.note}. Edit game`} onClick={() => onEdit(g)}>
                          <IcNote /><span className="line-clamp-1 break-words">{g.note}</span>
                        </button>}
                      </td>
                      <td className="nw hidden @[660px]:table-cell" data-l="Rank">{g.rank || "–"}</td>
                      {g.note && <td className="full note-stack">
                        <button type="button" className="flex max-w-full cursor-pointer items-start gap-1 border-0 bg-transparent p-0 text-left text-xs text-mute hover:text-ink" style={{ fontFamily: "var(--font-sans)" }} title={g.note} aria-label={`Note: ${g.note}. Edit game`} onClick={() => onEdit(g)}>
                          <IcNote /><span className="line-clamp-2 break-words">{g.note}</span>
                        </button>
                      </td>}
                      <td className="full">
                        <div className="flex gap-1.5">
                          <button type="button" className="icon-btn" aria-label="Edit game" title="Edit" onClick={() => onEdit(g)}><IcEdit /></button>
                          <DelButton onDelete={() => onDelete(g.id)} />
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="count m-0">{hl.length > PER ? `${p * PER + 1}–${p * PER + shown.length} of ${hl.length} games` : plural(hl.length, "game")}</p>
            {pages > 1 && (
              <div className="flex items-center gap-2">
                <span className="hidden text-sm text-mute sm:inline">Page {p + 1} of {pages}</span>
                <button type="button" className="btn-ghost min-h-9! py-1.5!" disabled={p === 0} onClick={() => turn(-1)}>Previous</button>
                <button type="button" className="btn-ghost min-h-9! py-1.5!" disabled={p >= pages - 1} onClick={() => turn(1)}>Next</button>
              </div>
            )}
          </div>
        </>
      ) : <p className="empty">{list.length ? "No games match that search." : "Your games will be listed here, newest first."}</p>}
      {children}
    </section>
  );
}
