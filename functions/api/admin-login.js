import { rateLimit } from "./_guard.js";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

function timingSafeEqual(a, b) {
  const x = String(a ?? "");
  const y = String(b ?? "");
  let diff = x.length ^ y.length;
  const n = Math.max(x.length, y.length);
  for (let i = 0; i < n; i++) diff |= (x.charCodeAt(i) || 0) ^ (y.charCodeAt(i) || 0);
  return diff === 0;
}

async function sign(payload, secret) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

const ALLOWED_ORIGINS = new Set(["natwarrathore.in", "www.natwarrathore.in", "natwar-creative-world.pages.dev"]);
export async function onRequestPost({ request, env }) {
  const limited = rateLimit(request, "admin-login", 10, 10 * 60000);
  if (limited) return limited;
  const origin = request.headers.get("origin") || request.headers.get("referer") || "";
  try { if (!ALLOWED_ORIGINS.has(new URL(origin).hostname)) return json({ ok: false, error: "Forbidden origin" }, 403); }
  catch { return json({ ok: false, error: "Forbidden origin" }, 403); }
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > 4096) return json({ ok: false, error: "Payload too large" }, 413);
  let body;
  try {
    const text = await request.text();
    if (text.length > 4096) return json({ ok: false, error: "Payload too large" }, 413);
    body = JSON.parse(text);
  } catch { return json({ ok: false, error: "Invalid JSON" }, 400); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return json({ ok: false, error: "Invalid body" }, 400);
  const id = String(body.id || "").trim();
  const pass = String(body.password || "");
  if (id.length > 128 || pass.length > 256) return json({ ok: false, error: "Incorrect login ID or password." }, 401);
  const adminId = env.ADMIN_ID;
  const adminPass = env.ADMIN_PASSWORD;
  if (!adminId || !adminPass) {
    return json({ ok: false, error: "Admin login is not configured. Set ADMIN_ID and ADMIN_PASSWORD in Cloudflare Pages environment variables." }, 503);
  }
  const secret = env.ADMIN_SECRET || adminPass;
  const idOk = timingSafeEqual(id, adminId);
  const passOk = timingSafeEqual(pass, adminPass);
  if (!(idOk && passOk)) return json({ ok: false, error: "Incorrect login ID or password." }, 401);

  const exp = Date.now() + 1000 * 60 * 60 * 12; // 12h
  const payload = JSON.stringify({ id, exp });
  const payloadB64 = btoa(payload).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  const sig = await sign(payloadB64, secret);
  return json({ ok: true, token: `${payloadB64}.${sig}`, exp });
}

export async function onRequestGet() {
  return json({ ok: true, method: "POST" });
}
