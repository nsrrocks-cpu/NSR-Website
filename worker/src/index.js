/* MarketPulse Pro — background learning Worker (Cloudflare Cron).
 *
 * Purpose: keep learning on the server even when the MarketPulse page/link
 * is closed. On every cron tick this Worker fetches recent closed candles
 * for a small watchlist, scores the newly closed candles with a transparent
 * walk-forward model (features use only candles up to that point — no
 * lookahead), and merges the resolved outcomes into the SAME KV memory the
 * page reads via /api/mp-ai (keys "mp-ai:v2:<mode>:<symbol>:<tf>" plus the
 * "mp-ai:v2:global" rollup). Records are frozen per candle timestamp and
 * never overwritten, so the Worker, the open page, and the page's catch-up
 * learning can never double-count a candle.
 *
 * This file is PREPARED ONLY — it is not deployed by merging it. See
 * worker/README.md for the one-time Cloudflare setup (KV namespace, binding
 * the same namespace to Pages + this Worker, cron trigger, deploy).
 *
 * No secrets live in this code. Optional secrets (set in Cloudflare, never
 * in the repo): MP_WORKER_KEY — enables the manual POST /run trigger.
 * Non-secret config: MP_WATCHLIST (JSON, see wrangler.toml).
 */

const PREFIX = "mp-ai:v2:";
const GLOBAL_KEY = PREFIX + "global";
const LAST_RUN_KEY = "mp-worker:v1:last-run";
const MAX_RECORDS = 240;
const MAX_BATCH = 80;
const MAX_SYMBOLS = 160;

const DEFAULT_WATCHLIST = [
  { mode: "stock", symbol: "^NSEI", yahoo: "^NSEI", tf: "5m" },
  { mode: "stock", symbol: "^NIFTYBANK", yahoo: "^NSEBANK", tf: "5m" },
  { mode: "stock", symbol: "RELIANCE.NS", yahoo: "RELIANCE.NS", tf: "15m" },
  { mode: "stock", symbol: "TCS.NS", yahoo: "TCS.NS", tf: "15m" },
  { mode: "stock", symbol: "HDFCBANK.NS", yahoo: "HDFCBANK.NS", tf: "15m" },
  { mode: "stock", symbol: "INFY.NS", yahoo: "INFY.NS", tf: "15m" },
  { mode: "stock", symbol: "SBIN.NS", yahoo: "SBIN.NS", tf: "15m" },
  { mode: "stock", symbol: "TATAMOTORS.NS", yahoo: "TATAMOTORS.NS", tf: "15m" },
  { mode: "mcom", symbol: "GC=F", yahoo: "GC=F", tf: "15m" },
  { mode: "mcom", symbol: "SI=F", yahoo: "SI=F", tf: "15m" },
  { mode: "mcom", symbol: "CL=F", yahoo: "CL=F", tf: "15m" },
  { mode: "mcom", symbol: "NG=F", yahoo: "NG=F", tf: "15m" },
  { mode: "crypto", symbol: "BTCUSDT", yahoo: "BTC-USD", tf: "15m" },
  { mode: "crypto", symbol: "ETHUSDT", yahoo: "ETH-USD", tf: "15m" },
  { mode: "crypto", symbol: "SOLUSDT", yahoo: "SOL-USD", tf: "15m" },
  { mode: "crypto", symbol: "XRPUSDT", yahoo: "XRP-USD", tf: "15m" },
  { mode: "crypto", symbol: "DOGEUSDT", yahoo: "DOGE-USD", tf: "15m" },
  { mode: "crypto", symbol: "BNBUSDT", yahoo: "BNB-USD", tf: "15m" }
];

/* Main market websites given to the AI, with the legal way each can be used.
 * "live" = public feed already scanned; "eod" = official free end-of-day
 * files scanned for cross-check; "link/widget" = no free data API, so the
 * page links out / embeds the official widget only (scraping these sites
 * breaks their terms — Moneycontrol and TradingView both forbid
 * redistribution / machine-readable reuse without written permission);
 * "broker-api" = free only with the user's own broker account + daily token,
 * so it can never be baked into this public site. No fake data anywhere:
 * a source that cannot be read legally is listed, not simulated. */
const SOURCES = [
  { name: "Yahoo Finance", site: "finance.yahoo.com", access: "live", use: "NSE/BSE/MCX/global candles scanned every run" },
  { name: "Binance", site: "binance.com", access: "live", use: "Crypto candles from the exchange public API (Yahoo fallback)" },
  { name: "Bybit", site: "bybit.com", access: "live", use: "Crypto live ticks on the page" },
  { name: "Alternative.me", site: "alternative.me", access: "live", use: "Crypto Fear & Greed snapshot scanned hourly" },
  { name: "FRED (US Fed)", site: "fred.stlouisfed.org", access: "live", use: "US 10Y yield, VIX, dollar index snapshot scanned hourly" },
  { name: "NSE India", site: "nseindia.com", access: "eod", use: "Official bhavcopy EOD close + delivery % cross-check; no free live API" },
  { name: "BSE India", site: "bseindia.com", access: "eod", use: "Official EOD files; no free live API" },
  { name: "MCX", site: "mcxindia.com", access: "eod", use: "Official EOD bhavcopy; live feed is licensed" },
  { name: "Moneycontrol", site: "moneycontrol.com", access: "link/widget", use: "Link-out only — terms forbid redistribution/machine-readable reuse" },
  { name: "TradingView", site: "tradingview.com", access: "link/widget", use: "Official free Technical Analysis widget + link-out; data extraction not allowed" },
  { name: "Upstox API", site: "upstox.com", access: "broker-api", use: "Free live/historical data with own Upstox account + daily token" },
  { name: "Angel One SmartAPI", site: "angelone.in", access: "broker-api", use: "Free live/historical data with own Angel One account + daily token" },
  { name: "Fyers API", site: "fyers.in", access: "broker-api", use: "Free data (Standard) with own Fyers account + daily login" },
  { name: "Zerodha Kite Connect", site: "zerodha.com", access: "broker-api", use: "Market data Rs 500/month per app, own Zerodha account" },
  { name: "DhanHQ API", site: "dhan.co", access: "broker-api", use: "Trading API free; Data API Rs 499/month, own Dhan account" },
  { name: "Groww", site: "groww.in", access: "link/widget", use: "No public free market-data API for third-party sites" }
];
const CONTEXT_KEY = "mp-context:v1:latest";

const TF_MS = { "1m": 60000, "5m": 300000, "15m": 900000, "1h": 3600000, "4h": 14400000, "1d": 86400000 };
const TF_RANGE = { "1m": "1d", "5m": "5d", "15m": "5d", "1h": "1mo", "4h": "3mo", "1d": "6mo" };

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8", "cache-control": "no-store",
      "access-control-allow-origin": "*"
    }
  });
}

function parseWatchlist(env) {
  try {
    const raw = env && env.MP_WATCHLIST ? JSON.parse(env.MP_WATCHLIST) : null;
    if (Array.isArray(raw) && raw.length) {
      const clean = raw
        .filter((w) => w && w.mode && w.symbol && TF_MS[w.tf])
        .slice(0, 24)
        .map((w) => ({
          mode: String(w.mode),
          symbol: String(w.symbol).toUpperCase(),
          yahoo: String(w.yahoo || w.symbol),
          tf: String(w.tf)
        }));
      if (clean.length) return clean;
    }
  } catch { /* fall through to default */ }
  return DEFAULT_WATCHLIST;
}

/* Indian market hours guard for stock/mcom symbols. NSE 09:15–15:30 IST is
 * 03:45–10:00 UTC, Mon–Fri. The window is widened a little so the last
 * candles still resolve after the close and pre-open catch-up can run.
 * Crypto runs around the clock. */
function isMarketWindow(mode, now = new Date()) {
  if (mode === "crypto") return true;
  const day = now.getUTCDay();
  if (day === 0 || day === 6) return false;
  const mins = now.getUTCHours() * 60 + now.getUTCMinutes();
  return mins >= 3 * 60 + 30 && mins <= 10 * 60 + 45;
}

async function fetchCandles(yahooSymbol, tf) {
  const range = TF_RANGE[tf] || "5d";
  // Yahoo returns an empty result for some futures (e.g. SI=F) at short
  // ranges such as 15m/5d, while a wider range returns candles. Fall back
  // to wider ranges before giving up, so MCX/commodity learning does not
  // silently stall (observed live: SI=F "Yahoo empty result" every run).
  const ranges = [range, "1mo", "3mo"].filter((r, i, a) => a.indexOf(r) === i);
  let lastErr = null;
  for (const tryRange of ranges) {
   for (const host of ["query1", "query2"]) {
    try {
      const url = "https://" + host + ".finance.yahoo.com/v8/finance/chart/" +
        encodeURIComponent(yahooSymbol) + "?interval=" + tf + "&range=" + tryRange + "&includePrePost=false";
      const res = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; MarketPulseWorker/1.0)", "Accept": "application/json" },
        cf: { cacheTtl: 0, cacheEverything: false }
      });
      if (!res.ok) throw new Error("Yahoo HTTP " + res.status);
      const j = await res.json();
      const r = j && j.chart && j.chart.result && j.chart.result[0];
      if (!r || !Array.isArray(r.timestamp)) throw new Error("Yahoo empty result");
      const q = (r.indicators && r.indicators.quote && r.indicators.quote[0]) || {};
      const candles = [];
      for (let i = 0; i < r.timestamp.length; i++) {
        const c = q.close && q.close[i];
        if (c == null || !isFinite(c) || c <= 0) continue;
        candles.push({
          t: r.timestamp[i] * 1000,
          o: q.open && q.open[i] != null ? q.open[i] : c,
          h: q.high && q.high[i] != null ? q.high[i] : c,
          l: q.low && q.low[i] != null ? q.low[i] : c,
          c,
          v: q.volume && q.volume[i] != null ? q.volume[i] : 0
        });
      }
      candles.sort((a, b) => a.t - b.t);
      if (candles.length < 60) throw new Error("Too few candles: " + candles.length);
      return candles;
    } catch (e) {
      lastErr = e;
    }
   }
  }
  throw lastErr || new Error("Yahoo fetch failed");
}

/* Crypto candles straight from the exchange public API (free, no key).
 * Yahoo BTC-USD is an aggregated quote that can differ from the traded
 * BTCUSDT pair the page shows, so Binance is primary for crypto learning
 * and Yahoo stays the fallback if Binance is unreachable. */
async function fetchBinanceCandles(symbol, tf) {
  const interval = { "1m": "1m", "5m": "5m", "15m": "15m", "1h": "1h", "4h": "4h", "1d": "1d" }[tf] || "15m";
  let lastErr = null;
  for (const host of ["api.binance.com", "data-api.binance.vision"]) {
    try {
      const url = "https://" + host + "/api/v3/klines?symbol=" + encodeURIComponent(symbol) +
        "&interval=" + interval + "&limit=500";
      const res = await fetch(url, { headers: { "Accept": "application/json" }, cf: { cacheTtl: 0, cacheEverything: false } });
      if (!res.ok) throw new Error("Binance HTTP " + res.status);
      const rows = await res.json();
      if (!Array.isArray(rows) || rows.length < 60) throw new Error("Binance too few candles");
      return rows.map((r) => ({ t: r[0], o: +r[1], h: +r[2], l: +r[3], c: +r[4], v: +r[5] }))
        .filter((c) => isFinite(c.c) && c.c > 0);
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error("Binance fetch failed");
}

async function fetchItemCandles(item) {
  if (item.mode === "crypto") {
    try { return await fetchBinanceCandles(item.symbol, item.tf); }
    catch { return fetchCandles(item.yahoo, item.tf); }
  }
  return fetchCandles(item.yahoo, item.tf);
}

/* ---- transparent walk-forward model (closed candles only) ---- */

function sma(candles, end, n) {
  if (end + 1 < n) return null;
  let s = 0;
  for (let i = end - n + 1; i <= end; i++) s += candles[i].c;
  return s / n;
}

function rsi14(candles, end) {
  if (end < 14) return null;
  let gain = 0, loss = 0;
  for (let i = end - 13; i <= end; i++) {
    const d = candles[i].c - candles[i - 1].c;
    if (d > 0) gain += d; else loss -= d;
  }
  if (loss === 0) return 100;
  const rs = (gain / 14) / (loss / 14);
  return 100 - 100 / (1 + rs);
}

function regimeAt(candles, i) {
  const s50 = sma(candles, i, 50);
  const s20 = sma(candles, i, 20);
  if (s50 == null || s20 == null) return "range";
  if (candles[i].c > s50 && s20 > s50) return "bulltrend";
  if (candles[i].c < s50 && s20 < s50) return "beartrend";
  return "range";
}

/* Probability the NEXT candle closes up, using only candles[0..i].
 * Fixed, documented weights — deliberately simple and honest; the page's
 * own model remains the primary signal. This Worker's job is to keep the
 * resolved-outcome memory growing while the page is closed. */
/* Candlestick pattern at closed candle i (only candles[0..i] are used).
 * Every resolved record now carries its pattern name, so hit rate can be
 * learned per pattern instead of one blended number. */
function patternAt(candles, i) {
  if (i < 21) return "none";
  const c = candles[i], p = candles[i - 1];
  const range = c.h - c.l;
  if (range <= 0) return "none";
  const body = Math.abs(c.c - c.o);
  const upper = c.h - Math.max(c.c, c.o);
  const lower = Math.min(c.c, c.o) - c.l;
  const prevBody = Math.abs(p.c - p.o);
  let hi20 = -Infinity, lo20 = Infinity;
  for (let k = i - 20; k < i; k++) { hi20 = Math.max(hi20, candles[k].h); lo20 = Math.min(lo20, candles[k].l); }
  if (c.c > hi20) return "breakout20";
  if (c.c < lo20) return "breakdown20";
  if (p.c < p.o && c.c > c.o && c.c >= p.o && c.o <= p.c && body > prevBody) return "bullish-engulfing";
  if (p.c > p.o && c.c < c.o && c.c <= p.o && c.o >= p.c && body > prevBody) return "bearish-engulfing";
  if (body / range < 0.1) return "doji";
  if (lower > body * 2 && upper < body) return "hammer";
  if (upper > body * 2 && lower < body) return "shooting-star";
  if (c.h <= p.h && c.l >= p.l) return "inside-bar";
  if (c.c > c.o && body / range > 0.7) return "strong-bull";
  if (c.c < c.o && body / range > 0.7) return "strong-bear";
  return "none";
}
const PATTERN_BIAS = {
  "breakout20": 0.30, "breakdown20": -0.30,
  "bullish-engulfing": 0.22, "bearish-engulfing": -0.22,
  "hammer": 0.12, "shooting-star": -0.12,
  "strong-bull": 0.15, "strong-bear": -0.15, "doji": 0, "inside-bar": 0, "none": 0
};

function predictUp(candles, i) {
  const c = candles[i].c;
  const ret = (n) => (i - n >= 0 && candles[i - n].c > 0 ? c / candles[i - n].c - 1 : 0);
  const s20 = sma(candles, i, 20);
  const s50 = sma(candles, i, 50);
  const rsi = rsi14(candles, i);
  let score = 0;
  score += Math.max(-1, Math.min(1, ret(1) * 120)) * 0.35;   // last-candle momentum
  score += Math.max(-1, Math.min(1, ret(3) * 60)) * 0.30;    // 3-candle momentum
  score += Math.max(-1, Math.min(1, ret(10) * 25)) * 0.20;   // 10-candle drift
  if (s20) score += Math.max(-1, Math.min(1, (c / s20 - 1) * 40)) * 0.35;
  if (s20 && s50) score += (s20 > s50 ? 1 : -1) * 0.25;      // trend alignment
  if (rsi != null) score += Math.max(-1, Math.min(1, (rsi - 50) / 25)) * 0.20;
  score += PATTERN_BIAS[patternAt(candles, i)] || 0; // candlestick pattern, small weight
  const raw = 1 / (1 + Math.exp(-score));
  // Calibrate like the page's next-candle odds: shrink hard toward 50%
  // (factor 0.45, from the 2027-01-01 walk-forward backtest) and cap at
  // 35-65%. The old 5-95% spread stored overconfident records, which
  // poisoned Brier skill and the memory calibration trim on the page.
  const p = 0.5 + (raw - 0.5) * 0.45;
  return Math.round(Math.max(0.35, Math.min(0.65, p)) * 10000) / 10000;
}

function baseRateUp(candles, i, lookback = 60) {
  let up = 0, n = 0;
  for (let k = Math.max(1, i - lookback + 1); k <= i; k++) {
    if (candles[k].c === candles[k - 1].c) continue;
    n += 1;
    if (candles[k].c > candles[k - 1].c) up += 1;
  }
  return n ? Math.round((up / n) * 10000) / 10000 : 0.5;
}

/* Resolved records for candles whose outcome candle is already closed.
 * A record is keyed by the forecast candle's timestamp t; y is whether the
 * next candle closed up. Flat outcomes carry no direction label (skipped),
 * matching the page's own record collection. */
function resolvedRecords(candles, tf, nowMs) {
  const tfMs = TF_MS[tf] || 300000;
  const out = [];
  for (let i = 50; i + 1 < candles.length; i++) {
    const cur = candles[i], nx = candles[i + 1];
    if (nx.t + tfMs > nowMs) continue; // outcome candle still forming
    // Session gap (overnight/weekend/holiday): the next candle is not the
    // next intraday step, and its close is dominated by the gap jump, not
    // by the setup this forecast scored. Skip it so labels stay clean.
    if (nx.t - cur.t > tfMs * 1.5) continue;
    if (nx.c === cur.c) continue;
    out.push({
      t: cur.t,
      p: predictUp(candles, i),
      y: nx.c > cur.c ? 1 : 0,
      b: baseRateUp(candles, i),
      pat: patternAt(candles, i),
      reg: regimeAt(candles, i)
    });
  }
  return out.slice(-MAX_BATCH);
}

/* ---- KV memory merge (same shape/semantics as functions/api/mp-ai.js) ---- */

function sanitizeState(raw) {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.records)) {
    return { records: [], model: null, context: null, updatedAt: 0, createdAt: Date.now() };
  }
  const byT = new Map();
  for (const r of raw.records) {
    if (r && isFinite(r.t) && !byT.has(r.t)) byT.set(r.t, r);
  }
  return {
    records: Array.from(byT.values()).sort((a, b) => a.t - b.t).slice(-MAX_RECORDS),
    model: raw.model || null,
    context: raw.context || null,
    updatedAt: raw.updatedAt || 0,
    createdAt: raw.createdAt || Date.now()
  };
}

/* Frozen-first-write merge: an existing timestamp is never overwritten. */
function mergeRecords(state, incoming) {
  const byT = new Map(state.records.map((r) => [r.t, r]));
  let added = 0;
  for (const r of incoming) {
    if (!byT.has(r.t)) {
      byT.set(r.t, r);
      added += 1;
    }
  }
  if (added) {
    state.records = Array.from(byT.values()).sort((a, b) => a.t - b.t).slice(-MAX_RECORDS);
    state.updatedAt = Date.now();
    if (!state.createdAt) state.createdAt = state.updatedAt;
  }
  return added;
}

function statsFor(records) {
  const n = records.length;
  if (!n) return { n: 0, acc: null, baseAcc: null, brierSkill: null, proven: false, lastT: null };
  let hits = 0, baseHits = 0, brier = 0, brierBase = 0;
  for (const r of records) {
    if ((r.p >= 0.5 ? 1 : 0) === r.y) hits += 1;
    const b = r.b != null ? r.b : 0.5;
    if ((b >= 0.5 ? 1 : 0) === r.y) baseHits += 1;
    brier += (r.p - r.y) * (r.p - r.y);
    brierBase += (b - r.y) * (b - r.y);
  }
  const acc = Math.round((hits / n) * 1000) / 10;
  const baseAcc = Math.round((baseHits / n) * 1000) / 10;
  const brierSkill = brierBase > 0 ? Math.round((1 - brier / brierBase) * 1000) / 1000 : null;
  // Hit rate learned per candlestick pattern and per regime. Old records
  // written before pattern labelling have pat:"" and are grouped as
  // "unlabelled" — never guessed.
  const group = (keyOf) => {
    const g = {};
    for (const r of records) {
      const k = keyOf(r) || "unlabelled";
      if (!g[k]) g[k] = { n: 0, hits: 0 };
      g[k].n += 1;
      if ((r.p >= 0.5 ? 1 : 0) === r.y) g[k].hits += 1;
    }
    for (const k of Object.keys(g)) g[k].acc = Math.round((g[k].hits / g[k].n) * 1000) / 10;
    return g;
  };
  return {
    n, acc, baseAcc, brierSkill,
    proven: n >= 30 && brierSkill != null && brierSkill >= 0.02 && acc >= baseAcc + 1,
    lastT: records[n - 1].t,
    byPattern: group((r) => r.pat),
    byRegime: group((r) => r.reg)
  };
}

async function learnOne(env, item, nowMs) {
  const kv = env.MP_AI_KV || env.SITE_KV;
  const key = PREFIX + item.mode + ":" + item.symbol + ":" + item.tf;
  const candles = await fetchItemCandles(item);
  const incoming = resolvedRecords(candles, item.tf, nowMs);
  let state = sanitizeState(null);
  try {
    const raw = await kv.get(key);
    if (raw) state = sanitizeState(JSON.parse(raw));
  } catch { /* start fresh only if unreadable; merge stays frozen per t */ }
  const added = mergeRecords(state, incoming);
  if (added > 0) await kv.put(key, JSON.stringify(state)); // write only on change (KV quota)
  return { key, symbol: item.symbol, tf: item.tf, added, total: state.records.length, stats: statsFor(state.records) };
}

/* Hourly context scan of free legal sources. Snapshots are stored with
 * their fetch time and are NEVER applied to historical candles (that
 * would be lookahead). They give the AI today's backdrop: crypto mood,
 * US yields/VIX/dollar, and NSE's official EOD close + delivery % for
 * cross-checking the live feed. Any source that fails is reported as an
 * error in the snapshot — never replaced with invented numbers. */
async function scanContext(env, now) {
  const kv = env.MP_AI_KV || env.SITE_KV;
  try {
    const raw = await kv.get(CONTEXT_KEY);
    if (raw) {
      const prev = JSON.parse(raw);
      if (prev && now.getTime() - (prev.fetchedAt || 0) < 55 * 60000) return prev;
    }
  } catch { /* rescan */ }
  const ctx = { fetchedAt: now.getTime(), at: now.toISOString(), sources: {} };
  const grab = async (name, fn) => {
    try { ctx.sources[name] = await fn(); }
    catch (e) { ctx.sources[name] = { error: String((e && e.message) || e) }; }
  };
  await grab("fearGreed", async () => {
    const r = await fetch("https://api.alternative.me/fng/?limit=1", { headers: { "Accept": "application/json" } });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const j = await r.json();
    const d = j && j.data && j.data[0];
    if (!d) throw new Error("empty");
    return { value: +d.value, label: d.value_classification, source: "alternative.me" };
  });
  for (const [name, series] of [["us10y", "DGS10"], ["vix", "VIXCLS"], ["dollarIndex", "DTWEXBGS"]]) {
    await grab(name, async () => {
      const r = await fetch("https://fred.stlouisfed.org/graph/fredgraph.csv?id=" + series, { headers: { "Accept": "text/csv" } });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const lines = (await r.text()).trim().split("\n");
      for (let i = lines.length - 1; i > 0; i--) {
        const [date, val] = lines[i].split(",");
        if (val && val !== "." && isFinite(+val)) return { value: +val, date, source: "FRED " + series };
      }
      throw new Error("no value");
    });
  }
  await grab("nseEod", async () => {
    // Official NSE full bhavcopy (free EOD file). Try today (IST) backwards
    // until a trading day file exists.
    const want = { RELIANCE: 1, TCS: 1, HDFCBANK: 1, INFY: 1, SBIN: 1, TATAMOTORS: 1 };
    for (let back = 0; back < 7; back++) {
      const d = new Date(now.getTime() + 5.5 * 3600000 - back * 86400000);
      const dd = String(d.getUTCDate()).padStart(2, "0");
      const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
      const file = "sec_bhavdata_full_" + dd + mm + d.getUTCFullYear() + ".csv";
      const r = await fetch("https://nsearchives.nseindia.com/products/content/" + file,
        { headers: { "User-Agent": "Mozilla/5.0 (compatible; MarketPulseWorker/1.0)", "Accept": "text/csv" } });
      if (!r.ok) continue;
      const text = await r.text();
      if (!text.startsWith("SYMBOL")) continue;
      const rows = {};
      for (const line of text.split("\n").slice(1)) {
        const c = line.split(",").map((s) => s.trim());
        if (want[c[0]] && c[1] === "EQ") {
          rows[c[0]] = { close: +c[8], deliveryPct: +c[14] };
        }
      }
      if (Object.keys(rows).length) {
        return { date: dd + "-" + mm + "-" + d.getUTCFullYear(), file, rows, source: "NSE official bhavcopy" };
      }
    }
    throw new Error("no bhavcopy in last 7 days");
  });
  try { await kv.put(CONTEXT_KEY, JSON.stringify(ctx)); } catch { /* best-effort */ }
  return ctx;
}

async function runLearning(env, now = new Date()) {
  const kv = env && (env.MP_AI_KV || env.SITE_KV);
  if (!kv) {
    return { ok: false, configured: false, warning: "MP_AI_KV is not bound to this Worker — background learning is prepared but not active. See worker/README.md." };
  }
  const all = parseWatchlist(env);
  // Rotate 6 symbols per 5-min run (KV free-tier writes) — full list cycles
  // in ~15 min. Market closed is NOT skipped: historical candles backfill
  // learning from old records, frozen per timestamp so nothing double-counts.
  const slot = Math.floor(now.getTime() / 300000);
  const watchlist = all.filter((_, i) => i % Math.ceil(all.length / 6) === slot % Math.ceil(all.length / 6));
  const results = [];
  for (const item of watchlist) {
    try {
      const r = await learnOne(env, item, now.getTime()); if (!isMarketWindow(item.mode, now)) r.backfill = true; results.push(r);
    } catch (e) {
      results.push({ symbol: item.symbol, tf: item.tf, error: String((e && e.message) || e), added: 0 });
    }
  }
  // Roll up the global summary once per run, only if something changed.
  const changed = results.filter((r) => r.added > 0);
  if (changed.length) {
    try {
      let global = { symbols: {}, updatedAt: 0 };
      const rawGlobal = await kv.get(GLOBAL_KEY);
      if (rawGlobal) {
        try { global = JSON.parse(rawGlobal); } catch { global = { symbols: {}, updatedAt: 0 }; }
      }
      if (!global.symbols || typeof global.symbols !== "object") global.symbols = {};
      for (const r of changed) {
        global.symbols[r.key] = {
          n: r.stats.n, acc: r.stats.acc, baseAcc: r.stats.baseAcc,
          brierSkill: r.stats.brierSkill, proven: !!r.stats.proven,
          lastT: r.stats.lastT, updatedAt: Date.now(),
          byPattern: r.stats.byPattern, byRegime: r.stats.byRegime
        };
      }
      const entries = Object.entries(global.symbols)
        .sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0));
      if (entries.length > MAX_SYMBOLS) global.symbols = Object.fromEntries(entries.slice(0, MAX_SYMBOLS));
      global.updatedAt = Date.now();
      await kv.put(GLOBAL_KEY, JSON.stringify(global));
    } catch { /* symbol memory already saved; global rollup is best-effort */ }
  }
  let context = null;
  try { context = await scanContext(env, now); } catch { context = null; }
  const summary = {
    ok: true,
    configured: true,
    at: now.toISOString(),
    added: results.reduce((s, r) => s + (r.added || 0), 0),
    context,
    results: results.map((r) => ({
      symbol: r.symbol, tf: r.tf, added: r.added || 0, total: r.total || null,
      skipped: r.skipped || null, error: r.error || null,
      hitRate: r.stats ? r.stats.acc : null,
      byPattern: r.stats ? r.stats.byPattern : null
    }))
  };
  try { await kv.put(LAST_RUN_KEY, JSON.stringify(summary)); } catch { /* best-effort */ }
  return summary;
}

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(runLearning(env, new Date(event.scheduledTime || Date.now())));
  },

  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "GET" && (url.pathname === "/" || url.pathname === "/health")) {
      const kv = env && (env.MP_AI_KV || env.SITE_KV);
      let lastRun = null;
      if (kv) {
        try {
          const raw = await kv.get(LAST_RUN_KEY);
          if (raw) lastRun = JSON.parse(raw);
        } catch { lastRun = null; }
      }
      return json({
        ok: true,
        service: "marketpulse-background-learning",
        configured: !!kv,
        warning: kv ? undefined : "MP_AI_KV is not bound yet — see worker/README.md.",
        watchlist: parseWatchlist(env).map((w) => w.mode + ":" + w.symbol + ":" + w.tf),
        sources: SOURCES,
        lastRun
      });
    }
    if (request.method === "POST" && url.pathname === "/run") {
      // Manual trigger is disabled unless the owner sets MP_WORKER_KEY as a
      // Worker secret and sends it in the x-mp-key header.
      const expected = env && env.MP_WORKER_KEY ? String(env.MP_WORKER_KEY) : "";
      if (!expected) return json({ ok: false, error: "Manual run disabled: set the MP_WORKER_KEY secret first." }, 403);
      if (request.headers.get("x-mp-key") !== expected) return json({ ok: false, error: "Unauthorized" }, 401);
      return json(await runLearning(env, new Date()));
    }
    return json({ ok: false, error: "Not found" }, 404);
  }
};

/* Exported for local syntax/logic tests only; harmless in production. */
export const _test = { parseWatchlist, isMarketWindow, predictUp, baseRateUp, resolvedRecords, mergeRecords, sanitizeState, statsFor, runLearning, patternAt, SOURCES };
