# GitHub Toolkit Audit — curated agent/reference library

Source: the 40-repo Instagram/social list audited on 2026-12-09 for usefulness in
**this site** (static, client-side, Cloudflare Pages) and **as agent resources**.
Adopted ideas became real tools in the Creator Lab (now 108 tools). Everything else
is recorded here with a reason, so it stays a usable library for future tasks.

## ✅ Adopted — shipped as browser tools (Creator Lab)

| Tool (live) | Inspired by | How it maps |
|---|---|---|
| `Trend Scout — Last 30 Days` | mvanhorn/last30days-skill, creatorhub | Same "what's trending in 30 days" brief, built on public CORS APIs (GitHub search + Algolia HN) so it runs 100% client-side |
| `Social Share Link Cleaner` | cobalt, instaloader, yoinks, instagram-scraper | The prep step of every download workflow: strip igshid/fbclid/gclid/si/utm_*, normalise youtu.be/twitter.com/instagr.am/m.facebook.com to canonical URLs |
| `Embed Code Builder` | trypost, social-sdk, uppy (publishing side) | Paste-ready iframes/snippets for YouTube, Instagram, TikTok, Vimeo, Dailymotion, X with ratio/responsive/muted-autoplay controls |
| `Caption & Hashtag Formatter` | Instagram content tooling (InstaPy's content side, caption tools) | Platform char limits (IG 2,200 / X 280 / LinkedIn 3,000…), hashtag extract + dedupe + first-comment split |
| `Link-in-Bio Page Builder` | profile landing / claim-your-handle ecosystem | Single-file HTML link page, live preview, download — hosts on any static host |

Also enhanced earlier: `Domain & Username Availability Checker` (DNS signal + 10
platform handle links) covers the *ethical half* of the OSINT list.

## 🔗 Useful as agent/desktop references (need a server — not for the site)

| Repo | Use it when… |
|---|---|
| imputnet/cobalt | Self-host a media downloader API for personal use (Docker); never embed in the static site |
| DIYgod/RSSHub | Turning IG/limited platforms into RSS for monitoring — needs a hosted instance |
| instaloader, yoinks, instagrapi, Ensta, aiograpi | Bulk/archival downloads on a desktop with real sessions — ToS risk, keep personal |
| trypost/trypost | Agent-driven social scheduling when an account API is legitimately connected |
| last30days-skill | Installable agent skill for multi-platform research briefs (Reddit/X/YouTube/HN) when browser-side APIs aren't enough |
| pixelfed/pixelfed | Fediverse Instagram alternative — reference if the client wants open social infra |

## ⛔ Not adopted (ethics / ToS / legacy / security)

- **InstaPy, instauto, instagram4j, InstagramApiSharp, goinsta, dilame/instagram-private-api, subzeroid/instagrapi** — bot/private-API automation violates platform ToS; bans are on the account owner.
- **Osintgram, holehe, toutatis, insto** — OSINT on third parties; the account-availability *subset* is already covered honestly by our own checker (opens real pages, no scraping).
- **b31ngD3v/InstaShell** — bruteforce tooling; only ever for authorized security testing, never shipped or endorsed.
- **FeurStagram, HushGram, InstaDownload, havre** — Android mods / patched clients; distribution risk.
- **drawrowfly/instagram-scraper, arc298/instagram-scraper, chris-greening/instascrape, instagram-php-scraper** — dormant scrapers, login-walled and brittle.
- **uppy, open-slideshow, generic niche downloaders** — not relatable to a creative studio gallery.

## House rules for future tasks

1. Static site: only tools that run in the browser (parsing, canvas, public CORS APIs).
2. No login-walled scraping, no private APIs, no automation against ToS.
3. Honest limitations stated in the tool UI (e.g. "short links can't be resolved from a browser — open once and paste back").
4. Anything server-bound from this list stays a *reference*, recorded above.

---

# Round 2 — github.com/public-apis/public-apis (2026-12-09)

Every candidate endpoint was pre-flighted with an `Origin:` header check before
adoption; only `access-control-allow-origin: *` endpoints shipped.

## ✅ Adopted — 5 new tools (113 total)

| Tool (live) | API (public-apis entry) | Verified |
|---|---|---|
| `Shoot Day Weather Planner` | Open-Meteo forecast + geocoding (Environment) | CORS * · live Hisar 7-day probe passed |
| `Hook & Jingle Word Finder` | Datamuse (Words) | CORS * · 24 rhymes for “light” returned |
| `Live FX & Freelance Quote Converter` | frankfurter (Currency Exchange, ECB rates) | CORS * · 1 USD = 92.5 INR on 2026-12-09 |
| `Bilingual Caption Translator` | MyMemory (Translation) | CORS * · EN→HI caption probe passed |
| `Public API Finder` | raw.githubusercontent README of this very repo | CORS * · 2,615 APIs / 51 categories parsed |

## ⛔ Rejected during pre-flight (failed the browser check)

- Art Institute of Chicago API — HTTP 403 from server (bot protection)
- Openverse — Cloudflare challenge (403)
- Google translate (gtx endpoint) — HTTP 429, unofficial
- MET Collection search — endpoint returns 410 Gone
- NewsAPI/GNews/Weatherstack etc. — require API keys (breaks the no-signup promise)

## Notes for future rounds

- README format drifted: categories are now `###` (h3), tables are 5 columns
  (`API | Description | Auth | HTTPS | CORS`), ~2,615 rows incl. Postman promo rows
  (3 cells — skipped by the `cells.length < 5` guard).
- frankfurter moved to `api.frankfurter.dev/v1`; AED is outside the ECB set and
  falls back to an approximated leg (flagged in the UI).

---

# Round 3 — AI video sites (2026-12-10)

Zebracat, ChatCut, BudgetPixel, WayinVideo, Videoleap, MagicShot, FluxNote,
Instories, Vivideo — all are server-side AI generation platforms (Veo/Kling/
Seedance models, cloud rendering, credits, accounts). None of that can run
free and login-free on a static site, so the studio adopted their
*browser-feasible workflows* as five new Creator Lab tools (113 -> 118):

| Tool | Inspired by | What it does (all client-side) |
|---|---|---|
| Browser Video Studio — Edit & Export Free | ChatCut, Videoleap, Vivideo editor | Trim/speed/filters, 9:16-1:1-16:9 reframe with blurred fill, text + caption burn-in, mute, Ken Burns photo zoom; WebM export via canvas + MediaRecorder |
| Faceless Video Maker — Script to Scenes + Voice | Zebracat, FluxNote faceless | Script -> timed scenes, hook score, browser TTS voice preview, SRT download, scene-text WebM export |
| Shorts Clip Maker — Long Video to 9:16 Clips | WayinVideo, ChatCut long-to-shorts, BudgetPixel Clip Studio | Mark ranges on a long video, focal-point 9:16 reframe preview, per-clip captions, WebM clip export + EDL clip list |
| Story & Reel Template Studio — 9:16 | Instories | 720x1280 story templates (Sale/Quote/Clinic/Fitness/Festival), photo or gradient, headline/sub/CTA pill, story UI chrome, PNG export |
| Headshot Studio — Pro Portraits From Your Photo | MagicShot photoshoot/headshots | Corner-colour cutout, headroom framing, backdrops (blur/white/brand gradient/navy/warm), enhance sliders, PNG export |

Honest limits stated in each tool: no server AI generation (no Veo/Kling
clips, avatars or voice cloning), export recording runs in real time, and
scene-video export is silent (add voice/music in any editor).
