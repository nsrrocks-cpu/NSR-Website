/* Shared abuse guard for MarketPulse / admin API routes.
   In-isolate sliding-window rate limit keyed by client IP + bucket.
   Honest limit: Cloudflare runs many isolates, so this is a strong
   speed bump against casual abuse / runaway loops, not a global quota.
   For a hard global limit, add a Cloudflare WAF rate-limiting rule. */
const buckets = new Map();
const MAX_KEYS = 5000;

export function clientIp(request) {
  return request.headers.get("cf-connecting-ip")
    || (request.headers.get("x-forwarded-for") || "").split(",")[0].trim()
    || "unknown";
}

/* Returns null when allowed, or a 429 Response when over the limit. */
export function rateLimit(request, bucket, limit, windowMs) {
  const now = Date.now();
  const key = bucket + "|" + clientIp(request);
  let hits = buckets.get(key);
  if (!hits) {
    if (buckets.size >= MAX_KEYS) {
      // Drop expired keys first; if still full, clear oldest-inserted.
      for (const [k, v] of buckets) {
        const fresh = v.filter((t) => now - t < windowMs);
        if (!fresh.length) buckets.delete(k); else buckets.set(k, fresh);
        if (buckets.size < MAX_KEYS) break;
      }
      if (buckets.size >= MAX_KEYS) buckets.delete(buckets.keys().next().value);
    }
    hits = [];
    buckets.set(key, hits);
  }
  while (hits.length && now - hits[0] >= windowMs) hits.shift();
  if (hits.length >= limit) {
    const retryAfter = Math.max(1, Math.ceil((windowMs - (now - hits[0])) / 1000));
    return new Response(JSON.stringify({ ok: false, error: "Too many requests — slow down and retry shortly." }), {
      status: 429,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
        "retry-after": String(retryAfter)
      }
    });
  }
  hits.push(now);
  return null;
}

export const _test = { buckets, clientIp, rateLimit };
