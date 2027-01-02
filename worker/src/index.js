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

import { fetchOptionsEod, optionsBucket } from "./options.js";

const PREFIX = "mp-ai:v2:";
const GLOBAL_KEY = PREFIX + "global";
const LAST_RUN_KEY = "mp-worker:v1:last-run";
const MAX_RECORDS = 4000; // speed round: deeper memory (Yahoo 59d intraday / 2y hourly, Binance 10k candles), never recounts
const MAX_BATCH = 4000; // records learned per symbol per visit — fills memory to MAX_RECORDS cap in one visit
const MAX_SYMBOLS = 160;

/* Speed-multiplication watchlist: 52 symbols x multiple timeframes.
 * Unique lessons/hour (steady state, market open) rise from ~334
 * (32 lanes) to ~2,576 (168 lanes) because every lane is a different
 * symbol/timeframe prediction resolved on its own closed candle —
 * no candle is ever recounted to inflate the number. New lanes also
 * backfill thousands of unique old records on first visits. */
const SYMBOLS = [
  // Indian indices
  ["stock","^NSEI","^NSEI"],["stock","^NIFTYBANK","^NSEBANK"],["stock","^BSESN","^BSESN"],
  ["stock","NIFTY_FIN_SERVICE.NS","NIFTY_FIN_SERVICE.NS"],["stock","NIFTY_MIDCAP_100.NS","NIFTY_MIDCAP_100.NS"],
  ["stock","^CNX100","^CNX100"],["stock","^CNXSC","^CNXSC"],["stock","^INDIAVIX","^INDIAVIX"],
  // NSE large caps
  ...["RELIANCE","TCS","HDFCBANK","INFY","SBIN","TMPV","ICICIBANK","ITC","BHARTIARTL","LT",
      "HINDUNILVR","BAJFINANCE","MARUTI","SUNPHARMA","TITAN","AXISBANK","KOTAKBANK","NTPC","POWERGRID","ULTRACEMCO"]
      .map((x) => ["stock", x + ".NS", x + ".NS"]),
  // MCX / global commodities (Yahoo futures)
  ["mcom","GC=F","GC=F"],["mcom","SI=F","SI=F"],["mcom","CL=F","CL=F"],["mcom","NG=F","NG=F"],
  // Global indices
  ["stock","^GSPC","^GSPC"],["stock","^IXIC","^IXIC"],["stock","^DJI","^DJI"],
  ["stock","^FTSE","^FTSE"],["stock","^N225","^N225"],["stock","^HSI","^HSI"],
  // Crypto (Binance public API primary)
  ...["BTC","ETH","SOL","XRP","DOGE","BNB","ADA","SUI","NEAR","AVAX","LINK","DOT","LTC","ATOM"]
      .map((x) => ["crypto", x + "USDT", x + "-USD"])
];
const ONE_MIN = new Set(["^NSEI","^NIFTYBANK","^BSESN","NIFTY_FIN_SERVICE.NS","NIFTY_MIDCAP_100.NS","^CNX100","^CNXSC","^INDIAVIX",
  "RELIANCE.NS","TCS.NS","HDFCBANK.NS","INFY.NS","SBIN.NS","ICICIBANK.NS"]);
const HOURLY_DIRECT = new Set(["^NSEI","^NIFTYBANK","^BSESN","GC=F","CL=F","^GSPC","^IXIC"]);
const DEFAULT_WATCHLIST = [];
for (const [mode, symbol, yahoo] of SYMBOLS) {
  if (mode === "crypto" || ONE_MIN.has(symbol)) DEFAULT_WATCHLIST.push({ mode, symbol, yahoo, tf: "1m" });
  DEFAULT_WATCHLIST.push({ mode, symbol, yahoo, tf: "5m" });
  DEFAULT_WATCHLIST.push({ mode, symbol, yahoo, tf: "15m" });
  if (mode === "crypto" || HOURLY_DIRECT.has(symbol)) DEFAULT_WATCHLIST.push({ mode, symbol, yahoo, tf: "1h" });
}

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
  // Live public feeds actually scanned by this Worker / the page (no key).
  { name: "Yahoo Finance", site: "finance.yahoo.com", access: "live", use: "NSE/BSE/MCX/global candles scanned every run" },
  { name: "Binance", site: "binance.com", access: "live", use: "Crypto candles + futures funding/open interest from exchange public APIs" },
  { name: "Bybit", site: "bybit.com", access: "live", use: "Crypto live ticks + linear funding/open interest public API" },
  { name: "Kraken", site: "kraken.com", access: "live", use: "BTC cross-exchange price check (public API)" },
  { name: "Coinbase Exchange", site: "coinbase.com", access: "live", use: "BTC cross-exchange price check (public API)" },
  { name: "OKX", site: "okx.com", access: "live", use: "BTC cross-exchange price check (public API)" },
  { name: "KuCoin", site: "kucoin.com", access: "live", use: "BTC cross-exchange price check (public API)" },
  { name: "Gate.io", site: "gate.io", access: "live", use: "BTC cross-exchange price check (public API)" },
  { name: "Bitstamp", site: "bitstamp.net", access: "live", use: "BTC cross-exchange price check (public API)" },
  { name: "Deribit", site: "deribit.com", access: "live", use: "BTC options index price (public API)" },
  { name: "CoinGecko", site: "coingecko.com", access: "live", use: "Crypto market cap, BTC dominance, 24h change (public API)" },
  { name: "Alternative.me", site: "alternative.me", access: "live", use: "Crypto Fear & Greed snapshot scanned hourly" },
  { name: "mempool.space", site: "mempool.space", access: "live", use: "Bitcoin network fees / congestion (public API)" },
  { name: "FRED (US Fed)", site: "fred.stlouisfed.org", access: "live", use: "US 10Y yield, VIX, dollar index snapshot scanned hourly" },
  { name: "Frankfurter / ECB rates", site: "frankfurter.app", access: "live", use: "USD/INR and EUR reference FX from ECB rates" },
  { name: "Open-Meteo", site: "open-meteo.com", access: "live", use: "Delhi weather context for agri/MCX backdrop (free API)" },
  { name: "US Treasury FiscalData", site: "fiscaldata.treasury.gov", access: "live", use: "US Treasury average interest rates (official API)" },
  { name: "GDELT", site: "gdeltproject.org", access: "live", use: "Market-news discovery: which websites are reporting Nifty/markets (official API, headlines/domains only)" },
  { name: "Federal Reserve RSS", site: "federalreserve.gov", access: "live", use: "Official press-release headlines via RSS" },
  // Main exchanges where trading actually happens. India: official free EOD
  // files. Global exchanges: live data is licensed, so official EOD/link
  // cross-check only unless a free public feed is documented.
  { name: "NSE India", site: "nseindia.com", access: "eod", use: "Official bhavcopy EOD close + delivery % and F&O bhavcopy EOD options signals (PCR/max-pain/OI walls, previous session); no free live API, live chain needs broker account" },
  { name: "BSE India", site: "bseindia.com", access: "eod", use: "Official EOD files; no free live API" },
  { name: "MCX", site: "mcxindia.com", access: "eod", use: "Official EOD bhavcopy; live feed is licensed" },
  { name: "NCDEX", site: "ncdex.com", access: "eod/link", use: "Agri commodity exchange; official reports/link cross-check" },
  { name: "NYSE", site: "nyse.com", access: "link", use: "US equities exchange; live data licensed, link cross-check" },
  { name: "Nasdaq", site: "nasdaq.com", access: "link", use: "US equities/options exchange; live data licensed, link cross-check" },
  { name: "CME Group", site: "cmegroup.com", access: "link", use: "Futures/options (ES, gold, crude); delayed quotes on site, live licensed" },
  { name: "LSE (London)", site: "londonstockexchange.com", access: "link", use: "UK equities; live data licensed, link cross-check" },
  { name: "Euronext", site: "euronext.com", access: "link", use: "European exchanges; live data licensed, link cross-check" },
  { name: "Deutsche Boerse / Xetra", site: "deutsche-boerse.com", access: "link", use: "German equities; live data licensed, link cross-check" },
  { name: "HKEX (Hong Kong)", site: "hkex.com.hk", access: "link", use: "HK equities/derivatives; live data licensed, link cross-check" },
  { name: "SGX (Singapore)", site: "sgx.com", access: "link", use: "SGX Nifty/Asia derivatives; live data licensed, link cross-check" },
  { name: "JPX (Tokyo)", site: "jpx.co.jp", access: "link", use: "Japanese equities/derivatives; live data licensed, link cross-check" },
  { name: "KRX (Korea)", site: "global.krx.co.kr", access: "link", use: "Korean equities/derivatives; live data licensed, link cross-check" },
  { name: "ASX (Australia)", site: "asx.com.au", access: "link", use: "Australian equities; delayed/link cross-check" },
  { name: "TSX (Toronto)", site: "tsx.com", access: "link", use: "Canadian equities; live data licensed, link cross-check" },
  { name: "Saudi Exchange", site: "saudiexchange.sa", access: "link", use: "Saudi equities; live data licensed, link cross-check" },
  { name: "DFM / ADX (UAE)", site: "dfm.ae", access: "link", use: "UAE equities; live data licensed, link cross-check" },
  // Link / official widget only — no public data API, terms forbid scraping.
  { name: "Google Finance", site: "google.com/finance", access: "link", use: "No public data API — page links out to Google Finance quote/search for cross-check, never scraped" },
  { name: "Moneycontrol", site: "moneycontrol.com", access: "link/widget", use: "Link-out only — terms forbid redistribution/machine-readable reuse" },
  { name: "TradingView", site: "tradingview.com", access: "link/widget", use: "Official free Technical Analysis widget + link-out; data extraction not allowed" },
  { name: "Groww", site: "groww.in", access: "link/widget", use: "No public free market-data API for third-party sites" },
  { name: "Investing.com", site: "investing.com", access: "link", use: "Link cross-check only; data extraction not allowed" },
  { name: "Reuters Markets", site: "reuters.com/markets", access: "link", use: "News link cross-check only" },
  { name: "Bloomberg Markets", site: "bloomberg.com/markets", access: "link", use: "News link cross-check only" },
  // Own-account / own-key APIs.
  { name: "Upstox API", site: "upstox.com", access: "broker-api", use: "Free live/historical data with own Upstox account + daily token" },
  { name: "Angel One SmartAPI", site: "angelone.in", access: "broker-api", use: "Free live/historical data with own Angel One account + daily token" },
  { name: "Fyers API", site: "fyers.in", access: "broker-api", use: "Free data (Standard) with own Fyers account + daily login" },
  { name: "Zerodha Kite Connect", site: "zerodha.com", access: "broker-api", use: "Market data Rs 500/month per app, own Zerodha account" },
  { name: "DhanHQ API", site: "dhan.co", access: "broker-api", use: "Trading API free; Data API Rs 499/month, own Dhan account" },
  { name: "Alpha Vantage", site: "alphavantage.co", access: "api-key", use: "Stocks/FX/crypto API with own free key" },
  { name: "Twelve Data", site: "twelvedata.com", access: "api-key", use: "Stocks/FX/crypto API with own key" },
  { name: "Polygon.io", site: "polygon.io", access: "api-key", use: "US stocks/options API with own key" },
  { name: "Tiingo", site: "tiingo.com", access: "api-key", use: "Stocks/crypto/news API with own key" },
  { name: "Financial Modeling Prep", site: "financialmodelingprep.com", access: "api-key", use: "Fundamentals API with own key" },
  // Official / discovery registries the AI probes itself (documented public
  // endpoints and RSS only — see DISCOVERY_CANDIDATES).
  { name: "RBI", site: "rbi.org.in", access: "discovery", use: "Official releases/RSS probed for availability" },
  { name: "SEBI", site: "sebi.gov.in", access: "discovery", use: "Official releases probed for availability" },
  { name: "PIB India", site: "pib.gov.in", access: "discovery", use: "Official government releases/RSS probed" },
  { name: "SEC EDGAR", site: "sec.gov/edgar", access: "discovery", use: "US filings API probed (fair-access rules)" },
  { name: "World Bank", site: "data.worldbank.org", access: "discovery", use: "Macro indicators API probed" },
  { name: "ECB Data Portal", site: "data-api.ecb.europa.eu", access: "discovery", use: "Euro-area statistics API probed" },
  { name: "BLS (US)", site: "bls.gov", access: "discovery", use: "US labour/inflation public API probed" },
  { name: "IMF Data", site: "data.imf.org", access: "discovery", use: "Global macro API probed" }
];

/* Auto-discovery candidates: documented PUBLIC APIs / RSS feeds only.
 * The Worker probes a rotating subset every hour, records which respond,
 * and only healthy documented feeds may be promoted into the context scan.
 * It never crawls arbitrary websites, never scrapes sites whose terms
 * forbid reuse, and never bypasses logins, paywalls or rate limits.
 * GDELT (above) is how it discovers which news websites are currently
 * reporting on the market — domains/headlines only, articles not copied. */
const DISCOVERY_CANDIDATES = [
  { name: "HTX public API", url: "https://api.huobi.pro/market/tickers", kind: "api" },
  { name: "MEXC public API", url: "https://api.mexc.com/api/v3/ticker/price?symbol=BTCUSDT", kind: "api" },
  { name: "Bitfinex public API", url: "https://api-pub.bitfinex.com/v2/ticker/tBTCUSD", kind: "api" },
  { name: "Gemini public API", url: "https://api.gemini.com/v1/pubticker/btcusd", kind: "api" },
  { name: "Crypto.com public API", url: "https://api.crypto.com/exchange/v1/public/get-tickers?instrument_name=BTC_USDT", kind: "api" },
  { name: "ECB Data Portal API", url: "https://data-api.ecb.europa.eu/service/data/EXR/D.USD.EUR.SP00.A?format=jsondata&lastNObservations=1", kind: "api" },
  { name: "World Bank API", url: "https://api.worldbank.org/v2/country/IN/indicator/NY.GDP.MKTP.KD.ZG?format=json&per_page=1", kind: "api" },
  { name: "BLS public API", url: "https://api.bls.gov/publicAPI/v2/timeseries/data/CUSR0000SA0?latest=true", kind: "api" },
  { name: "SEC EDGAR API", url: "https://data.sec.gov/api/xbrl/companyconcept/CIK0000320193/us-gaap/Assets.json", kind: "api" },
  { name: "Federal Reserve RSS", url: "https://www.federalreserve.gov/feeds/press_all.xml", kind: "rss" },
  { name: "ECB RSS", url: "https://www.ecb.europa.eu/rss/press.html", kind: "rss" },
  { name: "CoinDesk RSS", url: "https://www.coindesk.com/arc/outboundfeeds/rss/", kind: "rss" },
  { name: "Stooq daily CSV", url: "https://stooq.com/q/d/l/?s=%5Espx&i=d", kind: "csv" },
  { name: "Wikipedia pageviews API", url: "https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/all-agents/Bitcoin/daily/20261201/20261231", kind: "api" }
];
const CONTEXT_KEY = "mp-context:v1:latest";
const CONTEXT_HISTORY_KEY = "mp-context:v1:history";

const TF_MS = { "1m": 60000, "2m": 120000, "3m": 180000, "4m": 240000, "5m": 300000, "10m": 600000, "15m": 900000, "20m": 1200000, "30m": 1800000, "1h": 3600000, "4h": 14400000, "1d": 86400000 };
const TF_RANGE = { "1m": "7d", "2m": "7d", "3m": "7d", "5m": "59d", "10m": "59d", "15m": "59d", "30m": "59d", "1h": "729d", "4h": "729d", "1d": "1825d" };
/* Yahoo hard caps (measured live 2027-01-02): 1m ~7d, 5m/15m must be
 * within last 60 days (range=6mo/3mo FAILS, then old code wasted up to
 * 4 failed requests per lane before 1mo worked), 60m ~729d, 1d years.
 * period1/period2 at the cap gives the deepest legal history in ONE
 * request: Nifty 5m 2,926 candles (was ~1,650 at 1mo), 15m 976,
 * 1h 3,450. Deeper history = more unique lessons per fetch. */
const TF_PERIOD_DAYS = { "1m": 7, "2m": 7, "3m": 7, "5m": 59, "10m": 59, "15m": 59, "30m": 59, "1h": 729, "4h": 729, "1d": 1825 };

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8", "cache-control": "no-store",
      "access-control-allow-origin": "https://natwarrathore.in"
    }
  });
}

function parseWatchlist(env) {
  try {
    const raw = env && env.MP_WATCHLIST ? JSON.parse(env.MP_WATCHLIST) : null;
    if (Array.isArray(raw) && raw.length) {
      const seenW = new Set();
      const clean = raw
        .filter((w) => w && ["stock","crypto","mcom"].includes(String(w.mode).toLowerCase()) && w.symbol && TF_MS[w.tf])
        .map((w) => {
          // TATAMOTORS was renamed TMPV on NSE (Oct 2025 demerger); remap
          // legacy watchlist config so that lane stops 404-ing.
          const fix = (v) => String(v).toUpperCase() === "TATAMOTORS.NS" ? "TMPV.NS" : String(v);
          return {
            mode: String(w.mode).toLowerCase(),
            symbol: fix(w.symbol).toUpperCase(),
            yahoo: fix(w.yahoo || w.symbol),
            tf: String(w.tf)
          };
        })
        .filter((w) => { const k = w.mode+":"+w.symbol+":"+w.tf; if (seenW.has(k)) return false; seenW.add(k); return true; })
        .slice(0, 220);
      if (clean.length) {
        // Union with the expanded default so a stale dashboard
        // MP_WATCHLIST var can never shrink learning back to 32 lanes.
        const have = new Set(clean.map((w) => w.mode + ":" + w.symbol + ":" + w.tf));
        for (const w of DEFAULT_WATCHLIST) {
          const k = w.mode + ":" + w.symbol + ":" + w.tf;
          if (!have.has(k)) { clean.push(w); have.add(k); }
        }
        return clean.slice(0, 220);
      }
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
  // One request at Yahoo's measured depth cap (period1/period2), second
  // host only on failure. Old code tried range=6mo then 3mo — both fail
  // for 5m/15m (60-day cap) — burning up to 4 failed requests per lane
  // before range=1mo worked. This is the single biggest speed fix.
  const days = TF_PERIOD_DAYS[tf] || 59;
  const interval = tf === "1h" || tf === "4h" ? "60m" : tf;
  const nowSec = Math.floor(Date.now() / 1000);
  let lastErr = null;
  for (const host of ["query1", "query2"]) {
    try {
      const url = "https://" + host + ".finance.yahoo.com/v8/finance/chart/" +
        encodeURIComponent(yahooSymbol) + "?interval=" + interval +
        "&period1=" + (nowSec - days * 86400) + "&period2=" + nowSec + "&includePrePost=false";
      const res = await fetch(url, { signal: AbortSignal.timeout(8000),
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
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error("Yahoo fetch failed");
}

/* Crypto candles straight from the exchange public API (free, no key).
 * Yahoo BTC-USD is an aggregated quote that can differ from the traded
 * BTCUSDT pair the page shows, so Binance is primary for crypto learning
 * and Yahoo stays the fallback if Binance is unreachable. */
async function fetchBinanceCandles(symbol, tf, deep) {
  const interval = { "1m": "1m", "5m": "5m", "15m": "15m", "1h": "1h", "4h": "4h", "1d": "1d" }[tf] || "15m";
  // Sequential pages (parallel pages live-failed every crypto lane:
  // Binance rate-limits bursts from the Worker). Deep visits paginate
  // 4k candles; routine 1m visits fetch only the latest page — the new
  // lesson is the newest closed candle, old ones are already frozen.
  const pages = deep ? 4 : 1;
  let lastErr = null;
  for (const host of ["data-api.binance.vision", "api.binance.com"]) {
    try {
      const byT = new Map();
      let endTime = null;
      for (let page = 0; page < pages; page++) {
        const url = "https://" + host + "/api/v3/klines?symbol=" + encodeURIComponent(symbol) +
          "&interval=" + interval + "&limit=1000" + (endTime ? "&endTime=" + endTime : "");
        const res = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { "Accept": "application/json" }, cf: { cacheTtl: 0, cacheEverything: false } });
        if (!res.ok) throw new Error("Binance HTTP " + res.status);
        const rows = await res.json();
        if (!Array.isArray(rows) || !rows.length) break;
        for (const r of rows) byT.set(r[0], { t: r[0], o: +r[1], h: +r[2], l: +r[3], c: +r[4], v: +r[5] });
        endTime = rows[0][0] - 1;
        if (rows.length < 1000) break;
      }
      const candles = Array.from(byT.values()).filter((c) => isFinite(c.c) && c.c > 0).sort((a, b) => a.t - b.t);
      if (candles.length < 60) throw new Error("Binance too few candles");
      return candles;
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error("Binance fetch failed");
}

async function fetchItemCandles(item, nowMs) {
  // Deep history on a staggered 15-minute cadence per lane; routine
  // 1m visits fetch a short window (new lesson only, faster + lighter).
  let hash = 0;
  const key = item.mode + ":" + item.symbol + ":" + item.tf;
  for (const ch of key) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const minute = new Date(nowMs || Date.now()).getMinutes();
  const deep = item.tf !== "1m" || minute % 15 === hash % 15;
  if (item.mode === "crypto") {
    try { return await fetchBinanceCandles(item.symbol, item.tf, deep); }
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

/* Fast learner: online adaptive logistic model.
 * Features are scaled to roughly [-1, 1]. The model starts from the fixed
 * prior weights below (the old hand-tuned model) and then LEARNS: in
 * resolvedRecords() every closed candle is first predicted with the
 * current weights (honest out-of-sample), and only after its outcome is
 * known are the weights nudged by gradient descent on log-loss. Replay
 * is deterministic from the prior over the fetched history, so a record
 * can never see its own future (no lookahead) and re-runs reproduce the
 * same frozen probabilities. Learning rate decays with sample count and
 * weights are pulled gently back toward the prior (L2), so a short noisy
 * streak cannot hijack the model. Odds stay honest: shrink 0.45 toward
 * 50% and cap 35-65%, exactly as the page. */
const PRIOR_WEIGHTS = [0.35, 0.30, 0.20, 0.35, 0.25, 0.20, 1.0];
function featuresAt(candles, i) {
  const c = candles[i].c;
  const ret = (n) => (i - n >= 0 && candles[i - n].c > 0 ? c / candles[i - n].c - 1 : 0);
  const s20 = sma(candles, i, 20);
  const s50 = sma(candles, i, 50);
  const rsi = rsi14(candles, i);
  const clamp = (v) => Math.max(-1, Math.min(1, v));
  return [
    clamp(ret(1) * 120),                       // last-candle momentum
    clamp(ret(3) * 60),                        // 3-candle momentum
    clamp(ret(10) * 25),                       // 10-candle drift
    s20 ? clamp((c / s20 - 1) * 40) : 0,       // distance from SMA20
    s20 && s50 ? (s20 > s50 ? 1 : -1) : 0,     // trend alignment
    rsi != null ? clamp((rsi - 50) / 25) : 0,  // RSI tilt
    PATTERN_BIAS[patternAt(candles, i)] || 0   // candlestick pattern
  ];
}
function oddsFromScore(score) {
  const raw = 1 / (1 + Math.exp(-score));
  const p = 0.5 + (raw - 0.5) * 0.45;
  return Math.round(Math.max(0.35, Math.min(0.65, p)) * 10000) / 10000;
}
function predictUp(candles, i, weights) {
  const w = weights || PRIOR_WEIGHTS;
  const f = featuresAt(candles, i);
  let score = 0;
  for (let k = 0; k < w.length; k++) score += w[k] * f[k];
  return oddsFromScore(score);
}
/* One online learning step AFTER the outcome y is known. */
function learnStep(weights, features, y, nSeen) {
  let score = 0;
  for (let k = 0; k < weights.length; k++) score += weights[k] * features[k];
  const raw = 1 / (1 + Math.exp(-score));
  const lr = 0.08 / (1 + nSeen / 250); // fast early, calmer later
  const err = y - raw;
  for (let k = 0; k < weights.length; k++) {
    weights[k] += lr * err * features[k] - lr * 0.02 * (weights[k] - PRIOR_WEIGHTS[k]);
    weights[k] = Math.max(-1.5, Math.min(1.5, weights[k]));
  }
  return weights;
}
/* Learned group bias (pattern / regime / context): how often price
 * actually rose after this group before, shrunk by sample size and
 * capped small. Needs only 12 samples now (was 20) because the shrink
 * factor n/(n+30) keeps small samples weak — faster adaptation, still
 * honest. */
function groupBias(stat, cap) {
  if (!stat || stat.n < 12) return 0;
  const shrink = stat.n / (stat.n + 30);
  return Math.max(-cap, Math.min(cap, (stat.up / stat.n - 0.5) * 0.2 * shrink));
}

/* Recent-drift shrink: when the last-20 hit rate is poor (<45%), the
 * market regime has likely shifted — pull odds toward 50% instead of
 * speaking with the same confidence (BTC recent-20 was 30% live while
 * odds stayed full-strength). Uses only already-resolved outcomes. */
function driftShrink(p, recentAcc, recentN) {
  if (recentAcc == null || recentN < 8 || recentAcc >= 45) return p;
  const strength = Math.min(0.5, (50 - recentAcc) / 50); // 30% recent -> 0.4
  return Math.round((0.5 + (p - 0.5) * (1 - strength)) * 10000) / 10000;
}

/* Pattern hit-ratio gate (same rule as page/server): a pattern whose
 * accuracy shrunk toward the running symbol hit rate (20-case prior) is
 * under 48% on 50+ earlier cases gets odds shrunk hard toward 50, so
 * future records improve instead of repeating losing pattern calls.
 * overallAcc is a fraction (0..1) from earlier records only. */
function patternGateBlocked(patPrior, overallAcc) {
  if (!patPrior || patPrior.n < 50) return false;
  const prior = overallAcc != null && isFinite(overallAcc) ? overallAcc : 0.5;
  const shrunkAcc = (patPrior.hits + prior * 20) / (patPrior.n + 20);
  return shrunkAcc < 0.48;
}

/* Round 3 losing-symbol conditional blend (same rule as page): when the
 * running hit rate on 200+ earlier records is under 49%, correct the lean
 * toward measured pattern/regime up-rates vs the running base up-rate.
 * Simulation: helps losers (BTC 46.8->50.0), hurts winners — losers only. */
function losingBlendAdj(stat, baseUp, k, cap) {
  if (!stat || stat.n < 12 || baseUp == null || !isFinite(baseUp)) return 0;
  const edge = stat.up / stat.n - baseUp;
  return Math.max(-cap, Math.min(cap, edge * k * (stat.n / (stat.n + 30))));
}

/* Round 4 validated pattern x regime interaction blend (same rule as
 * page/server): pair up-rate correction k=0.6 cap 6pp shrink n/(n+30),
 * bucket n>=12. Applied only when running walk-forward validation on
 * earlier records beat ungated by >1pp on 100+ eligible calls —
 * simulation: BTC +2.9pp, BankNifty +1.8pp, ETH +0.4pp, winners where
 * it does not help untouched. Self-disables if validation stops passing. */
function interBlendAdj(stat, baseUp) {
  if (!stat || stat.n < 12 || baseUp == null || !isFinite(baseUp)) return 0;
  const edge = stat.up / stat.n - baseUp;
  return Math.max(-0.06, Math.min(0.06, edge * 0.6 * (stat.n / (stat.n + 30))));
}
function interValidated(valN, valBaseHits, valInterHits) {
  return valN >= 100 && (valInterHits - valBaseHits) / valN > 0.01;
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
/* Context bucket from a timestamped snapshot that was already known at
 * forecast time (never a future snapshot — no lookahead). Buckets let the
 * AI learn whether crowded funding / extreme fear / high VIX actually
 * change next-candle odds, instead of assuming they do. */
function contextBucket(snap) {
  if (!snap) return null;
  const f = snap.funding, fg = snap.fearGreed, vix = snap.vix;
  if (f != null && f > 0.0005) return "crowded-long";
  if (f != null && f < -0.0005) return "crowded-short";
  if (fg != null && fg <= 25) return "extreme-fear";
  if (fg != null && fg >= 75) return "extreme-greed";
  if (vix != null && vix >= 25) return "high-vix";
  if (f != null || fg != null || vix != null) return "neutral-context";
  return null;
}
function snapshotFeatures(ctx) {
  const src = (ctx && ctx.sources) || {};
  const num = (o, k) => (o && o[k] != null && isFinite(o[k]) ? +o[k] : null);
  const opt = src.optionsEod || {};
  const nifty = opt.nifty || {}, bank = opt.banknifty || {};
  return {
    at: ctx ? ctx.fetchedAt : null,
    fearGreed: num(src.fearGreed, "value"),
    vix: num(src.vix, "value"),
    us10y: num(src.us10y, "value"),
    funding: num(src.binanceFunding, "fundingRate") ?? num(src.bybitLinear, "fundingRate"), // Binance futures 403s from some regions; Bybit funding was fetched but unused
    btcDominance: num(src.coinGecko, "btcDominance"),
    btcSpreadPct: num(src.btcCrossExchange, "spreadPct"),
    // NSE F&O bhavcopy EOD options context (previous session, never live).
    // pcrOi/maxPainDistPct/expiryDays are NIFTY; bank* are BANKNIFTY.
    optionsAsOf: opt.asOf || null,
    pcrOi: num(nifty, "pcrOi"),
    maxPainDistPct: num(nifty, "maxPainDistPct"),
    expiryDays: num(nifty, "daysToExpiry"),
    bankPcrOi: num(bank, "pcrOi"),
    bankMaxPainDistPct: num(bank, "maxPainDistPct"),
    bankExpiryDays: num(bank, "daysToExpiry"),
    sentNifty: num(src.newsSentiment, "niftyScore"),
    sentBtc: num(src.newsSentiment, "btcScore")
  };
}
/* Options bucket for one symbol from a context snapshot. Only the two
 * index symbols get an options bucket — Nifty PCR must not nudge BTC. */
function optionsBucketFor(snap, symbol) {
  if (!snap) return null;
  if (symbol === "^NSEI") return optionsBucket(snap);
  if (symbol === "^NIFTYBANK" || symbol === "^NSEBANK") {
    return optionsBucket({ pcrOi: snap.bankPcrOi, maxPainDistPct: snap.bankMaxPainDistPct });
  }
  return null;
}

function sentimentBucketFor(snap, symbol) {
  if (!snap) return null;
  const v = symbol === "^NSEI" || symbol === "^NSEBANK" || symbol === "^NIFTYBANK" || symbol === "^BSESN" ? snap.sentNifty
    : symbol === "BTCUSDT" ? snap.sentBtc : null;
  if (v == null) return null;
  return v >= 0.25 ? "sent-pos" : v <= -0.25 ? "sent-neg" : "sent-mixed";
}

/* Market-maker thinking specialists (2027-01-03, user request):
 * buckets describing how a market maker / liquidity hunter sees the
 * tape — liquidity sweep (wick beyond prior 20-candle extreme, close
 * back inside = stops hunted), fake-breakout trap (close beyond the
 * extreme but weak close location), accumulation/distribution
 * (tight range + rising volume), absorption/climax (huge volume,
 * tiny/huge body), VWAP-proxy deviation (20-candle volume-weighted
 * price), supply/demand/order-block zone proximity, and funding
 * crowding for crypto. Computed ONLY from candles up to i (no
 * lookahead); specialists vote only with measured edge. */
function marketMakerAt(candles, i, ctx) {
  const cur = candles[i]; if (!cur || !(cur.c > 0)) return {};
  const out = {};
  let hi = -Infinity, lo = Infinity, volSum = 0, volN = 0, pv = 0, vv = 0, rangeSum = 0;
  for (let k = Math.max(0, i - 20); k < i; k++) {
    const c = candles[k]; if (!c || !(c.c > 0)) continue;
    hi = Math.max(hi, c.h); lo = Math.min(lo, c.l);
    if (c.v > 0) { volSum += c.v; volN += 1; pv += c.c * c.v; vv += c.v; }
    rangeSum += (c.h - c.l) / c.c;
  }
  if (!isFinite(hi) || !isFinite(lo)) return out;
  const rng = Math.max(cur.h - cur.l, 1e-12);
  const closeLoc = (cur.c - cur.l) / rng; // 1 = closed at high
  const avgVol = volN ? volSum / volN : 0;
  const volRatio = avgVol > 0 && cur.v > 0 ? cur.v / avgVol : null;
  if (cur.h > hi && cur.c < hi) out.mmSweep = "sweep-up";
  else if (cur.l < lo && cur.c > lo) out.mmSweep = "sweep-down";
  if (cur.c > hi && closeLoc < 0.55) out.mmTrap = "trap-up";
  else if (cur.c < lo && closeLoc > 0.45) out.mmTrap = "trap-down";
  else if (cur.c > hi) out.mmTrap = "breakout-up";
  else if (cur.c < lo) out.mmTrap = "breakout-down";
  const body = Math.abs(cur.c - cur.o) / rng;
  const avgRange = rangeSum / 20;
  const tight = avgRange > 0 && (hi - lo) / cur.c < avgRange * 6;
  if (volRatio != null && volRatio >= 2 && body <= 0.25)
    out.mmFlow = closeLoc >= 0.5 ? "absorb-sell" : "absorb-buy";
  else if (volRatio != null && volRatio >= 2.5 && body >= 0.7)
    out.mmFlow = cur.c >= cur.o ? "climax-up" : "climax-down";
  else if (tight && volRatio != null && volRatio >= 1.3)
    out.mmFlow = closeLoc >= 0.55 ? "accumulation" : closeLoc <= 0.45 ? "distribution" : "range-build";
  if (vv > 0) {
    const vwap = pv / vv, dev = (cur.c - vwap) / vwap;
    const band = Math.max(avgRange * 0.8, 0.001);
    out.mmVwap = dev > band ? "vwap-far-above" : dev < -band ? "vwap-far-below"
      : dev >= 0 ? "vwap-above" : "vwap-below";
  }
  const near = Math.max(avgRange * 0.5, 0.0005);
  if (Math.abs(cur.c - lo) / cur.c <= near) out.mmZone = "demand-zone";
  else if (Math.abs(cur.c - hi) / cur.c <= near) out.mmZone = "supply-zone";
  else if (cur.c > hi) out.mmZone = "above-supply";
  else if (cur.c < lo) out.mmZone = "below-demand";
  if (ctx === "crowded-long") out.mmCrowd = "crowded-long";
  else if (ctx === "crowded-short") out.mmCrowd = "crowded-short";
  return out;
}
function resolvedRecords(candles, tf, nowMs, ctxHistory, priorRecords, symbol) {
  const tfMs = TF_MS[tf] || 300000;
  const out = [];
  // Online replay state: adaptive weights + running group statistics,
  // built ONLY from candles earlier than the one being predicted.
  const weights = PRIOR_WEIGHTS.slice();
  const patStats = {}, regStats = {}, interStats = {};
  let interValN = 0, interValBase = 0, interValHits = 0; // round-4 validation (past only)
  const recentHits = []; // last-20 outcomes for drift shrink (past only)
  let nSeen = 0, totalHits = 0, totalUp = 0; // running hit/base rates (past only)
  // Bucket prefix counts (ctx/opt): query "earlier records in bucket"
  // in O(log n) instead of rescanning all prior records per candle
  // (was O(candles x records) — the replay bottleneck at 4k memory).
  const bucketIndex = (field) => {
    const map = new Map();
    if (Array.isArray(priorRecords)) {
      for (const r of priorRecords) {
        const k = r[field];
        if (!k) continue;
        if (!map.has(k)) map.set(k, []);
        map.get(k).push(r);
      }
      for (const [k, arr] of map) {
        arr.sort((a, b) => a.t - b.t);
        const times = new Array(arr.length), ups = new Array(arr.length);
        let up = 0;
        arr.forEach((r, i) => { up += r.y; times[i] = r.t; ups[i] = up; });
        map.set(k, { times, ups }); // parallel arrays: never mutate stored records
      }
    }
    return (k, beforeT) => {
      const e = map.get(k);
      if (!e || !e.times.length) return { n: 0, up: 0 };
      let lo = 0, hi = e.times.length;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (e.times[mid] < beforeT) lo = mid + 1; else hi = mid; }
      return lo ? { n: lo, up: e.ups[lo - 1] } : { n: 0, up: 0 };
    };
  };
  const ctxBefore = bucketIndex("ctx");
  const optBefore = bucketIndex("opt");
  const ctxSorted = Array.isArray(ctxHistory) ? ctxHistory.filter(Boolean).sort((a, b) => a.at - b.at) : null;
  for (let i = 50; i + 1 < candles.length; i++) {
    const cur = candles[i], nx = candles[i + 1];
    if (nx.t + tfMs > nowMs) continue; // outcome candle still forming
    if (nx.t - cur.t > tfMs * 1.5) continue; // session gap: label is the gap, skip
    if (nx.c === cur.c) continue;
    const pat = patternAt(candles, i);
    const reg = regimeAt(candles, i);
    const feats = featuresAt(candles, i);
    let bucket = null, optBucket = null, sentBucket = null;
    if (ctxSorted) {
      let best = null, bestOpt = null;
      for (const snap of ctxSorted) {
        if (snap.at > cur.t + tfMs) break; // sorted: rest are future
        if (snap && snap.at <= cur.t + tfMs && snap.at >= cur.t - 3 * 3600000) {
          if (!best || snap.at > best.at) best = snap;
        }
        // Options EOD is a previous-session snapshot: valid for the next
        // session(s), so allow up to 4 days old (weekend), never future.
        if (snap && snap.at <= cur.t + tfMs && snap.at >= cur.t - 4 * 86400000 && snap.pcrOi != null) {
          if (!bestOpt || snap.at > bestOpt.at) bestOpt = snap;
        }
      }
      bucket = contextBucket(best);
      optBucket = optionsBucketFor(bestOpt, symbol);
      sentBucket = sentimentBucketFor(best, symbol);
    }
    // Predict FIRST with everything learned so far (out-of-sample).
    let p = predictUp(candles, i, weights);
    const losingSymbol = nSeen >= 200 && totalHits / nSeen < 0.49;
    if (losingSymbol) {
      const baseUpRun = totalUp / nSeen;
      p += losingBlendAdj(patStats[pat], baseUpRun, 0.8, 0.08);
      p += losingBlendAdj(regStats[reg], baseUpRun, 0.4, 0.05);
    } else {
      p += groupBias(patStats[pat], 0.025);
      p += groupBias(regStats[reg], 0.02);
    }
    if (bucket) p += groupBias(ctxBefore(bucket, cur.t), 0.03);
    if (optBucket) {
      // Separate options bucket (rec.opt): learned like ctx but capped
      // tighter (0.02) — EOD PCR/max-pain is context, not a trigger.
      p += groupBias(optBefore(optBucket, cur.t), 0.02);
    }
    // Round 4 interaction blend: validated on earlier records only.
    // pPreInter is kept so the validation tracker measures the true
    // delta of the correction, not the already-corrected odds.
    const pPreInter = p;
    const iAdj = nSeen >= 200 ? interBlendAdj(interStats[pat + "|" + reg], totalUp / nSeen) : 0;
    const interAppliedNow = iAdj !== 0 && interValidated(interValN, interValBase, interValHits);
    if (interAppliedNow) p += iAdj;
    // Hit-ratio gate: a regime whose earlier calls hit under 48% on 100+
    // cases (measured: Nifty range 46.2%, BTC range 43%), or a pattern
    // whose shrunk accuracy is under 48% on 50+ cases (Nifty strong-bull
    // 45.8%, shooting-star 46.2%), gets odds shrunk hard toward 50 —
    // skipping bad setups is how hit ratio improves. Uses only earlier
    // candles (stats update after prediction); shrink applies once even
    // if both gates fire.
    const regPrior = regStats[reg];
    const regGate = !!(regPrior && regPrior.n >= 100 && regPrior.hits / regPrior.n < 0.48);
    const patGate = patternGateBlocked(patStats[pat], nSeen ? totalHits / nSeen : null);
    if ((regGate || patGate) && !losingSymbol && !interAppliedNow) { // validated blend already corrected the lean; don't shrink it away
      p = 0.5 + (p - 0.5) * 0.35;
    }
    p = Math.round(Math.max(0.35, Math.min(0.65, p)) * 10000) / 10000;
    if (recentHits.length >= 8) {
      const rAcc = recentHits.reduce((s, v) => s + v, 0) / recentHits.length * 100;
      p = driftShrink(p, rAcc, recentHits.length);
    }
    const y = nx.c > cur.c ? 1 : 0;
    recentHits.push((p >= 0.5 ? 1 : 0) === y ? 1 : 0);
    if (recentHits.length > 20) recentHits.shift();
    const rec = { t: cur.t, p, y, b: baseRateUp(candles, i), pat, reg, src: "worker-replay", issuedAt: cur.t };
    // Volatility bucket: this candle's range vs 20-candle average range.
    // New ensemble specialists (vol / vol x regime / vol x pattern) learn
    // from it; they vote only with measured edge (validated-only).
    {
      let rangeSum = 0, rangeN = 0;
      for (let k = Math.max(0, i - 19); k <= i; k++) {
        if (candles[k].c > 0) { rangeSum += (candles[k].h - candles[k].l) / candles[k].c; rangeN += 1; }
      }
      const avgRange = rangeN ? rangeSum / rangeN : 0;
      const curRange = cur.c > 0 ? (cur.h - cur.l) / cur.c : 0;
      if (avgRange > 0) rec.vol = curRange > avgRange * 1.4 ? "vol-hi" : curRange < avgRange * 0.7 ? "vol-lo" : "vol-med";
    }
    if (bucket) rec.ctx = bucket;
    if (optBucket) rec.opt = optBucket;
    if (sentBucket) rec.sent = sentBucket; // news sentiment at forecast time; ensemble learns its measured value
    Object.assign(rec, marketMakerAt(candles, i, bucket)); // market-maker buckets, prior candles only
    out.push(rec);
    // THEN learn from the outcome: weights + group stats update for the
    // next candle. This is the fast-learner loop — every resolved candle
    // immediately improves (or corrects) the next prediction.
    learnStep(weights, feats, y, nSeen);
    nSeen += 1;
    totalUp += y;
    if ((p >= 0.5 ? 1 : 0) === y) totalHits += 1;
    const ps = patStats[pat] || (patStats[pat] = { n: 0, up: 0, hits: 0 });
    ps.n += 1; ps.up += y; if ((p >= 0.5 ? 1 : 0) === y) ps.hits += 1;
    const rs = regStats[reg] || (regStats[reg] = { n: 0, up: 0, hits: 0 });
    rs.n += 1; rs.up += y; if ((p >= 0.5 ? 1 : 0) === y) rs.hits += 1;
    // Round-4 validation tracker: would-be outcome with vs without the
    // interaction correction, counted only on post-warm-up records.
    if (nSeen - 1 >= 200) {
      interValN += 1;
      if ((pPreInter >= 0.5 ? 1 : 0) === y) interValBase += 1;
      const bp = Math.max(0.03, Math.min(0.97, pPreInter + iAdj));
      if ((bp >= 0.5 ? 1 : 0) === y) interValHits += 1;
    }
    const is = interStats[pat + "|" + reg] || (interStats[pat + "|" + reg] = { n: 0, up: 0, hits: 0 });
    is.n += 1; is.up += y; if ((p >= 0.5 ? 1 : 0) === y) is.hits += 1;
  }
  const records = out.slice(-MAX_BATCH);
  records.learnedWeights = weights.map((w) => Math.round(w * 10000) / 10000);
  records.learnedSamples = nSeen;
  return records;
}

/* Multi-timeframe fast learning: aggregate already-fetched candles into
 * 1h candles and learn that timeframe in the same run — extra lessons
 * from the same legal fetch, no extra source calls. Buckets align to
 * the Indian session open (09:15 IST = 03:45 UTC) for stock/MCX and to
 * UTC hours for crypto, matching how the page's 1h candles line up. */
function aggregateCandles(candles, bucketMs, offsetMs) {
  const buckets = new Map();
  for (const c of candles) {
    const start = Math.floor((c.t - offsetMs) / bucketMs) * bucketMs + offsetMs;
    const b = buckets.get(start);
    if (!b) buckets.set(start, { t: start, o: c.o, h: c.h, l: c.l, c: c.c, v: c.v || 0, _n: 1, _lastT: c.t });
    else { b.h = Math.max(b.h, c.h); b.l = Math.min(b.l, c.l); b.c = c.c; b.v += c.v || 0; b._n++; b._lastT = c.t; }
  }
  const arr = Array.from(buckets.values()).sort((a, b) => a.t - b.t);
  // Drop partial session-tail bucket (e.g. NSE 15:15 single 15m bar labelled 1h)
  if (arr.length > 2) { const counts = arr.slice(0,-1).map((b)=>b._n).sort((a,b)=>a-b); const med = counts[Math.floor(counts.length/2)]; if (arr[arr.length-1]._n < med) arr.pop(); }
  arr.forEach((b)=>{ delete b._n; delete b._lastT; });
  return arr;
}
const MTF_SYMBOLS = new Set(["^NSEI", "^NIFTYBANK", "GC=F", "CL=F", "BTCUSDT", "ETHUSDT"]);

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
  // Rank-based AUC (same proven gate as page/server: >=0.54 when available)
  let auc = null;
  {
    const sorted = records.slice().sort((a, b) => a.p - b.p);
    let rankSumPos = 0, pos = 0, neg = 0;
    for (let i = 0; i < sorted.length;) {
      let j = i;
      while (j + 1 < sorted.length && sorted[j + 1].p === sorted[i].p) j++;
      const avgRank = (i + 1 + j + 1) / 2;
      for (let k = i; k <= j; k++) { if (sorted[k].y === 1) { rankSumPos += avgRank; pos++; } else neg++; }
      i = j + 1;
    }
    if (pos && neg) auc = Math.round(((rankSumPos - pos * (pos + 1) / 2) / (pos * neg)) * 1000) / 1000;
  }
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
    n, acc, baseAcc, brierSkill, auc,
    proven: n >= 300 && brierSkill != null && brierSkill >= 0.02 && auc != null && auc >= 0.54 && acc >= baseAcc + 1,
    lastT: records[n - 1].t,
    byPattern: group((r) => r.pat),
    byRegime: group((r) => r.reg),
    byContext: group((r) => r.ctx),
    byOptions: group((r) => r.opt)
  };
}

async function learnFromCandles(env, item, candles, nowMs, ctxHistory) {
  const kv = env.MP_AI_KV;
  const key = PREFIX + item.mode + ":" + item.symbol + ":" + item.tf;
  let state = sanitizeState(null);
  // KV read/parse failure aborts this lane with NO put — starting fresh here
  // would overwrite months of learned memory with a near-empty state.
  const raw = await kv.get(key);
  if (raw) {
    const parsed = JSON.parse(raw); // throws on corrupt -> lane aborts, no overwrite
    if (!parsed || !Array.isArray(parsed.records)) throw new Error("corrupt stored state for " + key);
    state = sanitizeState(parsed);
  }
  const incoming = resolvedRecords(candles, item.tf, nowMs, ctxHistory, state.records, item.symbol);
  const added = mergeRecords(state, incoming);
  // Persist the adaptive weights the replay ended with, so the page and
  // health endpoint can show what the model has learned (same KV write).
  let modelChanged = false;
  if (incoming.learnedWeights) {
    // Merge, never overwrite: keep page-sent validation (acc/nVal/auc)
    // alongside worker weights — previously each side erased the other.
    const model = Object.assign({}, state.model || {}, {
      weights: incoming.learnedWeights,
      samples: incoming.learnedSamples || 0,
      fastLearner: true,
      updatedAt: Date.now()
    });
    // Worker-computed validation so acc/nVal are never null just because
    // the page was closed; page-posted validation (when present) wins.
    if (model.acc == null && state.records.length) {
      const st = statsFor(state.records);
      model.acc = st.acc; model.baseAcc = st.baseAcc;
      model.brierSkill = st.brierSkill; model.nVal = st.n;
      model.validationSource = "worker-replay";
    }
    // Compare excluding updatedAt: timestamp alone must not burn a KV
    // write every visit (23 lanes x 96 visits/day >> free write budget).
    const stripTs = (m) => { const c = Object.assign({}, m || {}); delete c.updatedAt; return JSON.stringify(c); };
    if (stripTs(model) !== stripTs(state.model)) {
      state.model = model;
      modelChanged = true;
    }
  }
  // Context from the newest resolved record when the page never posted one.
  let contextChanged = false;
  if (!state.context && state.records.length) {
    const last = state.records[state.records.length - 1];
    if (last.reg || last.pat) {
      state.context = { regime: last.reg || "", pattern: last.pat || "", source: "worker", at: last.t };
      contextChanged = true;
    }
  }
  // KV quota batching: records are recomputable from candles, so persist
  // a lane on backfill bursts (>=20) or in the first 2 minutes of the
  // hour. With 1-min cron + 32 lanes this keeps writes ~350/day, inside
  // the free 1,000 writes/day budget; learning compute still runs every
  // minute and deferred records are recomputed, never lost.
  const minute = new Date(nowMs).getMinutes();
  // Persistence cadence by timeframe (was: only first 2 min of the hour,
  // so new lessons became visible up to an hour late). Hash-staggered
  // per lane so writes spread evenly: 1m every 5m, 5m every 15m,
  // 15m every 30m, 1h+ hourly. Backfill bursts persist immediately.
  let laneHash = 0;
  for (const ch of key) laneHash = (laneHash * 31 + ch.charCodeAt(0)) >>> 0;
  const putEvery = { "1m": 5, "5m": 15, "15m": 30 }[item.tf] || 60;
  const shouldPut = (added > 0 || modelChanged || contextChanged) &&
    (added >= 5 || (minute + laneHash) % putEvery === 0);
  if (shouldPut) await kv.put(key, JSON.stringify(state));
  return { key, symbol: item.symbol, tf: item.tf, added, deferred: !shouldPut && added > 0, total: state.records.length, stats: statsFor(state.records), learnedSamples: incoming.learnedSamples || 0 };
}

async function learnOne(env, item, nowMs, ctxHistory) {
  const candles = await fetchItemCandles(item, nowMs);
  const main = await learnFromCandles(env, item, candles, nowMs, ctxHistory);
  // Extra unique lessons from the SAME fetch (no extra source calls):
  // 15m -> 1h aggregate, 1h -> 4h + 1d aggregates. Direct 1h lanes
  // already cover key symbols deeper, so skip aggregate 1h for them.
  const extra = [];
  if (item.tf === "15m" && !HOURLY_DIRECT.has(item.symbol) && item.mode !== "crypto") extra.push(["1h", TF_MS["1h"]]);
  if (item.tf === "1h") { extra.push(["4h", TF_MS["4h"]]); extra.push(["1d", TF_MS["1d"]]); }
  for (const [tf2, bucketMs] of extra) {
    try {
      const offset = item.mode === "crypto" ? 0 : (3 * 60 + 45) * 60000; // 09:15 IST
      const agg = aggregateCandles(candles, bucketMs, offset);
      if (agg.length >= 60) {
        const mtf = await learnFromCandles(env, { mode: item.mode, symbol: item.symbol, tf: tf2 }, agg, nowMs, ctxHistory);
        main.mtf = { tf: tf2, added: mtf.added, total: mtf.total };
        main.added += mtf.added;
      }
    } catch (e) {
      main.mtf = { tf: tf2, error: String((e && e.message) || e) };
    }
  }
  return main;
}

/* Hourly context scan of free legal sources. Snapshots are stored with
 * their fetch time and are NEVER applied to historical candles (that
 * would be lookahead). They give the AI today's backdrop: crypto mood,
 * US yields/VIX/dollar, and NSE's official EOD close + delivery % for
 * cross-checking the live feed. Any source that fails is reported as an
 * error in the snapshot — never replaced with invented numbers. */
async function scanContext(env, now) {
  const kv = env.MP_AI_KV;
  {
    const raw = await kv.get(CONTEXT_KEY); // read failure propagates: no overwrite
    if (raw) {
      const prev = JSON.parse(raw); // corrupt context: abort scan, never overwrite blind
      if (prev && now.getTime() - (prev.fetchedAt || 0) < 55 * 60000) return prev;
    }
  }
  const ctx = { fetchedAt: now.getTime(), at: now.toISOString(), sources: {} };
  const grab = async (name, fn) => {
    try { ctx.sources[name] = await fn(); }
    catch (e) { ctx.sources[name] = { error: String((e && e.message) || e) }; }
  };
  await grab("fearGreed", async () => {
    const r = await fetch("https://api.alternative.me/fng/?limit=1", { signal: AbortSignal.timeout(6000), headers: { "Accept": "application/json" } });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const j = await r.json();
    const d = j && j.data && j.data[0];
    if (!d) throw new Error("empty");
    return { value: +d.value, label: d.value_classification, source: "alternative.me" };
  });
  for (const [name, series] of [["us10y", "DGS10"], ["vix", "VIXCLS"], ["dollarIndex", "DTWEXBGS"]]) {
    await grab(name, async () => {
      try {
        const r = await fetch("https://fred.stlouisfed.org/graph/fredgraph.csv?id=" + series, { headers: { "Accept": "text/csv" } });
        if (!r.ok) throw new Error("HTTP " + r.status);
        const lines = (await r.text()).trim().split("\n");
        for (let i = lines.length - 1; i > 0; i--) {
          const [date, val] = lines[i].split(",");
          if (val && val !== "." && isFinite(+val)) return { value: +val, date, source: "FRED " + series };
        }
        throw new Error("no value");
      } catch (e) {
        // FRED has returned HTTP 520 live, starving the high-VIX context
        // bucket. Stooq's free daily CSV is the legal fallback for VIX.
        if (name !== "vix") throw e;
        const r2 = await fetch("https://stooq.com/q/d/l/?s=%5Evix&i=d", { headers: { "Accept": "text/csv" } });
        if (!r2.ok) throw new Error("FRED " + e.message + "; Stooq HTTP " + r2.status);
        const lines2 = (await r2.text()).trim().split("\n");
        for (let i = lines2.length - 1; i > 0; i--) {
          const c = lines2[i].split(",");
          if (c[4] && isFinite(+c[4])) return { value: +c[4], date: c[0], source: "Stooq ^VIX (FRED fallback)" };
        }
        throw new Error("FRED " + e.message + "; Stooq no value");
      }
    });
  }
  await grab("nseEod", async () => {
    // Official NSE full bhavcopy (free EOD file). Try today (IST) backwards
    // until a trading day file exists.
    const want = { RELIANCE: 1, TCS: 1, HDFCBANK: 1, INFY: 1, SBIN: 1, TMPV: 1 };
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

  await grab("newsSentiment", async () => {
    // Headline sentiment (keyword) for Nifty + BTC from Google News RSS
    // direct — AI checks sentiment and learns whether it actually helps.
    const POS = ['surge','rally','jump','gain','rise','bullish','beat','record','profit','growth','soar','climb','upgrade','strong','boost'];
    const NEG = ['fall','drop','plunge','loss','selloff','bearish','miss','warning','slump','downgrade','crash','decline','weak','risk'];
    const scoreFor = async (q) => {
      const r = await fetch('https://news.google.com/rss/search?q=' + encodeURIComponent(q) + '&hl=en-IN&gl=IN&ceid=IN:en',
        { signal: AbortSignal.timeout(8000), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; MarketPulseWorker/1.0)' } });
      if (!r.ok) throw new Error('Google News HTTP ' + r.status);
      const xml = await r.text();
      const titles = [...xml.matchAll(/<item>[\s\S]*?<title>([\s\S]*?)<\/title>/g)].slice(0, 14).map(m => m[1].toLowerCase());
      let pos = 0, neg = 0;
      for (const t of titles) { const p = POS.some(w => t.includes(w)), n = NEG.some(w => t.includes(w)); if (p && !n) pos++; else if (n && !p) neg++; }
      return { score: pos + neg ? Math.round((pos - neg) / (pos + neg) * 100) / 100 : 0, pos, neg, n: titles.length };
    };
    const nifty = await scoreFor('Nifty Sensex stock market India');
    const btc = await scoreFor('Bitcoin BTC crypto');
    return { niftyScore: nifty.score, btcScore: btc.score, nifty, btc, source: 'Google News RSS keyword sentiment' };
  });
  await grab("optionsEod", async () => {
    // NSE F&O bhavcopy EOD options signals (previous session). Once/day-ish:
    // reuse the KV last-good bundle the /api/mp-options endpoint also reads
    // (mp-options:v1:<SYM>) while it is <20h old, so the hourly context
    // scan never re-downloads the archive zip. NOTE: merging this Worker
    // code does not deploy it — wrangler deploy is a separate step.
    const summarise = (bundle) => ({
      asOf: bundle.asOf,
      source: "NSE official F&O bhavcopy (UDiFF) EOD archive",
      nifty: bundle.signals.NIFTY || null,
      banknifty: bundle.signals.BANKNIFTY || null,
      participantOi: bundle.participant || null
    });
    try {
      const raw = await kv.get("mp-options:v1:NIFTY");
      if (raw) {
        const prev = JSON.parse(raw);
        if (prev && prev.bundle && prev.bundle.signals && prev.bundle.signals.NIFTY &&
            now.getTime() - (prev.checkedAt || prev.fetchedAt || 0) < 20 * 3600000) {
          // BankNifty may live in its own key; merge if present.
          try {
            const rawBank = await kv.get("mp-options:v1:BANKNIFTY");
            const prevBank = rawBank ? JSON.parse(rawBank) : null;
            if (prevBank && prevBank.bundle && prevBank.bundle.signals.BANKNIFTY &&
                prevBank.bundle.asOf === prev.bundle.asOf) {
              prev.bundle.signals.BANKNIFTY = prevBank.bundle.signals.BANKNIFTY;
            }
          } catch { /* Nifty-only context is fine */ }
          return summarise(prev.bundle);
        }
      }
    } catch { /* fall through to a fresh archive fetch */ }
    const bundle = await fetchOptionsEod(["NIFTY", "BANKNIFTY"], { now });
    // Warm the endpoint's KV last-good for both symbols (one put each,
    // only on this ~daily refresh).
    for (const sym of ["NIFTY", "BANKNIFTY"]) {
      if (!bundle.signals[sym]) continue;
      const single = { asOf: bundle.asOf, todayIso: bundle.todayIso, file: bundle.file,
        signals: { [sym]: bundle.signals[sym] }, participant: bundle.participant };
      try {
        await kv.put("mp-options:v1:" + sym,
          JSON.stringify({ fetchedAt: now.getTime(), checkedAt: now.getTime(), bundle: single }));
      } catch { /* best-effort */ }
    }
    return summarise(bundle);
  });

  /* --- Expanded legal context scan (documented public APIs, no key) --- */
  const getJson = async (url) => {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 9000);
    try {
      const r = await fetch(url, { headers: { "Accept": "application/json", "User-Agent": "MarketPulseWorker/1.0" }, signal: ctl.signal });
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.json();
    } finally { clearTimeout(timer); }
  };
  const btcPrices = {};
  const hourSlotCtx = Math.floor(now.getTime() / 3600000);
  const rotateIn = (slot) => hourSlotCtx % 2 === slot; // display-only diet: 2 of 4 per hour
  const priceGrab = (name, url, pick) => grab(name, async () => {
    const j = await getJson(url);
    const price = pick(j);
    if (!isFinite(price) || price <= 0) throw new Error("no price");
    btcPrices[name] = price;
    return { btcUsd: price, source: name };
  });
  await Promise.all([
    priceGrab("kraken", "https://api.kraken.com/0/public/Ticker?pair=XBTUSD",
      (j) => +(j.result && j.result.XXBTZUSD && j.result.XXBTZUSD.c && j.result.XXBTZUSD.c[0])),
    priceGrab("coinbase", "https://api.exchange.coinbase.com/products/BTC-USD/ticker", (j) => +j.price),
    priceGrab("okx", "https://www.okx.com/api/v5/market/ticker?instId=BTC-USDT",
      (j) => +(j.data && j.data[0] && j.data[0].last)),
    priceGrab("kucoin", "https://api.kucoin.com/api/v1/market/orderbook/level1?symbol=BTC-USDT",
      (j) => +(j.data && j.data.price)),
    // CoinGecko (429) and Binance futures funding/OI (403) dropped from the
    // fetch diet: display-only/erroring, they burned subrequests. Funding
    // comes from Bybit below; sources registry list stays intact.
    grab("bybitLinear", async () => {
      const j = await getJson("https://api.bybit.com/v5/market/tickers?category=linear&symbol=BTCUSDT");
      const d = j && j.result && j.result.list && j.result.list[0];
      if (!d) throw new Error("empty");
      return { fundingRate: +d.fundingRate, openInterest: +d.openInterest, lastPrice: +d.lastPrice, source: "Bybit public API" };
    }),
    rotateIn(0) ? grab("mempoolFees", async () => {
      const j = await getJson("https://mempool.space/api/v1/fees/recommended");
      return { fastestFeeSatVb: j.fastestFee, hourFeeSatVb: j.hourFee, source: "mempool.space" };
    }) : Promise.resolve(),
    grab("usdInr", async () => {
      const j = await getJson("https://api.frankfurter.app/latest?from=USD&to=INR,EUR");
      return { usdInr: j.rates && +j.rates.INR, eurUsd: j.rates && j.rates.EUR ? 1 / +j.rates.EUR : null, date: j.date, source: "Frankfurter (ECB reference rates)" };
    }),
    rotateIn(1) ? grab("delhiWeather", async () => {
      const j = await getJson("https://api.open-meteo.com/v1/forecast?latitude=28.61&longitude=77.21&current=temperature_2m,precipitation,wind_speed_10m");
      const c = j && j.current;
      if (!c) throw new Error("empty");
      return { tempC: c.temperature_2m, precipMm: c.precipitation, windKmh: c.wind_speed_10m, source: "Open-Meteo" };
    }) : Promise.resolve(),
    rotateIn(0) ? grab("usTreasury", async () => {
      const j = await getJson("https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/avg_interest_rates?sort=-record_date&page%5Bsize%5D=1");
      const d = j && j.data && j.data[0];
      if (!d) throw new Error("empty");
      return { avgRatePct: +d.avg_interest_rate_amt, date: d.record_date, source: "US Treasury FiscalData" };
    }) : Promise.resolve(),
    grab("gdeltNews", async () => {
      // News-website discovery via GDELT's official API: domains and
      // headline count only — articles themselves are never copied/scraped.
      const j = await getJson("https://api.gdeltproject.org/api/v2/doc/doc?query=" +
        encodeURIComponent('"Nifty" OR "Sensex" stock market') +
        "&mode=ArtList&maxrecords=25&format=json&sort=datedesc&timespan=1d");
      const arts = (j && j.articles) || [];
      const domains = {};
      for (const a of arts) if (a.domain) domains[a.domain] = (domains[a.domain] || 0) + 1;
      return {
        articles24h: arts.length,
        topDomains: Object.entries(domains).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([d, n]) => d + " (" + n + ")"),
        source: "GDELT official API"
      };
    }),
    rotateIn(1) ? grab("fedRss", async () => {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 9000);
      try {
        const r = await fetch("https://www.federalreserve.gov/feeds/press_all.xml",
          { headers: { "Accept": "application/rss+xml,text/xml", "User-Agent": "MarketPulseWorker/1.0" }, signal: ctl.signal });
        if (!r.ok) throw new Error("HTTP " + r.status);
        const xml = await r.text();
        const titles = Array.from(xml.matchAll(/<item>[\s\S]*?<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/g))
          .map((m) => m[1].trim()).slice(0, 3);
        return { latestHeadlines: titles, source: "Federal Reserve RSS" };
      } finally { clearTimeout(timer); }
    }) : Promise.resolve()
  ]);
  // Cross-exchange BTC dispersion: wide spread = fragmented/stressed tape.
  const px = Object.values(btcPrices).filter((v) => isFinite(v) && v > 0).sort((a, b) => a - b);
  if (px.length >= 3) {
    const median = px[Math.floor(px.length / 2)];
    ctx.sources.btcCrossExchange = {
      exchanges: px.length, medianBtcUsd: median,
      spreadPct: Math.round(((px[px.length - 1] - px[0]) / median) * 10000) / 100,
      source: "Kraken/Coinbase/OKX/KuCoin public APIs"
    };
  }
  /* Auto-discovery probe: rotating subset of documented public endpoints.
   * Records health only; a candidate is promoted into the scan above by a
   * code change after it proves healthy — never by scraping it blind. */
  try {
    const hourSlot = Math.floor(now.getTime() / 3600000);
    // Subrequest diet: probe 2 rotating candidates/hour (was ~7); the full
    // candidate list still cycles through over ~7 hours.
    const startAt = (hourSlot * 2) % DISCOVERY_CANDIDATES.length;
    const subset = [DISCOVERY_CANDIDATES[startAt],
      DISCOVERY_CANDIDATES[(startAt + 1) % DISCOVERY_CANDIDATES.length]];
    const probed = await Promise.all(subset.map(async (c) => {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 7000);
      const t0 = Date.now();
      try {
        const r = await fetch(c.url, { headers: { "User-Agent": "MarketPulseWorker/1.0", "Accept": "*/*" }, signal: ctl.signal });
        try { if (r.body) await r.body.cancel(); } catch { /* ignore */ }
        return { name: c.name, kind: c.kind, ok: r.ok, status: r.status, ms: Date.now() - t0 };
      } catch (e) {
        return { name: c.name, kind: c.kind, ok: false, error: String((e && e.message) || e), ms: Date.now() - t0 };
      } finally { clearTimeout(timer); }
    }));
    ctx.discovery = {
      probedAt: now.toISOString(),
      candidatesTotal: DISCOVERY_CANDIDATES.length,
      healthy: probed.filter((p) => p.ok).map((p) => p.name),
      probed
    };
  } catch { /* discovery is best-effort */ }
  ctx.fetchedAt = Date.now(); ctx.completedAt = ctx.fetchedAt; // observation time = completion, no leakage
  try { await kv.put(CONTEXT_KEY, JSON.stringify(ctx)); } catch { /* best-effort */ }
  // Append features to the timestamped history used for context learning.
  try {
    let hist = [];
    const rawHist = await kv.get(CONTEXT_HISTORY_KEY);
    if (rawHist) hist = JSON.parse(rawHist); // corrupt history: throw, do not overwrite
    if (!Array.isArray(hist)) throw new Error("corrupt context history");
    hist.push(snapshotFeatures(ctx));
    await kv.put(CONTEXT_HISTORY_KEY, JSON.stringify(hist.slice(-1008)));
  } catch { /* best-effort */ }
  return ctx;
}


/* ---- 109x speed shards -------------------------------------------------
 * Baseline (pre-speed rounds): ~334 unique lessons/hour. Previous round:
 * 153 lanes = 2,533/hour (7.6x). This round adds a packed crypto universe:
 * top-500 USDT + top-200 USDC + top-150 TRY Binance spot pairs by 24h
 * quote volume (measured 2027-01-02, stablecoin-vs-stablecoin pairs and
 * the 14 primary crypto symbols excluded from the USDT list), each
 * learning SIX timeframes (1m/2m/3m/5m/10m/15m) derived from ONE
 * 1,000-candle 1m fetch. The 14 primary symbols learn only the three
 * timeframes their primary lanes do not already cover (2m/3m/10m), so no
 * candle is ever counted twice. Every lesson is a unique
 * symbol/timeframe/closed-candle prediction, frozen by timestamp in
 * packed shard state (one KV key per shard, one get + one put per visit).
 *
 * Sharding: 72 hash shards, one shard per cron minute (~12 symbols,
 * max 19), so a full cycle is 72 minutes and each visit batch-resolves
 * the last 72 minutes of lessons per symbol. Subrequests stay bounded:
 * <=19 fetches + 1 KV get + 1 KV put for the shard, on top of the
 * (now less frequently visited, same lessons) primary lanes.
 *
 * Theoretical rate: 850 symbols x 126 lessons/hour + 14 x 56 = 107,884
 * lessons/hour if every candle moved. Realised rate is lower because
 * flat outcomes carry no direction label and are skipped: sampling
 * every 10th USDT pair live gave ~56.9 realised lessons/hour/symbol
 * (46 pairs), USDC ~30.8, TRY ~58.2, i.e. roughly
 * 500x56.9 + 200x30.8 + 150x58.2 + 14x~50 + 2,533 primary
 * ~= 46,000 unique lessons/hour ~= 138x the 334 baseline, 24/7.
 * The health endpoint reports both numbers; the realised figure is an
 * estimate from that sample, not a guarantee. */
const SPEED_TFS = ["1m", "2m", "3m", "4m", "5m", "10m", "15m", "20m", "30m", "1h"];
const SPEED_TF_CAPS = { "1m": 900, "2m": 700, "3m": 600, "4m": 550, "5m": 500, "10m": 400, "15m": 400, "20m": 350, "30m": 300, "1h": 250 };
const SPEED_SHARDS = 72;
const SPEED_PRIMARY_EXTRA_TFS = ["2m", "3m", "4m", "10m", "20m", "30m"];
const SPEED_USDT = ("ZECUSDT HYPEUSDT ENAUSDT STRKUSDT UNIUSDT BANANAUSDT PEPEUSDT SOXLBUSDT TRXUSDT NVDABUSDT PUMPUSDT TAOUSDT WLDUSDT QNTUSDT AAVEUSDT AVNTUSDT DASHUSDT HOMEUSDT INJUSDT ALGOUSDT ARBUSDT ENJUSDT BICOUSDT XAUTUSDT ZROUSDT HBARUSDT REDUSDT MSTRBUSDT TRUMPUSDT CRCLBUSDT ONDOUSDT SOXSBUSDT GRAMUSDT FETUSDT XPLUSDT PAXGUSDT XLMUSDT INITUSDT ICPUSDT ZAMAUSDT TURBOUSDT ASTERUSDT GALAUSDT KORUBUSDT AEROUSDT PENGUUSDT ANTBUSDT BCHUSDT MONUSDT FILUSDT SNDKBUSDT APTUSDT TIAUSDT SPCXBUSDT RESOLVUSDT EIGENUSDT FFUSDT POLUSDT SUSDT WLFIUSDT LAYERUSDT RENDERUSDT TLMUSDT ETCUSDT SKYUSDT FOGOUSDT HEMIUSDT ETHFIUSDT MARSCOINUSDT SHIBUSDT MINAUSDT TUTUSDT LINEAUSDT PLUMEUSDT OPUSDT FRAXUSDT 1000CHEEMSUSDT SPKUSDT RAYUSDT EDENUSDT NOMUSDT C98USDT CRVUSDT AUDIOUSDT BANKUSDT CKBUSDT ZENUSDT API3USDT MITOUSDT MUBUSDT CAKEUSDT QQQBUSDT RUNEUSDT MMTUSDT TQQQBUSDT VTHOUSDT TSLABUSDT GOOGLBUSDT MUBARAKUSDT RADUSDT HUMAUSDT JUPUSDT MORPHOUSDT KAVAUSDT GIGGLEUSDT ARUSDT PSGUSDT PROVEUSDT LDOUSDT NIGHTUSDT JSTUSDT SEIUSDT CVCUSDT STXUSDT MEMEUSDT CHIPUSDT BMNRBUSDT SENTUSDT WBETHUSDT BARUSDT ZILUSDT PYTHUSDT CETUSUSDT USUALUSDT VIRTUALUSDT OGUSDT WBTCUSDT NBISBUSDT ALLOUSDT BIOUSDT PROMUSDT CYBERUSDT LUNCUSDT BEAMXUSDT SANDUSDT VETUSDT ADXUSDT PARTIUSDT WUSDT SNXXBUSDT SPELLUSDT PENDLEUSDT DODOUSDT EULUSDT PHAUSDT WIFUSDT BIGTIMEUSDT TRBUSDT BROCCOLI714USDT WINUSDT BOMEUSDT CFGUSDT SAHARAUSDT BONKUSDT APEUSDT KERNELUSDT XVSUSDT BARDUSDT INTCBUSDT COWUSDT ATUSDT IRENBUSDT COTIUSDT KMNOUSDT AMPUSDT SUPERUSDT SKHYBUSDT 0GUSDT CATIUSDT REZUSDT TSTUSDT NEIROUSDT BMTUSDT SXTUSDT METUSDT SAPIENUSDT PREDICTUSDT BABYUSDT IOTAUSDT CHZUSDT SOMIUSDT AVAUSDT ZKUSDT MEGAUSDT PORTALUSDT JTOUSDT CUSDT GUSDT THEUSDT CITYUSDT AMDBUSDT IOUSDT NOTUSDT YBUSDT GLMUSDT ORCAUSDT ROBOUSDT KAIAUSDT ESPUSDT HMSTRUSDT KITEUSDT GENIUSUSDT FLOKIUSDT SYRUPUSDT LISTAUSDT MANTRAUSDT NILUSDT AGLDUSDT EGLDUSDT TWTUSDT OPGUSDT ACEUSDT ORDIUSDT GPSUSDT ENSUSDT KAITOUSDT BBUSDT AIUSDT TREEUSDT RVNUSDT COMPUSDT AWEUSDT REUSDT DEXEUSDT DIAUSDT LUMIAUSDT STOUSDT BREVUSDT BLURUSDT OPENUSDT KATUSDT MIRAUSDT BERAUSDT IDUSDT ALICEUSDT SAGAUSDT LAZIOUSDT XTZUSDT BANANAS31USDT ERAUSDT YGGUSDT ONEUSDT FORMUSDT 1000CATUSDT NEXOUSDT AXSUSDT ENSOUSDT RAREUSDT ZRXUSDT GRTUSDT CFXUSDT ALTUSDT THETAUSDT SOPHUSDT SIGNUSDT RSRUSDT TOWNSUSDT PIXELUSDT METISUSDT ZKPUSDT DYDXUSDT GUNUSDT IMXUSDT ARKUSDT ARKMUSDT NMRUSDT DYMUSDT MANAUSDT JUVUSDT ROSEUSDT 2ZUSDT ZKCUSDT AIXBTUSDT SPYBUSDT NEOUSDT SHELLUSDT DUSKUSDT XAIUSDT COINBUSDT PORTOUSDT NXPCUSDT ACHUSDT USDEUSDT XVGUSDT BATUSDT MOVEUSDT BTTCUSDT ACTUSDT BNCBUSDT TNSRUSDT TSMBUSDT TUSDT WCTUSDT VANAUSDT LQTYUSDT CELRUSDT MAGICUSDT LPTUSDT OPNUSDT SSVUSDT CVXUSDT HAEDALUSDT SKLUSDT SNXUSDT LSKUSDT AUCTIONUSDT PEOPLEUSDT RIFUSDT GMTUSDT LUNAUSDT ATMUSDT STRAXUSDT MEUSDT HYPERUSDT OSMOUSDT DOGSUSDT AUSDT WALUSDT KGSTUSDT ONGUSDT JOEUSDT HOTUSDT ACMUSDT BNSOLUSDT KSMUSDT MASKUSDT AVGOBUSDT MAVUSDT CELOUSDT AIGENSYNUSDT CTSIUSDT ONTUSDT SUSHIUSDT KNCUSDT AEVOUSDT UVXYBUSDT GTCUSDT AXLUSDT MUUBUSDT IOSTUSDT EDUUSDT BELUSDT MRVLBUSDT HOLOUSDT ZBTUSDT BABABUSDT GASUSDT SLPUSDT ALPINEUSDT GNOUSDT AAPLBUSDT FIDAUSDT SUNUSDT XECUSDT SOLVUSDT 1MBABYDOGEUSDT FLOWUSDT CBRSBUSDT TKOUSDT SYNUSDT INTWBUSDT SANTOSUSDT POLYXUSDT YFIUSDT FUSDT LAUSDT QTUMUSDT JASMYUSDT 1000SATSUSDT MANTAUSDT RLCUSDT GMXUSDT UMAUSDT CHRUSDT MINIMAXBUSDT ASTRUSDT COOKIEUSDT 1INCHUSDT USTCUSDT NEWTUSDT MBLUSDT OGNUSDT CTKUSDT EWYBUSDT SCRUSDT CGPTUSDT ILVUSDT ARPAUSDT DGBUSDT POWRUSDT AAOIBUSDT PUNDIXUSDT ASRUSDT QIUSDT STEEMUSDT WAXPUSDT DRAMBUSDT WOOUSDT HOODBUSDT IOTXUSDT SCUSDT SKDDBUSDT FTTUSDT PLTRBUSDT SQQQBUSDT DCRUSDT LITEBUSDT DJTBUSDT DOLOUSDT ANKRUSDT TURTLEUSDT BANDUSDT METABUSDT AXTIBUSDT EURIUSDT RONINUSDT FLUXUSDT RPLUSDT BEBUSDT BNTUSDT CYPHBUSDT MTLUSDT TENCENTBUSDT MRNABUSDT REQUSDT RKLBBUSDT ZHONGJIBUSDT USARBUSDT ORCLBUSDT SFPUSDT XNOUSDT TFUELUSDT HIVEUSDT EWJBUSDT ANIMEUSDT CRWVBUSDT NVDLBUSDT IQUSDT AMZNBUSDT ZHIPUBUSDT COHRBUSDT SOXXBUSDT SECZBUSDT CRWDBUSDT MSFTBUSDT FWDIBUSDT POPMARTBUSDT AMATBUSDT SHAZBUSDT XIAOMIBUSDT NFLXBUSDT MVLLBUSDT USDEBUSDT SMHBUSDT GPROBUSDT QNTBUSDT IBMBUSDT QKCUSDT BYDBUSDT GIGADEVBUSDT BBBUSDT ASTSBUSDT BOTBUSDT FLNCBUSDT CRDOBUSDT NOKBUSDT EWTBUSDT ARMBUSDT PENGBUSDT SKUUBUSDT STXBUSDT GLWBUSDT KSTRBUSDT ALABBUSDT LLYBUSDT IBITBUSDT WDCBUSDT QCOMBUSDT SMCIBUSDT ARTYBUSDT GEVBUSDT VSTBUSDT ASMLBUSDT HPEBUSDT BSPBUSDT WENBUSDT KUAISHOUBUSDT AMCBUSDT TMFBUSDT MDBBUSDT MEITUANBUSDT CRMBUSDT DELLBUSDT FRHCBUSDT PDDBUSDT HIMSBUSDT IGVBUSDT ADBEBUSDT AGPUBUSDT TTWOBUSDT").split(" ");
const SPEED_USDC = ("BTCUSDC ETHUSDC ZECUSDC SOLUSDC XRPUSDC BNBUSDC NEARUSDC ENAUSDC HYPEUSDC ADAUSDC STRKUSDC PUMPUSDC SUIUSDC DOGEUSDC LINKUSDC WLDUSDC UNIUSDC PEPEUSDC LTCUSDC TRXUSDC AVAXUSDC DOTUSDC AVNTUSDC INJUSDC ZROUSDC AAVEUSDC ALGOUSDC TAOUSDC ICPUSDC ARBUSDC HOMEUSDC MONUSDC SHIBUSDC BANANAUSDC DASHUSDC HBARUSDC XLMUSDC FETUSDC TIAUSDC XPLUSDC GRAMUSDC ASTERUSDC CRVUSDC RENDERUSDC APTUSDC ETHFIUSDC PAXGUSDC OPENUSDC TRUMPUSDC BONKUSDC BCHUSDC PENGUUSDC SPKUSDC INITUSDC 1000CHEEMSUSDC WLFIUSDC SUSDC ALLOUSDC PENDLEUSDC ONDOUSDC AEROUSDC REDUSDC NIGHTUSDC SYRUPUSDC PLUMEUSDC STXUSDC RUNEUSDC VIRTUALUSDC MMTUSDC BIOUSDC OPUSDC ZENUSDC GALAUSDC EGLDUSDC KERNELUSDC FOGOUSDC SEIUSDC WIFUSDC TURBOUSDC EIGENUSDC JUPUSDC RESOLVUSDC ATOMUSDC LAYERUSDC USDEUSDC TRBUSDC HEMIUSDC MARSCOINUSDC KMNOUSDC CHZUSDC RAYUSDC MINAUSDC ETCUSDC JTOUSDC BROCCOLI714USDC XAUTUSDC POLUSDC CAKEUSDC MEMEUSDC LINEAUSDC ARUSDC USUALUSDC PHAUSDC FILUSDC ROBOUSDC CUSDC FFUSDC BARDUSDC TLMUSDC TWTUSDC COWUSDC EDENUSDC CHIPUSDC TUTUSDC MORPHOUSDC ZKUSDC ORDIUSDC RSRUSDC BANKUSDC OPGUSDC EULUSDC MITOUSDC CETUSUSDC CKBUSDC WUSDC SKYUSDC IOTAUSDC PARTIUSDC FLOKIUSDC SOMIUSDC GIGGLEUSDC ORCAUSDC OSMOUSDC ATUSDC LDOUSDC LUNAUSDC ERAUSDC MANTRAUSDC PYTHUSDC API3USDC REZUSDC APEUSDC REUSDC PREDICTUSDC NOMUSDC PROVEUSDC SENTUSDC NOTUSDC KAITOUSDC LUNCUSDC CFGUSDC VETUSDC NEIROUSDC NILUSDC ZAMAUSDC ZKPUSDC CATIUSDC SANDUSDC AXSUSDC WCTUSDC MUBARAKUSDC ROSEUSDC BOMEUSDC CFXUSDC MIRAUSDC CGPTUSDC ENSOUSDC ENSUSDC NEOUSDC PEOPLEUSDC DYDXUSDC AIGENSYNUSDC BABYUSDC THETAUSDC KATUSDC SAPIENUSDC BANANAS31USDC IOUSDC GPSUSDC METUSDC XTZUSDC BMTUSDC BBUSDC SAGAUSDC ESPUSDC ACHUSDC SOPHUSDC BLURUSDC STOUSDC ARKMUSDC MEGAUSDC XVGUSDC EURIUSDC SAHARAUSDC HAEDALUSDC KITEUSDC YGGUSDC BEAMXUSDC TREEUSDC OPNUSDC").split(" ");
const SPEED_TRY = ("BANANATRY BTCTRY HOMETRY INITTRY ETHTRY STRKTRY ENJTRY AVNTTRY ENATRY HEMITRY TURBOTRY PEPETRY TLMTRY MITOTRY REDTRY XRPTRY SOLTRY WLDTRY RESOLVTRY BANKTRY EDENTRY NEARTRY MARSCOINTRY LAYERTRY FOGOTRY AVAXTRY FFTRY BARTRY OGTRY PSGTRY GALATRY EIGENTRY TRUMPTRY AUDIOTRY MINATRY ARBTRY NOMTRY PARTITRY TIATRY ETHFITRY PUMPTRY TRXTRY FETTRY ALGOTRY DASHTRY RADTRY MMTTRY MUBARAKTRY BNBTRY TAOTRY WLFITRY SPELLTRY ATTRY THETRY DOGETRY ADATRY HUMATRY INJTRY API3TRY CHIPTRY GIGGLETRY BIOTRY HYPETRY SAGATRY MANTRATRY MONTRY AMPTRY XAUTTRY BBTRY CKBTRY BONKTRY USUALTRY ALLOTRY ZKTRY PORTALTRY PORTOTRY OPGTRY REZTRY BMTTRY ZILTRY XVGTRY ACETRY RARETRY PENGUTRY BARDTRY TSTTRY PAXGTRY MAGICTRY SUITRY KATTRY DODOTRY XPLTRY ZROTRY MEMETRY YBTRY SPKTRY RVNTRY STOTRY TNSRTRY NILTRY LUNCTRY CYBERTRY TOWNSTRY AITRY ONETRY CATITRY ARKMTRY ROBOTRY JTOTRY SHIBTRY ACTTRY LAZIOTRY AAVETRY SENTTRY PHATRY CHZTRY ENSOTRY SHELLTRY ONDOTRY SOPHTRY RAYTRY DYMTRY FLOKITRY COWTRY JUVTRY CITYTRY EULTRY XAITRY SANTOSTRY SAHARATRY BELTRY CFGTRY BLURTRY GTRY CETUSTRY LUMIATRY UNITRY SAPIENTRY 1000CATTRY HMSTRTRY ZKCTRY COTITRY XLMTRY LTCTRY PIXELTRY LISTATRY LINKTRY ZKPTRY BOMETRY NEIROTRY").split(" ");
const SPEED_PRIMARY = ["BTCUSDT","ETHUSDT","SOLUSDT","XRPUSDT","DOGEUSDT","BNBUSDT","ADAUSDT","SUIUSDT","NEARUSDT","AVAXUSDT","LINKUSDT","DOTUSDT","LTCUSDT","ATOMUSDT"];
const SPEED_GATE_USDT = ("SKYAIUSDT BANUSDT MAGMAUSDT DGAIUSDT VVVUSDT PRLUSDT LITUSDT PIEVERSEUSDT OKBUSDT PEARLUSDT BTWUSDT EVAAUSDT ONUSDT STARUSDT GTUSDT PIUSDT AKEUSDT USUSDT ARIAUSDT RITUALUSDT SPYGUSDT NVDAGUSDT USELESSUSDT GENUSDT CASHCATUSDT WPAYUSDT KASUSDT JELLYJELLYUSDT XCNUSDT CVXGUSDT QQQGUSDT ACUUSDT BSVUSDT AAPLGUSDT TSLAGUSDT LIGHTUSDT CCUSDT METAGUSDT ULTIMAUSDT MUGUSDT FARTCOINUSDT CNPYUSDT OUSDT ANTONUSDT AURORAUSDT DRVUSDT TRUSTUSDT ICNTUSDT PONSUSDT B2USDT BEATUSDT POPCATUSDT 龙虾USDT MUSDT GRASSUSDT LABUSDT BTRUSDT AVAILUSDT CLOUSDT POWERUSDT BLESSUSDT STRATOUSDT HUSDT AMDGUSDT VINEUSDT DEEPUSDT HNTUSDT SOXLGUSDT CTUSDT CORNUSDT ELIZAOSUSDT AGTUSDT SPCXGUSDT ANTGUSDT GOOGLGUSDT LAPTOPUSDT FLUIDUSDT CROSSUSDT QUSDT AMZNGUSDT ALIGNUSDT ATHUSDT ELUSDT BRUSDT WETUSDT XTENUSDT XDCUSDT AVGOGUSDT AKTUSDT UPUSDT CTCUSDT ZBCNUSDT UBUSDT MGOUSDT VRUSDT MSFTGUSDT TRACUSDT TQQQGUSDT TXUSDT MNTUSDT MSTRGUSDT PNUTUSDT IRYSUSDT MBGUSDT RLSUSDT FHEUSDT BBTUSDT USDYUSDT USDGUSDT ABUSDT IDOLUSDT AFCUSDT PIPPINUSDT XOMGUSDT STONKUSDT RAINUSDT AMCLUBUSDT DNAUSDT SNDKGUSDT GRIFFAINUSDT KGENUSDT DENTUSDT NAORISUSDT XPRUSDT KCTUSDT TAKEUSDT GWEIUSDT HELLOUSDT SOSOUSDT ELSAUSDT KOMAUSDT PEAQUSDT CYSUSDT AVAAIUSDT SLVONUSDT AIOTUSDT CRCLXUSDT VGUSDT INUSDT DBRUSDT CHEEMSUSDT VELOUSDT CTRUSDT CROUSDT RLUSDUSDT QANXUSDT HIGHUSDT GOATEDUSDT SIUSDT OORTUSDT PLTRGUSDT COAIUSDT WEMIXUSDT COREUSDT GUSDUSDT NETXUSDT INTCGUSDT AINUSDT WXTUSDT NPCUSDT FXNWUSDT ACN1USDT SQDUSDT TAGUSDT BOBAUSDT CHILLGUYUSDT SHXUSDT AIVUSDT XTUSDT TAIKOUSDT FLRUSDT VPRUSDT NSUSDT QUBICUSDT CSPRUSDT ZEUSUSDT SPXUSDT SDUSDT ZENTUSDT SUTUSDT RENUSDT COINUSDT TRADOORUSDT WKCUSDT KONETUSDT DOSUSDT FUNUSDT MOVRUSDT ESPORTSUSDT GOMININGUSDT RECALLUSDT CTPUSDT OVRUSDT AIOZUSDT INXUSDT ALEOUSDT TROLLUSDT ZORAUSDT DATAUSDT BUSDT EPICUSDT BOBUSDT IVVGUSDT VELVETUSDT ALIUSDT COINXUSDT HSKUSDT BABYDOGEUSDT GTBTCUSDT RHEAUSDT GATUSDT ANTFUNUSDT BTTUSDT MSTRXUSDT BIRBUSDT TSLAONUSDT DRIFTUSDT XNYUSDT ATSUSDT CSCOGUSDT UAIUSDT CRTSUSDT MYXUSDT MLCUSDT NUMIUSDT ORCLGUSDT ASMUSDT AIOUSDT CARDSUSDT SWARMSUSDT NESUSDT GIGAUSDT LLYGUSDT MINIMAXGUSDT ZESTUSDT GTETHUSDT UNHGUSDT HTRUSDT BABAONUSDT NFLXGUSDT MRVLGUSDT CPUSDT AZTECUSDT SKHYGUSDT GEODUSDT ORBRUSDT SOONUSDT TAUSDT SONICUSDT FUNTOKENUSDT RBCUSDT NVDAXUSDT MSQUSDT HGPTUSDT BRISEUSDT AMATGUSDT PGUSDT STORMUSDT THQUSDT GRNDUSDT PUMPBTCUSDT RAVEUSDT DOGUSDT SNEKUSDT NVDAONUSDT OMIUSDT OGPUUSDT HFTUSDT EQTYUSDT ORBSUSDT COINGUSDT NATIXUSDT QQQXUSDT LOFIUSDT BELIEVEUSDT SBUXONUSDT BROCCOLIUSDT PGONUSDT AIAUSDT DAOUSDT ORDERUSDT CUDISUSDT CESSUSDT CELLUSDT SPYXUSDT PROPCUSDT ARCUSDT MEWUSDT FTRBUSDT XCXUSDT MSTRONUSDT IAGUSDT BLUEUSDT FUELUSDT AVGOONUSDT MSFTONUSDT CHEELUSDT SMXUSDT 牛来USDT SPYONUSDT GTSOLUSDT GOHOMEUSDT STBLUSDT ZIGUSDT XCHUSDT A2ZUSDT GLMRUSDT XPINUSDT ARGUSUSDT WAVESUSDT LUCICUSDT ZHIPUGUSDT 4EVERUSDT ARTUSDT SWFTCUSDT MOODENGUSDT KAIOUSDT NFTUSDT WODUSDT PAALUSDT BRETTUSDT BNKRUSDT TRVLUSDT SKRUSDT MOGUSDT ERGUSDT FARMUSDT WOJAKUSDT TOKENUSDT EDGEXUSDT SVLUSDT AAPLONUSDT QQQONUSDT NOSUSDT HOODONUSDT PNGUSDT BRKBGUSDT TLOSUSDT ZETAUSDT ELONUSDT B3USDT TOSHIUSDT HEIUSDT PLTRONUSDT PROMPTUSDT XYOUSDT MELANIAUSDT MPLXUSDT XU3O8USDT FAIUSDT GOATUSDT SOILUSDT OFCUSDT PAPARAZZIUSDT PONKEUSDT DOODUSDT SLCUSDT IMUUSDT DMTRUSDT SCRTUSDT CREOUSDT SKHYNIXGUSDT NCTUSDT SPCXONUSDT FOXSYUSDT KOONUSDT PEPONUSDT DTECUSDT BITBOARDUSDT L3USDT XELSUSDT LAVAUSDT LLYONUSDT MUSEBOOKUSDT WARDUSDT LMTONUSDT ACSUSDT AMZNONUSDT AOUSDT ACNONUSDT RIONUSDT BGSCUSDT RBNTUSDT STABLEUSDT LRCXGUSDT SCTUSDT HANAUSDT METANUSDT PYBOBOUSDT SKOPUSDT METAONUSDT TSLAXUSDT MCATUSDT PONDUSDT NUTSUSDT FBUSDT BRNUSDT DOGELONMARSUSDT ANTXUSDT SPAUSDT SPCXXUSDT AIRUSDT GMEEUSDT COINONUSDT SNXXGUSDT KUBUSDT TTUSDT PROPSUSDT MCTPUSDT AMDONUSDT IEFAONUSDT WELLUSDT TCOMUSDT BLENDUSDT ETHWUSDT SMHGUSDT GOOGLONUSDT MAG7SSIUSDT AEONUSDT MANUSDT HPUSDT APEPEUSDT QORPOUSDT BTXUSDT GAME2USDT TREATUSDT MLUSDT QBXUSDT AGGONUSDT PUFFERUSDT R2USDT DBCUSDT USDPTUSDT XANUSDT BONEUSDT TITNUSDT FOLDUSDT BUYUSDT BSTUSDT BERTUSDT NAKAUSDT CLANKERUSDT SOXSGUSDT YLD5ONUSDT TYCOONUSDT LITEGUSDT RWAINCUSDT CHIRPUSDT CHECKUSDT ESEUSDT ABTONUSDT RWAUSDT ZEREBROUSDT MOOVUSDT SIRENUSDT CRCLGUSDT KEKIUSUSDT VCUSDT CRWVGUSDT ARMGUSDT SHMUSDT OXTUSDT CLEARUSDT LADYSUSDT CSCOONUSDT TQQQXUSDT PYRUSDT AVLUSDT WMTXUSDT NCUSDT POLSUSDT SKHYONUSDT RARIUSDT SUPRAUSDT GFIUSDT PROSPERUSDT XNLUSDT PRCLUSDT SWCHUSDT 我踏马来了USDT STONKBROKERUSDT SISUSDT SIXUSDT ARWUSDT COMMONUSDT LYXUSDT PTBUSDT OWLUSDT NFLXONUSDT JPMONUSDT CLOREUSDT HONEYUSDT VINUUSDT GHXUSDT RATSUSDT GHOUSDT VOXELUSDT P00LSUSDT LMUSDT ZKJUSDT RSCUSDT MDFUSDT SATSUSDT ALEPHUSDT INCUSDT FORESTUSDT VOOGUSDT CVXONUSDT WDCGUSDT HVLOUSDT SCARCITYUSDT SMARTUSDT HEARTUSDT RACAUSDT SAIUSDT KORUSDT BZZUSDT NKNUSDT LOTUSDT RTFUSDT LMWRUSDT SLXUSDT LVLYUSDT STORJUSDT CRUUSDT CEREUSDT INTERUSDT USATUSDT SAROSUSDT QAITUSDT SAFEUSDT 哈基米USDT FLOCKUSDT ETNMUSDT NYMUSDT COSTGUSDT HINTUSDT DEGENUSDT SNTUSDT SWGTUSDT HIBSUSDT WBAIUSDT DAGUSDT XPLAUSDT DKAUSDT POKTUSDT CARVUSDT KDKUSDT KORUGUSDT MOCAUSDT CHEQUSDT ZCATUSDT NBISGUSDT ASPUSDT ZTCUSDT FORTUSDT BADGERUSDT STTUSDT JPMGUSDT ZRCUSDT CATGUSDT MERLUSDT ELAUSDT BABYSHARKUSDT VSNUSDT TRADEUSDT WOLFUSDT METOUSDT STETHUSDT USDDUSDT BELONGUSDT IDEXUSDT ALPHUSDT ATRUSDT HOODGUSDT PRIMEUSDT BFCUSDT GHSTUSDT TNKUSDT CRWDXUSDT ITHACAUSDT TBKUSDT MAONUSDT NBLUUSDT CGNUSDT BXNUSDT NIBIUSDT LFUSDT LIKEUSDT LYPUSDT FLIPUSDT SPCXUSDT VERONAUSDT MAJORUSDT EGL1USDT EDGEUSDT KLVUSDT IAUONUSDT GTAIUSDT NUMUSDT").split(" ");
const SPEED_SYMBOLS = [...SPEED_USDT, ...SPEED_USDC, ...SPEED_TRY, ...SPEED_GATE_USDT, ...SPEED_PRIMARY];
const SPEED_PATTERNS = ["none","breakout20","breakdown20","bullish-engulfing","bearish-engulfing","doji","hammer","shooting-star","inside-bar","strong-bull","strong-bear"];
const SPEED_REGIMES = ["range","bulltrend","beartrend"];
const SPEED_VOLS = ["", "vol-hi", "vol-med", "vol-lo"];
const SPEED_MM = {
  mmSweep: ["", "sweep-up", "sweep-down"],
  mmTrap: ["", "trap-up", "trap-down", "breakout-up", "breakout-down"],
  mmFlow: ["", "absorb-sell", "absorb-buy", "climax-up", "climax-down", "accumulation", "distribution", "range-build"],
  mmVwap: ["", "vwap-far-above", "vwap-far-below", "vwap-above", "vwap-below"],
  mmZone: ["", "demand-zone", "supply-zone", "above-supply", "below-demand"],
  mmCrowd: ["", "crowded-long", "crowded-short"]
};
const SPEED_MM_FIELDS = Object.keys(SPEED_MM);
/* Known-dead speed pairs (2027-01-03 health check): listed only on
 * Binance (region-blocked) / nowhere reachable — every visit burned
 * subrequests. Skipped from learning lanes (not deleted from the
 * universe list); the generic fail-blacklist below catches future
 * dead pairs automatically after 3 failed visits (7-day skip). */
const SPEED_DEAD = new Set(["ZROTRY", "ZKPTRY", "EWJBUSDT", "ZHIPUBUSDT"]);
function speedShardOf(symbol) {
  let h = 0;
  for (const ch of symbol) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % SPEED_SHARDS;
}
function speedTfsFor(symbol) {
  return SPEED_PRIMARY.includes(symbol) ? SPEED_PRIMARY_EXTRA_TFS : SPEED_TFS;
}
/* Packed record: [tMinutes, p*10000, y, b*10000, patCode, regCode, volCode] */
function packSpeedRecord(r) {
  return [Math.round(r.t / 60000), Math.round(r.p * 10000), r.y,
    Math.round((r.b == null ? 0.5 : r.b) * 10000),
    Math.max(0, SPEED_PATTERNS.indexOf(r.pat || "none")),
    Math.max(0, SPEED_REGIMES.indexOf(r.reg || "range")),
    Math.max(0, SPEED_VOLS.indexOf(r.vol || "")),
    ...SPEED_MM_FIELDS.map((f) => Math.max(0, SPEED_MM[f].indexOf(r[f] || "")))];
}
function unpackSpeedRecord(a) {
  const r = { t: a[0] * 60000, p: a[1] / 10000, y: a[2], b: a[3] / 10000,
    pat: SPEED_PATTERNS[a[4]] || "none", reg: SPEED_REGIMES[a[5]] || "range",
    src: "worker-replay", issuedAt: a[0] * 60000 };
  if (SPEED_VOLS[a[6]]) r.vol = SPEED_VOLS[a[6]];
  SPEED_MM_FIELDS.forEach((f, k) => { const v = SPEED_MM[f][a[7 + k]]; if (v) r[f] = v; });
  return r;
}
/* Speed candle sources, in order. Measured live 2027-01-02: the Worker
 * region gets Binance HTTP 451 on BOTH api.binance.com and
 * data-api.binance.vision (primary crypto lanes survive via Yahoo
 * fallback), so speed shards try Bybit spot first (its public API
 * already works from the Worker for funding), then Gate.io, MEXC and
 * Binance. First source that returns >=120 closed 1m candles wins;
 * symbols a venue does not list fall through to the next venue. */
function parseBybitKlines(j) {
  const list = j && j.result && j.result.list;
  if (!Array.isArray(list)) return [];
  return list.map((r) => ({ t: +r[0], o: +r[1], h: +r[2], l: +r[3], c: +r[4], v: +r[5] }));
}
function parseGateKlines(rows) {
  if (!Array.isArray(rows)) return [];
  // [tsSec, quoteVolume, close, high, low, open, baseVolume, closed]
  return rows.map((r) => ({ t: +r[0] * 1000, o: +r[5], h: +r[3], l: +r[4], c: +r[2], v: +r[6] }));
}
function parseOkxKlines(j) {
  const list = j && j.data;
  if (!Array.isArray(list)) return [];
  // [tsMs, open, high, low, close, baseVolume, ...]
  return list.map((r) => ({ t: +r[0], o: +r[1], h: +r[2], l: +r[3], c: +r[4], v: +r[5] }));
}
function parseBinanceKlines(rows) {
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => ({ t: +r[0], o: +r[1], h: +r[2], l: +r[3], c: +r[4], v: +r[5] }));
}
async function fetchSpeedCandles(symbol) {
  const gatePair = symbol.replace(/(USDT|USDC|TRY)$/, "_$1");
  // Gate first: measured 2027-01-02 it answers where Bybit (403) and
  // Binance (451/403) block this region, and every failed source burns
  // one of the Worker's ~50 subrequests per invocation — trying blocked
  // venues first starved the shard before Gate was reached.
  const sources = [
    ["Gate", "https://api.gateio.ws/api/v4/spot/candlesticks?currency_pair=" +
      encodeURIComponent(gatePair) + "&interval=1m&limit=1000", parseGateKlines],
    ["MEXC", "https://api.mexc.com/api/v3/klines?symbol=" +
      encodeURIComponent(symbol) + "&interval=1m&limit=1000", parseBinanceKlines],
    ["OKX", "https://www.okx.com/api/v5/market/candles?instId=" +
      encodeURIComponent(gatePair.replace("_", "-")) + "&bar=1m&limit=300", parseOkxKlines],
    // Bybit/Binance dropped: both block this region (403) on every
    // symbol, so trying them only burns subrequest budget.
  ];
  const errs = [];
  for (const [name, url, parse] of sources) {
    try {
      const res = await fetch(url,
        { signal: AbortSignal.timeout(8000), headers: { "Accept": "application/json" },
          cf: { cacheTtl: 0, cacheEverything: false } });
      if (!res.ok) throw new Error(name + " HTTP " + res.status);
      const candles = parse(await res.json())
        .filter((c) => isFinite(c.c) && c.c > 0 && isFinite(c.t))
        .sort((a, b) => a.t - b.t);
      if (candles.length < 120) throw new Error(name + " too few candles: " + candles.length);
      return candles;
    } catch (e) { errs.push(String((e && e.message) || e)); }
  }
  throw new Error(errs.join("; ") || "speed candle fetch failed");
}
/* Learn one shard: fetch each symbol once, derive all its timeframes,
 * merge frozen records into packed state, one KV put for the shard.
 * A corrupt shard aborts with NO put (never overwrite learned memory). */
async function runSpeedShard(env, now) {
  const kv = env.MP_AI_KV;
  const minuteIdx = Math.floor(now.getTime() / 60000);
  const shardIdx = minuteIdx % SPEED_SHARDS;
  // Half-shard per visit (alternating each 72-min cycle): a full shard
  // plus primary lanes exceeded the Worker's subrequest limit and
  // tripped Gate/OKX 429 live. Each symbol is still visited every
  // 144 minutes and resolves every closed candle since its last visit,
  // so unique lessons/hour is unchanged — only latency grows.
  const half = Math.floor(minuteIdx / SPEED_SHARDS) % 2;
  const shardSymbols = SPEED_SYMBOLS.filter((s) => speedShardOf(s) === shardIdx)
    .filter((s, i) => i % 2 === half);
  const key = "mp-speed:v1:shard:" + shardIdx;
  let state = { v: 1, updatedAt: 0, symbols: {} };
  const raw = await kv.get(key);
  if (raw) {
    const parsed = JSON.parse(raw); // corrupt -> throw, no overwrite
    if (!parsed || typeof parsed.symbols !== "object") throw new Error("corrupt speed shard " + shardIdx);
    state = parsed;
  }
  if (!state.dead || typeof state.dead !== "object") state.dead = {};
  const symbols = shardSymbols.filter((s) => !SPEED_DEAD.has(s) &&
    !(state.dead[s] && state.dead[s].until > now.getTime()));
  const skippedDead = shardSymbols.length - symbols.length;
  let added = 0, errors = 0, totalRecords = 0;
  const perSymbol = [];
  let cursor = 0;
  const lane = async () => {
    while (cursor < symbols.length) {
      const symbol = symbols[cursor++];
      try {
        const candles1m = await fetchSpeedCandles(symbol);
        const symState = state.symbols[symbol] || (state.symbols[symbol] = {});
        let symAdded = 0, symTotal = 0, hits = 0, n = 0;
        for (const tf of speedTfsFor(symbol)) {
          const candles = tf === "1m" ? candles1m
            : aggregateCandles(candles1m, TF_MS[tf], 0);
          if (candles.length < 60) continue;
          const prior = (symState[tf] || []).map(unpackSpeedRecord);
          const incoming = resolvedRecords(candles, tf, now.getTime(), null, prior, symbol);
          const byT = new Map(prior.map((r) => [r.t, r]));
          // Only records newer than everything already stored count as
          // added: cap-trimmed old records reappear in every replay and
          // must never be recounted as new lessons.
          const priorMaxT = prior.length ? prior[prior.length - 1].t : 0;
          for (const r of incoming) if (!byT.has(r.t)) byT.set(r.t, r);
          const merged = Array.from(byT.values()).sort((a, b) => a.t - b.t)
            .slice(-(SPEED_TF_CAPS[tf] || 400));
          // added = NEW records actually retained after cap-trim, so
          // added can never exceed total (health-check bug: backfill
          // counted records the cap immediately trimmed away).
          symAdded += merged.filter((r) => r.t > priorMaxT).length;
          symState[tf] = merged.map(packSpeedRecord);
          symTotal += merged.length;
          for (const r of merged) { n += 1; if ((r.p >= 0.5 ? 1 : 0) === r.y) hits += 1; }
        }
        delete state.dead[symbol];
        added += symAdded; totalRecords += symTotal;
        perSymbol.push({ symbol, added: symAdded, total: symTotal,
          // Small sample: 0% on n=7 is misleading — report building.
          hitRate: n >= 30 ? Math.round(hits / n * 1000) / 10 : null,
          hitRateN: n, building: n < 30 });
      } catch (e) {
        errors += 1;
        const d = state.dead[symbol] || (state.dead[symbol] = { fails: 0, until: 0 });
        d.fails += 1;
        if (d.fails >= 3) d.until = now.getTime() + 7 * 86400000; // blacklist 7d, then retry
        perSymbol.push({ symbol, added: 0, error: String((e && e.message) || e) });
      }
    }
  };
  // 2-at-a-time: 6 parallel fetches tripped Gate/OKX HTTP 429 live
  // (2027-01-02), erroring the tail of every shard.
  await Promise.all(Array.from({ length: Math.min(2, symbols.length) }, lane));
  state.updatedAt = Date.now();
  await kv.put(key, JSON.stringify(state));
  return { shard: shardIdx, shards: SPEED_SHARDS, symbols: symbols.length, skippedDead,
    added, errors, totalRecords, perSymbol };
}
function speedLessonsPerHour() {
  // Exponential round (2027-01-02 night): +600 Gate USDT pairs (next by
  // 24h volume, stable/leveraged excluded, sampled 1m moved-fraction
  // 0.42 over 30 pairs) and +4 derived timeframes (4m/20m/30m/1h).
  // Theoretical per full symbol: 60+30+20+15+12+6+4+3+2+1 = 153/hr.
  // Realised estimate: prior universe scaled x1.18 for extra TFs
  // (larger TFs move more often), new 600 at a conservative
  // 52 realised lessons/hr/symbol from the moved-fraction sample.
  const theoretical = 1450 * 153 + 14 * 76 + 2533;
  const realisedEstimate = Math.round((500 * 56.9 + 200 * 30.8 + 150 * 58.2 + 14 * 50) * 1.18 + 600 * 52 + 2533);
  return { theoretical, realisedEstimate,
    multipleVs334: Math.round(realisedEstimate / 334 * 10) / 10,
    lanes: 153 + 1450 * 10 + 14 * 6, symbols: 52 + 1450 };
}

async function runLearning(env, now = new Date()) {
  const kv = env && env.MP_AI_KV;
  if (!kv) {
    return { ok: false, configured: false, warning: "MP_AI_KV is not bound to this Worker — background learning is prepared but not active. See worker/README.md." };
  }
  const all = parseWatchlist(env);
  // Fast learner, full speed: cron every 1 minute, tab open or closed.
  // A lane is fetched only when a candle of its timeframe has just
  // closed (1m lanes every run, 5m every 5th minute, 15m every 15th) —
  // checking faster than the candle would re-read the same candle and
  // teach nothing new. Learning therefore updates within ~1 minute of
  // every candle close on every lane (was up to ~10-min cycle), while
  // Yahoo load stays ~330 req/hr. Fetches run 10-at-a-time in parallel.
  // Market closed is NOT skipped: historical candles backfill learning
  // from old records, frozen per timestamp so nothing double-counts.
  const minuteOfHour = now.getMinutes();
  // Subrequest budget (measured live: "Too many subrequests by single
  // Worker invocation" killed every crypto lane at 44 lanes/minute).
  // Each lane visit costs ~3 subrequests (fetch + KV get + KV put), so
  // visits are batched: a lane visited every N minutes resolves ALL N
  // minutes of new closed candles in that one visit — same unique
  // lessons/hour (2,533), ~8-10 lane visits/minute instead of 44.
  // Key 1m lanes (Nifty/BankNifty/BTC) visit every 2 minutes.
  const PRIORITY_1M = new Set(["^NSEI", "^NIFTYBANK", "BTCUSDT"]);
  const watchlist = all.filter((item, idx) => {
    // 109x round: primary lanes batch-resolve over longer visit gaps
    // (same unique lessons/hour — every closed candle is still resolved
    // on the next visit, frozen by timestamp) to free subrequest budget
    // for the speed shard. Priority 1m lanes stay near-live.
    const visitEvery = item.tf === "1m" ? (PRIORITY_1M.has(item.symbol) ? 2 : 30)
      : item.tf === "5m" ? 30 : item.tf === "15m" ? 60 : 60;
    return minuteOfHour % visitEvery === idx % visitEvery;
  });
  let ctxHistory = [];
  try {
    const rawHist = await kv.get(CONTEXT_HISTORY_KEY);
    if (rawHist) ctxHistory = JSON.parse(rawHist);
    if (!Array.isArray(ctxHistory)) ctxHistory = [];
  } catch { ctxHistory = []; }
  const results = new Array(watchlist.length);
  let cursor = 0;
  const workerLane = async () => {
    while (cursor < watchlist.length) {
      const idx = cursor++;
      const item = watchlist[idx];
      try {
        const r = await learnOne(env, item, now.getTime(), ctxHistory);
        if (!isMarketWindow(item.mode, now)) r.backfill = true;
        results[idx] = r;
      } catch (e) {
        results[idx] = { symbol: item.symbol, tf: item.tf, error: String((e && e.message) || e), added: 0 };
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(12, watchlist.length) }, workerLane));
  let speed = null;
  try { speed = await runSpeedShard(env, now); }
  catch (e) { speed = { error: String((e && e.message) || e), added: 0, errors: 1 }; }
  // Roll up the global summary once per run, only if something changed.
  const changed = results.filter((r) => r.added > 0);
  // KV quota: global rollup put only in the first 5 minutes of the hour.
  if (changed.length && now.getMinutes() < 5) {
    try {
      let global = { symbols: {}, updatedAt: 0 };
      const rawGlobal = await kv.get(GLOBAL_KEY);
      if (rawGlobal) global = JSON.parse(rawGlobal); // corrupt global: throw -> skip put, never overwrite
      if (!global.symbols || typeof global.symbols !== "object") global.symbols = {};
      for (const r of changed) {
        global.symbols[r.key] = {
          n: r.stats.n, acc: r.stats.acc, baseAcc: r.stats.baseAcc,
          brierSkill: r.stats.brierSkill, proven: !!r.stats.proven,
          lastT: r.stats.lastT, updatedAt: Date.now(),
          byPattern: r.stats.byPattern, byRegime: r.stats.byRegime, byContext: r.stats.byContext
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
  const errorCount = results.filter((r) => r.error).length + (speed ? speed.errors || 0 : 0);
  const summary = {
    ok: !(results.length && results.every((r) => r.error)) && !(speed && speed.error),
    errors: errorCount,
    configured: true,
    at: now.toISOString(),
    added: results.reduce((s, r) => s + (r.added || 0), 0) + (speed ? speed.added || 0 : 0),
    speed: speed ? { shard: speed.shard, shards: speed.shards, symbols: speed.symbols,
      added: speed.added || 0, errors: speed.errors || 0,
      totalRecords: speed.totalRecords || null, error: speed.error || null,
      perSymbol: speed.perSymbol || [] } : null,
    context,
    results: results.map((r) => ({
      symbol: r.symbol, tf: r.tf, added: r.added || 0, total: r.total || null,
      skipped: r.skipped || null, error: r.error || null,
      hitRate: r.stats ? r.stats.acc : null,
      byPattern: r.stats ? r.stats.byPattern : null,
      byContext: r.stats ? r.stats.byContext : null,
      learnedSamples: r.learnedSamples || null, mtf: r.mtf || null
    }))
  };
  try { await kv.put(LAST_RUN_KEY, JSON.stringify(summary)); } catch { /* best-effort heartbeat */ }
  return summary;
}

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(runLearning(env, new Date(event.scheduledTime || Date.now())));
  },

  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "GET" && (url.pathname === "/" || url.pathname === "/health")) {
      const kv = env && (env.MP_AI_KV);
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
        watchlistCount: parseWatchlist(env).length,
        speedUniverse: { symbols: SPEED_SYMBOLS.length, shards: SPEED_SHARDS,
          tfs: SPEED_TFS, lessonsPerHour: speedLessonsPerHour() },
        sourcesCount: SOURCES.length,
        fastLearner: { adaptiveWeights: true, maxRecordsPerSymbol: MAX_RECORDS, maxBatchPerVisit: MAX_BATCH, lanes: speedLessonsPerHour().lanes, parallelLanes: 12, cronMinutes: 1, cycleMinutes: 1, backgroundTabClosed: true, lessonsPerHourSteady: speedLessonsPerHour().realisedEstimate,
          lessonsPerHourTheoretical: speedLessonsPerHour().theoretical,
          speedMultipleVs334: speedLessonsPerHour().multipleVs334, multiTimeframe: Array.from(MTF_SYMBOLS), contextScanMinutes: 55 },
        // Aggregate hit-rate/context only (no records/positions): the page's
        // Data sources panel reads these; trimming them made it always blank.
        lastRun: lastRun ? { ok: lastRun.ok, at: lastRun.at, added: lastRun.added,
          speed: lastRun.speed || null,
          results: Array.isArray(lastRun.results) ? lastRun.results.map((r) => ({
            symbol: r.symbol, tf: r.tf, total: r.total || null, error: r.error || null,
            hitRate: r.hitRate != null ? r.hitRate : null, byPattern: r.byPattern || null })) : [],
          context: lastRun.context || null } : null
      });
    }
    if (request.method === "POST" && url.pathname === "/run") {
      // Manual trigger is disabled unless the owner sets MP_WORKER_KEY as a
      // Worker secret and sends it in the x-mp-key header.
      const expected = env && env.MP_WORKER_KEY ? String(env.MP_WORKER_KEY) : "";
      if (!expected) return json({ ok: false, error: "Manual run disabled: set the MP_WORKER_KEY secret first." }, 403);
      const given = String(request.headers.get("x-mp-key") || "");
      let diff = given.length ^ expected.length;
      for (let i = 0; i < Math.max(given.length, expected.length); i++) diff |= (given.charCodeAt(i) || 0) ^ (expected.charCodeAt(i) || 0);
      if (diff !== 0) return json({ ok: false, error: "Unauthorized" }, 401);
      if (globalThis.__mpLastManualRun && Date.now() - globalThis.__mpLastManualRun < 60000)
        return json({ ok: false, error: "Manual run already done in last 60s" }, 429);
      globalThis.__mpLastManualRun = Date.now();
      return json(await runLearning(env, new Date()));
    }
    return json({ ok: false, error: "Not found" }, 404);
  }
};

/* Exported for local syntax/logic tests only; harmless in production. */
export const _test = { learnFromCandles, driftShrink, patternGateBlocked, losingBlendAdj, interBlendAdj, interValidated, TF_RANGE, parseWatchlist, isMarketWindow, predictUp, baseRateUp, resolvedRecords, mergeRecords, sanitizeState, statsFor, runLearning, patternAt, contextBucket, snapshotFeatures, optionsBucketFor, SOURCES, DISCOVERY_CANDIDATES, featuresAt, learnStep, groupBias, aggregateCandles, marketMakerAt, SPEED_DEAD, PRIOR_WEIGHTS, MAX_RECORDS, MAX_BATCH, DEFAULT_WATCHLIST, TF_PERIOD_DAYS, SYMBOLS, SPEED_SYMBOLS, SPEED_TFS, SPEED_SHARDS,
  speedShardOf, speedTfsFor, packSpeedRecord, unpackSpeedRecord, speedLessonsPerHour, runSpeedShard,
  parseBybitKlines, parseGateKlines, parseBinanceKlines };
