/* MarketPulse Pro — news + headline sentiment endpoint.
 * GET /api/mp-news?q=<query>
 * Google News RSS fetched server-side (the public CORS proxies the page
 * used all died 2027-01-02: allorigins 500, cors.lol 401, codetabs 521),
 * GDELT artlist as fallback. Cache API 10 min per query. Derived
 * keyword sentiment only — labelled as such, never a trading signal
 * on its own; the AI learns its measured value via the `sent`
 * specialist bucket before it can move odds. */
import { rateLimit } from "./_guard.js";

const POS = ['surge','rally','jump','gain','rise','bullish','beat','record','profit','growth','soar','climb','upbeat','upgrade','buyback','dividend','approve','win','strong','boost','high','optimis'];
const NEG = ['fall','drop','plunge','loss','selloff','bearish','miss','warning','slump','cut','downgrade','lawsuit','fraud','crash','decline','weak','risk','debt','fine','probe','low','pessimis'];
export function sentimentOf(text) {
  const t = ' ' + String(text || '').toLowerCase() + ' ';
  let p = 0, n = 0;
  for (const w of POS) if (t.includes(w)) p++;
  for (const w of NEG) if (t.includes(w)) n++;
  return p - n;
}
export function sentimentSummary(items) {
  let pos = 0, neg = 0, neu = 0;
  for (const it of items) { if (it.sent > 0) pos++; else if (it.sent < 0) neg++; else neu++; }
  const score = pos + neg ? Math.round((pos - neg) / (pos + neg) * 100) / 100 : 0;
  const label = score >= 0.25 ? 'positive' : score <= -0.25 ? 'negative' : 'mixed';
  const bucket = score >= 0.25 ? 'sent-pos' : score <= -0.25 ? 'sent-neg' : 'sent-mixed';
  return { pos, neg, neu, score, label, bucket };
}
function decode(s) {
  return String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/<[^>]+>/g, '').trim();
}
export function parseRss(xml) {
  const out = [];
  const re = /<item>([\s\S]*?)<\/item>/g; let m;
  while ((m = re.exec(xml)) && out.length < 14) {
    const b = m[1];
    const get = (tag) => { const x = b.match(new RegExp('<' + tag + '[^>]*>([\\s\\S]*?)</' + tag + '>')); return x ? decode(x[1]) : ''; };
    const title = get('title'); if (!title) continue;
    const rawLink = get('link') || '#';
    out.push({ title: title.slice(0, 300), link: /^https?:\/\//i.test(rawLink) ? rawLink.slice(0, 500) : '#',
      date: get('pubDate').slice(0, 64), source: get('source').slice(0, 80), sent: sentimentOf(title) });
  }
  return out;
}
function json(data, status, cc) {
  return new Response(JSON.stringify(data), { status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cc || 'no-store' } });
}
function originAllowed(request) {
  const origin = request.headers.get('origin') || '';
  if (!origin) return true;
  try { const h = new URL(origin).hostname;
    return h === 'natwarrathore.in' || h === 'www.natwarrathore.in' || h === 'natwar-creative-world.pages.dev';
  } catch { return false; }
}
async function fetchGoogle(q) {
  const rss = 'https://news.google.com/rss/search?q=' + encodeURIComponent(q + ' stock OR crypto OR market') + '&hl=en&gl=US&ceid=US:en';
  const r = await fetch(rss, { signal: AbortSignal.timeout(5000),
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; MarketPulseNews/1.0)', Accept: 'application/rss+xml,text/xml' } });
  if (!r.ok) throw new Error('Google News HTTP ' + r.status);
  const items = parseRss(await r.text());
  if (!items.length) throw new Error('Google News empty');
  return { items, source: 'Google News RSS' };
}
async function fetchBing(q) {
  const r = await fetch('https://www.bing.com/news/search?q=' + encodeURIComponent(q + ' market') + '&format=rss',
    { signal: AbortSignal.timeout(5000), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; MarketPulseNews/1.0)', Accept: 'application/rss+xml,text/xml' } });
  if (!r.ok) throw new Error('Bing News HTTP ' + r.status);
  const items = parseRss(await r.text());
  if (!items.length) throw new Error('Bing News empty');
  return { items, source: 'Bing News RSS' };
}
async function fetchGdelt(q) {
  const url = 'https://api.gdeltproject.org/api/v2/doc/doc?query=' + encodeURIComponent(q) +
    '&mode=artlist&format=json&maxrecords=14&timespan=3d&sort=datedesc';
  const r = await fetch(url, { signal: AbortSignal.timeout(5000), headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error('GDELT HTTP ' + r.status);
  const j = await r.json();
  const items = (j.articles || []).slice(0, 14).map(a => ({
    title: String(a.title || '').slice(0, 300), link: /^https?:\/\//i.test(a.url || '') ? String(a.url).slice(0, 500) : '#',
    date: String(a.seendate || '').slice(0, 64), source: String(a.domain || '').slice(0, 80),
    sent: sentimentOf(a.title) })).filter(a => a.title);
  if (!items.length) throw new Error('GDELT empty');
  return { items, source: 'GDELT' };
}
export async function onRequestGet(context) { try { return await handleNews(context); } catch (e) { return json({ ok: false, error: 'News unavailable right now (' + String(e && e.message || e) + '). Tap Retry in a minute.' }, 502); } }
async function handleNews(context) {
  const { request } = context;
  if (!originAllowed(request)) return json({ ok: false, error: 'origin not allowed' }, 403);
  const limited = rateLimit(request, 'mp-news', 60, 60000);
  if (limited) return limited;
  const q = (new URL(request.url).searchParams.get('q') || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 80);
  if (!q) return json({ ok: false, error: 'missing q' }, 400);
  const cache = (typeof caches !== 'undefined' && caches.default) ? caches.default : null;
  const cacheKey = new Request('https://natwarrathore.in/api/mp-news?q=' + encodeURIComponent(q.toLowerCase()));
  if (cache) { const hit = await cache.match(cacheKey); if (hit) return hit; }
  let result = null, err = '';
  // Race sources in parallel; on total failure retry the race once
  // (transient upstream 502s seen live), then serve stale cache
  // (up to 24h, labelled stale) instead of a hard 502.
  for (let attempt = 0; attempt < 2 && !result; attempt++) {
    try { result = await Promise.any([fetchGoogle(q), fetchBing(q), fetchGdelt(q)]); }
    catch (e) { err = (e.errors || [e]).map(x => String(x.message || x)).join('; '); }
  }
  const staleKey = new Request('https://natwarrathore.in/api/mp-news-stale?q=' + encodeURIComponent(q.toLowerCase()));
  if (!result && cache) {
    const stale = await cache.match(staleKey);
    if (stale) {
      const body = await stale.json().catch(() => null);
      if (body && body.ok) return json({ ...body, stale: true,
        note: 'Showing last available headlines (sources briefly unavailable) — keyword sentiment, not a signal on its own.' }, 200, 'public, max-age=60');
    }
  }
  if (!result) return json({ ok: false, error: 'News sources unavailable right now (' + err + '). Tap Retry in a minute.' }, 502);
  const payload = { ok: true, q, source: result.source, fetchedAt: Date.now(),
    items: result.items, sentiment: sentimentSummary(result.items),
    note: 'Keyword headline sentiment — AI checks it and learns its measured value; not a signal on its own.' };
  const res = json(payload, 200, 'public, max-age=600');
  if (cache && context.waitUntil) {
    context.waitUntil(cache.put(cacheKey, res.clone()));
    context.waitUntil(cache.put(new Request('https://natwarrathore.in/api/mp-news-stale?q=' + encodeURIComponent(q.toLowerCase())),
      json(payload, 200, 'public, max-age=86400')));
  }
  return res;
}
export const _test = { sentimentOf, sentimentSummary, parseRss };
