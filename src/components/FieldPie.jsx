import { useId, useMemo, useState } from "react";
import { motion } from "motion/react";
import { ART, artUrl, CARD_RATIO } from "../data/art.js";
import { bossName } from "../lib/decks.js";
import { useWidth } from "../lib/hooks.js";

const TAU = Math.PI * 2;
const initials = (d) => bossName(d).replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase();

// Head crop of a deck's boss card, placed so the head sits centred on (px, py) at diameter D.
function headImage(deck, px, py, D) {
  const a = ART[deck]; if (!a) return null;
  const [src, fx, fy, s, ratio = CARD_RATIO] = a;
  const iw = D / s, ih = iw / ratio;
  return { href: artUrl(src), x: px - fx * iw, y: py - fy * ih, width: iw, height: ih, icon: src.startsWith("/") };
}

// Bounding box of a pie slice
function sectorBox(R, a0, a1) {
  if (a1 - a0 >= TAU - 1e-6) return [-R, -R, R, R];
  const xs = [0, R * Math.cos(a0), R * Math.cos(a1)], ys = [0, R * Math.sin(a0), R * Math.sin(a1)];
  for (let k = Math.ceil(a0 / (Math.PI / 2)); k * (Math.PI / 2) < a1; k++) { const a = k * (Math.PI / 2); xs.push(R * Math.cos(a)); ys.push(R * Math.sin(a)); }
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
// Grow the image around the head point until it covers the whole slice, so no gaps show
function cover(img, px, py, [x0, y0, x1, y1]) {
  if (!img || img.icon) return img;
  const pad = 2;
  const k = Math.max(1,
    (px - x0 + pad) / (px - img.x), (x1 + pad - px) / (img.x + img.width - px),
    (py - y0 + pad) / (py - img.y), (y1 + pad - py) / (img.y + img.height - py));
  if (k === 1) return img;
  return { ...img, x: px - (px - img.x) * k, y: py - (py - img.y) * k, width: img.width * k, height: img.height * k };
}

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

const sector = (r0, r1, a0, a1) => {
  if (a1 - a0 >= TAU - 1e-6) {
    return `M${r1} 0A${r1} ${r1} 0 1 1 ${-r1} 0A${r1} ${r1} 0 1 1 ${r1} 0Z` + (r0 > 0 ? `M${r0} 0A${r0} ${r0} 0 1 0 ${-r0} 0A${r0} ${r0} 0 1 0 ${r0} 0Z` : "");
  }
  const big = a1 - a0 > Math.PI ? 1 : 0;
  const p = (r, a) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  return r0 > 0
    ? `M${p(r1, a0)}A${r1} ${r1} 0 ${big} 1 ${p(r1, a1)}L${p(r0, a1)}A${r0} ${r0} 0 ${big} 0 ${p(r0, a0)}Z`
    : `M0 0L${p(r1, a0)}A${r1} ${r1} 0 ${big} 1 ${p(r1, a1)}Z`;
};

/** Pie of the decks you face. Each slice shows that deck's boss, ringed in the slice colour.
 *  slices: [{ d, n, color, other? }] */
export default function FieldPie({ slices, total, demo = false }) {
  const [ref, W] = useWidth();
  const [hot, setHot] = useState(null);
  const uid = useId().replace(/:/g, "");

  const geo = useMemo(() => {
    if (!W || !slices.length) return null;
    const labelW = 142, gap = 24;
    let R = Math.min(demo ? 150 : 140, (W - 2 * (labelW + gap + 8)) / 2);
    const compact = R < 84;
    if (compact) R = Math.min(W / 2 - 10, 132);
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
        const h = lines.length * 15 + 15;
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
    return { R, rt, compact, slices: out, labels, top, bot, gap };
  }, [W, slices, total, demo]);

  const pctOf = (n) => Math.round((n / total) * 1000) / 10 + "%";

  return (
    <div ref={ref} className="relative">
      {geo && (
        <svg
          viewBox={`${-W / 2} ${geo.top} ${W} ${geo.bot - geo.top}`}
          width="100%" height={geo.bot - geo.top}
          role="img" aria-label="Pie chart of opponent decks faced. The list next to it has the same numbers."
          className="block overflow-visible"
          onPointerLeave={() => setHot(null)}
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
                onPointerEnter={() => setHot(s.i)}
                onPointerDown={() => setHot(s.i)}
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
                    <text x={s.px} y={s.py + 6} textAnchor="middle" fontFamily="Chakra Petch" fontWeight="700" fontSize={Math.min(26, geo.R * 0.2)} fill="#fff">{initials(s.d)}</text>
                  )}
                  <path d={sector(0, geo.R, s.a0, s.a1)} fill={`url(#${uid}g${s.i})`} />
                  <path d={sector(geo.R - geo.rt, geo.R, s.a0, s.a1)} fill={s.color} />
                </g>
                <path d={sector(0, geo.R, s.a0, s.a1)} fill="none" stroke="var(--card)" strokeWidth="2.5" strokeLinejoin="round" />
              </motion.g>
            );
          })}
          {!geo.compact && geo.labels.map((l, k) => {
            const s = geo.slices[l.i], dir = l.right ? 1 : -1, lx = dir * (geo.R + geo.gap);
            const on = hot === l.i, dim = hot != null && !on;
            return (
              <motion.g key={s.d} initial={{ opacity: 0 }} animate={{ opacity: dim ? 0.4 : 1 }} transition={{ delay: hot == null ? 0.35 + 0.06 * k : 0, duration: 0.3 }}
                onPointerEnter={() => setHot(l.i)} onPointerLeave={() => setHot(null)} style={{ cursor: "default" }}>
                <polyline points={`${l.ax},${l.ay} ${l.ex},${l.y} ${lx},${l.y}`} fill="none" stroke={s.color} strokeWidth={on ? 2.5 : 1.5} strokeLinejoin="round" />
                <circle cx={l.ax} cy={l.ay} r="3" fill={s.color} stroke="var(--card)" strokeWidth="1.5" />
                <text x={lx + dir * 6} y={l.y - l.h / 2 + 13} textAnchor={l.right ? "start" : "end"} fontSize="13" fontWeight={on ? 700 : 600} fill="var(--ink)">
                  {l.lines.map((t, j) => <tspan key={j} x={lx + dir * 6} dy={j ? 15 : 0}>{t}</tspan>)}
                  <tspan x={lx + dir * 6} dy="15" fontSize="12" fontWeight="500" fill="var(--mute)">{s.n} game{s.n === 1 ? "" : "s"} · {pctOf(s.n)}</tspan>
                </text>
              </motion.g>
            );
          })}
        </svg>
      )}
      {geo?.compact && (
        <ul className="m-0 mt-3 grid list-none gap-1 p-0 text-sm">
          {geo.slices.map((s) => (
            <li key={s.d} className={`grid grid-cols-[30px_1fr_auto] items-center gap-2 rounded-lg px-1.5 py-1 ${hot === s.i ? "bg-bg" : ""}`}
              onPointerEnter={() => setHot(s.i)} onPointerLeave={() => setHot(null)}>
              <DeckAvatar deck={s.d} color={s.color} other={s.other} size={30} />
              <span>{s.d}</span>
              <span className="whitespace-nowrap text-mute">{s.n} · {pctOf(s.n)}</span>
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
        : !other && <text x={r} y={r + 4} textAnchor="middle" fontSize={size * 0.36} fontWeight="700" fontFamily="Chakra Petch" fill="#fff">{initials(deck)}</text>}
      <circle cx={r} cy={r} r={r - 1.5} fill="none" stroke={color} strokeWidth="3" />
    </svg>
  );
}
