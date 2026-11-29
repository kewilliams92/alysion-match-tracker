import { useState } from "react";
import { motion } from "motion/react";
import { useWidth } from "../lib/hooks.js";
import { fmtD, pct } from "../lib/stats.js";

export default function TrendChart({ list, height }) {
  const [ref, w] = useWidth();
  const [hov, setHov] = useState(null);
  const g = list.slice().reverse();
  if (g.length < 2) return <div ref={ref}><p className="empty">Log 2 or more games to see your win rate over time.</p></div>;
  let wins = 0;
  const pts = g.map((x, i) => { if (x.result === "W") wins++; return wins / (i + 1); });
  const W = Math.max(280, w || 600), H = height || (W > 520 ? 240 : 200), L = 40, R = 14, T = 14, B = 26, iw = W - L - R, ih = H - T - B;
  const X = (i) => L + (i * iw) / (g.length - 1), Y = (p) => T + (1 - p) * ih;
  const path = pts.map((p, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(p).toFixed(1)).join("");
  const area = path + `L${X(g.length - 1).toFixed(1)} ${T + ih}L${L} ${T + ih}Z`;
  const last = pts[pts.length - 1];
  const onMove = (e) => {
    const r = e.currentTarget.ownerSVGElement.getBoundingClientRect(), sx = ((e.clientX - r.left) * W) / r.width;
    setHov(Math.max(0, Math.min(g.length - 1, Math.round(((sx - L) / iw) * (g.length - 1)))));
  };
  return (
    <div ref={ref} className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Win rate over ${g.length} games, now ${pct(wins, g.length)}`} className="block overflow-visible">
        <defs>
          <linearGradient id="trFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--cob2)" stopOpacity="0.22" />
            <stop offset="1" stopColor="var(--cob2)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 0.25, 0.5, 0.75, 1].map((p) => (
          <g key={p}>
            <line x1={L} x2={W - R} y1={Y(p)} y2={Y(p)} stroke={p === 0.5 ? "var(--line)" : "var(--grid)"} strokeDasharray={p === 0.5 ? "4 4" : undefined} />
            <text x={L - 8} y={Y(p) + 4} textAnchor="end" fontSize="12" fill="var(--mute)">{p * 100}%</text>
          </g>
        ))}
        <text x={L} y={H - 6} fontSize="12" fill="var(--mute)">Game 1</text>
        <text x={W - R} y={H - 6} fontSize="12" fill="var(--mute)" textAnchor="end">Game {g.length}</text>
        <motion.path key={"a" + g.length} d={area} fill="url(#trFill)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5, duration: 0.6 }} />
        <motion.path key={"l" + g.length} d={path} fill="none" stroke="var(--cob2)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"
          initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, ease: "easeOut" }} />
        <circle cx={X(g.length - 1)} cy={Y(last)} r="4.5" fill="var(--cob2)" stroke="var(--card)" strokeWidth="2" />
        <text x={X(g.length - 1)} y={Y(last) - 11} textAnchor="end" fontSize="13" fontWeight="600" fill="var(--ink)">{pct(wins, g.length)}</text>
        {hov != null && (
          <g>
            <line x1={X(hov)} x2={X(hov)} y1={T} y2={T + ih} stroke="var(--mute)" />
            <circle cx={X(hov)} cy={Y(pts[hov])} r="5" fill="var(--cob2)" stroke="var(--card)" strokeWidth="2" />
          </g>
        )}
        <rect x={L} y={T} width={iw} height={ih} fill="transparent" onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHov(null)} />
      </svg>
      {hov != null && (
        <div className="tip" style={{ left: `${Math.max(14, Math.min(86, (X(hov) / W) * 100))}%`, top: `${(Y(pts[hov]) / H) * 100}%` }}>
          <b>Game {hov + 1}</b> · {g[hov].result === "W" ? "Win" : "Loss"} vs {g[hov].oppDeck}<br />{fmtD(g[hov].t)} · overall {Math.round(pts[hov] * 1000) / 10}%
        </div>
      )}
    </div>
  );
}
