import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Seg } from "./LogCard.jsx";
import { FORMATS, drawShareCard, preloadShare, shareSlices, loadImg } from "../lib/shareCard.js";
import { seasonLabel, plural } from "../lib/stats.js";
import { TIERS } from "../lib/decks.js";

const ALL = "__all__", RALL = "__allranks__", SCUR = "__cur__", SALL = "__allseasons__";
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const IcDownload = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M5 21h14" /></svg>;

/** "Download winrate": pick what to show, preview the image, then download, copy or share it. */
export default function ShareDialog({ open, onClose, games, seasons, seasonOf, initial, name, avatar }) {
  const [opt, setOpt] = useState(initial);
  const [format, setFormat] = useState("portrait");
  const [showName, setShowName] = useState(true);
  const [showStreak, setShowStreak] = useState(true);
  const [showRecord, setShowRecord] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const canvasRef = useRef(null), panel = useRef(null), drawN = useRef(0);
  const cur = seasons.length + 1;

  useEffect(() => { if (open) { setOpt(initial); setNote(""); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement;
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    setTimeout(() => panel.current?.querySelector("select")?.focus(), 60);
    return () => { document.removeEventListener("keydown", onKey); prev?.focus?.(); };
  }, [open, onClose]);

  const inSeason = useMemo(() => {
    if (opt.season === SALL) return games;
    const n = opt.season === SCUR ? cur : +opt.season;
    return games.filter((g) => seasonOf(g.t) === n);
  }, [games, opt.season, cur, seasonOf]);
  const groups = [...TIERS, "Master"].filter((r) => inSeason.some((g) => g.rank.startsWith(r)));
  const rank = opt.rank === RALL || groups.includes(opt.rank) ? opt.rank : RALL;
  const sr = inSeason.filter((g) => rank === RALL || g.rank.startsWith(rank));
  const decks = [...new Set(sr.map((g) => g.myDeck))].sort((a, b) => a.localeCompare(b));
  const deck = opt.deck === ALL || decks.includes(opt.deck) ? opt.deck : ALL;
  const list = sr.filter((g) => deck === ALL || g.myDeck === deck);

  const seasonText = opt.season === SALL ? "All seasons" : `Season ${opt.season === SCUR ? cur : opt.season}`;
  const subject = deck === ALL ? "All my decks" : deck;
  const context = `${seasonText}, ${rank === RALL ? "all ranks" : `${rank} rank`}`;
  const fileName = `alysion-winrate-${slug(deck === ALL ? "all-decks" : deck)}-${slug(seasonText)}.jpg`;

  useEffect(() => {
    if (!open || !list.length) return;
    const n = ++drawN.current;
    setBusy(true);
    (async () => {
      const { slices, decks: nd } = shareSlices(list);
      await preloadShare(slices, showName ? avatar : null);
      if (n !== drawN.current || !canvasRef.current) return;
      const off = document.createElement("canvas");
      await drawShareCard(off, { format, name, avatarImg: showName ? await loadImg(avatar) : null, showName, showStreak, showRecord, theme: document.documentElement.classList.contains("dark-mode") ? "dark" : "light", subject, context, list, slices, decks: nd });
      if (n !== drawN.current || !canvasRef.current) return;
      const c = canvasRef.current; c.width = off.width; c.height = off.height; c.getContext("2d").drawImage(off, 0, 0);
      setBusy(false);
    })();
  }, [open, format, showName, showStreak, showRecord, subject, context, list.length, deck, rank, opt.season]); // eslint-disable-line react-hooks/exhaustive-deps

  // downloads and shares are JPEG (about 6x smaller, looks the same); copying stays PNG because browsers only copy PNG images
  const blob = (type = "image/jpeg") => new Promise((res) => canvasRef.current.toBlob(res, type, 0.92));
  const download = async () => {
    const b = await blob(); if (!b) { setNote("Couldn't make the image. Try again."); return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = fileName;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    setNote(`Downloaded ${fileName}`);
  };
  const canCopy = typeof window !== "undefined" && "ClipboardItem" in window && navigator.clipboard?.write;
  const copy = async () => {
    try { await navigator.clipboard.write([new ClipboardItem({ "image/png": blob("image/png") })]); setNote("Copied. Paste it straight into Discord or X."); }
    catch { setNote("Your browser blocked copying. Use Download instead."); }
  };
  const [canShare, setCanShare] = useState(false);
  useEffect(() => {
    try { setCanShare(!!navigator.canShare?.({ files: [new File([new Blob()], "x.jpg", { type: "image/jpeg" })] }) && matchMedia("(pointer: coarse)").matches); } catch { setCanShare(false); }
  }, []);
  const share = async () => {
    const b = await blob(); if (!b) return;
    try { await navigator.share({ files: [new File([b], fileName, { type: "image/jpeg" })], title: "My Alysion win rate" }); } catch { /* closed the share sheet */ }
  };

  const sel = (id, label, value, onChange, opts) => (
    <div>
      <label htmlFor={id} className="lbl">{label}</label>
      <select id={id} className="field" value={value} onChange={(e) => onChange(e.target.value)}>
        {opts.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </div>
  );
  const seasonOpts = [[SCUR, `${seasonLabel(seasons, cur)} · current`], ...Array.from({ length: cur - 1 }, (_, k) => cur - 1 - k).map((n) => [String(n), seasonLabel(seasons, n)]), ...(cur > 1 ? [[SALL, "All seasons"]] : [])];

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-[rgba(14,13,11,.6)] p-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
          <motion.div ref={panel} role="dialog" aria-modal="true" aria-labelledby="shh"
            className="my-4 grid w-[min(1060px,100%)] gap-6 rounded-[24px] bg-card p-5 text-ink shadow-[0_24px_70px_rgba(0,0,0,.45)] md:grid-cols-[minmax(0,1fr)_300px] md:p-6"
            initial={{ opacity: 0, y: 28, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 18, scale: 0.98 }} transition={{ type: "spring", stiffness: 340, damping: 30 }}>
            <div className="grid place-items-center rounded-2xl bg-bg p-3 md:p-5">
              {list.length ? (
                <div className="relative w-full" style={{ maxWidth: format === "portrait" ? 460 : 640 }}>
                  <canvas ref={canvasRef} className="block h-auto w-full rounded-xl shadow-[0_18px_40px_-18px_rgba(0,0,0,.6)]" aria-label={`Preview of your win rate image: ${subject}, ${context}`} role="img"
                    style={{ aspectRatio: `${FORMATS[format].w} / ${FORMATS[format].h}` }} />
                  <AnimatePresence>
                    {busy && <motion.div className="absolute inset-0 grid place-items-center rounded-xl bg-bg/50 text-sm font-semibold" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>Drawing…</motion.div>}
                  </AnimatePresence>
                </div>
              ) : <p className="empty px-4 text-center">No games for this choice yet. Pick another deck or season.</p>}
            </div>
            <div className="flex flex-col">
              <h2 id="shh" className="text-[24px]">Download winrate</h2>
              <p className="hint m-0 mt-1">An image of your results to post anywhere. Pick a deck for a deck's record, or a season for your season.</p>
              {sel("shDeck", "Deck", deck, (v) => setOpt((o) => ({ ...o, deck: v })), [[ALL, "All my decks"], ...decks.map((d) => [d, d])])}
              {sel("shSeason", "Season", opt.season, (v) => setOpt((o) => ({ ...o, season: v })), seasonOpts)}
              {sel("shRank", "Rank", rank, (v) => setOpt((o) => ({ ...o, rank: v })), [[RALL, "All ranks"], ...groups.map((r) => [r, r])])}
              <span className="lbl">Shape</span>
              <Seg value={format} onChange={setFormat} label="Image shape" layoutId="shFmt" options={Object.entries(FORMATS).map(([k, f]) => { const [name, ratio] = f.label.split(" "); return [k, <>{name} <span className="font-num">{ratio}</span></>]; })} />
              <label className="mt-4 flex cursor-pointer items-center gap-2.5 text-sm">
                <input type="checkbox" className="h-5 w-5 accent-[var(--solid)]" checked={showStreak} onChange={(e) => setShowStreak(e.target.checked)} />
                Show my best win streak
              </label>
              <label className="mt-2.5 flex cursor-pointer items-center gap-2.5 text-sm">
                <input type="checkbox" className="h-5 w-5 accent-[var(--solid)]" checked={showRecord} onChange={(e) => setShowRecord(e.target.checked)} />
                Show my record against each deck
              </label>
              <label className="mt-2.5 flex cursor-pointer items-center gap-2.5 text-sm">
                <input type="checkbox" className="h-5 w-5 accent-[var(--solid)]" checked={showName} onChange={(e) => setShowName(e.target.checked)} />
                Show my Discord name and picture
              </label>
              <p className="hint mb-0 mt-3">{plural(list.length, "game")} in this image.</p>
              <div className="mt-auto grid gap-2 pt-5">
                <motion.button type="button" whileTap={{ scale: 0.97 }} disabled={!list.length || busy} onClick={download}
                  className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border-0 bg-[var(--solid)] px-4 text-[16px] font-semibold text-[var(--on-solid)] shadow-[0_10px_22px_-12px_rgba(20,18,14,.5)] disabled:cursor-not-allowed disabled:opacity-50">
                  <IcDownload /> Download image
                </motion.button>
                <div className="grid grid-cols-2 gap-2">
                  {canShare && <button type="button" className="btn-ghost" disabled={!list.length || busy} onClick={share}>Share</button>}
                  {canCopy && <button type="button" className="btn-ghost" disabled={!list.length || busy} onClick={copy}>Copy image</button>}
                  <button type="button" className={`btn-ghost ${canShare && canCopy ? "col-span-2" : canShare || canCopy ? "" : "col-span-2"}`} onClick={onClose}>Close</button>
                </div>
                <p className="hint m-0 min-h-5" role="status">{note}</p>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
