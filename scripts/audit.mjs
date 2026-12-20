#!/usr/bin/env node
/* ==========================================================================
   Natwar Rathore Creative World — automated DOM, asset & runtime audit
   Run: node scripts/audit.mjs [--offline]
   ========================================================================== */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OFFLINE = process.argv.includes("--offline");
const results = [];
let failed = 0;
function check(name, ok, detail = "") {
  results.push({ name, ok: Boolean(ok), detail });
  if (!ok) failed++;
}
function read(rel) { return fs.readFileSync(path.join(ROOT, rel), "utf8"); }
function exists(rel) { return fs.existsSync(path.join(ROOT, rel)); }

/* ---------- 1. Syntax ---------- */
const jsFiles = [
  ...fs.readdirSync(path.join(ROOT, "js")).filter((f) => f.endsWith(".js")).map((f) => "js/" + f),
  ...fs.readdirSync(path.join(ROOT, "js/vendor")).filter((f) => f.endsWith(".js")).map((f) => "js/vendor/" + f),
  ...fs.readdirSync(path.join(ROOT, "assets/js")).filter((f) => f.endsWith(".js")).map((f) => "assets/js/" + f),
  ...fs.readdirSync(path.join(ROOT, "home")).filter((f) => f.endsWith(".js")).map((f) => "home/" + f),
  "assets/index-bn71q_cy.js"
];
for (const file of jsFiles) {
  try { execFileSync(process.execPath, ["--check", path.join(ROOT, file)], { stdio: "pipe" }); check(`syntax ${file}`, true); }
  catch (e) { check(`syntax ${file}`, false, String(e.stderr || e.message).slice(0, 300)); }
}

/* ---------- 2. Static HTML / CSS / SEO / Config ---------- */
const html = read("index.html");
const homeHtml = read("home/index.html");
const blogHtml = read("blog/index.html");
const toolsHtml = read("tools/index.html");
const privacyHtml = read("privacy/index.html");
const homeBundle = read("assets/index-bn71q_cy.js");
const css = read("css/styles.css");
const motionCss = read("assets/css/unseen-motion.css");
const toolsSrc = read("js/tools-data-and-engine.js");
const blogsSrc = read("js/blogs-500-engine.js");
const headersSrc = read("_headers");
const robotsSrc = read("robots.txt");
const feedSrc = read("feed.xml");
const manifestSrc = read("manifest.webmanifest");
const sitemapSrc = read("sitemap.xml");
const sitemapCoreSrc = read("sitemap-core.xml");

/* Homepage (served at / via functions/_middleware.js -> /home/index.html) */
check("home hero H1 has no grammatical typo",
  homeHtml.includes("We build brands<br/>that everyone <em>remembers.</em>") && !homeHtml.includes("We build brands<br/>the world"),
  "home/index.html");
check("React bundle hero H1 matches without typo",
  !homeBundle.includes("`the world`") && homeBundle.includes("`We build brands`") && homeBundle.includes("`that everyone `"),
  "assets/index-bn71q_cy.js");
check("no blocking .ncw-preloader in home/index.html or index.html",
  !homeHtml.includes('id="ncw-preloader"') && !html.includes('id="ncw-preloader"') && motionCss.includes("display: none !important"));
check("home/index.html has semantic footer and hero links",
  homeHtml.includes('<a href="#configure" class="btn btn--primary">') && homeHtml.includes('<a href="#work">Work</a>'));
check("home/index.html canonical + OpenGraph + Twitter",
  homeHtml.includes('rel="canonical" href="https://natwarrathore.in/"') && homeHtml.includes('property="og:title"') && homeHtml.includes('name="twitter:card"'));

/* Root editorial page (index.html) */
check("index.html has single .scroll-progress element",
  (html.match(/class="scroll-progress"/g) || []).length === 1);
check("index.html has no inline onclick on #mobile-drawer",
  !/<div[^>]*id="mobile-drawer"[^>]*\bonclick=/i.test(html));
check("index.html fixes /#craft link",
  !html.includes('href="/#craft"'));
check("index.html JSON-LD valid with geo on ProfessionalService and URL Person.sameAs", (() => {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  if (!blocks.length) return false;
  try {
    const doc = JSON.parse(blocks[0]);
    const graph = doc["@graph"] || [];
    const biz = graph.find((n) => n["@type"] === "ProfessionalService");
    const person = graph.find((n) => n["@type"] === "Person");
    return Boolean(biz && biz.geo && !biz.address?.geo && person && Array.isArray(person.sameAs) && person.sameAs.every((u) => typeof u === "string" && u.startsWith("https://")));
  } catch { return false; }
})());

/* Privacy policy accuracy */
check("privacy/index.html discloses GA4, self-hosted fonts, 123 tools, no owner comment",
  privacyHtml.includes("G-5T498MC9MQ") && privacyHtml.includes("/assets/fonts/") && privacyHtml.includes("123 free tools") && !privacyHtml.includes("Owner note (not visible)"));

/* Blog filtering & prerendered markup */
check("blog engine does not hide reels, youtube, videoediting",
  /const BLOG_HIDDEN_CATS\s*=\s*\[\s*\]\s*;/.test(blogsSrc));
check("blog page size options clean (12/24/48, no 10/20/50 duplicates)",
  /value="12" selected/.test(blogsSrc) && /value="24"/.test(blogsSrc) && /value="48"/.test(blogsSrc) &&
  !/value="50"/.test(blogsSrc) && !/value="50"/.test(blogHtml));
check("blog grid has no nested .blog-grid wrapper",
  !blogHtml.includes('<section class="blog-grid" id="blog-grid" aria-live="polite">\n    <div class="blog-grid">') &&
  !blogsSrc.includes('pageItems.length ? `<div class="blog-grid">`'));
check("blog/index.html prerendered chips include reels, youtube, videoediting and 10106 total",
  blogHtml.includes('data-blog-cat="all">All <span class="ncw-count">10106</span>') &&
  blogHtml.includes('data-blog-cat="reels"') && blogHtml.includes('data-blog-cat="youtube"') && blogHtml.includes('data-blog-cat="videoediting"') &&
  blogHtml.includes("1503 articles") && blogHtml.includes('data-page="126"'));

/* Tools & features */
check("tool category icon badges", toolsSrc.includes("NCW_CAT_ICONS") && toolsSrc.includes("tool-cat-badge"));
check("tool popular & AI tags", toolsSrc.includes("Most Popular") && toolsSrc.includes("AI Powered"));
check("case study WhatsApp CTA", read("js/site-content.js").includes("Order Similar Project on WhatsApp"));
check("dynamic deep-link titles", read("js/theme-and-ui.js").includes("window.CWMeta") && toolsSrc.includes("setToolSeo") && blogsSrc.includes("setArticleSeo"));
check("tools split workspace markup hook", toolsSrc.includes("ncw-tool-split"));
check("blog editorial cover hook", blogsSrc.includes("articleCover"));
check("WhatsApp number wired", (homeHtml + html + read("js/ai-assistant.js")).includes("919241111191"));

/* Vendored libraries */
const vendorOk = (name) => exists("js/vendor/" + name) && fs.statSync(path.join(ROOT, "js/vendor", name)).size > 1000;
check("vendored libraries present (three, gsap, ScrollTrigger, lenis, lucide, fuse, confetti)",
  ["three.module.min.js", "gsap.min.js", "ScrollTrigger.min.js", "lenis.min.js", "lucide.min.js", "fuse.min.js", "canvas-confetti.min.js"].every(vendorOk));
check("home vendored libraries present (lenis, gsap, ScrollTrigger)",
  ["lenis.min.js", "gsap.min.js", "ScrollTrigger.min.js"].every((f) => exists("assets/js/vendor/" + f)));
check("Three.js theme-aware day/night palette",
  read("js/hero-3d.js").includes("cw:themechange") && read("js/hero-3d.js").includes("prefers-reduced-motion"));
check("GSAP ScrollTrigger choreography",
  read("js/experience.js").includes("registerPlugin(ScrollTrigger)") && read("js/experience.js").includes("scrollTrigger"));
check("Lenis smooth scroll with overlay pause",
  read("js/experience.js").includes("new window.Lenis") && read("js/experience.js").includes("lenis.stop()") && read("js/experience.js").includes("lenis.start()"));
check("Fuse.js fuzzy bridge for tools, guides and command bar",
  read("js/experience.js").includes("window.CWFuzzy") && toolsSrc.includes("window.CWFuzzy") && blogsSrc.includes("window.CWFuzzy"));
check("tool deep links ?tool=", toolsSrc.includes('searchParams.get("tool")') && toolsSrc.includes('searchParams.set("tool"'));
check("article deep links ?article=", blogsSrc.includes('searchParams.get("article")') && blogsSrc.includes("?article="));
check("sample data button on every tool workspace", toolsSrc.includes("data-load-sample") && toolsSrc.includes("Sample data loaded"));
check("tool share link + hire CTA", toolsSrc.includes('btn("Share link", "share")') && toolsSrc.includes("Hire Natwar"));
check("article pin-to-favorites", blogsSrc.includes("cw-fav-articles") && blogsSrc.includes("data-pin-article") && blogsSrc.includes('blogState.cat === "pinned"'));
check("BlogPosting JSON-LD on article open", blogsSrc.includes('"@type": "BlogPosting"'));

/* MarketPulse Pro */
check("MarketPulse Pro app files hosted", exists("apps/marketpulse-pro/index.html") && exists("apps/marketpulse-pro/app.js") && exists("apps/marketpulse-pro/style.css"));
check("MarketPulse Pro embedded as a tool", toolsSrc.includes("/apps/marketpulse-pro/index.html?embed=1") && toolsSrc.includes("app: true"));
check("Yahoo market relay function", exists("functions/api/market.js") && read("functions/api/market.js").includes("onRequestGet") && read("functions/api/market.js").includes("finance.yahoo.com"));
check("app uses same-origin relay + chart cache", read("apps/marketpulse-pro/app.js").includes("/api/market?url=") && read("apps/marketpulse-pro/app.js").includes("mp_chart_"));
check("MarketPulse top-picks scanner", read("apps/marketpulse-pro/index.html").includes('id="pane-picks"') && read("apps/marketpulse-pro/app.js").includes("function scanPicks") && read("apps/marketpulse-pro/app.js").includes("PICKS_UNIVERSE"));
check("INR conversion across price displays", read("apps/marketpulse-pro/app.js").includes("function fmtPriceInr") && (read("apps/marketpulse-pro/app.js").match(/fmtPriceInr\(/g) || []).length >= 30);

/* CSS braces */
for (const cssFile of ["css/styles.css", "css/cinematic.css", "css/blog.css", "css/logo-design.css", "css/tools.css", "css/frames.css", "assets/css/unseen-motion.css"]) {
  const c = read(cssFile);
  const open = (c.match(/{/g) || []).length;
  const close = (c.match(/}/g) || []).length;
  check(`CSS braces balanced (${cssFile})`, open === close, `${open}/${close}`);
}

/* IDs, anchors, and local assets on index.html and home/index.html */
for (const [label, src] of [["index.html", html], ["home/index.html", homeHtml], ["blog/index.html", blogHtml], ["logo-design/index.html", read("logo-design/index.html")], ["tools/index.html", toolsHtml]]) {
  const ids = [...src.matchAll(/(?<![a-zA-Z-])id="([^"]+)"/g)].map((m) => m[1]);
  const dupIds = ids.filter((id, i) => ids.indexOf(id) !== i);
  check(`no duplicate element IDs (${label})`, dupIds.length === 0, dupIds.join(", "));
  const idSet = new Set(ids);
  const anchors = [...src.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]).filter(Boolean);
  const missingAnchors = [...new Set(anchors.filter((a) => !idSet.has(a)))];
  check(`all in-page anchors resolve (${label})`, missingAnchors.length === 0, missingAnchors.join(", "));
  const localRefs = [...src.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1])
    .filter((r) => !r.startsWith("http") && !r.startsWith("mailto:") && !r.startsWith("tel:") && !r.startsWith("#") && !r.startsWith("data:"));
  const missingFiles = [...new Set(localRefs.map((r) => r.replace(/^\//, "").split("#")[0].split("?")[0]))]
    .filter((r) => r && !(r.startsWith("art/") && exists("functions/art/[file].js")) && !exists(r));
  check(`no missing local asset references (${label})`, missingFiles.length === 0, missingFiles.join(", "));
  check(`no empty src/href (${label})`, !/(?:src|href)=""/.test(src));
}

/* Sitemaps, headers, robots, feed, favicons, brand */
check("_headers CSP allows GA4 and denies framing",
  headersSrc.includes("X-Frame-Options: DENY") &&
  headersSrc.includes("frame-ancestors 'none'") &&
  headersSrc.includes("object-src 'none'") &&
  headersSrc.includes("worker-src 'self' blob:") &&
  headersSrc.includes("https://www.google-analytics.com") &&
  headersSrc.includes("https://*.google-analytics.com") &&
  headersSrc.includes("https://*.analytics.google.com"));
check("robots.txt aligned with X-Robots-Tag (no crawl-vs-noindex conflict)",
  /sitemap:\s*https:\/\/natwarrathore\.in\/sitemap\.xml/i.test(robotsSrc) &&
  !/(?:^|\n)Disallow:\s*\/(?:home|studio|admin|index\.html|partials)/i.test(robotsSrc));
check("sitemap.xml is valid sitemapindex and sub-sitemaps exist", (() => {
  if (!sitemapSrc.includes("<sitemapindex") || !sitemapSrc.includes("</sitemapindex>")) return false;
  const locs = [...sitemapSrc.matchAll(/<loc>https:\/\/natwarrathore\.in\/([^<]+)<\/loc>/g)].map((m) => m[1]);
  return locs.length >= 11 && locs.every((f) => exists(f) && read(f).includes("<urlset") && read(f).includes("</urlset>"));
})());
check("sitemap-core.xml lists tool deep links and /logo-design/ and excludes noindex /motion/",
  sitemapCoreSrc.includes("?tool=") && sitemapCoreSrc.includes("https://natwarrathore.in/logo-design/") && !sitemapCoreSrc.includes("/motion/"));
check("sitemaps cover all 10,106 articles with cover images and all 123 tools without duplicate locs", (() => {
  try {
    const files = fs.readdirSync(ROOT).filter((f) => /^sitemap-(core|articles-\d+)\.xml$/.test(f));
    const coreLocs = [...read("sitemap-core.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    const toolLocs = coreLocs.filter((u) => u.includes("?tool="));
    const allLocs = [...coreLocs];
    let articleCount = 0, imageCount = 0;
    for (const f of files) {
      if (!f.startsWith("sitemap-articles")) continue;
      const src = read(f);
      const locs = [...src.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
      articleCount += locs.length;
      imageCount += (src.match(/<image:loc>/g) || []).length;
      allLocs.push(...locs);
    }
    return toolLocs.length === 123 && new Set(toolLocs).size === 123 &&
      articleCount === 10106 && imageCount === 10106 &&
      new Set(allLocs).size === allLocs.length;
  } catch { return false; }
})(), "core tools + article/image counts");
check("llms.txt, IndexNow key, and edge SEO lookup files exist",
  exists("llms.txt") && exists("c7e4a92f1d8b4063a5f9e2c1b7d4a803.txt") && exists("data/seo-tools.json") &&
  Array.from({ length: 16 }, (_, i) => `data/seo-articles-${i.toString(16)}.json`).every(exists));
check("feed.xml updated to 10,100+ and natwarrathore.in",
  feedSrc.includes("10,100+") && feedSrc.includes("https://natwarrathore.in/blog/"));

/* Favicons across all pages */
const faviconPages = [
  "home/index.html", "index.html", "blog/index.html", "logo-design/index.html", "tools/index.html",
  "tools/video-editor/index.html", "apps/marketpulse-pro/index.html",
  "frames/index.html", "motion/index.html", "privacy/index.html",
  "404.html", "admin/index.html", "studio/index.html"
];
check("manifest + 6 root favicons exist",
  ["manifest.webmanifest", "favicon.ico", "favicon-light.ico", "favicon.svg", "favicon-light.svg", "favicon-dark.svg", "apple-touch-icon.png", "apple-touch-icon.svg", "favicon-192.png", "favicon-light-192.png", "favicon-512.png"].every(exists));
check("favicon uses exact NR geometry", read("favicon.svg").includes("M22 311.94 L115.17 172.56") && !read("favicon.svg").includes("M12 38 V10 L30 38 V10"));
check("all HTML pages & manifest point to ?v=20261217b favicons",
  manifestSrc.includes("favicon-192.png?v=20261217b") &&
  manifestSrc.includes("favicon-512.png?v=20261217b") &&
  faviconPages.every((p) => {
    const c = read(p);
    return c.includes("/favicon.ico?v=20261217b") && c.includes("/favicon.svg?v=20261217b") &&
           c.includes("/apple-touch-icon.png?v=20261217b") && c.includes("/manifest.webmanifest?v=20261217b");
  }));
check("Natwar Rathore Creative World brand & natwarrathore.in canonical",
  homeHtml.includes("Natwar Rathore Creative World") &&
  manifestSrc.includes('"name": "Natwar Rathore Creative World"') &&
  homeHtml.includes('rel="canonical" href="https://natwarrathore.in/"') &&
  sitemapSrc.includes("https://natwarrathore.in/"));
check("no legacy brand or domain left in active assets",
  !/nrvisualstudio\.com|natwar-creative-world\.pages\.dev|NR Visual Studio/.test(
    homeHtml + html + manifestSrc + sitemapSrc + robotsSrc + feedSrc + toolsSrc + blogsSrc + read("js/theme-and-ui.js") + read("js/ai-assistant.js")
  ));

/* ---------- 3. Fake DOM runtime ---------- */
function makeCtx(canvas) {
  const base = {
    canvas,
    measureText: (t) => ({ width: String(t ?? "").length * 8 }),
    getImageData: (x, y, w = 8, h = 8) => ({ data: new Uint8ClampedArray(Math.max(4, w * h * 4)), width: w, height: h }),
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
    createConicGradient: () => ({ addColorStop() {} }),
    createPattern: () => ({}),
    getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
    isPointInPath: () => false,
    putImageData() {}
  };
  return new Proxy(base, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === "fillStyle" || prop === "strokeStyle" || prop === "font" || prop === "textAlign" || prop === "textBaseline") return target[prop] || "";
      if (typeof prop === "string") return () => {};
      return undefined;
    },
    set(target, prop, value) { target[prop] = value; return true; }
  });
}
class El {
  constructor(tag = "div") {
    this.tagName = String(tag).toUpperCase(); this.children = []; this.style = {}; this.dataset = {};
    this.classList = { add() {}, remove() {}, toggle() {}, contains() { return false; } };
    this.attrs = {}; this.value = ""; this.checked = false; this.files = []; this.hidden = false;
    this.textContent = ""; this.innerHTML = ""; this.width = 1200; this.height = 800;
    this.clientWidth = 1200; this.clientHeight = 800; this.offsetWidth = 1200; this.offsetLeft = 0;
  }
  addEventListener() {} removeEventListener() {} appendChild(c) { this.children.push(c); return c; }
  insertBefore(c) { this.children.unshift(c); return c; } prepend(c) { this.children.unshift(c); return c; }
  remove() {} focus() {} click() {} select() {} setAttribute(k, v) { this.attrs[k] = v; } getAttribute(k) { return this.attrs[k] ?? null; }
  removeAttribute(k) { delete this.attrs[k]; }
  querySelector() { return new El(); } querySelectorAll() { return []; } closest() { return null; }
  matches(sel) { return String(sel).includes(this.tagName.toLowerCase()); }
  scrollIntoView() {} scrollTo() {} scrollBy() {}
  getBoundingClientRect() { return { left: 0, top: 0, width: 1200, height: 800, right: 1200, bottom: 800 }; }
  getContext() { if (!this._ctx) this._ctx = makeCtx(this); return this._ctx; }
  toBlob(cb, type = "image/png") { if (cb) setTimeout(() => cb(new Blob(["canvas-bytes"], { type })), 0); }
  toDataURL() { return "data:image/png;base64,Y2FudmFz"; }
}
globalThis.window = globalThis;
globalThis.document = {
  readyState: "complete", body: new El("body"), head: new El("head"), documentElement: new El("html"),
  createElement: (t) => new El(t),
  createElementNS: (ns, t) => new El(t),
  querySelector: () => new El(), querySelectorAll: () => [],
  getElementById: (id) => new El(`#${id}`),
  addEventListener() {}, removeEventListener() {}, execCommand: () => true
};
globalThis.localStorage = { _m: new Map(), getItem(k) { return this._m.get(k) ?? null; }, setItem(k, v) { this._m.set(k, v); }, removeItem(k) { this._m.delete(k); } };
globalThis.location = { hash: "", origin: "https://natwarrathore.in", pathname: "/", href: "https://natwarrathore.in/" };
globalThis.history = { replaceState() {} };
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
globalThis.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);
globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
globalThis.scrollTo = () => {};
globalThis.addEventListener = () => {};
globalThis.removeEventListener = () => {};
globalThis.open = () => null;
globalThis.getComputedStyle = () => ({ getPropertyValue: () => "" });
globalThis.CSS = { escape: (s) => String(s).replace(/[^a-zA-Z0-9_-]/g, "\\$&") };

/* Minimal DOMParser used by the On-Page SEO tool during the audit. */
globalThis.DOMParser = class {
  parseFromString(htmlStr) {
    const src = String(htmlStr || "");
    const parseAttrs = (s) => {
      const o = {};
      s.replace(/([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'>]+))/g, (m, k, dq, _a, sq, un) => {
        o[String(k).toLowerCase()] = dq ? dq.slice(1, -1) : sq ? sq.slice(1, -1) : un ?? "";
        return m;
      });
      return o;
    };
    const findAll = (tag, needAttr) => {
      if (!tag) return [];
      const out = [];
      const re = new RegExp(`<${tag}\\b([^>]*)>`, "gi");
      let m;
      while ((m = re.exec(src))) {
        const attrs = parseAttrs(m[1] || "");
        if (needAttr && !(needAttr in attrs)) continue;
        out.push({ tagName: tag.toUpperCase(), attrs, getAttribute: (k) => attrs[String(k).toLowerCase()] ?? null, textContent: "" });
      }
      return out;
    };
    return {
      documentElement: (() => {
        const m = /<html\b([^>]*)>/i.exec(src);
        const attrs = parseAttrs(m ? m[1] : "");
        return { tagName: "HTML", attrs, getAttribute: (k) => attrs[String(k).toLowerCase()] ?? null };
      })(),
      querySelector(selector) {
        const s = String(selector).trim();
        if (s === "title") {
          const m = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(src);
          return m ? { textContent: m[1].replace(/<[^>]*>/g, "").trim(), getAttribute: () => null } : null;
        }
        const attrSel = /^([a-z0-9]+)\[([a-z-]+)=["']?([^"'\]]+)["']?\]$/i.exec(s);
        if (attrSel) {
          return findAll(attrSel[1], attrSel[2].toLowerCase()).find((n) => n.attrs[attrSel[2].toLowerCase()] === attrSel[3]) || null;
        }
        return findAll(s.replace(/[^\w-]/g, ""), null)[0] || null;
      },
      querySelectorAll(selector) {
        const s = String(selector).trim();
        const attrSel = /^([a-z0-9]+)\[([a-z-]+)\]$/i.exec(s);
        if (attrSel) return findAll(attrSel[1], attrSel[2].toLowerCase());
        return findAll(s.replace(/[^\w-]/g, ""), null);
      }
    };
  }
};
if (!globalThis.File) globalThis.File = class File extends Blob { constructor(parts, name, opts) { super(parts, opts); this.name = name; } };
class FakeImage {
  constructor() { this.width = 1200; this.height = 800; this.naturalWidth = 1200; this.naturalHeight = 800; this.onload = null; this.onerror = null; }
  set src(v) { this._src = v; setTimeout(() => this.onload && this.onload(), 0); }
  get src() { return this._src || ""; }
}
globalThis.Image = FakeImage;
globalThis.FileReader = class {
  readAsDataURL() { setTimeout(() => { this.result = "data:image/png;base64,Y2FudmFz"; this.onload && this.onload(); }, 0); }
  readAsArrayBuffer() { setTimeout(() => { this.result = new ArrayBuffer(8); this.onload && this.onload(); }, 0); }
};
if (!globalThis.navigator) {
  Object.defineProperty(globalThis, "navigator", { value: {}, configurable: true, writable: true });
}
try {
  if (!globalThis.navigator.clipboard) {
    Object.defineProperty(globalThis.navigator, "clipboard", { value: { writeText: async () => {} }, configurable: true, writable: true });
  }
} catch {
  Object.defineProperty(globalThis, "navigator", { value: { clipboard: { writeText: async () => {} } }, configurable: true, writable: true });
}
globalThis.URL.createObjectURL = () => "blob:test";
globalThis.URL.revokeObjectURL = () => {};

/* Load vendors as classic scripts. */
try { vm.runInThisContext(read("js/vendor/qrcode.js"), { filename: "qrcode.js" }); check("QR vendor loads", Boolean(globalThis.qrcode)); }
catch (e) { check("QR vendor loads", false, e.message); }
try { vm.runInThisContext(read("js/vendor/fuse.min.js"), { filename: "fuse.min.js" }); check("Fuse.js vendor loads", typeof globalThis.Fuse === "function"); }
catch (e) { check("Fuse.js vendor loads", false, e.message); }

const base = path.join(ROOT, "js");
await import("file://" + path.join(base, "theme-and-ui.js"));
await import("file://" + path.join(base, "site-content.js"));
await import("file://" + path.join(base, "tools-data-and-engine.js"));
await import("file://" + path.join(base, "blogs-500-engine.js"));
await import("file://" + path.join(base, "ai-assistant.js"));
await import("file://" + path.join(base, "experience.js"));
await import("file://" + path.join(base, "hero-3d.js"));

/* ---------- 4. Tools audit (123 tools) ---------- */
const tools = globalThis.NCW_TOOLS || globalThis.CWTools?.tools;
check("NCW_TOOLS is 123", Array.isArray(tools) && tools.length === 123, String(tools?.length));
check("tool IDs unique", new Set(tools.map((t) => t.id)).size === 123);
const catExpected = { ai: 15, brand: 16, creator: 21, seo: 15, business: 16, image: 11, pdf: 8, text: 11, construction: 10 };
const catCounts = {};
tools.forEach((t) => { catCounts[t.cat] = (catCounts[t.cat] || 0) + 1; });
check("tool category split matches spec", Object.entries(catExpected).every(([k, v]) => catCounts[k] === v), JSON.stringify(catCounts));
check("every tool has runnable shape", tools.every((t) => t.id && t.name && typeof t.run === "function" && Array.isArray(t.fields)));

function defaultValues(tool) {
  const v = {};
  for (const f of tool.fields || []) {
    if (f.type === "checkbox") v[f.key] = Boolean(f.def);
    else if (f.type === "number" || f.type === "range") v[f.key] = Number(f.def ?? 0);
    else if (f.type === "file") v[f.key] = null;
    else if (f.type === "select") v[f.key] = String(f.def ?? f.options?.[0]?.[0] ?? "");
    else v[f.key] = String(f.def ?? "");
  }
  return v;
}
const validation = /upload|choose|select|provide|enter |required|add at least|no (image|file|text|data|input)|not loaded|invalid|please|could not read|need (an|a)/i;
const realFetch = globalThis.fetch;
if (OFFLINE) {
  globalThis.fetch = async (url) => {
    const s = String(url || "");
    if (s.startsWith("/data/")) {
      const rel = s.slice(1).split("?")[0];
      if (exists(rel)) return { ok: true, status: 200, json: async () => JSON.parse(read(rel)), text: async () => read(rel) };
    }
    throw new Error("offline");
  };
}
const toolFailures = [];
for (const tool of tools) {
  const ctx = { root: document.body, outputEl: new El("div"), values: () => defaultValues(tool), cleanup: [], run: () => {} };
  try {
    const out = await Promise.race([
      Promise.resolve(tool.run(defaultValues(tool), ctx)),
      new Promise((_, rej) => setTimeout(() => rej(new Error("timeout (5s)")), 5000))
    ]);
    const ok = out == null || typeof out === "string" || typeof out === "object";
    if (!ok) toolFailures.push(`${tool.id}: bad return`);
  } catch (e) {
    const msg = String(e?.message || e);
    if (!validation.test(msg)) toolFailures.push(`${tool.id}: ${msg.slice(0, 120)}`);
  }
}
check("all 123 tools execute without unexpected runtime errors", toolFailures.length === 0, toolFailures.slice(0, 8).join(" | "));
if (OFFLINE && realFetch) globalThis.fetch = realFetch;
check("all 123 tools resolve by deep-link id", tools.every((t) => globalThis.CWTools?.findTool(t.id)?.id === t.id));
const toolIcons = tools.map((t) => globalThis.CWTools.iconSvg(t));
check("every tool has an SVG icon", toolIcons.every((svg) => svg.includes("<svg") && svg.includes("linearGradient")), String(toolIcons.filter((x) => !x).length));
const normalizedIcons = toolIcons.map((svg) => svg.replace(/tg\d+/g, "tg"));
check("tool icons are visually distinct", new Set(normalizedIcons).size >= 95, `${new Set(normalizedIcons).size} unique`);
check("tool icon gradient ids are unique", new Set(toolIcons.map((svg) => (svg.match(/id="(tg\d+)"/) || [])[1])).size === tools.length);
const marketPulse = tools.find((t) => t.id === "marketpulse-pro");
const mpOut = marketPulse?.run?.({}, { root: document.body, outputEl: new El("div"), values: () => ({}), cleanup: [], run: () => {} });
check("MarketPulse Pro embedded app tool present", Boolean(marketPulse) && marketPulse.app === true && String(mpOut?.html || "").includes("<iframe"));

// New Creator Lab suite checks (Diagram Design, Humanizer, Ollama, OpenMontage Studio)
const diagTool = tools.find((t) => t.id === "editorial-diagram-generator");
const diagOut = diagTool?.run?.({
  layout: "architecture",
  title: "Edge Flow",
  subtitle: "4PX GRID",
  theme: "light",
  accent: "#ff3b1d",
  nodes: "* Client | Static\n* Edge | Middleware\n* Extra | Ignored focal\nCDN | Cache"
}, { root: document.body, outputEl: new El("div"), values: () => ({}), cleanup: [], run: () => {} });
check("Editorial Diagram Generator builds zero-shadow SVG & caps focal accents at 2",
  Boolean(diagTool) && diagTool.cat === "brand" &&
  String(diagOut?.html || "").includes("<svg") &&
  String(diagOut?.text || "").includes("2/2 focal accents") &&
  Array.isArray(diagOut?.actions) && diagOut.actions.some((a) => a.label === "Download HTML") && diagOut.actions.some((a) => a.label === "Download PNG (2×)"));

const humTool = tools.find((t) => t.id === "ai-prose-humanizer");
const humOut = humTool?.run?.({
  draft: "In today's fast-paced digital landscape, leveraging `npm run build` at https://natwarrathore.in/tools/ saves $1,200. In conclusion, I hope this helps!",
  tone: "editorial",
  audience: "founders"
}, { root: document.body, outputEl: new El("div"), values: () => ({}), cleanup: [], run: () => {} });
check("AI Prose Humanizer detects tells & preserves code/URLs/numbers",
  Boolean(humTool) && humTool.cat === "ai" &&
  String(humOut?.html || "").includes("ncw-hum-mark") &&
  String(humOut?.text || "").includes("`npm run build`") &&
  String(humOut?.text || "").includes("https://natwarrathore.in/tools/") &&
  String(humOut?.text || "").includes("$1,200") &&
  !String(humOut?.text || "").includes("In conclusion,"));

const ollamaTool = tools.find((t) => t.id === "local-ai-ollama-connector");
let ollamaPrivacyBlocked = false;
try {
  globalThis.CWOllama?.normalizeLocalUrl("https://evil.example.com:11434");
} catch { ollamaPrivacyBlocked = true; }
const ollamaOut = ollamaTool?.run?.(defaultValues(ollamaTool), { root: document.body, outputEl: new El("div"), values: () => ({}), cleanup: [], run: () => {} });
check("Local AI Ollama Connector enforces loopback lock & provides OLLAMA_ORIGINS instructions",
  Boolean(ollamaTool) && ollamaTool.cat === "ai" && ollamaPrivacyBlocked &&
  String(ollamaOut?.html || "").includes("OLLAMA_ORIGINS"));

const omTool = tools.find((t) => t.id === "openmontage-studio-brief-pipeline-builder");
const omOut = omTool?.run?.(defaultValues(omTool), { root: document.body, outputEl: new El("div"), values: () => ({}), cleanup: [], run: () => {} });
check("OpenMontage Studio Builder outputs 6-stage pipeline YAML/MD/JSON + GitHub link",
  Boolean(omTool) && omTool.cat === "creator" &&
  ["research:", "script:", "scene_plan:", "assets:", "edit:", "compose:"].every((k) => String(omOut?.text || "").includes(k)) &&
  String(omOut?.html || "").includes("github.com/OpenMontageInc/OpenMontage") &&
  Array.isArray(omOut?.actions) && omOut.actions.some((a) => a.label === "Download YAML") && omOut.actions.some((a) => a.label === "Download JSON"));
check("popular tool ids all exist", (globalThis.CWTools?.popular || []).every((id) => tools.some((t) => t.id === id)));
let toolOpenOk = true;
for (const id of [tools[0].id, "qr-code-generator", "indian-gst-calculator"]) {
  try {
    if (!globalThis.CWTools.openTool(id)) toolOpenOk = false;
    globalThis.CWTools.closeTool();
  } catch (e) { toolOpenOk = false; }
}
check("tool workspace opens & closes via deep link", toolOpenOk);
const typoTools = globalThis.CWFuzzy?.searchTools("gst calculater") || [];
check("fuzzy typo search finds tools", typoTools.some((t) => t.id === "indian-gst-calculator"), typoTools.slice(0, 3).map((t) => t.name).join(", "));

/* ---------- 4b. Services & case studies (local /media assets) ---------- */
const mediaExists = (u) => {
  if (!String(u).startsWith("/media/")) return false;
  const rel = u.slice(1).split("?")[0];
  return exists(rel) || exists(rel + ".webp") || exists(rel + ".jpg") || exists(rel + ".png");
};
const services = globalThis.CWServices?.services;
check("10 service cards defined", Array.isArray(services) && services.length === 10, String(services?.length));
check("service cards have local media, turnaround, deliverables",
  Boolean(services) && services.every((s) => mediaExists(s.img) && s.turnaround && s.deliverables && s.badge && s.points?.length >= 3));
const cases = globalThis.CWCaseStudies?.items;
check("8 case studies defined", Array.isArray(cases) && cases.length === 8, String(cases?.length));
check("case studies complete (local media, before/after, deliverables, metrics)",
  Boolean(cases) && cases.every((c) => mediaExists(c.img) && c.before && c.after && c.summary && c.deliverables?.length >= 3 && c.metrics?.length === 3));
check("case study IDs unique", Boolean(cases) && new Set(cases.map((c) => c.id)).size === 8);
if (globalThis.CWCaseStudies && Array.isArray(cases)) {
  let openOk = true;
  for (const c of cases) {
    try { globalThis.CWCaseStudies.open(c.id); globalThis.CWCaseStudies.close(); } catch { openOk = false; }
  }
  check("all 8 case study modals open & close without errors", openOk);
}

/* ---------- 5. Blog audit (1,100 built-in + 9,006 indexed = 10,106) ---------- */
const articles = globalThis.NCW_BLOG_ARTICLES;
check("blog built-in dataset has 1,100 articles", Array.isArray(articles) && articles.length === 1100, String(articles?.length));
check("blog built-in IDs unique", new Set(articles.map((a) => a.id)).size === 1100);
check("blog built-in titles unique", new Set(articles.map((a) => a.title)).size === 1100);
check("every built-in article has rich body", articles.every((a) => a.sections?.length >= 3 && a.checklist?.length >= 2 && a.takeaways?.length >= 2 && a.tools?.length >= 1));
const badCovers = articles.filter((a) => {
  let c = "";
  try { c = globalThis.CWBlogs?.cover ? globalThis.CWBlogs.cover(a) : ""; } catch { c = ""; }
  const ownArt = c.includes(`<img src="/art/${encodeURIComponent(a.id)}-cover.svg?c=${encodeURIComponent(a.category)}&amp;h=`) && c.includes("&amp;v=20261220h");
  const ownPhoto = /data-blog-alt-src="\/media\/photos\/[a-z0-9-]+\/[a-z0-9-]+\.webp\?v=20261220f"/.test(c);
  return !c || !c.includes("<img") || !c.includes("article-cat-pill") || !c.includes("article-format-pill") || !c.includes("article-cover__angle") || !ownArt || !ownPhoto;
});
check("all 1,100 built-in articles have unique /art/ covers with local editorial photograph fallback", badCovers.length === 0, `${badCovers.length} bad`);
const reelSample = articles.filter((a) => a.category === "reels").slice(0, 12);
const reelCovers = reelSample.map((a) => globalThis.CWBlogs?.cover?.(a) || "");
const coverImages = reelCovers.map((c) => (c.match(/<img src="([^"]+)"/) || [])[1]);
check("blog covers vary image and headline", new Set(coverImages).size === reelSample.length && new Set(reelCovers).size === reelSample.length, `${new Set(coverImages).size} unique covers`);
check("blog card excerpts vary", new Set(reelSample.map((a) => a.excerpt)).size >= 8, `${new Set(reelSample.map((a) => a.excerpt)).size} unique`);
const catCount = {};
articles.forEach((a) => { catCount[a.category] = (catCount[a.category] || 0) + 1; });
check("all 10 blog categories populated", Object.keys(catCount).length === 10, JSON.stringify(catCount));
check("all 1,100 built-in guides resolve by deep-link id", articles.every((a) => globalThis.CWBlogs?.findArticle(a.id)?.id === a.id));

const extraIndex = JSON.parse(read("data/articles/index.json"));
const combinedIds = new Set([...articles.map((a) => a.id), ...extraIndex.map((r) => r.id)]);
check("total article library is 10,106 with unique IDs",
  extraIndex.length === 9006 && combinedIds.size === 10106,
  `${articles.length} built-in + ${extraIndex.length} indexed = ${combinedIds.size} unique`);

const verticalGuards = [
  ["phoenix-aeronova.webp", () => false],
  ["fabricare.webp", (t) => /\b(laundry|garments?|dry[- ]?clean|apparel)\b/i.test(t)],
  ["clinic.webp", (t) => /\b(clinics?|hospitals?|doctors?|medical|health(?:care)?|dental|dentists?|opd|patients?|pharmac(?:y|ies)|diagnostics?|physio(?:therapy)?)\b/i.test(t)],
  ["cafe.webp", (t) => /\bcaf[eé]s?(?![a-z0-9_])|\b(coffee|baker(?:y|ies))\b/i.test(t)],
  ["restaurant-food.webp", (t) => /\b(restaurants?|foods?|kitchens?|catering|dining|chefs?)\b/i.test(t)],
  ["realestate.webp", (t) => /\b(real[- ]?estate|propert(?:y|ies)|walkthroughs?|villas?|builders?|apartments?|site[- ]?(?:visit|progress|office)|handovers?|neighbourhoods?)\b/i.test(t)],
  ["ad-18WTaCFPnW.webp", (t) => /\b(real[- ]?estate|propert(?:y|ies)|walkthroughs?|villas?|builders?|apartments?|site[- ]?(?:visit|progress|office)|handovers?|neighbourhoods?)\b/i.test(t)],
  ["fitness-wellness.webp", (t) => /\b(fitness|gyms?|workouts?|wellness|athletes?|trainers?|transformations?)\b/i.test(t)],
  ["salon-hospitality.webp", (t) => /\b(salons?|spas?|jewel(?:ry|lery)?|boutiques?|fashion|beaut(?:y|ies)|hospitality|weddings?|hotels?)\b/i.test(t)],
  ["d2c-ecommerce.webp", (t) => /\b(d2c|e-?commerce|ecommerce|products?|packaging|labels?|pharma|skincare|unboxing|packshots?)\b/i.test(t)],
  ["social-reels.webp", () => false]
];
const sampledIndexed = extraIndex.filter((_, idx) => idx % 10 === 0).map((r) => ({
  id: r.id, title: r.t, category: r.c, short: r.s, date: r.d, readMins: r.r,
  excerpt: r.x, images: [r.i], tags: r.k, audience: r.u
}));
const bogusIntroGuard = /(?:^|\/)media\/(?:cw_reels|cw_grading|cw_hero|cw_logo|cw_design|pf-[a-z-]+|blog\/[a-z0-9-]+)\.webp(?:$|\?)/i;
const photoAuditSet = [...articles, ...sampledIndexed];
const decodeEntities = (v) => String(v || "").replace(/&amp;/g, "&");
const coverIssues = [];
const auditCoverImages = new Set();
const fallbackPhotos = new Set();
const coverClusters = new Map();
for (const a of photoAuditSet) {
  const coverHtml = globalThis.CWBlogs?.cover?.(a) || "";
  const img = decodeEntities((coverHtml.match(/<img src="([^"]+)"/) || [])[1] || "");
  const fallback = decodeEntities((coverHtml.match(/data-blog-alt-src="([^"]+)"/) || [])[1] || "");
  auditCoverImages.add(img);
  if (!img) { coverIssues.push(`${a.id}: missing cover image`); continue; }
  if (bogusIntroGuard.test(img)) { coverIssues.push(`${a.id}: shared stock pool image ${img}`); continue; }
  const artMatch = img.match(/^\/art\/([^/]+)-cover\.svg\?c=([a-z]+)&h=([^&]+)&v=20261220h$/);
  if (!artMatch) { coverIssues.push(`${a.id}: not a versioned per-article /art/ cover ${img}`); continue; }
  if (decodeURIComponent(artMatch[1]) !== a.id) coverIssues.push(`${a.id}: cover filename does not match id ${img}`);
  if (artMatch[2] !== a.category) coverIssues.push(`${a.id}: cover category mismatch ${img}`);
  if (!artMatch[3]) coverIssues.push(`${a.id}: cover heading missing ${img}`);
  const photoMatch = fallback.match(/^\/media\/photos\/([a-z0-9-]+)\/[a-z0-9-]+\.webp\?v=20261220f$/);
  if (!photoMatch) { coverIssues.push(`${a.id}: missing versioned local photograph fallback ${fallback}`); continue; }
  coverClusters.set(a.id, photoMatch[1]);
  fallbackPhotos.add(fallback);
  if (!exists(fallback.split("?")[0].replace(/^\//, ""))) coverIssues.push(`${a.id}: missing photo file ${fallback}`);
}
const verticalPhotoExpect = [
  [/\b(laundry|dry[- ]?clean|garments?|apparel)\b/i, new Set(["laundry"])],
  [/\b(clinic|clinics|hospital|hospitals|doctor|doctors|medical|dental|dentist|dentists|pharmacy|patients?)\b/i, new Set(["clinic"])],
  [/\b(cafe|cafes|café|cafés|coffee|bakery|bakeries|barista)\b/i, new Set(["cafe"])],
  [/\b(restaurant|restaurants|chef|chefs|kitchen|dining|catering)\b/i, new Set(["restaurant"])],
  [/\b(real[- ]?estate|property|properties|villa|villas|apartment|apartments|walkthrough|walkthroughs)\b/i, new Set(["realestate"])],
  [/\b(fitness|gym|gyms|workout|workouts|yoga|athlete|athletes)\b/i, new Set(["fitness"])],
  [/\b(salon|salons|spa|barber|jewel(?:ry|lery)|bridal)\b/i, new Set(["salon"])]
];
const clusterMismatches = [];
for (const a of photoAuditSet) {
  const cluster = coverClusters.get(a.id);
  if (!cluster) continue;
  const primary = `${a.topic || a.title || ""}`;
  for (const [re, allowed] of verticalPhotoExpect) {
    if (re.test(primary)) {
      if (!allowed.has(cluster)) clusterMismatches.push(`${a.id}: ${re.source.slice(0, 18)} -> ${cluster}`);
      break;
    }
  }
}
check("every article cover is a unique per-article /art/ illustration with topical local photograph fallback",
  coverIssues.length === 0 && auditCoverImages.size === photoAuditSet.length && fallbackPhotos.size >= 150 && clusterMismatches.length === 0,
  `${auditCoverImages.size} distinct covers / ${photoAuditSet.length} articles, ${fallbackPhotos.size} fallback photos | ${coverIssues.slice(0, 3).join(" | ")} | ${clusterMismatches.slice(0, 3).join(" | ")}`);

/* Every article in the full 10,106 library (built-in + indexed) must resolve
   to its own unique cover URL, never a shared pooled photo. */
const fullLibrary = [
  ...articles,
  ...extraIndex.map((r) => ({ id: r.id, title: r.t, category: r.c, short: r.s, date: r.d, readMins: r.r, excerpt: r.x, images: [r.i], tags: r.k, audience: r.u }))
];
const fullCoverIssues = [];
const fullCoverSet = new Set();
for (const a of fullLibrary) {
  const cover = globalThis.CWBlogs?.resolvedImage?.(a, 1400) || "";
  fullCoverSet.add(cover);
  const expected = `/art/${encodeURIComponent(a.id)}-cover.svg?c=${encodeURIComponent(a.category)}&h=`;
  if (!cover.startsWith(expected) || !cover.endsWith("&v=20261220h")) fullCoverIssues.push(`${a.id}: ${cover}`);
}
check("all 10,106 articles resolve to 10,106 unique per-article covers",
  fullLibrary.length === 10106 && fullCoverSet.size === 10106 && fullCoverIssues.length === 0,
  `${fullCoverSet.size} unique covers / ${fullLibrary.length} articles | ${fullCoverIssues.slice(0, 3).join(" | ")}`);

let photoCredits = [];
try { photoCredits = JSON.parse(read("media/photos/credits.json")); } catch { photoCredits = []; }
check("internet-sourced photographs carry source, author and free license credits",
  photoCredits.length >= 150 && exists("media/photos/CREDITS.md") &&
  photoCredits.every((c) => /^\/media\/photos\/[a-z0-9-]+\/[a-z0-9-]+\.webp$/.test(c.file) && exists(c.file.slice(1)) && c.title && c.artist && c.license && /^https:\/\/commons\.wikimedia\.org\//.test(c.source)),
  `${photoCredits.length} credits`);
check("article inline figures render unique per-section /art/ illustrations with local photo fallback", (() => {
  const sample = articles.slice(0, 5);
  const seen = new Set();
  const ok = sample.every((a) => {
    for (let i = 0; i < (a.sections || []).length; i++) {
      const fig = globalThis.CWBlogs?.articleFigure ? globalThis.CWBlogs.articleFigure(a, i) : "";
      if (!fig) return false;
      const primary = (fig.match(/<img src="([^"]+)"/) || [])[1] || "";
      if (!primary.includes(`/art/${encodeURIComponent(a.id)}-s${i + 1}.svg?c=${encodeURIComponent(a.category)}&amp;h=`) || !primary.includes("&amp;v=20261220h")) return false;
      if (seen.has(primary)) return false;
      seen.add(primary);
      if (!/data-blog-alt-src="\/media\/photos\/[a-z0-9-]+\/[a-z0-9-]+\.webp\?v=20261220f"/.test(fig)) return false;
    }
    return true;
  });
  return ok && seen.size >= 15;
})());

const verticalClashGuards = [
  ["clinic", /\b(clinic|clinics|hospital|hospitals|doctor|doctors|medical|health|healthcare|dental|diagnostic|diagnostics|pharmacy|pharma)\b/i],
  ["food", /\b(cafe|cafes|café|cafés|coffee|bakery|restaurant|restaurants|food|menu|kitchen|dining)\b/i],
  ["realestate", /\b(real[- ]?estate|property|properties|walkthrough|walkthroughs|villa|builder|apartment)\b/i],
  ["edu", /\b(coach|coaches|coaching|institute|institutes|school|schools|tuition|academy|course|edtech|educator|educators)\b/i],
  ["ecom", /\b(e-?commerce|ecommerce|d2c|products?|packaging|skincare|ugc|unboxing)\b/i],
  ["fitness", /\b(fitness|gym|gyms|workout|wellness|athlete)\b/i],
  ["salon", /\b(salon|salons|spa|jewel|jewellery|wedding|fashion|beauty|hotel|hotels|boutique)\b/i],
  ["media", /\b(gaming|podcast|podcasters|music|travel|vlog|news|aftermovie)\b/i]
];
const verticalClashes = [];
for (const a of photoAuditSet) {
  const tvs = verticalClashGuards.filter(([, re]) => re.test(a.topic || a.title || "")).map(([k]) => k);
  const avs = verticalClashGuards.filter(([, re]) => re.test(a.audience || "")).map(([k]) => k);
  if (tvs.length && avs.length && !tvs.some((k) => avs.includes(k))) {
    verticalClashes.push(`${a.id}: ${a.topic || a.title} vs ${a.audience}`);
  }
}
check("zero multi-vertical category mixing across built-in and sampled articles",
  verticalClashes.length === 0, verticalClashes.slice(0, 5).join(" | "));

const catAudienceIssues = Object.entries(globalThis.CWBlogs?.categories || {}).filter(([catId, cat]) => {
  const used = new Set(articles.filter((a) => a.category === catId).map((a) => a.audience));
  return used.size < cat.audiences.length;
}).map(([catId]) => catId);
check("all 10 blog categories rotate across every configured audience", catAudienceIssues.length === 0, catAudienceIssues.join(", "));

const indexById = new Map(extraIndex.map((r) => [r.id, r]));
const coverBase = (u) => String(u || "").split("?")[0];
const expectedCover = (id, raw = false) => {
  const cleanId = decodeURIComponent(id);
  const row = indexById.get(cleanId);
  const source = row
    ? { id: row.id, title: row.t, category: row.c }
    : globalThis.CWBlogs?.findArticle(cleanId);
  const url = source ? globalThis.CWBlogs?.resolvedImage(source) : "";
  return raw ? url : String(url || "").split("?")[0];
};
const prerenderCards = [...blogHtml.matchAll(/<article class="article-card[^"]*" data-article-id="([^"]+)">[\s\S]*?<img src="([^"]+)"/g)];
const prerenderMismatch = prerenderCards.filter((m) => {
  const expected = expectedCover(m[1]);
  return !expected || coverBase(m[2]) !== expected;
});
check("blog/index.html 12 prerendered covers match article index / resolvedImage 100% (versioned URLs)",
  prerenderCards.length === 12 && prerenderMismatch.length === 0,
  `${prerenderCards.length} cards, ${prerenderMismatch.length} mismatches`);

const homeJournalCards = [...homeHtml.matchAll(/<article class="journal__card[^"]*"[^>]*><a class="journal__media" href="\/blog\/\?article=([^"]+)"[^>]*><img src="([^"]+)"/g)];
const homeJournalMismatch = homeJournalCards.filter((m) => {
  const id = decodeURIComponent(m[1]);
  const expected = expectedCover(id);
  const src = decodeEntities(m[2]);
  const inBundle = homeBundle.includes(`"id":"${id}"`) && homeBundle.includes(`"image":"${src}"`);
  return !expected || coverBase(src) !== expected || !inBundle;
});
check("home/index.html & bundle journal covers match article index / resolvedImage 100%",
  homeJournalCards.length === 6 && homeJournalMismatch.length === 0,
  `${homeJournalCards.length} cards, ${homeJournalMismatch.length} mismatches`);

let articleOpenOk = true;
for (const a of articles.slice(0, 3)) {
  try {
    if (!(await globalThis.CWBlogs.openArticle(a.id))) articleOpenOk = false;
    globalThis.CWBlogs.closeArticle();
  } catch (e) { articleOpenOk = false; }
}
check("article reader opens & closes via deep link", articleOpenOk);
const fuzzyArticles = globalThis.CWFuzzy?.searchArticles("reel hooks") || [];
check("fuzzy search finds guides", fuzzyArticles.length > 0, String(fuzzyArticles.length));
const commandItems = globalThis.CWExperience?.commandItems?.() || [];
check("command bar indexes every tool and built-in guide",
  commandItems.length >= 1200 && tools.every((t) => commandItems.some((i) => i.type === "tool" && i.id === t.id)) && articles.every((a) => commandItems.some((i) => i.type === "article" && i.id === a.id)),
  `${commandItems.length} entries`);
check("command bar includes services, cases and actions",
  ["service", "case", "action"].every((type) => commandItems.some((i) => i.type === type)));

/* ---------- 6. AI assistant ---------- */
check("AI assistant API loaded", Boolean(globalThis.CWAIAssistant && typeof globalThis.CWAIAssistant.ask === "function"));
if (globalThis.CWAIAssistant) {
  let askOk = true;
  try { await globalThis.CWAIAssistant.ask("I need reels for my clinic"); } catch (e) { askOk = false; }
  check("AI assistant handles a typed query", askOk);
  check("AI assistant recommends tools", Array.isArray(globalThis.CWAIAssistant.recommendTools("gst")));
  check("AI assistant recommends articles", Array.isArray(globalThis.CWAIAssistant.recommendArticles("reels")));
}

/* ---------- 7. Remote photography availability (optional) ---------- */
if (!OFFLINE) {
  const sources = html + css + read("js/site-content.js") + read("js/blogs-500-engine.js");
  const photoIds = [...new Set([...sources.matchAll(/photo-[0-9a-f]+-[0-9a-zA-Z]+/g)].map((m) => m[0]))];
  const urls = photoIds.map((id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=120&q=40`);
  const bad = [];
  let cursor = 0;
  async function probe(url) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
        if (res.ok) return true;
        if (res.status === 404 || res.status === 410) return false;
      } catch (e) { /* transient: retry */ }
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
    return false;
  }
  async function worker() {
    while (cursor < urls.length) {
      const i = cursor++;
      if (!(await probe(urls[i]))) bad.push(`${photoIds[i]} (unreachable)`);
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
  check("all remote photos resolve", bad.length === 0, (bad.length ? bad.slice(0, 6).join(", ") + " — " : "") + `${photoIds.length} checked`);
}

/* ---------- Report ---------- */
const line = "─".repeat(72);
console.log(`\n${line}\n  CREATIVE WORLD AUTOMATED AUDIT\n${line}`);
for (const r of results) console.log(`${r.ok ? "✓" : "✗"} ${r.name}${r.detail ? `  — ${r.detail}` : ""}`);
console.log(line);
console.log(failed ? `FAILED: ${failed} check(s)` : "ALL CHECKS PASSED");
console.log(line);
if (failed) process.exitCode = 1;
