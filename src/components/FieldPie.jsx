import { useEffect, useId, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { TAU, headImage, sector, sectorBox, cover, initials } from "../lib/pieGeo.js";
import { useWidth } from "../lib/hooks.js";

function wrapName(name, maxChars) {
  const tokens = name.split(/(?<=-)|\s+/).filter(Boolean);
  const lines = [""];
  for (const t of tokens) {
    const cur = lines[lines.length - 1], joiner = cur && !cur.endsWith("-") ? " " : "";
    if (!cur || (cur + joiner + t).length <= maxChars) lines[lines.length - 1] = cur + joiner + t;
    else lines.push(t);
  }
  if (lines.length > 2) { lines[1] = lines.slice(1).join(" "); lines.length = 2; }
  if (lines[1] && lines[1].length > maxChars) lines[1] = lines[1].slice(0, maxChars - 1) + "…";
  return lines;
}


/** Pie of the decks you face. Each slice shows that deck's boss, ringed in the slice colour.
 *  slices: [{ d, n, color, other? }] */
export default function FieldPie({ slices, total, demo = false, autoPin = null, side = false, maxR = 110 }) {
  const [ref, W] = useWidth();
  // hover: a mouse over a slice; pin: a clicked or tapped slice stays highlighted
  // until you click or tap somewhere else, the same with a mouse and a finger
  const [hover, setHover] = useState(null);
  const [pin, setPin] = useState(null);
  const hot = hover ?? pin;
  const tap = useRef(null);
  const toggle = (i) => setPin((p) => (p === i ? null : i));
  // a finger doesn't highlight on touch-down: that flashed a slice whenever a scroll started on it.
  // It highlights only once the tap is confirmed (lifted without moving).
  const press = (i) => (e) => {
    if (e.pointerType === "mouse") toggle(i);
    else tap.current = { i, x: e.clientX, y: e.clientY };
  };
  const enter = (i) => (e) => { if (e.pointerType === "mouse") setHover(i); };
  // a finger counts as a tap only if it didn't move (moving means scrolling the page).
  // Tapping a slice that's already highlighted jumps to that deck's row (with its record) in the list below.
  const release = (i, onPie = false) => (e) => {
    if (e.pointerType === "mouse") return;
    const t = tap.current; tap.current = null; setHover(null);
    if (!t || t.i !== i || Math.hypot(e.clientX - t.x, e.clientY - t.y) >= 10) return;
    if (onPie && pin === i) { goToRow(i); return; }
    toggle(i);
  };
  const goToRow = (i) => {
    const row = ref.current?.querySelector(`li[data-row="${i}"]`);
    if (!row) return;
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    row.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
    row.animate?.([{ boxShadow: "0 0 0 2px var(--solid)" }, { boxShadow: "0 0 0 2px transparent" }], { duration: 1400, easing: "ease-out" });
  };
  const cancel = () => { tap.current = null; setHover(null); };
  // clicking anywhere that isn't a slice, label or deck row clears the pin; so does Escape
  useEffect(() => {
    if (pin == null) return;
    const off = (e) => { if (!e.target.closest?.("[data-slice]")) setPin(null); };
    const esc = (e) => { if (e.key === "Escape") setPin(null); };
    document.addEventListener("pointerdown", off); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", off); document.removeEventListener("keydown", esc); };
  }, [pin]);
  const sliceKey = slices.map((s) => s.d + ":" + s.n).join("|");
  useEffect(() => { // data changed: drop the pin. The tour can ask for one slice to be pinned.
    const i = autoPin ? slices.findIndex((x) => x.d === autoPin) : -1;
    setPin(i >= 0 ? i : null);
  }, [sliceKey, autoPin]); // eslint-disable-line react-hooks/exhaustive-deps
  const uid = useId().replace(/:/g, "");

  const recLines = Math.max(0, ...slices.map((s) => s.rec?.length || 0));
  const geo = useMemo(() => {
    if (!W || !slices.length) return null;
    const labelW = 142, gap = 24;
    let R = Math.min(demo ? 150 : 140, (W - 2 * (labelW + gap + 8)) / 2);
    // Too many decks (or too narrow) for side labels: bigger pie, list of decks underneath
    // (dashboard: the list sits beside the pie instead)
    const pad0 = 14;
    const compact = side || R < 84 || slices.length > 8;
    // beside-the-pie list needs about 240px for a deck name and its share; shrink the pie before the names
    if (side) R = Math.max(66, Math.min(maxR, W * 0.26 - 10, (W - 16 - 240) / 2 - pad0));
    else if (compact) R = Math.min(W / 2 - 10, slices.length > 8 ? 160 : 132);
    const pad = 14, rt = 7;
    let a = -Math.PI / 2;
    const out = slices.map((s, i) => {
      const f = s.n / total, a0 = a, a1 = a + f * TAU; a = a1;
      const mid = (a0 + a1) / 2, th = a1 - a0;
      // where the head goes, and how big it can be
      let dc, D;
      if (th >= TAU - 1e-6) { dc = 0; D = R * 1.45; }
      else {
        dc = R * (th >= Math.PI ? 0.34 : 0.6 - 0.14 * (th / Math.PI));
        const ri = Math.min(dc * Math.sin(Math.min(th / 2, Math.PI / 2)), R - rt - dc);
        D = Math.max(R * 0.5, Math.min(R * 1.15, ri * 2.4));
      }
      const px = dc * Math.cos(mid), py = dc * Math.sin(mid);
      return { ...s, i, a0, a1, mid, px, py, D, img: s.other ? null : cover(headImage(s.d, px, py, D), px, py, sectorBox(R, a0, a1)) };
    });
    let labels = [];
    if (!compact) {
      const maxChars = Math.floor(labelW / 7.2);
      labels = out.map((s) => {
        const right = Math.cos(s.mid) >= 0;
        const lines = s.other ? [s.d] : wrapName(s.d, maxChars);
        const h = lines.length * 15 + 15 + recLines * 15;
        return { i: s.i, right, lines, h, y: (R + 14) * Math.sin(s.mid), ax: (R + 3) * Math.cos(s.mid), ay: (R + 3) * Math.sin(s.mid), ex: (R + 14) * Math.cos(s.mid) };
      });
      for (const side of [true, false]) {
        const L = labels.filter((l) => l.right === side).sort((p, q) => p.y - q.y);
        for (let k = 1; k < L.length; k++) {
          const min = L[k - 1].y + L[k - 1].h / 2 + L[k].h / 2 + 8;
          if (L[k].y < min) L[k].y = min;
        }
        const limit = R + 40;
        for (let k = L.length - 1; k >= 0; k--) {
          const max = k === L.length - 1 ? limit - L[k].h / 2 : L[k + 1].y - L[k + 1].h / 2 - L[k].h / 2 - 8;
          if (L[k].y > max) L[k].y = max;
        }
      }
    }
    const top = Math.min(-R - pad, ...labels.map((l) => l.y - l.h / 2 - 4));
    const bot = Math.max(R + pad, ...labels.map((l) => l.y + l.h / 2 + 4));
    return { R, rt, compact, slices: out, labels, top, bot, gap, pw: side ? 2 * (R + pad) : W };
  }, [W, slices, total, demo, recLines, side, maxR]);

  const recColor = (r) => (r.good == null ? "var(--mute)" : r.good ? "var(--win)" : "var(--loss)");
  const clipTxt = (t, n) => (t.length > n ? t.slice(0, n - 1) + "…" : t);
  const pctOf = (n) => Math.round((n / total) * 1000) / 10 + "%";

  return (
    <div ref={ref} className={`relative select-none [-webkit-touch-callout:none] [-webkit-tap-highlight-color:transparent] ${side ? "flex items-center gap-4" : ""}`}>
      {geo && (
        <svg
          viewBox={`${-geo.pw / 2} ${geo.top} ${geo.pw} ${geo.bot - geo.top}`}
          width={side ? geo.pw : "100%"} height={geo.bot - geo.top}
          role="img" aria-label="Pie chart of opponent decks faced. The list next to it has the same numbers."
          className="block overflow-visible"
          onPointerLeave={() => setHover(null)}
        >
          <defs>
            <filter id={`${uid}blur`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="10" /></filter>
            <radialGradient id={`${uid}feather`}><stop offset="0.62" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
            {geo.slices.filter((s) => s.img?.icon).map((s) => (
              <mask id={`${uid}m${s.i}`} key={s.i} maskUnits="userSpaceOnUse" x={-geo.R} y={-geo.R} width={geo.R * 2} height={geo.R * 2}>
                <circle cx={s.px} cy={s.py} r={s.D * 0.62} fill={`url(#${uid}feather)`} />
              </mask>
            ))}
            {geo.slices.map((s) => (
              <clipPath id={`${uid}c${s.i}`} key={s.i}><path d={sector(0, geo.R, s.a0, s.a1)} /></clipPath>
            ))}
            {geo.slices.map((s) => (
              <radialGradient id={`${uid}g${s.i}`} key={s.i} cx="0" cy="0" r={geo.R} gradientUnits="userSpaceOnUse">
                <stop offset="0.55" stopColor={s.color} stopOpacity="0" />
                <stop offset="1" stopColor={s.color} stopOpacity="0.55" />
              </radialGradient>
            ))}
          </defs>
          {geo.slices.map((s, k) => {
            const on = hot === s.i, dim = hot != null && !on;
            const push = on ? 9 : 0;
            return (
              <motion.g
                key={s.d}
                initial={{ opacity: 0, scale: 0.6, rotate: -40 }}
                animate={{ opacity: dim ? 0.45 : 1, scale: 1, rotate: 0, x: push * Math.cos(s.mid), y: push * Math.sin(s.mid) }}
                transition={{ type: "spring", stiffness: 220, damping: 22, delay: hot == null ? 0.08 * k : 0, opacity: { duration: 0.2 } }}
                data-slice
                onPointerEnter={enter(s.i)}
                onPointerLeave={() => setHover(null)}
                onPointerDown={press(s.i)}
                onPointerUp={release(s.i, true)}
                onPointerCancel={cancel}
                style={{ cursor: "pointer" }}
              >
                {/* invisible disc keeps the group centred on the pie, so it scales from the middle */}
                <circle r={geo.R + 12} fill="none" />
                <g clipPath={`url(#${uid}c${s.i})`}>
                  <path d={sector(0, geo.R, s.a0, s.a1)} fill={s.color} />
                  {s.img && !s.img.icon && <image x={s.img.x} y={s.img.y} width={s.img.width} height={s.img.height} href={s.img.href} preserveAspectRatio="none" onError={(e) => (e.currentTarget.style.display = "none")} />}
                  {s.img?.icon && (
                    <>
                      {/* small icons: a blurred copy fills the slice, the sharp head sits on top with soft edges */}
                      <image x={s.px - geo.R * 1.2} y={s.py - geo.R * 1.2} width={geo.R * 2.4} height={geo.R * 2.4} href={s.img.href} preserveAspectRatio="xMidYMid slice" filter={`url(#${uid}blur)`} opacity="0.85" />
                      <g mask={`url(#${uid}m${s.i})`}>
                        <image x={s.px + (s.img.x - s.px) * 1.24} y={s.py + (s.img.y - s.py) * 1.24} width={s.img.width * 1.24} height={s.img.height * 1.24} href={s.img.href} preserveAspectRatio="none" />
                      </g>
                    </>
                  )}
                  {!s.img && !s.other && s.a1 - s.a0 > 0.5 && (
                    <text x={s.px} y={s.py + 6} textAnchor="middle" fontFamily="Pixelify Sans" fontWeight="700" fontSize={Math.min(26, geo.R * 0.2)} fill="#fff">{initials(s.d)}</text>
                  )}
                  <path d={sector(0, geo.R, s.a0, s.a1)} fill={`url(#${uid}g${s.i})`} />
                  <path d={sector(geo.R - geo.rt, geo.R, s.a0, s.a1)} fill={s.color} />
                </g>
                {s.line && s.line !== s.color && <path d={sector(geo.R - geo.rt, geo.R + 0.5, s.a0, s.a1)} fill="none" stroke="var(--line)" strokeWidth="1" />}
                <path d={sector(0, geo.R, s.a0, s.a1)} fill="none" stroke="var(--card)" strokeWidth="2.5" strokeLinejoin="round" />
              </motion.g>
            );
          })}
          {!geo.compact && geo.labels.map((l, k) => {
            const s = geo.slices[l.i], dir = l.right ? 1 : -1, lx = dir * (geo.R + geo.gap);
            const on = hot === l.i, dim = hot != null && !on;
            return (
              <motion.g key={s.d} initial={{ opacity: 0 }} animate={{ opacity: dim ? 0.4 : 1 }} transition={{ delay: hot == null ? 0.35 + 0.06 * k : 0, duration: 0.3 }}
                data-slice onPointerEnter={enter(l.i)} onPointerLeave={() => setHover(null)}
                onPointerDown={press(l.i)} onPointerUp={release(l.i, true)} onPointerCancel={cancel} style={{ cursor: "pointer" }}>
                <polyline points={`${l.ax},${l.ay} ${l.ex},${l.y} ${lx},${l.y}`} fill="none" stroke={s.line || s.color} strokeWidth={on ? 2.5 : 1.5} strokeLinejoin="round" />
                <circle cx={l.ax} cy={l.ay} r="3" fill={s.line || s.color} stroke="var(--card)" strokeWidth="1.5" />
                <text x={lx + dir * 6} y={l.y - l.h / 2 + 13} textAnchor={l.right ? "start" : "end"} fontSize="13" fontWeight={on ? 700 : 600} fill="var(--ink)">
                  {l.lines.map((t, j) => <tspan key={j} x={lx + dir * 6} dy={j ? 15 : 0}>{t}</tspan>)}
                  <tspan x={lx + dir * 6} dy="15" fontSize="12" fontWeight="500" fill="var(--mute)">{s.n} game{s.n === 1 ? "" : "s"} · {pctOf(s.n)}</tspan>
                  {(s.rec || []).map((r, j) => <tspan key={"r" + j} x={lx + dir * 6} dy="15" fontSize="12" fontWeight="700" fill={recColor(r)} opacity={on ? 1 : 0}>{clipTxt(r.t, 26)}</tspan>)}
                </text>
              </motion.g>
            );
          })}
        </svg>
      )}
      {geo?.compact && (
        <ul className={side ? "m-0 flex flex-1 list-none flex-col gap-y-0.5 overflow-y-auto p-0 text-sm [scrollbar-width:thin] [&>li:first-child]:mt-auto [&>li:last-child]:mb-auto" : `m-0 mt-3 grid list-none gap-x-4 gap-y-1 p-0 text-sm ${W >= 460 ? "grid-cols-2" : ""}`}
          style={side ? { maxHeight: geo.bot - geo.top } : undefined}>
          {geo.slices.map((s) => (
            <li key={s.d} data-row={s.i} className={`grid ${side ? "min-h-[31px] shrink-0 grid-cols-[26px_1fr_auto] py-0.5!" : "min-h-[42px] grid-cols-[30px_1fr_auto]"} items-center gap-2 rounded-lg px-1.5 py-1 ${hot === s.i ? "bg-bg" : ""}`}
              data-slice onPointerEnter={enter(s.i)} onPointerLeave={() => setHover(null)}
              onPointerDown={press(s.i)} onPointerUp={release(s.i)} onPointerCancel={cancel}>
              <DeckAvatar deck={s.d} color={s.color} other={s.other} size={side ? 26 : 30} />
              <span className="min-w-0 leading-tight">
                <span className="block truncate" title={s.d}>{s.d}</span>
                {hot === s.i && (s.rec || []).filter((r) => r.full !== "").map((r, j) => <span key={j} className={`block text-xs font-bold ${side ? "truncate" : ""}`} title={side ? r.full || r.t : undefined} style={{ color: recColor(r) }}>{side ? r.t : r.full || r.t}</span>)}
              </span>
              <span className="whitespace-nowrap text-mute">{side && W < 420 ? pctOf(s.n) : `${s.n} · ${pctOf(s.n)}`}</span>
            </li>
          ))}
        </ul>
      )}
      {!demo && (
        <ul className="sr-only">
          {slices.map((s) => <li key={s.d}>{s.d}: {s.n} games, {pctOf(s.n)}</li>)}
        </ul>
      )}
    </div>
  );
}

export function DeckAvatar({ deck, color, other, size = 30 }) {
  const id = useId().replace(/:/g, "");
  const r = size / 2, img = other ? null : headImage(deck, r, r, size * 1.05);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" className="block">
      <clipPath id={id}><circle cx={r} cy={r} r={r - 1} /></clipPath>
      <circle cx={r} cy={r} r={r - 1} fill={color} />
      {img ? <image x={img.x} y={img.y} width={img.width} height={img.height} href={img.href} clipPath={`url(#${id})`} preserveAspectRatio="none" onError={(e) => (e.currentTarget.style.display = "none")} />
        : !other && <text x={r} y={r + 4} textAnchor="middle" fontSize={size * 0.36} fontWeight="700" fontFamily="Pixelify Sans" fill="#fff">{initials(deck)}</text>}
      <circle cx={r} cy={r} r={r - 1.5} fill="none" stroke={color} strokeWidth="3" />
      <circle cx={r} cy={r} r={r - 0.5} fill="none" stroke="var(--line)" strokeWidth="1" />
    </svg>
  );
}
