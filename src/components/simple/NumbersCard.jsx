import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Download01 } from "@untitledui/icons";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { ButtonGroup, ButtonGroupItem } from "@/components/base/button-group/button-group";
import { LastTen } from "../Overview.jsx";
import { streak } from "../../lib/stats.js";

const rate = (w, n) => (n ? Math.round((w / n) * 1000) / 10 : null);
const fmt = (v) => (v == null ? "–" : `${v}%`);

function Metric({ label, value, foot, badge }) {
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-2 text-sm font-medium text-tertiary">{label}{badge}</div>
      <div className="mt-1 font-num text-[32px] leading-none font-bold text-primary sm:text-[36px]">{value}</div>
      <div className="mt-1.5 text-sm text-tertiary">{foot}</div>
    </div>
  );
}

function Tip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-lg bg-primary px-3 py-2 text-xs shadow-lg ring-1 ring-secondary">
      <div className="font-semibold text-primary">Game {p.i}: {p.result === "W" ? "win" : "loss"} vs {p.opp}</div>
      <div className="text-tertiary">Win rate after it: <b className="text-primary">{p.rate}%</b></div>
    </div>
  );
}

/** One card for the numbers: win rate, record, 1st/2nd, recent form and the trend line */
export default function NumbersCard({ list, onShare }) {
  const [range, setRange] = useState("all");
  const w = list.filter((g) => g.result === "W").length, n = list.length;
  const last = list.slice(0, 10), lw = last.filter((g) => g.result === "W").length;
  const g1 = list.filter((g) => g.order === "1st"), g2 = list.filter((g) => g.order === "2nd");
  const w1 = g1.filter((g) => g.result === "W").length, w2 = g2.filter((g) => g.result === "W").length;
  const all = rate(w, n), recent = rate(lw, last.length);
  const st = streak(list);
  const r1 = rate(w1, g1.length), r2 = rate(w2, g2.length);
  // only call one turn order "Better" with 10+ games each and a gap of 10 points or more; smaller gaps are a game or two
  const better = g1.length >= 10 && g2.length >= 10 && Math.abs(r1 - r2) >= 10 ? (r1 > r2 ? 1 : 2) : 0;

  const data = useMemo(() => {
    const asc = [...list].sort((a, b) => a.t - b.t); let k = 0;
    const pts = asc.map((g, i) => { if (g.result === "W") k++; return { i: i + 1, rate: Math.round((k / (i + 1)) * 1000) / 10, result: g.result, opp: g.oppDeck }; });
    return range === "all" ? pts : pts.slice(-+range);
  }, [list, range]);

  return (
    <section className="flex flex-col rounded-xl bg-primary shadow-xs ring-1 ring-secondary" aria-labelledby="numh">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-secondary px-5 py-4">
        <div>
          <h2 id="numh" className="font-display text-[24px] leading-none text-primary">Your numbers</h2>
          <p className="m-0 mt-1 text-sm text-tertiary">For the deck, rank and season picked above.</p>
        </div>
        <span data-tour="share"><Button size="sm" color="secondary" iconLeading={Download01} onClick={onShare} isDisabled={!n}>Download winrate</Button></span>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-5 px-5 py-5 md:grid-cols-4" data-tour="overview">
        <Metric label="Win rate" value={fmt(all)} foot={n ? `Won ${w} of ${n} ${n === 1 ? "game" : "games"}` : "No games yet"} />
        <Metric label={last.length === 1 ? "Last game" : `Last ${last.length || 10} games`} value={last.length ? `${lw}–${last.length - lw}` : "–"}
          foot={!last.length ? "No games yet" : n > last.length ? `${fmt(recent)} win rate` : "All your games so far"} />
        <Metric label="Going 1st" value={fmt(r1)} foot={g1.length ? `Won ${w1} of ${g1.length} ${g1.length === 1 ? "game" : "games"}` : "No games yet"} badge={better === 1 && <Badge size="sm" color="brand">Better</Badge>} />
        <Metric label="Going 2nd" value={fmt(r2)} foot={g2.length ? `Won ${w2} of ${g2.length} ${g2.length === 1 ? "game" : "games"}` : "No games yet"} badge={better === 2 && <Badge size="sm" color="brand">Better</Badge>} />
      </div>
      {n > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-secondary px-5 py-3.5 text-sm text-tertiary">
          <span className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-2.5"><span>Last 10, oldest first</span><LastTen list={list} /></span>
          <span className="sm:ml-auto">Streak: <b className="text-primary">{st.k} {st.result === "W" ? (st.k === 1 ? "win" : "wins") : st.k === 1 ? "loss" : "losses"}</b></span>
        </div>
      )}
      <div className="flex flex-1 flex-col border-t border-secondary px-5 pb-4 pt-4" data-tour="trend">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-[19px] leading-none text-primary">Win rate over time</h3>
          <ButtonGroup size="sm" selectedKeys={new Set([range])} disallowEmptySelection aria-label="How many games to show"
            onSelectionChange={(keys) => { const k = [...keys][0]; if (k) setRange(String(k)); }}>
            <ButtonGroupItem id="25" className="font-num">Last 25</ButtonGroupItem>
            <ButtonGroupItem id="50" className="font-num">Last 50</ButtonGroupItem>
            <ButtonGroupItem id="all" className="font-num">All</ButtonGroupItem>
          </ButtonGroup>
        </div>
        {data.length < 2 ? <p className="py-8 text-center text-sm text-tertiary">Log two games to see your trend.</p> : (
          <div className="min-h-[190px] flex-1">
            <ResponsiveContainer width="100%" height="100%" minHeight={190}>
              <AreaChart data={data} margin={{ left: 0, right: 6, top: 8, bottom: 0 }}>
                <defs>
                  <linearGradient id="uuiFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--solid)" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="var(--solid)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--color-border-secondary)" />
                <XAxis dataKey="i" tickLine={false} axisLine={false} tickMargin={8} minTickGap={28} tick={{ fill: "var(--color-text-tertiary)", fontSize: 12 }} tickFormatter={(v) => `G${v}`} />
                <YAxis domain={[0, 100]} ticks={[0, 50, 100]} tickLine={false} axisLine={false} width={42} tick={{ fill: "var(--color-text-tertiary)", fontSize: 12 }} tickFormatter={(v) => `${v}%`} />
                <ReferenceLine y={50} stroke="var(--color-text-quaternary)" strokeDasharray="4 4" />
                <Tooltip cursor={{ stroke: "var(--color-border-primary)" }} content={<Tip />} />
                <Area dataKey="rate" type="monotone" stroke="var(--solid)" strokeWidth={2} fill="url(#uuiFill)" dot={false} activeDot={{ r: 5, stroke: "var(--color-bg-primary)", strokeWidth: 2 }} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  );
}
