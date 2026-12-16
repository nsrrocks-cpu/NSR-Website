#!/usr/bin/env node
/**
 * Submit updated URLs from sitemap-core.xml (or CLI args) to Bing/Yandex IndexNow.
 * Usage:
 *   node scripts/ping-indexnow.mjs --dry-run
 *   node scripts/ping-indexnow.mjs
 *   node scripts/ping-indexnow.mjs https://natwarrathore.in/tools/
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const HOST = "natwarrathore.in";
const KEY = "c7e4a92f1d8b4063a5f9e2c1b7d4a803";
const KEY_LOCATION = `https://${HOST}/${KEY}.txt`;
const DRY_RUN = process.argv.includes("--dry-run");
const cliUrls = process.argv.slice(2).filter((a) => a.startsWith("https://"));

let urlList = cliUrls;
if (!urlList.length) {
  const xml = fs.readFileSync(path.join(ROOT, "sitemap-core.xml"), "utf8");
  urlList = [...xml.matchAll(/<loc>(https:\/\/[^<]+)<\/loc>/g)].map((m) => m[1]);
}

const payload = {
  host: HOST,
  key: KEY,
  keyLocation: KEY_LOCATION,
  urlList
};

if (DRY_RUN) {
  console.log("IndexNow dry run:", JSON.stringify(payload, null, 2));
  process.exit(0);
}

const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify(payload)
});

console.log(`IndexNow response: HTTP ${res.status} (${urlList.length} URLs submitted)`);
if (!res.ok) {
  console.error(await res.text());
  process.exit(1);
}
