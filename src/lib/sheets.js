// Spreadsheet download (.xlsx written in the browser) and import (.xlsx or the old CSV).
import { canon } from "./decks.js";

const enc = new TextEncoder();
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

// Stored (uncompressed) zip
function zip(files) {
  const parts = [], cen = []; let off = 0;
  for (const [name, str] of files) {
    const nb = enc.encode(name), data = enc.encode(str), crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(12, 0x21, true);
    h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nb.length, true);
    parts.push(new Uint8Array(h.buffer), nb, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(14, 0x21, true);
    c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nb.length, true); c.setUint32(42, off, true);
    cen.push(new Uint8Array(c.buffer), nb); off += 30 + nb.length + data.length;
  }
  const cs = cen.reduce((s, x) => s + x.length, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
  const all = [...parts, ...cen, new Uint8Array(e.buffer)], out = new Uint8Array(all.reduce((s, x) => s + x.length, 0));
  let p = 0; for (const x of all) { out.set(x, p); p += x.length; }
  return out;
}
const xe = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
const colName = (i) => { let s = ""; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = (i - 1 - m) / 26; } return s; };

// style ids: 0 normal, 1 header bold, 2 date, 3 time, 4 percent
function sheetXml(rows, widths) {
  const body = rows.map((r, ri) => `<row r="${ri + 1}">` + r.map((v, ci) => {
    const ref = colName(ci) + (ri + 1);
    if (v == null || v === "") return "";
    if (typeof v === "object") return v.n == null ? "" : `<c r="${ref}" s="${v.s}"><v>${v.n}</v></c>`;
    if (typeof v === "number") return `<c r="${ref}"${ri === 0 ? ' s="1"' : ""}><v>${v}</v></c>`;
    return `<c r="${ref}" t="inlineStr"${ri === 0 ? ' s="1"' : ""}><is><t xml:space="preserve">${xe(v)}</t></is></c>`;
  }).join("") + "</row>").join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${body}</sheetData>${rows.length > 1 ? `<autoFilter ref="A1:${colName(rows[0].length - 1)}${rows.length}"/>` : ""}</worksheet>`;
}
function workbook(sheets) {
  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const files = [
    ["[Content_Types].xml", `${X}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((s, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`],
    ["_rels/.rels", `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `${X}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${xe(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", `${X}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="yyyy-mm-dd"/><numFmt numFmtId="165" formatCode="hh:mm"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="9" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s.rows, s.widths)]),
  ];
  return zip(files);
}

const xSerial = (ms) => { const d = new Date(ms); return (ms - d.getTimezoneOffset() * 60000) / 86400000 + 25569; };
export function buildWorkbook(games, seasonOf) {
  const gs = games.slice().sort((a, b) => b.t - a.t);
  const G = [["Date", "Time", "Your deck", "Opponent deck", "Result", "Turn order", "Rank", "Season", "Notes"], ...gs.map((g) => {
    const v = xSerial(g.t);
    return [{ n: Math.floor(v), s: 2 }, { n: +(v - Math.floor(v)).toFixed(6), s: 3 }, g.myDeck, g.oppDeck, g.result === "W" ? "Win" : "Loss", g.order, g.rank, seasonOf(g.t), g.note || ""];
  })];
  const agg = (key) => {
    const m = new Map();
    for (const g of gs) {
      const k = g[key], r = m.get(k) || { d: k, n: 0, w: 0, n1: 0, w1: 0, n2: 0, w2: 0 };
      r.n++; if (g.result === "W") r.w++;
      if (g.order === "1st") { r.n1++; if (g.result === "W") r.w1++; } else { r.n2++; if (g.result === "W") r.w2++; }
      m.set(k, r);
    }
    return [...m.values()].sort((a, b) => b.n - a.n || a.d.localeCompare(b.d));
  };
  const P = (w, n) => (n ? { n: +(w / n).toFixed(4), s: 4 } : "");
  const row = (r) => [r.d, r.n, r.w, r.n - r.w, P(r.w, r.n), P(r.w1, r.n1), P(r.w2, r.n2)];
  const head = ["Games", "Wins", "Losses", "Win %", "Win % going 1st", "Win % going 2nd"];
  return workbook([
    { name: "Games", rows: G, widths: [12, 8, 32, 32, 8, 11, 13, 8, 60] },
    { name: "Matchups", rows: [["Opponent deck", ...head], ...agg("oppDeck").map(row)], widths: [32, 8, 8, 8, 8, 16, 16] },
    { name: "My decks", rows: [["Your deck", ...head], ...agg("myDeck").map(row)], widths: [32, 8, 8, 8, 8, 16, 16] },
  ]);
}

// ---------- import ----------
async function unzip(buf) {
  const u = new Uint8Array(buf), dv = new DataView(buf);
  let e = u.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error("not a zip");
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const out = {};
  for (let i = 0; i < n; i++) {
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
    const name = new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
    const lnl = dv.getUint16(lo + 26, true), lxl = dv.getUint16(lo + 28, true);
    out[name] = { method, data: u.subarray(lo + 30 + lnl + lxl, lo + 30 + lnl + lxl + csize) };
  }
  const read = async (name) => {
    const f = out[name]; if (!f) return null;
    if (f.method === 0) return new TextDecoder().decode(f.data);
    const ds = new Blob([f.data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return await new Response(ds).text();
  };
  return { read };
}
const colIdx = (ref) => { let n = 0; for (const ch of ref.replace(/[0-9]/g, "")) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
export async function readXlsx(buf) {
  const z = await unzip(buf), P = new DOMParser();
  const ss = []; const sst = await z.read("xl/sharedStrings.xml");
  if (sst) for (const si of P.parseFromString(sst, "application/xml").getElementsByTagName("si")) ss.push([...si.getElementsByTagName("t")].map((t) => t.textContent).join(""));
  // the sheet named Games, else the first sheet
  let target = "xl/worksheets/sheet1.xml";
  const wb = await z.read("xl/workbook.xml"), rels = await z.read("xl/_rels/workbook.xml.rels");
  if (wb && rels) {
    const W = P.parseFromString(wb, "application/xml"), R = P.parseFromString(rels, "application/xml");
    const sh = [...W.getElementsByTagName("sheet")]; const pick = sh.find((x) => /games/i.test(x.getAttribute("name"))) || sh[0];
    if (pick) {
      const rid = pick.getAttribute("r:id") || pick.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
      const rel = [...R.getElementsByTagName("Relationship")].find((r) => r.getAttribute("Id") === rid);
      if (rel) { const t = rel.getAttribute("Target"); target = t.startsWith("/") ? t.slice(1) : "xl/" + t.replace(/^\.\//, ""); }
    }
  }
  const xml = await z.read(target); if (!xml) throw new Error("no sheet");
  const rows = [];
  for (const r of P.parseFromString(xml, "application/xml").getElementsByTagName("row")) {
    const row = [];
    for (const c of r.getElementsByTagName("c")) {
      const t = c.getAttribute("t"), i = colIdx(c.getAttribute("r") || "A"); let v;
      if (t === "s") v = ss[+c.getElementsByTagName("v")[0]?.textContent] ?? "";
      else if (t === "inlineStr") v = [...c.getElementsByTagName("t")].map((x) => x.textContent).join("");
      else { const vv = c.getElementsByTagName("v")[0]; v = vv ? (t === "str" || t === "b" ? vv.textContent : Number(vv.textContent)) : ""; }
      row[i] = v;
    }
    rows.push(row);
  }
  return rows;
}
export function readCsv(text) {
  const rows = []; let row = [], f = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
    else if (ch === '"') q = true;
    else if (ch === ",") { row.push(f); f = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(f); rows.push(row); row = []; f = ""; }
    else f += ch;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows.filter((r) => r.some((x) => String(x).trim()));
}
const serialToMs = (v) => { const naive = Math.round((v - 25569) * 86400000); return naive + new Date(naive).getTimezoneOffset() * 60000; };
export function parseRows(rows) {
  const h = (rows[0] || []).map((x) => String(x ?? "").trim().toLowerCase()); const ix = (k) => h.findIndex((x) => x === k);
  const c = { date: ix("date"), time: ix("time"), my: ix("your deck"), opp: ix("opponent deck"), res: ix("result"), ord: ix("turn order"), rank: ix("rank"), season: ix("season"), note: h.findIndex((x) => x === "notes" || x === "note") };
  if (c.date < 0 || c.my < 0 || c.opp < 0 || c.res < 0) throw new Error("Couldn't find the Date, Your deck, Opponent deck and Result columns.");
  const clean = (v) => canon(String(v ?? "").trim().replace(/\s+/g, " ").slice(0, 60));
  const out = [];
  rows.slice(1).forEach((r, k) => {
    const my = clean(r[c.my]), opp = clean(r[c.opp]);
    const rs = String(r[c.res] ?? "").trim().toLowerCase(); const result = rs.startsWith("w") ? "W" : rs.startsWith("l") ? "L" : null;
    if (!my || !opp || !result) return;
    let t = null; const d = r[c.date], tm = c.time >= 0 ? r[c.time] : "";
    if (typeof d === "number") { let v = d; if (typeof tm === "number") v = Math.floor(d) + (tm % 1); t = serialToMs(v); }
    else {
      const m = String(d ?? "").trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (m) {
        let hh = 12, mm = 0, sec = 0;
        if (typeof tm === "number") { const s2 = Math.round((tm % 1) * 86400); hh = Math.floor(s2 / 3600); mm = Math.floor(s2 / 60) % 60; sec = s2 % 60; }
        else { const tt = String(tm || "").match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/); if (tt) { hh = +tt[1]; mm = +tt[2]; sec = +(tt[3] || 0); } else sec = -k; }
        t = new Date(+m[1], +m[2] - 1, +m[3], hh, mm, 0).getTime() + sec * 1000;
      }
    }
    if (!t || !isFinite(t)) return;
    const ord = String(c.ord >= 0 ? r[c.ord] : "").trim().startsWith("2") ? "2nd" : "1st";
    out.push({ myDeck: my, oppDeck: opp, result, order: ord, rank: String(c.rank >= 0 ? r[c.rank] ?? "" : "").trim().slice(0, 40), t, season: c.season >= 0 ? Number(r[c.season]) || 1 : 1, note: c.note >= 0 ? String(r[c.note] ?? "").trim().slice(0, 500) : "" });
  });
  return out;
}
