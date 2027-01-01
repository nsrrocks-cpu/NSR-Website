/* ==========================================================================
   Natwar Rathore Creative World — Article Content Hub Engine
   Deterministic, categorized article dataset (10 niches, 1,100 built-in +
   9,006 indexed entries) with generated SVG/editorial previews, search,
   filters, pagination and a full reader modal.
   ========================================================================== */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const slugify = (s) => String(s).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const pad2 = (n) => String(n).padStart(2, "0");
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* Canonical origin for article metadata. The live custom domain is the
   canonical host; the .pages.dev deployment remains a preview. */
const SEO_ORIGIN = "https://natwarrathore.in";
const BLOG_SEO = {
  title: document.title,
  description: document.querySelector('meta[name="description"]')?.getAttribute("content") || "",
  canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href") || `${SEO_ORIGIN}/blog/`,
  robots: "index, follow, max-image-preview:large, max-snippet:-1",
  ogTitle: document.querySelector('meta[property="og:title"]')?.getAttribute("content") || document.title,
  ogDescription: document.querySelector('meta[property="og:description"]')?.getAttribute("content") || "",
  ogType: "website",
  ogUrl: `${SEO_ORIGIN}/blog/`,
  ogImage: `${SEO_ORIGIN}/media/og-cover.jpg`,
  ogImageType: document.querySelector('meta[property="og:image:type"]')?.getAttribute("content") || "image/jpeg",
  ogImageWidth: document.querySelector('meta[property="og:image:width"]')?.getAttribute("content") || "1200",
  ogImageHeight: document.querySelector('meta[property="og:image:height"]')?.getAttribute("content") || "630",
  ogImageAlt: document.querySelector('meta[property="og:image:alt"]')?.getAttribute("content") || "Natwar Rathore Creative World journal — logo design and brand identity guides",
  twitterTitle: document.querySelector('meta[name="twitter:title"]')?.getAttribute("content") || document.title,
  twitterDescription: document.querySelector('meta[name="twitter:description"]')?.getAttribute("content") || "",
  twitterImage: `${SEO_ORIGIN}/media/og-cover.jpg`,
  twitterImageAlt: document.querySelector('meta[name="twitter:image:alt"]')?.getAttribute("content") || "Natwar Rathore Creative World journal — logo design and brand identity guides"
};
function setHead(selector, attr, value) {
  const el = document.head.querySelector(selector);
  if (el && value != null) el.setAttribute(attr, value);
}
function upsertMeta(attr, key, content) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) { el = document.createElement("meta"); el.setAttribute(attr, key); document.head.appendChild(el); }
  el.setAttribute("content", content);
}
function articleCanonical(article) {
  return `${SEO_ORIGIN}/blog/?article=${encodeURIComponent(article.id)}`;
}
const ART_ASSET_VERSION = "20261221a";
const PHOTO_ASSET_VERSION = "20261220f";
const BLOG_ENGINE_VERSION = "20261221a";
const ARTICLE_DATA_VERSION = "20261221a";
const PHOTO_DIMS = {
  "/media/photos/brand-design/brand-design-10.webp": [1400, 836],
  "/media/photos/packaging/packaging-10.webp": [1400, 787],
  "/media/photos/packaging/packaging-14.webp": [1400, 787],
  "/media/photos/packaging/packaging-15.webp": [1302, 732],
  "/media/photos/packaging/packaging-21.webp": [1400, 842],
  "/media/photos/freelance/freelance-01.webp": [1280, 720],
  "/media/photos/typography/typography-12.webp": [1200, 675],
  "/media/photos/ai/ai-05.webp": [1400, 818],
  "/media/photos/ai/ai-11.webp": [1280, 720]
};
const FLAGSHIP_BLOG_VER = "20261228c";
const FLAGSHIP_BLOG_PHOTOS = {
  "dental-and-medical-clinic-logo-design-patient-trust-guide": `/media/pixabay/clinic-1.svg?v=20270101px1`,
  "bakery-and-coffee-shop-brand-identity-cups-windows-guide": `/media/pixabay/cafe-1.svg?v=20270101px1`,
  "real-estate-and-architecture-firm-branding-hoardings-brochures": `/media/pixabay/realestate-1.svg?v=20270101px1`,
  "truck-wrap-uniform-logo-identity-plumbers-roofers-solar-contractors": `/media/pixabay/auto-2.svg?v=20270101px1`,
  "b2b-and-saas-startup-wordmarks-favicon-legibility-dark-mode": `/media/pixabay/office-2.svg?v=20270101px1`,
  "branding-and-logo-packages-for-dubai-and-uae-businesses": `/media/pixabay/realestate-1.svg?v=20270101px1`,
  "logo-and-brand-packages-for-uk-startups-pricing-and-files": `/media/pixabay/office-1.svg?v=20270101px1`,
  "logo-and-brand-design-costs-in-australia-packages-and-timelines": `/media/pixabay/realestate-2.svg?v=20270101px1`,
  "logo-design-packages-for-uk-us-australian-uae-brands": `/media/pixabay/office-1.svg?v=20270101px1`,
  "website-design-pricing-for-us-and-eu-small-businesses": `/media/pixabay/office-1.svg?v=20270101px1`,
  "logo-colours-that-work-for-clinics-a-palette-patients-trust": `/media/pixabay/clinic-2.svg?v=20270101px1`,
  "restaurant-menu-and-takeaway-packaging-design-repeat-orders": `/media/pixabay/restaurant-1.svg?v=20270101px1`,
  "hair-salon-and-medspa-brand-identity-monograms-foil-guide": `/media/pixabay/salon-1.svg?v=20270101px1`,
  "gym-and-pilates-studio-logo-systems-apparel-wall-stencils": `/media/pixabay/gym-2.svg?v=20270101px1`,
  "law-firm-and-accounting-practice-logo-design-authority-type": `/media/pixabay/law-2.svg?v=20270101px1`,
  "auto-detailing-and-workshop-branding-bay-signage-fleet-badges": `/media/pixabay/auto-2.svg?v=20270101px1`,
  "jewellery-and-boutique-retail-identity-box-foiling-tags": `/media/pixabay/salon-1.svg?v=20270101px1`,
  "local-coaching-and-training-academy-marketing-guides-signage": `/media/pixabay/education-1.svg?v=20270101px1`,
  "retail-and-d2c-packaging-labels-crowded-shelves-unboxing": `/media/pixabay/packaging-1.svg?v=20270101px1`,
  "boutique-hotel-and-venue-local-seo-photography-schema-direct-bookings": `/media/pixabay/hotel-1.svg?v=20270101px1`,
  "10-things-to-know-before-buying-a-company-logo": `/media/pixabay/office-1.svg?v=20270101px1`,
  "how-to-trademark-and-protect-your-company-logo": `/media/pixabay/law-1.svg?v=20270101px1`,
  "how-to-find-and-hire-a-logo-designer-checklist": `/media/pixabay/office-1.svg?v=20270101px1`,
  "corporate-logo-design-essentials-pro-vs-amateur": `/media/pixabay/office-1.svg?v=20270101px1`,
  "how-to-choose-a-business-name-before-designing-your-logo": `/media/pixabay/office-1.svg?v=20270101px1`,
  "how-to-design-a-great-startup-logo-5-rules": `/media/pixabay/office-2.svg?v=20270101px1`,
  "inside-my-logo-design-process-brief-to-vector": `/media/pixabay/office-2.svg?v=20270101px1`
};
const FLAGSHIP_BLOG_IDS = new Set(Object.keys(FLAGSHIP_BLOG_PHOTOS));
const SEO_TITLES={
  "10-things-to-know-before-buying-a-company-logo": "Logo Design Cost Guide: 10 Things to Check Before Buying a Logo (2027)",
  "how-to-trademark-and-protect-your-company-logo": "How to Trademark a Logo: Protect Your Brand in US, UK, AU & UAE",
  "how-to-find-and-hire-a-logo-designer-checklist": "How to Hire a Logo Designer: Checklist, Prices & Red Flags",
  "corporate-logo-design-essentials-pro-vs-amateur": "Corporate Logo Design: 9 Essentials That Make a Brand Look Pro",
  "how-to-choose-a-business-name-before-designing-your-logo": "How to Choose a Business Name Before Logo Design (Step-by-Step)",
  "how-to-design-a-great-startup-logo-5-rules": "Startup Logo Design: 5 Rules for a Logo That Scales",
  "inside-my-logo-design-process-brief-to-vector": "Logo Design Process: From Brief to Vector Files in 48 Hours",
  "dental-and-medical-clinic-logo-design-patient-trust-guide": "Dental Clinic Logo Design: Build Patient Trust & More Bookings",
  "bakery-and-coffee-shop-brand-identity-cups-windows-guide": "Coffee Shop Logo & Bakery Branding: Cups, Packaging & Signage",
  "real-estate-and-architecture-firm-branding-hoardings-brochures": "Real Estate Logo Design & Branding for Builders and Brokers",
  "truck-wrap-uniform-logo-identity-plumbers-roofers-solar-contractors": "Contractor Logo Design: Truck Wraps, Uniforms & Signage",
  "b2b-and-saas-startup-wordmarks-favicon-legibility-dark-mode": "SaaS Logo Design: Wordmarks, Favicons & Dark-Mode Branding",
  "branding-and-logo-packages-for-dubai-and-uae-businesses": "Logo Design in Dubai & UAE: Packages, Prices & Arabic Lockups",
  "logo-and-brand-packages-for-uk-startups-pricing-and-files": "Logo Design for UK Startups: Packages, Prices & Files",
  "logo-and-brand-design-costs-in-australia-packages-and-timelines": "Logo Design Cost in Australia: Packages & Timelines (2027)",
  "logo-design-packages-for-uk-us-australian-uae-brands": "Logo Design Packages Worldwide: US, UK, AU & UAE Prices",
  "website-design-pricing-for-us-and-eu-small-businesses": "Website Design Pricing for Small Businesses: US & EU Guide",
  "logo-colours-that-work-for-clinics-a-palette-patients-trust": "Clinic Logo Colours: Palettes Patients Trust",
  "restaurant-menu-and-takeaway-packaging-design-repeat-orders": "Restaurant Menu & Packaging Design That Gets Repeat Orders",
  "hair-salon-and-medspa-brand-identity-monograms-foil-guide": "Hair Salon Logo Design & Medspa Branding Guide",
  "gym-and-pilates-studio-logo-systems-apparel-wall-stencils": "Gym Logo Design: Fitness Branding, Apparel & Wall Graphics",
  "law-firm-and-accounting-practice-logo-design-authority-type": "Law Firm Logo Design: Authority Branding for Lawyers & CPAs",
  "auto-detailing-and-workshop-branding-bay-signage-fleet-badges": "Auto Detailing Logo & Workshop Branding Guide",
  "jewellery-and-boutique-retail-identity-box-foiling-tags": "Jewellery Logo Design & Boutique Packaging Identity",
  "local-coaching-and-training-academy-marketing-guides-signage": "Coaching Institute Logo, Brochure & Signage Design",
  "retail-and-d2c-packaging-labels-crowded-shelves-unboxing": "Packaging Label Design for Retail & D2C Brands",
  "boutique-hotel-and-venue-local-seo-photography-schema-direct-bookings": "Boutique Hotel Branding & Local SEO for Direct Bookings",
};
function seoTitle(article){return (article&&SEO_TITLES[article.id])||article?.title||"";}

function imageDimsFor(url) {
  const p = String(url || "").split("?")[0];
  if (PHOTO_DIMS[p]) return PHOTO_DIMS[p];
  if (p.startsWith("/media/blog/")) return [1400, 788];
  if (p.startsWith("/art/")) return [900, 520];
  if (p.startsWith("/media/photos/")) return [1400, 788];
  if (p.startsWith("/media/art/")) return [1280, 800];
  return [1200, 630];
}
function responsiveImageAttrs(url, sizes) {
  const clean = String(url || "");
  if (!/^\/media\/(?:photos|art|blog)\/[^?]+\.webp(?:\?|$)/i.test(clean)) return "";
  if (/-(?:480|800)\.webp(?:\?|$)/i.test(clean)) return "";
  const qIdx = clean.indexOf("?");
  const base = qIdx === -1 ? clean : clean.slice(0, qIdx);
  const qs = qIdx === -1 ? "" : clean.slice(qIdx);
  const stem = base.replace(/\.webp$/i, "");
  const origW = imageDimsFor(base)[0];
  return ` srcset="${esc(stem + "-480.webp" + qs)} 480w, ${esc(stem + "-800.webp" + qs)} 800w, ${esc(base + qs)} ${origW}w" sizes="${esc(sizes || "100vw")}"`;
}
/* Every article cover and inline figure is a unique, topically illustrated
   SVG generated by the /art/ Pages Function and keyed by the article id +
   section + title, so no two articles or sections repeat an image. Each
   article also resolves to a real, freely licensed Wikimedia Commons
   photograph self-hosted under /media/photos/ (credits in
   media/photos/CREDITS.md) chosen by topic/audience rules; that photograph is
   the local fallback if /art/ is unavailable and the raster social/OG image
   for crawlers. Photo + art URLs carry version queries to bust caches. */
const CATEGORY_PHOTO_CLUSTERS = {
  reels: ["creator", "video-production"],
  youtube: ["creator", "video-production"],
  branding: ["brand-design", "studio"],
  ai: ["ai"],
  local: ["retail", "cafe", "restaurant"],
  design: ["brand-design", "studio", "typography"],
  seo: ["seo"],
  freelance: ["freelance", "hiring"],
  videoediting: ["video-production"],
  hiring: ["hiring", "freelance"]
};
const PHOTO_RULES = [
  { re: /\b(laundry|dry[- ]?clean(?:ing|ers?)?|garments?|apparel|fabricare)\b/i, clusters: ["laundry"] },
  { re: /\b(clinics?|hospitals?|doctors?|medical|health(?:care)?|dental|dentists?|opd|patients?|pharmac(?:y|ies)|diagnostics?|physio(?:therapy)?|surgeons?|paediatric|pediatric)\b/i, clusters: ["clinic"] },
  { re: /\bcaf[eé]s?(?![a-z0-9_])|\b(?:coffee|bak(?:ery|eries)|baristas?|espresso|latte|cappuccino|croissants?)\b/i, clusters: ["cafe"] },
  { re: /\b(restaurants?|foods?|kitchens?|catering|dining|chefs?|cuisines?|bistros?|eater(?:y|ies)|menus?|dishes?)\b/i, clusters: ["restaurant"] },
  { re: /\b(real[- ]?estate|propert(?:y|ies)|walkthroughs?|villas?|builders?|apartments?|site[- ]?(?:visit|progress|office)|handovers?|neighbourhoods?|neighborhoods?|interiors?|architects?|housing|homes?|architecture)\b/i, clusters: ["realestate"] },
  { re: /\b(fitness|gyms?|workouts?|wellness|athletes?|trainers?|transformations?|yoga|pilates|exercises?|strength)\b/i, clusters: ["fitness"] },
  { re: /\b(salons?|spas?|jewel(?:ry|lery)?|boutiques?|fashion|beaut(?:y|ies)|hospitality|weddings?|bridal|hotels?|venues?|guesthouses?|barbers?|hair|makeup|medspa|skincare clinics?)\b/i, clusters: ["salon"] },
  { re: /\b(d2c|e-?commerce|ecommerce|packaging|packaged|labels?|unboxing|packshots?|products?|serums?|bottles?|cosmetics?|cosmeceuticals?|supplements?|merchandise)\b/i, clusters: ["packaging"] },
  { re: /\b(plumb(?:er|ing|ers)|electri(?:cal|cians?)|hvac|solar|roof(?:er|ing|ers)|contractors?|construction|trades?|landscap(?:e|ing)|handyman|auto detailing|detailing|car care|garages?|mechanics?|fleet)\b/i, clusters: ["retail", "studio"] },
  { re: /\b(law firms?|legal|attorneys?|lawyers?|account(?:ant|ants|ing)|cpa|tax|wealth|financial advisors?|advisory)\b/i, clusters: ["hiring", "freelance", "studio"] },
  { re: /\b(saas|software|tech startups?|web apps?|b2b|dashboards?)\b/i, clusters: ["ai", "seo", "brand-design"] },
  { re: /\b(typography|lettering|fonts?|typefaces?|letterpress|printing|print|brochures?|posters?|flyers?|stationery|business cards?|menus?|catalogues?|catalogs?)\b/i, clusters: ["typography", "brand-design"] },
  { re: /\b(logos?|wordmarks?|monograms?|brand identit(?:y|ies)|rebrand(?:ing)?|brand marks?|brand stor(?:y|ies)|brand colou?rs?|colou?r palettes?|brand books?|brand guidelines?|visual identity)\b/i, clusters: ["brand-design", "studio"] },
  { re: /\b(coach(?:ing|es)?|institutes?|courses?|education(?:al)?|edtech|admissions?|tuitions?|academ(?:y|ies)|schools?|students?|faculty|lessons?|tutorials?|classes|classrooms?|teachers?|universit(?:y|ies)|colleges?|exams?|learning)\b/i, clusters: ["education"] },
  { re: /\b(podcasts?|podcasters?|webinars?|microphones?|recording|youtube|content creators?|vlogs?|influencers?|streaming|creators?)\b/i, clusters: ["creator"] },
  { re: /\b(ai|artificial intelligence|automation|prompts?|synthetic|multilingual|robots?|3d|render(?:ing)?|generative|machine learning)\b/i, clusters: ["ai"] },
  { re: /\b(seo|schemas?|sitemaps?|canonicals?|backlinks?|search engine|analytics|rankings?|serp|keywords?|traffic|websites?|web design|landing pages?|page speed|core web vitals|google business|gbp)\b/i, clusters: ["seo"] },
  { re: /\b(premiere|davinci|capcut|colou?r grading|grading|luts?|audio|sound|thumbnails?|documentar(?:y|ies)|gaming|talking[- ]?head|multicam|transitions?|captions?|subtitles?|j-cuts?|l-cuts?|speed ramp(?:ing)?|slow motion|green screen|jump cuts?|motion graphics|exports?|4k|before[- ]?after|b-roll|retention|shorts?|reels?|video edit(?:ing|ors?)|ugc|aftermovies?|event films?|storytelling|viral video|footage|camera|cinematograph(?:y|er)|film(?:making)?)\b/i, clusters: ["video-production", "creator"] },
  { re: /\b(freelanc(?:e|ing|ers?)|pric(?:ing|e)|quotes?|retainers?|rate cards?|scopes?|onboarding|payments?|revisions?|hiring|agenc(?:y|ies)|briefs?|portfolios?|milestones?|contracts?|trial projects?|roi|hire|editors?|corporate video|clients?)\b/i, clusters: ["freelance", "hiring"] },
  { re: /\b(local|shops?|stores?|retails?|festivals?|hisar|whatsapp|tier-2|hyperlocal|directions?|walk-ins?|consulting|hardware|markets?|storefronts?|shopping|supermarkets?|customers?)\b/i, clusters: ["retail", "cafe", "restaurant"] },
  { re: /\b(graphic design(?:er|ers)?|design studios?|creative|illustrations?|posters?|branding|art direction)\b/i, clusters: ["studio", "brand-design"] }
];
function withArtVersion(url) {
  if (typeof url !== "string") return url;
  if (!url.startsWith("/media/articles/") && !url.startsWith("/media/article-art/")) return url;
  return /[?&]v=/.test(url) ? url : url + (url.includes("?") ? "&" : "?") + "v=" + ART_ASSET_VERSION;
}
function withPhotoVersion(url) {
  if (typeof url !== "string" || !url.startsWith("/media/photos/")) return url;
  return /[?&]v=/.test(url) ? url : url + (url.includes("?") ? "&" : "?") + "v=" + PHOTO_ASSET_VERSION;
}
function articleArtHeading(article) {
  return String(article?.title || article?.topic || "Brand identity field notes").slice(0, 110);
}
function articleArtUrl(article, suffix) {
  const cat = encodeURIComponent(article?.category || "branding");
  const heading = encodeURIComponent(articleArtHeading(article));
  return `/art/${encodeURIComponent(article.id)}-${suffix}.svg?c=${cat}&h=${heading}&v=${ART_ASSET_VERSION}`;
}
function photoClustersFor(article) {
  const lib = typeof PHOTO_LIBRARY !== "undefined" ? PHOTO_LIBRARY : {};
  const primary = String(article?.topic || article?.title || "");
  const secondary = String(article?.audience || "");
  const hit = PHOTO_RULES.find((r) => r.re.test(primary)) || PHOTO_RULES.find((r) => r.re.test(secondary));
  const wanted = hit ? hit.clusters : (CATEGORY_PHOTO_CLUSTERS[article?.category] || CATEGORY_PHOTO_CLUSTERS.branding);
  const avail = wanted.filter((c) => Array.isArray(lib[c]) && lib[c].length);
  if (avail.length) return avail;
  return Object.keys(lib).filter((c) => Array.isArray(lib[c]) && lib[c].length);
}
function articlePhoto(article, offset = 0) {
  const lib = typeof PHOTO_LIBRARY !== "undefined" ? PHOTO_LIBRARY : {};
  const clusters = photoClustersFor(article);
  if (!clusters.length) return "";
  const key = String(article?.id || article?.title || article?.topic || "journal");
  let pool = [];
  for (const c of clusters) if (Array.isArray(lib[c])) pool = pool.concat(lib[c]);
  if (!pool.length) return "";
  const idx = (hashStr(key + "|photo11") + offset) % pool.length;
  return withPhotoVersion(pool[idx]);
}
function articleInlineArtUrl(article, i, heading) {
  const cat = encodeURIComponent(article?.category || "branding");
  const h = encodeURIComponent(String(heading || articleArtHeading(article)).slice(0, 120));
  return `/art/${encodeURIComponent(article.id)}-s${i + 1}.svg?c=${cat}&h=${h}&v=${ART_ASSET_VERSION}`;
}
function articleFallbackSrc(article, primary) {
  if (article?.id) {
    const art = articleArtUrl(article, "cover");
    if (primary !== art) return art;
  }
  if (article?._fallbackPhoto && article._fallbackPhoto !== primary) return article._fallbackPhoto;
  const stored = article?.images?.[0];
  return stored && stored !== primary && !String(stored).startsWith("/art/") ? withArtVersion(stored) : "";
}
function resolvedArticleImage(article, w = 1400) {
  if (article?.id && FLAGSHIP_BLOG_PHOTOS[article.id]) return FLAGSHIP_BLOG_PHOTOS[article.id];
  const photo = articlePhoto(article, 0);
  if (photo) return photo;
  const raw = article?.images?.[0];
  if (raw && !String(raw).startsWith("/media/articles/") && !String(raw).startsWith("/art/")) return withArtVersion(raw);
  return "/media/og-cover.jpg";
}
function articleSocialImage(article) {
  /* Raster social/OG + schema image: a real, topically matched local photo. */
  const photo = articlePhoto(article, 0);
  return photo || BLOG_SEO.ogImage;
}
function setArticleSeo(article) {
  const url = articleCanonical(article);
  const coverImg = articleSocialImage(article);
  const isSvg = !coverImg || /\.svg(?:\?|$)/i.test(String(coverImg));
  const absImg = isSvg ? BLOG_SEO.ogImage : SEO_ORIGIN + coverImg;
  const dims = isSvg ? [BLOG_SEO.ogImageWidth, BLOG_SEO.ogImageHeight] : imageDimsFor(coverImg);
  const imageType = isSvg ? BLOG_SEO.ogImageType
    : /\.webp(?:\?|$)/i.test(coverImg) ? "image/webp"
    : /\.png(?:\?|$)/i.test(coverImg) ? "image/png" : "image/jpeg";
  document.title = `${seoTitle(article)} | Natwar Rathore`;
  setHead('meta[name="description"]', "content", (article.excerpt + " Custom logo design from $99, concepts in 24-48 hours.").slice(0,158));
  setHead('meta[name="robots"]', "content", BLOG_SEO.robots);
  setHead('link[rel="canonical"]', "href", url);
  setHead('meta[property="og:title"]', "content", seoTitle(article));
  setHead('meta[property="og:description"]', "content", article.excerpt);
  setHead('meta[property="og:url"]', "content", url);
  setHead('meta[property="og:type"]', "content", "article");
  setHead('meta[property="og:image"]', "content", absImg);
  upsertMeta("property", "og:image:type", imageType);
  upsertMeta("property", "og:image:width", String(dims[0]));
  upsertMeta("property", "og:image:height", String(dims[1]));
  upsertMeta("property", "og:image:alt", article.title);
  setHead('meta[name="twitter:title"]', "content", seoTitle(article));
  setHead('meta[name="twitter:description"]', "content", article.excerpt);
  setHead('meta[name="twitter:image"]', "content", absImg);
  upsertMeta("name", "twitter:image:alt", article.title);
  upsertMeta("property", "article:published_time", `${article.date}T09:30:00+05:30`);
  upsertMeta("property", "article:modified_time", `${article.date}T09:30:00+05:30`);
  upsertMeta("property", "article:section", article.categoryLabel);
  upsertMeta("property", "article:tag", article.tags.join(", "));
}
function resetArticleSeo() {
  document.title = BLOG_SEO.title;
  setHead('meta[name="description"]', "content", BLOG_SEO.description);
  setHead('meta[name="robots"]', "content", BLOG_SEO.robots);
  setHead('link[rel="canonical"]', "href", BLOG_SEO.canonical);
  setHead('meta[property="og:title"]', "content", BLOG_SEO.ogTitle);
  setHead('meta[property="og:description"]', "content", BLOG_SEO.ogDescription);
  setHead('meta[property="og:url"]', "content", BLOG_SEO.ogUrl);
  setHead('meta[property="og:type"]', "content", BLOG_SEO.ogType);
  setHead('meta[property="og:image"]', "content", BLOG_SEO.ogImage);
  upsertMeta("property", "og:image:type", BLOG_SEO.ogImageType);
  upsertMeta("property", "og:image:width", BLOG_SEO.ogImageWidth);
  upsertMeta("property", "og:image:height", BLOG_SEO.ogImageHeight);
  upsertMeta("property", "og:image:alt", BLOG_SEO.ogImageAlt);
  setHead('meta[name="twitter:title"]', "content", BLOG_SEO.twitterTitle);
  setHead('meta[name="twitter:description"]', "content", BLOG_SEO.twitterDescription);
  setHead('meta[name="twitter:image"]', "content", BLOG_SEO.twitterImage);
  upsertMeta("name", "twitter:image:alt", BLOG_SEO.twitterImageAlt);
  document.head.querySelectorAll('meta[property^="article:"]').forEach((el) => el.remove());
}
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return Math.abs(h); }
function seeded(seed) { let x = (hashStr(seed) || 1) >>> 0; return () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; }; }
function fill(template, vars) { return String(template).replaceAll("{topic}", vars.topic).replaceAll("{audience}", vars.audience).replaceAll("{angle}", vars.angle).replaceAll("{outcome}", vars.outcome).replaceAll("{metric}", vars.metric); }

const BLOG_CATEGORIES = {
  reels: {
    label: "Instagram Reels & Short-Form Video", short: "Reels", count: 72, hue: "#1E78FF",
    topics: ["clinic reels", "restaurant reels", "property walkthrough reels", "coaching institute reels", "product demo reels", "before-after reels", "doctor explainers", "festival offer reels", "real-estate launch reels", "fitness transformation reels", "cafe menu reels", "e-commerce product reels"],
    angles: ["Hook-First Editing", "Caption-Led Retention", "B-Roll Rhythm", "Loopable Endings", "Trending Audio Workflow", "Pattern-Interrupt Cuts", "Save-Worthy Tutorials", "Comment-Starting Hooks"],
    audiences: ["doctors & clinics", "cafés & restaurants", "real-estate teams", "coaches & creators", "local shops", "e-commerce brands"],
    outcomes: ["more saves and shares", "faster enquiries", "higher watch time", "cleaner exports", "a repeatable weekly system", "better profile visits"],
    problems: ["Most reels lose viewers before the value lands.", "Raw footage often contains a good story buried under long pauses.", "Captions are added too late, or not at all, so mute viewers drop off."],
    steps: [
      "Open on the result or problem in the first 2 seconds — never with a logo animation. State the promise in one short line.",
      "Structure the reel as Hook → Proof → Payoff → CTA. Cut every 1–3 seconds with a new visual: face, hands, product, place or text emphasis.",
      "Burn captions in large, high-contrast type with one idea per screen. Keep key words inside the safe zone and highlight only the words that carry meaning.",
      "Use licensed music under dialogue, duck it by 12–18 dB beneath voice, and export clean audio peaks around −1 dBTP.",
      "End on a loopable visual or a question that invites a reply. Pin the best comment and reply within the first hour.",
      "Review saves, shares and average watch time after 24 hours; re-cut the weakest middle section before boosting anything."
    ],
    mistakes: ["Starting with an intro instead of the hook.", "One long talking-head shot with no B-roll.", "Tiny captions that disappear on small screens.", "Uploading a watermarked draft export.", "Judging performance by views alone."],
    checklist: ["Hook visible in first 2 seconds", "Captions readable on mute", "Faces/text in safe zone", "Royalty-free or licensed audio", "1080×1920 export, loudness checked", "One CTA in the final frame"],
    metrics: ["first-2-second retention", "average watch percentage", "saves per 1,000 views"],
    tools: ["ai-ad-copy-a-b-hook-generator", "ai-voiceover-script-pacer-teleprompter", "youtube-instagram-safe-zone-overlay-checker", "ai-auto-captions-srt-vtt-formatter", "word-character-sentence-counter", "youtube-tag-description-chapter-formatter"]
  },
  youtube: {
    label: "YouTube Growth & Long-Form Video", short: "YouTube", count: 72, hue: "#6C3CE9",
    topics: ["doctor education videos", "faceless explainer channels", "real-estate walkthroughs", "coaching lessons", "product reviews", "clinic tours", "property evaluations", "podcast clips", "training tutorials", "brand stories", "event films", "search-led health videos"],
    angles: ["Retention Scripting", "Thumbnail Systems", "Chapter-Led Discovery", "B-Roll Storytelling", "Search Intent Mapping", "Cold-Viewer Hooks", "Series Architecture", "Analytics-Led Sequels"],
    audiences: ["doctors & hospitals", "educators & coaches", "real-estate creators", "faceless channels", "local brands", "consultants"],
    outcomes: ["higher CTR", "longer sessions", "more subscribe actions", "better search visibility", "trusted authority", "a calmer upload rhythm"],
    problems: ["Viewers decide in seconds, but most intros take minutes.", "A strong video still fails if the thumbnail promise is unclear.", "Long recordings become publishable only with a retention structure."],
    steps: [
      "Write the title and thumbnail promise first. Promise one clear payoff viewers can verify inside the video.",
      "Open with the question or result, then a 5-second roadmap. Remove channel intros and sponsor reads from the cold open.",
      "Script in chapters: problem, method, proof, objection, payoff. Record B-roll for every abstract claim.",
      "Cut dead air aggressively, vary shot scale every 20–45 seconds, and keep captions on for technical terms.",
      "Add chapters, end screens and pinned resources. Link the next video where the current promise naturally continues.",
      "After publishing, compare CTR, first-30-second retention and returning viewers; fix the weakest chapter first."
    ],
    mistakes: ["Clickbait the video cannot deliver.", "One take with no visual changes.", "Titles written for insiders instead of searchers.", "No captions for medical or technical terms.", "Ignoring retention graphs after upload."],
    checklist: ["Title promise matches payoff", "Thumbnail readable at 10% size", "Hook + roadmap in 10 seconds", "Chapters added", "Captions proofread", "End screen + next-video link"],
    metrics: ["CTR", "average view duration", "returning viewers"],
    tools: ["ai-youtube-title-hook-thumbnail-text-optimizer", "video-thumbnail-frame-grabber", "video-bitrate-storage-calculator", "ai-video-prompt-b-roll-shot-list-generator", "video-timecode-frame-counter-calculator", "video-timecode-frame-counter-calculator"]
  },
  branding: {
    label: "Logo Design & Brand Identity Systems", short: "Branding", count: 62, hue: "#7C2AE8",
    topics: ["clinic logos", "café identities", "real-estate brands", "coaching institutes", "e-commerce labels", "hospital marks", "restaurant packaging", "creator wordmarks", "pharma packaging", "gym logos", "jewellery identities", "consulting brands"],
    angles: ["Strategy-First Identity", "Vector-First Craft", "Color Psychology", "Typography Systems", "Signboard-Ready Marks", "Packaging Consistency", "WhatsApp Profile Lockups", "Brand Guardian Files"],
    audiences: ["clinics & hospitals", "cafés & restaurants", "local retailers", "real-estate firms", "coaches", "startups"],
    outcomes: ["instant recognition", "print-ready files", "consistent socials", "premium shelf presence", "faster recall", "fewer redesign requests"],
    problems: ["A downloaded icon cannot survive a signboard, invoice and reel cover.", "Random fonts and gradients break trust across touchpoints.", "Without source files, every future design starts from zero."],
    steps: [
      "Start with audience, promise and three competitor references. Decide what the mark must say at 16px and at 16 feet.",
      "Sketch directions in pencil before software: symbol, monogram, wordmark and badge. Reduce each to one idea.",
      "Refine the winner as pure vector geometry. Test black, white, one-color and reversed versions before color.",
      "Build a compact palette (primary, support, neutral) with HEX/RGB/CMYK values and contrast-checked pairings.",
      "Pair one display font with one text font. Set headline/body sizes for social, print and signage.",
      "Deliver AI/SVG/PNG masters plus a one-page usage sheet: clear space, minimum size, do/don't examples."
    ],
    mistakes: ["Using a stock logo everyone has seen.", "Gradients that cannot print embroidered or stamped.", "Delivering only a JPG.", "Too many colors with no hierarchy.", "No one-color version for bills and stamps."],
    checklist: ["Works at favicon size", "One-color version included", "AI/SVG/PNG delivered", "Palette with CMYK values", "Font licenses noted", "Usage sheet included"],
    metrics: ["recognition in a 5-second test", "reprint consistency", "design revision requests"],
    tools: ["image-color-picker-wcag-contrast-checker", "color-palette-gradient-generator", "color-palette-gradient-generator", "svg-wave-blob-pattern-generator", "typography-pairing-font-scale-calculator", "mockup-frame-device-previewer"]
  },
  ai: {
    label: "AI Video, Avatars & Creative Automation", short: "AI Video", count: 72, hue: "#D41EE8",
    topics: ["doctor avatar explainers", "AI product shoots", "AI ad videos", "multilingual spokesperson clips", "faceless health videos", "AI B-roll for clinics", "AI voiceover reels", "AI festival posters", "AI product demos", "AI training videos", "AI testimonial-style ads", "AI packshots"],
    angles: ["Responsible Avatar Workflow", "Hybrid Human + AI Editing", "Prompt-to-Post Pipeline", "AI Voice Direction", "AI B-Roll Systems", "Batch Content Production", "Disclosure-First Publishing", "Human Review Loops"],
    audiences: ["hospitals & clinics", "local brands", "creators", "coaches", "e-commerce sellers", "agencies"],
    outcomes: ["faster turnaround", "lower reshoot cost", "consistent posting", "multilingual reach", "safer claims", "more usable B-roll"],
    problems: ["AI output is fastest when a human owns script, standards and final review.", "Avatars without disclosure erode trust, especially in health content.", "Generic prompts produce generic visuals that nobody remembers."],
    steps: [
      "Write the script first — hook, three beats, disclaimer where needed, CTA. AI should visualize a finished script, not invent one.",
      "Generate in batches: avatar takes, B-roll plates and product shots. Keep one visual style prompt as the project bible.",
      "Direct voice like an actor: pace, pauses and emphasis marks. Listen at 0.8× for robotic edges before editing.",
      "Edit human-first: real footage where trust matters, AI for inserts, diagrams and scale. Add captions and sources.",
      "Disclose AI/synthetic elements clearly where platforms or ethics require it. Never fabricate patient outcomes or testimonials.",
      "Archive prompts, seeds and outputs with the project so future videos stay visually consistent."
    ],
    mistakes: ["Publishing raw AI output without review.", "Fake before/after medical imagery.", "Inconsistent avatar styling between videos.", "No captions for AI voiceovers.", "Using unlicensed voices or faces."],
    checklist: ["Script approved before generation", "Disclosure added where required", "Human fact-check completed", "Captions + disclaimer present", "Prompts archived", "Rights/licenses recorded"],
    metrics: ["production hours saved", "cost per finished minute", "correction requests"],
    tools: ["ai-video-prompt-b-roll-shot-list-generator", "ai-photo-enhancer", "ai-brand-analyzer", "word-character-sentence-counter", "ai-auto-captions-srt-vtt-formatter", "ai-voiceover-script-pacer-teleprompter"]
  },
  local: {
    label: "Local Business Marketing & Neighbourhood Growth", short: "Local Marketing", count: 72, hue: "#1E78FF",
    topics: ["local clinic marketing", "café launch campaigns", "property lead reels", "school admissions content", "restaurant offers", "gym membership drives", "jewellery festival campaigns", "diagnostic centre awareness", "coaching enrolment reels", "salon launch content", "pharmacy trust content", "hotel weekend offers"],
    angles: ["Offer-Led Reels", "Google Discovery Content", "WhatsApp-First Funnels", "Festival Campaign Systems", "Review-to-Reel Repurposing", "Walk-In Friendly Content", "Retargeting Creative Sets", "Hyperlocal Storytelling"],
    audiences: ["local clinics", "cafés & restaurants", "real-estate dealers", "schools & coaching", "local retailers", "salons & gyms"],
    outcomes: ["more calls and walk-ins", "clearer offers", "better Google visibility", "repeat weekly content", "trust before purchase", "measurable enquiries"],
    problems: ["Local buyers decide fast and trust people they can recognize.", "Generic brand posts rarely mention the offer, place or next step.", "Websites without updated posts look closed even when they are open."],
    steps: [
      "Name one audience, one offer and one action. “Book a consultation this week” beats “high-quality service since 2010.”",
      "Film where customers already are: entrance, counter, treatment room, table, site office. Real places build local trust.",
      "Publish the same core message as a reel, a Google post and a WhatsApp status. Consistency creates recognition.",
      "Show proof ethically: team, process, before-care routines and frequently asked questions — never invented results.",
      "Caption in the language your customers actually use at home — bilingual captions where the market expects them. Local language is a targeting feature, not a compromise.",
      "Track calls, directions and WhatsApp taps weekly. Repeat the creative that produced enquiries, not just likes."
    ],
    mistakes: ["Posting offers without date, place or CTA.", "Stock photos that locals cannot recognize.", "No Google Business Profile updates.", "English-only copy for a multilingual neighbourhood.", "Boosting a weak creative because it is cheap."],
    checklist: ["Offer + date + place clear", "Real location filmed", "WhatsApp/call tap tested", "Google post published", "Captions in customer language", "Enquiries tracked"],
    metrics: ["calls + directions", "WhatsApp taps", "walk-ins from content"],
    tools: ["whatsapp-direct-link-message-generator", "fancy-unicode-font-bio-styler", "on-page-seo-html-auditor", "printable-weekly-content-planner-generator", "ai-ad-copy-a-b-hook-generator", "ai-caption-hashtag-generator"]
  },
  design: {
    label: "Graphic Design, Print & Social Media Creatives", short: "Design", count: 62, hue: "#6C3CE9",
    topics: ["festival posters", "menu design", "brochures", "business cards", "packaging labels", "ad creatives", "carousels", "event flex banners", "invoice identities", "social grids", "offer posters", "catalogue layouts"],
    angles: ["Hierarchy-First Layout", "Print-Ready Files", "Grid Systems", "Offer Poster Psychology", "Carousel Storytelling", "Brand-Consistent Socials", "Type-Led Design", "Color-Safe Printing"],
    audiences: ["cafés & restaurants", "retailers", "clinics", "real-estate brands", "coaching institutes", "e-commerce sellers"],
    outcomes: ["sharper print output", "faster approvals", "consistent feeds", "clearer offers", "premium perceived value", "fewer reprints"],
    problems: ["Beautiful files fail when margins, bleed or fonts are wrong.", "Social posts lose impact when every element shouts at once.", "Print and screen need different color thinking."],
    steps: [
      "Decide the one message and action first. Everything else — image, type, color — supports that hierarchy.",
      "Set the grid before decorating: margins, columns and baseline. Strong layout makes even simple art look premium.",
      "For print, work in CMYK with 3mm bleed, 300 DPI and outlined fonts. Keep vital text inside the safe margin.",
      "For socials, design at final pixel size, keep text large, and leave platform UI zones empty.",
      "Limit the palette and typefaces. Consistency across six posts teaches the audience to recognize you instantly.",
      "Proof on a real phone and a printed sample when possible. Screens lie; paper and feeds do not."
    ],
    mistakes: ["Delivering RGB files for offset printing.", "Text touching the trim edge.", "Low-resolution logos stretched to banner size.", "Five fonts and eight colors in one poster.", "No print-ready PDF with bleed."],
    checklist: ["CMYK + bleed for print", "300 DPI images", "Fonts outlined/embedded", "Hierarchy reads in 3 seconds", "Safe zones respected", "Proof checked at final size"],
    metrics: ["approval rounds", "reprint errors", "offer response rate"],
    tools: ["youtube-instagram-safe-zone-overlay-checker", "image-compressor", "image-filter-color-grading-studio", "mockup-frame-device-previewer", "glassmorphism-css-box-shadow-generator", "glassmorphism-css-box-shadow-generator"]
  },
  seo: {
    label: "Technical SEO, Website Speed & Digital Growth", short: "SEO", count: 48, hue: "#7C2AE8",
    topics: ["service-page SEO", "clinic websites", "video pages", "blog hubs", "local landing pages", "image optimization", "schema markup", "Core Web Vitals", "sitemap hygiene", "internal linking", "content clusters", "lead tracking"],
    angles: ["Search-Intent Mapping", "Schema-First Visibility", "Speed Budgeting", "Content Cluster Systems", "Canonical Hygiene", "Conversion Tracking", "Faceted URL Control", "Technical Audit Sprints"],
    audiences: ["clinics & hospitals", "local service businesses", "creators", "e-commerce stores", "agencies", "portfolio sites"],
    outcomes: ["clean indexing", "faster pages", "richer results", "trackable leads", " fewer duplicate pages", "durable rankings"],
    problems: ["Search engines reward clarity: one page, one intent, correct schema.", "Heavy hero video and uncompressed images quietly kill conversions.", "Duplicate URLs split authority and confuse reporting."],
    steps: [
      "Map one primary intent per URL. Title, H1, hero copy and schema must all describe the same promise.",
      "Fix crawl basics first: canonical tags, robots rules, XML sitemap, status codes and internal links to important pages.",
      "Add valid JSON-LD: ProfessionalService/LocalBusiness, FAQPage, BlogPosting and VideoObject where applicable.",
      "Budget performance: compress media, lazy-load below-fold assets, preload only the hero font/video poster.",
      "Instrument conversion events: WhatsApp clicks, calls, form starts and submissions. Ranking without measurement is guessing.",
      "Ship in sprints: audit, fix the highest-impact cluster, submit sitemap, then measure impressions and actions."
    ],
    mistakes: ["Multiple H1s and competing intents per page.", "Schema that contradicts visible content.", "Autoplaying hero video on mobile data.", "Thin doorway pages for every keyword.", "No canonical on filtered/search pages."],
    checklist: ["Canonical self-referencing", "Valid JSON-LD", "Sitemap submitted", "Hero media compressed", "Events tracked", "Internal links intentional"],
    metrics: ["indexed pages", "impressions → clicks", "conversion events"],
    tools: ["on-page-seo-html-auditor", "meta-tag-open-graph-generator", "localbusiness-faq-schema-json-ld-generator", "keyword-density-readability-analyzer", "robots-txt-generator", "url-slug-cloudflare-redirects-generator"]
  },
  freelance: {
    label: "Freelancing, Client Briefs & Creative Pricing", short: "Freelancing", count: 40, hue: "#D41EE8",
    topics: ["video editing pricing", "logo project quotes", "monthly reel retainers", "client onboarding", "revision systems", "international clients", "remote delivery workflows", "rate cards", "scope documents", "payment milestones", "case-study writing", "proofing and approvals"],
    angles: ["Value-Based Quoting", "Scope-First Agreements", "Retainer Design", "Revision Boundary Systems", "Async Client Collaboration", "Proofing Workflows", "Milestone Cashflow", "Portfolio Proof"],
    audiences: ["freelance editors", "design studios", "solo creators", "small agencies", "remote specialists"],
    outcomes: ["clearer quotes", "fewer unpaid revisions", "predictable cashflow", "calmer delivery days", "stronger referrals", "professional handoffs"],
    problems: ["Most pricing stress comes from vague scope, not from the market.", "Unlimited revisions quietly convert fixed quotes into losses.", "International work needs timezone systems, not late-night heroics."],
    steps: [
      "Quote from deliverables, rounds and timeline — never from “one small video.” Put numbers in writing before work starts.",
      "Use a short brief: goal, audience, assets, examples, deadline, decision-maker. Missing answers become delays later.",
      "Include revision rounds and what counts as a new direction. Consolidate feedback into one list per round.",
      "Share files by link with naming discipline: Client_Campaign_Ratio_Date_Version. Everyone finds the current cut instantly.",
      "Collect an advance or milestone payment for larger work. Clear payment terms protect both sides.",
      "Close every project with a manifest, sources/licenses note and one measurable result for your portfolio."
    ],
    mistakes: ["Starting before scope and price are agreed.", "Accepting feedback across five chats and calls.", "No advance on large projects.", "Sending finals without a file manifest.", "Discounting before defining deliverables."],
    checklist: ["Written quote approved", "Advance/milestone agreed", "Revision rounds defined", "File naming followed", "Delivery manifest sent", "Testimonial requested"],
    metrics: ["quote-to-close rate", "hours per project", "late delivery count"],
    tools: ["freelance-hourly-project-rate-calculator", "gst-tax-invoice-bill-generator", "audio-video-production-rate-estimator", "ai-client-brief-scope-generator", "nda-freelance-contract-clause-generator", "professional-quotation-estimate-maker", "ai-client-brief-scope-generator"]
  },
  videoediting: {
    label: "Video Editing Mastery — Premiere, DaVinci, CapCut & Shorts", short: "Video Editing", count: 500, hue: "#FF5A3D",
    topics: [
      "Premiere Pro editing workflow","DaVinci Resolve color grading","CapCut Reels editing","YouTube video editing","short-form video editing","podcast video editing","wedding video editing","travel vlog editing","gaming montage editing","real estate video editing","product video editing","talking head editing","documentary editing","music video editing","Instagram Reels editing","YouTube Shorts editing","TikTok video editing","corporate video editing","course video editing","faceless YouTube editing",
      "video transitions","J-cuts and L-cuts","color correction basics","color grading LUTs","audio cleanup for video","background music mixing","subtitle and caption editing","green screen editing","speed ramping","slow motion editing","multicam editing","vertical video repurposing","thumbnail-friendly video hooks","storytelling in edits","B-roll editing","jump cut editing","text animation for videos","motion graphics for editors","video export settings","4K video editing",
      "mobile video editing","laptop video editing setup","video editing for beginners","freelance video editing","video editing portfolio","client video revisions","wedding highlight reels","event aftermovie editing","fitness video editing","food video editing","fashion reel editing","beauty video editing","educational video editing","news style editing","testimonial video editing","ad creative editing","UGC video editing","before after edit breakdowns","cinematic video editing","viral video editing"
    ],
    angles: ["Beginner-to-Pro Workflow","Retention-First Editing","Color & Mood Craft","Audio-First Polish","Speed & Shortcut System","Client-Ready Delivery","Mobile-to-Desktop Pipeline","Story Structure","Hook & Pacing","Export & Quality Control","Trend-Aware Editing","Portfolio-Building Practice"],
    audiences: ["beginner editors","YouTube creators","Reels creators","freelance video editors","wedding filmmakers","coaches and educators","small businesses","social media managers","podcasters","D2C brands"],
    outcomes: ["faster edits","cleaner audio","higher retention","better color consistency","professional exports","more client approvals","stronger portfolios","more views and watch time"],
    problems: ["Most edits feel slow because the workflow has no structure.","Great footage gets ignored when the hook and pacing are weak.","Bad audio and messy exports make good videos look amateur."],
    steps: [
      "Define the viewer and the one outcome before opening the timeline. Label footage, sync audio, and build a rough cut that tells the story without effects.",
      "Tighten pacing: remove pauses, use J/L cuts for natural flow, and place pattern interrupts every few seconds for short-form or every 20–45 seconds for long-form.",
      "Fix audio first (noise, levels, music ducking), then color correct for consistency and color grade for mood. Captions and on-screen text come after the story is locked.",
      "Add motion, transitions and graphics only where they clarify meaning. Keep branding, fonts and safe zones consistent across the whole video.",
      "Export with the right codec, bitrate and aspect ratio for the platform. Watch the final file on a phone before publishing or sending to a client.",
      "Review retention and feedback, then save presets/templates for hooks, captions, color and exports so the next edit is faster."
    ],
    mistakes: ["Adding effects before the story works.","Ignoring audio quality.","Overusing transitions and presets.","Exporting with wrong aspect ratio or bitrate.","Editing without a clear hook or CTA."],
    checklist: ["Story locked before effects","Audio leveled and clean","Color consistent across shots","Captions readable and safe-zone checked","Correct aspect ratio/export settings","Final watched on phone"],
    metrics: ["average watch time","audience retention","export error rate","edit turnaround time"],
    tools: ["video-timecode-frame-counter-calculator","video-timecode-frame-counter-calculator","video-bitrate-storage-calculator","ai-auto-captions-srt-vtt-formatter","word-character-sentence-counter","youtube-tag-description-chapter-formatter","video-thumbnail-frame-grabber","ai-video-prompt-b-roll-shot-list-generator"]
  },
  hiring: {
    label: "Hiring Creative Pros — Video Editors, Designers & Services", short: "Hiring", count: 100, hue: "#00A67D",
    topics: [
      "freelance video editor","YouTube video editing services","Instagram Reels editor","graphic designer for businesses","logo designer","video editing service",
      "hire a video editor","YouTube editor for creators","Reels editor for brands","short-form video editor","podcast video editor","wedding video editor",
      "ecommerce video editing service","real estate video editing service","ads video editing service","UGC video editing service","corporate video editing service",
      "brand identity designer","social media graphic designer","packaging designer for small business","ad creative designer","thumbnail designer for YouTube",
      "local graphic designer near me","remote graphic designer","affordable logo designer for startups","business logo redesign","custom logo design service",
      "video editing agency vs freelancer","monthly video editing retainer","video editor for coaches","video editor for clinics","video editor for D2C brands"
    ],
    angles: ["Buyer’s Guide","Pricing & Packages","Hiring Checklist","Portfolio Evaluation","Scope & Briefing","ROI-Focused Selection","Red Flags to Avoid","Agency vs Freelancer","Turnaround & Workflow","Quality Benchmarks"],
    audiences: ["small businesses","startups","YouTube creators","D2C brands","clinics and doctors","real estate teams","coaches and consultants","marketing managers","founders","ecommerce sellers"],
    outcomes: ["better hires","faster turnaround","fewer revisions","clearer pricing","higher conversion creatives","consistent brand quality","measurable ROI","less production stress"],
    problems: ["Most buyers search for 'video editor' but mix tool intent with hiring intent, which makes choosing a service confusing.","Cheap editing often costs more after missed deadlines, weak hooks and endless revisions.","Without a clear brief, even a good editor or designer delivers the wrong outcome."],
    steps: [
      "Define the job before you hire: platform, format, volume, style references, deadline and the business outcome (leads, sales, watch time, trust).",
      "Review proof, not promises: ask for niche-relevant samples, raw-to-final examples, and how they handle hooks, captions, color and sound.",
      "Set scope in writing: deliverables, aspect ratios, revision rounds, turnaround, source files, and who owns the final assets.",
      "Start with a paid test project (one reel/video or one design) to validate communication, quality and speed before a retainer.",
      "Use a simple feedback loop: one consolidated comment list, clear timestamps, and approval milestones to avoid revision chaos.",
      "Track results after delivery (CTR, retention, leads, CPA, brand consistency) and keep the specialist who moves the metric that matters."
    ],
    mistakes: ["Hiring on price alone.","No test project before a monthly retainer.","Vague briefs like 'make it viral'.","No revision or usage-rights terms.","Judging only views instead of business outcomes."],
    checklist: ["Clear brief and references","Niche-relevant portfolio checked","Test project completed","Scope, timeline and revisions written","File formats and ownership confirmed","Success metric agreed"],
    metrics: ["cost per deliverable","turnaround time","revision count","CTR/retention or lead rate"],
    tools: ["freelance-hourly-project-rate-calculator","ai-client-brief-scope-generator","nda-freelance-contract-clause-generator","ai-client-brief-scope-generator","audio-video-production-rate-estimator","professional-quotation-estimate-maker"]
  }
};

const TITLE_FORMATS = [
  (a) => `${a.angle} for ${a.audience}: Master ${a.topic}`,
  (a) => `${capitalize(a.topic)} — The ${a.formatLabel} for ${a.audience}`,
  (a) => `How ${a.audience} Can Use ${a.angle} to Improve ${capitalize(a.topic)}`,
  (a) => `${a.angle}: A Practical Guide to ${capitalize(a.topic)} for ${a.audience}`,
  (a) => `Avoid These ${capitalize(a.topic)} Mistakes: ${a.angle} for ${a.audience}`,
  (a) => `${capitalize(a.topic)} Metrics: ${a.angle} for ${a.audience}`,
  (a) => `${capitalize(a.topic)}: ${a.angle} System for ${a.audience}`,
  (a) => `${capitalize(a.topic)} — ${a.outcome} with ${a.angle}`
];
function capitalize(s) { return s ? s[0].toUpperCase() + s.slice(1) : s; }
function lowerFirst(s) { return s ? s[0].toLowerCase() + s.slice(1) : s; }

/* Strict vertical guard: never mix two unrelated business verticals (e.g., clinic + restaurant) in one article. */
const BLOG_VERTICALS = [
  ["clinic", /\b(clinic|clinics|hospital|hospitals|doctor|doctors|medical|health|healthcare|dental|diagnostic|diagnostics|pharmacy|pharma)\b/i],
  ["food", /\b(cafe|cafes|café|cafés|coffee|bakery|restaurant|restaurants|food|menu|kitchen|dining)\b/i],
  ["realestate", /\b(real[- ]?estate|property|properties|walkthrough|walkthroughs|villa|builder|apartment)\b/i],
  ["edu", /\b(coach|coaches|coaching|institute|institutes|school|schools|tuition|academy|course|edtech|educator|educators)\b/i],
  ["ecom", /\b(e-?commerce|ecommerce|d2c|products?|packaging|skincare|ugc|unboxing)\b/i],
  ["fitness", /\b(fitness|gym|gyms|workout|wellness|athlete)\b/i],
  ["salon", /\b(salon|salons|spa|jewel|jewellery|wedding|fashion|beauty|hotel|hotels|boutique)\b/i],
  ["media", /\b(gaming|podcast|podcasters|music|travel|vlog|news|aftermovie)\b/i]
];
const BLOG_VERTICAL_AUDIENCE = {
  clinic: "clinics & hospitals",
  food: "cafés & restaurants",
  realestate: "real-estate teams",
  edu: "coaches & institutes",
  ecom: "D2C & e-commerce brands",
  fitness: "gyms & fitness studios",
  salon: "salons, jewellery & hospitality brands",
  media: "creators & media channels"
};
function verticalsOf(text) {
  const s = String(text || "");
  return BLOG_VERTICALS.filter(([, re]) => re.test(s)).map(([k]) => k);
}
function pickAudienceForTopic(cat, topic, n, salt) {
  const tvs = verticalsOf(topic);
  const rawIdx = (n * 7 + Math.floor(n / cat.topics.length) + salt) % cat.audiences.length;
  const candidate = cat.audiences[rawIdx];
  if (!tvs.length) return candidate;
  const cvs = verticalsOf(candidate);
  if (tvs.some((tv) => cvs.includes(tv))) return candidate;
  const matching = cat.audiences.filter((a) => {
    const avs = verticalsOf(a);
    return tvs.some((tv) => avs.includes(tv));
  });
  if (matching.length) return matching[(n + salt) % matching.length];
  return BLOG_VERTICAL_AUDIENCE[tvs[0]] || candidate;
}

function buildArticles() {
  const articles = []; const seenTitles = new Set(); const seenIds = new Set();
  let globalIndex = 0;
  const baseDate = new Date("2026-12-07T00:00:00");
  Object.entries(BLOG_CATEGORIES).forEach(([catId, cat]) => {
    const uniqueTools = [...new Set(cat.tools)];
    for (let n = 0; n < cat.count; n++) {
      let salt = 0, title = "", vars = null, id = "";
      while (true) {
        const topic = cat.topics[(n + salt) % cat.topics.length];
        const angle = cat.angles[Math.floor(n / cat.topics.length + salt) % cat.angles.length];
        const audience = pickAudienceForTopic(cat, topic, n, salt);
        const outcome = cat.outcomes[(Math.floor(n / 3) + salt * 3 + n) % cat.outcomes.length];
        const metric = cat.metrics[(n + salt) % cat.metrics.length];
        const problem = cat.problems[(n + salt) % cat.problems.length];
        const formatIndex = (n + salt) % TITLE_FORMATS.length;
        const formatLabel = ["Playbook", "Checklist", "Workflow", "Guide", "Mistake Audit", "Metrics Review", "System", "Outcome Plan"][formatIndex];
        vars = { topic, angle, audience, outcome, metric, problem, formatLabel };
        title = TITLE_FORMATS[formatIndex](vars);
        id = slugify(`${catId}-${title}`);
        if (!seenTitles.has(title) && !seenIds.has(id)) break;
        salt++;
        if (salt > 120) { title = `${title} — ${formatLabel} ${n + 1}`; id = slugify(`${catId}-${title}-${n}`); break; }
      }
      seenTitles.add(title); seenIds.add(id);
      const steps = [0, 1, 2, 3, 4, 5].map((i) => fill(cat.steps[(n + i) % cat.steps.length], vars));
      const mistakes = [0, 1, 2].map((i) => fill(cat.mistakes[(n + i) % cat.mistakes.length], vars));
      const checklist = [0, 1, 2, 3, 4, 5].map((i) => cat.checklist[(n + i) % cat.checklist.length]);
      const excerpt = `${capitalize(vars.topic)} for ${vars.audience}: a practical ${vars.formatLabel.toLowerCase()} on ${vars.angle.toLowerCase()}, built around ${vars.metric} with a copy-ready checklist for ${vars.outcome}.`;
      const date = new Date(baseDate); date.setDate(date.getDate() - Math.floor(globalIndex / 2));
      const toolIds = [uniqueTools[n % uniqueTools.length], uniqueTools[(n + 2) % uniqueTools.length], uniqueTools[(n + 4) % uniqueTools.length]];
      articles.push({
        id,
        title,
        excerpt,
        category: catId,
        categoryLabel: cat.label,
        short: cat.short,
        tags: [cat.short, vars.audience.split(" ")[0], vars.angle.split(" ")[0], vars.formatLabel],
        audience: vars.audience,
        angle: vars.angle,
        topic: vars.topic,
        outcome: vars.outcome,
        metric: vars.metric,
        format: vars.formatLabel,
        date: date.toISOString().slice(0, 10),
        readMins: 4 + (globalIndex % 4),
        tools: toolIds,
        takeaways: [
          `Lead with ${vars.angle.toLowerCase()} so every ${vars.topic} piece earns immediate trust`,
          `Track ${vars.metric} every cycle and fix one weak step at a time`,
          `Keep ${vars.topic} focused on ${vars.outcome} rather than vanity metrics`,
          `Ship this ${vars.formatLabel.toLowerCase()} this week and review results after seven days`
        ],
        sections: [
          { heading: `Why ${vars.topic} matters now`, body: `${vars.problem} For ${vars.audience}, the goal is straightforward: ${vars.outcome}. The framework below focuses on ${vars.angle.toLowerCase()} so your team can apply it this week.` },
          { heading: `The ${vars.angle} playbook`, body: `${steps[0]} ${steps[1]} ${steps[2]}` },
          { heading: "Mistakes that stall progress", body: `${fill(mistakes[0], vars)} ${fill(mistakes[1], vars)} ${fill(mistakes[2], vars)}` },
          { heading: `Measure ${vars.metric}, then improve`, body: `${steps[3]} ${steps[4]} Review ${vars.metric} after the first cycle, then ${lowerFirst(steps[5])}` }
        ],
        checklist
      });
      globalIndex++;
    }
  });
  return articles;
}

const NCW_BLOG_ARTICLES = buildArticles();
window.NCW_BLOG_ARTICLES = NCW_BLOG_ARTICLES;

/* --------------------------------------------------------------------------
   9,000 additional articles (generated by scripts/generate-articles.py) live
   in a compact index plus 20-article bodies chunks. The index is fetched
   after first paint / on interaction; a full body is fetched only when its
   reader opens. This keeps the blog's first paint light while every URL is
   crawlable.
   -------------------------------------------------------------------------- */
const EXTRA = { index: [], byId: new Map(), loaded: false, loading: null, full: new Map(), pendingDeepLink: null };
function allArticles() { return EXTRA.loaded ? NCW_BLOG_ARTICLES.concat(EXTRA.index) : NCW_BLOG_ARTICLES.slice(); }
function findById(id) {
  const sId = String(id || "");
  const built = NCW_BLOG_ARTICLES.find((a) => a.id === sId || slugify(a.title) === slugify(sId));
  if (built) return built;
  const extra = EXTRA.byId.get(sId);
  if (extra) return extra;
  // Fallback for legacy built-in deep links whose audience segment shifted after audience-rotation fix
  const stripLegacyAudience = (s) => s.replace(/-for-(?:doctors-clinics|clinics-hospitals|doctors-hospitals|hospitals-clinics|clinics-in-hisar|cafes-restaurants|small-businesses|founders)(?=-|$)/g, "");
  const norm = stripLegacyAudience(sId);
  if (norm && norm !== sId) {
    const catPrefix = sId.split("-")[0];
    const byNorm = NCW_BLOG_ARTICLES.find((a) => a.category === catPrefix && stripLegacyAudience(a.id) === norm)
      || NCW_BLOG_ARTICLES.find((a) => a.category === catPrefix && norm.includes(slugify(a.topic)));
    if (byNorm) return byNorm;
  }
  return null;
}
async function loadExtraIndex() {
  if (EXTRA.loading) return EXTRA.loading;
  EXTRA.loading = (async () => {
    try {
      const res = await fetch(`/data/articles/index.json?v=${ARTICLE_DATA_VERSION}`, { credentials: "same-origin" });
      if (!res.ok) return;
      const rows = await res.json();
      EXTRA.index = rows.map((r) => ({
        id: r.id, title: r.t, category: r.c, short: r.s, date: r.d, readMins: r.r,
        excerpt: r.x, images: [r.i], tags: r.k, chunk: r.b, lazy: true,
        format: r.f, angle: r.g, audience: r.u,
        categoryLabel: (BLOG_CATEGORIES[r.c] || {}).label || r.c
      }));
      EXTRA.index.forEach((a) => EXTRA.byId.set(a.id, a));
      EXTRA.loaded = true;
      renderBlogFilters(); renderBlogGrid();
      if (EXTRA.pendingDeepLink) { const id = EXTRA.pendingDeepLink; EXTRA.pendingDeepLink = null; openArticle(id); }
    } catch (e) { /* the original 1,100 articles remain fully usable */ }
  })();
  return EXTRA.loading;
}
async function hydrateArticle(article) {
  if (!article.lazy || article.sections) return article;
  if (EXTRA.full.has(article.id)) return EXTRA.full.get(article.id);
  if (EXTRA.loadingFull && EXTRA.loadingFull.has(article.id)) return EXTRA.loadingFull.get(article.id);
  EXTRA.loadingFull = EXTRA.loadingFull || new Map();
  const job = (async () => {
    const res = await fetch(`/data/articles/bodies/chunk-${String(article.chunk).padStart(3, "0")}.json?v=${ARTICLE_DATA_VERSION}`, { credentials: "same-origin" });
    if (!res.ok) return article;
    const rows = await res.json();
    const full = rows.find((a) => a.id === article.id);
    if (full) {
      Object.assign(article, full, { lazy: false });
      EXTRA.full.set(article.id, article);
    }
    return article;
  })().finally(() => EXTRA.loadingFull.delete(article.id));
  EXTRA.loadingFull.set(article.id, job);
  return job;
}

/* PHOTO_LIBRARY_START — generated by scripts/build-photo-library.mjs from media/photos/credits.json */
const PHOTO_LIBRARY = {
  "brand-design": [
    "/media/photos/brand-design/brand-design-01.webp",
    "/media/photos/brand-design/brand-design-02.webp",
    "/media/photos/brand-design/brand-design-03.webp",
    "/media/photos/brand-design/brand-design-04.webp",
    "/media/photos/brand-design/brand-design-05.webp",
    "/media/photos/brand-design/brand-design-06.webp",
    "/media/photos/brand-design/brand-design-07.webp",
    "/media/photos/brand-design/brand-design-08.webp",
    "/media/photos/brand-design/brand-design-09.webp",
    "/media/photos/brand-design/brand-design-10.webp",
    "/media/photos/brand-design/brand-design-12.webp"
  ],
  "packaging": [
    "/media/photos/packaging/packaging-01.webp",
    "/media/photos/packaging/packaging-06.webp",
    "/media/photos/packaging/packaging-10.webp",
    "/media/photos/packaging/packaging-12.webp",
    "/media/photos/packaging/packaging-14.webp",
    "/media/photos/packaging/packaging-15.webp",
    "/media/photos/packaging/packaging-17.webp",
    "/media/photos/packaging/packaging-19.webp",
    "/media/photos/packaging/packaging-20.webp",
    "/media/photos/packaging/packaging-21.webp"
  ],
  "typography": [
    "/media/photos/typography/typography-02.webp",
    "/media/photos/typography/typography-03.webp",
    "/media/photos/typography/typography-04.webp",
    "/media/photos/typography/typography-08.webp",
    "/media/photos/typography/typography-09.webp",
    "/media/photos/typography/typography-10.webp",
    "/media/photos/typography/typography-11.webp",
    "/media/photos/typography/typography-12.webp",
    "/media/photos/typography/typography-13.webp",
    "/media/photos/typography/typography-14.webp"
  ],
  "studio": [
    "/media/photos/studio/studio-01.webp",
    "/media/photos/studio/studio-02.webp",
    "/media/photos/studio/studio-03.webp",
    "/media/photos/studio/studio-04.webp",
    "/media/photos/studio/studio-05.webp",
    "/media/photos/studio/studio-06.webp",
    "/media/photos/studio/studio-07.webp",
    "/media/photos/studio/studio-08.webp",
    "/media/photos/studio/studio-09.webp",
    "/media/photos/studio/studio-10.webp"
  ],
  "video-production": [
    "/media/photos/video-production/video-production-01.webp",
    "/media/photos/video-production/video-production-02.webp",
    "/media/photos/video-production/video-production-04.webp",
    "/media/photos/video-production/video-production-05.webp",
    "/media/photos/video-production/video-production-07.webp",
    "/media/photos/video-production/video-production-08.webp",
    "/media/photos/video-production/video-production-09.webp",
    "/media/photos/video-production/video-production-10.webp",
    "/media/photos/video-production/video-production-11.webp",
    "/media/photos/video-production/video-production-12.webp",
    "/media/photos/video-production/video-production-13.webp",
    "/media/photos/video-production/video-production-14.webp",
    "/media/photos/video-production/video-production-16.webp"
  ],
  "creator": [
    "/media/photos/creator/creator-01.webp",
    "/media/photos/creator/creator-02.webp",
    "/media/photos/creator/creator-03.webp",
    "/media/photos/creator/creator-04.webp",
    "/media/photos/creator/creator-05.webp",
    "/media/photos/creator/creator-06.webp",
    "/media/photos/creator/creator-07.webp",
    "/media/photos/creator/creator-08.webp",
    "/media/photos/creator/creator-09.webp",
    "/media/photos/creator/creator-10.webp",
    "/media/photos/creator/creator-11.webp",
    "/media/photos/creator/creator-12.webp"
  ],
  "seo": [
    "/media/photos/seo/seo-01.webp",
    "/media/photos/seo/seo-02.webp",
    "/media/photos/seo/seo-03.webp",
    "/media/photos/seo/seo-04.webp",
    "/media/photos/seo/seo-05.webp",
    "/media/photos/seo/seo-06.webp",
    "/media/photos/seo/seo-07.webp",
    "/media/photos/seo/seo-08.webp",
    "/media/photos/seo/seo-09.webp",
    "/media/photos/seo/seo-10.webp"
  ],
  "freelance": [
    "/media/photos/freelance/freelance-01.webp",
    "/media/photos/freelance/freelance-02.webp",
    "/media/photos/freelance/freelance-03.webp",
    "/media/photos/freelance/freelance-04.webp",
    "/media/photos/freelance/freelance-05.webp",
    "/media/photos/freelance/freelance-06.webp",
    "/media/photos/freelance/freelance-07.webp",
    "/media/photos/freelance/freelance-08.webp",
    "/media/photos/freelance/freelance-09.webp",
    "/media/photos/freelance/freelance-10.webp"
  ],
  "hiring": [
    "/media/photos/hiring/hiring-02.webp",
    "/media/photos/hiring/hiring-03.webp",
    "/media/photos/hiring/hiring-07.webp",
    "/media/photos/hiring/hiring-08.webp",
    "/media/photos/hiring/hiring-09.webp",
    "/media/photos/hiring/hiring-10.webp",
    "/media/photos/hiring/hiring-12.webp",
    "/media/photos/hiring/hiring-13.webp"
  ],
  "cafe": [
    "/media/photos/cafe/cafe-01.webp",
    "/media/photos/cafe/cafe-02.webp",
    "/media/photos/cafe/cafe-03.webp",
    "/media/photos/cafe/cafe-04.webp",
    "/media/photos/cafe/cafe-05.webp",
    "/media/photos/cafe/cafe-06.webp",
    "/media/photos/cafe/cafe-07.webp",
    "/media/photos/cafe/cafe-08.webp",
    "/media/photos/cafe/cafe-09.webp",
    "/media/photos/cafe/cafe-10.webp",
    "/media/photos/cafe/cafe-11.webp",
    "/media/photos/cafe/cafe-12.webp"
  ],
  "restaurant": [
    "/media/photos/restaurant/restaurant-01.webp",
    "/media/photos/restaurant/restaurant-02.webp",
    "/media/photos/restaurant/restaurant-03.webp",
    "/media/photos/restaurant/restaurant-04.webp",
    "/media/photos/restaurant/restaurant-05.webp",
    "/media/photos/restaurant/restaurant-07.webp",
    "/media/photos/restaurant/restaurant-09.webp",
    "/media/photos/restaurant/restaurant-11.webp",
    "/media/photos/restaurant/restaurant-12.webp",
    "/media/photos/restaurant/restaurant-13.webp"
  ],
  "clinic": [
    "/media/photos/clinic/clinic-01.webp",
    "/media/photos/clinic/clinic-02.webp",
    "/media/photos/clinic/clinic-03.webp",
    "/media/photos/clinic/clinic-06.webp",
    "/media/photos/clinic/clinic-07.webp",
    "/media/photos/clinic/clinic-08.webp",
    "/media/photos/clinic/clinic-09.webp",
    "/media/photos/clinic/clinic-10.webp",
    "/media/photos/clinic/clinic-11.webp"
  ],
  "salon": [
    "/media/photos/salon/salon-01.webp",
    "/media/photos/salon/salon-02.webp",
    "/media/photos/salon/salon-03.webp",
    "/media/photos/salon/salon-04.webp",
    "/media/photos/salon/salon-05.webp",
    "/media/photos/salon/salon-06.webp",
    "/media/photos/salon/salon-08.webp",
    "/media/photos/salon/salon-09.webp",
    "/media/photos/salon/salon-10.webp"
  ],
  "fitness": [
    "/media/photos/fitness/fitness-01.webp",
    "/media/photos/fitness/fitness-05.webp",
    "/media/photos/fitness/fitness-06.webp",
    "/media/photos/fitness/fitness-07.webp",
    "/media/photos/fitness/fitness-08.webp",
    "/media/photos/fitness/fitness-10.webp",
    "/media/photos/fitness/fitness-12.webp",
    "/media/photos/fitness/fitness-13.webp",
    "/media/photos/fitness/fitness-14.webp",
    "/media/photos/fitness/fitness-15.webp"
  ],
  "realestate": [
    "/media/photos/realestate/realestate-01.webp",
    "/media/photos/realestate/realestate-02.webp",
    "/media/photos/realestate/realestate-03.webp",
    "/media/photos/realestate/realestate-04.webp",
    "/media/photos/realestate/realestate-06.webp",
    "/media/photos/realestate/realestate-07.webp",
    "/media/photos/realestate/realestate-09.webp",
    "/media/photos/realestate/realestate-10.webp",
    "/media/photos/realestate/realestate-11.webp",
    "/media/photos/realestate/realestate-12.webp"
  ],
  "retail": [
    "/media/photos/retail/retail-01.webp",
    "/media/photos/retail/retail-02.webp",
    "/media/photos/retail/retail-04.webp",
    "/media/photos/retail/retail-05.webp",
    "/media/photos/retail/retail-06.webp",
    "/media/photos/retail/retail-07.webp",
    "/media/photos/retail/retail-08.webp",
    "/media/photos/retail/retail-09.webp",
    "/media/photos/retail/retail-11.webp",
    "/media/photos/retail/retail-12.webp",
    "/media/photos/retail/retail-13.webp",
    "/media/photos/retail/retail-14.webp"
  ],
  "laundry": [
    "/media/photos/laundry/laundry-01.webp",
    "/media/photos/laundry/laundry-02.webp",
    "/media/photos/laundry/laundry-03.webp",
    "/media/photos/laundry/laundry-04.webp",
    "/media/photos/laundry/laundry-05.webp",
    "/media/photos/laundry/laundry-07.webp",
    "/media/photos/laundry/laundry-08.webp",
    "/media/photos/laundry/laundry-09.webp",
    "/media/photos/laundry/laundry-10.webp"
  ],
  "education": [
    "/media/photos/education/education-02.webp",
    "/media/photos/education/education-03.webp",
    "/media/photos/education/education-05.webp",
    "/media/photos/education/education-06.webp",
    "/media/photos/education/education-08.webp",
    "/media/photos/education/education-09.webp",
    "/media/photos/education/education-10.webp",
    "/media/photos/education/education-13.webp"
  ],
  "ai": [
    "/media/photos/ai/ai-03.webp",
    "/media/photos/ai/ai-04.webp",
    "/media/photos/ai/ai-05.webp",
    "/media/photos/ai/ai-08.webp",
    "/media/photos/ai/ai-10.webp",
    "/media/photos/ai/ai-11.webp",
    "/media/photos/ai/ai-12.webp",
    "/media/photos/ai/ai-13.webp",
    "/media/photos/ai/ai-14.webp",
    "/media/photos/ai/ai-15.webp"
  ]
};
/* PHOTO_LIBRARY_END */

/* ---------- Editorial photography pools (verified local /media assets) ---------- */
/* Photography pools, one curated set per category.
   Two rules govern these lists:
   1. Every frame has to be plausible for the category — a "restaurant reels"
      guide used to open on a mountain landscape because the old code picked by
      global article index, which ignored the category pool entirely.
   2. `reels` is exactly 12 long and ordered to match `BLOG_CATEGORIES.reels.topics`
      (see buildArticles: topic = topics[(n + salt) % len], salt 0 on the first
      pass), so article n of the reels category always lands on the photo that
      matches its topic. scripts/audit.mjs also requires >=10 distinct photos
      across the first 12 reels covers. */
const BLOG_PHOTOS = {
  reels: ["/media/cw_reels.webp", "/media/pf-social-media.webp", "/media/blog/video-editing-suite.webp", "/media/cw_grading.webp", "/media/cw_hero.webp", "/media/pf-video-editing.webp"],
  youtube: ["/media/blog/video-editing-suite.webp", "/media/cw_grading.webp", "/media/pf-video-editing.webp", "/media/cw_hero.webp", "/media/blog/coaching-education.webp", "/media/cw_reels.webp"],
  branding: ["/media/blog/brand-identity-craft.webp", "/media/cw_logo.webp", "/media/cw_design.webp", "/media/pf-graphic-design.webp", "/media/cw_hero.webp"],
  ai: ["/media/blog/ai-creative-lab.webp", "/media/blog/video-editing-suite.webp", "/media/cw_hero.webp", "/media/cw_design.webp", "/media/pf-graphic-design.webp"],
  local: ["/media/blog/local-store-growth.webp", "/media/pf-social-media.webp", "/media/cw_reels.webp", "/media/blog/brand-identity-craft.webp", "/media/cw_design.webp"],
  design: ["/media/cw_design.webp", "/media/pf-graphic-design.webp", "/media/blog/brand-identity-craft.webp", "/media/cw_logo.webp", "/media/cw_hero.webp"],
  seo: ["/media/cw_hero.webp", "/media/blog/local-store-growth.webp", "/media/blog/brand-identity-craft.webp", "/media/blog/ai-creative-lab.webp", "/media/pf-graphic-design.webp", "/media/cw_design.webp"],
  freelance: ["/media/cw_hero.webp", "/media/blog/brand-identity-craft.webp", "/media/blog/video-editing-suite.webp", "/media/cw_logo.webp", "/media/cw_grading.webp", "/media/pf-video-editing.webp"],
  videoediting: ["/media/blog/video-editing-suite.webp", "/media/cw_grading.webp", "/media/pf-video-editing.webp", "/media/cw_hero.webp", "/media/cw_reels.webp"],
  hiring: ["/media/cw_hero.webp", "/media/blog/brand-identity-craft.webp", "/media/blog/video-editing-suite.webp", "/media/cw_logo.webp", "/media/cw_design.webp", "/media/pf-video-editing.webp"]
};
const BLOG_FORMATS = { reels: "REEL", youtube: "VIDEO", branding: "BRAND", ai: "AI FILM", local: "LOCAL", design: "DESIGN", seo: "SEO", freelance: "GUIDE", videoediting: "EDIT", hiring: "HIRING" };

/* Topic- and audience-aware niche photo matching ordered by specificity so
   explicit verticals, design/SEO/freelance craft, and editing posts always
   resolve to accurate photography. */
const NICHE_PHOTO_RULES = [
  { re: /\b(laundry|garments?|dry[- ]?clean(?:ing|ers?)?|apparel)\b/i, imgs: ["/media/fabricare.webp", "/media/blog/brand-identity-craft.webp"] },
  { re: /\b(avatars?|faceless)\b/i, imgs: ["/media/blog/ai-creative-lab.webp", "/media/blog/video-editing-suite.webp"] },
  { re: /\b(clinics?|hospitals?|doctors?|medical|health(?:care)?|dental|dentists?|opd|patients?|pharmac(?:y|ies)|diagnostics?|physio(?:therapy)?)\b/i, imgs: ["/media/blog/clinic.webp"] },
  { re: /\bcaf[eé]s?(?![a-z0-9_])|\b(?:coffee|baker(?:y|ies))\b/i, imgs: ["/media/blog/cafe.webp"] },
  { re: /\b(restaurants?|foods?|kitchens?|catering|dining|chefs?)\b/i, imgs: ["/media/blog/restaurant-food.webp"] },
  { re: /\b(real[- ]?estate|propert(?:y|ies)|walkthroughs?|villas?|builders?|apartments?|site[- ]?(?:visit|progress|office)|handovers?|neighbourhoods?)\b/i, imgs: ["/media/blog/realestate.webp", "/media/ad-18WTaCFPnW.webp"] },
  { re: /\b(fitness|gyms?|workouts?|wellness|athletes?|trainers?|transformations?)\b/i, imgs: ["/media/blog/fitness-wellness.webp"] },
  { re: /\b(salons?|spas?|jewel(?:ry|lery)?|boutiques?|fashion|beaut(?:y|ies)|hospitality|weddings?|hotels?)\b/i, imgs: ["/media/blog/salon-hospitality.webp"] },
  { re: /\b(coach(?:ing|es)?|institutes?|courses?|education(?:al)?|edtech|admissions?|tuitions?|academ(?:y|ies)|schools?|students?|faculty|podcasts?|podcasters?|webinars?|lessons?|tutorials?|training)\b/i, imgs: ["/media/blog/coaching-education.webp"] },
  { re: /\b(d2c|e-?commerce|ecommerce|products?|packaging|labels?|pharma|skincare|unboxing|packshots?)\b/i, imgs: ["/media/blog/d2c-ecommerce.webp", "/media/cw_design.webp", "/media/blog/brand-identity-craft.webp"] },
  { re: /\b(brochures?|business cards?|carousels?|posters?|menus?|catalogues?|social grids?|ad creatives?|graphics?|flex banners?|quote cards?|print|invoices?|signboards?)\b/i, imgs: ["/media/cw_design.webp", "/media/pf-graphic-design.webp", "/media/blog/brand-identity-craft.webp"] },
  { re: /\b(logos?|wordmarks?|brand identit(?:y|ies)|brand marks?|brand stor(?:y|ies)|monograms?|brand colou?rs?|colou?r palettes?|consulting brands?)\b/i, imgs: ["/media/blog/brand-identity-craft.webp", "/media/cw_logo.webp", "/media/cw_design.webp"] },
  { re: /\b(local|shops?|stores?|retails?|festivals?|google|gbp|hisar|whatsapp|tier-2|hyperlocal|directions?|walk-ins?|consulting|hardware)\b/i, imgs: ["/media/blog/local-store-growth.webp", "/media/pf-social-media.webp", "/media/cw_reels.webp"] },
  { re: /\b(seo|schemas?|sitemaps?|vitals|search|indexing|canonicals?|meta tags?|internal linking|citations?|page speed|blog (?:hubs?|clusters?)|content clusters?|service[- ]page|lead tracking|websites?)\b/i, imgs: ["/media/cw_hero.webp", "/media/pf-graphic-design.webp", "/media/blog/ai-creative-lab.webp"] },
  { re: /\b(ai|3d|automation|prompts?|synthetic|multilingual)\b/i, imgs: ["/media/blog/ai-creative-lab.webp", "/media/blog/video-editing-suite.webp", "/media/cw_hero.webp"] },
  { re: /\b(premiere|davinci|capcut|colou?r(?: correction| grading)?|grading|luts?|audio|sound|thumbnails?|vlogs?|documentar(?:y|ies)|gaming|talking[- ]?head|multicam|transitions?|captions?|subtitles?|j-cuts?|l-cuts?|speed ramp(?:ing)?|slow motion|green screen|jump cuts?|motion graphics|export|4k|before[- ]?after|b-roll|retention|shorts?|reels?|video edit(?:ing|ors?)|ugc|aftermovies?|event films?|storytelling in edits|viral video)\b/i, imgs: ["/media/blog/video-editing-suite.webp", "/media/cw_grading.webp", "/media/pf-video-editing.webp", "/media/cw_reels.webp"] },
  { re: /\b(freelanc(?:e|ing|ers?)|pric(?:ing|e)|quotes?|retainers?|rate cards?|scopes?|onboarding|payments?|revisions?|hiring|agenc(?:y|ies)|briefs?|portfolios?|milestones?|contracts?|trial projects?|roi|hire|editors?|corporate video)\b/i, imgs: ["/media/cw_hero.webp", "/media/blog/brand-identity-craft.webp", "/media/blog/video-editing-suite.webp"] }
];

/* Position of each article inside its own category (0, 1, 2 …). The old code
   used the global article index, so a category's pool was only ever hit by the
   first few articles and everything after them fell through to whatever the
   global position happened to line up with. */
const BLOG_CAT_POSITION = new Map();
const BLOG_NICHE_HIT = new Map();
(function indexByCategory() {
  const counter = Object.create(null);
  const ruleCounter = Object.create(null);
  NCW_BLOG_ARTICLES.forEach((a) => {
    counter[a.category] = counter[a.category] || 0;
    if (!BLOG_CAT_POSITION.has(a.category)) BLOG_CAT_POSITION.set(a.category, new Map());
    BLOG_CAT_POSITION.get(a.category).set(a.id, counter[a.category]++);

    const primary = String(a.topic || a.title || "");
    const secondary = String(a.audience || "");
    let rIdx = NICHE_PHOTO_RULES.findIndex((r) => r.re.test(primary));
    if (rIdx === -1) rIdx = NICHE_PHOTO_RULES.findIndex((r) => r.re.test(secondary));
    if (rIdx !== -1) {
      const key = `${a.category}:${rIdx}`;
      const hit = ruleCounter[key] || 0;
      ruleCounter[key] = hit + 1;
      BLOG_NICHE_HIT.set(a.id, { rIdx, hit });
    }
  });
  NCW_BLOG_ARTICLES.forEach((a) => {
    /* Built-in rows keep a pooled photo only as an offline fallback; every
       displayed cover is the deterministic per-article /art/ illustration. */
    a._fallbackPhoto = blogPhoto(a, 1400);
    a.images = [articlePhoto(a, 0) || articleArtUrl(a, "cover")];
  });
})();

function blogPhoto(article, w = 900, offset = 0) {
  const catMap = BLOG_CAT_POSITION.get(article.category);
  const position = catMap && catMap.has(article.id) ? catMap.get(article.id) : hashStr(String(article.id || ""));
  let info = BLOG_NICHE_HIT.get(article.id);
  if (!info) {
    const primary = String(article.topic || article.title || "");
    const secondary = String(article.audience || "");
    let rIdx = NICHE_PHOTO_RULES.findIndex((r) => r.re.test(primary));
    if (rIdx === -1) rIdx = NICHE_PHOTO_RULES.findIndex((r) => r.re.test(secondary));
    if (rIdx !== -1) info = { rIdx, hit: position };
  }
  if (info) {
    const imgs = NICHE_PHOTO_RULES[info.rIdx].imgs;
    if (offset === 0) return imgs[info.hit % imgs.length];
    const catPool = BLOG_PHOTOS[article.category] || BLOG_PHOTOS.design;
    const blended = [...imgs, ...catPool.filter((u) => !imgs.includes(u))];
    return blended[(info.hit + offset) % blended.length];
  }
  const pool = BLOG_PHOTOS[article.category] || BLOG_PHOTOS.design;
  return pool[(position + offset * 3) % pool.length];
}
function articleCover(article, large = false, wide = false) {
  const cat = BLOG_CATEGORIES[article.category] || BLOG_CATEGORIES.branding;
  const w = large ? 1600 : wide ? 1400 : 900;
  const eager = large || wide;
  const imgSrc = resolvedArticleImage(article, w);
  const h = Math.round(w * 9 / 16);
  const coverSizes = large
    ? "(max-width: 900px) 100vw, 928px"
    : wide
      ? "(max-width: 680px) 100vw, (max-width: 1050px) 100vw, 66vw"
      : "(max-width: 680px) 100vw, (max-width: 1050px) 50vw, 33vw";
  const respAttrs = responsiveImageAttrs(imgSrc, coverSizes);
  return `<div class="article-cover${large ? " article-cover--lg" : ""}${wide ? " article-cover--wide" : ""}" style="--pill:${cat.hue}">
    <img src="${esc(imgSrc)}"${respAttrs} alt="${esc(article.title)}" loading="${eager ? "eager" : "lazy"}" decoding="async" width="${w}" height="${h}" data-fallback-label="${esc(article.short)}" />
    <span class="article-cover__shade" aria-hidden="true"></span>
    <span class="article-cat-pill" style="--pill:${cat.hue}">${esc(cat.short)}</span>
  </div>`;
}

/* ---------- Blog UI: previews, filters, pagination, reader ---------- */
const blogState = { cat: "all", q: "", page: 1, pageSize: 20, offset: 0, initialized: false };
const PIN_KEY = "cw-fav-articles";
function pinnedArticles() { try { const v = JSON.parse(localStorage.getItem(PIN_KEY) || "[]"); return new Set(Array.isArray(v) ? v : []); } catch (e) { return new Set(); } }
function togglePinArticle(id) {
  const pins = pinnedArticles();
  pins.has(id) ? pins.delete(id) : pins.add(id);
  try { localStorage.setItem(PIN_KEY, JSON.stringify([...pins])); } catch (e) { /* ignore quota */ }
  document.querySelectorAll('[data-pin-article="' + id + '"]').forEach((b) => { b.textContent = pins.has(id) ? "★ Pinned" : "☆ Pin"; });
  renderBlogFilters(); renderBlogGrid();
  return pins.has(id);
}
function articlePreviewSvg(article, large = false) {
  const rand = seeded(article.id);
  const gid = "g-" + article.id.replace(/[^a-z0-9-]/gi, "");
  const cat = BLOG_CATEGORIES[article.category] || BLOG_CATEGORIES.reels;
  const W = large ? 880 : 640, H = large ? 420 : 360;
  const shapes = [];
  for (let i = 0; i < 7; i++) {
    const cx = Math.round(rand() * W), cy = Math.round(rand() * H), r = 14 + Math.round(rand() * 54), delay = (rand() * 3).toFixed(1);
    shapes.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="rgba(255,255,255,${(0.05 + rand() * 0.12).toFixed(2)})"><animate attributeName="cy" values="${cy};${Math.max(20, cy - 26)};${cy}" dur="4s" begin="${delay}s" repeatCount="indefinite"/></circle>`);
  }
  let motif = "";
  if (article.category === "reels" || article.category === "youtube") {
    motif = `<rect x="${W * .38}" y="${H * .16}" width="${W * .24}" height="${H * .68}" rx="18" fill="none" stroke="rgba(255,255,255,.85)" stroke-width="5"/><path d="M ${W * .48} ${H * .42} L ${W * .56} ${H * .5} L ${W * .48} ${H * .58} Z" fill="#fff"/>`;
  } else if (article.category === "branding") {
    motif = `<circle cx="${W * .5}" cy="${H * .48}" r="${H * .25}" fill="none" stroke="rgba(255,255,255,.9)" stroke-width="6"/><text x="${W * .5}" y="${H * .54}" text-anchor="middle" font-family="Fraunces, Georgia, serif" font-size="${Math.round(H * .28)}" font-weight="800" fill="#fff">NR</text>`;
  } else if (article.category === "ai") {
    motif = `<g stroke="rgba(255,255,255,.75)" stroke-width="3">${[0, 1, 2, 3, 4].map((i) => `<line x1="${W * (.2 + i * .15)}" y1="${H * (.3 + (i % 2) * .35)}" x2="${W * (.35 + i * .13)}" y2="${H * (.62 - (i % 3) * .12)}"/>`).join("")}</g><g fill="#fff">${[0, 1, 2, 3, 4].map((i) => `<circle cx="${W * (.2 + i * .15)}" cy="${H * (.3 + (i % 2) * .35)}" r="10"><animate attributeName="r" values="8;13;8" dur="2.4s" begin="${i * .3}s" repeatCount="indefinite"/></circle>`).join("")}</g>`;
  } else if (article.category === "seo") {
    motif = [0.25, 0.45, 0.68, 0.88].map((f, i) => `<rect x="${W * (.22 + i * .16)}" y="${H * (0.78 - f * .45)}" width="${W * .09}" height="${H * f * .45}" rx="8" fill="rgba(255,255,255,.85)"><animate attributeName="height" values="${H * f * .45};${H * f * .55};${H * f * .45}" dur="3s" begin="${i * .4}s" repeatCount="indefinite"/></rect>`).join("");
  } else if (article.category === "local") {
    motif = `<path d="M ${W * .5} ${H * .2} C ${W * .38} ${H * .38} ${W * .42} ${H * .58} ${W * .5} ${H * .78} C ${W * .58} ${H * .58} ${W * .62} ${H * .38} ${W * .5} ${H * .2} Z" fill="rgba(255,255,255,.9)"/><circle cx="${W * .5}" cy="${H * .46}" r="${H * .07}" fill="${cat.hue}"/>`;
  } else if (article.category === "design") {
    motif = [0, 1, 2, 3, 4, 5].map((i) => `<rect x="${W * (.18 + (i % 3) * .22)}" y="${H * (.24 + Math.floor(i / 3) * .3)}" width="${W * .16}" height="${H * .2}" rx="10" fill="rgba(255,255,255,${i % 2 ? ".28" : ".68"})"><animate attributeName="opacity" values="1;.55;1" dur="2.8s" begin="${i * .25}s" repeatCount="indefinite"/></rect>`).join("");
  } else {
    motif = `<rect x="${W * .32}" y="${H * .18}" width="${W * .36}" height="${H * .64}" rx="14" fill="rgba(255,255,255,.92)"/><path d="M ${W * .4} ${H * .38} h ${W * .2} M ${W * .4} ${H * .5} h ${W * .2} M ${W * .4} ${H * .62} h ${W * .13}" stroke="${cat.hue}" stroke-width="7" stroke-linecap="round"/>`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(article.short)} visual preview: ${esc(article.topic)}" class="ncw-article-svg">
    <defs><linearGradient id="${gid}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#1E78FF"/><stop offset="52%" stop-color="#6C3CE9"/><stop offset="100%" stop-color="#D41EE8"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#${gid})"/>
    ${shapes.join("")}
    ${motif}
    <text x="24" y="${H - 24}" font-family="Sora, sans-serif" font-size="15" font-weight="700" fill="rgba(255,255,255,.95)">${esc(article.short.toUpperCase())} • ${esc(article.format.toUpperCase())}</text>
    <text x="${W - 24}" y="${H - 24}" text-anchor="end" font-family="Sora, sans-serif" font-size="13" fill="rgba(255,255,255,.8)">${esc(article.readMins)} MIN READ</text>
  </svg>`;
}
const BLOG_HIDDEN_CATS = [];
/* Flagship industry-focused branding & local business guides lead page one
   (mirrors scripts/sync-blog-surfaces.mjs so SSR cards and hydrated JS agree). */
const BLOG_LEAD_IDS = [
  "dental-and-medical-clinic-logo-design-patient-trust-guide",
  "bakery-and-coffee-shop-brand-identity-cups-windows-guide",
  "hair-salon-and-medspa-brand-identity-monograms-foil-guide",
  "real-estate-and-architecture-firm-branding-hoardings-brochures",
  "law-firm-and-accounting-practice-logo-design-authority-type",
  "b2b-and-saas-startup-wordmarks-favicon-legibility-dark-mode",
  "gym-and-pilates-studio-logo-systems-apparel-wall-stencils",
  "jewellery-and-boutique-retail-identity-box-foiling-tags",
  "branding-pharmacy-branding-clinics-hospitals-one-variable-test-workflow-3087",
  "branding-dental-clinic-logos-clinics-hospitals-caption-led-clarity-workflow-3132",
  "branding-restaurant-identity-systems-caf-s-restaurants-proof-before-promise-workflow-3317",
  "logo-colours-that-work-for-clinics-a-palette-patients-trust"
];
function blogLeadRank(id) { const i = BLOG_LEAD_IDS.indexOf(id); return i === -1 ? BLOG_LEAD_IDS.length : i; }
function browseArticles() {
  const flagship = allArticles().filter((a) => FLAGSHIP_BLOG_IDS.has(a.id));
  return flagship.length ? flagship : allArticles();
}
function filteredArticles() {
  const pool = browseArticles();
  if (blogState.q && window.CWFuzzy) {
    const fused = window.CWFuzzy.articles(pool, blogState.q);
    if (fused) return fused.filter((a) => blogState.cat === "all" || (blogState.cat === "pinned" ? pinnedArticles().has(a.id) : a.category === blogState.cat));
  }
  const list = pool.filter((a) => {
    if (blogState.cat === "pinned" ? !pinnedArticles().has(a.id) : blogState.cat !== "all" && a.category !== blogState.cat) return false;
    if (!blogState.q) return true;
    const hay = `${a.title} ${a.excerpt} ${a.categoryLabel} ${a.tags.join(" ")} ${a.audience} ${a.topic} ${a.angle}`.toLowerCase();
    return blogState.q.split(/\s+/).every((w) => hay.includes(w));
  });
  if (!blogState.q) list.sort((a, b) => blogLeadRank(a.id) - blogLeadRank(b.id) || String(b.date || "").localeCompare(String(a.date || "")));
  return list;
}
function renderBlogFilters() {
  const wrap = $("#blog-filters"); if (!wrap) return;
  const pool = browseArticles();
  const counts = { all: pool.length };
  pool.forEach((a) => { counts[a.category] = (counts[a.category] || 0) + 1; });
  const visibleCats = Object.entries(BLOG_CATEGORIES).filter(([id]) => (counts[id] || 0) > 0);
  wrap.innerHTML = `<button type="button" class="chip ${blogState.cat === "all" ? "chip--active" : ""}" data-blog-cat="all">All <span class="ncw-count">${counts.all}</span></button>` + (pinnedArticles().size ? `<button type="button" class="chip ${blogState.cat === "pinned" ? "chip--active" : ""}" data-blog-cat="pinned">★ Pinned <span class="ncw-count">${pinnedArticles().size}</span></button>` : "") + visibleCats.map(([id, cat]) => `<button type="button" class="chip ${blogState.cat === id ? "chip--active" : ""}" data-blog-cat="${id}">${esc(cat.short)} <span class="ncw-count">${counts[id]}</span></button>`).join("");
}
function ensurePageSizeControl() {
  const toolbar = $(".blog-toolbar"); if (!toolbar) return;
  const existing = $("#blog-page-size");
  if (existing) {
    /* Prerendered in blog/index.html to reserve layout space (CLS); this
       hooks the server-rendered control up instead of creating a duplicate. */
    if (!existing.dataset.ncwBound) {
      existing.dataset.ncwBound = "1";
      existing.addEventListener("change", (e) => { blogState.pageSize = Number(e.target.value); blogState.page = 1; renderBlogGrid(); });
    }
    return;
  }
  const row = document.createElement("div"); row.className = "ncw-blog-size-row";
  row.innerHTML = `<label for="blog-page-size">Per page</label><select id="blog-page-size" aria-label="Articles per page"><option value="12" selected>12</option><option value="24">24</option><option value="48">48</option></select><span data-blog-result-count></span>`;
  toolbar.appendChild(row);
  $("#blog-page-size").addEventListener("change", (e) => { blogState.pageSize = Number(e.target.value); blogState.page = 1; renderBlogGrid(); });
}
function formatDisplayTitle(title) {
  return String(title || "")
    .replace(/\bfor\s+([a-z][^:—–-]+?)(?=:|\s—|\s–|$)/g, (_, m) => `for ${m.replace(/(^|\s)([a-z])/g, (__, sp, c) => sp + c.toUpperCase())}`)
    .replace(/\b(ai|seo|ctr|cta|gbp|gst|roi|pdf|svg|png|cmyk|url|upi|qr)\b/gi, (m) => m.toUpperCase())
    .replace(/\byoutube\b/gi, "YouTube")
    .replace(/\binstagram\b/gi, "Instagram");
}
function cleanBulletText(text, topic) {
  const s = String(text || "").trim();
  if (!topic) return s;
  const suffix = ` — ${topic}`;
  return s.toLowerCase().endsWith(suffix.toLowerCase()) ? s.slice(0, -suffix.length) : s;
}
function renderSectionBody(body) {
  return String(body || "").split(/\n\s*\n/).map((block) => {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines.length > 1 && lines.every((l) => l.startsWith("|") && l.endsWith("|"))) {
      const rows = lines.filter((l) => !/^\|[\s:\-|]+\|$/.test(l)).map((l) => l.slice(1, -1).split("|").map((c) => c.trim()));
      if (rows.length) {
        const [head, ...rest] = rows;
        return `<table class="ncw-article-table"><thead><tr>${head.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${rest.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
      }
    }
    return `<p>${esc(block).replace(/\n/g, "<br>")}</p>`;
  }).join("");
}

const PIXABAY_TOPICS=["clinic","cafe","salon","realestate","office","restaurant","gym","law","packaging","hotel","education","auto"];
function pixabayTopic(article){
  const t=String((article?.id||"")+" "+(article?.title||"")+" "+(article?.topic||"")).toLowerCase();
  if(/dental|clinic|medical|health/.test(t))return"clinic";
  if(/cafe|coffee|bakery/.test(t))return"cafe";
  if(/salon|medspa|jewellery|boutique|beauty|hair/.test(t))return"salon";
  if(/real-estate|property|architecture|dubai|australia/.test(t))return"realestate";
  if(/restaurant|menu|food/.test(t))return"restaurant";
  if(/gym|pilates|fitness/.test(t))return"gym";
  if(/law|accounting|trademark|legal/.test(t))return"law";
  if(/packaging|retail|d2c|label/.test(t))return"packaging";
  if(/hotel|venue/.test(t))return"hotel";
  if(/coaching|academy|education|school/.test(t))return"education";
  if(/auto|truck|contractor|workshop|plumber|roofer/.test(t))return"auto";
  return"office";
}
function pixabayImages(article){
  const topic=pixabayTopic(article);const ti=PIXABAY_TOPICS.indexOf(topic);
  const next=PIXABAY_TOPICS[(ti+5)%PIXABAY_TOPICS.length];
  const cover=FLAGSHIP_BLOG_PHOTOS[article?.id]||`/media/pixabay/${topic}-1.svg?v=${"20270101px1"}`;
  const all=[cover,`/media/pixabay/${topic}-1.svg?v=20270101px1`,`/media/pixabay/${topic}-2.svg?v=20270101px1`,`/media/pixabay/${next}-1.svg?v=20270101px1`,`/media/pixabay/${next}-2.svg?v=20270101px1`];
  return [...new Set(all)].slice(0,4);
}
function articleInlineFigure(article, i) {
  /* Every blog shows 4 different Pixabay free images: cover + 3 inline. */
  if (i > 2) return "";
  const imgs = pixabayImages(article);
  const photo = imgs[i + 1] || imgs[0];
  if (!photo) return "";
  const sec = Array.isArray(article.sections) ? article.sections[i] : null;
  const heading = sec && sec.heading ? sec.heading : seoTitle(article);
  const alt = `${heading} — ${seoTitle(article)}`;
  return `<figure class="ncw-inline-fig"><img src="${esc(photo)}" alt="${esc(alt)}" loading="lazy" decoding="async" width="800" height="500"><figcaption>${esc(heading)} · Photo: Pixabay (free license)</figcaption></figure>`;
}
function renderBlogGrid() {
  const grid = $("#blog-grid"); if (!grid) return;
  const list = filteredArticles(); const pages = Math.max(1, Math.ceil(list.length / blogState.pageSize)); blogState.page = clamp(blogState.page, 1, pages);
  const start = (blogState.page - 1) * blogState.pageSize; const pageItems = list.slice(start, start + blogState.pageSize);
  const countEl = $("[data-blog-result-count]"); if (countEl) countEl.textContent = `${list.length} ${list.length === 1 ? "guide" : "guides"}`;
  grid.innerHTML = pageItems.length ? pageItems.map((a, i) => `<article class="article-card${i === 0 ? " article-card--feature" : ""}" data-article-id="${esc(a.id)}">
    <a class="article-card__link" href="/blog/?article=${encodeURIComponent(a.id)}">
    ${articleCover(a, false, i === 0)}
    <div class="article-body"><div class="article-meta"><span>${esc(a.short)}</span><span>${esc(a.date)}</span><span>${a.readMins} min read</span></div><h3>${esc(seoTitle(a))}</h3><p>${esc(a.excerpt)}</p><span class="ncw-read-link">Read guide →</span></div>
    </a>
  </article>`).join("") : `<div class="ncw-empty">No guides match that search. Try “logo”, “clinic”, “café”, “Dubai” or “SaaS”.</div>`; grid.classList.add("articles-loaded");
  renderBlogPagination(pages);
}
function renderBlogPagination(pages) {
  const wrap = $("#blog-pagination"); if (!wrap) return;
  if (pages <= 1) { wrap.innerHTML = ""; return; }
  const nums = new Set([1, pages, blogState.page - 1, blogState.page, blogState.page + 1].filter((n) => n >= 1 && n <= pages));
  let last = 0; const buttons = [];
  [...nums].sort((a, b) => a - b).forEach((n) => { if (last && n - last > 1) buttons.push(`<span class="ncw-page-ellipsis">…</span>`); buttons.push(`<button type="button" data-page="${n}" class="${n === blogState.page ? "active" : ""}" aria-label="Page ${n}" ${n === blogState.page ? 'aria-current="page"' : ""}>${n}</button>`); last = n; });
  wrap.innerHTML = `<button type="button" data-page="${blogState.page - 1}" ${blogState.page === 1 ? "disabled" : ""} aria-label="Prev page">← Prev</button>${buttons.join("")}<button type="button" data-page="${blogState.page + 1}" ${blogState.page === pages ? "disabled" : ""} aria-label="Next page">Next →</button>`;
}
function toolNameById(id) {
  const t = (window.CWTools?.tools || []).find((x) => x.id === id);
  if (t) return t.name;
  return String(id)
    .replace(/\ba-b\b/gi, "A/B")
    .replace(/\bjson-ld\b/gi, "JSON-LD")
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/\b(Ai|Seo|Ctr|Cta|Gbp|Gst|Roi|Pdf|Svg|Png|Cmyk|Url|Upi|Qr)\b/g, (m) => m.toUpperCase())
    .replace(/\bYoutube\b/g, "YouTube")
    .replace(/\bTiktok\b/g, "TikTok")
    .replace(/\bLinkedin\b/g, "LinkedIn");
}
function relatedArticles(article, limit = 4) {
  const tags = new Set(article.tags || []);
  const stamp = Date.parse(article.date || "") || 0;
  return allArticles()
    .filter((a) => a.id !== article.id && a.category === article.category)
    .map((a) => {
      const shared = (a.tags || []).filter((t) => tags.has(t)).length;
      const ownCover = String(a.images?.[0] || "").startsWith("/media/articles/") ? 1 : 0;
      const days = stamp ? Math.abs(stamp - (Date.parse(a.date || "") || stamp)) / 86400000 : 0;
      const score = shared * 12 + ownCover * 5 - Math.min(days / 14, 12) + (a.audience && a.audience === article.audience ? 2 : 0);
      return { a, score };
    })
    .sort((x, y) => y.score - x.score || String(y.a.date || "").localeCompare(String(x.a.date || "")))
    .slice(0, limit)
    .map((x) => x.a);
}
let blogReturnFocus = null;
function blogModalIsOpen() { const m = $("#blog-modal"); return !!(m && !m.hidden); }
function trapBlogModalFocus(e) {
  const modal = $("#blog-modal");
  if (!modal || modal.hidden || e.key !== "Tab") return;
  const focusables = $$('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])', modal)
    .filter((el) => el === document.activeElement || el.getClientRects().length > 0);
  if (!focusables.length) { e.preventDefault(); return; }
  const first = focusables[0], last = focusables[focusables.length - 1];
  const active = document.activeElement;
  if (e.shiftKey) {
    if (active === first || !modal.contains(active)) { e.preventDefault(); last.focus(); }
  } else if (active === last || !modal.contains(active)) {
    e.preventDefault(); first.focus();
  }
}
async function openArticle(articleOrId) {
  const modal = $("#blog-modal"), body = $("#blog-modal-body");
  const article = typeof articleOrId === "object" ? articleOrId : findById(articleOrId);
  if (!article || !modal || !body) return false;
  if (modal.hidden) {
    const active = document.activeElement;
    blogReturnFocus = active && typeof active.focus === "function" ? active : null;
  }
  if (article.lazy && !article.sections) {
    if (!EXTRA.loaded) { EXTRA.pendingDeepLink = article.id; await loadExtraIndex(); }
    body.innerHTML = '<p class="ncw-article-loading">Opening the article…</p>';
    modal.hidden = false; document.body.style.overflow = "hidden";
    setTimeout(() => $("#blog-modal-close")?.focus({ preventScroll: true }), 30);
    await hydrateArticle(article);
    if (modal.hidden) return false;
  }
  const related = relatedArticles(article, 4);
  const peers = allArticles().filter((a) => a.category === article.category);
  const peerIdx = peers.findIndex((a) => a.id === article.id);
  const prevArticle = peerIdx > 0 ? peers[peerIdx - 1] : null;
  const nextArticle = peerIdx >= 0 && peerIdx < peers.length - 1 ? peers[peerIdx + 1] : null;
  const articleNav = (prevArticle || nextArticle) ? `<nav class="ncw-article-nav" aria-label="Article pagination">${prevArticle ? `<a class="ncw-article-nav__card" href="/blog/?article=${encodeURIComponent(prevArticle.id)}" data-open-article="${esc(prevArticle.id)}" aria-label="Previous article: ${esc(prevArticle.title)}"><span>← Previous article</span><strong>${esc(formatDisplayTitle(prevArticle.title))}</strong></a>` : `<span aria-hidden="true"></span>`}${nextArticle ? `<a class="ncw-article-nav__card ncw-article-nav__card--next" href="/blog/?article=${encodeURIComponent(nextArticle.id)}" data-open-article="${esc(nextArticle.id)}" aria-label="Next article: ${esc(nextArticle.title)}"><span>Next article →</span><strong>${esc(formatDisplayTitle(nextArticle.title))}</strong></a>` : `<span aria-hidden="true"></span>`}</nav>` : "";
  const articleUrl = articleCanonical(article);
  const displayTitle = seoTitle(article);
  body.innerHTML = `
    <div class="reader-progress" aria-hidden="true"><i></i></div>
    <div class="ncw-article-preview">${articleCover(article, true)}</div>
    <div class="article-meta"><span>${esc(article.categoryLabel)}</span><span>${esc(article.date)}</span><span>${article.readMins} min read</span><button type="button" class="chip chip--copy" data-copy="${esc(articleUrl)}" data-copy-msg="Article link copied">Copy link</button><button type="button" class="chip chip--copy" data-pin-article="${esc(article.id)}">${pinnedArticles().has(article.id) ? "★ Pinned" : "☆ Pin"}</button></div>
    <h2>${esc(displayTitle)}</h2>
    <p class="ncw-article-excerpt">${esc(article.excerpt)}</p><nav class="ncw-toc" aria-label="In this guide"><strong>In this guide:</strong> ${article.sections.map((s)=>esc(s.heading)).join(" · ")}</nav>
    <div class="blog-takeaways"><h3>Key takeaways</h3><ul>${article.takeaways.map((x) => `<li>${esc(cleanBulletText(x, article.topic))}</li>`).join("")}</ul></div>
    ${article.sections.map((s, i) => `<h3>${esc(s.heading)}</h3>${renderSectionBody(s.body)}${articleInlineFigure(article, i)}`).join("")}
    <h3>Action checklist</h3><ul>${article.checklist.map((x) => `<li>${esc(cleanBulletText(x, article.topic))}</li>`).join("")}</ul>
    ${Array.isArray(article.faq) && article.faq.length ? `<div class="ncw-faq"><h3>Frequently asked questions</h3>${article.faq.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join("")}</div>` : ""}
    <div class="ncw-related-tools"><h3>Try the matching free tools</h3><div class="ncw-chip-row">${[...new Set(article.tools || [])].map((id) => `<a class="chip" href="/tools/?tool=${encodeURIComponent(id)}" target="_blank" rel="noopener">${esc(toolNameById(id))} ↗</a>`).join("")}</div></div>
    <div class="ncw-article-cta"><p>Need a logo, brand identity or visuals for your business? Tell us your industry and city — Natwar replies with a fixed quote in USD, GBP, AUD, AED or EUR.</p><a class="btn-primary btn--small" target="_blank" rel="noopener" href="https://wa.me/919241111191?text=${encodeURIComponent(`Hi Natwar, I need a logo & brand identity quote for my business. I was reading “${displayTitle}”.`)}">Get a logo quote on WhatsApp ↗</a></div>
    ${articleNav}
    ${related.length ? `<div class="ncw-related"><h3>Related reading</h3>${related.map((r) => { const art = resolvedArticleImage(r, 400); const fb = articleFallbackSrc(r, art); const thumbResp = responsiveImageAttrs(art, "96px"); return `<button type="button" class="ncw-related-card" data-open-article="${esc(r.id)}">${r.images?.[0] || fb ? `<img class="ncw-related-thumb" src="${esc(art)}"${thumbResp}${fb ? ` data-blog-alt-src="${esc(fb)}"` : ""} alt="" width="144" height="81" loading="lazy" decoding="async">` : ""}<span class="ncw-related-copy"><strong>${esc(formatDisplayTitle(r.title))}</strong><span>${esc(r.excerpt)}</span></span></button>`; }).join("")}</div>` : ""}`;
  modal.hidden = false; document.body.style.overflow = "hidden";
  const share = $("#blog-modal-share"); if (share) share.href = `https://wa.me/?text=${encodeURIComponent(`${article.title} — Natwar Rathore Creative World\n${articleUrl}`)}`;
  document.querySelector("#ncw-blog-schema")?.remove();
  const script = document.createElement("script"); script.type = "application/ld+json"; script.id = "ncw-blog-schema";
  const coverImg = articleSocialImage(article);
  const schemaPhoto = coverImg && !/\.svg(?:\?|$)/i.test(String(coverImg));
  const schemaDims = imageDimsFor(coverImg);
  const schemaImages = schemaPhoto
    ? [{ "@type": "ImageObject", url: SEO_ORIGIN + coverImg, width: schemaDims[0], height: schemaDims[1] }]
    : [BLOG_SEO.ogImage];
  const wordCount = article.wordCount || [article.excerpt || "", ...(article.sections || []).map((sec) => sec.body || ""), ...(article.checklist || []), ...(article.takeaways || [])].join(" ").split(/\s+/).filter(Boolean).length;
  script.textContent = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        "@id": `${articleUrl}#article`,
        headline: seoTitle(article),
        description: article.excerpt,
        image: schemaImages,
        author: { "@type": "Person", "@id": `${SEO_ORIGIN}/#person`, name: "Natwar Singh Rathore", url: SEO_ORIGIN + "/", jobTitle: "Logo & brand identity designer; video editor & producer" },
        publisher: { "@type": "Organization", "@id": `${SEO_ORIGIN}/#business`, name: "Natwar Rathore Creative World", logo: { "@type": "ImageObject", url: `${SEO_ORIGIN}/media/nr-logo.webp`, width: 661, height: 345 } },
        datePublished: `${article.date}T09:30:00+05:30`,
        dateModified: `${article.date}T09:30:00+05:30`,
        mainEntityOfPage: { "@type": "WebPage", "@id": articleUrl },
        articleSection: article.categoryLabel,
        inLanguage: "en-IN",
        keywords: (article.tags || []).join(", "),
        wordCount
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SEO_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: "Journal", item: `${SEO_ORIGIN}/blog/` },
          { "@type": "ListItem", position: 3, name: article.title, item: articleUrl }
        ]
      }
    ]
  });
  document.head.appendChild(script);
  setArticleSeo(article);
  history.replaceState(null, "", "?article=" + article.id);
  setTimeout(() => $("#blog-modal-close")?.focus({ preventScroll: true }), 30);
  body.scrollTop = 0;
  return true;
}
function closeArticle() {
  const modal = $("#blog-modal"); const wasOpen = !!(modal && !modal.hidden);
  if (modal) modal.hidden = true;
  document.body.style.overflow = "";
  document.querySelector("#ncw-blog-schema")?.remove();
  history.replaceState(null, "", location.pathname + "#blog");
  resetArticleSeo();
  if (wasOpen) {
    const target = blogReturnFocus && document.contains(blogReturnFocus) ? blogReturnFocus : null;
    blogReturnFocus = null;
    if (target && typeof target.focus === "function") setTimeout(() => target.focus({ preventScroll: true }), 20);
  }
}
function findArticle(query) {
  if (!query) return null; const q = String(query).toLowerCase();
  return findById(query) || allArticles().find((a) => `${a.title} ${a.excerpt} ${a.tags.join(" ")}`.toLowerCase().includes(q)) || null;
}
function filterBlogs(cat) {
  if (cat !== "all" && cat !== "pinned" && !BLOG_CATEGORIES[cat]) return;
  blogState.cat = cat; blogState.page = 1; renderBlogFilters(); renderBlogGrid();
}
function initBlogs() {
  if (blogState.initialized) return; blogState.initialized = true;
  ensurePageSizeControl();
  /* The grid, filters and pagination are prerendered in blog/index.html and
     the 9,000-article index loads right after, so the first JS render happens
     with the complete set instead of painting 1,100 and then jumping. */
  const prerendered = !!$("#blog-filters")?.children.length;
  if (!prerendered) { renderBlogFilters(); renderBlogGrid(); }
  $("#blog-filters")?.addEventListener("click", (e) => {
    const b = e.target.closest("[data-blog-cat]"); if (!b) return;
    blogState.cat = b.dataset.blogCat; blogState.page = 1; renderBlogFilters(); renderBlogGrid();
  });
  $("#blog-pagination")?.addEventListener("click", (e) => {
    const b = e.target.closest("[data-page]"); if (!b || b.disabled) return;
    const pages = Math.max(1, Math.ceil(filteredArticles().length / blogState.pageSize));
    blogState.page = clamp(Number(b.dataset.page), 1, pages); blogState.offset = (blogState.offset + 1) % 4; renderBlogGrid(); ($("#blog") || $("#blog-main"))?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  /* Lazy-load the 9,006-article index on intent or idle so the first paint
     only fetches the shell and built-in guides. Deep links load it immediately. */
  let extraIdleTimer = 0;
  const kickExtra = () => {
    document.removeEventListener("pointerdown", kickExtra, true);
    document.removeEventListener("keydown", kickExtra, true);
    clearTimeout(extraIdleTimer);
    loadExtraIndex();
  };
  document.addEventListener("pointerdown", kickExtra, { capture: true, passive: true });
  document.addEventListener("keydown", kickExtra, true);
  if (typeof requestIdleCallback === "function") {
    requestIdleCallback(() => loadExtraIndex(), { timeout: 2500 });
  } else {
    extraIdleTimer = setTimeout(() => loadExtraIndex(), 2500);
  }
  const search = $("#blog-search");
  if (search) { let t; search.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { blogState.q = search.value.trim().toLowerCase(); blogState.page = 1; renderBlogGrid(); }, 120); }); }
  const grid = $("#blog-grid");
  if (grid) {
    grid.addEventListener("click", (e) => {
      const card = e.target.closest("[data-article-id]");
      if (!card) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      openArticle(card.dataset.articleId);
    });
  }
  $("#blog-modal-close")?.addEventListener("click", closeArticle);
  $(".blog-modal__backdrop")?.addEventListener("click", closeArticle);
  $("#blog-modal-body")?.addEventListener("click", (e) => {
    const copy = e.target.closest("[data-copy]");
    if (copy) {
      try { navigator.clipboard?.writeText(copy.dataset.copy || "").then(() => { const old = copy.textContent; copy.textContent = "✓ Copied"; setTimeout(() => { copy.textContent = old; }, 1600); }); } catch (_) {}
      return;
    }
    const pin = e.target.closest("[data-pin-article]"); if (pin) { togglePinArticle(pin.dataset.pinArticle); return; }
    const toggle = e.target.closest("[data-preview-toggle]");
    if (toggle) { const svg = $(".ncw-article-svg", e.currentTarget.parentElement) || $(".ncw-article-svg", $("#blog-modal-body")); const rootSvg = $("[data-preview-toggle]", $("#blog-modal-body"))?.closest(".ncw-article-preview")?.querySelector("svg") || svg; if (rootSvg?.pauseAnimations) { const paused = rootSvg.animationsPaused?.(); if (paused) { rootSvg.unpauseAnimations(); toggle.textContent = "Pause motion preview"; } else { rootSvg.pauseAnimations(); toggle.textContent = "Play motion preview"; } } return; }
    const toolBtn = e.target.closest("[data-open-tool]"); if (toolBtn) { e.preventDefault(); closeArticle(); setTimeout(() => window.CWTools?.openTool(toolBtn.dataset.openTool), 60); return; }
    const rel = e.target.closest("[data-open-article]"); if (rel) { e.preventDefault(); openArticle(rel.dataset.openArticle); }
  });
  window.addEventListener("keydown", (e) => {
    if (!blogModalIsOpen()) return;
    if (e.key === "Escape") closeArticle();
    else if (e.key === "Tab") trapBlogModalFocus(e);
  });
  if (location.hash.startsWith("#article-")) setTimeout(() => openArticle(location.hash.slice(9)), 200);
  try {
    const searchParams = new URL(location.href).searchParams;
    const deepArticle = searchParams.get("article");
    if (deepArticle && !searchParams.get("tool")) setTimeout(() => {
      /* The 9,006-article index may still be loading: remember the target and
         open it as soon as the index arrives (loadExtraIndex drains it). */
      const found = findById(deepArticle);
      if (found) openArticle(found);
      else { EXTRA.pendingDeepLink = deepArticle; loadExtraIndex(); }
    }, 220);
    const catParam = searchParams.get("cat");
    if (catParam) { filterBlogs(catParam); loadExtraIndex(); }
  } catch (e) { /* ignore malformed URLs */ }
}
/* Broken-image fallback (no inline handlers, CSP-safe).
   A failed cover must not become a hole or a stray logo — it becomes an
   on-brand editorial plate: a deterministic gradient in the category hue with
   the label set in the site's own type, so the grid never breaks rhythm. */
function coverPlate(label, hue) {
  const a = hue || "#6C3CE9";
  const safe = String(label || "NR").replace(/[<>&"']/g, "").slice(0, 46);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540" role="img" aria-label="${safe}">
    <defs>
      <linearGradient id="p" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="#171A24"/><stop offset="1" stop-color="#0B0C12"/>
      </linearGradient>
      <pattern id="g" width="48" height="48" patternUnits="userSpaceOnUse">
        <path d="M48 0H0v48" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="1"/>
      </pattern>
    </defs>
    <rect width="960" height="540" fill="url(#p)"/>
    <rect width="960" height="540" fill="url(#g)"/>
    <circle cx="838" cy="96" r="150" fill="rgba(255,255,255,.06)"/>
    <rect x="56" y="60" width="46" height="3" fill="rgba(255,255,255,.55)"/>
    <text x="56" y="300" fill="#fff" font-family="Sora,Arial,sans-serif" font-size="40" font-weight="700">${safe}</text>
    <text x="56" y="344" fill="rgba(255,255,255,.62)" font-family="ui-monospace,Menlo,monospace" font-size="17" letter-spacing="4">NATWAR RATHORE CREATIVE WORLD</text>
  </svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}
function applyBlogImageFallback(img) {
  if (!img || img.tagName !== "IMG" || img.dataset.blogFallbackApplied === "1") return;
  /* First try the article's own pooled file (useful when /art/ is not served,
     e.g. a plain static preview); if that also fails, use the branded plate. */
  const altSrc = img.dataset.blogAltSrc;
  if (altSrc) {
    img.removeAttribute("data-blog-alt-src");
    img.removeAttribute("srcset");
    img.removeAttribute("sizes");
    img.src = altSrc;
    return;
  }
  img.dataset.blogFallbackApplied = "1";
  const cover = img.closest(".article-cover");
  const hue = cover ? getComputedStyle(cover).getPropertyValue("--pill").trim() : "";
  const label = img.dataset.fallbackLabel || img.alt || "Natwar Rathore Creative World";
  img.src = coverPlate(label, hue);
  img.removeAttribute("srcset");
}
document.addEventListener("error", (event) => {
  applyBlogImageFallback(event.target);
}, true);
function sweepBlogImages(scope = document) {
  scope.querySelectorAll("img").forEach((img) => {
    if (img.complete && img.naturalWidth === 0 && img.dataset.blogFallbackApplied !== "1") applyBlogImageFallback(img);
  });
}
document.addEventListener("DOMContentLoaded", () => sweepBlogImages(), { once: true });
window.addEventListener("load", () => sweepBlogImages(), { once: true });
setTimeout(() => sweepBlogImages(), 2500);

window.CWBlogs = { articles: NCW_BLOG_ARTICLES, allArticles, loadExtraIndex, extra: EXTRA, categories: BLOG_CATEGORIES, openArticle, closeArticle, findArticle, filterBlogs, renderBlogGrid, cover: articleCover, photo: blogPhoto, resolvedImage: resolvedArticleImage, socialImage: articleSocialImage, fallbackImage: articleFallbackSrc, articleFigure: articleInlineFigure, articlePhoto };
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initBlogs, { once: true }); else initBlogs();
