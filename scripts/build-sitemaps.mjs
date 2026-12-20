#!/usr/bin/env node
/**
 * Regenerate every sitemap from the edge SEO shards:
 * - sitemap-core.xml          curated static pages + ALL tool deep links
 * - sitemap-articles-<n>.xml  every article (built-in + indexed = 10,106),
 *                             each with a Google image entry for its cover
 * - sitemap.xml               sitemap index
 *
 * Run after scripts/build-seo-lookup.mjs:
 *   node scripts/build-seo-lookup.mjs && node scripts/build-sitemaps.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ORIGIN = "https://natwarrathore.in";
const TODAY = new Date().toISOString().slice(0, 10);
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const write = (rel, content) => fs.writeFileSync(path.join(ROOT, rel), content);
const escXml = (s) => String(s ?? "")
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;")
  .replace(/'/g, "&apos;");

/* Curated crawlable landing pages (everything else lives in article files). */
const STATIC_PAGES = [
  "/",
  "/tools/",
  "/tools/video-editor/",
  "/apps/marketpulse-pro/",
  "/blog/",
  "/logo-design/",
  "/frames/",
  "/privacy/"
];

/* ---- core: static pages + every tool deep link ---- */
const toolsMap = JSON.parse(read("data/seo-tools.json"));
const toolIds = Object.keys(toolsMap);
const coreUrls = [
  ...STATIC_PAGES.map((p) => `${ORIGIN}${p}`),
  ...toolIds.map((id) => `${ORIGIN}/tools/?tool=${encodeURIComponent(id)}`)
];
const coreXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  coreUrls.map((u) => `  <url><loc>${escXml(u)}</loc><lastmod>${TODAY}</lastmod></url>\n`).join("") +
  `</urlset>\n`;
write("sitemap-core.xml", coreXml);

/* ---- articles: merge all 16 shards, one image entry per cover ---- */
const articles = new Map();
for (let i = 0; i < 16; i++) {
  const hex = i.toString(16);
  const shard = JSON.parse(read(`data/seo-articles-${hex}.json`));
  for (const [id, a] of Object.entries(shard)) {
    if (!articles.has(id)) articles.set(id, a);
  }
}
const sorted = [...articles.entries()].sort(([a], [b]) => a.localeCompare(b));

const refs = [`${ORIGIN}/sitemap-core.xml`];
const written = new Set();
for (let i = 0; i < sorted.length; i += 1000) {
  const name = `sitemap-articles-${i / 1000 + 1}.xml`;
  written.add(name);
  refs.push(`${ORIGIN}/${name}`);
  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n`;
  for (const [id, a] of sorted.slice(i, i + 1000)) {
    const loc = `${ORIGIN}/blog/?article=${encodeURIComponent(id)}`;
    const lastmod = /^\d{4}-\d{2}-\d{2}$/.test(a.d || "") ? a.d : TODAY;
    /* Keep the ?c=&h=&v= query: it carries the article category, title and
       version so the dynamic /art/ SVG renders the correct unique cover. */
    const imgLoc = String(a.i || "");
    const img = imgLoc.startsWith("/")
      ? `\n    <image:image><image:loc>${escXml(ORIGIN + imgLoc)}</image:loc><image:title>${escXml(String(a.t || "").slice(0, 120))}</image:title></image:image>`
      : "";
    xml += `  <url><loc>${escXml(loc)}</loc><lastmod>${lastmod}</lastmod>${img}\n  </url>\n`;
  }
  xml += `</urlset>\n`;
  write(name, xml);
}

/* Remove stale article sitemap files from earlier, smaller runs. */
for (const f of fs.readdirSync(ROOT)) {
  if (/^sitemap-articles-\d+\.xml$/.test(f) && !written.has(f)) fs.unlinkSync(path.join(ROOT, f));
}

const indexXml = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  refs.map((u) => `  <sitemap><loc>${escXml(u)}</loc><lastmod>${TODAY}</lastmod></sitemap>\n`).join("") +
  `</sitemapindex>\n`;
write("sitemap.xml", indexXml);

console.log(`Sitemaps: core ${coreUrls.length} URLs (${STATIC_PAGES.length} pages + ${toolIds.length} tools), ` +
  `${sorted.length} articles in ${written.size} files, ${refs.length} sitemaps indexed.`);
