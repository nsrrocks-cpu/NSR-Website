/* Phase 1 local QA: broken internal links, console errors, 375px overflow.
   Usage: node scripts/verify-phase1.cjs */
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const PORT = Number(process.env.PORT || 8399);
const BASE = `http://127.0.0.1:${PORT}`;
const CORE_HTML = [
  "home/index.html",
  "index.html",
  "tools/index.html",
  "tools/video-editor/index.html",
  "blog/index.html",
  "frames/index.html",
  "privacy/index.html",
  "motion/index.html",
  "apps/marketpulse-pro/index.html"
];
const BROWSER_PAGES = [
  "/home/",
  "/tools/",
  "/tools/video-editor/",
  "/blog/",
  "/blog/?cat=reels",
  "/frames/",
  "/privacy/",
  "/apps/marketpulse-pro/"
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function extractIds(htmlStr) {
  return new Set([...htmlStr.matchAll(/(?<![a-zA-Z-])id="([^"]+)"/g)].map((m) => m[1]));
}

const homeIds = extractIds(fs.readFileSync(path.join(ROOT, "home/index.html"), "utf8"));

function routeExists(href, currentIds, currentFile) {
  const [rawPath, hash] = href.split("#");
  const p0 = rawPath.split("?")[0];
  if (/^https?:/.test(p0) || p0.startsWith("mailto:") || p0.startsWith("tel:") || p0.startsWith("data:")) return { ok: true };
  if (!p0) {
    if (!hash) return { ok: true };
    return currentIds.has(hash) ? { ok: true } : { ok: false, target: `#${hash}` };
  }
  if (p0 === "/" && hash) {
    return homeIds.has(hash) ? { ok: true } : { ok: false, target: `/#${hash}` };
  }
  const baseDir = p0.startsWith("/") ? ROOT : path.dirname(path.join(ROOT, currentFile));
  const p = p0.startsWith("/") ? p0.slice(1) : p0;
  const target = path.join(baseDir, p);
  const exists = fs.existsSync(target) || fs.existsSync(path.join(target, "index.html"));
  return { ok: exists, target: p0 };
}

async function browserCheck(route, width, height, port) {
  const chrome = spawn("chromium-browser", ["--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", `--remote-debugging-port=${port}`, "--hide-scrollbars", `--window-size=${width},${height}`, "about:blank"], { stdio: "ignore" });
  let target = null;
  for (let i = 0; i < 40 && !target; i++) { await sleep(400); try { target = JSON.parse(await (await fetch(`http://127.0.0.1:${port}/json/list`)).text()).find((t) => t.type === "page"); } catch (_) {} }
  if (!target) { chrome.kill("SIGKILL"); return { errors: ["no browser target"], info: {} }; }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  let id = 0; const pending = new Map(); const errors = [];
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.method === "Runtime.exceptionThrown") errors.push(String(m.params?.exceptionDetails?.text || "exception"));
    if (m.method === "Runtime.consoleAPICalled" && m.params?.type === "error") errors.push((m.params.args || []).map((a) => a.value || a.description || "").join(" "));
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  };
  await new Promise((r) => (ws.onopen = r));
  const send = (method, params = {}) => new Promise((res) => { const k = ++id; pending.set(k, res); ws.send(JSON.stringify({ id: k, method, params })); });
  const evalx = async (expression) => { const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }); return r.result?.result?.value ?? null; };
  await send("Runtime.enable");
  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 2, mobile: width < 700 });
  await send("Page.navigate", { url: BASE + route });
  await sleep(3200);
  const info = await evalx(`JSON.stringify({
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    h1: document.querySelectorAll('h1').length,
    h1Text: (document.querySelector('h1')?.textContent || '').trim(),
    preloaderVisible: (() => { const p = document.querySelector('.ncw-preloader'); return p ? getComputedStyle(p).display !== 'none' : false; })(),
    cards: document.querySelectorAll('.article-card').length,
    nestedBlogGrid: Boolean(document.querySelector('#blog-grid > .blog-grid')),
    activeCat: document.querySelector('#blog-filters .chip--active')?.dataset?.blogCat || null
  })`);
  ws.close(); chrome.kill("SIGKILL");
  return { errors, info: JSON.parse(info || "{}") };
}

(async () => {
  const server = spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1"], { cwd: ROOT, stdio: "ignore" });
  await sleep(1200);
  let failures = 0;
  console.log("== broken internal links & anchors ==");
  for (const f of CORE_HTML) {
    const html = fs.readFileSync(path.join(ROOT, f), "utf8");
    const ids = extractIds(html);
    const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    const bad = [];
    for (const href of new Set(hrefs)) {
      const r = routeExists(href, ids, f);
      if (!r.ok) bad.push(r.target);
    }
    console.log(f + ":", bad.length ? "BROKEN " + bad.join(", ") : "OK");
    failures += bad.length;
  }
  console.log("== browser checks (375px) ==");
  for (let i = 0; i < BROWSER_PAGES.length; i++) {
    const route = BROWSER_PAGES[i];
    const r = await browserCheck(route, 375, 812, 9410 + i);
    let ok = r.errors.length === 0 && r.info.overflow === 0 && r.info.h1 === 1 && !r.info.preloaderVisible;
    if (route === "/home/" && r.info.h1Text.includes("brands the world")) ok = false;
    if (route === "/blog/" && (r.info.cards < 12 || r.info.nestedBlogGrid)) ok = false;
    if (route === "/blog/?cat=reels" && (r.info.cards < 12 || r.info.activeCat !== "reels" || r.info.nestedBlogGrid)) ok = false;
    console.log(route + ":", ok ? "OK" : "FAIL", JSON.stringify(r));
    if (!ok) failures++;
  }
  server.kill("SIGKILL");
  console.log(failures === 0 ? "PHASE 1 CHECKS PASSED" : `PHASE 1 CHECKS FAILED (${failures})`);
  process.exit(failures === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
