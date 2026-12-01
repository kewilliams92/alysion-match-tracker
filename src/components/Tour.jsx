import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";

// First-run tour. The page is dimmed and can't be clicked; a cut-out slides from box to box.
export const TOUR_STEPS = [
  { id: "welcome", title: "Welcome to the tracker", body: "Log every ladder game in two taps, and the tracker shows which matchups you win, which ones you lose, and what the field at your rank is playing. This quick tour uses sample games, so take a look around.", center: true },
  { id: "log", target: "log", view: "home", title: "Log a game", body: "This is where you'll spend most of your time. Pick your deck (short names like “zeph” or “herc” work), your rank, their deck and who went first. Then tap Won or Lost, and tap again to confirm. You can undo for a few seconds, and their deck clears for your next game." },
  { id: "overview", target: "overview", view: "home", title: "Your numbers at a glance", body: "Your overall win rate, how your last 10 games went, and how you do going 1st or 2nd. Use the filters at the top to look at one deck, one rank or one season." },
  { id: "trend", target: "trend", view: "home", title: "Win rate over time", body: "How your win rate moves after every game. Hover or tap the line to see any game." },
  { id: "share", target: "share", view: "home", title: "Download winrate", body: "Make an image of your results to post on Discord or social media. Pick one deck to show off its record, or a whole season.", pad: 8 },
  { id: "details", target: "details", view: "home", title: "Matchups and games", body: "When you want the full picture, open this. It has the decks you're facing, your matchups and every game you've logged." },
  { id: "field", target: "field", view: "field", title: "What you're facing", body: "The decks you run into most at your rank. Hover or press a slice to see how you do against it." },
  { id: "matchups", target: "matchups", view: "matchups", title: "Matchups", body: "Your record against every deck. After 10 games each one is marked Doing well, Even or Struggling, and \u201cvs your usual\u201d shows whether it\u2019s the matchup or just how you do with that deck. Open “Check a matchup” (or tap a row) to see where it sits on the scale and whether going 1st or 2nd is better." },
  { id: "mydecks", target: "mydecks", view: "mydecks", title: "My decks", body: "Your record with each deck you play, plus the decks you're doing well and struggling against with it, so you know which deck to queue with." },
  { id: "history", target: "history", view: "history", title: "All games", body: "Every game you've logged. Search by deck, fix a mistake with Edit, delete a game, or download all your games as a spreadsheet. Edit also lets you add a note to any game, like what they played or what you'd do differently." },
  { id: "back", target: "back", view: "history", title: "Back to logging", body: "This button takes you back to Log a game and your numbers." },
  { id: "done", title: "You're ready", body: "These sample games disappear when the tour ends. Log your first real game and the tracker fills in from there. You can replay this tour any time from Take the tour at the top.", center: true },
];

const PAD = 10, TIP_W = 360, GAP = 16;

export default function Tour({ step, setStep, onEnd, mobile, setView }) {
  const s = TOUR_STEPS[step];
  const [hole, setHole] = useState(null); // {x,y,w,h} in viewport px
  const [vp, setVp] = useState({ w: window.innerWidth, h: window.innerHeight });
  const tipRef = useRef(null), nextRef = useRef(null);
  const [tipH, setTipH] = useState(220);

  const measure = useCallback(() => {
    setVp({ w: window.innerWidth, h: window.innerHeight });
    if (!s.target) { setHole(null); return; }
    const el = document.querySelector(`[data-tour="${s.target}"]`);
    if (!el) { setHole(null); return; }
    const r = el.getBoundingClientRect(), pad = s.pad ?? PAD;
    const top = Math.max(r.top - pad, 8), bottom = Math.min(r.bottom + pad, window.innerHeight - (mobile ? tipH + 24 : 8));
    setHole({ x: r.left - pad, y: top, w: r.width + pad * 2, h: Math.max(40, bottom - top) });
  }, [s, mobile, tipH]);

  // switch tabs on phones, bring the box into view, then measure
  useEffect(() => {
    if (setView && s.view) setView(s.view);
    const t1 = setTimeout(() => {
      const el = s.target && document.querySelector(`[data-tour="${s.target}"]`);
      if (el) {
        const r = el.getBoundingClientRect(), room = window.innerHeight - (mobile ? tipH + 40 : 40);
        const y = window.scrollY + r.top - (r.height < room ? Math.max(24, (room - r.height) / 2) : 24);
        window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
      } else if (s.center) window.scrollTo({ top: 0, behavior: "smooth" });
    }, setView && s.view ? 320 : 40);
    const t2 = setTimeout(measure, 650);
    const t3 = mobile ? setTimeout(() => { const el = s.target && document.querySelector(`[data-tour="${s.target}"]`); if (el) { const r = el.getBoundingClientRect(); window.scrollTo({ top: Math.max(0, window.scrollY + r.top - 16), behavior: "smooth" }); } }, 700) : null;
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const on = () => measure();
    window.addEventListener("resize", on); window.addEventListener("scroll", on, { passive: true });
    const iv = setInterval(on, 400); // cards animate and resize; keep the cut-out on them
    return () => { window.removeEventListener("resize", on); window.removeEventListener("scroll", on); clearInterval(iv); };
  }, [measure]);

  useLayoutEffect(() => {
    const el = tipRef.current; if (!el) return;
    const ro = new ResizeObserver(() => setTipH(el.offsetHeight));
    ro.observe(el); setTipH(el.offsetHeight);
    return () => ro.disconnect();
  }, []);
  // phones: room under the page so the last card can scroll up above the docked tip card
  useEffect(() => {
    if (!mobile) return;
    const prev = document.body.style.paddingBottom;
    document.body.style.paddingBottom = `${tipH + 48}px`;
    return () => { document.body.style.paddingBottom = prev; };
  }, [mobile, tipH]);
  useEffect(() => { setTimeout(() => nextRef.current?.focus({ preventScroll: true }), 80); }, [step]);

  const last = step === TOUR_STEPS.length - 1;
  const next = () => (last ? onEnd("log") : setStep(step + 1));
  const back = () => step > 0 && setStep(step - 1);
  useEffect(() => {
    const k = (e) => {
      if (e.key === "Escape") onEnd("skip");
      else if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") back();
    };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  });

  // where the tip card goes: beside the box if there's room, else above/below, else docked at the bottom (phones)
  let tip;
  if (mobile) tip = { left: 12, top: vp.h - tipH - 12, width: vp.w - 24 };
  else if (!hole || s.center) tip = { left: (vp.w - 440) / 2, top: Math.max(24, (vp.h - tipH) / 2), width: 440 };
  else {
    const right = vp.w - (hole.x + hole.w), left = hole.x, below = vp.h - (hole.y + hole.h), above = hole.y;
    const clampY = (y) => Math.min(Math.max(16, y), vp.h - tipH - 16), clampX = (x) => Math.min(Math.max(16, x), vp.w - TIP_W - 16);
    if (right >= TIP_W + GAP * 2) tip = { left: hole.x + hole.w + GAP, top: clampY(hole.y), width: TIP_W };
    else if (left >= TIP_W + GAP * 2) tip = { left: hole.x - TIP_W - GAP, top: clampY(hole.y), width: TIP_W };
    else if (below >= tipH + GAP * 2) tip = { left: clampX(hole.x), top: hole.y + hole.h + GAP, width: TIP_W };
    else if (above >= tipH + GAP * 2) tip = { left: clampX(hole.x), top: hole.y - tipH - GAP, width: TIP_W };
    else tip = { left: vp.w - TIP_W - 24, top: vp.h - tipH - 24, width: TIP_W };
  }

  const h = hole && !s.center ? hole : { x: vp.w / 2 - 4, y: vp.h / 2 - 4, w: 8, h: 8 };
  const spring = { type: "spring", stiffness: 170, damping: 24 };
  const holeSpring = { type: "spring", stiffness: 170, damping: 30 }; // no overshoot, so the cut-out never goes negative
  const counted = TOUR_STEPS.length - 2; // welcome and done aren't numbered

  return (
    <div className="fixed inset-0 z-[60]" aria-live="polite">
      {/* blocks every click: the sample data is for looking at only */}
      <svg className="absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          <mask id="tourHole">
            <rect width="100%" height="100%" fill="#fff" />
            <motion.rect initial={false} animate={{ x: h.x, y: h.y, width: h.w, height: h.h }} transition={holeSpring} rx="20" fill="#000" />
          </mask>
        </defs>
        <rect width="100%" height="100%" fill="rgba(14,13,11,.74)" mask="url(#tourHole)" />
        {!s.center && hole && (
          <motion.rect initial={false} animate={{ x: h.x, y: h.y, width: h.w, height: h.h, opacity: [0.55, 1, 0.55] }}
            transition={{ ...holeSpring, opacity: { duration: 1.8, repeat: Infinity, ease: "easeInOut" } }}
            rx="20" fill="none" stroke="var(--accent)" strokeWidth="3" style={{ filter: "drop-shadow(0 0 10px rgba(241,237,228,.55))" }} />
        )}
      </svg>

      {!mobile && <motion.div className="pointer-events-none fixed left-1/2 top-3 -translate-x-1/2 rounded-full border border-white/25 bg-[var(--solid)] px-4 py-1.5 text-[13px] text-[var(--on-solid)] shadow-lg"
        initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        Sample games for the tour. Nothing here is saved.
      </motion.div>}

      <motion.div ref={tipRef} role="dialog" aria-modal="true" aria-labelledby="tourTitle" aria-describedby="tourBody"
        className="fixed rounded-[20px] border border-line bg-card p-5 text-ink shadow-[0_24px_60px_rgba(0,0,0,.5)]"
        initial={false} animate={{ left: tip.left, top: tip.top, width: tip.width }} transition={spring}>
        <AnimatePresence mode="wait">
          <motion.div key={step} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
            {mobile && <p className="m-0 mb-1.5 text-xs text-mute">Sample games for the tour. Nothing here is saved.</p>}
            {!s.center && <p className="m-0 mb-1 font-display text-[15px] font-bold text-tertiary">Step {step} of {counted}</p>}
            <h2 id="tourTitle" className="mb-2 text-[26px]">{s.title}</h2>
            <p id="tourBody" className="m-0 text-[15px] leading-relaxed text-ink/90">{s.body}</p>
          </motion.div>
        </AnimatePresence>
        <div className="mt-4 flex items-center gap-1.5" aria-hidden="true">
          {TOUR_STEPS.map((_, i) => <span key={i} className={`h-1.5 rounded-full transition-all ${i === step ? "w-5 bg-accent" : i < step ? "w-1.5 bg-cob2" : "w-1.5 bg-line"}`} />)}
        </div>
        <div className="mt-4 flex items-center gap-2">
          {!last && <button type="button" className="mr-auto cursor-pointer border-0 bg-transparent p-1 text-sm text-mute underline-offset-2 hover:underline" onClick={() => onEnd("skip")}>Skip tour</button>}
          {last && <span className="mr-auto" />}
          {step > 0 && <button type="button" className="btn-ghost" onClick={back}>Back</button>}
          <motion.button ref={nextRef} type="button" whileTap={{ scale: 0.96 }} onClick={next}
            className="min-h-11 cursor-pointer rounded-xl border-0 bg-[var(--solid)] px-5 text-[15px] font-semibold text-[var(--on-solid)]">
            {step === 0 ? "Start the tour" : last ? "Log your first game" : "Next"}
          </motion.button>
        </div>
      </motion.div>
    </div>
  );
}
