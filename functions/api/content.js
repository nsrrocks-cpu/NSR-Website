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

async function verifyToken(request, env) {
  const adminId = env.ADMIN_ID;
  const adminPass = env.ADMIN_PASSWORD;
  if (!adminId || !adminPass) return { ok: false, status: 503, error: "Admin auth is not configured. Set ADMIN_ID and ADMIN_PASSWORD in Cloudflare Pages environment variables." };
  const auth = request.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return { ok: false, error: "Missing token" };
  const [payloadB64, sig] = token.split(".");
  if (!payloadB64 || !sig) return { ok: false, error: "Invalid token" };
  const secret = env.ADMIN_SECRET || adminPass;
  const expected = await sign(payloadB64, secret);
  if (!timingSafeEqual(expected, sig)) return { ok: false, error: "Bad token signature" };
  let payload;
  try { payload = JSON.parse(atob(payloadB64.replace(/-/g, "+").replace(/_/g, "/"))); } catch { return { ok: false, error: "Bad token payload" }; }
  if (!payload || typeof payload !== "object") return { ok: false, error: "Bad token payload" };
  if (!payload.exp || Date.now() > payload.exp) return { ok: false, error: "Token expired" };
  if (!timingSafeEqual(payload.id, adminId)) return { ok: false, error: "Invalid token user" };
  return { ok: true, payload };
}

const DEFAULT_CONTENT = {
  hero: {
    badge: "Independent creative studio",
    headline: "High-impact brand identities, ad films, and reels built to command attention.",
    sub: "Founder-led creative direction by Natwar Rathore—combining 10+ years of design craft with AI-accelerated production for brands, doctors, and businesses across India, the UAE, and worldwide.",
    cta: "Get a Custom Quote on WhatsApp",
    waNumber: "919241111191"
  },
  stats: [
    { value: "10+", label: "Design & Video Craft" },
    { value: "140+", label: "Delivered Globally" },
    { value: "20+", label: "Scaled Across Industries" },
    { value: "24–48 Hr", label: "Reel & Ad Turnaround" }
  ],
  services: ["Brand Identity", "Reels & Shorts", "Commercial Video", "AI & 3D"],
  announce: { text: "Booking Q1/Q2 projects", link: "/#configure" },
  contact: { email: "nsrrocks@gmail.com", location: "Hisar, India · Serving worldwide" },
  proof: "Identity work that travels—from Hisar storefronts to global feeds.",
  draft: ""
};

function publicContent(c) {
  const out = Object.assign({}, c || {});
  delete out.draft; // drafts never leave the server on the public GET
  return out;
}
export async function onRequestGet({ env }) {
  if (!env.SITE_KV) return json({ ok: true, source: "default", content: publicContent(DEFAULT_CONTENT), warning: "SITE_KV binding not configured" });
  const raw = await env.SITE_KV.get("site-content");
  if (!raw) return json({ ok: true, source: "default", content: publicContent(DEFAULT_CONTENT) });
  try { return json({ ok: true, source: "kv", content: publicContent(JSON.parse(raw)) }); }
  catch { return json({ ok: true, source: "default", content: publicContent(DEFAULT_CONTENT) }); }
}

export async function onRequestPut({ request, env }) {
  const limited = rateLimit(request, "admin-content", 30, 60000);
  if (limited) return limited;
  const auth = await verifyToken(request, env);
  if (!auth.ok) return json({ ok: false, error: auth.error }, auth.status || 401);
  if (!env.SITE_KV) return json({ ok: false, error: "SITE_KV binding not configured. Add a KV binding named SITE_KV in Cloudflare Pages settings." }, 500);
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > 262144) return json({ ok: false, error: "Payload too large" }, 413);
  let body;
  try {
    const text = await request.text();
    if (text.length > 262144) return json({ ok: false, error: "Payload too large" }, 413);
    body = JSON.parse(text);
  } catch { return json({ ok: false, error: "Invalid JSON" }, 400); }
  const content = body && body.content && typeof body.content === "object" && !Array.isArray(body.content) ? body.content
    : (body && typeof body === "object" && !Array.isArray(body) ? body : null);
  if (!content) return json({ ok: false, error: "Content must be an object" }, 400);
  await env.SITE_KV.put("site-content", JSON.stringify(content));
  return json({ ok: true, saved: true });
}

export async function onRequestPost(context) {
  return onRequestPut(context);
}
