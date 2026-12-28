#!/usr/bin/env node
/**
 * Unit tests for functions/_middleware.js:
 * - www -> apex 301 redirect preserving path + query
 * - "/" -> /home/index.html rewrite stripping x-robots-tag
 * - /tools/?tool=<id> deep-link head & JSON-LD rewrite
 * - /blog/?article=<id> deep-link head & JSON-LD rewrite
 *
 * Run: node --test scripts/test-middleware.mjs
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { onRequest, fnv1aShard } from "../functions/_middleware.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

function makeAssets() {
  return {
    async fetch(urlOrReq) {
      const u = urlOrReq instanceof URL ? urlOrReq : new URL(typeof urlOrReq === "string" ? urlOrReq : urlOrReq.url);
      const rel = u.pathname.replace(/^\//, "");
      const filePath = path.join(ROOT, rel);
      if (!fs.existsSync(filePath)) return new Response("Not Found", { status: 404 });
      const body = fs.readFileSync(filePath, "utf8");
      const headers = new Headers({
        "content-type": rel.endsWith(".json") ? "application/json" : "text/html; charset=utf-8"
      });
      if (rel.startsWith("home/")) headers.set("x-robots-tag", "noindex, follow");
      return new Response(body, { status: 200, headers });
    }
  };
}

test("www host redirects 301 to apex preserving path and query", async () => {
  const res = await onRequest({
    request: new Request("https://www.natwarrathore.in/tools/?tool=qr-code-generator"),
    env: { ASSETS: makeAssets() },
    next: () => new Response("next")
  });
  assert.equal(res.status, 301);
  assert.equal(res.headers.get("location"), "https://natwarrathore.in/tools/?tool=qr-code-generator");
});

test("root path rewrites to /home/index.html and strips x-robots-tag", async () => {
  const res = await onRequest({
    request: new Request("https://natwarrathore.in/"),
    env: { ASSETS: makeAssets() },
    next: () => new Response("next")
  });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("x-robots-tag"), null);
  const body = await res.text();
  assert.match(body, /<link rel="canonical" href="https:\/\/natwarrathore\.in\/"/);
});

test("tool deep link rewrites canonical, title, OG, and parks baseline schema", async () => {
  const toolsHtml = read("tools/index.html");
  const res = await onRequest({
    request: new Request("https://natwarrathore.in/tools/?tool=ai-caption-hashtag-generator"),
    env: { ASSETS: makeAssets() },
    next: async () => new Response(toolsHtml, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } })
  });
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /<link rel="canonical" href="https:\/\/natwarrathore\.in\/tools\/\?tool=ai-caption-hashtag-generator"/);
  assert.match(html, /<meta property="og:url" content="https:\/\/natwarrathore\.in\/tools\/\?tool=ai-caption-hashtag-generator"/);
  assert.match(html, /id="ncw-tool-schema"/);
  assert.match(html, /"@type":"WebApplication"/);
  assert.match(html, /<meta property="og:image:type" content="image\/jpeg" \/>/);
  assert.match(html, /<meta property="og:image:width" content="1200" \/>/);
  assert.doesNotMatch(html, /<meta property="og:image:alt" content="Creator Lab/);
  assert.match(html, /application\/ld\+json-baseline/);
});

test("legacy production pages.dev host redirects 301 to apex domain", async () => {
  const res = await onRequest({
    request: new Request("https://natwar-creative-world.pages.dev/logo-design/?ref=old"),
    env: { ASSETS: makeAssets() },
    next: () => new Response("next")
  });
  assert.equal(res.status, 301);
  assert.equal(res.headers.get("location"), "https://natwarrathore.in/logo-design/?ref=old");
});

test("preview pages.dev host adds X-Robots-Tag noindex, nofollow", async () => {
  const res = await onRequest({
    request: new Request("https://preview-123.natwar-creative-world.pages.dev/logo-design/"),
    env: { ASSETS: makeAssets() },
    next: async () => new Response("<html><head></head><body>ok</body></html>", { status: 200, headers: { "content-type": "text/html; charset=utf-8" } })
  });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("x-robots-tag"), "noindex, nofollow");
});

test("curated flagship guide renders SSR article body, single H1, indexable meta, and BlogPosting schema", async () => {
  const blogHtml = read("blog/index.html");
  const articleId = "logo-and-brand-packages-for-uk-startups-pricing-and-files";
  const shardPath = path.join(ROOT, `data/seo-articles-${fnv1aShard(articleId)}.json`);
  assert.ok(fs.existsSync(shardPath), "article shard file exists");

  const res = await onRequest({
    request: new Request(`https://natwarrathore.in/blog/?article=${articleId}`),
    env: { ASSETS: makeAssets() },
    next: async () => new Response(blogHtml, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } })
  });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("x-robots-tag"), null);
  const html = await res.text();
  assert.match(html, new RegExp(`<link rel="canonical" href="https://natwarrathore\\.in/blog/\\?article=${articleId}"`));
  assert.match(html, /<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" \/>/);
  assert.match(html, /<meta property="og:type" content="article"/);
  assert.match(html, /id="ncw-blog-schema"/);
  assert.match(html, /"@type":"BlogPosting"/);
  assert.match(html, /class="ncw-ssr-article"/);
  assert.equal((html.match(/<h1[\s>]/gi) || []).length, 1, "exactly one H1 on SSR article");
  assert.match(html, /<a class="btn-primary" href="\/logo-design\/#brief-builder">/);
});

test("non-curated templated article is served with noindex, follow", async () => {
  const blogHtml = read("blog/index.html");
  const articleId = "reels-hook-first-editing-for-doctors-clinics-master-clinic-reels";
  const res = await onRequest({
    request: new Request(`https://natwarrathore.in/blog/?article=${articleId}`),
    env: { ASSETS: makeAssets() },
    next: async () => new Response(blogHtml, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } })
  });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("x-robots-tag"), "noindex, follow");
  const html = await res.text();
  assert.match(html, /<meta name="robots" content="noindex, follow" \/>/);
  assert.doesNotMatch(html, /class="ncw-ssr-article"/);
  assert.match(html, /"@type":"BlogPosting"/);
});
