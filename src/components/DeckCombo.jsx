import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { decksFlat, matchWords } from "../lib/decks.js";

/** Searchable deck picker. `value` is the chosen deck ("" when none).
 *  onChange(deck, isNew) — isNew is true when the player added a name that isn't listed. */
export default function DeckCombo({ id, label, value, onChange, other, placeholder }) {
  const [q, setQ] = useState(value);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const inputRef = useRef(null), listRef = useRef(null), pick = useRef(null);

  // show the chosen deck when it changes from outside
  useEffect(() => { if (document.activeElement !== inputRef.current) setQ(value); }, [value]);

  const all = useMemo(() => decksFlat(other), [other]);
  const items = useMemo(() => {
    const typed = q.trim(), words = typed.toLowerCase().split(/\s+/).filter(Boolean);
    const exact = all.find((x) => x.d === value && x.d === typed);
    const hits = exact ? all : all.filter((x) => matchWords(x, words));
    const out = hits.map((x) => ({ v: x.d, label: x.d, g: x.c }));
    if (!exact) {
      if (typed && !hits.some((x) => x.d.toLowerCase() === typed.toLowerCase())) out.push({ v: typed.slice(0, 60), label: `Add “${typed.slice(0, 60)}” as a new deck`, g: "Not listed", isNew: true });
      else if (!typed) out.push({ v: "", label: "Not listed? Type its name", g: "Not listed", hintOnly: true });
    }
    return out;
  }, [q, all, value]);

  useEffect(() => {
    if (active < 0 || !listRef.current) return;
    listRef.current.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function choose(i) {
    const it = items[i]; if (!it) return;
    if (it.hintOnly) { inputRef.current.focus(); return; }
    setQ(it.v); setOpen(false); onChange(it.v, !!it.isNew);
  }
  // A typed name that matches exactly one deck is picked; anything else leaves no deck chosen,
  // so a stale earlier pick is never saved by mistake.
  function resolve() {
    const typed = q.trim(), low = typed.toLowerCase();
    if (!typed) { if (value) onChange("", false); return; }
    if (typed === value) return;
    let m = all.filter((x) => x.d.toLowerCase() === low);
    if (!m.length) m = all.filter((x) => matchWords(x, low.split(/\s+/)));
    if (m.length === 1) { setQ(m[0].d); onChange(m[0].d, false); } else if (value) onChange("", false);
  }

  let last = null;
  return (
    <div>
      <label htmlFor={id} className="lbl">{label}</label>
      <div className="relative">
        <input
          ref={inputRef} id={id} className="field pr-10" role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={id + "-list"}
          aria-activedescendant={open && active >= 0 ? `${id}-o${active}` : undefined}
          placeholder={placeholder} autoComplete="off" spellCheck="false" value={q}
          onFocus={() => setOpen(true)}
          onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(e.target.value.trim() ? 0 : -1); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, items.length - 1)); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
            else if (e.key === "Enter" && open && active >= 0) { e.preventDefault(); choose(active); }
            else if (e.key === "Escape") setOpen(false);
          }}
          onBlur={() => setTimeout(() => { if (document.activeElement === inputRef.current) return; setOpen(false); resolve(); }, 180)}
        />
        {q && (
          <button type="button" aria-label={`Clear ${label.toLowerCase()}`} className="absolute right-1.5 top-1.5 grid h-[34px] w-[34px] place-items-center rounded-lg text-xl text-mute hover:bg-bg"
            onClick={() => { setQ(""); onChange("", false); inputRef.current.focus(); }}>×</button>
        )}
      </div>
      <AnimatePresence>
        {open && (
          <motion.ul
            ref={listRef} id={id + "-list"} role="listbox" aria-label="Decks"
            initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.14 }}
            className="m-0 mt-2 max-h-[min(300px,45vh)] list-none overflow-auto rounded-xl border border-line bg-card p-1 shadow-[0_14px_34px_-12px_rgba(0,0,0,.35)]"
            onMouseDown={(e) => e.preventDefault()}
            onPointerDown={(e) => { const li = e.target.closest("[role=option]"); pick.current = li ? { i: +li.dataset.i, x: e.clientX, y: e.clientY } : null; }}
            onPointerMove={(e) => { if (pick.current && Math.hypot(e.clientX - pick.current.x, e.clientY - pick.current.y) > 10) pick.current = null; }}
            onPointerUp={(e) => { const li = e.target.closest("[role=option]"); if (pick.current && li && +li.dataset.i === pick.current.i) { e.preventDefault(); choose(pick.current.i); } pick.current = null; }}
          >
            {items.length ? items.map((it, i) => {
              const head = it.g !== last ? (last = it.g) : null;
              return [
                head && <li key={"g" + it.g} role="presentation" className="px-2.5 pb-1 pt-2.5 text-xs font-semibold text-mute">{head}</li>,
                <li key={it.label} id={`${id}-o${i}`} data-i={i} role="option" aria-selected={i === active}
                  className={`flex min-h-11 cursor-pointer items-center rounded-lg px-2.5 py-2 ${i === active ? "bg-bg outline-2 -outline-offset-2 outline-cob2" : "hover:bg-bg"}`}>
                  {it.label}
                </li>,
              ];
            }) : <li className="px-2.5 py-3 text-sm text-mute">No deck matches “{q}”.</li>}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
