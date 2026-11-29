import { useEffect, useRef } from "react";
import { animate, motion, AnimatePresence, useReducedMotion } from "motion/react";
import { pct, streak } from "../lib/stats.js";

// A number that counts to its new value
function Count({ value, format }) {
  const ref = useRef(null), prev = useRef(0), reduce = useReducedMotion();
  useEffect(() => {
    const el = ref.current; if (!el) return;
    if (value == null || reduce) { el.textContent = value == null ? "–" : format(value); prev.current = value ?? 0; return; }
    const c = animate(prev.current, value, { duration: 0.7, ease: [0.2, 0.7, 0.2, 1], onUpdate: (v) => (el.textContent = format(v)) });
    prev.current = value;
    return () => c.stop();
  }, [value, format, reduce]);
  return <span ref={ref}>{value == null ? "–" : format(value)}</span>;
}
const fmtPct = (v) => Math.round(v * 10) / 10 + "%";
const fmtInt = (v) => String(Math.round(v));

function Kpi({ children, label }) {
  return (
    <div className="rounded-2xl bg-bg px-3.5 py-3">
      <b className="block whitespace-nowrap font-display text-[clamp(22px,3.2vw,30px)] font-bold leading-tight">{children}</b>
      <span className="text-[13px] text-mute">{label}</span>
    </div>
  );
}

export default function Overview({ list, filters, setFilters, deckChoices, rankChoices, seasonChoices, wide, onShare }) {
  const w = list.filter((g) => g.result === "W").length, l = list.length - w;
  const g1 = list.filter((g) => g.order === "1st"), g2 = list.filter((g) => g.order === "2nd");
  const w1 = g1.filter((g) => g.result === "W").length, w2 = g2.filter((g) => g.result === "W").length;
  const rateOf = (a, n) => (n ? (a / n) * 100 : null);
  const last = list.slice(0, 10).reverse(), st = streak(list);
  const sel = (key, label, opts) => (
    <div className="min-w-[150px] flex-1">
      <label htmlFor={key} className="lbl mt-0">{label}</label>
      <select id={key} className="field" value={filters[key]} onChange={(e) => setFilters((f) => ({ ...f, [key]: e.target.value }))}>
        {opts.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </div>
  );
  return (
    <section data-tour="overview" className={`card ${wide ? "grid grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] items-end gap-x-6 gap-y-1.5" : ""}`} aria-label="Filters and summary">
      <div className="flex flex-wrap items-end gap-2.5">
        {sel("fDeck", "Show stats for", deckChoices)}
        {sel("fRank", "At rank", rankChoices)}
        {sel("fSeason", "Season", seasonChoices)}
      </div>
      <div className={`grid grid-cols-2 gap-2.5 sm:grid-cols-4 ${wide ? "" : "mt-4"}`}>
        <Kpi label="Win rate"><Count value={rateOf(w, list.length)} format={fmtPct} /></Kpi>
        <Kpi label="Wins–losses"><Count value={w} format={fmtInt} />–<Count value={l} format={fmtInt} /></Kpi>
        <Kpi label={`Going 1st (${g1.length})`}><Count value={rateOf(w1, g1.length)} format={fmtPct} /></Kpi>
        <Kpi label={`Going 2nd (${g2.length})`}><Count value={rateOf(w2, g2.length)} format={fmtPct} /></Kpi>
      </div>
      {list.length > 0 && (
        <div className={`flex flex-wrap items-center gap-x-2.5 gap-y-2 text-sm text-mute ${wide ? "col-span-2 mt-2" : "mt-3"}`}>
          <span>Last {last.length}:</span>
          <span className="flex gap-1" role="img" aria-label={`Last ${last.length} games, oldest to newest: ${last.map((g) => (g.result === "W" ? "win" : "loss")).join(", ")}`}>
            <AnimatePresence initial={false} mode="popLayout">
              {last.map((g) => (
                <motion.span key={g.id} layout initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 500, damping: 30 }}
                  aria-hidden="true"
                  className={`grid h-6 w-6 place-items-center rounded-[7px] text-xs font-bold text-card ${g.result === "W" ? "bg-win" : "bg-loss"}`}>
                  {g.result}
                </motion.span>
              ))}
            </AnimatePresence>
          </span>
          <span>Streak: <b className="text-ink">{st.k} {st.result === "W" ? (st.k === 1 ? "win" : "wins") : st.k === 1 ? "loss" : "losses"}</b></span>
          <span className="sr-only">Overall {pct(w, list.length)}</span>
          <motion.button type="button" data-tour="share" onClick={onShare} disabled={!list.length} whileHover={{ y: -1 }} whileTap={{ scale: 0.97 }}
          title={list.length ? "Make an image of these results to post" : "Log a game first"}
          className="ml-auto flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border-0 bg-accent px-4 text-[15px] font-semibold whitespace-nowrap text-white shadow-[0_10px_22px_-14px_var(--accent)] disabled:cursor-not-allowed disabled:opacity-50">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M5 21h14" /></svg>
          Download winrate
        </motion.button>
        </div>
      )}
    </section>
  );
}
