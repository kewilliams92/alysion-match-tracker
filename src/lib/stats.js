export const pct = (w, n) => (n ? Math.round((w / n) * 1000) / 10 + "%" : "–");
export const rate = (w, n) => (n ? w / n : 0);
export const fmtD = (t) => new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" });
export const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;

export function seasonOf(seasons, t) { let n = 1; for (const s of seasons) if (t >= s) n++; return n; }
export function seasonLabel(seasons, n) {
  const st = n > 1 ? seasons[n - 2] : null, en = n <= seasons.length ? seasons[n - 1] : null;
  return `Season ${n}` + (st && en ? ` (${fmtD(st)} – ${fmtD(en)})` : st ? ` (since ${fmtD(st)})` : en ? ` (until ${fmtD(en)})` : "");
}

function tally(list, key) {
  const m = new Map();
  for (const g of list) {
    const k = g[key], r = m.get(k) || { d: k, n: 0, w: 0, n1: 0, w1: 0, n2: 0, w2: 0 };
    r.n++; if (g.result === "W") r.w++;
    if (g.order === "1st") { r.n1++; if (g.result === "W") r.w1++; } else { r.n2++; if (g.result === "W") r.w2++; }
    m.set(k, r);
  }
  return [...m.values()].sort((a, b) => b.n - a.n || a.d.localeCompare(b.d));
}
export const matchupRows = (list) => tally(list, "oppDeck");

// Best of my decks against each opponent (2+ games)
export function bestDeckVs(list) {
  const vs = new Map();
  for (const g of list) {
    const k = g.oppDeck + "\u0000" + g.myDeck, r = vs.get(k) || { opp: g.oppDeck, me: g.myDeck, n: 0, w: 0 };
    r.n++; if (g.result === "W") r.w++; vs.set(k, r);
  }
  const best = new Map();
  for (const r of vs.values()) {
    if (r.n < 2) continue;
    const b = best.get(r.opp);
    if (!b || r.w / r.n > b.w / b.n || (r.w / r.n === b.w / b.n && r.n > b.n)) best.set(r.opp, r);
  }
  return best;
}
// Every (your deck, opponent deck) pairing with its record
export function pairings(list) {
  const vs = new Map();
  for (const g of list) {
    const k = g.oppDeck + "\u0000" + g.myDeck, r = vs.get(k) || { opp: g.oppDeck, me: g.myDeck, n: 0, w: 0 };
    r.n++; if (g.result === "W") r.w++; vs.set(k, r);
  }
  return [...vs.values()];
}
// Best and worst of your decks against each opponent (2+ games each); worst is left out when it's the same deck
export function bestWorstVs(list, min = 2) {
  const out = new Map();
  for (const r of pairings(list)) {
    if (r.n < min) continue;
    const e = out.get(r.opp) || { best: null, worst: null };
    const p = r.w / r.n;
    if (!e.best || p > e.best.w / e.best.n || (p === e.best.w / e.best.n && r.n > e.best.n)) e.best = r;
    if (!e.worst || p < e.worst.w / e.worst.n || (p === e.worst.w / e.worst.n && r.n > e.worst.n)) e.worst = r;
    out.set(r.opp, e);
  }
  for (const e of out.values()) if (e.worst === e.best) e.worst = null;
  return out;
}
export function myDeckRows(list) {
  const m = new Map();
  for (const g of list) {
    const r = m.get(g.myDeck) || { d: g.myDeck, n: 0, w: 0, o: new Map() };
    r.n++; if (g.result === "W") r.w++;
    const o = r.o.get(g.oppDeck) || { d: g.oppDeck, n: 0, w: 0 }; o.n++; if (g.result === "W") o.w++; r.o.set(g.oppDeck, o);
    m.set(g.myDeck, r);
  }
  return [...m.values()].sort((a, b) => b.n - a.n || a.d.localeCompare(b.d)).map((r) => {
    const o = [...r.o.values()].filter((x) => x.n >= 2);
    const best = o.slice().sort((a, b) => b.w / b.n - a.w / a.n || b.n - a.n)[0];
    const worst = o.slice().sort((a, b) => a.w / a.n - b.w / b.n || b.n - a.n)[0];
    return { ...r, best, worst: worst && worst !== best ? worst : null };
  });
}
// Current streak; list is newest first
export function streak(list) {
  if (!list.length) return null;
  let k = 0; while (k < list.length && list[k].result === list[0].result) k++;
  return { k, result: list[0].result };
}

// Matchup verdict: needs 10+ games. Even while the win-loss gap is no bigger than the square root of the
// games played (how much luck alone can swing a record), and always Even between 45% and 55%.
export const VERDICT_MIN = 10;
export const evenGap = (n) => Math.max(Math.sqrt(n), 0.1 * n);
export function verdict(w, n) {
  if (n < VERDICT_MIN) return null;
  const diff = w - (n - w), gap = evenGap(n);
  return diff > gap ? "Favored" : diff < -gap ? "Unfavored" : "Even";
}

// Where a matchup sits on the scale, from -3 (strongly unfavored) to 3 (strongly favored).
// "Slightly" means it leans one way but sits inside the even zone. Under 10 games the same scale is used,
// marked early, and it stops at favored / unfavored: a handful of games can't show "strongly".
// Words describe the player's results ("you're winning"), not the matchup itself: the record mixes the
// matchup with how the player pilots it.
export function matchupLevel(w, n) {
  const d = w - (n - w), gap = evenGap(n), a = Math.abs(d), sign = d > 0 ? 1 : -1;
  const early = n < VERDICT_MIN, tag = early ? { early: true } : {};
  if (a <= gap) return a > gap / 2 ? { k: sign, word: d > 0 ? "leaning your way" : "leaning against you", unsure: !early, ...tag } : { k: 0, word: "even", unsure: !early, ...tag };
  if (a <= 2 * gap || early) return { k: 2 * sign, word: d > 0 ? "winning" : "losing", ...tag };
  return { k: 3 * sign, word: d > 0 ? "winning big" : "losing badly" };
}

// How shown labels read; the stored verdicts stay Favored / Even / Unfavored internally
export const VERDICT_LABEL = { Favored: "Doing well", Even: "Even", Unfavored: "Struggling" };

/** This matchup against how the player usually does with the same deck (their games against every other deck). */
// me = null compares across every deck the player uses ("All my decks combined")
export function vsUsual(games, me, opp) {
  const mine = (x) => me == null || x.myDeck === me;
  const rest = games.filter((g) => mine(g) && g.oppDeck !== opp);
  if (rest.length < 5) return null;
  const rw = rest.filter((g) => g.result === "W").length;
  const g = games.filter((x) => mine(x) && x.oppDeck === opp), w = g.filter((x) => x.result === "W").length;
  if (!g.length) return null;
  const usual = (rw / rest.length) * 100, here = (w / g.length) * 100;
  return { usual, here, diff: Math.round(here - usual), restN: rest.length };
}

/** Earlier games in a matchup against the most recent ones (most recent = last half, at most 10). */
export function matchupTrend(games, me, opp) {
  const g = games.filter((x) => (me == null || x.myDeck === me) && x.oppDeck === opp).sort((a, b) => a.t - b.t);
  if (g.length < VERDICT_MIN) return null;
  const k = Math.min(10, Math.floor(g.length / 2)), early = g.slice(0, g.length - k), late = g.slice(-k);
  const rate = (x) => x.filter((y) => y.result === "W").length / x.length;
  const ew = early.filter((y) => y.result === "W").length, lw = late.filter((y) => y.result === "W").length;
  const change = Math.round((rate(late) - rate(early)) * 100);
  return { early: { n: early.length, w: ew }, late: { n: late.length, w: lw }, change, dir: change >= 20 ? "up" : change <= -20 ? "down" : "flat" };
}
