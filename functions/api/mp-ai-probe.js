function json(data, status = 200) {
  return new Response(JSON.stringify(data, null, 1), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
}
async function timed(name, fn) {
  const t = Date.now();
  try {
    const r = await fn();
    return { name, ok: r.ok, status: r.status, ms: Date.now() - t, loc: r.headers.get("location") || undefined, body: (await r.text()).slice(0, 300) };
  } catch (e) {
    return { name, error: String(e && e.message || e), ms: Date.now() - t };
  }
}
export async function onRequestGet() {
  const out = await Promise.all([
    timed("jsonblob-create", () => fetch("https://jsonblob.com/api/jsonBlob", { method: "POST", headers: { "content-type": "application/json", "accept": "application/json" }, body: JSON.stringify({ probe: "mp-ai", ts: Date.now() }) })),
    timed("jsonblob-get-root", () => fetch("https://jsonblob.com/api/jsonBlob/000000000000000000000000")),
    timed("telegraph-create", () => fetch("https://api.telegra.ph/createAccount", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "short_name=mpaiprobe&author_name=MP" })),
    timed("immanuel-get", () => fetch("https://keyvalue.immanuel.co/api/KeyVal/GetValue/ro7t6ke4/t100")),
    timed("filebin-meta", () => fetch("https://filebin.net/mpaitest-1798770425", { headers: { accept: "application/json" } })),
    timed("restful-get", () => fetch("https://api.restful-api.dev/objects/ff808181a2289a8e01a2cf0bd1c02e09")),
    timed("extendsclass-key", () => fetch("https://extendsclass.com/get-api_key"))
  ]);
  return json({ now: Date.now(), out });
}
