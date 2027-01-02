/* MarketPulse Pro — NSE index options EOD signals (pure, shared).
 *
 * Source: NSE's official F&O bhavcopy (UDiFF) end-of-day archive file,
 * the same official-archive route the Worker already uses for the equity
 * bhavcopy (nsearchives.nseindia.com). This is END-OF-DAY data from the
 * previous session — there is no legal free live NSE option chain, and
 * scraping NSE's live chain endpoints breaks their terms, so we never do
 * that. Live chain data would need the user's own broker API account
 * (e.g. Upstox/Fyers with a daily token); until then every number here is
 * labelled EOD / previous session.
 *
 * Pure functions only (parse + derive); the fetch helper takes an injected
 * fetch implementation so tests never touch the network. No IV/greeks:
 * the EOD file carries no implied volatility, so we omit it rather than
 * inventing a model price. */

export const OPTIONS_SYMBOLS = ["NIFTY", "BANKNIFTY"];

const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };

/* Parse UDiFF dates: 2027-01-01, 01-Jan-2027, 01/01/2027 -> "2027-01-01". */
export function normDate(v) {
  const s = String(v || "").trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return m[1] + "-" + m[2] + "-" + m[3];
  m = s.match(/^(\d{1,2})[- ]([A-Za-z]{3})[- ](\d{4})/);
  if (m && MONTHS[m[2].toLowerCase()] != null) {
    return m[3] + "-" + String(MONTHS[m[2].toLowerCase()] + 1).padStart(2, "0") + "-" + String(+m[1]).padStart(2, "0");
  }
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return m[3] + "-" + String(+m[2]).padStart(2, "0") + "-" + String(+m[1]).padStart(2, "0");
  return null;
}

function daysBetween(aIso, bIso) {
  const a = Date.parse(aIso + "T00:00:00Z"), b = Date.parse(bIso + "T00:00:00Z");
  if (!isFinite(a) || !isFinite(b)) return null;
  return Math.round((b - a) / 86400000);
}

function splitCsvLine(line) {
  const out = [];
  let cur = "", quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; } else quoted = false;
      } else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

const num = (v) => {
  const n = Number(String(v == null ? "" : v).replace(/,/g, "").trim());
  return isFinite(n) ? n : null;
};

/* Parse the UDiFF F&O bhavcopy CSV text, keeping only one underlying.
 * Returns { symbol, tradeDate, spot, rows, future } where rows are the
 * CE/PE contracts (all expiries) and future is the nearest index future
 * (used only for the price-direction half of the buildup label). */
export function parseFoBhavcopy(csvText, symbol) {
  const want = String(symbol || "").trim().toUpperCase();
  if (!OPTIONS_SYMBOLS.includes(want)) throw new Error("unsupported options symbol");
  const text = String(csvText || "");
  const nl = text.indexOf("\n");
  if (nl < 0) throw new Error("empty bhavcopy");
  const header = splitCsvLine(text.slice(0, nl).replace(/\r$/, "")).map((h) => h.trim());
  const col = {};
  header.forEach((h, i) => { col[h] = i; });
  for (const need of ["TckrSymb", "XpryDt", "StrkPric", "OptnTp", "OpnIntrst"]) {
    if (col[need] == null) throw new Error("bhavcopy missing column " + need);
  }
  const rows = [];
  let tradeDate = null, future = null;
  const spotVotes = new Map();
  for (const rawLine of text.slice(nl + 1).split("\n")) {
    const line = rawLine.replace(/\r$/, "");
    if (!line || line.indexOf(want) < 0) continue; // cheap pre-filter, exact check below
    const c = splitCsvLine(line);
    if (String(c[col.TckrSymb] || "").trim().toUpperCase() !== want) continue;
    const expiry = normDate(c[col.XpryDt]);
    if (!expiry) continue;
    if (!tradeDate && col.TradDt != null) tradeDate = normDate(c[col.TradDt]);
    const underlying = col.UndrlygPric != null ? num(c[col.UndrlygPric]) : null;
    if (underlying > 0) spotVotes.set(underlying, (spotVotes.get(underlying) || 0) + 1);
    const type = String(c[col.OptnTp] || "").trim().toUpperCase();
    const base = {
      expiry,
      close: col.ClsPric != null ? num(c[col.ClsPric]) : null,
      prevClose: col.PrvsClsgPric != null ? num(c[col.PrvsClsgPric]) : null,
      oi: num(c[col.OpnIntrst]) || 0,
      doi: col.ChngInOpnIntrst != null ? (num(c[col.ChngInOpnIntrst]) || 0) : 0,
      vol: col.TtlTradgVol != null ? (num(c[col.TtlTradgVol]) || 0) : 0,
      underlying
    };
    if (type === "CE" || type === "PE") {
      const strike = num(c[col.StrkPric]);
      if (!(strike > 0)) continue;
      rows.push(Object.assign({ strike, type }, base));
    } else {
      // Index future row (no option type): keep the nearest expiry only.
      const instr = col.FinInstrmTp != null ? String(c[col.FinInstrmTp] || "").trim().toUpperCase() : "";
      if ((instr === "IDF" || instr === "") && (!future || expiry < future.expiry)) {
        future = Object.assign({ strike: null, type: "FUT" }, base);
      }
    }
  }
  if (!rows.length) throw new Error("no " + want + " option rows in bhavcopy");
  let spot = null, bestVotes = -1;
  for (const [price, votes] of spotVotes) if (votes > bestVotes) { spot = price; bestVotes = votes; }
  return { symbol: want, tradeDate, spot, rows, future };
}

/* Participant-wise OI (official NSE EOD CSV, all indices pooled — it does
 * not split Nifty from BankNifty, and we label it that way). Returns net
 * long-minus-short contracts per participant group, or null. */
export function parseParticipantOi(csvText) {
  const lines = String(csvText || "").split("\n").map((l) => l.replace(/\r$/, "")).filter((l) => l.trim());
  if (lines.length < 3) return null;
  const dateMatch = lines[0].match(/(\d{1,2})[- ]([A-Za-z]{3})[- ](\d{4})/) || lines[0].match(/(\d{4})-(\d{2})-(\d{2})/) ||
    lines[0].match(/([A-Za-z]{3,9})\s+(\d{1,2}),?\s+(\d{4})/) || lines[0].match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  const header = splitCsvLine(lines[1]).map((h) => h.trim().toLowerCase());
  const find = (...names) => {
    for (const n of names) { const i = header.findIndex((h) => h.includes(n)); if (i >= 0) return i; }
    return -1;
  };
  const idx = {
    futLong: find("future index long"), futShort: find("future index short"),
    callLong: find("option index call long"), putLong: find("option index put long"),
    callShort: find("option index call short"), putShort: find("option index put short")
  };
  if (Object.values(idx).some((i) => i < 0)) return null;
  const groups = {};
  for (const line of lines.slice(2)) {
    const c = splitCsvLine(line);
    const name = String(c[0] || "").trim().toLowerCase();
    if (!["client", "dii", "fii", "pro"].includes(name)) continue;
    const v = (i) => num(c[i]) || 0;
    groups[name] = {
      indexFutNet: v(idx.futLong) - v(idx.futShort),
      indexCallNet: v(idx.callLong) - v(idx.callShort),
      indexPutNet: v(idx.putLong) - v(idx.putShort)
    };
  }
  if (!Object.keys(groups).length) return null;
  let pDate = dateMatch ? normDate(dateMatch[0]) : null;
  if (!pDate && dateMatch && /^[A-Za-z]/.test(dateMatch[1])) {
    // "January 01, 2027" style title
    const mon = MONTHS[dateMatch[1].slice(0, 3).toLowerCase()];
    if (mon != null) pDate = dateMatch[3] + "-" + String(mon + 1).padStart(2, "0") + "-" + String(+dateMatch[2]).padStart(2, "0");
  }
  return {
    date: pDate,
    scope: "all indices pooled (NSE participant file does not split by index)",
    groups
  };
}

const r2 = (v) => (v == null || !isFinite(v) ? null : Math.round(v * 100) / 100);
const r4 = (v) => (v == null || !isFinite(v) ? null : Math.round(v * 10000) / 10000);
const ratio = (a, b) => (b > 0 ? r4(a / b) : null);
const median = (arr) => {
  if (!arr.length) return null;
  const s = arr.slice().sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

function pcrSet(rows) {
  let ceOi = 0, peOi = 0, ceVol = 0, peVol = 0, ceDoi = 0, peDoi = 0;
  for (const r of rows) {
    if (r.type === "CE") { ceOi += r.oi; ceVol += r.vol; ceDoi += r.doi; }
    else { peOi += r.oi; peVol += r.vol; peDoi += r.doi; }
  }
  return {
    ceOi, peOi, ceVol, peVol, ceDoi, peDoi,
    pcrOi: ratio(peOi, ceOi),
    pcrVol: ratio(peVol, ceVol),
    // Change-in-OI PCR is only meaningful when call OI actually grew;
    // a negative denominator would flip the sign and mislead.
    pcrDeltaOi: ceDoi > 0 ? r4(peDoi / ceDoi) : null
  };
}

/* Derive the honest EOD signal set for the front (nearest) expiry.
 * opts: { todayIso } — IST calendar date "today" for expiry countdown. */
export function deriveSignals(parsed, opts) {
  const o = opts || {};
  const rows = (parsed && parsed.rows) || [];
  if (!rows.length) return null;
  const asOf = parsed.tradeDate || null;
  const spot = parsed.spot > 0 ? parsed.spot : null;
  const expiries = Array.from(new Set(rows.map((r) => r.expiry))).sort();
  const refDate = o.todayIso && o.todayIso > (asOf||'') ? o.todayIso : asOf;
  const frontExpiry = expiries.find((e) => !refDate || e >= refDate) || expiries[expiries.length - 1];
  const frontExpired = !!(refDate && frontExpiry < refDate);
  const front = rows.filter((r) => r.expiry === frontExpiry);
  const all = pcrSet(rows);
  const f = pcrSet(front);

  // Near-ATM window: strikes within ±2% of spot (widened only if empty).
  let windowPct = 2, near = [];
  if (spot) {
    for (const pct of [2, 3, 5]) {
      windowPct = pct;
      near = front.filter((r) => Math.abs(r.strike - spot) / spot * 100 <= pct);
      if (near.length >= 4) break;
    }
  }
  const nearPcr = near.length ? pcrSet(near) : null;

  // Max pain on the front expiry: strike where option writers pay least.
  const strikes = Array.from(new Set(front.map((r) => r.strike))).sort((a, b) => a - b);
  let maxPain = null, minPain = Infinity;
  for (const k of strikes) {
    let pain = 0;
    for (const r of front) {
      pain += r.type === "CE" ? r.oi * Math.max(0, k - r.strike) : r.oi * Math.max(0, r.strike - k);
    }
    if (pain < minPain) { minPain = pain; maxPain = k; }
  }

  // OI walls: strikes carrying >= 1.5x the median nonzero strike OI.
  const wallsFor = (type) => {
    const byStrike = new Map();
    for (const r of front) if (r.type === type && r.oi > 0) byStrike.set(r.strike, (byStrike.get(r.strike) || 0) + r.oi);
    const med = median(Array.from(byStrike.values()));
    if (!med) return { medianOi: null, walls: [], top: null };
    const walls = Array.from(byStrike.entries())
      .filter(([, oi]) => oi >= 1.5 * med)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([strike, oi]) => ({ strike, oi, xMedian: r2(oi / med) }));
    const topEntry = Array.from(byStrike.entries()).sort((a, b) => b[1] - a[1])[0];
    return { medianOi: Math.round(med), walls, top: topEntry ? { strike: topEntry[0], oi: topEntry[1] } : null };
  };
  const ceWalls = wallsFor("CE"), peWalls = wallsFor("PE");
  // Resistance = heaviest call wall at/above spot; support = heaviest put
  // wall at/below spot. Fall back to the heaviest wall overall, labelled.
  const pickWall = (w, side) => {
    if (!w.walls.length) return w.top ? Object.assign({ xMedian: null, fallback: true }, w.top) : null;
    const onSide = spot ? w.walls.filter((x) => (side > 0 ? x.strike >= spot : x.strike <= spot)) : w.walls;
    return onSide.length ? onSide[0] : Object.assign({ fallback: true }, w.walls[0]);
  };

  // Concentration: share of front-expiry OI sitting in the 3 heaviest strikes.
  const strikeOi = new Map();
  for (const r of front) strikeOi.set(r.strike, (strikeOi.get(r.strike) || 0) + r.oi);
  const totalOi = f.ceOi + f.peOi;
  const top3 = Array.from(strikeOi.values()).sort((a, b) => b - a).slice(0, 3).reduce((s, v) => s + v, 0);

  // Buildup: futures price direction (close vs prev close) x total OI change.
  const fut = parsed.future;
  const futChgPct = fut && fut.close > 0 && fut.prevClose > 0 ? (fut.close - fut.prevClose) / fut.prevClose * 100 : null;
  const totalDoi = f.ceDoi + f.peDoi;
  const prevOi = totalOi - totalDoi;
  const oiChgPct = prevOi > 0 ? totalDoi / prevOi * 100 : null;
  let buildup = "unclear";
  if (futChgPct != null && oiChgPct != null && Math.abs(futChgPct) >= 0.05 && Math.abs(oiChgPct) >= 0.5) {
    buildup = futChgPct > 0
      ? (oiChgPct > 0 ? "long-buildup" : "short-covering")
      : (oiChgPct > 0 ? "short-buildup" : "long-unwinding");
  } else if (f.peDoi > 0 && f.ceDoi <= 0) buildup = "put-writing (support building)";
  else if (f.ceDoi > 0 && f.peDoi <= 0) buildup = "call-writing (resistance building)";

  const atmStrike = spot && strikes.length
    ? strikes.reduce((best, k) => (Math.abs(k - spot) < Math.abs(best - spot) ? k : best), strikes[0])
    : null;

  return {
    symbol: parsed.symbol,
    asOf,
    spot: spot ? r2(spot) : null,
    frontExpiry, frontExpired,
    expiries: expiries.slice(0, 6),
    expiryDays: asOf ? daysBetween(asOf, frontExpiry) : null, // from the EOD session date
    daysToExpiry: o.todayIso ? daysBetween(o.todayIso, frontExpiry) : null, // from today (IST)
    strikes: strikes.length,
    atmStrike,
    pcrOi: f.pcrOi, pcrVol: f.pcrVol, pcrDeltaOi: f.pcrDeltaOi,
    pcrOiAllExpiries: all.pcrOi,
    nearAtm: nearPcr ? {
      windowPct, contracts: near.length,
      pcrOi: nearPcr.pcrOi, pcrVol: nearPcr.pcrVol, pcrDeltaOi: nearPcr.pcrDeltaOi
    } : null,
    ceOi: f.ceOi, peOi: f.peOi, ceDoi: f.ceDoi, peDoi: f.peDoi,
    maxPain,
    maxPainDistPct: spot && maxPain ? r2((maxPain - spot) / spot * 100) : null,
    resistance: pickWall(ceWalls, 1),
    support: pickWall(peWalls, -1),
    ceWalls: ceWalls.walls, peWalls: peWalls.walls,
    concentrationTop3Pct: totalOi > 0 ? r2(top3 / totalOi * 100) : null,
    buildup,
    buildupBasis: {
      futureChgPct: r2(futChgPct), oiChgPct: r2(oiChgPct),
      note: "front future close vs prev close, front-expiry total OI change (EOD)"
    }
  };
}

/* Staleness label: EOD data is always at least the previous session once
 * the market is open; over a weekend Friday's file is still the latest. */
export function optionsFreshness(asOf, todayIso) {
  if (!asOf || !todayIso) return { stale: true, ageDays: null, label: "EOD · date unknown" };
  const ageDays = daysBetween(asOf, todayIso);
  if (ageDays < 0) return { stale: true, ageDays, label: "EOD · future-dated " + asOf + " — treat as stale" };
  if (ageDays === 0) return { stale: false, ageDays, label: "EOD · " + asOf + " (after close)" };
  if (ageDays <= 4) return { stale: false, ageDays, label: "EOD · previous session " + asOf };
  return { stale: true, ageDays, label: "EOD · STALE, last session " + asOf + " (" + ageDays + " days old)" };
}

/* Options bucket for the learning memory (separate from ctx bucket). */
export function optionsBucket(snap) {
  if (!snap || snap.pcrOi == null) return null;
  if (snap.pcrOi >= 1.2) return "opt-put-heavy";
  if (snap.pcrOi <= 0.7) return "opt-call-heavy";
  if (snap.maxPainDistPct != null && snap.maxPainDistPct >= 1) return "opt-maxpain-above";
  if (snap.maxPainDistPct != null && snap.maxPainDistPct <= -1) return "opt-maxpain-below";
  return "opt-neutral";
}

/* ---- ZIP (single CSV inside) via DecompressionStream, no dependencies ---- */
export async function unzipFirstCsv(buf) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (bytes.length < 22 || bytes.length > 25 * 1024 * 1024) throw new Error("zip size out of bounds");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // End Of Central Directory record: scan backwards for its signature.
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65536); i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("not a zip file");
  const entries = view.getUint16(eocd + 10, true);
  let cd = view.getUint32(eocd + 16, true);
  let chosen = null;
  for (let n = 0; n < entries; n++) {
    if (view.getUint32(cd, true) !== 0x02014b50) break;
    const method = view.getUint16(cd + 10, true);
    const compSize = view.getUint32(cd + 20, true);
    const uncompSize = view.getUint32(cd + 24, true);
    const nameLen = view.getUint16(cd + 28, true);
    const extraLen = view.getUint16(cd + 30, true);
    const commentLen = view.getUint16(cd + 32, true);
    const localOff = view.getUint32(cd + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(cd + 46, cd + 46 + nameLen));
    if (/\.csv$/i.test(name) && !chosen) chosen = { method, compSize, uncompSize, localOff, name };
    cd += 46 + nameLen + extraLen + commentLen;
  }
  if (!chosen) throw new Error("no csv inside zip");
  if (chosen.uncompSize > 60 * 1024 * 1024) throw new Error("csv too large");
  const lo = chosen.localOff;
  if (view.getUint32(lo, true) !== 0x04034b50) throw new Error("bad zip local header");
  const lNameLen = view.getUint16(lo + 26, true);
  const lExtraLen = view.getUint16(lo + 28, true);
  const dataStart = lo + 30 + lNameLen + lExtraLen;
  const comp = bytes.subarray(dataStart, dataStart + chosen.compSize);
  if (chosen.method === 0) return new TextDecoder().decode(comp);
  if (chosen.method !== 8) throw new Error("unsupported zip method " + chosen.method);
  const stream = new Blob([comp]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const text = await new Response(stream).text();
  if (text.length > 60 * 1024 * 1024) throw new Error("csv too large");
  return text;
}

/* ---- Official archive fetch (latest trading day, ~7 days back) ---- */
export function istTodayIso(now) {
  const d = new Date((now ? now.getTime() : Date.now()) + 5.5 * 3600000);
  return d.toISOString().slice(0, 10);
}

function bhavcopyUrl(iso) {
  return "https://nsearchives.nseindia.com/content/fo/BhavCopy_NSE_FO_0_0_0_" +
    iso.replace(/-/g, "") + "_F_0000.csv.zip";
}
function participantUrl(iso) {
  const [y, m, d] = iso.split("-");
  return "https://nsearchives.nseindia.com/content/nsccl/fao_participant_oi_" + d + m + y + ".csv";
}

/* Fetch the newest available F&O bhavcopy and derive signals for each
 * requested symbol from that one file. Participant OI is best-effort for
 * the same session date. Throws only when no file exists in the window. */
export async function fetchOptionsEod(symbols, opts) {
  const o = opts || {};
  const fetchImpl = o.fetchImpl || fetch;
  const now = o.now || new Date();
  const todayIso = istTodayIso(now);
  const headers = { "User-Agent": "Mozilla/5.0 (compatible; MarketPulseWorker/1.0)", "Accept": "*/*" };
  let lastErr = null;
  for (let back = 0; back < 8; back++) {
    const d = new Date(Date.parse(todayIso + "T00:00:00Z") - back * 86400000);
    const dow = d.getUTCDay();
    if (dow === 0 || dow === 6) continue; // no weekend session file
    const iso = d.toISOString().slice(0, 10);
    try {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 15000);
      let r;
      try { r = await fetchImpl(bhavcopyUrl(iso), { headers, signal: ctl.signal }); }
      finally { clearTimeout(timer); }
      if (!r.ok) { lastErr = new Error("bhavcopy HTTP " + r.status + " for " + iso); continue; }
      const csv = await unzipFirstCsv(await r.arrayBuffer());
      const out = {};
      for (const sym of symbols) {
        const sig = deriveSignals(parseFoBhavcopy(csv, sym), { todayIso });
        if (sig) out[sym] = sig;
      }
      if (!Object.keys(out).length) throw new Error("no signals derived");
      let participant = null;
      if (o.participant !== false) {
        try {
          const pr = await fetchImpl(participantUrl(iso), { headers });
          if (pr.ok) {
            participant = parseParticipantOi(await pr.text());
            if (participant && participant.date && participant.date !== iso) participant = null; // mismatched session: drop
          }
        } catch { participant = null; }
      }
      const parsedDates = Object.values(out).map((x)=>x && x.asOf).filter(Boolean);
      return { asOf: iso, todayIso, signals: out, participant, file: "BhavCopy_NSE_FO_0_0_0_" + iso.replace(/-/g, "") + "_F_0000.csv.zip" };
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error("no F&O bhavcopy in last 8 days");
}
