import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import DeckCombo from "./DeckCombo.jsx";
import { TIERS, stepsFor, RANKS } from "../lib/decks.js";

export function RankOptions({ extra }) {
  return (
    <>
      {TIERS.map((r) => (
        <optgroup key={r} label={r}>{stepsFor(r).map((t) => <option key={t}>{r} {t}</option>)}</optgroup>
      ))}
      <option>Master</option>
      {extra && !RANKS.includes(extra) && <option>{extra}</option>}
    </>
  );
}

export function Seg({ value, options, onChange, label, layoutId }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>
          {value === v && <motion.span layoutId={layoutId} className="pill" transition={{ type: "spring", stiffness: 500, damping: 36 }} />}
          {text}
        </button>
      ))}
    </div>
  );
}

const RESULT = {
  W: { cls: "from-[#19b56a] to-[#0e8a4f]", word: "Won", confirm: "Confirm win?", ink: "text-[#0e8a4f]" },
  L: { cls: "from-[#e8475a] to-[#b81f31]", word: "Lost", confirm: "Confirm loss?", ink: "text-[#b81f31]" },
};

export default function LogCard({ profile, other, onLog, notify, status, preview, lock, compact }) {
  const [myDeck, setMyDeck] = useState(profile.lastMyDeck || "");
  const [opp, setOpp] = useState("");
  const [rank, setRank] = useState(profile.lastRank || "");
  const [order, setOrder] = useState(profile.lastOrder || "1st");
  const [armed, setArmed] = useState(null);
  const [saving, setSaving] = useState(false);
  const [flash, setFlash] = useState(null);
  const timer = useRef(null);

  // pick up the saved defaults once the profile loads
  const loaded = useRef(false);
  useEffect(() => {
    if (loaded.current || status !== "ready") return;
    loaded.current = true;
    if (profile.lastMyDeck) setMyDeck(profile.lastMyDeck);
    setRank(profile.lastRank || ""); setOrder(profile.lastOrder || "1st");
  }, [status, profile]);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function tap(r) {
    if (saving) return;
    if (armed !== r) {
      clearTimeout(timer.current); setArmed(r);
      timer.current = setTimeout(() => setArmed(null), 4000);
      return;
    }
    clearTimeout(timer.current); setArmed(null);
    if (!myDeck) { notify(document.getElementById("myDeckQ").value.trim() ? "Tap your deck in the list to choose it." : "Choose your deck first."); document.getElementById("myDeckQ").focus(); return; }
    if (!opp) { notify(document.getElementById("oppDeckQ").value.trim() ? "Tap their deck in the list (or Add it) to choose it." : "Choose the opponent's deck."); document.getElementById("oppDeckQ").focus(); return; }
    setSaving(true);
    const ok = await onLog({ myDeck, oppDeck: opp.trim().replace(/\s+/g, " ").slice(0, 60), result: r, order, rank: rank.slice(0, 40), t: Date.now() });
    setSaving(false);
    if (ok) { setFlash({ r, k: Date.now() }); setOpp(""); } // clear the opponent so the next game starts fresh
  }

  return (
    <section className="card log-card relative overflow-hidden" aria-labelledby="logh" data-tour="log">
      {/* the one card that does something: cobalt header band, accent edge and a soft glow set it apart */}
      <div className={compact ? "housing -mx-4 -mt-4 mb-1 px-4 pb-3 pt-3.5" : "housing -mx-5 -mt-5 mb-1 px-5 pb-4 pt-5"}>
        <h2 id="logh" className={`${compact ? "text-[26px]" : "text-[32px]"} text-white`}>Log a game</h2>
        <p className="log-sub m-0 mt-1 text-[13px] text-[#dbe3ff]">Save each game right after it ends.</p>
      </div>
      {status === "loading" && <p className="mb-3 rounded-xl bg-bg px-3 py-2.5 text-sm">Loading your games…</p>}
      {lock && (
        <p role="alert" className="mb-3 rounded-xl bg-lossbg px-3 py-2.5 text-sm">
          <b>Logging is paused until {new Date(lock.until).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}.</b> {lock.reason ? `Reason: ${lock.reason}. ` : ""}This protects the tracker from spam. Your games are safe and you can still view them.
        </p>
      )}
      {status === "error" && <p className="mb-3 rounded-xl bg-lossbg px-3 py-2.5 text-sm">Couldn't load your games right now. Refresh to try again.</p>}
      <DeckCombo id="myDeckQ" label="Your deck" value={preview ? preview.myDeck : myDeck} onChange={(d) => setMyDeck(d)} other={other} placeholder="Type to search, e.g. ragna" />
      <label htmlFor="rank" className="lbl">Your rank {compact ? <span className="font-normal">(III or V is the last step)</span> : <span className="font-normal">(the highest number is the last step before you promote)</span>}</label>
      <select id="rank" className="field" value={preview ? preview.rank : rank} onChange={(e) => setRank(e.target.value)}>
        <option value="">Choose your rank…</option>
        <RankOptions extra={rank} />
      </select>
      <DeckCombo id="oppDeckQ" label="Opponent's deck" value={preview ? preview.oppDeck : opp} onChange={(d) => setOpp(d)} other={other} placeholder="Type to search, e.g. war" />
      <span className="lbl" id="orderLbl">Turn order</span>
      <Seg value={preview ? preview.order : order} onChange={setOrder} label="Turn order" layoutId="orderPill" options={[["1st", "Went 1st"], ["2nd", "Went 2nd"]]} />
      <div className={`${compact ? "mt-4" : "mt-5"} grid grid-cols-2 gap-3`}>
        {["W", "L"].map((r) => {
          const c = RESULT[r], on = armed === r;
          return (
            <motion.button
              key={r} type="button" id={r === "W" ? "won" : "lost"} disabled={saving || !!lock}
              aria-label={on ? (r === "W" ? "Confirm win" : "Confirm loss") : undefined}
              onClick={() => tap(r)}
              whileTap={{ scale: 0.96 }}
              animate={on ? { scale: 0.98, boxShadow: "inset 0 4px 14px rgba(0,0,0,.45), 0 0 0 3px var(--card), 0 0 0 6px var(--accent)" } : { scale: 1, boxShadow: "inset 0 0 0 rgba(0,0,0,0), 0 0 0 0 var(--card), 0 0 0 0 var(--accent)" }}
              transition={{ type: "spring", stiffness: 420, damping: 26 }}
              className={`relative ${compact ? "min-h-[68px]" : "min-h-[84px]"} cursor-pointer overflow-hidden rounded-2xl border-0 bg-linear-to-b ${c.cls} font-display text-[26px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-50`}
            >
              <motion.span animate={{ opacity: on ? 0.3 : 1 }}>{c.word}</motion.span>
              <AnimatePresence>
                {on && (
                  <motion.span aria-hidden="true" initial={{ opacity: 0, scale: 0.7, x: "-50%", y: "-50%" }} animate={{ opacity: 1, scale: 1, x: "-50%", y: "-50%" }} exit={{ opacity: 0, scale: 0.8, x: "-50%", y: "-50%" }}
                    className={`absolute left-1/2 top-1/2 whitespace-nowrap rounded-full bg-white px-4 py-2 font-display text-[17px] font-bold shadow-[0_6px_16px_rgba(0,0,0,.35)] ${c.ink}`}>
                    {c.confirm}
                  </motion.span>
                )}
              </AnimatePresence>
              <AnimatePresence>
                {flash?.r === r && (
                  <motion.span key={flash.k} aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-2xl bg-white"
                    initial={{ opacity: 0.55, scale: 0.4 }} animate={{ opacity: 0, scale: 1.6 }} transition={{ duration: 0.6, ease: "easeOut" }}
                    onAnimationComplete={() => setFlash(null)} />
                )}
              </AnimatePresence>
            </motion.button>
          );
        })}
      </div>
      <p className={`log-hint hint ${compact ? "mb-0 mt-2" : "mt-2.5"}`}>Tap Won or Lost, then tap Confirm to save. You can undo it for a few seconds.</p>
    </section>
  );
}
