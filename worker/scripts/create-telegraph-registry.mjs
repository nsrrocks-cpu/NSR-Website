/* One-time helper for Telegraph token rotation (see ../README.md).
 *
 * Creates a fresh, empty MarketPulse registry page under YOUR NEW Telegraph
 * account and prints only the new registry page path — never the token.
 *
 * Usage (run locally, token stays in your shell environment):
 *   MP_TELEGRAPH_TOKEN=<new-account-token> node scripts/create-telegraph-registry.mjs
 *
 * Then set in Cloudflare Pages (Settings -> Variables and Secrets):
 *   MP_TELEGRAPH_TOKEN    = the same new token, as a Secret
 *   MP_TELEGRAPH_REGISTRY = the registry path printed by this script
 *
 * Preferred alternative: skip Telegraph entirely and bind MP_AI_KV
 * (see README) — then no token is needed anywhere.
 */

const token = String(process.env.MP_TELEGRAPH_TOKEN || "").trim();
if (!token) {
  console.error("MP_TELEGRAPH_TOKEN environment variable is not set. Nothing done.");
  process.exit(1);
}

const emptyRegistry = { v: 2, pages: {}, global: { symbols: {}, updatedAt: 0 } };
const enc = Buffer.from(JSON.stringify(emptyRegistry), "utf8")
  .toString("base64")
  .replace(/\+/g, "-")
  .replace(/\//g, "_")
  .replace(/=+$/, "");

const body = new URLSearchParams({
  access_token: token,
  title: "MarketPulse AI server memory",
  author_name: "MarketPulse AI",
  content: JSON.stringify([{ tag: "pre", children: [enc] }])
});

const res = await fetch("https://api.telegra.ph/createPage", {
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded" },
  body: body.toString()
});
const j = await res.json().catch(() => null);
if (!res.ok || !j || !j.ok || !j.result || !j.result.path) {
  console.error("Telegraph createPage failed:", (j && j.error) || ("HTTP " + res.status));
  process.exit(1);
}

console.log("New registry page path (set as MP_TELEGRAPH_REGISTRY in Cloudflare Pages):");
console.log(j.result.path);
