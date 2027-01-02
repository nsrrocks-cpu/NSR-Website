/* MarketPulse Pro — NSE index options EOD signals endpoint.
 *
 * GET /api/mp-options?symbol=NIFTY|BANKNIFTY
 *
 * Returns DERIVED signals only (PCR, max pain, OI walls, buildup,
 * concentration, participant-OI nets) computed from NSE's official F&O
 * bhavcopy (UDiFF) end-of-day archive — the previous session's file.
 * There is no legal free live NSE option chain and scraping NSE's live
 * chain endpoints breaks their terms, so this endpoint never does that;
 * live chain data needs the user's own broker API account (Upstox/Fyers
 * daily token). Every payload is labelled EOD with its session date.
 *
 * Caching: KV last-good (MP_AI_KV/SITE_KV when bound) refreshed at most
 * every 30 minutes and only rewritten when the session date changes;
 * otherwise the Cache API + a short browser cache. The archive file is
 * fetched at most a few times a day per symbol, never per page view. */

import { rateLimit } from "./_guard.js";
import { fetchOptionsEod, optionsFreshness, istTodayIso, OPTIONS_SYMBOLS } from "../../worker/src/options.js";

const KV_PREFIX = "mp-options:v1:";
const KV_FRESH_MS = 30 * 60000;

function json(data, status, cacheControl) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": cacheControl || "no-store"
    }
  });
}

/* Same exact-host allowlist as /api/mp-ai. Browsers send Origin on the
 * page's fetch, so a foreign Origin is rejected; a missing Origin (curl,
 * health checks) is allowed because the payload is derived public EOD
 * data with no secrets and no write path. */
function originAllowed(request) {
  const origin = request.headers.get("origin") || "";
  if (!origin) return true;
  try {
    const host = new URL(origin).hostname;
    return host === "natwarrathore.in" || host === "www.natwarrathore.in" || host === "natwar-creative-world.pages.dev";
  } catch { return false; }
}

function payload(symbol, bundle, fetchedAt, servedFrom) {
  const todayIso = istTodayIso(new Date());
  const sig = bundle.signals[symbol];
  const fresh = optionsFreshness(bundle.asOf, todayIso);
  return {
    ok: true,
    symbol,
    asOf: bundle.asOf,
    stale: fresh.stale,
    freshness: fresh.label,
    source: "NSE official F&O bhavcopy (UDiFF) EOD archive",
    file: bundle.file || null,
    note: "End-of-day, previous session. Not live intraday option-chain data; live chain needs a broker API account (Upstox/Fyers token).",
    fetchedAt,
    servedFrom,
    signals: sig,
    participantOi: bundle.participant || null
  };
}

export async function onRequestGet({ request, env }) {
  if (!originAllowed(request)) return json({ ok: false, error: "Forbidden origin" }, 403);
  const limited = rateLimit(request, "mp-options", 120, 60000);
  if (limited) return limited;
  const sp = new URL(request.url).searchParams;
  const symbol = String(sp.get("symbol") || "").trim().toUpperCase();
  if (!OPTIONS_SYMBOLS.includes(symbol)) {
    return json({ ok: false, error: "symbol must be NIFTY or BANKNIFTY" }, 400);
  }
  const kv = env && env.MP_AI_KV;
  const key = KV_PREFIX + symbol;
  let lastGood = null;
  if (kv) {
    try {
      const raw = await kv.get(key);
      if (raw) lastGood = JSON.parse(raw);
    } catch { lastGood = null; }
    if (lastGood && lastGood.bundle && lastGood.bundle.asOf && lastGood.bundle.signals && lastGood.bundle.signals[symbol] && Date.now() - (lastGood.checkedAt || lastGood.fetchedAt || 0) < KV_FRESH_MS) {
      return json(payload(symbol, lastGood.bundle, lastGood.fetchedAt, "kv-cache"), 200, "public, max-age=180");
    }
  } else {
    // No KV bound: Cache API keeps archive fetches rare.
    try {
      const cache = caches.default;
      const hit = await cache.match(new Request(new URL(request.url).origin + '/api/mp-options?symbol=' + symbol));
      if (hit) return hit;
    } catch { /* cache unavailable: fall through to fetch */ }
  }

  try {
    const bundle = await fetchOptionsEod([symbol], {});
    const fetchedAt = Date.now();
    if (kv) {
      // One KV put per 30-min check window (checkedAt), preserving the
      // original fetchedAt while the session date is unchanged. Without
      // advancing checkedAt, every page view after 30 min would re-fetch
      // the archive zip just to learn nothing changed.
      const sameSession = lastGood && lastGood.bundle && lastGood.bundle.asOf === bundle.asOf;
      const firstFetchedAt = sameSession ? (lastGood.fetchedAt || fetchedAt) : fetchedAt;
      try { await kv.put(key, JSON.stringify({ fetchedAt: firstFetchedAt, checkedAt: fetchedAt, bundle })); } catch { /* best-effort */ }
      if (sameSession) {
        // Serve the just-fetched bundle (parser fixes apply immediately);
        // only the original fetchedAt is preserved in KV.
        return json(payload(symbol, bundle, firstFetchedAt, "nse-archive"), 200, "public, max-age=180");
      }
    }
    const res = json(payload(symbol, bundle, fetchedAt, "nse-archive"), 200, "public, max-age=180, s-maxage=1800");
    if (!kv) {
      try { await caches.default.put(new Request(new URL(request.url).origin + '/api/mp-options?symbol=' + symbol), res.clone()); } catch { /* best-effort */ }
    }
    return res;
  } catch (e) {
    // Honest fallback: last-good KV bundle labelled stale, else unavailable.
    if (lastGood && lastGood.bundle) {
      const p = payload(symbol, lastGood.bundle, lastGood.fetchedAt, "kv-last-good");
      p.stale = true;
      p.freshness = "EOD · STALE (archive fetch failed; showing last good " + lastGood.bundle.asOf + ")";
      return json(p, 200, "public, max-age=60");
    }
    return json({
      ok: false, symbol, stale: true,
      error: "Options EOD unavailable: " + String((e && e.message) || e),
      source: "NSE official F&O bhavcopy (UDiFF) EOD archive",
      note: "No live option chain is scraped; this is previous-session EOD data only."
    }, 503);
  }
}

export const _test = { originAllowed, payload };
