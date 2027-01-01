function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
}
async function tg(method, params) {
  const t = Date.now();
  const r = await fetch("https://api.telegra.ph/" + method, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(params).toString() });
  const j = await r.json();
  return { ok: r.ok && j && j.ok, status: r.status, ms: Date.now() - t, err: j && j.error, result: j && j.result };
}
export async function onRequestGet() {
  const acc = await tg("createAccount", { short_name: "mpaimemory" + Date.now().toString(36).slice(-4), author_name: "MarketPulse AI" });
  if (!acc.ok) return json({ step: "account", acc });
  const tok = acc.result.access_token;
  const doc = { v: 2, pages: {}, global: { symbols: {}, updatedAt: 0 } };
  const bytes = new TextEncoder().encode(JSON.stringify(doc));
  let bin = ""; for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  const enc = btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const content = JSON.stringify([{ tag: "pre", children: [enc] }]);
  const page = await tg("createPage", { access_token: tok, title: "MarketPulse AI server memory", author_name: "MarketPulse AI", content });
  if (!page.ok) return json({ step: "page", page });
  return json({ token: tok, path: page.result.path, url: page.result.url, ms: { acc: acc.ms, page: page.ms } });
}
