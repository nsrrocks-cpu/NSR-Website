#!/usr/bin/env node
/* Screenshot any page with headless Chromium (no extra installs needed).
   Usage:
     node scripts/shot.cjs <url> [out.png] [width] [height] [full]
   Examples:
     node scripts/shot.cjs http://127.0.0.1:8462/                    -> home.png 1440x900
     node scripts/shot.cjs http://127.0.0.1:8462/home/ home-375.png 375 812
     node scripts/shot.cjs https://natwarrathore.in/ live.png 1440 900 full
   Tip: serve the repo first:  python3 -m http.server 8462
*/
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const [, , url = 'http://127.0.0.1:8462/', outArg, wArg, hArg, fullArg] = process.argv;
const OUT = outArg || 'home.png';
const W = parseInt(wArg || '1440', 10);
const H = parseInt(hArg || '900', 10);
const FULL = fullArg === 'full';
const PORT = 9310 + Math.floor(Math.random() * 80);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const chrome = spawn('chromium-browser', [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--remote-debugging-port=' + PORT, '--hide-scrollbars', '--force-device-scale-factor=1',
    '--window-size=' + W + ',' + H,
    '--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4',
    'about:blank',
  ], { stdio: 'ignore' });

  let target = null;
  for (let i = 0; i < 60 && !target; i++) {
    await sleep(400);
    try {
      const list = JSON.parse(await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).text());
      target = list.find((t) => t.type === 'page');
    } catch (e) { /* not up yet */ }
  }
  if (!target) { console.error('Could not start headless Chromium.'); process.exit(1); }

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  let id = 0; const pending = new Map(); const issues = [];
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') issues.push(m.params?.exceptionDetails?.text || 'exception');
    if (m.method === 'Network.responseReceived' && m.params?.response?.status >= 400) issues.push(m.params.response.status + ' ' + m.params.response.url);
  };
  await new Promise((r) => (ws.onopen = r));
  const send = (m, p = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method: m, params: p })); });

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: W < 600 });
  await send('Page.navigate', { url });
  await sleep(4500); // let fonts + deferred scripts settle

  if (FULL) {
    const h = await send('Runtime.evaluate', { expression: 'document.documentElement.scrollHeight', returnByValue: true });
    const total = h.result?.result?.value || H;
    await send('Emulation.setDeviceMetricsOverride', { width: W, height: Math.min(total, 16000), deviceScaleFactor: 1, mobile: W < 600 });
    await sleep(800);
  }

  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: FULL });
  const file = path.resolve(OUT);
  fs.writeFileSync(file, Buffer.from(shot.result.data, 'base64'));
  console.log('Saved ' + file + ' (' + W + 'x' + H + (FULL ? ' full page' : '') + ')');
  if (issues.length) {
    console.log('Page issues seen:');
    [...new Set(issues)].slice(0, 12).forEach((i) => console.log('  - ' + i));
  }
  ws.close(); chrome.kill('SIGKILL'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
