import { ART, artUrl, CARD_RATIO } from "../data/art.js";
import { bossName } from "./decks.js";

export const TAU = Math.PI * 2;
export const initials = (d) => bossName(d).replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase();

// Head crop of a deck's boss card, placed so the head sits centred on (px, py) at diameter D.
export function headImage(deck, px, py, D) {
  const a = ART[deck]; if (!a) return null;
  const [src, fx, fy, s, ratio = CARD_RATIO, full = false] = a;
  const iw = D / s, ih = iw / ratio;
  return { href: artUrl(src), x: px - fx * iw, y: py - fy * ih, width: iw, height: ih, icon: src.startsWith("/") && !full };
}

// Bounding box of a pie slice
export function sectorBox(R, a0, a1) {
  if (a1 - a0 >= TAU - 1e-6) return [-R, -R, R, R];
  const xs = [0, R * Math.cos(a0), R * Math.cos(a1)], ys = [0, R * Math.sin(a0), R * Math.sin(a1)];
  for (let k = Math.ceil(a0 / (Math.PI / 2)); k * (Math.PI / 2) < a1; k++) { const a = k * (Math.PI / 2); xs.push(R * Math.cos(a)); ys.push(R * Math.sin(a)); }
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
// Grow the image around the head point until it covers the whole slice, so no gaps show
export function cover(img, px, py, [x0, y0, x1, y1]) {
  if (!img || img.icon) return img;
  const pad = 2;
  const k = Math.max(1,
    (px - x0 + pad) / (px - img.x), (x1 + pad - px) / (img.x + img.width - px),
    (py - y0 + pad) / (py - img.y), (y1 + pad - py) / (img.y + img.height - py));
  if (k === 1) return img;
  return { ...img, x: px - (px - img.x) * k, y: py - (py - img.y) * k, width: img.width * k, height: img.height * k };
}


// SVG path for a pie slice (or ring segment) centred on 0,0. Also works with canvas Path2D.
export const sector = (r0, r1, a0, a1) => {
  if (a1 - a0 >= TAU - 1e-6) {
    return `M${r1} 0A${r1} ${r1} 0 1 1 ${-r1} 0A${r1} ${r1} 0 1 1 ${r1} 0Z` + (r0 > 0 ? `M${r0} 0A${r0} ${r0} 0 1 0 ${-r0} 0A${r0} ${r0} 0 1 0 ${r0} 0Z` : "");
  }
  const big = a1 - a0 > Math.PI ? 1 : 0;
  const p = (r, a) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  return r0 > 0
    ? `M${p(r1, a0)}A${r1} ${r1} 0 ${big} 1 ${p(r1, a1)}L${p(r0, a1)}A${r0} ${r0} 0 ${big} 0 ${p(r0, a0)}Z`
    : `M0 0L${p(r1, a0)}A${r1} ${r1} 0 ${big} 1 ${p(r1, a1)}Z`;
};

// Colour slot (0-6) for each slice in pie order. A deck keeps its preferred slot when it can;
// the rest take the next slot that differs from both neighbours (the pie wraps around).
export function sliceSlots(preferred) {
  const n = preferred.length, out = new Array(n).fill(-1), used = new Set();
  preferred.forEach((p, i) => { if (p != null && p < 7 && !used.has(p) && n <= 7) { out[i] = p; used.add(p); } });
  let next = 0;
  for (let i = 0; i < n; i++) {
    if (out[i] >= 0) continue;
    const bad = new Set([out[(i - 1 + n) % n], out[(i + 1) % n], n > 1 && i === n - 1 ? out[0] : -1]);
    let k = next, tries = 0;
    while ((bad.has(k) || (n <= 7 && used.has(k))) && tries++ < 14) k = (k + 1) % 7;
    out[i] = k; used.add(k); next = (k + 1) % 7;
  }
  return out;
}
