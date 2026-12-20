#!/usr/bin/env node
/**
 * Generate compact edge SEO metadata lookups for Cloudflare Pages middleware:
 * - data/seo-tools.json (all 119 tools)
 * - data/seo-articles-<0..f>.json (16 FNV-1a hash shards covering all 10,106 articles)
 *
 * Run: node scripts/build-seo-lookup.mjs
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

function fnv1aShard(id) {
  let h = 2166136261;
  const s = String(id || "");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h & 15).toString(16);
}

/* Minimal headless shim so tools-data-and-engine.js & blogs-500-engine.js evaluate cleanly. */
class El {
  constructor(tag = "div") {
    this.tagName = String(tag).toUpperCase();
    this.children = [];
    this.style = {};
    this.dataset = {};
    this.attrs = {};
    this.classList = { add() {}, remove() {}, toggle() {}, contains() { return false; } };
  }
  addEventListener() {}
  removeEventListener() {}
  appendChild(c) { this.children.push(c); return c; }
  insertBefore(c) { this.children.unshift(c); return c; }
  prepend(c) { this.children.unshift(c); return c; }
  remove() {}
  setAttribute(k, v) { this.attrs[k] = v; }
  getAttribute(k) { return this.attrs[k] ?? null; }
  removeAttribute(k) { delete this.attrs[k]; }
  querySelector() { return new El(); }
  querySelectorAll() { return []; }
  closest() { return null; }
}

function makeCtx(extra = {}) {
  const ctx = {
    console,
    setTimeout,
    clearTimeout,
    URL,
    URLSearchParams,
    Map,
    Set,
    Math,
    Date,
    JSON,
    encodeURIComponent,
    decodeURIComponent,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    Promise,
    localStorage: { _m: new Map(), getItem(k) { return this._m.get(k) ?? null; }, setItem(k, v) { this._m.set(k, v); }, removeItem(k) { this._m.delete(k); } },
    location: { hash: "", origin: "https://natwarrathore.in", pathname: "/", href: "https://natwarrathore.in/", search: "" },
    history: { replaceState() {} },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    IntersectionObserver: class { observe() {} unobserve() {} disconnect() {} },
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: () => {},
    addEventListener() {},
    removeEventListener() {},
    document: {
      readyState: "complete",
      body: new El("body"),
      head: new El("head"),
      documentElement: new El("html"),
      createElement: (t) => new El(t),
      createElementNS: (_ns, t) => new El(t),
      querySelector: () => new El(),
      querySelectorAll: () => [],
      getElementById: () => new El(),
      addEventListener() {},
      removeEventListener() {}
    },
    ...extra
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  return vm.createContext(ctx);
}

const toolsCtx = makeCtx();
vm.runInContext(read("js/tools-data-and-engine.js"), toolsCtx, { filename: "tools-data-and-engine.js" });

const blogsCtx = makeCtx({ NCW_TOOLS: toolsCtx.NCW_TOOLS || [] });
vm.runInContext(read("js/blogs-500-engine.js"), blogsCtx, { filename: "blogs-500-engine.js" });

const tools = toolsCtx.NCW_TOOLS || [];
const toolsMap = {};
for (const t of tools) {
  toolsMap[t.id] = {
    n: t.name,
    d: t.desc,
    c: t.categoryLabel || t.category || "Tools"
  };
}
fs.writeFileSync(path.join(ROOT, "data/seo-tools.json"), JSON.stringify(toolsMap));

/* Exact cover dimensions so edge OG/Twitter tags and ImageObject schema
   never claim the wrong size or type for an article photograph. */
const photoDims = { "/media/og-cover.jpg": [1200, 630] };
try {
  for (const c of JSON.parse(read("media/photos/credits.json"))) {
    if (c.file && c.width && c.height) photoDims[c.file] = [c.width, c.height];
  }
} catch { /* photos are optional; OG tags then omit dimensions */ }
function dimsFor(img) {
  const p = String(img || "").split("?")[0];
  return photoDims[p] || null;
}

const shards = Array.from({ length: 16 }, () => ({}));
const builtIn = blogsCtx.NCW_BLOG_ARTICLES || [];
const ART_DIMS = [900, 520];
function socialFor(article, fallback = "/media/og-cover.jpg") {
  if (blogsCtx.CWBlogs && blogsCtx.CWBlogs.socialImage) return blogsCtx.CWBlogs.socialImage(article) || fallback;
  if (blogsCtx.CWBlogs && blogsCtx.CWBlogs.photo) return blogsCtx.CWBlogs.photo(article, 0) || fallback;
  return fallback;
}
for (const a of builtIn) {
  const s = shards[parseInt(fnv1aShard(a.id), 16)];
  const img = (blogsCtx.CWBlogs && blogsCtx.CWBlogs.resolvedImage)
    ? blogsCtx.CWBlogs.resolvedImage(a, 1400)
    : ((a.images && a.images[0]) || "/media/og-cover.jpg");
  const photo = socialFor(a);
  const pdims = dimsFor(photo);
  const bwords = [a.excerpt || "", ...(a.sections || []).map((sec) => sec.body || ""), ...(a.checklist || []), ...(a.takeaways || [])].join(" ").split(/\s+/).filter(Boolean).length;
  s[a.id] = {
    t: a.title,
    x: a.excerpt,
    i: img || "/media/og-cover.jpg",
    p: photo,
    iw: ART_DIMS[0],
    ih: ART_DIMS[1],
    ...(pdims ? { pw: pdims[0], ph: pdims[1] } : {}),
    d: a.date || "2026-12-06",
    c: a.categoryLabel || a.category || "Journal",
    k: Array.isArray(a.tags) ? a.tags.slice(0, 6) : [],
    ...(bwords ? { w: bwords } : {})
  };
}

const extraIndex = JSON.parse(read("data/articles/index.json"));
/* Indexed-article word counts live in the body chunks; surface them in the
   shards so every BlogPosting can carry an accurate wordCount. */
const extraWordCounts = {};
try {
  const bodiesDir = path.join(ROOT, "data/articles/bodies");
  for (const f of fs.readdirSync(bodiesDir).filter((x) => /^chunk-\d+\.json$/.test(x))) {
    for (const row of JSON.parse(fs.readFileSync(path.join(bodiesDir, f), "utf8"))) {
      if (row.id && row.wordCount) extraWordCounts[row.id] = row.wordCount;
    }
  }
} catch { /* wordCount then stays builtin-only */ }
const catLabels = {
  reels: "Instagram Reels & Short-Form Video",
  youtube: "YouTube Growth & Long-Form Video",
  branding: "Logo Design & Brand Identity",
  ai: "AI Video, Voice & Creative Automation",
  local: "Local Marketing & Business Growth",
  design: "Graphic Design & Print Systems",
  seo: "SEO, Websites & Search Intent",
  freelance: "Freelance Business & Client Systems",
  videoediting: "Video Editing, Premiere & DaVinci",
  hiring: "Hiring Creative Talent & Agency Scopes"
};
for (const r of extraIndex) {
  const s = shards[parseInt(fnv1aShard(r.id), 16)];
  if (s[r.id]) continue;
  const pseudo = { id: r.id, title: r.t, category: r.c, audience: r.u, short: r.s, images: r.i ? [r.i] : [] };
  const rawImg = (blogsCtx.CWBlogs && blogsCtx.CWBlogs.resolvedImage)
    ? blogsCtx.CWBlogs.resolvedImage(pseudo, 1400)
    : (r.i || "/media/og-cover.jpg");
  const img = rawImg || "/media/og-cover.jpg";
  const photo = socialFor(pseudo);
  const pdims = dimsFor(photo);
  s[r.id] = {
    t: r.t,
    x: r.x,
    i: img || "/media/og-cover.jpg",
    p: photo,
    iw: ART_DIMS[0],
    ih: ART_DIMS[1],
    ...(pdims ? { pw: pdims[0], ph: pdims[1] } : {}),
    d: r.d || "2026-12-16",
    c: catLabels[r.c] || r.s || "Journal",
    k: Array.isArray(r.k) ? r.k.slice(0, 6) : [],
    ...(extraWordCounts[r.id] ? { w: extraWordCounts[r.id] } : {})
  };
}

let totalArticles = 0;
for (let i = 0; i < 16; i++) {
  const hex = i.toString(16);
  const count = Object.keys(shards[i]).length;
  totalArticles += count;
  fs.writeFileSync(path.join(ROOT, `data/seo-articles-${hex}.json`), JSON.stringify(shards[i]));
}

console.log(`Generated data/seo-tools.json (${Object.keys(toolsMap).length} tools) and 16 data/seo-articles-<0..f>.json shards (${totalArticles} articles).`);
