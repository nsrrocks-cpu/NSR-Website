/* Same-origin TradingView scanner relay for MarketPulse Pro.
   Proxies real-time NSE / BSE / US stock & index quotes (POST) and MCX futures
   quotes (GET) from scanner.tradingview.com with zero caching so the browser
   gets fresh exchange ticks every second without CORS or Origin header issues. */

import { rateLimit } from "./_guard.js";

const ALLOWED_MARKETS = new Set(["india", "america"]);

function jsonNoStore(body, status = 200) {
  return new Response(body, {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store, no-cache, must-revalidate",
      "pragma": "no-cache"
    }
  });
}

const ALLOWED_ORIGINS = new Set(["natwarrathore.in", "www.natwarrathore.in", "natwar-creative-world.pages.dev"]);
const ALLOWED_FIELDS = new Set(["close","change","high","low","volume","name","description","exchange","update_mode","open","prev_close_price"]);
function originOk(request) {
  const o = request.headers.get("origin") || request.headers.get("referer") || "";
  try { return ALLOWED_ORIGINS.has(new URL(o).hostname); } catch { return false; }
}
export async function onRequestGet({ request }) {
  if (!originOk(request)) return jsonNoStore(JSON.stringify({ error: "Forbidden origin" }), 403);
  const limited = rateLimit(request, "mp-tv", 240, 60000);
  if (limited) return limited;
  const sp = new URL(request.url).searchParams;
  const symbol = (sp.get("symbol") || "").trim();
  const fields = (sp.get("fields") || "close,change,high,low,volume").trim();
  if (!symbol || !/^[A-Z0-9_.:!-]{2,32}$/i.test(symbol)) {
    return jsonNoStore(JSON.stringify({ error: "Invalid symbol" }), 400);
  }
  const safeFields = fields.split(",").map((f) => f.trim()).filter((f) => ALLOWED_FIELDS.has(f)).slice(0, 12).join(",") || "close";
  const url = `https://scanner.tradingview.com/symbol?symbol=${encodeURIComponent(symbol)}&fields=${encodeURIComponent(safeFields)}`;
  try {
    const upstream = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(8000),
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
        "Accept": "application/json",
        "Origin": "https://www.tradingview.com",
        "Referer": "https://www.tradingview.com/"
      },
      cf: { cacheTtl: 0, cacheEverything: false }
    });
    const text = await upstream.text();
    if (text.length > 1024 * 1024) return jsonNoStore(JSON.stringify({ error: "Upstream response too large" }), 502);
    return jsonNoStore(text, upstream.status);
  } catch (err) {
    return jsonNoStore(JSON.stringify({ error: "Upstream failed" }), 502);
  }
}

export async function onRequestPost({ request }) {
  if (!originOk(request)) return jsonNoStore(JSON.stringify({ error: "Forbidden origin" }), 403);
  const limited = rateLimit(request, "mp-tv", 240, 60000);
  if (limited) return limited;
  const market = (new URL(request.url).searchParams.get("market") || "india").toLowerCase();
  if (!ALLOWED_MARKETS.has(market)) {
    return jsonNoStore(JSON.stringify({ error: "Market not allowed" }), 403);
  }
  const rawBody = await request.text();
  let parsedBody;
  try { parsedBody = JSON.parse(rawBody); } catch { parsedBody = null; }
  if (!rawBody || rawBody.length > 4096 || !parsedBody || typeof parsedBody !== "object" || Array.isArray(parsedBody)) {
    return jsonNoStore(JSON.stringify({ error: "Invalid payload" }), 400);
  }
  // Validate scanner query shape: only tickers + allowed columns, no arbitrary filters/sort relay.
  const tickers = parsedBody.symbols && Array.isArray(parsedBody.symbols.tickers) ? parsedBody.symbols.tickers.filter((t)=>typeof t==='string' && /^[A-Z0-9_.:!-]{2,32}$/i.test(t)).slice(0,20) : [];
  const cols = Array.isArray(parsedBody.columns) ? parsedBody.columns.filter((c)=>ALLOWED_FIELDS.has(c)).slice(0,12) : [];
  if (!tickers.length || !cols.length) return jsonNoStore(JSON.stringify({ error: "Invalid scanner query" }), 400);
  const safeBody = JSON.stringify({ symbols: { tickers }, columns: cols });
  try {
    const upstream = await fetch(`https://scanner.tradingview.com/${market}/scan`, { redirect: "manual", signal: AbortSignal.timeout(8000),
      method: "POST",
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
        "Content-Type": "application/json",
        "Accept": "application/json",
        "Origin": "https://www.tradingview.com",
        "Referer": "https://www.tradingview.com/"
      },
      body: safeBody,
      cf: { cacheTtl: 0, cacheEverything: false }
    });
    const text = await upstream.text();
    if (text.length > 1024 * 1024) return jsonNoStore(JSON.stringify({ error: "Upstream response too large" }), 502);
    return jsonNoStore(text, upstream.status);
  } catch (err) {
    return jsonNoStore(JSON.stringify({ error: "Upstream failed" }), 502);
  }
}
