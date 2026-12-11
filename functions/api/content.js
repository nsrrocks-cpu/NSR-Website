const DEFAULT_ID = "natwar";
const DEFAULT_PASS = "nrworld2026";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

async function sign(payload, secret) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function verifyToken(request, env) {
  const auth = request.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return { ok: false, error: "Missing token" };
  const [payloadB64, sig] = token.split(".");
  if (!payloadB64 || !sig) return { ok: false, error: "Invalid token" };
  const secret = env.ADMIN_SECRET || env.ADMIN_PASSWORD || DEFAULT_PASS;
  const expected = await sign(payloadB64, secret);
  if (expected !== sig) return { ok: false, error: "Bad token signature" };
  let payload;
  try { payload = JSON.parse(atob(payloadB64.replace(/-/g, "+").replace(/_/g, "/"))); } catch { return { ok: false, error: "Bad token payload" }; }
  if (!payload.exp || Date.now() > payload.exp) return { ok: false, error: "Token expired" };
  const adminId = env.ADMIN_ID || DEFAULT_ID;
  if (payload.id !== adminId) return { ok: false, error: "Invalid token user" };
  return { ok: true, payload };
}

const DEFAULT_CONTENT = {
  hero: {
    badge: "Independent creative studio",
    headline: "Visual Identities, Viral Reels, High-Speed Sites and Meta Ad Creatives that stop the scroll & convert.",
    sub: "Ten years shaping brand identities, high-retention Reels, commercial ad films, YouTube storytelling, and AI visual worlds—built in India for ambitious brands worldwide.",
    cta: "Start a Project on WhatsApp",
    waNumber: "919241111191"
  },
  stats: [
    { value: "10+", label: "Years of craft" },
    { value: "100+", label: "Projects delivered" },
    { value: "11+", label: "Industries served" },
    { value: "24-48h", label: "Reels turnaround" }
  ],
  services: ["Brand Strategy", "Ad Films", "AI Production", "Reels & Stories"],
  announce: { text: "Limited slots this week — get a free 10-min quote", link: "/#configure" },
  contact: { email: "nsrrocks@gmail.com", location: "Hisar, India · Serving worldwide" },
  proof: "Trusted by founders, clinics, fintech & D2C brands across India & globally.",
  draft: ""
};

export async function onRequestGet({ env }) {
  if (!env.SITE_KV) return json({ ok: true, source: "default", content: DEFAULT_CONTENT, warning: "SITE_KV binding not configured" });
  const raw = await env.SITE_KV.get("site-content");
  if (!raw) return json({ ok: true, source: "default", content: DEFAULT_CONTENT });
  try { return json({ ok: true, source: "kv", content: JSON.parse(raw) }); }
  catch { return json({ ok: true, source: "default", content: DEFAULT_CONTENT }); }
}

export async function onRequestPut({ request, env }) {
  const auth = await verifyToken(request, env);
  if (!auth.ok) return json({ ok: false, error: auth.error }, 401);
  if (!env.SITE_KV) return json({ ok: false, error: "SITE_KV binding not configured. Add a KV binding named SITE_KV in Cloudflare Pages settings." }, 500);
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, error: "Invalid JSON" }, 400); }
  const content = body && body.content && typeof body.content === "object" ? body.content : body;
  await env.SITE_KV.put("site-content", JSON.stringify(content));
  return json({ ok: true, saved: true });
}

export async function onRequestPost(context) {
  return onRequestPut(context);
}
