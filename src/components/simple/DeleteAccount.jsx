import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { deleteAccount } from "../../lib/api.js";
import { buildWorkbook } from "../../lib/sheets.js";
import { plural } from "../../lib/stats.js";

const WORD = "DELETE";

/** Delete my account: offers the spreadsheet first, then asks the player to type DELETE. */
export function DeleteAccountDialog({ open, onClose, userId, games, seasonOf }) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const panel = useRef(null);
  useEffect(() => {
    if (!open) return;
    setTyped(""); setMsg(""); setBusy(false);
    const onKey = (e) => { if (e.key === "Escape" && !busy) onClose(); };
    document.addEventListener("keydown", onKey);
    setTimeout(() => panel.current?.querySelector("button")?.focus(), 50);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const download = () => {
    const blob = new Blob([buildWorkbook(games, seasonOf)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `alysion-matches-${new Date().toISOString().slice(0, 10)}.xlsx`;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  };
  const confirm = async () => {
    if (typed.trim().toUpperCase() !== WORD) return;
    setBusy(true); setMsg("");
    const ok = await deleteAccount(userId);
    if (!ok) { setBusy(false); setMsg("It didn't delete. Check your connection and try again."); return; }
    try { sessionStorage.setItem("amt-deleted", "1"); } catch { /* storage off */ }
    location.replace(location.origin + "/");
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-[rgba(14,13,11,.55)] p-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
          <motion.div ref={panel} role="alertdialog" aria-modal="true" aria-labelledby="delh" aria-describedby="deld"
            className="w-[min(460px,100%)] rounded-[20px] bg-card p-5 text-ink shadow-[0_20px_60px_rgba(0,0,0,.4)]"
            initial={{ opacity: 0, y: 24, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16, scale: 0.97 }} transition={{ type: "spring", stiffness: 380, damping: 30 }}>
            <h2 id="delh" className="mb-1 text-[22px]">Delete your account?</h2>
            <p id="deld" className="m-0 text-[15px] text-secondary">
              This permanently deletes {games.length ? <b className="text-primary">{plural(games.length, "game")}</b> : "your account"}{games.length ? ", your notes, settings, suggestions and screenshots" : ", your settings and any suggestions"}. It can't be undone.
            </p>
            {games.length > 0 && (
              <button type="button" className="btn-ghost mt-4 w-full" onClick={download}>Download my games first (.xlsx)</button>
            )}
            <label htmlFor="delWord" className="lbl">Type {WORD} to confirm</label>
            <input id="delWord" className="field font-num tracking-wide" autoComplete="off" autoCapitalize="characters" spellCheck={false} value={typed}
              onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") confirm(); }} />
            {msg && <p role="status" className="mb-0 mt-3 rounded-xl bg-lossbg px-3 py-2.5 text-sm">{msg}</p>}
            <div className="mt-5 flex justify-end gap-2.5">
              <button type="button" className="btn-ghost" disabled={busy} onClick={onClose}>Cancel</button>
              <button type="button" disabled={busy || typed.trim().toUpperCase() !== WORD} onClick={confirm}
                className="min-h-11 cursor-pointer rounded-xl border-0 bg-[#c8283a] px-4 text-[15px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40">
                {busy ? "Deleting…" : "Delete my account"}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
