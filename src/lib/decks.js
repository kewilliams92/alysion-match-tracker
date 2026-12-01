// Deck list by colour, old-name aliases, search nicknames and ranks.
export const CATALOG = [
  ["Red", ["Red Rubeusdramon", "Red Omnimon", "Red-Yellow ShineGreymon", "Red RagnaLoardmon", "Red BlitzGreymon", "Red Agunimon", "Red Gallantmon", "Red WarGreymon-Omnimon", "Red AncientGreymon"]],
  ["Blue", ["Blue Imperialdramon", "Rookie Rush", "Blue Yukinamon", "Blue UlforceVeedramon", "Blue Omnimon", "Blue MirageGaogamon", "Blue AncientGarurumon"]],
  ["Yellow", ["Yellow WarGreymon", "Security Control", "Yellow ShineGreymon", "Yellow WarGreymon-ShineGreymon", "Yellow Seraphimon", "Yellow Kentaurosmon", "Yellow Varodurumon"]],
  ["Green", ["Green HerculesKabuterimon", "Green Nidhoggmon", "Green BanchoLeomon", "Green Ceresmon", "Green MegaGargomon", "Green RustTyrannomon"]],
  ["Black", ["Black Zephagamon", "Black WarGreymon-CresGarurumon", "Black Diaboromon", "Black Craniamon", "D-Brigade Rush", "Black BlackWarGreymon", "Black Blastmon", "Promo Black BlackWarGreymon"]],
  ["Purple", ["Purple Anubismon-Mastemon", "Purple MetalGarurumon", "Promo Purple MetalGarurumon", "Purple-Blue Plutomon", "Purple Plutomon", "Purple Beelzemon-Millenniummon", "Purple DanDevimon", "Purple Piedmon", "Rookie Aggro", "Purple MaloMyotismon", "Purple Lilithmon"]],
  ["Multicolor", ["Kimeramon Rookie Rush", "Mega Zoo"]],
];

// Old names from earlier versions of the list, merged into today's names
const ALIAS = {
  "Blue-Green Rookie Rush": "Rookie Rush",
  "Yellow-Red Security Control": "Security Control",
  "Black D-Brigade Rush": "D-Brigade Rush",
  "Purple Rookie Aggro": "Rookie Aggro",
  "Purple MetalGarurumon (Promo)": "Promo Purple MetalGarurumon",
  "Green Toolbox": "Green HerculesKabuterimon", "Green Nidhoggmon Control": "Green Nidhoggmon",
  "Purple Anubismon (Lucemon)": "Purple Anubismon-Mastemon", "Yellow-Purple Mastemon": "Purple Anubismon-Mastemon",
  "Yellow WarGreymon-ShineGreymon Hybrid": "Yellow WarGreymon-ShineGreymon", "Yellow WarGreymon–ShineGreymon Hybrid": "Yellow WarGreymon-ShineGreymon",
  "Red Omnimon Turbo": "Red Omnimon", "Red-Yellow ShineGreymon Hybrid": "Red-Yellow ShineGreymon", "Red Hybrid (Agunimon)": "Red Agunimon",
  "Blue Omnimon (MetalGarurumon)": "Blue Omnimon", "Blue Yukinamon Control": "Blue Yukinamon", "Yellow Seraphimon Angels": "Yellow Seraphimon",
  "Green Puppetmon Turbo": "Green Puppetmon", "Black Craniamon Blocker": "Black Craniamon", "Black Zephagamon Blocker": "Black Zephagamon",
  "Purple Beelzemon / Millenniummon": "Purple Beelzemon-Millenniummon", "Purple Piedmon Control": "Purple Piedmon",
};
export const canon = (d) => ALIAS[d] || d;

// Short names players actually type. Search matches these as well as the full name.
const NICK = {
  "Green HerculesKabuterimon": "toolbox herc hercules herculeskabuterimon kabuterimon grankuwagamon granku gran digisorption",
  "Green Nidhoggmon": "nidhogg nidhoggmon niddhog digisorption",
  "Green RustTyrannomon": "rusty rust", "Black Zephagamon": "zeph zepha blocker", "Mega Zoo": "megazoo zoo ragna chaosmon valdur",
  "Black Craniamon": "crani blocker", "Security Control": "seccon sec con security control magnaangemon yellow red",
  "Rookie Rush": "rr rookie rush veemon blue green", "Kimeramon Rookie Rush": "rr rookie rush kimera",
  "Red Omnimon": "omni omega turbo", "Blue Omnimon": "omni omega metalgarurumon", "Red-Yellow ShineGreymon": "shine hybrid",
  "Yellow ShineGreymon": "shine", "Yellow WarGreymon": "wg war wargrey", "Yellow WarGreymon-ShineGreymon": "wg war shine hybrid",
  "Red RagnaLoardmon": "ragna", "Red BlitzGreymon": "blitz", "Red Rubeusdramon": "rubeus rubi", "Red Agunimon": "hybrid aldamon agu",
  "Red Gallantmon": "gallant dukemon", "Red WarGreymon-Omnimon": "wg war omni", "Blue Imperialdramon": "imperial impy paildramon",
  "Blue Yukinamon": "yuki", "Blue UlforceVeedramon": "ulforce v-tamer", "Blue MirageGaogamon": "mirage gao", "Yellow Seraphimon": "sera angels",
  "Yellow Kentaurosmon": "kentauros", "Yellow Varodurumon": "varo", "Green BanchoLeomon": "bancho leomon", "Green Ceresmon": "ceres",
  "Green Puppetmon": "puppet", "Green MegaGargomon": "megaga gargo", "Black WarGreymon-CresGarurumon": "cres reboot wg", "Black Diaboromon": "diabo",
  "D-Brigade Rush": "dbrigade brigade commandramon darkdramon black", "Black BlackWarGreymon": "bwg blackwar", "Black Blastmon": "blast",
  "Purple Anubismon-Mastemon": "anubis mastemon lucemon", "Purple MetalGarurumon": "mgg metalgaruru", "Promo Purple MetalGarurumon": "mgg metalgaruru promo melga", "Purple-Blue Plutomon": "pluto lilith lilithmon",
  "Purple Plutomon": "pluto", "Purple Beelzemon-Millenniummon": "beelze millennium lilith lilithmon", "Purple DanDevimon": "dandevi",
  "Purple Piedmon": "pied",
  "Red AncientGreymon": "ancient agreymon ancientwargreymon hybrid", "Blue AncientGarurumon": "ancient agaruru agarurumon hybrid",
  "Purple Lilithmon": "lilith lilithmon combo", "Promo Black BlackWarGreymon": "bwg blackwar promo", "Rookie Aggro": "rookie aggro elecmon purple", "Purple MaloMyotismon": "malo myotismon",
};
export const hay = (d) => (d + " " + (NICK[d] || "")).toLowerCase();

export const KNOWN = CATALOG.flatMap(([, ds]) => ds);
export const COLOR_OF = new Map(CATALOG.flatMap(([c, ds]) => ds.map((d) => [d, c])));

export const TIERS = ["Beginner", "Bronze", "Silver", "Gold", "Platinum", "Diamond"];
export const STEPS = ["I", "II", "III", "IV", "V"];
// Beginner and Bronze have 3 steps; Silver and up have 5; Master has none
export const stepsFor = (tier) => (tier === "Beginner" || tier === "Bronze" ? STEPS.slice(0, 3) : STEPS);
export const RANKS = [...TIERS.flatMap((r) => stepsFor(r).map((t) => r + " " + t)), "Master"];

// Every deck the picker offers: the list, then the player's own decks.
export function decksFlat(other) {
  return [
    ...CATALOG.flatMap(([c, ds]) => ds.map((d) => ({ d, c }))),
    ...other.map((d) => ({ d, c: "Your other decks" })),
  ];
}
export function matchWords(x, words) {
  const h = hay(x.d) + " " + x.c.toLowerCase();
  return words.every((w) => h.includes(w));
}
// Boss name without the colour words, for tight labels ("Purple-Blue Plutomon" -> "Plutomon")
export function bossName(d) {
  return d.replace(/^Promo\s+/, "").replace(/^(Red|Blue|Yellow|Green|Black|Purple|White)(-(Red|Blue|Yellow|Green|Black|Purple|White))*\s+/, "");
}

// The card colour a deck plays, for the pie. Two-colour decks (and the multicolour group) are "Multi".
const HUE_WORDS = ["Red", "Blue", "Yellow", "Green", "Black", "Purple"];
const MULTI = new Set(["Rookie Rush", "Security Control"]);
export function deckHue(d) {
  if (MULTI.has(d) || COLOR_OF.get(d) === "Multicolor") return "Multi";
  if (/^(Red|Blue|Yellow|Green|Black|Purple)-(Red|Blue|Yellow|Green|Black|Purple)\b/.test(d)) return "Multi";
  const c = COLOR_OF.get(d); if (HUE_WORDS.includes(c)) return c;
  const w = d.replace(/^Promo\s+/, "").split(/\s+/)[0];
  return HUE_WORDS.includes(w) ? w : null; // your own decks: only if the name starts with a colour
}
