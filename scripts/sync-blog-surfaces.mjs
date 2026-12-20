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
/* Lead the journal with the international logo/identity playbooks, then the
   latest rewritten guides, so page one never opens on legacy topics. */
const LEAD_IDS = [
  "logo-design-packages-for-uk-us-australian-uae-brands",
  "logo-and-brand-packages-for-uk-startups-pricing-and-files",
  "branding-and-logo-packages-for-dubai-and-uae-businesses",
  "logo-and-brand-design-costs-in-australia-packages-and-timelines",
  "branding-cafe-logos-caf-s-restaurants-local-language-edit-workflow-3272",
  "logo-colours-that-work-for-clinics-a-palette-patients-trust"
];
const byDate = (a, b) => String(b.date || "").localeCompare(String(a.date || ""));
const rank = (a) => { const i = LEAD_IDS.indexOf(a.id); return i === -1 ? LEAD_IDS.length : i; };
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

console.log(`Synced blog/index.html (12 latest branding cards) and feed.xml (30 latest items).`);
