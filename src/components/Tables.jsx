import { useState, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { pct, fmtD, matchupRows, bestDeckVs, myDeckRows, plural } from "../lib/stats.js";
import { hay } from "../lib/decks.js";

const MIN = 3;
const DeckCell = ({ o }) => o
  ? <span><b className="font-semibold">{o.d ?? o.me}</b><br /><span className="whitespace-nowrap text-xs text-mute">{pct(o.w, o.n)} in {o.n}</span></span>
  : <span className="text-xs text-mute">–</span>;

export function Matchups({ list, srList, allDecks, emptyText, onNewSeason, nextSeason }) {
  const rows = matchupRows(list), best = bestDeckVs(srList);
  const rated = rows.filter((r) => r.n >= MIN);
  const good = rated.filter((r) => r.w / r.n >= 0.6).sort((a, b) => b.w / b.n - a.w / a.n).slice(0, 4);
  const bad = rated.filter((r) => r.w / r.n <= 0.4).sort((a, b) => a.w / a.n - b.w / b.n).slice(0, 4);
  const [arm, setArm] = useState(false); const t = useRef(null);
  const Line = ({ r }) => <p className="my-0.5 text-sm">{r.d} · <b>{pct(r.w, r.n)}</b> ({r.w}–{r.n - r.w})</p>;
  return (
    <section className="card" aria-labelledby="mh">
      <h2 id="mh">Matchups</h2>
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl bg-bg p-3">
          <h3 className="mb-1.5 text-base">Doing well against</h3>
          {good.length ? good.map((r) => <Line key={r.d} r={r} />) : <p className="hint m-0">Matchups at 60%+ over {MIN}+ games show here.</p>}
        </div>
        <div className="rounded-2xl bg-bg p-3">
          <h3 className="mb-1.5 text-base">Struggling against</h3>
          {bad.length ? bad.map((r) => <Line key={r.d} r={r} />) : <p className="hint m-0">Matchups at 40% or less over {MIN}+ games show here.</p>}
        </div>
      </div>
      {rows.length ? (
        <>
          <div className="mini" tabIndex={0} role="region" aria-label="Matchups table, scrolls">
            <table className="tbl stack">
              <thead><tr><th>Opponent deck</th><th className="n">Games</th><th className="n">W–L</th><th className="n">Win %</th><th className="n">1st / 2nd</th><th>{allDecks ? "Your best deck" : ""}</th></tr></thead>
              <tbody>
                {rows.map((r) => {
                  const p = r.w / r.n, tag = r.n >= MIN ? (p >= 0.6 ? <span className="tag good">Favored</span> : p <= 0.4 ? <span className="tag bad">Tough</span> : null) : null;
                  return (
                    <tr key={r.d}>
                      <td className="full font-semibold sm:font-normal">{r.d}{tag}</td>
                      <td className="n" data-l="Games">{r.n}</td>
                      <td className="n" data-l="W–L">{r.w}–{r.n - r.w}</td>
                      <td className="n" data-l="Win %"><b>{pct(r.w, r.n)}</b></td>
                      <td className="n" data-l="1st / 2nd">{pct(r.w1, r.n1)} / {pct(r.w2, r.n2)}</td>
                      <td className="full" data-l={allDecks ? "Your best deck" : undefined}>
                        {allDecks ? (best.get(r.d) ? <DeckCell o={best.get(r.d)} /> : <span className="text-xs text-mute">2+ games needed</span>)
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
      <div className="mt-4 border-t border-line pt-3.5">
        <button type="button" className={`btn-ghost ${arm ? "border-accent! text-accent!" : ""}`}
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
    <section className="card" aria-labelledby="mdh">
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

export function History({ list, onEdit, onDelete, children }) {
  const [q, setQ] = useState("");
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hl = words.length ? list.filter((g) => words.every((x) => (hay(g.myDeck) + " " + hay(g.oppDeck)).includes(x))) : list;
  return (
    <section className="card @container" aria-labelledby="hh">
      <h2 id="hh">Recent games</h2>
      <label htmlFor="hq" className="sr-only">Search games</label>
      <input id="hq" type="search" className="field mb-3" placeholder="Search by either deck, e.g. nidhogg" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} />
      {hl.length ? (
        <>
          <div className="mini" tabIndex={0} role="region" aria-label="Recent games, scrolls">
            <table className="tbl stack">
              <thead><tr><th>Date</th><th>Result</th><th>Your deck</th><th>Opponent</th><th className="hidden @[660px]:table-cell">Rank</th><th></th></tr></thead>
              <tbody>
                <AnimatePresence initial={false}>
                  {hl.slice(0, 200).map((g) => (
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
          <p className="count">{hl.length > 200 ? `Showing the newest 200 of ${hl.length} games` : plural(hl.length, "game")}</p>
        </>
      ) : <p className="empty">{list.length ? "No games match that search." : "Your games will be listed here, newest first."}</p>}
      {children}
    </section>
  );
}
