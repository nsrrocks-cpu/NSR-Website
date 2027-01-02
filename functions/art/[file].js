/* Deterministic per-article + per-section illustration service.
   Every article cover and inline figure on the journal is a unique SVG
   rendered by this Pages Function for /art/<article-id>-cover.svg and
   /art/<article-id>-s<N>.svg?c=<category>&h=<heading>. The layout, palette
   variant, topical motif, geometry and typography all derive from the
   article id + section + heading, so no two articles or sections repeat an
   image. The per-article /media/photos/ photograph stays as the local
   fallback. No external assets, no keys, CSP-safe (img-src 'self'). */

const PALETTES = {
  branding: [
    ["#6D28D9", "#A855F7", "#F5F3FF", "#1E1B4B"],
    ["#9F1239", "#FB7185", "#FFF1F2", "#3B0A1E"],
    ["#0F766E", "#2DD4BF", "#F0FDFA", "#042F2E"],
    ["#1D4ED8", "#60A5FA", "#EFF6FF", "#0F172A"]
  ],
  reels: [
    ["#1D4ED8", "#38BDF8", "#EFF6FF", "#0F172A"],
    ["#BE185D", "#FB7185", "#FFF1F2", "#3B0A1E"],
    ["#7C3AED", "#F472B6", "#FDF4FF", "#1E1B4B"],
    ["#C2410C", "#FDBA74", "#FFF7ED", "#3B1304"]
  ],
  youtube: [
    ["#4F46E5", "#A78BFA", "#F5F3FF", "#17123A"],
    ["#DC2626", "#FCA5A5", "#FEF2F2", "#3F0A0A"],
    ["#0F766E", "#5EEAD4", "#F0FDFA", "#042F2E"],
    ["#1D4ED8", "#93C5FD", "#EFF6FF", "#0F172A"]
  ],
  ai: [
    ["#C026D3", "#F472B6", "#FDF4FF", "#2A0B2E"],
    ["#4338CA", "#22D3EE", "#EEF2FF", "#11113A"],
    ["#047857", "#A3E635", "#F7FEE7", "#052E22"],
    ["#7C2D12", "#FBBF24", "#FFFBEB", "#2A1206"]
  ],
  local: [
    ["#0369A1", "#0EA5E9", "#F0F9FF", "#082F49"],
    ["#047857", "#34D399", "#ECFDF5", "#052E22"],
    ["#B45309", "#F59E0B", "#FFFBEB", "#3B1A04"],
    ["#BE185D", "#FB7185", "#FFF1F2", "#3B0A1E"]
  ],
  design: [
    ["#4338CA", "#818CF8", "#EEF2FF", "#14123A"],
    ["#0F766E", "#5EEAD4", "#F0FDFA", "#042F2E"],
    ["#B91C1C", "#FCA5A5", "#FEF2F2", "#3F0A0A"],
    ["#7C3AED", "#F0ABFC", "#FAF5FF", "#22103F"]
  ],
  seo: [
    ["#7C3AED", "#C084FC", "#FAF5FF", "#22103F"],
    ["#1D4ED8", "#60A5FA", "#EFF6FF", "#0F172A"],
    ["#0F766E", "#2DD4BF", "#F0FDFA", "#042F2E"],
    ["#9A3412", "#F97316", "#FFF7ED", "#2A1206"]
  ],
  freelance: [
    ["#BE185D", "#FB7185", "#FFF1F2", "#3B0A1E"],
    ["#4338CA", "#A5B4FC", "#EEF2FF", "#14123A"],
    ["#047857", "#6EE7B7", "#ECFDF5", "#052E22"],
    ["#9A3412", "#FDBA74", "#FFF7ED", "#2A1206"]
  ],
  videoediting: [
    ["#C2410C", "#FB923C", "#FFF7ED", "#3B1304"],
    ["#1D4ED8", "#38BDF8", "#EFF6FF", "#0F172A"],
    ["#6D28D9", "#F472B6", "#FAF5FF", "#1E1B4B"],
    ["#0F766E", "#5EEAD4", "#F0FDFA", "#042F2E"]
  ],
  hiring: [
    ["#047857", "#34D399", "#ECFDF5", "#052E22"],
    ["#1D4ED8", "#60A5FA", "#EFF6FF", "#0F172A"],
    ["#7C3AED", "#C084FC", "#FAF5FF", "#22103F"],
    ["#9F1239", "#FDA4AF", "#FFF1F2", "#3B0A1E"]
  ]
};

const TOPIC_ICONS = {
  clinic: '<rect x="18" y="18" width="64" height="64" rx="16"/><path d="M50 34v32M34 50h32"/>',
  cafe: '<path d="M20 40h46v18a20 20 0 0 1-20 20H40a20 20 0 0 1-20-20z"/><path d="M66 46h9a10 10 0 0 1 0 20h-9"/><path d="M34 18c0 6 5 6 5 12M51 16c0 6 5 6 5 12"/>',
  restaurant: '<path d="M16 66h68"/><path d="M25 66a25 25 0 0 1 50 0"/><circle cx="50" cy="33" r="5"/><path d="M12 78h76"/>',
  realestate: '<path d="M16 48 50 20l34 28"/><path d="M26 44v34h48V44"/><path d="M43 78V58h14v20"/>',
  fitness: '<rect x="14" y="38" width="12" height="24" rx="4"/><rect x="74" y="38" width="12" height="24" rx="4"/><rect x="27" y="31" width="10" height="38" rx="4"/><rect x="63" y="31" width="10" height="38" rx="4"/><path d="M37 50h26"/>',
  salon: '<circle cx="30" cy="68" r="9"/><circle cx="30" cy="32" r="9"/><path d="M37 39 78 72M37 61 78 28"/>',
  laundry: '<path d="M35 24 18 36l10 14 10-6v32h24V44l10 6 10-14-17-12-11 6z"/>',
  packaging: '<path d="M50 14 82 30 50 46 18 30z"/><path d="M18 30v34l32 18V46M82 30v34L50 82"/>',
  typography: '<path d="M26 76 50 20l24 56M36 56h28M18 76h16M66 76h16"/>',
  education: '<path d="M14 40 50 22l36 18-36 18z"/><path d="M28 50v18c12 8 32 8 44 0V50M78 46v20"/>',
  creator: '<rect x="38" y="14" width="24" height="42" rx="12"/><path d="M26 46a24 24 0 0 0 48 0M50 70v16M36 86h28"/>',
  ai: '<rect x="26" y="26" width="48" height="48" rx="10"/><rect x="40" y="40" width="20" height="20" rx="4"/><path d="M50 14v12M50 74v12M14 50h12M74 50h12M30 14v12M70 14v12M30 74v12M70 74v12"/>',
  seo: '<circle cx="42" cy="42" r="22"/><path d="M58 58 80 80"/><path d="M32 48v-8M42 48v-14M52 48v-20"/>',
  video: '<rect x="16" y="24" width="68" height="44" rx="9"/><path d="M44 35l18 11-18 11z"/><path d="M22 80h56"/>',
  reels: '<rect x="30" y="12" width="40" height="76" rx="10"/><path d="M42 42l20 8-20 8z"/><path d="M44 77h12"/>',
  freelance: '<rect x="14" y="32" width="72" height="44" rx="8"/><path d="M38 32v-8a6 6 0 0 1 6-6h12a6 6 0 0 1 6 6v8M14 48h72M50 48v10"/>',
  local: '<path d="M16 42 24 22h52l8 20"/><path d="M16 42c0 6 8 6 8 0 0 6 9 6 9 0 0 6 9 6 9 0 0 6 9 6 9 0 0 6 8 6 8 0"/><path d="M22 50v28h56V50M42 78V60h16v18"/>',
  logo: '<circle cx="50" cy="50" r="30"/><path d="M50 20 66 60 50 82 34 60z"/><circle cx="50" cy="52" r="6"/>',
  design: '<path d="M18 72c14-36 50-36 64 0M18 72h12M70 72h12"/><circle cx="18" cy="72" r="5"/><circle cx="82" cy="72" r="5"/><circle cx="50" cy="38" r="5"/>'
};

const TOPIC_LABELS = {
  clinic: "HEALTH & CLINICS", cafe: "CAFÉ & BAKERY", restaurant: "RESTAURANT & FOOD",
  realestate: "REAL ESTATE", fitness: "FITNESS & WELLNESS", salon: "SALON & HOSPITALITY",
  laundry: "LAUNDRY & APPAREL", packaging: "PACKAGING & D2C", typography: "TYPOGRAPHY & PRINT",
  education: "EDUCATION & COACHING", creator: "CREATOR & PODCAST", ai: "AI FILM",
  seo: "SEO & WEB", video: "VIDEO EDITING", reels: "REELS & SHORTS", freelance: "FREELANCE",
  local: "LOCAL GROWTH", logo: "LOGO & IDENTITY", design: "GRAPHIC DESIGN"
};

const TOPIC_RULES = [
  ["laundry", /\b(laundry|dry[- ]?clean(?:ing|ers?)?|garments?|apparel|fabricare)\b/i],
  ["clinic", /\b(clinics?|hospitals?|doctors?|medical|health(?:care)?|dental|dentists?|opd|patients?|pharmac(?:y|ies)|diagnostics?|physio(?:therapy)?|surgeons?|paediatric|pediatric)\b/i],
  ["cafe", /\bcaf[eé]s?(?![a-z0-9_])|\b(?:coffee|bak(?:ery|eries)|baristas?|espresso|latte|cappuccino|croissants?)\b/i],
  ["restaurant", /\b(restaurants?|foods?|kitchens?|catering|dining|chefs?|cuisines?|bistros?|eater(?:y|ies)|menus?|dishes?)\b/i],
  ["realestate", /\b(real[- ]?estate|propert(?:y|ies)|walkthroughs?|villas?|builders?|apartments?|site[- ]?(?:visit|progress|office)|handovers?|neighbourhoods?|neighborhoods?|interiors?|architects?|housing)\b/i],
  ["fitness", /\b(fitness|gyms?|workouts?|wellness|athletes?|trainers?|transformations?|yoga|pilates|exercises?|strength)\b/i],
  ["salon", /\b(salons?|spas?|jewel(?:ry|lery)?|boutiques?|fashion|beaut(?:y|ies)|hospitality|weddings?|bridal|hotels?|barbers?|hair|makeup)\b/i],
  ["packaging", /\b(d2c|e-?commerce|ecommerce|packaging|packaged|labels?|unboxing|packshots?|products?|serums?|bottles?|cosmetics?|cosmeceuticals?|supplements?|merchandise)\b/i],
  ["typography", /\b(typography|lettering|fonts?|typefaces?|letterpress|printing|print|brochures?|posters?|flyers?|stationery|business cards?|catalogues?|catalogs?)\b/i],
  ["education", /\b(coach(?:ing|es)?|institutes?|courses?|education(?:al)?|edtech|admissions?|tuitions?|academ(?:y|ies)|schools?|students?|faculty|lessons?|tutorials?|classes|classrooms?|teachers?|universit(?:y|ies)|colleges?|exams?|learning)\b/i],
  ["creator", /\b(podcasts?|podcasters?|webinars?|microphones?|recording|content creators?|vlogs?|influencers?|streaming|creators?)\b/i],
  ["ai", /\b(ai|artificial intelligence|automation|prompts?|synthetic|multilingual|robots?|generative|machine learning)\b/i],
  ["seo", /\b(seo|schemas?|sitemaps?|canonicals?|backlinks?|search engine|analytics|rankings?|serp|keywords?|traffic|websites?|web design|landing pages?|page speed|core web vitals|google business|gbp)\b/i],
  ["reels", /\b(reels?|shorts?|tiktok|instagram)\b/i],
  ["video", /\b(premiere|davinci|capcut|colou?r grading|grading|luts?|audio|sound|thumbnails?|documentar(?:y|ies)|gaming|talking[- ]?head|multicam|transitions?|captions?|subtitles?|j-cuts?|l-cuts?|speed ramp(?:ing)?|slow motion|green screen|jump cuts?|motion graphics|exports?|4k|before[- ]?after|b-roll|retention|video edit(?:ing|ors?)|ugc|aftermovies?|event films?|storytelling|viral video|footage|camera|cinematograph(?:y|er)|film(?:making)?)\b/i],
  ["freelance", /\b(freelanc(?:e|ing|ers?)|pric(?:ing|e)|quotes?|retainers?|rate cards?|scopes?|onboarding|payments?|revisions?|hiring|agenc(?:y|ies)|briefs?|portfolios?|milestones?|contracts?|trial projects?|roi|hire|editors?|corporate video|clients?)\b/i],
  ["local", /\b(local|shops?|stores?|retails?|festivals?|hisar|whatsapp|tier-2|hyperlocal|directions?|walk-ins?|consulting|hardware|markets?|storefronts?|shopping|supermarkets?|customers?)\b/i],
  ["logo", /\b(logos?|wordmarks?|monograms?|brand identit(?:y|ies)|rebrand(?:ing)?|brand marks?|brand stor(?:y|ies)|brand colou?rs?|colou?r palettes?|brand books?|brand guidelines?|visual identity|branding)\b/i],
  ["design", /\b(graphic design(?:er|ers)?|design studios?|creative|illustrations?|art direction)\b/i]
];
const CATEGORY_TOPIC = {
  reels: "reels", youtube: "video", branding: "logo", ai: "ai", local: "local",
  design: "design", seo: "seo", freelance: "freelance", videoediting: "video", hiring: "freelance"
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
function wrapTitle(raw, maxWidth, fontSize, maxLines = 2, weight = 0.61) {
  const maxChars = Math.max(8, Math.floor(maxWidth / (fontSize * weight)));
  const words = String(raw || "Brand identity field notes").replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const lines = [];
  let line = "";
  const pushWord = (w) => {
    if (w.length > maxChars) {
      if (line) { lines.push(line); line = ""; }
      for (let i = 0; i < w.length && lines.length < maxLines; i += maxChars) {
        const chunk = w.slice(i, i + maxChars);
        if (lines.length === maxLines - 1 && i + maxChars < w.length) {
          if (line) { lines.push(line); line = ""; }
          if (lines.length < maxLines) lines.push(chunk.slice(0, Math.max(1, maxChars - 1)) + "…");
          return;
        }
        if (i + maxChars >= w.length && lines.length < maxLines) line = chunk;
        else if (lines.length < maxLines) lines.push(chunk);
      }
      return;
    }
    if (!line) line = w;
    else if ((line + " " + w).length <= maxChars) line += " " + w;
    else {
      lines.push(line);
      line = w;
      if (lines.length === maxLines) line = "";
    }
  };
  for (const w of words) {
    if (lines.length >= maxLines) break;
    pushWord(w);
  }
  if (line && lines.length < maxLines) lines.push(line);
  if (!lines.length) lines.push("Field notes");
  const used = lines.join(" ").replace(/…$/, "").split(" ").length;
  if (used < words.length && lines.length) {
    const l = lines[lines.length - 1];
    lines[lines.length - 1] = (l.length >= maxChars - 1 ? l.slice(0, maxChars - 2) : l) + "…";
  }
  return lines.map((l) => (l.length > maxChars ? l.slice(0, maxChars - 1) + "…" : l));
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
  const h = String(hex).replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function rgba(hex, a) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}
function topicFor(heading, category) {
  const text = String(heading || "");
  const catTopic = CATEGORY_TOPIC[category] || "branding";
  let best = null, bestScore = 0, bestIsCat = false;
  for (const [key, re] of TOPIC_RULES) {
    const flags = re.flags.includes("g") ? re.flags : re.flags + "g";
    const hits = text.match(new RegExp(re.source, flags));
    if (!hits) continue;
    const score = hits.length;
    if (score > bestScore || (score === bestScore && key === catTopic && !bestIsCat)) {
      best = key;
      bestScore = score;
      bestIsCat = key === catTopic;
    }
  }
  return best || catTopic;
}
function topicIcon(topic, cx, cy, size, color, accent) {
  const paths = TOPIC_ICONS[topic] || TOPIC_ICONS.logo;
  const s = size / 100;
  const accentFill = accent
    ? `<circle cx="50" cy="50" r="44" fill="${rgba(accent, 0.16)}"/>`
    : "";
  return `<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) scale(${s.toFixed(3)}) translate(-50 -50)" fill="none" stroke="${color}" stroke-width="${(4.2 / Math.max(0.35, s)).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round" opacity="0.96">${accentFill}${paths}</g>`;
}

export function renderArt({ seed = "article", section = 1, category = "branding", heading = "" } = {}) {
  const variants = PALETTES[category] || PALETTES.branding;
  const pal = variants[fnv(seed + "|palette") % variants.length];
  const id = fnv(seed + "|" + section + "|" + heading);
  const rand = rng(id || 7);
  const W = 900, H = 520;
  const [c1, c2, light, dark] = pal;
  const gid = "art" + id.toString(36);
  const rot = Math.round((rand() - 0.5) * 10);
  const layout = (Math.floor(rand() * 6) + (Number(section) || 1)) % 6;
  const num = String(section || 1).padStart(2, "0");
  const topic = topicFor(heading, category);
  const topicLabel = TOPIC_LABELS[topic] || labelFor(category);
  const detail = labelFor(category);
  const kicker = topicLabel === detail ? detail : `${topicLabel} · ${detail}`;
  let body = "";

  if (layout === 0) {
    /* Emblem + monogram card */
    const cx = 660, cy = 232, r = 126 + Math.round(rand() * 20);
    const mono = initials(heading);
    const line1 = wrapTitle(heading, 430, 27, 3);
    body = `
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="${rgba(dark, 0.42)}" stroke="${rgba(c2, 0.85)}" stroke-width="3"/>
      <circle cx="${cx}" cy="${cy}" r="${r - 22}" fill="none" stroke="${rgba(c1, 0.55)}" stroke-width="1.5" stroke-dasharray="5 9"/>
      ${Array.from({ length: 12 }, (_, k) => {
        const a = (k / 12) * Math.PI * 2 + rand() * 0.2;
        const x1 = cx + Math.cos(a) * (r + 14), y1 = cy + Math.sin(a) * (r + 14);
        const x2 = cx + Math.cos(a) * (r + 30 + (k % 3) * 12), y2 = cy + Math.sin(a) * (r + 30 + (k % 3) * 12);
        return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${rgba(light, 0.32)}" stroke-width="2"/>`;
      }).join("")}
      ${topicIcon(topic, cx, cy - 20, r * 0.9, light, c2)}
      <text x="${cx}" y="${cy + r * 0.66}" text-anchor="middle" font-family="Georgia,'Times New Roman',serif" font-weight="700" font-size="${Math.round(r * 0.24)}" letter-spacing="3" fill="${rgba(light, 0.82)}">${escXml(mono)}</text>
      <rect x="64" y="306" width="${Math.round(280 + rand() * 70)}" height="4" fill="${c2}"/>
      ${line1.map((l, i) => `<text x="64" y="${342 + i * 32}" font-family="'Sora','Arial Black',Arial,sans-serif" font-weight="700" font-size="27" fill="${light}">${escXml(l)}</text>`).join("")}
      <text x="64" y="132" font-family="ui-monospace,Menlo,monospace" font-size="14" letter-spacing="3" fill="${rgba(light, 0.68)}">${escXml(topicLabel)} · ${num}</text>`;
  } else if (layout === 1) {
    /* Type specimen / highlight bars */
    const bw = 64 + Math.round(rand() * 120);
    const line1 = wrapTitle(heading, 560, 32);
    body = `
      <text x="64" y="200" font-family="Georgia,'Times New Roman',serif" font-weight="700" font-size="124" fill="${rgba(light, 0.14)}">${num}</text>
      <rect x="64" y="228" width="${bw}" height="10" fill="${c2}"/>
      ${line1.map((l, i) => `<text x="64" y="${294 + i * 42}" font-family="'Sora','Arial Black',Arial,sans-serif" font-weight="800" font-size="32" fill="${light}">${escXml(l)}</text>`).join("")}
      <rect x="64" y="378" width="330" height="1.5" fill="${rgba(light, 0.35)}"/>
      <text x="64" y="406" font-family="ui-monospace,Menlo,monospace" font-size="12.5" letter-spacing="2.4" fill="${rgba(light, 0.7)}">${escXml(kicker)}</text>
      <g transform="translate(700 90) rotate(${rot})">
        <rect width="136" height="196" rx="14" fill="${rgba(light, 0.82)}"/>
        <rect x="18" y="168" width="58" height="5" rx="2.5" fill="${rgba(dark, 0.5)}"/>
        <rect x="84" y="168" width="32" height="5" rx="2.5" fill="${c1}"/>
        ${topicIcon(topic, 68, 82, 88, dark, c1)}
      </g>`;
  } else if (layout === 2) {
    /* Palette + swatch system */
    const swatches = [c1, c2, "#F59E0B", "#10B981", rgba(light, 0.9)];
    const startX = 64, sw = 104, gap = 18;
    const line1 = wrapTitle(heading, 540, 28);
    body = `
      <text x="64" y="148" font-family="'Sora','Arial Black',Arial,sans-serif" font-weight="800" font-size="28" fill="${light}">${escXml(line1[0])}</text>
      ${line1[1] ? `<text x="64" y="184" font-family="'Sora','Arial Black',Arial,sans-serif" font-weight="800" font-size="28" fill="${rgba(light, 0.76)}">${escXml(line1[1])}</text>` : ""}
      ${swatches.map((swatch, i) => {
        const h = 100 + Math.round(rand() * 50);
        const y = 362 - h;
        return `<rect x="${startX + i * (sw + gap)}" y="${y}" width="${sw}" height="${h}" rx="12" fill="${swatch}" opacity="${i === 4 ? 0.34 : 0.86}"/>
          <text x="${startX + i * (sw + gap)}" y="${y + h + 22}" font-family="ui-monospace,Menlo,monospace" font-size="12" fill="${rgba(light, 0.65)}">0${i + 1}</text>`;
      }).join("")}
      <rect x="64" y="394" width="460" height="1.5" fill="${rgba(light, 0.3)}"/>
      <text x="64" y="420" font-family="ui-monospace,Menlo,monospace" font-size="12" letter-spacing="2.2" fill="${rgba(light, 0.64)}">${escXml(kicker)}</text>
      <circle cx="774" cy="132" r="66" fill="${rgba(dark, 0.3)}" stroke="${rgba(c2, 0.75)}" stroke-width="2"/>
      ${topicIcon(topic, 774, 132, 76, light, null)}`;
  } else if (layout === 3) {
    /* Layout grid / social template cards with topical feature tile */
    const cards = Array.from({ length: 5 }, (_, i) => {
      const col = i % 3, row = Math.floor(i / 3);
      const x = 452 + col * 136, y = 112 + row * 150;
      const feature = i === 1;
      const fill = feature ? c2 : rgba(light, i % 2 ? 0.12 : 0.2);
      return `<g transform="rotate(${i === 2 ? rot : 0} ${x + 56} ${y + 62})">
        <rect x="${x}" y="${y}" width="112" height="126" rx="10" fill="${fill}" ${feature ? "" : `stroke="${i === 0 ? c1 : "none"}" stroke-width="2"`}/>
        ${feature
          ? topicIcon(topic, x + 56, y + 63, 68, dark, null)
          : `<rect x="${x + 14}" y="${y + 18}" width="38" height="38" rx="7" fill="${rgba(dark, 0.55)}"/>
             <path d="M${x + 14} ${y + 78}h80M${x + 14} ${y + 94}h56" stroke="${rgba(dark, 0.55)}" stroke-width="4" stroke-linecap="round"/>`}
      </g>`;
    }).join("");
    const line1 = wrapTitle(heading, 344, 27, 3);
    body = `
      <text x="64" y="142" font-family="ui-monospace,Menlo,monospace" font-size="13" letter-spacing="3" fill="${rgba(light, 0.68)}">${escXml(topicLabel)} · ${num}</text>
      ${line1.map((l, i) => `<text x="64" y="${202 + i * 32}" font-family="'Sora','Arial Black',Arial,sans-serif" font-weight="800" font-size="27" fill="${light}">${escXml(l)}</text>`).join("")}
      <rect x="64" y="292" width="${120 + Math.round(rand() * 120)}" height="6" fill="${c2}"/>
      <text x="64" y="326" font-family="ui-monospace,Menlo,monospace" font-size="12" letter-spacing="2.2" fill="${rgba(light, 0.64)}">${escXml(detail)}</text>
      ${cards}
      <path d="M64 420 C 200 396, 300 448, 420 424" stroke="${rgba(c2, 0.7)}" stroke-width="2.5" fill="none"/>`;
  } else if (layout === 4) {
    /* Target rings + topical focus */
    const cx = 224, cy = 256;
    const line1 = wrapTitle(heading, 430, 26, 3);
    body = `
      ${[150, 112, 76, 40].map((r, i) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${i === 3 ? rgba(c2, 0.85) : "none"}" stroke="${rgba(light, i === 3 ? 0 : 0.32 + i * 0.06)}" stroke-width="${i === 0 ? 3 : 1.5}" stroke-dasharray="${i === 1 ? "6 8" : "none"}"/>`).join("")}
      <line x1="${cx - 188}" y1="${cy}" x2="${cx + 188}" y2="${cy}" stroke="${rgba(light, 0.24)}" stroke-width="1.5"/>
      <line x1="${cx}" y1="${cy - 188}" x2="${cx}" y2="${cy + 188}" stroke="${rgba(light, 0.24)}" stroke-width="1.5"/>
      ${topicIcon(topic, cx, cy, 104, light, null)}
      <circle cx="${cx + 132}" cy="${cy - 132}" r="8" fill="${light}"/>
      ${line1.map((l, i) => `<text x="420" y="${180 + i * 34}" font-family="'Sora','Arial Black',Arial,sans-serif" font-weight="800" font-size="26" fill="${light}">${escXml(l)}</text>`).join("")}
      <rect x="420" y="274" width="${120 + Math.round(rand() * 110)}" height="6" fill="${c2}"/>
      <text x="420" y="314" font-family="ui-monospace,Menlo,monospace" font-size="12" letter-spacing="2.2" fill="${rgba(light, 0.66)}">${escXml(topicLabel)}</text>
      <text x="420" y="366" font-family="ui-monospace,Menlo,monospace" font-size="12.5" letter-spacing="2.2" fill="${rgba(light, 0.5)}">SECTION ${num} · ${escXml(detail)}</text>`;
  } else {
    /* Process path with nodes + topical badge */
    const pts = Array.from({ length: 5 }, (_, i) => ({
      x: 96 + i * 176,
      y: 310 - Math.sin(i * 1.15 + rand() * 1.4) * 50 - (i % 2) * 10
    }));
    const path = "M" + pts.map((p) => `${p.x.toFixed(0)} ${p.y.toFixed(0)}`).join(" L ");
    const line1 = wrapTitle(heading, 640, 30);
    body = `
      <text x="64" y="122" font-family="ui-monospace,Menlo,monospace" font-size="13" letter-spacing="3" fill="${rgba(light, 0.68)}">${escXml(topicLabel)} · ${num}</text>
      ${line1.map((l, i) => `<text x="64" y="${166 + i * 38}" font-family="'Sora','Arial Black',Arial,sans-serif" font-weight="800" font-size="30" fill="${light}">${escXml(l)}</text>`).join("")}
      <circle cx="792" cy="98" r="48" fill="${rgba(dark, 0.34)}" stroke="${rgba(c2, 0.75)}" stroke-width="2"/>
      ${topicIcon(topic, 792, 98, 56, light, null)}
      <path d="${path}" fill="none" stroke="${rgba(c2, 0.72)}" stroke-width="3" stroke-dasharray="2 10" stroke-linecap="round"/>
      ${pts.map((p, i) => `<circle cx="${p.x.toFixed(0)}" cy="${p.y.toFixed(0)}" r="${i === 2 ? 15 : 10}" fill="${i === 2 ? light : c1}" stroke="${rgba(light, 0.65)}" stroke-width="2"/>
        <text x="${p.x.toFixed(0)}" y="${(p.y + 38).toFixed(0)}" text-anchor="middle" font-family="ui-monospace,Menlo,monospace" font-size="12" fill="${rgba(light, 0.64)}">STEP 0${i + 1}</text>`).join("")}
      <rect x="64" y="396" width="${210 + Math.round(rand() * 140)}" height="4" fill="${c2}"/>`;
  }

  const shapes = Array.from({ length: 7 }, () => {
    const cx = Math.round(rand() * W), cy = Math.round(rand() * H), r = 20 + Math.round(rand() * 150);
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${rgba(light, 0.03 + rand() * 0.05)}"/>`;
  }).join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${escXml((heading || topicLabel).slice(0, 120))}">
  <title>${escXml((heading || topicLabel).slice(0, 120))}</title>
  <defs>
    <linearGradient id="${gid}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${dark}"/>
      <stop offset="55%" stop-color="${c1}"/>
      <stop offset="100%" stop-color="${c2}"/>
    </linearGradient>
    <pattern id="g${gid}" width="42" height="42" patternUnits="userSpaceOnUse">
      <path d="M42 0H0v42" fill="none" stroke="rgba(255,255,255,0.055)" stroke-width="1"/>
    </pattern>
    <linearGradient id="l${gid}" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#000" stop-opacity="0.24"/>
      <stop offset="48%" stop-color="#000" stop-opacity="0.04"/>
      <stop offset="100%" stop-color="#000" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="v${gid}" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#000" stop-opacity="0.16"/>
      <stop offset="45%" stop-color="#000" stop-opacity="0"/>
      <stop offset="100%" stop-color="#000" stop-opacity="0.24"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#${gid})"/>
  <rect width="${W}" height="${H}" fill="url(#g${gid})"/>
  <rect width="${W}" height="${H}" fill="url(#l${gid})"/>
  <rect width="${W}" height="${H}" fill="url(#v${gid})"/>
  ${shapes}
  ${body}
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
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "sandbox",
    "X-Robots-Tag": "noindex"
  };
  if (req.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers });
  }
  return new Response(req.method === "HEAD" ? null : svg, { status: 200, headers });
}
