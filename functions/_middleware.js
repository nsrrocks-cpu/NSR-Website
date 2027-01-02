/* Edge routing & SEO middleware for Cloudflare Pages:
   1. 301s the www host and legacy production *.pages.dev host to the apex
      canonical host, preserving path + query (and marks preview hosts noindex).
   2. Rewrites "/" to "/home/index.html" and strips the /home/* noindex header.
   3. Rewrites head metadata (title, description, canonical, OG/Twitter, JSON-LD)
      for deep-linked /tools/?tool=<id> and /blog/?article=<id> requests.
   4. For the 20 curated flagship guides (chunk-450.json), injects real SSR
      article HTML (<h1>, sections, CTA) so crawlers see unique body content.
      Non-curated combinatorial articles are marked noindex, follow so they stop
      diluting site quality and crawl budget. */

const ORIGIN = "https://natwarrathore.in";
const DEFAULT_OG_IMAGE = `${ORIGIN}/media/og-cover.jpg`;
const LEGACY_PROD_HOSTS = new Set(["natwar-creative-world.pages.dev"]);

export const CURATED_ARTICLE_IDS = new Set([
  "logo-colours-that-work-for-clinics-a-palette-patients-trust",
  "logo-design-packages-for-uk-us-australian-uae-brands",
  "branding-and-logo-packages-for-dubai-and-uae-businesses",
  "website-design-pricing-for-us-and-eu-small-businesses",
  "logo-and-brand-packages-for-uk-startups-pricing-and-files",
  "logo-and-brand-design-costs-in-australia-packages-and-timelines",
  "dental-and-medical-clinic-logo-design-patient-trust-guide",
  "bakery-and-coffee-shop-brand-identity-cups-windows-guide",
  "restaurant-menu-and-takeaway-packaging-design-repeat-orders",
  "hair-salon-and-medspa-brand-identity-monograms-foil-guide",
  "gym-and-pilates-studio-logo-systems-apparel-wall-stencils",
  "real-estate-and-architecture-firm-branding-hoardings-brochures",
  "law-firm-and-accounting-practice-logo-design-authority-type",
  "truck-wrap-uniform-logo-identity-plumbers-roofers-solar-contractors",
  "auto-detailing-and-workshop-branding-bay-signage-fleet-badges",
  "jewellery-and-boutique-retail-identity-box-foiling-tags",
  "local-coaching-and-training-academy-marketing-guides-signage",
  "retail-and-d2c-packaging-labels-crowded-shelves-unboxing",
  "b2b-and-saas-startup-wordmarks-favicon-legibility-dark-mode",
  "boutique-hotel-and-venue-local-seo-photography-schema-direct-bookings",
  "10-things-to-know-before-buying-a-company-logo",
  "how-to-trademark-and-protect-your-company-logo",
  "how-to-find-and-hire-a-logo-designer-checklist",
  "corporate-logo-design-essentials-pro-vs-amateur",
  "how-to-choose-a-business-name-before-designing-your-logo",
  "how-to-design-a-great-startup-logo-5-rules",
  "inside-my-logo-design-process-brief-to-vector"
]);

export function fnv1aShard(id) {
  let h = 2166136261;
  const s = String(id || "");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h & 15).toString(16);
}

function safeJsonLd(obj) {
  return JSON.stringify(obj).replace(/</g, "\\u003c");
}

function escAttr(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function buildToolSeo(id, tool) {
  const canonical = `${ORIGIN}/tools/?tool=${encodeURIComponent(id)}`;
  const baseTitle = `${tool.n} — Free Tool`;
  const title = baseTitle.length <= 46 ? `${baseTitle} | Natwar Rathore` : baseTitle;
  return {
    url: canonical,
    title,
    ogTitle: title,
    ogType: "website",
    description: tool.d,
    image: DEFAULT_OG_IMAGE,
    imageType: "image/jpeg",
    imageWidth: 1200,
    imageHeight: 630,
    imageAlt: `${tool.n} — free browser tool by Natwar Rathore Creative World`,
    schemaId: "ncw-tool-schema",
    schema: {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "WebApplication",
          "@id": `${canonical}#app`,
          name: tool.n,
          url: canonical,
          description: tool.d,
          applicationCategory: "UtilitiesApplication",
          operatingSystem: "Any (web browser)",
          isAccessibleForFree: true,
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
          inLanguage: "en",
          isPartOf: { "@id": `${ORIGIN}/tools/#webpage` },
          publisher: { "@id": `${ORIGIN}/#business` }
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: `${ORIGIN}/` },
            { "@type": "ListItem", position: 2, name: "Creator Lab", item: `${ORIGIN}/tools/` },
            { "@type": "ListItem", position: 3, name: tool.n, item: canonical }
          ]
        }
      ]
    }
  };
}

export function buildArticleSeo(id, article) {
  const canonical = `${ORIGIN}/blog/?article=${encodeURIComponent(id)}`;
  const title = `${article.t} | Natwar Rathore Creative World`;
  /* The article's displayed cover (`article.i`) is the unique per-article
     /art/ SVG illustration. Crawlers and social scrapers need a raster
     photograph, so OG/Twitter and schema use the article's topically matched
     local photo (`article.p` webp) when present, falling back to og-cover. */
  const artPath = article.i && article.i.startsWith("/") ? article.i : "";
  const photoPath = article.p && article.p.startsWith("/") ? article.p
    : artPath && !/\.svg(?:\?|$)/i.test(artPath) ? artPath : "";
  const imgPath = photoPath || "/media/og-cover.jpg";
  const schemaImg = `${ORIGIN}${imgPath}`;
  const socialImg = schemaImg;
  const useDefault = !photoPath;
  const imageType = useDefault ? "image/jpeg"
    : /\.webp(?:\?|$)/i.test(imgPath) ? "image/webp"
    : /\.png(?:\?|$)/i.test(imgPath) ? "image/png" : "image/jpeg";
  const imageWidth = (useDefault ? 1200 : (article.pw || article.iw)) || undefined;
  const imageHeight = (useDefault ? 630 : (article.ph || article.ih)) || undefined;
  const schemaWidth = imageWidth;
  const schemaHeight = imageHeight;
  const isoDate = `${article.d || "2026-12-16"}T09:30:00+05:30`;
  return {
    url: canonical,
    title,
    ogTitle: article.t,
    ogType: "article",
    description: article.x,
    image: socialImg,
    imageType,
    imageWidth,
    imageHeight,
    imageAlt: article.t,
    schemaId: "ncw-blog-schema",
    schema: {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "BlogPosting",
          "@id": `${canonical}#article`,
          headline: article.t,
          description: article.x,
          image: schemaWidth && schemaHeight
            ? [{ "@type": "ImageObject", url: schemaImg, width: schemaWidth, height: schemaHeight }]
            : [schemaImg],
          author: { "@type": "Person", "@id": `${ORIGIN}/#person`, name: "Natwar Singh Rathore", url: `${ORIGIN}/`, jobTitle: "Logo & brand identity designer; video editor & producer" },
          publisher: { "@type": "Organization", "@id": `${ORIGIN}/#business`, name: "Natwar Rathore Creative World", logo: { "@type": "ImageObject", url: `${ORIGIN}/media/nr-logo.webp`, width: 661, height: 345 } },
          datePublished: isoDate,
          dateModified: isoDate,
          mainEntityOfPage: { "@type": "WebPage", "@id": canonical },
          articleSection: article.c || "Journal",
          inLanguage: "en",
          ...(Array.isArray(article.k) && article.k.length ? { keywords: article.k.join(", ") } : {}),
          ...(article.w ? { wordCount: article.w } : {})
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: `${ORIGIN}/` },
            { "@type": "ListItem", position: 2, name: "Journal", item: `${ORIGIN}/blog/` },
            { "@type": "ListItem", position: 3, name: article.t, item: canonical }
          ]
        }
      ]
    }
  };
}

function escHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function buildSsrArticleHtml(fullArticle) {
  if (!fullArticle || !fullArticle.title) return "";
  const sections = Array.isArray(fullArticle.sections) ? fullArticle.sections : [];
  const secHtml = sections
    .filter((s) => s && s.heading && s.body)
    .map((s) => {
      const paras = String(s.body)
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p) => `<p>${escHtml(p)}</p>`)
        .join("\n");
      return `<section><h2>${escHtml(s.heading)}</h2>\n${paras}</section>`;
    })
    .join("\n");
  const cat = fullArticle.categoryLabel ? `<span>${escHtml(fullArticle.categoryLabel)}</span>` : "";
  const date = fullArticle.date ? `<span>${escHtml(fullArticle.date)}</span>` : "";
  const mins = fullArticle.readMins ? `<span>${escHtml(fullArticle.readMins)} min read</span>` : "";
  return [
    `<article class="ncw-ssr-article" data-ssr-article="${escAttr(fullArticle.id)}">`,
    `<nav aria-label="Breadcrumb" class="blog-kicker"><a href="/">Home</a> / <a href="/blog/">Journal</a> / ${escHtml(fullArticle.short || "Guide")}</nav>`,
    `<h1>${escHtml(fullArticle.title)}</h1>`,
    fullArticle.excerpt ? `<p class="lede">${escHtml(fullArticle.excerpt)}</p>` : "",
    `<p class="article-meta">${[cat, date, mins].filter(Boolean).join(" · ")}</p>`,
    secHtml,
    `<aside class="ncw-ssr-cta"><h2>Need a custom logo &amp; brand identity package?</h2><p>Fixed packages from $99 (USD/GBP/AUD/AED/EUR), 24–48h first concepts, editable AI/SVG/EPS/PDF vector files &amp; 100% copyright transfer.</p><p><a class="btn-primary" href="/logo-design/#brief-builder">Compare Packages &amp; Order Logo →</a> <a class="btn-primary btn--ghost" href="/logo-design/">Explore Logo Design Studio</a></p></aside>`,
    `</article>`
  ].filter(Boolean).join("\n");
}

function imageMetaTags(seo) {
  const parts = [];
  if (seo.imageType) parts.push(`<meta property="og:image:type" content="${escAttr(seo.imageType)}" />`);
  if (seo.imageWidth) parts.push(`<meta property="og:image:width" content="${seo.imageWidth}" />`);
  if (seo.imageHeight) parts.push(`<meta property="og:image:height" content="${seo.imageHeight}" />`);
  if (seo.imageAlt) parts.push(`<meta property="og:image:alt" content="${escAttr(seo.imageAlt)}" />`);
  if (seo.imageAlt) parts.push(`<meta name="twitter:image:alt" content="${escAttr(seo.imageAlt)}" />`);
  return parts.length ? parts.join("\n") + "\n" : "";
}

export function applySeoFallback(html, seo) {
  let out = String(html);
  out = out.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escAttr(seo.title)}</title>`);
  out = out.replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${escAttr(seo.description)}" />`);
  if (seo.robots) {
    if (/<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i.test(out)) {
      out = out.replace(/<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i, `<meta name="robots" content="${escAttr(seo.robots)}" />`);
    } else {
      out = out.replace(/<\/head>/i, `<meta name="robots" content="${escAttr(seo.robots)}" />\n</head>`);
    }
  }
  out = out.replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, `<link rel="canonical" href="${escAttr(seo.url)}" />`);
  out = out.replace(/<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${escAttr(seo.url)}" />`);
  out = out.replace(/<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:type" content="${escAttr(seo.ogType)}" />`);
  out = out.replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${escAttr(seo.ogTitle)}" />`);
  out = out.replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${escAttr(seo.description)}" />`);
  out = out.replace(/<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:image" content="${escAttr(seo.image)}" />`);
  out = out.replace(/<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:title" content="${escAttr(seo.ogTitle)}" />`);
  out = out.replace(/<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:description" content="${escAttr(seo.description)}" />`);
  out = out.replace(/<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:image" content="${escAttr(seo.image)}" />`);
  /* Static pages ship og-cover dimensions (jpeg 1200x630); deep links swap in
     the article/tool image, so stale type/size/alt tags must not survive. */
  out = out.replace(/<meta\s+(?:property|name)="(?:og:image:(?:type|width|height|alt)|twitter:image:alt)"[^>]*\/?>/gi, "");
  out = out.replace(/<script\s+type="application\/ld\+json"([^>]*)>/gi, '<script type="application/ld+json-baseline" data-ncw-parked="1"$1>');
  out = out.replace(/<\/head>/i, `${imageMetaTags(seo)}<script type="application/ld+json" id="${seo.schemaId}">${safeJsonLd(seo.schema)}</script>\n</head>`);
  if (seo.ssrArticleHtml) {
    /* Replace the hub <h1> with a paragraph so the deep-linked article has exactly one <h1>. */
    out = out.replace(/<h1>([\s\S]*?)<\/h1>/i, `<p class="blog-hub-headline">$1</p>`);
    out = out.replace(/(<main\b[^>]*id="blog-main"[^>]*>)/i, `$1\n${seo.ssrArticleHtml}`);
  }
  return out;
}

function rewriteWithHtmlRewriter(response, seo) {
  const headers = new Headers(response.headers);
  if (seo.xRobotsTag) {
    headers.set("x-robots-tag", seo.xRobotsTag);
  }
  if (typeof HTMLRewriter !== "undefined") {
    let rewriter = new HTMLRewriter()
      .on("title", { element(el) { el.setInnerContent(seo.title); } })
      .on('meta[name="description"]', { element(el) { el.setAttribute("content", seo.description); } })
      .on('link[rel="canonical"]', { element(el) { el.setAttribute("href", seo.url); } })
      .on('meta[property="og:url"]', { element(el) { el.setAttribute("content", seo.url); } })
      .on('meta[property="og:type"]', { element(el) { el.setAttribute("content", seo.ogType); } })
      .on('meta[property="og:title"]', { element(el) { el.setAttribute("content", seo.ogTitle); } })
      .on('meta[property="og:description"]', { element(el) { el.setAttribute("content", seo.description); } })
      .on('meta[property="og:image"]', { element(el) { el.setAttribute("content", seo.image); } })
      .on('meta[name="twitter:title"]', { element(el) { el.setAttribute("content", seo.ogTitle); } })
      .on('meta[name="twitter:description"]', { element(el) { el.setAttribute("content", seo.description); } })
      .on('meta[name="twitter:image"]', { element(el) { el.setAttribute("content", seo.image); } })
      .on('meta[property="og:image:type"]', { element(el) { el.remove(); } })
      .on('meta[property="og:image:width"]', { element(el) { el.remove(); } })
      .on('meta[property="og:image:height"]', { element(el) { el.remove(); } })
      .on('meta[property="og:image:alt"]', { element(el) { el.remove(); } })
      .on('meta[name="twitter:image:alt"]', { element(el) { el.remove(); } })
      .on('script[type="application/ld+json"]', {
        element(el) {
          el.setAttribute("type", "application/ld+json-baseline");
          el.setAttribute("data-ncw-parked", "1");
        }
      })
      .on("head", {
        element(el) {
          el.append(`${imageMetaTags(seo)}<script type="application/ld+json" id="${seo.schemaId}">${safeJsonLd(seo.schema)}</script>`, { html: true });
        }
      });
    if (seo.robots) {
      rewriter = rewriter.on('meta[name="robots"]', { element(el) { el.setAttribute("content", seo.robots); } });
    }
    if (seo.ssrArticleHtml) {
      rewriter = rewriter
        .on("#blog-main h1", { element(el) { el.tagName = "p"; el.setAttribute("class", "blog-hub-headline"); } })
        .on("#blog-main", { element(el) { el.prepend(seo.ssrArticleHtml, { html: true }); } });
    }
    const transformed = rewriter.transform(new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers
    }));
    return transformed;
  }
  return response.text().then((html) => new Response(applySeoFallback(html, seo), {
    status: response.status,
    statusText: response.statusText,
    headers
  }));
}

async function fetchJsonAsset(context, url, assetPath) {
  if (!context?.env?.ASSETS?.fetch) return null;
  try {
    const res = await context.env.ASSETS.fetch(new URL(assetPath, url));
    if (!res || !res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const host = url.hostname.toLowerCase();

  if (host.startsWith("www.")) {
    const target = new URL(url);
    target.hostname = host.slice(4);
    return Response.redirect(target.toString(), 301);
  }

  if (LEGACY_PROD_HOSTS.has(host)) {
    const target = new URL(ORIGIN);
    target.pathname = url.pathname;
    target.search = url.search;
    return Response.redirect(target.toString(), 301);
  }

  const isPreviewHost = host.endsWith(".pages.dev");
  // Preview deployments must not expose production APIs/secrets surface.
  if (isPreviewHost && host !== "natwar-creative-world.pages.dev" && url.pathname.startsWith("/api/")) {
    return new Response(JSON.stringify({ ok: false, error: "API disabled on preview deployments" }),
      { status: 403, headers: { "content-type": "application/json", "x-robots-tag": "noindex, nofollow" } });
  }
  const finalizePreview = (res) => {
    if (!isPreviewHost) return res;
    const headers = new Headers(res.headers);
    headers.set("x-robots-tag", "noindex, nofollow");
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
  };

  if (url.pathname === "/") {
    const asset = new URL("/home/index.html", url);
    asset.search = url.search;
    const response = await context.env.ASSETS.fetch(asset);
    if (response.headers.has("x-robots-tag")) {
      const headers = new Headers(response.headers);
      headers.delete("x-robots-tag");
      return finalizePreview(new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers
      }));
    }
    return finalizePreview(response);
  }

  const toolId = (url.pathname === "/tools" || url.pathname === "/tools/" || url.pathname === "/tools/index.html")
    ? url.searchParams.get("tool")
    : null;
  if (toolId) {
    const response = await context.next();
    if (response.ok && (response.headers.get("content-type") || "").includes("text/html")) {
      const toolsMap = await fetchJsonAsset(context, url, "/data/seo-tools.json");
      const tool = toolsMap && toolsMap[toolId];
      if (tool) return finalizePreview(rewriteWithHtmlRewriter(response, buildToolSeo(toolId, tool)));
    }
    return finalizePreview(response);
  }

  const articleId = (url.pathname === "/blog" || url.pathname === "/blog/" || url.pathname === "/blog/index.html")
    ? url.searchParams.get("article")
    : null;
  if (articleId) {
    const response = await context.next();
    if (response.ok && (response.headers.get("content-type") || "").includes("text/html")) {
      const shard = await fetchJsonAsset(context, url, `/data/seo-articles-${fnv1aShard(articleId)}.json`);
      const article = shard && shard[articleId];
      if (article) {
        const seo = buildArticleSeo(articleId, article);
        if (CURATED_ARTICLE_IDS.has(articleId)) {
          seo.robots = "index, follow, max-image-preview:large, max-snippet:-1";
          const chunk = await fetchJsonAsset(context, url, "/data/articles/bodies/chunk-450.json");
          const full = Array.isArray(chunk)
            ? chunk.find((item) => item && item.id === articleId)
            : (chunk && Object.values(chunk).find((item) => item && item.id === articleId));
          if (full) {
            seo.ssrArticleHtml = buildSsrArticleHtml(full);
          }
        } else {
          seo.robots = "noindex, follow";
          seo.xRobotsTag = "noindex, follow";
        }
        return finalizePreview(rewriteWithHtmlRewriter(response, seo));
      }
      /* Unknown article ID: never index thin/blank hub shells on query URLs. */
      const headers = new Headers(response.headers);
      headers.set("x-robots-tag", "noindex, follow");
      return finalizePreview(new Response(response.body, { status: response.status, statusText: response.statusText, headers }));
    }
    return finalizePreview(response);
  }

  return finalizePreview(await context.next());
}
