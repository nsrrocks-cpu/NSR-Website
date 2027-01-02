# MarketPulse security review — 2027-01-03

Scope: frontend (XSS/injection), API routes (auth, rate limit, SSRF/proxy
abuse, body size), worker, secrets, CSP, GitHub library evaluation.
No secret values are printed in this document.

## Already strong (verified in code)
- CSP enforced site-wide: `default-src 'self'`, no inline executable
  scripts, `object-src 'none'`, `frame-ancestors 'none'`, HSTS, nosniff,
  Referrer-Policy, Permissions-Policy. MarketPulse page also `noindex`.
- Yahoo relay (`/api/market`) allowlists host + path, rejects credentials,
  ports and non-https, caps response at 4MB, exact-origin check.
- TradingView relay validates symbol/fields/tickers/columns, caps body.
- AI learning POST: exact-origin check, body cap, symbol universe check,
  records frozen per candle, provenance claims stripped server-side.
- Admin token: HMAC-SHA256, timing-safe compare, 12h expiry, secrets only
  in Cloudflare env (no hardcoded secrets found in MarketPulse code).
- News titles escaped in the page; news links https-only in the page.
- Worker manual `/run` disabled unless `MP_WORKER_KEY` secret is set.

## Fixed in this round
1. **No rate limiting anywhere** — added shared in-isolate sliding-window
   guard (`functions/api/_guard.js`): market/TV relays 240/min/IP,
   mp-news 60/min, mp-options 120/min, mp-ai GET 180/min + POST 30/min,
   admin login 10 per 10 min, admin content 30/min. 429 + Retry-After.
   Honest limit: per-isolate, not a global quota — a Cloudflare WAF
   rate-limiting rule is the hard global layer if abuse appears.
2. **Admin login had no origin check / body cap** — exact-origin required,
   4KB body cap, id/password length caps.
3. **Admin content PUT had no size cap** — 256KB cap, object-only content.
4. **News links not sanitised server-side** — http/https-only links (javascript:/data: stripped; Bing RSS links are http), length
   caps on title/source/date, control characters stripped from query.
5. **Upstream error messages leaked** — generic errors from relays;
   forced JSON content-type + nosniff on Yahoo relay; TV response capped.
6. **Custom proxy setting accepted any scheme** — https-only, length cap,
   also sanitised when loaded from storage. Brand name length-capped.

## GitHub libraries evaluated
- **DOMPurify** — the standard XSS sanitiser, but MarketPulse renders
  almost everything through its own `esc()` escaping and never injects
  untrusted HTML by design. Adding ~20KB+ to sanitise HTML we do not
  accept would be bloat with new supply-chain surface. Not added;
  escaping + CSP + http/https-only links (javascript:/data: stripped; Bing RSS links are http) cover the actual sinks.
- **Chart libraries (Lightweight Charts etc.)** — current canvas chart
  works, is tailored (session view, levels, touch), and a library swap
  is a rewrite risk for no security gain. Not added.
- **Validation/rate-limit libraries** — no build step exists; the small
  first-party guard above is inspectable in-repo and dependency-free.
- Conclusion: **no new library added** — smallest attack surface wins.
  All code stays in this GitHub repo; nothing heavy installed on server.

## Remaining honest limits
- Origin checks stop casual cross-site abuse; a determined script can
  spoof headers. Learning-data poisoning is bounded by symbol universe,
  frozen timestamps and validated-only promotion, not eliminated.
- Public CORS-proxy fallbacks for stock quotes remain as last-resort
  data routes (public symbols only, no credentials sent). Removing them
  would reduce resilience when the own relay is down.
- CSP `connect-src` is broad because the page talks to many market-data
  hosts; tightening it needs per-host testing on live market day.

## Team audit round 2 (same day, full reports consumed)
Fixed: untrusted remote `currency` HTML-injection chain (allowlist +
escaped price HTML); TradingView widget symbol validation + textContent;
deep-link symbol charset/length gate + encoded WS stream; CSV formula
injection in journal export; options API fields escaped/numeric;
`/api/mp-ai` client-sent model/context now ignored (Worker-only writer);
public content GET strips `draft`; Yahoo/TV relays `redirect:"manual"`
+ Yahoo query-param allowlist; localhost removed from production CSP;
art SVG `CSP: sandbox` + noindex; preview deployments 403 on `/api/*`;
Worker CORS pinned to site origin, timing-safe manual-run key, 60s
manual-run guard.
UX fixed: Simple view now hides intraday card/AI pill/timeframes/chips
(one verdict), direction-aware stop-loss copy (short stop is ABOVE),
glossary VWAP/CPR/PCR/ATR/R:R/support-resistance/breakout/trailing,
chart no longer traps phone scroll, footer source labels honest
(Yahoo/TradingView relay, not direct exchange).
Still open (documented, needs dashboard/user decision): Cloudflare
Access + WAF rate rules, distinct ADMIN_SECRET (fail-closed would break
admin until set), Telegraph token rotation confirmation, TAKE
expected-value gate + canonical hit-rate scorecard + unified risk
profile (quant review), position strip inside Simple + actionable WAIT
distance/countdown (trader review), header "More" sheet + bigger-text
scale (beginner review).
