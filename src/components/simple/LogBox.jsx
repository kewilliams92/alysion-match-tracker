import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Select } from "@/components/base/select/select";
import { ButtonGroup, ButtonGroupItem } from "@/components/base/button-group/button-group";
import DeckCombo from "../DeckCombo.jsx";
import { TIERS, stepsFor, RANKS } from "../../lib/decks.js";

const RESULT = {
  W: { cls: "from-[#19b56a] to-[#0e8a4f]", word: "Won", confirm: "Confirm win?", ink: "text-[#0e8a4f]" },
  L: { cls: "from-[#e8475a] to-[#b81f31]", word: "Lost", confirm: "Confirm loss?", ink: "text-[#b81f31]" },
};
const RANK_ITEMS = [...TIERS.flatMap((r) => stepsFor(r).map((t) => ({ id: `${r} ${t}`, label: `${r} ${t}` }))), { id: "Master", label: "Master" }];

/** Log a game with Untitled UI parts. Same two-tap flow: tap Won or Lost, then tap again to confirm. */
export default function LogBox({ profile, other, onLog, notify, status, lock, preview, onDeckChange, onRankChange, keep }) {
  // "keep" lives in the page above, so the choices survive a trip to the details page and back
  const kept = keep?.current;
  const [myDeck, setMyDeck] = useState(kept ? kept.myDeck : profile.lastMyDeck || "");
  const [opp, setOpp] = useState(kept ? kept.opp : "");
  const [rank, setRank] = useState(kept ? kept.rank : profile.lastRank || "");
  const [order, setOrder] = useState(kept ? kept.order : profile.lastOrder || "1st");
  const [armed, setArmed] = useState(null);
  const [saving, setSaving] = useState(false);
  const [flash, setFlash] = useState(null);
  const timer = useRef(null);

  const loaded = useRef(!!kept?.loaded);
  useEffect(() => {
    if (loaded.current || status !== "ready") return;
    loaded.current = true;
    if (profile.lastMyDeck) setMyDeck(profile.lastMyDeck);
    setRank(profile.lastRank || ""); setOrder(profile.lastOrder || "1st");
  }, [status, profile]);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => { if (keep) keep.current = { myDeck, opp, rank, order, loaded: loaded.current }; }, [keep, myDeck, opp, rank, order, status]);

  async function tap(r) {
    if (saving) return;
    if (armed !== r) { clearTimeout(timer.current); setArmed(r); timer.current = setTimeout(() => setArmed(null), 4000); return; }
    clearTimeout(timer.current); setArmed(null);
    if (!myDeck) { notify(document.getElementById("myDeckQ").value.trim() ? "Tap your deck in the list to choose it." : "Choose your deck first."); document.getElementById("myDeckQ").focus(); return; }
    if (!opp) { notify(document.getElementById("oppDeckQ").value.trim() ? "Tap their deck in the list (or Add it) to choose it." : "Choose the opponent's deck."); document.getElementById("oppDeckQ").focus(); return; }
    setSaving(true);
    const ok = await onLog({ myDeck, oppDeck: opp.trim().replace(/\s+/g, " ").slice(0, 60), result: r, order, rank: rank.slice(0, 40), t: Date.now() });
    setSaving(false);
    if (ok) { setFlash({ r, k: Date.now() }); setOpp(""); }
  }
  const items = rank && !RANKS.includes(rank) ? [...RANK_ITEMS, { id: rank, label: rank }] : RANK_ITEMS;
  const v = preview || { myDeck, opp, rank, order };

  return (
    <section className="relative overflow-hidden rounded-xl bg-primary shadow-xs ring-1 ring-secondary" aria-labelledby="logh" data-tour="log">
      <div className="border-b border-[#e2ddd1] bg-[var(--offwhite)] px-5 py-4 dark:border-transparent">
        <h2 id="logh" className="font-display text-[28px] leading-none text-[var(--on-offwhite)]">Log a game</h2>
        <p className="m-0 mt-1 text-sm text-[#5f5950]">Save each game right after it ends.</p>
      </div>
      <div className="grid gap-1 px-5 pb-5 pt-1">
        {lock && (
          <p role="alert" className="mt-3 rounded-lg bg-error-primary px-3 py-2.5 text-sm text-error-primary">
            <b>Logging is paused until {new Date(lock.until).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}.</b> Your games are safe.
          </p>
        )}
        <DeckCombo id="myDeckQ" label="Your deck" value={preview ? preview.myDeck : myDeck} onChange={(d) => { setMyDeck(d); if (!preview) onDeckChange?.(d); }} other={other} placeholder="Type to search, e.g. ragna" />
        <div className="pt-3.5">
          <Select label="Your rank" placeholder="Choose your rank…" items={items} selectedKey={v.rank || null} onSelectionChange={(k) => { setRank(String(k)); if (!preview) onRankChange?.(String(k)); }} popoverClassName="max-h-80">
            {(item) => <Select.Item id={item.id}>{item.label}</Select.Item>}
          </Select>
        </div>
        <DeckCombo id="oppDeckQ" label="Opponent's deck" value={preview ? preview.oppDeck : opp} onChange={(d) => setOpp(d)} other={other} placeholder="Type to search, e.g. war" />
        <div className="pt-3.5">
          <span id="orderLbl" className="mb-1.5 block text-sm font-medium text-secondary">Turn order</span>
          <ButtonGroup aria-labelledby="orderLbl" className="grid w-full grid-cols-2" selectedKeys={new Set([v.order])} disallowEmptySelection
            onSelectionChange={(keys) => { const k = [...keys][0]; if (k) setOrder(String(k)); }}>
            <ButtonGroupItem id="1st" className="justify-center selected:bg-[var(--solid)] selected:text-[var(--on-solid)]">Went 1st</ButtonGroupItem>
            <ButtonGroupItem id="2nd" className="justify-center selected:bg-[var(--solid)] selected:text-[var(--on-solid)]">Went 2nd</ButtonGroupItem>
          </ButtonGroup>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          {["W", "L"].map((r) => {
            const c = RESULT[r], on = armed === r;
            return (
              <motion.button key={r} type="button" id={r === "W" ? "won" : "lost"} disabled={saving || !!lock}
                aria-label={on ? (r === "W" ? "Confirm win" : "Confirm loss") : undefined} onClick={() => tap(r)} whileTap={{ scale: 0.96 }}
                animate={on ? { scale: 0.98, boxShadow: "inset 0 4px 14px rgba(0,0,0,.45), 0 0 0 3px var(--card), 0 0 0 6px var(--accent)" } : { scale: 1, boxShadow: "inset 0 0 0 rgba(0,0,0,0), 0 0 0 0 var(--card), 0 0 0 0 var(--accent)" }}
                transition={{ type: "spring", stiffness: 420, damping: 26 }}
                className={`relative min-h-[76px] cursor-pointer overflow-hidden rounded-xl border-0 bg-linear-to-b ${c.cls} font-display text-[26px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-50`}>
                <motion.span animate={{ opacity: on ? 0.3 : 1 }}>{c.word}</motion.span>
                <AnimatePresence>
                  {on && (
                    <motion.span aria-hidden="true" initial={{ opacity: 0, scale: 0.7, x: "-50%", y: "-50%" }} animate={{ opacity: 1, scale: 1, x: "-50%", y: "-50%" }} exit={{ opacity: 0, scale: 0.8, x: "-50%", y: "-50%" }}
                      className={`absolute left-1/2 top-1/2 whitespace-nowrap rounded-full bg-white px-4 py-2 font-display text-[17px] font-bold shadow-[0_6px_16px_rgba(0,0,0,.35)] ${c.ink}`}>{c.confirm}</motion.span>
                  )}
                </AnimatePresence>
                <AnimatePresence>
                  {flash?.r === r && (
                    <motion.span key={flash.k} aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-xl bg-white"
                      initial={{ opacity: 0.55, scale: 0.4 }} animate={{ opacity: 0, scale: 1.6 }} transition={{ duration: 0.6, ease: "easeOut" }} onAnimationComplete={() => setFlash(null)} />
                  )}
                </AnimatePresence>
              </motion.button>
            );
          })}
        </div>
        <p className="mt-2 text-sm text-tertiary">Tap Won or Lost, then tap Confirm to save. You can undo it for a few seconds.</p>
      </div>
    </section>
  );
}
