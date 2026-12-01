// "Download winrate": draws a shareable image of a player's results on a canvas.
import { TAU, headImage, sector, sectorBox, cover, initials, sliceSlots } from "./pieGeo.js";
import { deckHue } from "./decks.js";

export const FORMATS = {
  portrait: { w: 1080, h: 1350, label: "Post (4:5)" },
  landscape: { w: 1600, h: 900, label: "Wide (16:9)" },
};
// light-mode slots of the validated palette (the pie sits on a white panel)
export const SHARE_COLORS = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2"];
export const SHARE_OTHER = "#b9c0d6";
// card colours for decks in the list (the image sits on white, so Black stays dark)
const HUE_HEX = { Red: "#e8383d", Blue: "#1f7ae0", Yellow: "#f2c200", Green: "#12a356", Black: "#1f1f26", Purple: "#8a4fd6", Multi: "#ffffff" };

// The card matches the site: warm charcoal in dark mode, off-white in light mode.
// The "Opponents faced" panel stays light in both, so Black decks and card art read clearly.
const THEMES = {
  dark: {
    bg0: "#26231f", bg1: "#141310", glow: "rgba(241,237,228,.09)", grid: "rgba(241,237,228,.035)",
    fg: "#f1ede4", soft: "#c9c2b4", softer: "#9a9283", tile: "rgba(241,237,228,.06)", tileLine: "rgba(241,237,228,.11)",
    markBg: "#f1ede4", markFg: "#1f1d1a", markLine: null, avatarBg: "#5f5950", avatarRing: "rgba(241,237,228,.7)",
    panel: "#f7f5f0",
  },
  light: {
    bg0: "#f6f3ec", bg1: "#e6e0d3", glow: "rgba(255,255,255,.7)", grid: "rgba(31,29,26,.035)",
    fg: "#1f1d1a", soft: "#5f5950", softer: "#7a7366", tile: "rgba(255,255,255,.55)", tileLine: "rgba(31,29,26,.10)",
    markBg: "#fbfaf7", markFg: "#1f1d1a", markLine: "#d6d0c4", avatarBg: "#5f5950", avatarRing: "rgba(31,29,26,.18)",
    panel: "#ffffff",
  },
};
let T = THEMES.dark;
const INK = "#1f1d1a", MUTE = "#6b645a", MULTI_LINE = "#d6d0c4";

const imgCache = new Map();
export function loadImg(url) {
  if (!url) return Promise.resolve(null);
  if (!imgCache.has(url)) {
    imgCache.set(url, new Promise((res) => {
      const im = new Image(); im.crossOrigin = "anonymous"; im.decoding = "async";
      im.onload = () => res(im); im.onerror = () => res(null); im.src = url;
    }));
  }
  return imgCache.get(url);
}
export async function fontsReady() {
  if (!document.fonts) return;
  await Promise.all([
    document.fonts.load('700 100px "Pixelify Sans"'), document.fonts.load('600 40px "Pixelify Sans"'),
    document.fonts.load('400 20px "Atkinson Hyperlegible"'), document.fonts.load('700 100px "Atkinson Hyperlegible"'),
  ]).catch(() => {});
}

const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
// "Chakra" = titles (pixel font), "Num" = numbers (readable bold), anything else = body text
const font = (ctx, weight, size, fam = "Inter") => {
  // the pixel font's "fi" ligature looks broken; "optimizeSpeed" turns ligatures off in canvas text
  if ("textRendering" in ctx) ctx.textRendering = fam === "Chakra" ? "optimizeSpeed" : "auto";
  ctx.font = fam === "Chakra" ? `${weight >= 650 ? 700 : 600} ${size}px "Pixelify Sans", "Atkinson Hyperlegible", sans-serif`
    : fam === "Num" ? `700 ${size}px "Atkinson Hyperlegible", system-ui, sans-serif`
    : `${weight >= 600 ? 700 : 400} ${size}px "Atkinson Hyperlegible", system-ui, sans-serif`;
};
function fitFont(ctx, text, weight, size, fam, maxW, min = 18) {
  let s = size; font(ctx, weight, s, fam);
  while (s > min && ctx.measureText(text).width > maxW) { s -= 2; font(ctx, weight, s, fam); }
  return s;
}
function wrap(ctx, text, maxW, maxLines = 2) {
  const tokens = text.split(/(?<=-)|\s+/).filter(Boolean), lines = [""];
  for (const t of tokens) {
    const cur = lines[lines.length - 1], j = cur && !cur.endsWith("-") ? " " : "";
    if (!cur || ctx.measureText(cur + j + t).width <= maxW) lines[lines.length - 1] = cur + j + t; else lines.push(t);
  }
  if (lines.length > maxLines) { lines[maxLines - 1] = lines.slice(maxLines - 1).join(" "); lines.length = maxLines; }
  let last = lines[lines.length - 1];
  if (ctx.measureText(last).width > maxW) { while (last.length > 1 && ctx.measureText(last + "…").width > maxW) last = last.slice(0, -1); lines[lines.length - 1] = last + "…"; }
  return lines;
}
function clip(ctx, text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text; while (t.length > 1 && ctx.measureText(t + "…").width > maxW) t = t.slice(0, -1);
  return t + "…";
}
const pct = (w, n) => (n ? (Math.round((w / n) * 1000) / 10).toString() + "%" : "–");

export function shareStats(list) {
  const n = list.length, w = list.filter((g) => g.result === "W").length;
  const g1 = list.filter((g) => g.order === "1st"), g2 = list.filter((g) => g.order === "2nd");
  const w1 = g1.filter((g) => g.result === "W").length, w2 = g2.filter((g) => g.result === "W").length;
  let best = 0, run = 0;
  for (const g of list.slice().reverse()) { run = g.result === "W" ? run + 1 : 0; best = Math.max(best, run); }
  const last = list.slice(0, 10), lw = last.filter((g) => g.result === "W").length;
  return { n, w, l: n - w, rate: pct(w, n), first: pct(w1, g1.length), n1: g1.length, w1, second: pct(w2, g2.length), n2: g2.length, w2, last: last.slice().reverse(), lw, best };
}

// Opponents faced, biggest first, with the player's record against each
export function shareSlices(list) {
  const m = new Map();
  for (const g of list) { const r = m.get(g.oppDeck) || { d: g.oppDeck, n: 0, w: 0 }; r.n++; if (g.result === "W") r.w++; m.set(g.oppDeck, r); }
  const ranked = [...m.values()].sort((a, b) => b.n - a.n || a.d.localeCompare(b.d));
  const slots = sliceSlots(ranked.map((_, i) => i));
  const out = ranked.map((r, i) => {
    const hue = deckHue(r.d), color = hue ? HUE_HEX[hue] : SHARE_COLORS[slots[i]];
    return { ...r, color, line: hue === "Multi" ? MUTE : color, multi: hue === "Multi" };
  });
  return { slices: out, decks: ranked.length };
}

export async function preloadShare(slices, avatar) {
  const urls = slices.map((s) => (s.other ? null : headImage(s.d, 0, 0, 100)?.href)).filter(Boolean);
  await Promise.all([fontsReady(), ...urls.map(loadImg), loadImg(avatar)]);
}

function background(ctx, W, H) {
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, T.bg0); g.addColorStop(1, T.bg1);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const r = ctx.createRadialGradient(W * 0.9, -H * 0.1, 0, W * 0.9, -H * 0.1, W * 0.9);
  r.addColorStop(0, T.glow); r.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = r; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = T.grid; ctx.lineWidth = 1.5;
  for (let x = 0; x < W; x += 36) { ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); ctx.stroke(); }
  for (let y = 0; y < H; y += 36) { ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); ctx.stroke(); }
}
// the same "A" tile as the site header
function mark(ctx, x, y, s) {
  ctx.fillStyle = T.markBg; ctx.beginPath(); ctx.roundRect(x, y, s, s, s * 0.22); ctx.fill();
  if (T.markLine) { ctx.strokeStyle = T.markLine; ctx.lineWidth = 2; ctx.stroke(); }
  font(ctx, 700, s * 0.62, "Chakra"); ctx.fillStyle = T.markFg; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("A", x + s / 2, y + s / 2 + s * 0.03);
}
function avatarCircle(ctx, img, name, x, y, d) {
  ctx.save(); ctx.beginPath(); ctx.arc(x + d / 2, y + d / 2, d / 2, 0, TAU); ctx.clip();
  if (img) ctx.drawImage(img, x, y, d, d);
  else { ctx.fillStyle = T.avatarBg; ctx.fillRect(x, y, d, d); font(ctx, 700, d * 0.42, "Chakra"); ctx.fillStyle = "#f1ede4"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText((name || "?").slice(0, 1).toUpperCase(), x + d / 2, y + d / 2 + 2); }
  ctx.restore();
  ctx.strokeStyle = T.avatarRing; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x + d / 2, y + d / 2, d / 2, 0, TAU); ctx.stroke();
}
function header(ctx, d, x, y, rightEdge) {
  mark(ctx, x, y, 52);
  font(ctx, 600, 28, "Chakra"); ctx.fillStyle = T.fg; ctx.textAlign = "left"; ctx.textBaseline = "middle";
  ctx.fillText("Alysion Match Tracker", x + 70, y + 27);
  if (d.showName && d.name) {
    const av = 56; font(ctx, 600, 26); const nameW = Math.min(ctx.measureText(d.name).width, 320);
    const ax = rightEdge - av; avatarCircle(ctx, d.avatarImg, d.name, ax, y - 2, av);
    ctx.textAlign = "right"; ctx.fillStyle = T.fg;
    let nm = d.name; while (ctx.measureText(nm).width > 320 && nm.length > 2) nm = nm.slice(0, -1);
    ctx.fillText(nm === d.name ? nm : nm + "…", ax - 16, y + 26);
    void nameW;
  }
}
function tile(ctx, x, y, w, h, value, label, rowTwo = false) {
  ctx.fillStyle = T.tile; ctx.beginPath(); ctx.roundRect(x, y, w, h, 24); ctx.fill();
  ctx.strokeStyle = T.tileLine; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = T.fg;
  // labels like "Going 1st, won 22 of 33" go on two lines when the tile is too narrow, instead of shrinking
  font(ctx, 500, 22); const parts = label.split(", ");
  const twoLines = parts.length === 2 && ctx.measureText(label).width > w - 40;
  fitFont(ctx, value, 700, 50, "Num", w - 48, 28); ctx.fillText(value, x + 24, y + h * (rowTwo ? 0.46 : 0.52));
  ctx.fillStyle = T.soft;
  if (twoLines) {
    const fs = Math.min(fitFont(ctx, parts[0], 500, 21, "Inter", w - 40, 15), fitFont(ctx, parts[1], 500, 21, "Inter", w - 40, 15));
    font(ctx, 500, fs); ctx.fillText(parts[0], x + 24, y + h * 0.70); ctx.fillText(parts[1][0].toUpperCase() + parts[1].slice(1), x + 24, y + h * 0.70 + fs * 1.2);
  } else { fitFont(ctx, label, 500, 22, "Inter", w - 40, 15); ctx.fillText(label, x + 24, y + h * (rowTwo ? 0.70 : 0.82)); }
}
// One slice of the pie, drawn centred on 0,0 (caller translates)
function drawSlice(ctx, s, R, rt, panel) {
  const p = new Path2D(sector(0, R, s.a0, s.a1));
  ctx.save(); ctx.clip(p);
  ctx.fillStyle = s.color; ctx.fill(p);
  const img = s.img && s.imgEl;
  if (img && !s.img.icon) ctx.drawImage(img, s.img.x, s.img.y, s.img.width, s.img.height);
  else if (img && s.img.icon) {
    // small icon: soft blurred copy fills the slice, the sharp head sits on top with feathered edges
    const t = document.createElement("canvas"); t.width = 20; t.height = 20;
    t.getContext("2d").drawImage(img, 0, 0, 20, 20);
    ctx.imageSmoothingQuality = "high"; ctx.globalAlpha = 0.9;
    ctx.drawImage(t, s.px - R * 1.2, s.py - R * 1.2, R * 2.4, R * 2.4); ctx.globalAlpha = 1;
    const k = 1.24, r = s.D * 0.62, o = document.createElement("canvas"); o.width = o.height = Math.ceil(r * 2);
    const oc = o.getContext("2d");
    oc.drawImage(img, s.img.x * 1 + (s.img.x - s.px) * (k - 1) - (s.px - r), s.img.y + (s.img.y - s.py) * (k - 1) - (s.py - r), s.img.width * k, s.img.height * k);
    oc.globalCompositeOperation = "destination-in";
    const g = oc.createRadialGradient(r, r, 0, r, r, r); g.addColorStop(0.62, "#000"); g.addColorStop(1, "rgba(0,0,0,0)");
    oc.fillStyle = g; oc.fillRect(0, 0, o.width, o.height);
    ctx.drawImage(o, s.px - r, s.py - r);
  } else if (!s.other && s.a1 - s.a0 > 0.5) {
    font(ctx, 700, Math.min(40, R * 0.2), "Chakra"); ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(initials(s.d), s.px, s.py);
  }
  const gr = ctx.createRadialGradient(0, 0, R * 0.55, 0, 0, R);
  gr.addColorStop(0, rgba(s.color, 0)); gr.addColorStop(1, rgba(s.color, 0.55));
  ctx.fillStyle = gr; ctx.fill(p);
  ctx.fillStyle = s.color; ctx.fill(new Path2D(sector(R - rt, R, s.a0, s.a1)));
  ctx.restore();
  if (s.multi) { ctx.strokeStyle = MULTI_LINE; ctx.lineWidth = 1.5; ctx.stroke(new Path2D(sector(R - rt, R + 0.5, s.a0, s.a1))); }
  ctx.strokeStyle = panel; ctx.lineWidth = 4; ctx.lineJoin = "round"; ctx.stroke(p);
}
function layoutSlices(slices, total, R, rt) {
  let a = -Math.PI / 2;
  return slices.map((s, i) => {
    const f = s.n / total, a0 = a, a1 = a + f * TAU; a = a1;
    const mid = (a0 + a1) / 2, th = a1 - a0;
    let dc, D;
    if (th >= TAU - 1e-6) { dc = 0; D = R * 1.45; }
    else {
      dc = R * (th >= Math.PI ? 0.34 : 0.6 - 0.14 * (th / Math.PI));
      const ri = Math.min(dc * Math.sin(Math.min(th / 2, Math.PI / 2)), R - rt - dc);
      D = Math.max(R * 0.5, Math.min(R * 1.15, ri * 2.4));
    }
    const px = dc * Math.cos(mid), py = dc * Math.sin(mid);
    const img = s.other ? null : cover(headImage(s.d, px, py, D), px, py, sectorBox(R, a0, a1));
    return { ...s, i, a0, a1, mid, px, py, D, img, imgEl: null };
  });
}
async function attachImages(sl) {
  for (const s of sl) if (s.img) s.imgEl = await loadImg(s.img.href);
}
const shareOf = (s, total) => `${Math.round((s.n / total) * 1000) / 10}%`;
// the line under each deck: how often you faced it, plus your record against it when the player turns that on
let SHOW_REC = false;
const subOf = (s, total) => (SHOW_REC ? `${shareOf(s, total)}, ${s.w}W ${s.n - s.w}L` : shareOf(s, total));

// Pie with leader-line labels on both sides (portrait)
async function pieWithLabels(ctx, slices, total, box) {
  const { x, y, w, h } = box, rt = 9, labelW = 232, gap = 22;
  const R = Math.min((w - 2 * (labelW + gap + 12)) / 2, (h - 20) / 2);
  const cx = x + w / 2, cy = y + h / 2;
  const sl = layoutSlices(slices, total, R, rt); await attachImages(sl);
  ctx.save(); ctx.translate(cx, cy);
  for (const s of sl) drawSlice(ctx, s, R, rt, T.panel);
  font(ctx, 600, 23);
  const labels = sl.map((s) => {
    const right = Math.cos(s.mid) >= 0, lines = s.other ? [s.d] : wrap(ctx, s.d, labelW, 2);
    return { s, right, lines, hh: lines.length * 27 + 26, y: (R + 16) * Math.sin(s.mid) };
  });
  for (const side of [true, false]) {
    const L = labels.filter((l) => l.right === side).sort((p, q) => p.y - q.y);
    for (let k = 1; k < L.length; k++) { const min = L[k - 1].y + L[k - 1].hh / 2 + L[k].hh / 2 + 10; if (L[k].y < min) L[k].y = min; }
    const lim = h / 2 - 4;
    for (let k = L.length - 1; k >= 0; k--) { const max = k === L.length - 1 ? lim - L[k].hh / 2 : L[k + 1].y - L[k + 1].hh / 2 - L[k].hh / 2 - 10; if (L[k].y > max) L[k].y = max; }
    if (L.length && L[0].y - L[0].hh / 2 < -lim) { let yy = -lim; for (const l of L) { l.y = Math.max(l.y, yy + l.hh / 2); yy = l.y + l.hh / 2 + 10; } }
  }
  for (const l of labels) {
    const s = l.s, dir = l.right ? 1 : -1, ax = (R + 4) * Math.cos(s.mid), ay = (R + 4) * Math.sin(s.mid), ex = (R + 18) * Math.cos(s.mid), lx = dir * (R + gap);
    ctx.strokeStyle = s.line || s.color; ctx.lineWidth = 2.5; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ex, l.y); ctx.lineTo(lx, l.y); ctx.stroke();
    ctx.fillStyle = s.line || s.color; ctx.beginPath(); ctx.arc(ax, ay, 5, 0, TAU); ctx.fill();
    ctx.textAlign = l.right ? "left" : "right"; ctx.textBaseline = "alphabetic";
    let ty = l.y - l.hh / 2 + 21;
    font(ctx, 600, 23); ctx.fillStyle = INK;
    for (const t of l.lines) { ctx.fillText(t, lx + dir * 10, ty); ty += 27; }
    font(ctx, 500, 20); ctx.fillStyle = MUTE; ctx.fillText(subOf(s, total), lx + dir * 10, ty - 2);
  }
  ctx.restore();
}
// Pie on top, legend grid underneath (landscape)
async function pieWithLegend(ctx, slices, total, box) {
  const { x, y, w, h } = box, rt = 9, rows = Math.ceil(slices.length / 2), legendH = rows * 62;
  const R = Math.min(w / 2 - 20, (h - legendH - 30) / 2);
  const cx = x + w / 2, cy = y + R + 4;
  const sl = layoutSlices(slices, total, R, rt); await attachImages(sl);
  ctx.save(); ctx.translate(cx, cy); for (const s of sl) drawSlice(ctx, s, R, rt, T.panel); ctx.restore();
  const colW = (w - 20) / 2; let ly = cy + R + 34;
  sl.forEach((s, k) => {
    const lx = x + (k % 2) * (colW + 20), yy = ly + Math.floor(k / 2) * 62;
    const d = 46;
    ctx.save(); ctx.beginPath(); ctx.arc(lx + d / 2, yy + d / 2, d / 2, 0, TAU); ctx.clip();
    ctx.fillStyle = s.color; ctx.fillRect(lx, yy, d, d);
    const im = s.other ? null : headImage(s.d, lx + d / 2, yy + d / 2, d * 1.05);
    if (im && s.imgEl) ctx.drawImage(s.imgEl, im.x, im.y, im.width, im.height);
    ctx.restore(); ctx.strokeStyle = s.color; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(lx + d / 2, yy + d / 2, d / 2 - 2, 0, TAU); ctx.stroke();
    if (s.multi) { ctx.strokeStyle = MULTI_LINE; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(lx + d / 2, yy + d / 2, d / 2, 0, TAU); ctx.stroke(); }
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    font(ctx, 600, 21); ctx.fillStyle = INK; const nm = clip(ctx, s.d, colW - d - 16); ctx.fillText(nm, lx + d + 14, yy + 20);
    font(ctx, 500, 18); ctx.fillStyle = MUTE; ctx.fillText(subOf(s, total), lx + d + 14, yy + 44);
  });
}

// Many decks: pie on one side, a list of every deck on the other
async function pieWithList(ctx, slices, total, box, under = false) {
  const { x, y, w, h } = box, rt = 9, n = slices.length;
  // beside: one list column next to the pie; under: two list columns below the pie
  const cols = under ? 2 : 1, rows = Math.ceil(n / cols);
  const rowH = under ? Math.min(40, (h * 0.5) / rows) : Math.min(46, (h - 4) / n), d = Math.min(32, rowH - 8);
  const listW = under ? (w - 24) / 2 : Math.min(360, w * 0.48);
  const R = under ? Math.min(w / 2 - 10, (h - rows * rowH - 24) / 2) : Math.min((w - listW - 36) / 2, h / 2 - 6);
  const cx = under ? x + w / 2 : x + R + 4, cy = under ? y + R : y + h / 2;
  const sl = layoutSlices(slices, total, R, rt); await attachImages(sl);
  ctx.save(); ctx.translate(cx, cy); for (const s of sl) drawSlice(ctx, s, R, rt, T.panel); ctx.restore();
  const ly0 = under ? y + 2 * R + 24 : y + (h - rowH * n) / 2;
  const fs = Math.max(15, Math.min(21, rowH * 0.48));
  sl.forEach((s, k) => {
    const lx = under ? x + (k % 2) * (listW + 24) : x + w - listW;
    const yy = ly0 + (under ? Math.floor(k / 2) : k) * rowH, ay = yy + (rowH - d) / 2;
    ctx.save(); ctx.beginPath(); ctx.arc(lx + d / 2, ay + d / 2, d / 2, 0, TAU); ctx.clip();
    ctx.fillStyle = s.color; ctx.fillRect(lx, ay, d, d);
    const im = headImage(s.d, lx + d / 2, ay + d / 2, d * 1.05);
    if (im && s.imgEl) ctx.drawImage(s.imgEl, im.x, im.y, im.width, im.height);
    ctx.restore(); ctx.strokeStyle = s.color; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(lx + d / 2, ay + d / 2, d / 2 - 1.5, 0, TAU); ctx.stroke();
    if (s.multi) { ctx.strokeStyle = MULTI_LINE; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(lx + d / 2, ay + d / 2, d / 2, 0, TAU); ctx.stroke(); }
    ctx.textBaseline = "middle"; font(ctx, 500, fs); // long lists are tight: with records on, the record takes the place of the percentage so deck names keep their room
    const p = SHOW_REC ? `${s.w}W ${s.n - s.w}L` : shareOf(s, total); const pw = ctx.measureText(p).width;
    ctx.textAlign = "right"; ctx.fillStyle = MUTE; ctx.fillText(p, lx + listW, yy + rowH / 2);
    ctx.textAlign = "left"; font(ctx, 600, fs); ctx.fillStyle = INK; ctx.fillText(clip(ctx, s.d, listW - d - 26 - pw), lx + d + 12, yy + rowH / 2);
  });
}

/** Draw the card. d: { format, name, avatarImg, showName, showStreak, subject, context, list, slices, decks } */
export async function drawShareCard(canvas, d) {
  const F = FORMATS[d.format], W = F.w, H = F.h;
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  const st = shareStats(d.list);
  T = THEMES[d.theme] || THEMES.dark; SHOW_REC = !!d.showRecord;
  background(ctx, W, H);
  const P = d.format === "portrait" ? 72 : 64;
  const colW = d.format === "portrait" ? W - 2 * P : 700;
  header(ctx, d, P, P, d.format === "portrait" ? W - P : P + colW);

  // what this card is about
  // landscape has spare height on the left, so the block sits lower and centred
  let y = P + 118 + (d.format === "landscape" ? (d.showStreak ? 10 : 70) : 0);
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = T.fg;
  fitFont(ctx, d.subject, 700, 50, "Chakra", colW, 30); ctx.fillText(d.subject, P, y);
  y += 44; font(ctx, 500, 26); ctx.fillStyle = T.soft; ctx.fillText(d.context, P, y);

  // the headline number
  y += 200;
  ctx.fillStyle = T.fg; font(ctx, 700, d.format === "portrait" ? 196 : 156, "Num"); ctx.fillText(st.rate, P - 8, y);
  const rw = ctx.measureText(st.rate).width;
  // beside the big number: "win rate", then the record as 13W 3L (letters smaller and softer than the numbers)
  const bx = P + rw + 22, bw = (d.format === "portrait" ? W - P : P + colW) - bx, por = d.format === "portrait";
  font(ctx, 700, 30); ctx.fillStyle = T.fg; ctx.fillText("win rate", bx, y - (por ? 96 : 80));
  const parts = [[String(st.w), "W"], [String(st.l), "L"]];
  let big = por ? 68 : 56;
  const measure = (b) => { let wsum = 0; parts.forEach(([n, l], k) => { font(ctx, 700, b, "Num"); wsum += ctx.measureText(n).width; font(ctx, 700, b * 0.6, "Num"); wsum += ctx.measureText(l).width + 4 + (k ? 0 : b * 0.42); }); return wsum; };
  while (big > 34 && measure(big) > bw) big -= 2;
  let rx = bx;
  parts.forEach(([n, l], k) => {
    font(ctx, 700, big, "Num"); ctx.fillStyle = T.fg; ctx.fillText(n, rx, y - 6); rx += ctx.measureText(n).width + 4;
    font(ctx, 700, big * 0.6, "Num"); ctx.fillStyle = T.soft; ctx.fillText(l, rx, y - 6); rx += ctx.measureText(l).width + (k ? 0 : big * 0.42);
  });

  // same as the site: last 10 games (once there are more than 10), going 1st, going 2nd, and best win streak if they want it
  y += 46;
  const won = (k, m) => `won ${k} of ${m}`;
  const tiles = [];
  if (st.n > 10) tiles.push([`${st.lw}–${st.last.length - st.lw}`, "Last 10 games"]);
  tiles.push([st.first, st.n1 ? `Going 1st, ${won(st.w1, st.n1)}` : "Going 1st"], [st.second, st.n2 ? `Going 2nd, ${won(st.w2, st.n2)}` : "Going 2nd"]);
  if (d.showStreak) tiles.push([`${st.best} win${st.best === 1 ? "" : "s"}`, "Best win streak"]);
  // wide images with four tiles use a 2x2 grid so labels never squeeze
  const cols = d.format === "landscape" && tiles.length === 4 ? 2 : tiles.length;
  const gapT = 20, tw = (colW - gapT * (cols - 1)) / cols, th = cols === 2 ? 108 : 124;
  // if any label in the row wraps, line every tile up the same way
  font(ctx, 500, 22); const rowTwo = tiles.some(([, l]) => l.includes(", ") && ctx.measureText(l).width > tw - 40);
  tiles.forEach(([v, l], k) => tile(ctx, P + (k % cols) * (tw + gapT), y + Math.floor(k / cols) * (th + 16), tw, th, v, l, rowTwo));
  y += th + (tiles.length > cols ? th + 16 : 0);

  // opponents faced
  if (d.format === "portrait") {
    const py = y + 44, ph = H - py - 92;
    ctx.fillStyle = T.panel; ctx.beginPath(); ctx.roundRect(P, py, colW, ph, 32); ctx.fill();
    if (d.theme === "light") { ctx.strokeStyle = T.tileLine; ctx.lineWidth = 1.5; ctx.stroke(); }
    font(ctx, 700, 30, "Chakra"); ctx.fillStyle = INK; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.fillText("Opponents faced", P + 32, py + 52);
    font(ctx, 500, 22); ctx.fillStyle = MUTE; ctx.textAlign = "right";
    ctx.fillText(`${d.decks} deck${d.decks === 1 ? "" : "s"}`, P + colW - 32, py + 50);
    const inner = { x: P + 12, y: py + 74, w: colW - 24, h: ph - 92 };
    if (d.slices.length > 8) await pieWithList(ctx, d.slices, st.n, { ...inner, x: P + 32, w: colW - 64 });
    else await pieWithLabels(ctx, d.slices, st.n, inner);
  } else {
    const px = P + colW + 56, pw = W - px - P, py = P, ph = H - 2 * P;
    ctx.fillStyle = T.panel; ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 32); ctx.fill();
    if (d.theme === "light") { ctx.strokeStyle = T.tileLine; ctx.lineWidth = 1.5; ctx.stroke(); }
    font(ctx, 700, 30, "Chakra"); ctx.fillStyle = INK; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.fillText("Opponents faced", px + 32, py + 52);
    font(ctx, 500, 22); ctx.fillStyle = MUTE; ctx.textAlign = "right"; ctx.fillText(`${d.decks} deck${d.decks === 1 ? "" : "s"}`, px + pw - 32, py + 50);
    const inner = { x: px + 32, y: py + 80, w: pw - 64, h: ph - 104 };
    if (d.slices.length > 8) await pieWithList(ctx, d.slices, st.n, inner, true);
    else await pieWithLegend(ctx, d.slices, st.n, inner);
  }

  // footer
  font(ctx, 500, 22); ctx.fillStyle = T.softer; ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left"; ctx.fillText("Card art © Bandai, fan project", P, H - P + 22);
  ctx.textAlign = d.format === "portrait" ? "right" : "left";
  const date = new Date().toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  if (d.format === "portrait") ctx.fillText(date, W - P, H - P + 22);
  else { ctx.textAlign = "right"; ctx.fillText(date, W - P, H - P + 22); }
  return canvas;
}
