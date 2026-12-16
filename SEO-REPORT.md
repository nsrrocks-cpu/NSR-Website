# SEO Report — natwarrathore.in

**Date:** 16 December 2026
**Scope:** full-site technical + on-page SEO pass on the live Cloudflare Pages deployment
**Commits:** `b6c0d80` (main pass), `fa3331d` (tools schema fix)
**Status:** deployed and verified live

---

## 1. TL;DR

The site was **not indexable at its most important URL**. `https://natwarrathore.in/`
returned `X-Robots-Tag: noindex, follow` *and* carried
`<meta name="robots" content="noindex, follow">`. A second hostname
(`www.natwarrathore.in`) was serving a full 200 duplicate of every page.

Both are fixed and verified in production. Alongside that, this pass completed
per-page metadata, structured data, the XML sitemap, the RSS feed, and internal
linking. Two audit suites and a live probe now report zero errors.

| Area | Before | After |
| --- | --- | --- |
| `/` indexability | `noindex` (header + meta) | `index, follow, max-image-preview:large` |
| Canonical host | apex + www both 200 | www → 301 apex |
| Sitemap URLs | 24 (incl. noindexed stub, all unverified) | 23, all 200, all canonical |
| RSS feed | dead domain `nrvisualstudio.com`, hash links | apex domain, absolute article URLs, valid RSS |
| Tools deep links | canonicalised to `/tools/` while in sitemap | self-canonical + own schema/OG |
| Privacy page | orphaned (no inbound links) | linked from footer |
| `scripts/seo-audit.py` | 3 errors | 0 errors |

---

## 2. Method

- **Live HTTP inspection** — `curl -sI` on `/`, `/home/`, `/blog/`, `/motion/`, www, and 404 probes; header diff before/after.
- **Static source audit** — `scripts/seo-audit.py` (14 pages: title/description length, canonical, robots, OG/Twitter, H1 count, JSON-LD types).
- **Rendered-DOM audit** — headless Chromium (Puppeteer) against production for `/`, `/tools/?tool=…`, `/blog/?article=…`, `/motion/`: canonical, robots, OG, JSON-LD parse + types, H1 count, horizontal overflow, console/page errors.
- **Behaviour regression** — the two existing self-test suites plus a live wheel/touch scroll probe.
- **New unit test** — `functions/_middleware.js` exercised with a mocked `ASSETS.fetch` (9 assertions).

---

## 3. Critical findings (fixed)

### 3.1 The homepage was deindexed — header leak through the rewrite

`functions/_middleware.js` rewrites `/` → `/home/index.html`. `_headers` contains:

```
/home/*
  X-Robots-Tag: noindex, follow
```

Cloudflare applies `_headers` to the **asset** response, so the rewritten
document arrived at `/` with the noindex header attached. The served HTML also
carried `<meta name="robots" content="noindex, follow">`.

**Fix**
- Middleware now deletes `x-robots-tag` from the rewritten response only (other
  paths are untouched, so `/home/` stays noindex).
- `home/index.html` meta is now
  `index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1`.

**Evidence (live)**

```
before:  HTTP/2 200 … x-robots-tag: noindex, follow
after:   HTTP/2 200 … (no x-robots-tag)
         <meta name="robots" content="index, follow, max-image-preview:large, …">
```

### 3.2 Duplicate hostname

`www.natwarrathore.in` returned 200 with identical content on every path —
a full duplicate site competing with the apex domain.

**Fix** — middleware 301s any `www.` request to the apex host, preserving path
and query string.

```
GET https://www.natwarrathore.in/blog/?article=x
→ 301 Location: https://natwarrathore.in/blog/?article=x
```

---

## 4. Fixes by area

### 4.1 Metadata & social cards
- `/` (served page): RSS `<link rel="alternate">`, `og:image:type`, indexable robots.
- `/blog/`: RSS alternate, `og:image:type`, `twitter:image:alt`.
- Root `index.html` (editorial page, not served): title cut from 76 → 55 chars.
- `manifest.webmanifest`: added `"id": "/"` for stable PWA identity.

### 4.2 Structured data
- **Home** (already present, retained): `ProfessionalService`, `Person`,
  `WebSite`, 4× `Service`, `FAQPage` — all in one `@graph`, valid JSON.
- **Tools deep links** (new): `WebApplication` + `BreadcrumbList` generated per
  `?tool=<id>`, with the hub's `CollectionPage` block parked under a
  non-executable type while a tool is open, so **one URL = one schema graph**.
  Restored on close.
- **Blog articles**: `BlogPosting` retained; `datePublished` / `dateModified`
  and the OG article timestamps upgraded to full ISO 8601
  (`2026-12-06T09:30:00+05:30`).
- Existing `BreadcrumbList` / `CollectionPage` / `WebApplication` on
  `/frames/`, `/tools/`, `/tools/video-editor/`, `/apps/marketpulse-pro/`,
  `/privacy/` verified valid.

### 4.3 Sitemap (`sitemap.xml`)
- Removed `/motion/` (noindexed stub, see 4.5).
- Refreshed `lastmod` for `/`, `/blog/` and the tool URLs touched today.
- All **23 URLs verified live**: 200, no redirects.

### 4.4 RSS (`feed.xml`)
- Was publishing the **dead** domain `nrvisualstudio.com` with fragment links
  (`/#article-…`) and non-permalink GUIDs.
- Now: apex channel link, absolute `https://natwarrathore.in/blog/?article=<slug>`
  item links, `isPermaLink="true"` GUIDs, brand-correct title/description,
  `lastBuildDate`, `copyright`, `managingEditor`.
- Validated as well-formed RSS 2.0 — 30 items.

### 4.5 `/motion/`
The page had been reduced to `<p>This section is currently under reconstruction.</p>`
(no H1, no description, no canonical) while remaining in the sitemap at
priority 0.7 / daily. Its data source (`data/motion-signals.json`) is empty.

- Rebuilt as an honest noindex page: title, description, canonical, OG, one H1,
  and navigation to `/`, `/frames/`, `/blog/`, `/tools/`.
- Removed from the sitemap; left crawlable so the `noindex` is actually read.

### 4.6 Internal linking
- `/privacy/` had **no inbound links**. Footer now carries crawlable
  `Privacy` and `Sitemap` links, added to both the React bundle
  (`assets/index-bn71q_cy.js`) and the prerendered HTML, with CSS in
  `home/home-theme.css`.
- Verified in the live DOM: `a[href="/privacy/"]` present, no layout overflow.

### 4.7 Brand/domain consistency
- `feed.xml` and tool sample URLs no longer reference `nrvisualstudio.com`
  (the domain does not resolve).
- Tool share/title strings use "Natwar Rathore Creative World".

---

## 5. Verification

| Check | Result |
| --- | --- |
| `run-tests-home.js` (served page, desktop 1440×900 + mobile 390×844) | **48/48** |
| `run-tests.js` (root editorial page) | **31/31** |
| Middleware unit test (new) | **9/9** |
| `scripts/seo-audit.py` | **0 errors** / 14 pages |
| Sitemap URL sweep (live) | **23/23 → 200** |
| Live scroll (wheel + CDP touch) | 542→3632 px wheel, 545 px touch, Lenis running |
| Live console/page errors | **0** on `/`, `/tools/?tool=…`, `/blog/?article=…`, `/motion/` |
| 404 status | 404 |

Live DOM spot checks:

```
/                       robots index, canonical self, 1 h1, JSON-LD 8 nodes, valid
/tools/?tool=qr-code…   canonical self, WebApplication + BreadcrumbList, 1 graph
/blog/?article=…        canonical self, Blog + BlogPosting, ISO timestamps
/motion/                noindex, follow, canonical self, 1 h1
```

---

## 6. Page matrix (current state)

| Page | Title | Desc | Canonical | Robots | H1 | JSON-LD |
| --- | --- | --- | --- | --- | --- | --- |
| `/` (`home/index.html`) | 61 | 140 | self | index | 1 | 8 nodes |
| `/blog/` | 53 | 149 | self | index | 1 | Blog + Breadcrumb |
| `/tools/` | 60 | 147 | self | index | 1 | CollectionPage + Breadcrumb |
| `/tools/video-editor/` | 66 | 145 | self | default | 1 | WebApplication + Breadcrumb |
| `/apps/marketpulse-pro/` | 63 | 137 | self | index | 1 | WebApplication + Breadcrumb |
| `/frames/` | 63 | 154 | self | index | 1 | CollectionPage + Breadcrumb |
| `/privacy/` | 46 | 162 | self | index | 1 | WebPage + Breadcrumb |
| `/motion/` | 67 | 141 | self | noindex | 1 | — (intentional) |
| `/404.html` | 52 | 135 | — (correct for 404) | noindex | 1 | — |
| `/home/` | 61 | 140 | `/` | noindex | 1 | duplicate path, excluded |
| `/admin/`, `/studio/`, `/blog/drafts/*` | — | — | — | noindex, nofollow | — | internal |

---

## 7. Remaining recommendations

Ordered by impact.

1. **Search Console / Bing Webmaster (manual, ~10 min).** Submit
   `https://natwarrathore.in/sitemap.xml`, then *Request indexing* for `/`.
   The homepage has been deindexed up to now, so expect a coverage change.
2. **Prerender the featured articles (medium effort, high impact).** The 1,100
   article pages are rendered client-side and canonicalise via JS on
   `?article=<slug>`. Google renders JS, but no-JS crawlers and social scrapers
   see the hub page. Prerendering the six featured articles (the ones in the
   sitemap and linked from the homepage) as `/blog/<slug>/` with the article
   body and `BlogPosting` inline would remove that dependency. Do this only
   after a content-quality decision — see item 3.
3. **Content-quality review of the 1,100-article journal.** It is a generated
   set. Scaled, near-duplicate content is the one thing on this site that can
   actively suppress rankings. Consider indexing a curated subset and
   noindexing the rest until each is genuinely distinct.
4. **Local SEO off-site.** The `ProfessionalService` node is solid (NAP, geo,
   `areaServed`, `sameAs`). The missing piece is a Google Business Profile with
   identical name/address/phone, and consistent citations — that is where
   "video production Hisar" type queries are actually won.
5. **Optional polish.** `twitter:site` (needs a handle), `og:image` variants per
   section (currently one shared 1200×630), and `VideoObject` schema for the two
   YouTube plates on the homepage.

---

## 8. Maintenance notes

- **Edit the served page at `home/index.html`, not `index.html`.** The
  middleware rewrites `/` → `/home/index.html`; the root file is the unsaved
  editorial page and is noindexed.
- **Cache-busting is mandatory.** `/assets/*`, `/js/*`, `/css/*`, `/media/*` are
  `immutable, max-age=31536000`. Bump `?v=YYYYMMDDx` on any changed asset and
  in every page that references it.
- **Keep the React bundle and the prerendered HTML in sync** for anything inside
  `#root` — `createRoot().render()` replaces the prerender at runtime.
- **Do not add external `<script>` tags.** CSP is `script-src 'self'`; vendor
  libraries live in `assets/js/vendor/`.
- **`_headers` `/home/*` must stay noindex** (duplicate path). The middleware is
  what keeps that rule off `/`. If the middleware is ever removed, `/` will be
  deindexed again.
- **Sitemap hygiene:** every URL in `sitemap.xml` must be self-canonical and
  return 200. Re-run the sweep after adding entries.

---

## 9. Files changed

```
functions/_middleware.js          header strip + www 301
home/index.html                   robots meta, RSS alternate, og:image:type,
                                  bundle/CSS versions, footer legal links
home/home-theme.css               .footer__legal
assets/index-bn71q_cy.js          footer Privacy/Sitemap links
blog/index.html                   RSS alternate, og:image:type, engine version
js/blogs-500-engine.js            ISO dates, brand name in share text
js/tools-data-and-engine.js       per-tool canonical/OG/schema, sample URLs
tools/index.html                  engine version
index.html                        shorter title
sitemap.xml                       /motion/ removed, lastmod refreshed
feed.xml                          domain, links, GUIDs, channel metadata
manifest.webmanifest              id
motion/index.html                 rebuilt noindex stub
```

---

## Addendum — performance & accessibility pass (later, 16 Dec 2026)

Measured first with axe-core (WCAG 2A/AA + 2.1) and throttled mobile/desktop
CLS/LCP probes (150 ms RTT, 1.6 Mbps, 4× CPU), then re-measured after fixes.

| Metric | Before | After |
| --- | --- | --- |
| axe violations `/` | 3 (contrast, label-name, listitem×48) | **0** |
| axe violations `/blog/` | 5 (14 nodes) | **0** |
| axe violations `/tools/` | 4 (240 nodes) | **0** |
| axe violations `/frames/` | 1 | **0** |
| axe violations `/tools/video-editor/` | 3 | **0** |
| axe violations `/apps/marketpulse-pro/` | 5 (critical incl.) | **0** |
| CLS mobile `/` | 0.213 | **0.003** |
| CLS desktop `/` | 0.389 | **0.002** |
| CLS mobile `/blog/` | 0.71 | **0.001** |
| CLS mobile `/tools/` | 0.000 | 0.000 |
| Google Fonts requests | 2 external origins, render-blocking CSS | **0** (self-hosted, `/assets/fonts/`) |
| Header logo payload | 661×345, 54 KB ×2 | 132×69, 5 KB (`nr-logo-sm.webp`; large file kept for schema/masks) |
| Logo-wall images | 96 eager-loaded | lazy, explicit 160×100 boxes, load on approach |

Key changes:

- **Self-hosted fonts, `font-display: optional` + per-page preloads.**
  Blocking webfonts caused the desktop/mobile CLS (proven by re-measuring
  with fonts blocked: 0.005). `optional` never swaps late enough to reflow;
  preloaded critical faces still apply on first paint.
- **Split-line scoping fix** (`unseen-motion.js`): `<br>` nodes split out of
  headings are removed instead of left as empty lines, and headings rebuilt
  after hydration reveal instantly instead of replaying the slide-up.
- **Blog prerender**: filters, first-page cards and pagination are rendered
  into `blog/index.html` (identical markup to the JS render) so the grid
  reserves height before JS runs; the engine re-renders over it. Blog/tool
  cards are now real `<a href>` links (keyboard/screen-reader native,
  middle-click works) instead of `role="button"` articles — this also
  un-nested the tools favourite toggle from its card link.
- **Contrast fixes** to ≥4.5:1 (footer legal colour, frames step numbers,
  blog active chip count, MarketPulse `--bad/--ok/--warn` per theme and
  signal-badge grounds, video-editor hero accent/buttons).
- **ARIA repairs**: logo marquee is a real `<ul>`, duplicate `role="main"`
  removed from the blog grid, MarketPulse mode switch is a labelled
  `role="group"` with `aria-pressed` kept in sync, labelled select/table
  header, H1 inside `<main>`.
- CSP tightened: Google Fonts origins removed from `style-src`/`font-src`.

Verification: suites 48/48 + 31/31 + middleware 9/9; card/filter/pagination/
page-size/mode-toggle interaction probes pass; axe re-run **0 violations on
all 8 audited pages**; live checks after deploy.

---

## Editorial library expansion — 9,000 new articles (16 Dec 2026)

The journal grew from 1,100 to **10,100 articles**. Everything is generated by
`scripts/generate-articles.py` (deterministic: same input, same output).

**Content model** (all written in first person as Natwar Singh Rathore):
- 25 service x audience clusters taken from the studio's own work lines
  (clinic Reels, café identity, real-estate walkthroughs, YouTube for
  hospitals, AI avatars, local Hisar marketing, SEO for service sites,
  hiring guides, editing workflows, agency scopes …).
- 150 topic units x 12 angles x 5 formats = 9,000 articles, each 1,066-1,207
  words with six sections (why, brief, method, a field story, mistakes,
  measurement), an action checklist, four takeaways and four FAQs.
- One unique new SVG cover per article (`media/articles/<id>.svg`) plus six
  new topical illustrations per topic (`media/article-art/`, 894 files),
  every image with descriptive alt text and a caption.

**Architecture:**
- `data/articles/index.json` (313 KB gzipped) is fetched after first paint;
  `data/articles/bodies/chunk-NNN.json` (66 KB gzipped each) is fetched only
  when an article opens. The blog's first paint stays light.
- Cards, modal, deep links (`/blog/?article=<id>`), search, filters,
  pagination, related reading, per-article canonical/OG and `BlogPosting`
  schema all work for new and old articles through the same engine.

**Quality gate (enforced in the generator):** unique slug, unique title,
unique section fingerprint, >=700 words, 6+ images, alt text on every image.
No placeholder copy; the build asserts instead of silently skipping.

**Sitemaps:** `sitemap.xml` is now an index -> `sitemap-core.xml` (23 URLs,
unchanged) + 9 x `sitemap-articles-N.xml` (1,000 article URLs each).

**Verified locally:** 48/48 home suite; axe 0 violations on `/` and `/blog/`;
deep link opens the right article with 6 gallery images and the right
canonical; search across 10,100 articles; filter counts include generated
articles (AI Video 792); pagination; zero page or console errors.
