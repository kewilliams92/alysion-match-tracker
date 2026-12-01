import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { CATALOG, KNOWN } from "../lib/decks.js";
import { RankOptions, Seg } from "./LogCard.jsx";
import { buildWorkbook, readCsv, readXlsx, parseRows } from "../lib/sheets.js";
import { plural } from "../lib/stats.js";
import { NOTE_MAX } from "../lib/api.js";

const NEW = "__new__";
function DeckSelect({ id, label, value, onChange, other, allowNew }) {
  const known = KNOWN.includes(value) || other.includes(value);
  return (
    <>
      <label htmlFor={id} className="lbl">{label}</label>
      <select id={id} className="field" value={known ? value : value ? value : ""} onChange={(e) => onChange(e.target.value)}>
        {CATALOG.map(([c, ds]) => <optgroup key={c} label={c}>{ds.map(([d]) => <option key={d}>{d}</option>)}</optgroup>)}
        {other.length > 0 && <optgroup label="Your other decks">{other.map((d) => <option key={d}>{d}</option>)}</optgroup>}
        {!known && value && value !== NEW && <option>{value}</option>}
        {allowNew && <option value={NEW}>Not listed – type a name…</option>}
      </select>
    </>
  );
}

export function EditDialog({ game, other, onClose, onSave }) {
  const [g, setG] = useState(game);
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const panel = useRef(null);
  useEffect(() => { setG(game); setCustom(""); setNoteOpen(!!game?.note); }, [game]);
  useEffect(() => {
    if (!game) return;
    const prev = document.activeElement;
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    setTimeout(() => panel.current?.querySelector("select")?.focus(), 50);
    return () => { document.removeEventListener("keydown", onKey); prev?.focus?.(); };
  }, [game, onClose]);
  const save = async () => {
    let opp = g.oppDeck;
    if (opp === NEW) { opp = custom.trim().replace(/\s+/g, " ").slice(0, 60); if (!opp) return; }
    setBusy(true);
    const ok = await onSave({ ...g, oppDeck: opp, rank: (g.rank || "").slice(0, 40), note: (g.note || "").trim().slice(0, NOTE_MAX) });
    setBusy(false);
    if (ok) onClose();
  };
  return (
    <AnimatePresence>
      {game && g && (
        <motion.div className="fixed inset-0 z-40 grid place-items-center bg-[rgba(14,13,11,.55)] p-3 overflow-y-auto" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
          <motion.div ref={panel} role="dialog" aria-modal="true" aria-labelledby="edh" className="w-[min(460px,100%)] rounded-[20px] bg-card p-5 text-ink shadow-[0_20px_60px_rgba(0,0,0,.4)]"
            initial={{ opacity: 0, y: 24, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16, scale: 0.97 }} transition={{ type: "spring", stiffness: 380, damping: 30 }}>
            <h2 id="edh" className="mb-1 text-[22px]">Edit game</h2>
            <p className="hint m-0">Played {new Date(g.t).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</p>
            <DeckSelect id="edMy" label="Your deck" value={g.myDeck} onChange={(v) => setG({ ...g, myDeck: v })} other={other} />
            <DeckSelect id="edOpp" label="Opponent's deck" value={g.oppDeck} onChange={(v) => setG({ ...g, oppDeck: v })} other={other} allowNew />
            {g.oppDeck === NEW && <><label htmlFor="edNew" className="lbl">Deck name</label><input id="edNew" className="field" maxLength={60} autoFocus value={custom} onChange={(e) => setCustom(e.target.value)} /></>}
            <span className="lbl">Result</span>
            <Seg value={g.result} onChange={(v) => setG({ ...g, result: v })} label="Result" layoutId="edRes" options={[["W", "Win"], ["L", "Loss"]]} />
            <span className="lbl">Turn order</span>
            <Seg value={g.order} onChange={(v) => setG({ ...g, order: v })} label="Turn order" layoutId="edOrd" options={[["1st", "Went 1st"], ["2nd", "Went 2nd"]]} />
            <label htmlFor="edRank" className="lbl">Rank</label>
            <select id="edRank" className="field" value={g.rank || ""} onChange={(e) => setG({ ...g, rank: e.target.value })}>
              <option value="">No rank</option>
              <RankOptions extra={g.rank} />
            </select>
            {/* notes stay tucked away until the player asks for them */}
            {noteOpen ? (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} transition={{ duration: 0.2 }} className="overflow-hidden">
                <div className="flex items-baseline justify-between gap-3">
                  <label htmlFor="edNote" className="lbl">Note</label>
                  {(g.note || "").length > NOTE_MAX - 100 && <span className="font-num text-xs text-mute">{(g.note || "").length}/{NOTE_MAX}</span>}
                </div>
                <textarea id="edNote" className="field min-h-[96px] resize-y leading-snug" maxLength={NOTE_MAX} rows={4} autoFocus={!game.note}
                  placeholder="Anything about this game. What they played, a misplay, what to try next time."
                  value={g.note || ""} onChange={(e) => setG({ ...g, note: e.target.value })} />
                <p className="hint m-0 mt-1">Only you can see your notes.</p>
              </motion.div>
            ) : (
              <button type="button" className="mt-4 flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border-0 bg-transparent px-0 text-sm font-semibold text-ink underline-offset-4 hover:underline" onClick={() => setNoteOpen(true)}>
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
                Add a note
              </button>
            )}
            <div className="mt-5 flex justify-end gap-2.5">
              <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
              <button type="button" className="btn-primary" disabled={busy} onClick={save}>Save changes</button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Toast({ toast, onUndo }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-3" role="status" aria-live="polite">
      <AnimatePresence>
        {toast && (
          <motion.div key={toast.k} className="pointer-events-auto flex max-w-full items-center gap-3.5 rounded-2xl bg-ink px-3.5 py-3 text-[15px] text-card shadow-[0_10px_30px_rgba(0,0,0,.3)]"
            initial={{ opacity: 0, y: 30, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20, scale: 0.97 }} transition={{ type: "spring", stiffness: 420, damping: 30 }}>
            <span>{toast.msg}</span>
            {toast.undo && <button type="button" className="min-h-9 cursor-pointer border-0 bg-transparent font-bold text-card underline underline-offset-2" onClick={onUndo}>Undo</button>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function DataTools({ games, seasonOf, onImport }) {
  const [msg, setMsg] = useState("");
  const [imp, setImp] = useState({ text: "", pending: null, busy: false });
  const fileRef = useRef(null);
  const download = () => {
    if (!games.length) { setMsg("Log a game first."); return; }
    const blob = new Blob([buildWorkbook(games, seasonOf)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `alysion-matches-${new Date().toISOString().slice(0, 10)}.xlsx`;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    setMsg(`Downloaded ${plural(games.length, "game")}.`);
  };
  const pick = async (f) => {
    if (!f) { setImp({ text: "", pending: null, busy: false }); return; }
    setImp({ text: "Reading the file…", pending: null, busy: false });
    try {
      const rows = /\.csv$/i.test(f.name) ? readCsv(await f.text()) : await readXlsx(await f.arrayBuffer());
      const found = parseRows(rows);
      const dup = (g) => games.some((x) => x.myDeck === g.myDeck && x.oppDeck === g.oppDeck && x.result === g.result && x.order === g.order && Math.abs(x.t - g.t) < 90000);
      const fresh = found.filter((g) => !dup(g)), skipped = found.length - fresh.length;
      setImp({
        text: found.length ? `Found ${plural(found.length, "game")}${skipped ? `, ${skipped} already in your tracker` : ""}.${fresh.length ? "" : " Nothing new to import."}` : "No games found in that file.",
        pending: fresh.length ? { fresh, found } : null, busy: false,
      });
    } catch (e) {
      setImp({ text: "That file couldn't be read. " + (e?.message && /columns/.test(e.message) ? e.message : "Use a spreadsheet downloaded from the tracker, or the old CSV export."), pending: null, busy: false });
    }
  };
  const run = async () => {
    const { fresh, found } = imp.pending; setImp({ ...imp, busy: true, text: "Importing…" });
    const n = await onImport(fresh, found);
    if (n == null) setImp({ ...imp, busy: false, text: "The import stopped partway. Games already added are kept; try the file again to add the rest." });
    else if (typeof n === "object") setImp({ ...imp, busy: false, text: `Imported ${plural(n.added, "game")}, then stopped: ${n.limit === "daily_limit" ? "you can add up to 500 games a day. Import the same file again tomorrow to add the rest (games already in are skipped)." : n.limit === "game_limit" ? "your account has reached the 10,000-game limit." : "logging is paused on your account."}` });
    else { setImp({ text: `Imported ${plural(n, "game")}.`, pending: null, busy: false }); if (fileRef.current) fileRef.current.value = ""; }
  };
  return (
    <>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <button type="button" className="btn-ghost" id="dlXlsx" onClick={download}>Download spreadsheet (.xlsx)</button>
        <span className="hint">{msg}</span>
      </div>
      <details className="group mt-3 border-t border-line pt-3">
        <summary className="flex min-h-8 cursor-pointer items-center gap-2 text-sm font-semibold text-mute">
          <motion.svg width="12" height="12" viewBox="0 0 12 12" className="transition-transform group-open:rotate-90" aria-hidden="true"><path d="M4 2l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="2" /></motion.svg>
          Import games
        </summary>
        <p className="hint my-2">Bring in games from a tracker spreadsheet (.xlsx) or the old CSV export. Games you already have are skipped.</p>
        <div className="flex flex-wrap items-center gap-2.5">
          <input ref={fileRef} id="impFile" type="file" className="min-w-[220px] flex-1 text-sm" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(e) => pick(e.target.files[0])} />
          {imp.pending && <button type="button" id="impGo" className="btn-primary" disabled={imp.busy} onClick={run}>Import {plural(imp.pending.fresh.length, "game")}</button>}
        </div>
        <p className="hint mt-2" role="status">{imp.text}</p>
      </details>
    </>
  );
}
