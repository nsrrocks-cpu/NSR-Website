#!/usr/bin/env node
/**
 * Sync blog/index.html (12 prerendered branding cards) and feed.xml (30 RSS items)
 * directly from js/blogs-500-engine.js so SSR HTML and runtime render match 100%.
 *
 * Run: node scripts/sync-blog-surfaces.mjs
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const write = (rel, content) => fs.writeFileSync(path.join(ROOT, rel), content);

class El {
  constructor() {
    this.children = [];
    this.style = {};
    this.dataset = {};
    this.attrs = {};
    this.classList = { add() {}, remove() {}, toggle() {}, contains() { return false; } };
  }
  addEventListener() {}
  removeEventListener() {}
  appendChild(c) { return c; }
  setAttribute() {}
  getAttribute() { return null; }
  removeAttribute() {}
  querySelector() { return new El(); }
  querySelectorAll() { return []; }
}

const ctx = {
  console, setTimeout, clearTimeout, URL, URLSearchParams, Map, Set, Math, Date, JSON,
  encodeURIComponent, decodeURIComponent, Array, Object, String, Number, Boolean, RegExp, Promise,
  localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  location: { hash: "", origin: "https://natwarrathore.in", pathname: "/blog/", href: "https://natwarrathore.in/blog/", search: "" },
  history: { replaceState() {} },
  matchMedia: () => ({ matches: false, addEventListener() {} }),
  IntersectionObserver: class { observe() {} unobserve() {} disconnect() {} },
  requestAnimationFrame: () => 0,
  cancelAnimationFrame: () => {},
  addEventListener() {},
  removeEventListener() {},
  document: {
    readyState: "complete",
    body: new El(),
    head: new El(),
    documentElement: new El(),
    createElement: () => new El(),
    querySelector: () => new El(),
    querySelectorAll: () => [],
    getElementById: () => new El(),
    addEventListener() {},
    removeEventListener() {}
  }
};
ctx.window = ctx;
ctx.globalThis = ctx;
const engineSource = read("js/blogs-500-engine.js");
const assetVersion = (engineSource.match(/const ART_ASSET_VERSION = "([^"]+)"/) || [])[1] || "20261220f";
const engineVersion = (engineSource.match(/const BLOG_ENGINE_VERSION = "([^"]+)"/) || [])[1] || assetVersion;
vm.runInNewContext(engineSource, ctx, { filename: "blogs-500-engine.js" });

const escXml = (s) => String(s ?? "")
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;")
  .replace(/'/g, "&apos;");

const escHtml = (s) => String(s ?? "")
  .replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function formatDisplayTitle(title) {
  return String(title || "")
    .replace(/\bfor\s+([a-z][^:—–-]+?)(?=:|\s—|\s–|$)/g, (_, m) => `for ${m.replace(/(^|\s)([a-z])/g, (__, sp, c) => sp + c.toUpperCase())}`)
    .replace(/\b(ai|seo|ctr|cta|gbp|gst|roi|pdf|svg|png|cmyk|url|upi|qr)\b/gi, (m) => m.toUpperCase())
    .replace(/\byoutube\b/gi, "YouTube")
    .replace(/\binstagram\b/gi, "Instagram");
}

const articles = ctx.NCW_BLOG_ARTICLES || [];
const extraRows = JSON.parse(read("data/articles/index.json"));
const extra = extraRows.map((r) => ({
  id: r.id, title: r.t, category: r.c, short: r.s, date: r.d, readMins: r.r,
  excerpt: r.x, images: [r.i], tags: r.k, chunk: r.b, lazy: true,
  format: r.f, angle: r.g, audience: r.u, categoryLabel: (ctx.NCW_BLOG_CATEGORIES?.[r.c]?.label) || r.s || r.c
}));
/* Lead the journal with industry-specific branding & identity playbooks so page one
   and the homepage showcase real craftsmanship across every local business vertical. */
const LEAD_IDS = [
  "dental-and-medical-clinic-logo-design-patient-trust-guide",
  "bakery-and-coffee-shop-brand-identity-cups-windows-guide",
  "hair-salon-and-medspa-brand-identity-monograms-foil-guide",
  "real-estate-and-architecture-firm-branding-hoardings-brochures",
  "law-firm-and-accounting-practice-logo-design-authority-type",
  "b2b-and-saas-startup-wordmarks-favicon-legibility-dark-mode"
];
const BLOG_LEAD_IDS = [
  ...LEAD_IDS,
  "gym-and-pilates-studio-logo-systems-apparel-wall-stencils",
  "jewellery-and-boutique-retail-identity-box-foiling-tags",
  "branding-pharmacy-branding-clinics-hospitals-one-variable-test-workflow-3087",
  "branding-dental-clinic-logos-clinics-hospitals-caption-led-clarity-workflow-3132",
  "branding-restaurant-identity-systems-caf-s-restaurants-proof-before-promise-workflow-3317",
  "logo-colours-that-work-for-clinics-a-palette-patients-trust"
];
const byDate = (a, b) => String(b.date || "").localeCompare(String(a.date || ""));
const rank = (a) => { const i = BLOG_LEAD_IDS.indexOf(a.id); return i === -1 ? BLOG_LEAD_IDS.length : i; };
const allSorted = articles.concat(extra).sort((a, b) => rank(a) - rank(b) || byDate(a, b));
const branding12 = allSorted.filter((a) => a.category === "branding").slice(0, 12);

const cardsHtml = branding12.map((a, i) => {
  const cover = ctx.CWBlogs.cover(a, false, i === 0);
  return `<article class="article-card${i === 0 ? " article-card--feature" : ""}" data-article-id="${escHtml(a.id)}">
    <a class="article-card__link" href="/blog/?article=${encodeURIComponent(a.id)}">
    ${cover}
    <div class="article-body"><div class="article-meta"><span>${escHtml(a.short)}</span><span>${escHtml(a.date)}</span><span>${a.readMins} min</span></div><h3>${escHtml(formatDisplayTitle(a.title))}</h3><p>${escHtml(a.excerpt)}</p><span class="ncw-read-link">Read article →</span></div>
    </a>
  </article>`;
}).join("");

let blogHtml = read("blog/index.html");
const gridRe = /(<section class="blog-grid" id="blog-grid" aria-live="polite">\n\s*)[\s\S]*?(\n\s*<\/section>\n\s*<nav class="blog-pagination")/;
if (!gridRe.test(blogHtml)) throw new Error("Could not find #blog-grid in blog/index.html");
blogHtml = blogHtml.replace(gridRe, `$1${cardsHtml}$2`);
blogHtml = blogHtml.replace(/\/js\/blogs-500-engine\.js\?v=[a-z0-9]+/i, `/js/blogs-500-engine.js?v=${engineVersion}`);
write("blog/index.html", blogHtml);

/* ---- home journal (6 lead guides) + React bundle data ---- */
const homePosts = LEAD_IDS.map((id) => allSorted.find((a) => a.id === id)).filter(Boolean);
if (homePosts.length !== LEAD_IDS.length) throw new Error("Could not resolve all 6 home journal posts");

function buildHomeCardHtml(a, i) {
  const img = ctx.CWBlogs.resolvedImage(a, 1400);
  const fb = ctx.CWBlogs.fallbackImage ? ctx.CWBlogs.fallbackImage(a, img) : "";
  const resp = img.includes("/media/") ? ((u) => {
    const q = u.indexOf("?");
    const b = q < 0 ? u : u.slice(0, q);
    const qs = q < 0 ? "" : u.slice(q);
    const s = b.replace(/\.webp$/i, "");
    return ` srcset="${escHtml(s + "-480.webp" + qs)} 480w, ${escHtml(s + "-800.webp" + qs)} 800w, ${escHtml(b + qs)} 1400w" sizes="${i === 0 ? "(max-width: 900px) 100vw, 960px" : "(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 640px"}"`;
  })(img) : "";
  const alt = `${a.title} — ${a.categoryLabel || "Journal"} guide from Natwar Rathore Creative World`;
  const cls = `journal__card${i === 0 ? " journal__card--lead" : ""}`;
  const href = `/blog/?article=${encodeURIComponent(a.id)}`;
  return `<article class="${cls}" data-reveal="true"><a class="journal__media" href="${href}" aria-label="Read ${escHtml(a.title)}"><img src="${escHtml(img)}"${resp}${fb ? ` data-blog-alt-src="${escHtml(fb)}"` : ""} alt="${escHtml(alt)}" width="1400" height="788" loading="${i === 0 ? "eager" : "lazy"}" decoding="async"/><span class="journal__cat">${escHtml(a.short || "Branding")}</span></a><div class="journal__body"><p class="journal__meta"><time dateTime="${escHtml(a.date)}">${escHtml(new Date(a.date + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }))}</time><span aria-hidden="true">·</span><span>${a.readMins}<!-- --> min read</span></p><h3 class="journal__title"><a href="${href}">${escHtml(a.title)}</a></h3><p class="journal__excerpt">${escHtml(a.excerpt)}</p><a class="journal__link" href="${href}">Read the note <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" class="icon" aria-hidden="true"><path d="M7 17 17 7"></path><path d="M8 7h9v9"></path></svg></a></div></article>`;
}

let homeHtml = read("home/index.html");
const jGridRe = /(<div class="journal__grid">)[\s\S]*?(<\/div><div class="journal__foot")/;
if (!jGridRe.test(homeHtml)) throw new Error("Could not find .journal__grid in home/index.html");
homeHtml = homeHtml.replace(jGridRe, `$1${homePosts.map(buildHomeCardHtml).join("")}$2`);
homeHtml = homeHtml.replace(/\/assets\/index-bn71q_cy\.js\?v=[a-z0-9]+/i, `/assets/index-bn71q_cy.js?v=${engineVersion}`);
write("home/index.html", homeHtml);

let homeBundle = read("assets/index-bn71q_cy.js");
const meMatch = homeBundle.match(/var me=(\[\{"id":[\s\S]*?\]);function he/);
if (!meMatch) throw new Error("Could not find journal array in assets/index-bn71q_cy.js");
const journal = homePosts.map((post) => ({
  id: post.id,
  title: post.title,
  excerpt: post.excerpt,
  category: post.category,
  categoryLabel: post.short || "Branding",
  date: post.date,
  readMins: post.readMins,
  image: ctx.CWBlogs.resolvedImage(post, 1400)
}));
homeBundle = homeBundle.replace(`var me=${meMatch[1]};`, `var me=${JSON.stringify(journal)};`);
write("assets/index-bn71q_cy.js", homeBundle);

const rssItems = allSorted.slice(0, 30).map((a) => {
  const url = `https://natwarrathore.in/blog/?article=${encodeURIComponent(a.id)}`;
  const pub = new Date(`${a.date}T09:00:00+05:30`).toUTCString();
  return `  <item>
    <title>${escXml(formatDisplayTitle(a.title))}</title>
    <link>${escXml(url)}</link>
    <guid isPermaLink="true">${escXml(url)}</guid>
    <pubDate>${pub}</pubDate>
    <category>${escXml(a.categoryLabel)}</category>
    <description>${escXml(a.excerpt)}</description>
  </item>`;
}).join("\n");

const feedXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>Natwar Rathore Creative World — Logo &amp; Brand Identity Journal</title>
  <link>https://natwarrathore.in/blog/</link>
  <description>10,100+ practical guides on logo design, brand identity, packaging, pricing and remote client work for founders and local businesses worldwide — by Natwar Singh Rathore.</description>
  <language>en-IN</language>
  <copyright>© ${new Date().getFullYear()} Natwar Rathore Creative World</copyright>
  <managingEditor>nsrrocks@gmail.com (Natwar Singh Rathore)</managingEditor>
  <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
  <atom:link href="https://natwarrathore.in/feed.xml" rel="self" type="application/rss+xml"/>
${rssItems}
</channel>
</rss>
`;
write("feed.xml", feedXml);

console.log(`Synced blog/index.html (12 latest branding cards), home journal covers, and feed.xml (30 latest items).`);
