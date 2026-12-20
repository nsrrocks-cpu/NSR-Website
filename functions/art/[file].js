/* Deterministic per-article + per-section illustration service.
   Every article used to share six pooled /media/article-art/*.svg files with
   every other article in its topic cluster, so readers saw the same pictures
   across thousands of posts. This Pages Function renders a unique, cached SVG
   for any /art/<article-id>-s<N>.svg?c=<category>&h=<heading> request:
   composition, palette variation, motif and typography all derive from the
   article id + section heading, so no two sections on the site repeat an
   image. No external assets, no keys, CSP-safe (img-src 'self'). */

const PALETTES = {
  branding: ["#6D28D9", "#A855F7", "#F5F3FF", "#1E1B4B"],
  reels: ["#1D4ED8", "#38BDF8", "#EFF6FF", "#0F172A"],
  youtube: ["#4F46E5", "#A78BFA", "#F5F3FF", "#17123A"],
  ai: ["#C026D3", "#F472B6", "#FDF4FF", "#2A0B2E"],
  local: ["#0369A1", "#0EA5E9", "#F0F9FF", "#082F49"],
  design: ["#4338CA", "#818CF8", "#EEF2FF", "#14123A"],
  seo: ["#7C3AED", "#C084FC", "#FAF5FF", "#22103F"],
  freelance: ["#BE185D", "#FB7185", "#FFF1F2", "#3B0A1E"],
  videoediting: ["#C2410C", "#FB923C", "#FFF7ED", "#3B1304"],
  hiring: ["#047857", "#34D399", "#ECFDF5", "#052E22"]
};

function fnv(str) {
  let h = 2166136261;
  const s = String(str || "");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function rng(seed) {
  let x = (seed || 1) >>> 0;
  return () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return x / 4294967296;
  };
}
function escXml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
function wrapTitle(raw, maxWidth, fontSize, maxLines = 2, weight = 0.62) {
  const maxChars = Math.max(8, Math.floor(maxWidth / (fontSize * weight)));
  const words = String(raw || "Brand identity field notes").replace(/\s+/g, " ").trim().split(" ");
  const lines = [];
  let line = "";
  for (const w of words) {
    if (!line) line = w;
    else if ((line + " " + w).length <= maxChars) line += " " + w;
    else { lines.push(line); line = w; if (lines.length === maxLines) break; }
  }
  if (line && lines.length < maxLines) lines.push(line);
  if (!lines.length) lines.push("Field notes");
  const usedWords = lines.join(" ").split(" ").length;
  if (usedWords < words.length) {
    const l = lines[lines.length - 1];
    lines[lines.length - 1] = (l.length >= maxChars ? l.slice(0, maxChars - 1) : l) + "…";
  }
  return lines;
}
function initials(raw) {
  const words = String(raw || "NR").replace(/[^A-Za-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 2);
  const a = (words[0] || "N")[0] || "N";
  const b = (words[1] || words[0] || "R")[1] || (words[0] || "R")[0] || "R";
  return (a + b).toUpperCase();
}
function labelFor(category) {
  const names = {
    branding: "BRAND IDENTITY", reels: "REELS & SHORT-FORM", youtube: "YOUTUBE GROWTH",
    ai: "AI FILM", local: "LOCAL GROWTH", design: "GRAPHIC DESIGN", seo: "SEO & WEB",
    freelance: "FREELANCE", videoediting: "VIDEO EDITING", hiring: "HIRING"
  };
  return names[category] || "STUDIO NOTES";
}
function hexToRgb(hex) {
  const h = hex.replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function rgba(hex, a) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

export function renderArt({ seed = "article", section = 1, category = "branding", heading = "" } = {}) {
  const pal = PALETTES[category] || PALETTES.branding;
  const id = fnv(seed + "|" + section + "|" + heading);
  const rand = rng(id || 7);
  const W = 900, H = 520;
  const [c1, c2, light, dark] = pal;
  const gid = "art" + id.toString(36);
  const rot = Math.round((rand() - 0.5) * 10);
  const layout = (Math.floor(rand() * 6) + (Number(section) || 1)) % 6;
  const num = String(section || 1).padStart(2, "0");
  const detail = labelFor(category);

  let body = "";
  if (layout === 0) {
    /* Emblem + monogram card */
    const cx = 660, cy = 238, r = 128 + Math.round(rand() * 22);
    const mono = initials(heading);
    const line1 = wrapTitle(heading, 430, 30);
    body = `
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${rgba(c2, 0.85)}" stroke-width="3"/>
      <circle cx="${cx}" cy="${cy}" r="${r - 24}" fill="${rgba(dark, 0.45)}" stroke="${rgba(c1, 0.55)}" stroke-width="1.5" stroke-dasharray="5 9"/>
      <text x="${cx}" y="${cy + 30}" text-anchor="middle" font-family="Georgia,'Times New Roman',serif" font-weight="700" font-size="${Math.round(r * 0.78)}" fill="${light}">${escXml(mono)}</text>
      ${Array.from({ length: 12 }, (_, k) => {
        const a = (k / 12) * Math.PI * 2 + rand() * 0.2;
        const x1 = cx + Math.cos(a) * (r + 14), y1 = cy + Math.sin(a) * (r + 14);
        const x2 = cx + Math.cos(a) * (r + 30 + (k % 3) * 12), y2 = cy + Math.sin(a) * (r + 30 + (k % 3) * 12);
        return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${rgba(light, 0.32)}" stroke-width="2"/>`;
      }).join("")}
      <rect x="64" y="316" width="${Math.round(280 + rand() * 70)}" height="4" fill="${c2}"/>
      ${line1.map((l, i) => `<text x="64" y="${364 + i * 38}" font-family="'Sora','Arial Black',Arial,sans-serif" font-weight="700" font-size="30" fill="${light}">${escXml(l)}</text>`).join("")}
      <text x="64" y="108" font-family="ui-monospace,Menlo,monospace" font-size="15" letter-spacing="4" fill="${rgba(light, 0.62)}">FIELD NOTE ${num}</text>`;
  } else if (layout === 1) {
    /* Type specimen / highlight bars */
    const bw = 64 + Math.round(rand() * 120);
    const line1 = wrapTitle(heading, 590, 36);
    body = `
      <text x="64" y="200" font-family="Georgia,'Times New Roman',serif" font-weight="700" font-size="128" fill="${rgba(light, 0.14)}">${num}</text>
      <rect x="64" y="232" width="${bw}" height="10" fill="${c2}"/>
      ${line1.map((l, i) => `<text x="64" y="${302 + i * 44}" font-family="'Sora','Arial Black',Arial,sans-serif" font-weight="800" font-size="36" fill="${light}">${escXml(l)}</text>`).join("")}
      <rect x="64" y="392" width="330" height="1.5" fill="${rgba(light, 0.35)}"/>
      <text x="64" y="426" font-family="ui-monospace,Menlo,monospace" font-size="14" letter-spacing="3" fill="${rgba(light, 0.68)}">${escXml(detail)}</text>
      <g transform="translate(700 90) rotate(${rot})">
        <rect width="126" height="176" rx="12" fill="${rgba(light, 0.7)}"/>
        <rect x="18" y="24" width="34" height="34" rx="8" fill="${c1}"/>
        <path d="M68 30h34M68 42h24M20 88h64M20 104h84M20 120h52M20 144h74" stroke="${rgba(dark, 0.55)}" stroke-width="4" stroke-linecap="round"/>
      </g>`;
  } else if (layout === 2) {
    /* Palette + swatch system */
    const swatches = [c1, c2, "#F59E0B", "#10B981", rgba(light, 0.9)];
    const startX = 64, sw = 104, gap = 18;
    const line1 = wrapTitle(heading, 560, 30);
    body = `
      <text x="64" y="100" font-family="'Sora','Arial Black',Arial,sans-serif" font-weight="800" font-size="30" fill="${light}">${escXml(line1[0])}</text>
      ${line1[1] ? `<text x="64" y="140" font-family="'Sora','Arial Black',Arial,sans-serif" font-weight="800" font-size="30" fill="${rgba(light, 0.72)}">${escXml(line1[1])}</text>` : ""}
      ${swatches.map((swatch, i) => {
        const h = 128 + Math.round(rand() * 80);
        const y = 392 - h;
        return `<rect x="${startX + i * (sw + gap)}" y="${y}" width="${sw}" height="${h}" rx="12" fill="${swatch}" opacity="${0.82 + (i % 2) * 0.18}"/>
          <text x="${startX + i * (sw + gap)}" y="${y + h + 22}" font-family="ui-monospace,Menlo,monospace" font-size="12" fill="${rgba(light, 0.65)}">0${i + 1}</text>`;
      }).join("")}
      <rect x="64" y="424" width="460" height="1.5" fill="${rgba(light, 0.3)}"/>
      <text x="64" y="452" font-family="ui-monospace,Menlo,monospace" font-size="13" letter-spacing="3" fill="${rgba(light, 0.6)}">${escXml(detail)} · ${num}</text>
      <circle cx="768" cy="140" r="64" fill="none" stroke="${rgba(c2, 0.75)}" stroke-width="2"/>
      <circle cx="768" cy="140" r="34" fill="${rgba(light, 0.12)}"/>`;
  } else if (layout === 3) {
    /* Layout grid / social template cards */
    const cards = Array.from({ length: 5 }, (_, i) => {
      const col = i % 3, row = Math.floor(i / 3);
      const x = 452 + col * 136, y = 84 + row * 148;
      const fill = i === Math.floor(rand() * 5) ? c2 : rgba(light, i % 2 ? 0.12 : 0.2);
      const stroke = i === 0 ? c1 : "none";
      return `<g transform="rotate(${i === 2 ? rot : 0} ${x + 56} ${y + 62})">
        <rect x="${x}" y="${y}" width="112" height="126" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
        <rect x="${x + 14}" y="${y + 18}" width="38" height="38" rx="7" fill="${i === 2 ? dark : rgba(dark, 0.55)}"/>
        <path d="M${x + 14} ${y + 78}h80M${x + 14} ${y + 94}h56" stroke="${rgba(dark, 0.55)}" stroke-width="4" stroke-linecap="round"/>
      </g>`;
    }).join("");
    const line1 = wrapTitle(heading, 350, 30);
    body = `
      <text x="64" y="100" font-family="ui-monospace,Menlo,monospace" font-size="14" letter-spacing="4" fill="${rgba(light, 0.62)}">LAYOUT SYSTEM · ${num}</text>
      ${line1.map((l, i) => `<text x="64" y="${180 + i * 38}" font-family="'Sora','Arial Black',Arial,sans-serif" font-weight="800" font-size="30" fill="${light}">${escXml(l)}</text>`).join("")}
      <rect x="64" y="254" width="${120 + Math.round(rand() * 120)}" height="6" fill="${c2}"/>
      <text x="64" y="294" font-family="ui-monospace,Menlo,monospace" font-size="13" letter-spacing="3" fill="${rgba(light, 0.6)}">${escXml(detail)}</text>
      ${cards}
      <path d="M64 420 C 200 396, 300 448, 420 424" stroke="${rgba(c2, 0.7)}" stroke-width="2.5" fill="none"/>`;
  } else if (layout === 4) {
    /* Target rings + crosshair */
    const cx = 228, cy = 256;
    const line1 = wrapTitle(heading, 430, 30);
    body = `
      ${[150, 112, 76, 40].map((r, i) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${i === 3 ? rgba(c2, 0.9) : "none"}" stroke="${rgba(light, i === 3 ? 0 : 0.32 + i * 0.06)}" stroke-width="${i === 0 ? 3 : 1.5}" stroke-dasharray="${i === 1 ? "6 8" : "none"}"/>`).join("")}
      <line x1="${cx - 188}" y1="${cy}" x2="${cx + 188}" y2="${cy}" stroke="${rgba(light, 0.28)}" stroke-width="1.5"/>
      <line x1="${cx}" y1="${cy - 188}" x2="${cx}" y2="${cy + 188}" stroke="${rgba(light, 0.28)}" stroke-width="1.5"/>
      <circle cx="${cx + Math.round((rand() - 0.5) * 160)}" cy="${cy + Math.round((rand() - 0.5) * 160)}" r="9" fill="${light}"/>
      ${line1.map((l, i) => `<text x="430" y="${192 + i * 44}" font-family="'Sora','Arial Black',Arial,sans-serif" font-weight="800" font-size="30" fill="${light}">${escXml(l)}</text>`).join("")}
      <rect x="430" y="270" width="${130 + Math.round(rand() * 120)}" height="6" fill="${c2}"/>
      <text x="430" y="312" font-family="ui-monospace,Menlo,monospace" font-size="13" letter-spacing="3" fill="${rgba(light, 0.62)}">${escXml(detail)}</text>
      <text x="430" y="428" font-family="ui-monospace,Menlo,monospace" font-size="13" letter-spacing="3" fill="${rgba(light, 0.45)}">SECTION ${num} / 06</text>`;
  } else {
    /* Process path with nodes */
    const pts = Array.from({ length: 5 }, (_, i) => ({
      x: 96 + i * 176,
      y: 300 - Math.sin(i * 1.15 + rand() * 1.4) * 55 - (i % 2) * 12
    }));
    const path = "M" + pts.map((p) => `${p.x.toFixed(0)} ${p.y.toFixed(0)}`).join(" L ");
    const line1 = wrapTitle(heading, 770, 32);
    body = `
      <text x="64" y="86" font-family="ui-monospace,Menlo,monospace" font-size="14" letter-spacing="4" fill="${rgba(light, 0.62)}">PROCESS · ${num}</text>
      ${line1.map((l, i) => `<text x="64" y="${138 + i * 40}" font-family="'Sora','Arial Black',Arial,sans-serif" font-weight="800" font-size="32" fill="${light}">${escXml(l)}</text>`).join("")}
      <path d="${path}" fill="none" stroke="${rgba(c2, 0.7)}" stroke-width="3" stroke-dasharray="2 10" stroke-linecap="round"/>
      ${pts.map((p, i) => `<circle cx="${p.x.toFixed(0)}" cy="${p.y.toFixed(0)}" r="${i === 2 ? 15 : 10}" fill="${i === 2 ? light : c1}" stroke="${rgba(light, 0.65)}" stroke-width="2"/>
        <text x="${p.x.toFixed(0)}" y="${(p.y + 38).toFixed(0)}" text-anchor="middle" font-family="ui-monospace,Menlo,monospace" font-size="12" fill="${rgba(light, 0.6)}">STEP 0${i + 1}</text>`).join("")}
      <rect x="64" y="428" width="${210 + Math.round(rand() * 140)}" height="4" fill="${c2}"/>
      <text x="64" y="456" font-family="ui-monospace,Menlo,monospace" font-size="13" letter-spacing="3" fill="${rgba(light, 0.6)}">${escXml(detail)}</text>`;
  }

  const shapes = Array.from({ length: 7 }, () => {
    const cx = Math.round(rand() * W), cy = Math.round(rand() * H), r = 20 + Math.round(rand() * 150);
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${rgba(light, 0.03 + rand() * 0.05)}"/>`;
  }).join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${escXml((heading || detail).slice(0, 120))}">
  <title>${escXml((heading || detail).slice(0, 120))}</title>
  <defs>
    <linearGradient id="${gid}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${dark}"/>
      <stop offset="55%" stop-color="${c1}"/>
      <stop offset="100%" stop-color="${c2}"/>
    </linearGradient>
    <pattern id="g${gid}" width="42" height="42" patternUnits="userSpaceOnUse">
      <path d="M42 0H0v42" fill="none" stroke="rgba(255,255,255,0.055)" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#${gid})"/>
  <rect width="${W}" height="${H}" fill="url(#g${gid})"/>
  ${shapes}
  ${body}
  <text x="64" y="${H - 24}" font-family="'Sora',Arial,sans-serif" font-size="13" font-weight="600" letter-spacing="2" fill="${rgba(light, 0.55)}">NATWAR RATHORE CREATIVE WORLD</text>
</svg>`;
}

export async function onRequest(context) {
  const req = context.request;
  if (req.method !== "GET" && req.method !== "HEAD") {
    return new Response("Method Not Allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  let file = "";
  try {
    const p = context.params?.file;
    file = Array.isArray(p) ? p.join("/") : String(p || "");
  } catch (_) { file = ""; }
  const url = new URL(req.url);
  const category = (url.searchParams.get("c") || "branding").toLowerCase().replace(/[^a-z]/g, "");
  const heading = (url.searchParams.get("h") || "Brand identity field notes").slice(0, 140);
  const m = file.match(/-s(\d+)(?:\.svg)?$/i);
  const section = m ? Number(m[1]) : Number(url.searchParams.get("s") || 1) || 1;
  const seed = file || url.searchParams.get("id") || "article";
  const svg = renderArt({ seed, section, category, heading });
  const etag = '"' + fnv(svg).toString(16) + '"';
  const headers = {
    "Content-Type": "image/svg+xml; charset=utf-8",
    "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
    "ETag": etag,
    "X-Content-Type-Options": "nosniff"
  };
  if (req.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers });
  }
  return new Response(req.method === "HEAD" ? null : svg, { status: 200, headers });
}
