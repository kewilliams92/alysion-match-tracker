// Display-only games for the first-run tour. Never saved; ids start with "sample-".
const H = "Green HerculesKabuterimon", Z = "Black Zephagamon";

// [your deck, their deck, wins going 1st, losses going 1st, wins going 2nd, losses going 2nd]
const PLAN = [
  [H, "Black Zephagamon", 5, 1, 4, 2],
  [H, "Yellow WarGreymon", 3, 3, 3, 3],
  [H, "Mega Zoo", 2, 3, 1, 5],
  [H, "Rookie Rush", 2, 1, 2, 1],
  [H, "Blue Yukinamon", 2, 0, 1, 2],
  [H, "Red Rubeusdramon", 1, 0, 1, 1],
  [Z, "Yellow WarGreymon", 4, 1, 3, 2],
  [Z, "Mega Zoo", 2, 1, 2, 2],
  [Z, "Green BanchoLeomon", 1, 1, 1, 1],
];

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function build() {
  const out = [];
  for (const [me, opp, w1, l1, w2, l2] of PLAN) {
    const push = (n, result, order) => { for (let i = 0; i < n; i++) out.push({ myDeck: me, oppDeck: opp, result, order }); };
    push(w1, "W", "1st"); push(l1, "L", "1st"); push(w2, "W", "2nd"); push(l2, "L", "2nd");
  }
  // shuffle so the history and last-10 strip look like a real ladder session
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  const now = Date.now(), step = (18 * 864e5) / out.length;
  return out.map((g, i) => ({
    ...g, id: "sample-" + i, rank: i < out.length * 0.45 ? "Gold III" : "Gold II",
    t: now - (out.length - i) * step - Math.floor(rnd() * 36e5),
  })).sort((a, b) => b.t - a.t);
}

export const SAMPLE_GAMES = build();
export const SAMPLE_CHECK = { me: H, opp: "Black Zephagamon" };
export const SAMPLE_PIN = "Black Zephagamon";
export const SAMPLE_LOG = { myDeck: H, rank: "Gold II", oppDeck: "Black Zephagamon", order: "1st" };
