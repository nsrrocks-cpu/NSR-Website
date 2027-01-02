/* Same-origin TradingView scanner relay for MarketPulse Pro.
   Proxies real-time NSE / BSE / US stock & index quotes (POST) and MCX futures
   quotes (GET) from scanner.tradingview.com with zero caching so the browser
   gets fresh exchange ticks every second without CORS or Origin header issues. */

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

export async function onRequestGet({ request }) {
  const sp = new URL(request.url).searchParams;
  const symbol = (sp.get("symbol") || "").trim();
  const fields = (sp.get("fields") || "close,change,high,low,volume").trim();
  if (!symbol || !/^[A-Z0-9_.:!-]{2,32}$/i.test(symbol)) {
    return jsonNoStore(JSON.stringify({ error: "Invalid symbol" }), 400);
  }
  const safeFields = fields.split(",").map((f) => f.trim()).filter((f) => /^[a-z_]+$/i.test(f)).slice(0, 12).join(",") || "close";
  const url = `https://scanner.tradingview.com/symbol?symbol=${encodeURIComponent(symbol)}&fields=${encodeURIComponent(safeFields)}`;
  try {
    const upstream = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
        "Accept": "application/json",
        "Origin": "https://www.tradingview.com",
        "Referer": "https://www.tradingview.com/"
      },
      cf: { cacheTtl: 0, cacheEverything: false }
    });
    return jsonNoStore(await upstream.text(), upstream.status);
  } catch (err) {
    return jsonNoStore(JSON.stringify({ error: err?.message || "Upstream failed" }), 502);
  }
}

export async function onRequestPost({ request }) {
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
  try {
    const upstream = await fetch(`https://scanner.tradingview.com/${market}/scan`, {
      method: "POST",
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
        "Content-Type": "application/json",
        "Accept": "application/json",
        "Origin": "https://www.tradingview.com",
        "Referer": "https://www.tradingview.com/"
      },
      body: rawBody,
      cf: { cacheTtl: 0, cacheEverything: false }
    });
    return jsonNoStore(await upstream.text(), upstream.status);
  } catch (err) {
    return jsonNoStore(JSON.stringify({ error: err?.message || "Upstream failed" }), 502);
  }
}
