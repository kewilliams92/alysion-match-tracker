import { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { pct, fmtD, matchupRows, bestWorstVs, pairings, myDeckRows, plural, verdict, VERDICT_MIN, evenGap, matchupLevel } from "../lib/stats.js";
import { hay } from "../lib/decks.js";

const TAG = { Favored: "good", Even: "even", Unfavored: "bad" };
const DeckCell = ({ o }) => o
  ? <span><b className="font-semibold">{o.d ?? o.me}</b><br /><span className="whitespace-nowrap text-xs text-mute">{pct(o.w, o.n)} in {o.n}</span></span>
  : <span className="text-xs text-mute">–</span>;

const PairCell = ({ r, label }) => r
  ? <span className="block"><span className="text-xs text-mute">{label} </span><b className="font-semibold">{r.me}</b> <span className="whitespace-nowrap text-xs text-mute">{pct(r.w, r.n)} ({r.w}–{r.n - r.w})</span></span>
  : null;

const LEVEL_COLOR = (k) => (k >= 2 ? "var(--win)" : k <= -2 ? "var(--loss)" : k === 1 ? "#5fc79a" : k === -1 ? "#ef8a96" : "var(--mute)");

/** "Check a matchup": closed until opened; the meter only shows once both decks are picked. */
function MatchupCheck({ srList, pick, setPick, open, setOpen, boxRef }) {
  const mine = [...new Set(srList.map((g) => g.myDeck))].sort((a, b) => a.localeCompare(b));
  const me = mine.includes(pick.me) ? pick.me : "";
  const opps = me ? [...new Set(srList.filter((g) => g.myDeck === me).map((g) => g.oppDeck))].sort((a, b) => a.localeCompare(b)) : [];
  const opp = opps.includes(pick.opp) ? pick.opp : "";
  const g = me && opp ? srList.filter((x) => x.myDeck === me && x.oppDeck === opp) : [];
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
  return (
    <div ref={boxRef} className="mb-4 overflow-hidden rounded-2xl border border-line">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
        className="flex w-full cursor-pointer items-center justify-between gap-3 border-0 bg-bg px-4 py-3 text-left text-ink">
        <span className="font-display text-[20px] font-bold">Check a matchup</span>
        <span className="text-sm text-mute">{open ? "Hide" : "Pick two decks"} <span aria-hidden="true">{open ? "▴" : "▾"}</span></span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }}>
            <div className="p-4">
              <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
                <div><label htmlFor="chkMe" className="lbl mt-0">Your deck</label>
                  <select id="chkMe" className="field" value={me} onChange={(e) => setPick({ me: e.target.value, opp: "" })}>
                    <option value="">Choose…</option>{mine.map((d) => <option key={d}>{d}</option>)}
                  </select></div>
                <span className="pb-3 text-sm text-mute">vs</span>
                <div><label htmlFor="chkOpp" className="lbl mt-0">Their deck</label>
                  <select id="chkOpp" className="field" value={opp} disabled={!me} onChange={(e) => setPick({ me, opp: e.target.value })}>
                    <option value="">{me ? "Choose…" : "Pick your deck first"}</option>{opps.map((d) => <option key={d}>{d}</option>)}
                  </select></div>
              </div>
              {!L && <p className="hint mb-0 mt-3">Pick your deck and the deck you faced to see how the matchup is going. You can also tap a row in the table below.</p>}
              {L && (
                <motion.div key={me + opp} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-4">
                  <div className="mb-2 flex justify-between gap-3 text-[13px] text-mute">
                    <span>{w}–{l} · {pct(w, n)} in {plural(n, "game")}</span>
                    <b className="font-display text-[15px]" style={{ color: LEVEL_COLOR(L.k) }}>{L.word[0].toUpperCase() + L.word.slice(1)}</b>
                  </div>
                  <div className="relative h-3.5 rounded-full" style={{ background: "linear-gradient(90deg,#ff6b7a,#7a3c56 30%,#3a4675 50%,#2d6e57 70%,#3ad38a)" }}
                    role="img" aria-label={`Win rate ${pct(w, n)}, ${L.word}`}>
                    <motion.div className="absolute -inset-y-1 rounded-lg border-2 border-white/55 bg-white/10" title="Even zone: results inside it could still be luck"
                      animate={{ left: `${Math.max(0, 50 - zone)}%`, width: `${Math.min(100, 2 * zone)}%` }} transition={{ type: "spring", stiffness: 200, damping: 26 }} />
                    <motion.div className={`absolute top-1/2 h-[22px] w-[22px] -translate-x-1/2 -translate-y-1/2 rounded-full ${L.early ? "border-2 border-dashed border-white" : "border-4 border-card bg-white shadow-[0_0_0_2px_#fff]"}`}
                      initial={{ left: "50%" }} animate={{ left: `${(w / n) * 100}%` }} transition={{ type: "spring", stiffness: 160, damping: 20 }} />
                  </div>
                  <div className="mt-2 flex justify-between text-xs text-mute"><span>Unfavored</span><span>Even</span><span>Favored</span></div>
                  <p className="mb-0 mt-3 text-[15px] leading-snug">
                    Playing <b className="font-semibold">{me}</b> against <b className="font-semibold">{opp}</b> has been <b className="font-semibold" style={{ color: LEVEL_COLOR(L.k) }}>{L.word}</b> so far.
                    {L.early && <span className="text-sm text-mute"> Only {plural(n, "game")}: play {VERDICT_MIN - n} more against this deck to really know.</span>}
                    {L.unsure && <span className="text-sm text-mute"> Keep playing this matchup to really know.</span>}
                  </p>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    {[["Going 1st", g1], ["Going 2nd", g2]].map(([lbl, x]) => (
                      <div key={lbl} className="rounded-xl bg-bg px-3 py-2">
                        <b className="block font-display text-[22px] leading-tight" style={{ color: x.n ? (x.w / x.n >= 0.5 ? "var(--win)" : "var(--loss)") : "var(--mute)" }}>{x.n ? pct(x.w, x.n) : "–"}</b>
                        <span className="text-xs text-mute">{lbl} · {x.w}–{x.n - x.w}</span>
                      </div>
                    ))}
                  </div>
                  <p className="mb-0 mt-2 text-sm">{orderNote}</p>
                  <p className="hint mb-0 mt-2">The white box is the even zone: results inside it could still be luck. It shrinks as you play more games.</p>
                </motion.div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Matchups({ list, srList, allDecks, deck, emptyText, onNewSeason, nextSeason, demoPick }) {
  const rows = matchupRows(list), bw = bestWorstVs(srList);
  // One deck: rate that deck's matchups. All decks: rate each of your decks against each opponent instead,
  // because a combined record mixes decks that do very differently.
  const pool = allDecks
    ? pairings(srList).map((r) => ({ ...r, key: r.me + "|" + r.opp }))
    : rows.map((r) => ({ ...r, opp: r.d, key: r.d }));
  const good = pool.filter((r) => verdict(r.w, r.n) === "Favored").sort((a, b) => b.w / b.n - a.w / a.n || b.n - a.n).slice(0, 5);
  const bad = pool.filter((r) => verdict(r.w, r.n) === "Unfavored").sort((a, b) => a.w / a.n - b.w / b.n || b.n - a.n).slice(0, 5);
  const [arm, setArm] = useState(false); const t = useRef(null);
  const [checkOpen, setCheckOpen] = useState(false), checkRef = useRef(null);
  const [pick, setPick] = useState({ me: "", opp: "" });
  // the tour opens the check on a sample matchup, and closes it again afterwards
  useEffect(() => { if (demoPick) { setPick(demoPick); setCheckOpen(true); } else { setCheckOpen(false); setPick({ me: "", opp: "" }); } }, [demoPick]);
  // tapping a row opens the check for that opponent, with the selected deck (or the deck you've played most against it)
  const openRow = (opp) => {
    let me = allDecks ? "" : deck;
    if (allDecks) { const c = new Map(); for (const g of srList) if (g.oppDeck === opp) c.set(g.myDeck, (c.get(g.myDeck) || 0) + 1); me = [...c.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || ""; }
    setPick({ me, opp }); setCheckOpen(true);
    setTimeout(() => checkRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 60);
  };
  const Line = ({ r }) => (
    <p className="my-1 text-sm leading-snug">
      {allDecks ? <><b className="font-semibold">{r.me}</b> <span className="text-mute">vs</span> {r.opp}</> : r.opp}
      {" · "}<b>{pct(r.w, r.n)}</b> ({r.w}–{r.n - r.w})
    </p>
  );
  return (
    <section className="card" aria-labelledby="mh" data-tour="matchups">
      <h2 id="mh">Matchups{allDecks ? "" : <span className="text-mute">: {deck}</span>}</h2>
      {allDecks && <p className="hint -mt-1.5 mb-3">All your decks. Each line pairs one of your decks with an opponent, so you can see which deck to bring.</p>}
      {/* very wide panels (big dashboards): summaries and the check sit left of the table */}
      <div className="@container"><div className="@min-[1150px]:grid @min-[1150px]:grid-cols-[minmax(0,380px)_minmax(0,1fr)] @min-[1150px]:items-start @min-[1150px]:gap-5"><div className="@min-[1150px]:sticky @min-[1150px]:top-0">
      <div className="mb-4 grid gap-3 sm:grid-cols-2 @min-[1150px]:grid-cols-1">
        <div className="rounded-2xl bg-bg p-3">
          <h3 className="mb-1.5 text-base">{allDecks ? "Your favored pairings" : "Favored against"}</h3>
          {good.length ? good.map((r) => <Line key={r.key} r={r} />) : <p className="hint m-0">Favored {allDecks ? "pairings" : "matchups"} show here: {VERDICT_MIN}+ games and winning by more than luck alone explains.</p>}
        </div>
        <div className="rounded-2xl bg-bg p-3">
          <h3 className="mb-1.5 text-base">{allDecks ? "Your unfavored pairings" : "Unfavored against"}</h3>
          {bad.length ? bad.map((r) => <Line key={r.key} r={r} />) : <p className="hint m-0">Unfavored {allDecks ? "pairings" : "matchups"} show here: {VERDICT_MIN}+ games and losing by more than luck alone explains.</p>}
        </div>
      </div>
      {srList.length > 0 && <MatchupCheck srList={srList} pick={pick} setPick={setPick} open={checkOpen} boxRef={checkRef}
        setOpen={(o) => { if (o && !pick.me && !allDecks) setPick({ me: deck, opp: "" }); setCheckOpen(o); }} />}
      </div><div>
      {rows.length ? (
        <>
          <div className="mini" tabIndex={0} role="region" aria-label="Matchups table, scrolls">
            <table className="tbl stack">
              <thead><tr><th>Opponent deck</th><th className="n">Games</th><th className="n">W–L</th><th className="n">Win %</th><th className="n">1st / 2nd</th><th>{allDecks ? "Your best and worst deck" : ""}</th></tr></thead>
              <tbody>
                {rows.map((r) => {
                  const p = r.w / r.n, v = allDecks ? null : verdict(r.w, r.n), tag = v ? <span className={`tag ${TAG[v]}`}>{v}</span> : null;
                  return (
                    <tr key={r.d} className="cursor-pointer hover:bg-bg" tabIndex={0} title="Check this matchup" onClick={() => openRow(r.d)} onKeyDown={(e) => { if (e.key === "Enter") openRow(r.d); }}>
                      <td className="full font-semibold sm:font-normal">{r.d}{tag}</td>
                      <td className="n" data-l="Games">{r.n}</td>
                      <td className="n" data-l="W–L">{r.w}–{r.n - r.w}</td>
                      <td className="n" data-l="Win %"><b>{pct(r.w, r.n)}</b></td>
                      <td className="n" data-l="1st / 2nd">{pct(r.w1, r.n1)} / {pct(r.w2, r.n2)}</td>
                      <td className="full" data-l={allDecks ? "Your best and worst deck" : undefined}>
                        {allDecks ? (bw.get(r.d) ? <><PairCell r={bw.get(r.d).best} label={bw.get(r.d).worst ? "Best" : "With"} /><PairCell r={bw.get(r.d).worst} label="Worst" /></> : <span className="text-xs text-mute">2+ games with one deck needed</span>)
                          : <div className="h-2 min-w-[60px] overflow-hidden rounded-full bg-lossbg" aria-hidden="true"><motion.i className="block h-full bg-win" initial={{ width: 0 }} animate={{ width: `${Math.round(p * 100)}%` }} transition={{ duration: 0.6 }} /></div>}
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
      <p className="hint -mt-1.5 mb-3">Your record with each deck, and its best and worst matchup (2+ games).</p>
      {rows.length ? (
        <>
          <div className="mini" tabIndex={0} role="region" aria-label="My decks table, scrolls">
            <table className="tbl stack">
              <thead><tr><th>Your deck</th><th className="n">Games</th><th className="n">W–L</th><th className="n">Win %</th><th>Best matchup</th><th>Worst matchup</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.d}>
                    <td className="full"><b className="font-semibold">{r.d}</b></td>
                    <td className="n" data-l="Games">{r.n}</td>
                    <td className="n" data-l="W–L">{r.w}–{r.n - r.w}</td>
                    <td className="n" data-l="Win %"><b>{pct(r.w, r.n)}</b></td>
                    <td className="full" data-l="Best matchup"><DeckCell o={r.best} /></td>
                    <td className="full" data-l="Worst matchup"><DeckCell o={r.worst} /></td>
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
  const hl = words.length ? list.filter((g) => words.every((x) => (hay(g.myDeck) + " " + hay(g.oppDeck)).includes(x))) : list;
  // pages of 15 instead of one long list
  const pages = Math.max(1, Math.ceil(hl.length / PER)), p = Math.min(pg, pages - 1);
  const shown = hl.slice(p * PER, p * PER + PER);
  const turn = (d) => { setPg(Math.max(0, Math.min(pages - 1, p + d))); document.getElementById("hh")?.closest("section")?.scrollIntoView({ block: "start", behavior: "smooth" }); };
  return (
    <section className="card @container" aria-labelledby="hh" data-tour="history">
      <h2 id="hh">Recent games</h2>
      <label htmlFor="hq" className="sr-only">Search games</label>
      <input id="hq" type="search" className="field mb-3" placeholder="Search by either deck, e.g. nidhogg" autoComplete="off" value={q} onChange={(e) => { setQ(e.target.value); setPg(0); }} />
      {hl.length ? (
        <>
          <div className="mini" tabIndex={0} role="region" aria-label="Recent games, scrolls">
            <table className="tbl stack">
              <thead><tr><th>Date</th><th>Result</th><th>Your deck</th><th>Opponent</th><th className="hidden @[660px]:table-cell">Rank</th><th></th></tr></thead>
              <tbody>
                <AnimatePresence initial={false}>
                  {shown.map((g) => (
                    <motion.tr key={g.id} layout="position" initial={{ opacity: 0, backgroundColor: "rgba(58,211,138,0.25)" }} animate={{ opacity: 1, backgroundColor: "rgba(0,0,0,0)" }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}>
                      <td className="nw" data-l="Date">{fmtD(g.t)}</td>
                      <td className="nw" data-l="Result"><b className={g.result === "W" ? "text-win" : "text-loss"}>{g.result === "W" ? "Win" : "Loss"}</b><br /><span className="text-xs text-mute">went {g.order}</span></td>
                      <td data-l="Your deck">{g.myDeck}</td>
                      <td data-l="Opponent">{g.oppDeck}</td>
                      <td className="nw hidden @[660px]:table-cell" data-l="Rank">{g.rank || "–"}</td>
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
