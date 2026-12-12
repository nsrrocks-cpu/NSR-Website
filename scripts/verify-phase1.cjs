/* Phase 1 local QA: broken internal links, console errors, 375px overflow.
   Usage: node scripts/verify-phase1.cjs */
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const PORT = Number(process.env.PORT || 8399);
const BASE = `http://127.0.0.1:${PORT}`;
const PAGES = ["/", "/tools/", "/blog/"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function routeExists(href) {
  let p = href.split("#")[0].split("?")[0];
  if (!p) return { ok: true };
  if (/^https?:/.test(p) || p.startsWith("mailto:") || p.startsWith("tel:")) return { ok: true };
  if (p.startsWith("/")) p = p.slice(1);
  const target = path.join(ROOT, p);
  return { ok: fs.existsSync(target) || fs.existsSync(path.join(target, "index.html")), target: p };
}

async function browserCheck(route, width, height, port) {
  const chrome = spawn("chromium-browser", ["--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", `--remote-debugging-port=${port}`, "--hide-scrollbars", `--window-size=${width},${height}`, "about:blank"], { stdio: "ignore" });
  let target = null;
  for (let i = 0; i < 40 && !target; i++) { await sleep(400); try { target = JSON.parse(await (await fetch(`http://127.0.0.1:${port}/json/list`)).text()).find((t) => t.type === "page"); } catch (_) {} }
  if (!target) { chrome.kill("SIGKILL"); return { errors: ["no browser target"], overflow: null }; }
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
  await sleep(4200);
  const info = await evalx(`JSON.stringify({overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, h1: document.querySelectorAll('h1').length, cards: document.querySelectorAll('.article-card').length})`);
  ws.close(); chrome.kill("SIGKILL");
  return { errors, info: JSON.parse(info || "{}") };
}

(async () => {
  const server = spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1"], { cwd: ROOT, stdio: "ignore" });
  await sleep(1200);
  let failures = 0;
  console.log("== broken internal links ==");
  for (const f of ["index.html", "tools/index.html", "blog/index.html"]) {
    const html = fs.readFileSync(path.join(ROOT, f), "utf8");
    const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    const bad = [];
    for (const href of new Set(hrefs)) {
      const r = routeExists(href);
      if (!r.ok) bad.push(r.target);
    }
    console.log(f + ":", bad.length ? "BROKEN " + bad.join(", ") : "OK");
    failures += bad.length;
  }
  console.log("== browser checks (375px) ==");
  for (let i = 0; i < PAGES.length; i++) {
    const r = await browserCheck(PAGES[i], 375, 812, 9410 + i);
    const ok = r.errors.length === 0 && r.info.overflow === 0;
    console.log(PAGES[i] + ":", ok ? "OK" : "FAIL", JSON.stringify(r));
    if (!ok) failures++;
  }
  server.kill("SIGKILL");
  console.log(failures === 0 ? "PHASE 1 CHECKS PASSED" : `PHASE 1 CHECKS FAILED (${failures})`);
  process.exit(failures === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
