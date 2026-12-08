#!/usr/bin/env node
/* ==========================================================================
   NR Visual Studio — automated DOM, asset & runtime audit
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
  ...fs.readdirSync(path.join(ROOT, "js/vendor")).filter((f) => f.endsWith(".js")).map((f) => "js/vendor/" + f)
];
for (const file of jsFiles) {
  try { execFileSync(process.execPath, ["--check", path.join(ROOT, file)], { stdio: "pipe" }); check(`syntax ${file}`, true); }
  catch (e) { check(`syntax ${file}`, false, String(e.stderr || e.message).slice(0, 300)); }
}

/* ---------- 2. Static HTML / CSS / SEO ---------- */
const html = read("index.html");
const css = read("css/styles.css");

check("index.html has exact NR monogram group", html.includes('class="logo-glyphs"') && html.includes("M12 38 V10 L30 38 V10"));
check("light gradient stops #1E78FF/#6C3CE9/#D41EE8", /#1E78FF/i.test(html) && /#6C3CE9/i.test(html) && /#D41EE8/i.test(html));
check("dark logo inversion CSS rule", css.includes('[data-theme="dark"] .logo-mark .logo-glyphs path') && css.includes("stroke: #ffffff"));
check("dark neon aura CSS", css.includes("drop-shadow(0 0 12px rgba(30, 120, 255, .65))") && css.includes("drop-shadow(0 0 22px rgba(212, 30, 232, .45))"));
check("dark obsidian background token", css.includes("--bg: #050811"));
check("brand palette tokens (light + dark)", css.includes("--surface: #f5f8ff") && css.includes("--border: #e0e7ff") && css.includes("--text: #090d1f") && css.includes("--glass-border: rgba(124, 42, 232, 0.32)"));
check("glass card token", css.includes("rgba(14, 20, 38, 0.78)"));
check("bento hero stage present", html.includes('id="bento-stage"') && html.includes("bento-reel") && html.includes("bento-youtube") && html.includes("bento-brand") && html.includes("bento-ai"));
check("bento floating badges", html.includes("4K · 60fps") && html.includes("24–48h Delivery") && html.includes("Revisions Until Right"));
check("header/footer/mini logos share exact NR geometry", (html.match(/M12 38 V10 L30 38 V10/g) || []).length >= 3 && html.includes("brandGradientFooter") && html.includes("brandGradientMini"));
check("dark-mode glass card styling", css.includes("backdrop-filter: blur(18px)") && css.includes('data-theme="dark"') && css.includes("--glass: rgba(14, 20, 38, 0.78)"));
check("tool category icon badges", read("js/tools-data-and-engine.js").includes("NCW_CAT_ICONS") && read("js/tools-data-and-engine.js").includes("tool-cat-badge"));
check("tool popular & AI tags", read("js/tools-data-and-engine.js").includes("Most Popular") && read("js/tools-data-and-engine.js").includes("AI Powered"));
check("case study WhatsApp CTA", read("js/site-content.js").includes("Order Similar Project on WhatsApp"));
check("case-study category filters", html.includes('id="case-filters"') && read("js/site-content.js").includes("data-case-filter") && read("js/site-content.js").includes("caseFilter"));
check("hero showcase raw→final compare", (html.match(/grade-img grade-img--raw/g) || []).length >= 2 && html.includes("bento-compare-hint"));
check("dynamic deep-link titles", read("js/theme-and-ui.js").includes("window.CWMeta") && read("js/tools-data-and-engine.js").includes("CWMeta?.set") && read("js/blogs-500-engine.js").includes("CWMeta?.set"));
check("estimator batch size", html.includes('name="est-size"') && read("js/experience.js").includes("est-size"));
check("case studies section + modal", html.includes('id="case-grid"') && html.includes('id="case-modal"'));
check("tools split workspace markup hook", read("js/tools-data-and-engine.js").includes("ncw-tool-split"));
check("blog editorial cover hook", read("js/blogs-500-engine.js").includes("articleCover"));
check("page size 12/24/48 options", /value="12" selected/.test(read("js/blogs-500-engine.js")) && /value="24"/.test(read("js/blogs-500-engine.js")) && /value="48"/.test(read("js/blogs-500-engine.js")));
check("WhatsApp number wired", (html + read("js/ai-assistant.js")).includes("919241111191"));

/* ---------- 2b. Interactive flagship layer ---------- */
const experience = read("js/experience.js");
const hero3d = read("js/hero-3d.js");
const toolsSrc = read("js/tools-data-and-engine.js");
const blogsSrc = read("js/blogs-500-engine.js");
const vendorOk = (name) => exists("js/vendor/" + name) && fs.statSync(path.join(ROOT, "js/vendor", name)).size > 1000;
check("vendored libraries present (three, gsap, ScrollTrigger, lenis, lucide, fuse, confetti)",
  ["three.module.min.js", "gsap.min.js", "ScrollTrigger.min.js", "lenis.min.js", "lucide.min.js", "fuse.min.js", "canvas-confetti.min.js"].every(vendorOk));
check("all libraries wired into index.html",
  ["gsap.min.js", "ScrollTrigger.min.js", "lenis.min.js", "lucide.min.js", "fuse.min.js", "canvas-confetti.min.js"].every((f) => html.includes(`js/vendor/${f}`)));
check("Three.js hero stage + sculpture + particles",
  html.includes('id="hero-3d"') && html.includes('id="hero-3d-canvas"') && hero3d.includes("TorusKnotGeometry") && hero3d.includes("PointsMaterial") && hero3d.includes("deviceorientation"));
check("Three.js theme-aware day/night palette",
  hero3d.includes("cw:themechange") && hero3d.includes("0x1e78ff") && hero3d.includes("0xd41ee8") && hero3d.includes("prefers-reduced-motion"));
check("GSAP ScrollTrigger choreography",
  experience.includes("registerPlugin(ScrollTrigger)") && experience.includes("matchMedia") && experience.includes("scrollTrigger"));
check("Lenis smooth scroll with overlay pause",
  experience.includes("new window.Lenis") && experience.includes("lenis.stop()") && experience.includes("lenis.start()"));
check("magnetic cursor + tilt glare",
  experience.includes("cw-cursor") && experience.includes("is-tilting") && css.includes(".cw-cursor.is-active") && css.includes(".is-tilting"));
check("command bar ⌘K wiring",
  experience.includes("command-palette") && experience.includes("metaKey") && html.includes('id="command-trigger"'));
check("Fuse.js fuzzy bridge for tools, guides and command bar",
  experience.includes("window.CWFuzzy") && toolsSrc.includes("window.CWFuzzy") && blogsSrc.includes("window.CWFuzzy"));
check("tool deep links ?tool=", toolsSrc.includes('searchParams.get("tool")') && toolsSrc.includes('searchParams.set("tool"'));
check("article deep links ?article=", blogsSrc.includes('searchParams.get("article")') && blogsSrc.includes("?article="));
check("sample data button on every tool workspace", toolsSrc.includes("data-load-sample") && toolsSrc.includes("Sample data loaded"));
check("tool share link + hire CTA", toolsSrc.includes('btn("Share link", "share")') && toolsSrc.includes("Hire Natwar"));
check("daily viral drop section", html.includes('id="daily-drop"') && html.includes('id="daily-hook"') && experience.includes("DAILY_HOOKS") && experience.includes("FESTIVALS"));
check("price & turnaround estimator", html.includes('id="estimator-app"') && html.includes("data-est-deliverable") && experience.includes("initEstimator") && experience.includes("est-speed"));
check("trending tools strip", html.includes('id="trending-strip"') && experience.includes("cw-tool-uses"));
check("raw→final grade compare", html.includes("data-grade-compare") && css.includes(".grade-compare"));
check("confetti micro-celebrations", experience.includes("window.confetti") && experience.includes("celebrate("));
check("reader progress bar", blogsSrc.includes("reader-progress") && css.includes(".reader-progress"));
check("article pin-to-favorites", blogsSrc.includes("cw-fav-articles") && blogsSrc.includes("data-pin-article") && blogsSrc.includes('blogState.cat === "pinned"'));
check("BlogPosting JSON-LD on article open", blogsSrc.includes('"@type": "BlogPosting"'));
check("Lucide icon hydration", experience.includes("lucide.createIcons") && toolsSrc.includes("data-lucide"));
check("animated tool icon system", css.includes(".tool-icon .tg-orbit") && css.includes("@keyframes tgOrbit") && css.includes("@keyframes tgDash") && css.includes("prefers-reduced-motion") && toolsSrc.includes("toolIconSvg"));
check("sitemap lists tool deep links", read("sitemap.xml").includes("?tool="));
check("MarketPulse Pro app files hosted", exists("apps/marketpulse-pro/index.html") && exists("apps/marketpulse-pro/app.js") && exists("apps/marketpulse-pro/style.css"));
check("MarketPulse Pro embedded as a tool", toolsSrc.includes("/apps/marketpulse-pro/index.html?embed=1") && toolsSrc.includes("app: true"));
check("_headers allows same-origin app framing", read("_headers").includes("X-Frame-Options: SAMEORIGIN"));
check("Yahoo market relay function", exists("functions/api/market.js") && read("functions/api/market.js").includes("onRequestGet") && read("functions/api/market.js").includes("finance.yahoo.com"));
check("app uses same-origin relay + chart cache", read("apps/marketpulse-pro/app.js").includes("/api/market?url=") && read("apps/marketpulse-pro/app.js").includes("mp_chart_"));
check("MarketPulse top-picks scanner", read("apps/marketpulse-pro/index.html").includes('id="pane-picks"') && read("apps/marketpulse-pro/app.js").includes("function scanPicks") && read("apps/marketpulse-pro/app.js").includes("PICKS_UNIVERSE"));
check("INR conversion across price displays", read("apps/marketpulse-pro/app.js").includes("function fmtPriceInr") && (read("apps/marketpulse-pro/app.js").match(/fmtPriceInr\(/g) || []).length >= 30);
check("layout guards (anchor offset, media cap, card rhythm)", css.includes("scroll-margin-top") && css.includes("img, video, canvas, iframe, svg { max-width: 100%") && css.includes(".tool-card, .case-card, .article-card"));

const cssOpen = (css.match(/{/g) || []).length;
const cssClose = (css.match(/}/g) || []).length;
check("CSS braces balanced", cssOpen === cssClose, `${cssOpen}/${cssClose}`);

const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
const dupIds = ids.filter((id, i) => ids.indexOf(id) !== i);
check("no duplicate element IDs", dupIds.length === 0, dupIds.join(", "));
const idSet = new Set(ids);
const anchors = [...html.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]).filter(Boolean);
const missingAnchors = [...new Set(anchors.filter((a) => !idSet.has(a)))];
check("all in-page anchors resolve", missingAnchors.length === 0, missingAnchors.join(", "));

const localRefs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1])
  .filter((r) => !r.startsWith("http") && !r.startsWith("mailto:") && !r.startsWith("tel:") && !r.startsWith("#") && !r.startsWith("data:"));
const missingFiles = [...new Set(localRefs.map((r) => r.replace(/^\//, "").split("#")[0].split("?")[0]))].filter((r) => r && !exists(r));
check("no missing local asset references", missingFiles.length === 0, missingFiles.join(", "));
check("no empty src/href", !/(?:src|href)=""/.test(html));

const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
let ldOk = ld.length > 0;
for (const block of ld) { try { JSON.parse(block); } catch { ldOk = false; } }
check("JSON-LD parses", ldOk, `${ld.length} block(s)`);
check("Open Graph + Twitter meta", html.includes('property="og:title"') && html.includes('name="twitter:card"'));
check("sitemap.xml valid", exists("sitemap.xml") && read("sitemap.xml").includes("<urlset") && read("sitemap.xml").includes("</urlset>"));
check("robots.txt present", exists("robots.txt") && /sitemap:/i.test(read("robots.txt")));
check("_headers present", exists("_headers") && read("_headers").length > 50);
check("manifest + favicons", exists("manifest.webmanifest") && exists("favicon.svg") && exists("apple-touch-icon.svg"));
check("favicon uses exact NR geometry", read("favicon.svg").includes("M12 38 V10 L30 38 V10"));
check("NR Visual Studio brand applied", html.includes("<title>NR Visual Studio") && html.includes('class="logo-text">NR Visual Studio') && read("manifest.webmanifest").includes('"name": "NR Visual Studio"'));
check("canonical domain nrvisualstudio.com", html.includes('rel="canonical" href="https://nrvisualstudio.com/"') && read("sitemap.xml").includes("https://nrvisualstudio.com/") && read("robots.txt").includes("nrvisualstudio.com"));
check("no legacy brand or domain left", !/natwar-creative-world\.pages\.dev|Natwar Rathore Creative World/.test(html + read("manifest.webmanifest") + read("sitemap.xml") + read("robots.txt")));

/* ---------- 3. Fake DOM runtime ---------- */
let ctxProxy = null;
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
globalThis.location = { hash: "", origin: "https://example.com", pathname: "/", href: "https://example.com/" };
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
globalThis.CSS = { escape: (s) => String(s).replace(/[^a-zA-Z0-9_-]/g, "\\$&") };

/* Minimal DOMParser used by the On-Page SEO tool during the audit. */
globalThis.DOMParser = class {
  parseFromString(html) {
    const src = String(html || "");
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
    const doc = {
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
    return doc;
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

/* Load QR vendor as a classic script (top-level var becomes global). */
try { vm.runInThisContext(read("js/vendor/qrcode.js"), { filename: "qrcode.js" }); check("QR vendor loads", Boolean(globalThis.qrcode)); }
catch (e) { check("QR vendor loads", false, e.message); }

/* Fuse.js is pure JS: load the real vendored bundle so fuzzy search is tested for real. */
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

/* ---------- 4. Tools audit ---------- */
const tools = globalThis.NCW_TOOLS || globalThis.CWTools?.tools;
check("NCW_TOOLS is 101", Array.isArray(tools) && tools.length === 101, String(tools?.length));
check("tool IDs unique", new Set(tools.map((t) => t.id)).size === 101);
const catExpected = { ai: 12, brand: 12, creator: 12, seo: 12, business: 15, image: 10, pdf: 8, text: 10, construction: 10 };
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
check("all 101 tools execute without unexpected runtime errors", toolFailures.length === 0, toolFailures.slice(0, 8).join(" | "));

check("all 101 tools resolve by deep-link id", tools.every((t) => globalThis.CWTools?.findTool(t.id)?.id === t.id));
const toolIcons = tools.map((t) => globalThis.CWTools.iconSvg(t));
check("every tool has an animated SVG icon", toolIcons.every((svg) => svg.includes("<svg") && svg.includes("linearGradient") && /class="tg-/.test(svg)), String(toolIcons.filter((x) => !x).length));
const normalizedIcons = toolIcons.map((svg) => svg.replace(/tg\d+/g, "tg"));
check("tool icons are visually distinct", new Set(normalizedIcons).size >= 95, `${new Set(normalizedIcons).size} unique`);
check("tool icon gradient ids are unique", new Set(toolIcons.map((svg) => (svg.match(/id="(tg\d+)"/) || [])[1])).size === tools.length);
const marketPulse = tools.find((t) => t.id === "marketpulse-pro");
const mpOut = marketPulse?.run?.({}, { root: document.body, outputEl: new El("div"), values: () => ({}), cleanup: [], run: () => {} });
check("MarketPulse Pro is the 101st tool (embedded app)", Boolean(marketPulse) && marketPulse.app === true && String(mpOut?.html || "").includes("<iframe"));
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

/* ---------- 4b. Services & case studies ---------- */
const services = globalThis.CWServices?.services;
check("10 service cards defined", Array.isArray(services) && services.length === 10, String(services?.length));
check("service cards have photo, turnaround, deliverables", Boolean(services) && services.every((s) => /^https:\/\/images\.unsplash\.com\/photo-/.test(s.img) && s.turnaround && s.deliverables && s.badge && s.points?.length >= 3));
const cases = globalThis.CWCaseStudies?.items;
check("8 case studies defined", Array.isArray(cases) && cases.length === 8, String(cases?.length));
check("case studies complete (img, before/after, deliverables, metrics)", Boolean(cases) && cases.every((c) => /^https:\/\/images\.unsplash\.com\/photo-/.test(c.img) && c.before && c.after && c.summary && c.deliverables?.length >= 3 && c.metrics?.length === 3));
check("case study IDs unique", Boolean(cases) && new Set(cases.map((c) => c.id)).size === 8);
if (globalThis.CWCaseStudies && Array.isArray(cases)) {
  let openOk = true;
  for (const c of cases) {
    try { globalThis.CWCaseStudies.open(c.id); globalThis.CWCaseStudies.close(); } catch { openOk = false; }
  }
  check("all 8 case study modals open & close without errors", openOk);
}

/* ---------- 5. Blog audit ---------- */
const articles = globalThis.NCW_BLOG_ARTICLES;
check("blog has 500 articles", Array.isArray(articles) && articles.length === 500, String(articles?.length));
check("blog IDs unique", new Set(articles.map((a) => a.id)).size === 500);
check("blog titles unique", new Set(articles.map((a) => a.title)).size === 500);
check("every article has rich body", articles.every((a) => a.sections?.length >= 3 && a.checklist?.length >= 2 && a.takeaways?.length >= 2 && a.tools?.length >= 1));
const badCovers = articles.filter((a) => {
  let c = "";
  try { c = globalThis.CWBlogs?.cover ? globalThis.CWBlogs.cover(a) : ""; } catch { c = ""; }
  return !c || !c.includes("<img") || !c.includes("article-cat-pill") || !c.includes("article-format-pill") || !c.includes("article-cover__angle") || !c.includes("images.unsplash.com");
});
check("all 500 articles have editorial photo covers", badCovers.length === 0, `${badCovers.length} bad — ${badCovers.slice(0, 3).map((a) => a.id).join(", ")}`);
const reelSample = articles.filter((a) => a.category === "reels").slice(0, 12);
const reelCovers = reelSample.map((a) => globalThis.CWBlogs?.cover?.(a) || "");
const coverPhotos = reelCovers.map((c) => (c.match(/<img src="([^"]+)"/) || [])[1]);
check("blog covers vary photography and headline", new Set(coverPhotos).size >= 10 && new Set(reelCovers).size === reelSample.length, `${new Set(coverPhotos).size} unique photos`);
check("blog card excerpts vary", new Set(reelSample.map((a) => a.excerpt)).size >= 8, `${new Set(reelSample.map((a) => a.excerpt)).size} unique`);
const catCount = {};
articles.forEach((a) => { catCount[a.category] = (catCount[a.category] || 0) + 1; });
check("blog categories populated", Object.keys(catCount).length === 8, JSON.stringify(catCount));

check("all 500 guides resolve by deep-link id", articles.every((a) => globalThis.CWBlogs?.findArticle(a.id)?.id === a.id));
let articleOpenOk = true;
for (const a of articles.slice(0, 3)) {
  try {
    if (!globalThis.CWBlogs.openArticle(a.id)) articleOpenOk = false;
    globalThis.CWBlogs.closeArticle();
  } catch (e) { articleOpenOk = false; }
}
check("article reader opens & closes via deep link", articleOpenOk);
const fuzzyArticles = globalThis.CWFuzzy?.searchArticles("reel hooks") || [];
check("fuzzy search finds guides", fuzzyArticles.length > 0, String(fuzzyArticles.length));
const commandItems = globalThis.CWExperience?.commandItems?.() || [];
check("command bar indexes every tool and guide",
  commandItems.length >= 600 && tools.every((t) => commandItems.some((i) => i.type === "tool" && i.id === t.id)) && articles.every((a) => commandItems.some((i) => i.type === "article" && i.id === a.id)),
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
  check("all curated Unsplash photos resolve", bad.length === 0, (bad.length ? bad.slice(0, 6).join(", ") + " — " : "") + `${photoIds.length} checked`);
}

/* ---------- Report ---------- */
const line = "─".repeat(72);
console.log(`\n${line}\n  CREATIVE WORLD AUTOMATED AUDIT\n${line}`);
for (const r of results) console.log(`${r.ok ? "✓" : "✗"} ${r.name}${r.detail ? `  — ${r.detail}` : ""}`);
console.log(line);
console.log(failed ? `FAILED: ${failed} check(s)` : "ALL CHECKS PASSED");
console.log(line);
if (failed) process.exitCode = 1;
