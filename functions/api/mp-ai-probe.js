function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
}
async function tg(method, params) {
  const t = Date.now();
  try {
    const r = await fetch("https://api.telegra.ph/" + method, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(params).toString() });
    const txt = await r.text();
    let j = null; try { j = JSON.parse(txt); } catch {}
    return { ok: r.ok && j && j.ok, status: r.status, ms: Date.now() - t, err: j && j.error, result: j && j.result };
  } catch (e) { return { ok: false, error: String(e && e.message || e), ms: Date.now() - t }; }
}
function b64(n) {
  let s = "";
  for (let i = 0; i < n; i++) s += "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"[(i * 31 + 7) & 63];
  return s;
}
export async function onRequestGet() {
  const out = [];
  const acc = await tg("createAccount", { short_name: "mpaiprobe" + Date.now().toString(36), author_name: "MP" });
  out.push({ step: "account", ok: acc.ok, err: acc.err, ms: acc.ms });
  if (!acc.ok) return json({ out });
  const tok = acc.result.access_token;
  let path = null;
  for (const size of [2000, 10000, 28000, 45000, 60000, 68000]) {
    const enc = b64(size);
    const content = JSON.stringify([{ tag: "pre", children: [enc] }]);
    const r = path
      ? await tg("editPage", { access_token: tok, path, title: "mp-ai-probe", content })
      : await tg("createPage", { access_token: tok, title: "mp-ai-probe", author_name: "MarketPulse", content });
    if (r.ok && !path) path = r.result.path;
    if (!r.ok) { out.push({ size, ok: false, err: r.err, ms: r.ms }); continue; }
    const got = await fetch("https://api.telegra.ph/getPage?path=" + encodeURIComponent(path) + "&return_content=true");
    const j2 = await got.json();
    let txt = "";
    try { txt = j2.result.content[0].children.join(""); } catch {}
    out.push({ size, ok: true, ms: r.ms, getOk: !!(j2 && j2.ok), gotLen: txt.length, roundtrip: txt === enc });
  }
  return json({ path, out });
}
