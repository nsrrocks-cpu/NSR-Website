/* Same-origin market-data relay for MarketPulse Pro.
   Yahoo Finance does not send CORS headers to browsers, so the embedded app
   calls /api/market?url=<yahoo-url> and this Cloudflare Pages Function fetches
   it server-side. Only query1/query2.finance.yahoo.com may be proxied.
   No edge or browser caching so 1-second live sync always receives fresh quotes. */

import { rateLimit } from "./_guard.js";

const YAHOO_HOSTS = /^(query1|query2)\.finance\.yahoo\.com$/;

const ALLOWED_ORIGINS = new Set(["natwarrathore.in", "www.natwarrathore.in", "natwar-creative-world.pages.dev"]);
function originOk(request) {
  const o = request.headers.get("origin") || request.headers.get("referer") || "";
  try { return ALLOWED_ORIGINS.has(new URL(o).hostname); } catch { return false; }
}
export async function onRequestGet({ request }) {
  if (!originOk(request)) return new Response("Forbidden origin", { status: 403 });
  const limited = rateLimit(request, "mp-market", 240, 60000);
  if (limited) return limited;
  const target = new URL(request.url).searchParams.get("url");
  if (!target) return new Response("Missing url", { status: 400 });

  let parsed;
  try { parsed = new URL(target); } catch { return new Response("Invalid url", { status: 400 }); }
  if (parsed.protocol !== "https:" || !YAHOO_HOSTS.test(parsed.hostname) || parsed.port || parsed.username || parsed.password || !/^\/(v8\/finance\/chart\/|v1\/finance\/search$)/.test(parsed.pathname)) {
    return new Response("Only Yahoo Finance hosts are allowed", { status: 403 });
  }

  // Query allowlist: only params the page actually uses.
  const ALLOWED_Q = new Set(["interval","range","period1","period2","includePrePost","events","q","quotesCount","newsCount","listsCount","enableFuzzyQuery","quotesQueryId","multiQuoteQueryId","newsQueryId","enableCb","enableNavLinks","enableEnhancedTrivialQuery"]);
  for (const k of Array.from(parsed.searchParams.keys())) if (!ALLOWED_Q.has(k)) parsed.searchParams.delete(k);
  let upstream;
  try {
    upstream = await fetch(parsed.toString(), { redirect: "manual", signal: AbortSignal.timeout(8000),
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
        "Accept": "application/json,text/plain,*/*",
        "Cache-Control": "no-cache"
      },
      cf: { cacheTtl: 0, cacheEverything: false }
    });
  } catch (err) {
    return new Response("Upstream fetch failed", { status: 502 });
  }

  if (upstream.status >= 300 && upstream.status < 400) return new Response("Upstream redirect blocked", { status: 502 });
  const buf = await upstream.arrayBuffer();
  if (buf.byteLength > 4 * 1024 * 1024) return new Response('Upstream response too large', { status: 502 });
  return new Response(buf, {
    status: upstream.status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "x-content-type-options": "nosniff",
      "cache-control": "no-store, no-cache, must-revalidate",
      "pragma": "no-cache"
    }
  });
}
