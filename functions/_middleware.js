/* Edge routing & SEO middleware for Cloudflare Pages:
   1. 301s the www host to the apex canonical host, preserving path + query.
   2. Rewrites "/" to "/home/index.html" and strips the /home/* noindex header.
   3. Rewrites head metadata (title, description, canonical, OG/Twitter, JSON-LD)
      for deep-linked /tools/?tool=<id> and /blog/?article=<id> requests so
      non-JS crawlers, social scrapers, and AI citation bots see per-URL SEO. */

const ORIGIN = "https://natwarrathore.in";
const DEFAULT_OG_IMAGE = `${ORIGIN}/media/og-cover.jpg`;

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
          offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
          inLanguage: "en-IN",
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
          inLanguage: "en-IN",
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
  return out;
}

function rewriteWithHtmlRewriter(response, seo) {
  if (typeof HTMLRewriter !== "undefined") {
    return new HTMLRewriter()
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
      })
      .transform(response);
  }
  return response.text().then((html) => new Response(applySeoFallback(html, seo), {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers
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

  if (url.hostname.startsWith("www.")) {
    const target = new URL(url);
    target.hostname = url.hostname.slice(4);
    return Response.redirect(target.toString(), 301);
  }

  if (url.pathname === "/") {
    const asset = new URL("/home/index.html", url);
    asset.search = url.search;
    const response = await context.env.ASSETS.fetch(asset);
    if (response.headers.has("x-robots-tag")) {
      const headers = new Headers(response.headers);
      headers.delete("x-robots-tag");
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers
      });
    }
    return response;
  }

  const toolId = (url.pathname === "/tools" || url.pathname === "/tools/" || url.pathname === "/tools/index.html")
    ? url.searchParams.get("tool")
    : null;
  if (toolId) {
    const response = await context.next();
    if (response.ok && (response.headers.get("content-type") || "").includes("text/html")) {
      const toolsMap = await fetchJsonAsset(context, url, "/data/seo-tools.json");
      const tool = toolsMap && toolsMap[toolId];
      if (tool) return rewriteWithHtmlRewriter(response, buildToolSeo(toolId, tool));
    }
    return response;
  }

  const articleId = (url.pathname === "/blog" || url.pathname === "/blog/" || url.pathname === "/blog/index.html")
    ? url.searchParams.get("article")
    : null;
  if (articleId) {
    const response = await context.next();
    if (response.ok && (response.headers.get("content-type") || "").includes("text/html")) {
      const shard = await fetchJsonAsset(context, url, `/data/seo-articles-${fnv1aShard(articleId)}.json`);
      const article = shard && shard[articleId];
      if (article) return rewriteWithHtmlRewriter(response, buildArticleSeo(articleId, article));
    }
    return response;
  }

  return context.next();
}
