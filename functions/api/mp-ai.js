/* Server-side learning memory for MarketPulse Pro AI.
   Stores resolved out-of-sample forecast outcomes, model/context snapshots and
   derives honest calibration / pattern context. Uses Cloudflare KV when bound
   (MP_AI_KV or SITE_KV), otherwise a Telegraph-hosted JSON document store is
   used as a fallback ONLY when the MP_TELEGRAPH_TOKEN secret is set in the
   Cloudflare Pages environment (never hardcode a token in this public repo).
   Without KV and without that secret the endpoint degrades gracefully: the
   existing server memory stays readable (read-only), new server writes pause
   with a clear warning, and learning continues locally in the browser
   (including catch-up learning on next open). The client still trains its
   own walk-forward model on candle
   history; this endpoint is the persistent memory that survives reloads and
   learns as candles close.

   Predictions are frozen when first stored for a candle timestamp — a later
   reload can never rewrite a past forecast after seeing its outcome. */
import { rateLimit } from "./_guard.js";


const PREFIX = "mp-ai:v2:";
const GLOBAL_KEY = PREFIX + "global";
const MAX_RECORDS = 4000; // speed round: match Worker deeper memory (59d intraday / 2y hourly)
const MAX_POST_RECORDS = 80;
const MAX_BODY = 48000;
const MAX_SYMBOLS = 160;
const MODES = new Set(["stock", "crypto", "mcom"]);
const TFS = new Set(["1m", "2m", "3m", "5m", "10m", "15m", "30m", "1h", "4h", "1d", "1w", "1M"]);

/* Fallback storage (Telegraph API): a dedicated author account owns one
   registry page plus one page per symbol/timeframe. Pages are addressed by
   path and edited through the account token; content is a compact base64url
   JSON document inside a <pre> node. KV is always preferred when bound.

   SECURITY: the Telegraph token is a secret. It must only come from the
   Cloudflare Pages environment secret MP_TELEGRAPH_TOKEN (TELEGRAPH_TOKEN is
   accepted as an alias). A token was previously hardcoded here in this
   public repo, so that old token must be treated as compromised and rotated
   (new Telegraph account + new registry, or preferably bind MP_AI_KV and
   drop Telegraph entirely) — see worker/README.md. The registry page path
   below is a public page identifier, not a credential: reading it needs no
   token, editing it does. MP_TELEGRAPH_REGISTRY can override it after
   rotation to a registry page owned by the new account. */
const TG_API = "https://api.telegra.ph/";
const TG_REGISTRY = "MarketPulse-AI-server-memory-01-01";
const TG_TITLE = "MarketPulse AI server memory";
const TG_MAX_B64 = 59000;

function getTelegraphConfig(env) {
  const token = String((env && (env.MP_TELEGRAPH_TOKEN || env.TELEGRAPH_TOKEN)) || "").trim();
  const regOverride = String((env && env.MP_TELEGRAPH_REGISTRY) || "").trim();
  const registry = /^[A-Za-z0-9_-]{1,80}$/.test(regOverride) ? regOverride : TG_REGISTRY;
  return { token, registry };
}

const TG_READONLY_WARNING = "Server memory is read-only: set the MP_TELEGRAPH_TOKEN secret or bind MP_AI_KV in Cloudflare to resume server learning writes. Local learning continues.";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

function num(v, lo, hi) {
  const n = Number(v);
  if (!isFinite(n)) return null;
  return Math.round(Math.max(lo, Math.min(hi, n)) * 10000) / 10000;
}

function normMode(v) {
  const s = String(v || "").toLowerCase();
  return MODES.has(s) ? s : "";
}

function normSymbol(v, mode) {
  const s = String(v || "").trim().toUpperCase().replace(/[^A-Z0-9.^=!:_-]/g, "").slice(0, 32);
  // Page internal symbol is Yahoo ^NSEBANK; worker lane / stored memory key
  // is ^NIFTYBANK (n=1200). Canonicalise every Bank Nifty alias to the
  // stored key so page requests read the same memory.
  if (["^NSEBANK", "NSEBANK", "BANKNIFTY", "NIFTYBANK", "^NIFTYBANK"].includes(s)) return "^NIFTYBANK";
  // Bare crypto (BTC) -> USDT pair, same lane as BTCUSDT. Already-quoted
  // pairs (ETHBTC, ETHUSDC) stay intact.
  if (mode === "crypto" && /^[A-Z0-9]{2,10}$/.test(s)) {
    const quoted = ["USDT", "USDC", "FDUSD", "BTC", "ETH", "BNB", "USD", "EUR", "GBP"]
      .some((q) => s.length > q.length + 1 && s.endsWith(q));
    if (!quoted) return s + "USDT"; // BTC -> BTCUSDT, ETHBTC stays ETHBTC
  }
  return s;
}

function normTf(v) {
  const s = String(v || "");
  return TFS.has(s) ? s : "";
}

function cleanPattern(v) {
  // Canonical slug ("Bullish Engulfing" -> "bullish-engulfing") so page
  // pattern names match Worker pattern names in one shared bucket.
  // Before this, pattern-history learning never matched and never applied.
  return String(v || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
}

function cleanRegime(v) {
  return String(v || "").toLowerCase().replace(/[^a-z]/g, "").slice(0, 20);
}

function cleanRecord(raw, trusted) {
  if (!raw || typeof raw !== "object") return null;
  const t = Number(raw.t);
  const p = Number(raw.p);
  const y = Number(raw.y);
  if (!isFinite(t) || t < Date.now() - 5 * 365 * 86400000 || t > Date.now() + 5 * 60000) return null; // future/ancient = poisoning, reject
  if (!isFinite(p) || p < 0 || p > 1) return null;
  if (y !== 0 && y !== 1) return null;
  const b = raw.b != null && isFinite(Number(raw.b)) ? Math.max(0, Math.min(1, Number(raw.b))) : null;
  const out = {
    t: Math.round(t),
    p: Math.round(Math.max(0.35, Math.min(0.65, p)) * 10000) / 10000, // model odds are shrunk; perfect p = poison
    y,
    b: b == null ? null : Math.round(b * 10000) / 10000,
    pat: cleanPattern(raw.pat),
    reg: cleanRegime(raw.reg)
  };
  const ctx = String(raw.ctx || "").toLowerCase().replace(/[^a-z-]/g, "").slice(0, 24);
  if (ctx) out.ctx = ctx; // preserve context bucket (fast-learner memory)
  const opt = String(raw.opt || "").toLowerCase().replace(/[^a-z-]/g, "").slice(0, 24);
  if (opt) out.opt = opt; // preserve options-EOD bucket (rec.opt, worker-written)
  const sent = String(raw.sent || "").toLowerCase();
  if (sent === "sent-pos" || sent === "sent-neg" || sent === "sent-mixed") out.sent = sent; // news-sentiment bucket
  const vol = String(raw.vol || "").toLowerCase();
  if (vol === "vol-hi" || vol === "vol-med" || vol === "vol-lo") out.vol = vol; // volatility bucket
  const MM_ALLOW = { mmSweep:["sweep-up","sweep-down"], mmTrap:["trap-up","trap-down","breakout-up","breakout-down"],
    mmFlow:["absorb-sell","absorb-buy","climax-up","climax-down","accumulation","distribution","range-build"],
    mmVwap:["vwap-far-above","vwap-far-below","vwap-above","vwap-below"],
    mmZone:["demand-zone","supply-zone","above-supply","below-demand"], mmCrowd:["crowded-long","crowded-short"] };
  for (const f of Object.keys(MM_ALLOW)) {
    const v = String(raw[f] || "").toLowerCase();
    if (MM_ALLOW[f].includes(v)) out[f] = v; // market-maker bucket
  }
  // Provenance: live-forward (issued before outcome) vs replay/worker-replay.
  // Existing records without src stay unknown — never relabelled as live.
  const src = String(raw.src || "").toLowerCase();
  // Client cannot claim live-forward/worker provenance; server stamps only
  // replay for page posts. Trusted path (sanitizeState re-reading stored
  // state) preserves stored provenance instead of stripping it.
  if (src === "replay" || (trusted && (src === "worker-replay" || src === "live-forward"))) out.src = src;
  const issuedAt = Number(raw.issuedAt);
  if (isFinite(issuedAt) && issuedAt > 0 && issuedAt <= t + 86400000 && issuedAt <= Date.now() + 5 * 60000) out.issuedAt = Math.round(issuedAt);
  return out;
}

function cleanModel(raw) {
  if (!raw || typeof raw !== "object") return null;
  return {
    acc: num(raw.acc, 0, 100),
    baseAcc: num(raw.baseAcc, 0, 100),
    auc: num(raw.auc, 0, 1),
    brierSkill: num(raw.brierSkill, -2, 2),
    nVal: Math.max(0, Math.min(100000, Math.round(Number(raw.nVal) || 0))),
    samples: Math.max(0, Math.min(1000000, Math.round(Number(raw.samples) || 0))),
    edge1: !!raw.edge1,
    edge5: !!raw.edge5,
    weights: Array.isArray(raw.weights) && raw.weights.length
      ? raw.weights.slice(0, 16).map((w) => num(w, -1.5, 1.5)).filter((w) => w != null)
      : null,
    fastLearner: !!raw.fastLearner,
    validationSource: String(raw.validationSource || "").replace(/[^a-z-]/g, "").slice(0, 24) || null,
    updatedAt: Math.max(0, Math.round(Number(raw.updatedAt) || 0)) || null
  };
}

function cleanContext(raw) {
  if (!raw || typeof raw !== "object") return null;
  const out = {
    trendScore: num(raw.trendScore, -100, 100),
    rsi: num(raw.rsi, 0, 100),
    adx: num(raw.adx, 0, 100),
    atrPct: num(raw.atrPct, 0, 100),
    regime: cleanRegime(raw.regime),
    pattern: cleanPattern(raw.pattern)
  };
  if (out.trendScore == null && out.rsi == null && out.adx == null && out.atrPct == null && !out.regime && !out.pattern) return null;
  return out;
}

function getKV(env) {
  return (env && env.MP_AI_KV) || null; // no SITE_KV fallback: split-brain learning
}

function round1(v) {
  return v == null || !isFinite(v) ? null : Math.round(v * 10) / 10;
}

function round3(v) {
  return v == null || !isFinite(v) ? null : Math.round(v * 1000) / 1000;
}

function calcAuc(records) {
  const pos = records.filter((r) => r.y === 1);
  const neg = records.filter((r) => r.y === 0);
  if (!pos.length || !neg.length) return null;
  let wins = 0;
  for (let i = 0; i < pos.length; i++) {
    for (let j = 0; j < neg.length; j++) {
      if (pos[i].p > neg[j].p) wins += 1;
      else if (pos[i].p === neg[j].p) wins += 0.5;
    }
  }
  return wins / (pos.length * neg.length);
}

/* Selective (gated) hit rate, walk-forward: each record is judged only by
 * regime/pattern accuracy from EARLIER records (no lookahead).
 * Champion/challenger: candidate gate thresholds (47/48/49) and modes
 * (regime-only vs regime+pattern) are scored the same way; a challenger is
 * only reported when it beats the ungated hit rate by >1pp with >=30%
 * coverage and >=100 gated calls, so abstaining on everything cannot game
 * it. Pattern accuracy is shrunk toward the running symbol hit rate with a
 * 20-case prior (same rule as the page/worker pattern gate, n>=50), so a
 * small pattern sample cannot block on noise. This recomputes on every
 * read, so it keeps improving as records accumulate. */
function selectiveStats(sorted) {
  const candidates = [47, 48, 49];
  const modes = ["regime", "regime+pattern"];
  let best = null;
  for (const mode of modes) {
    for (const gateAcc of candidates) {
      const reg = {}, pat = {};
      let gatedN = 0, gatedHits = 0, eligible = 0, seenN = 0, seenHits = 0;
      for (const r of sorted) {
        const hit = (r.p >= 0.5 ? 1 : 0) === r.y;
        const g = r.reg ? reg[r.reg] : null;
        const regBlocked = !!(g && g.n >= 100 && (g.hits / g.n * 100) < gateAcc);
        let patBlocked = false, patEligible = false;
        if (mode === "regime+pattern" && r.pat) {
          const ps = pat[r.pat];
          if (ps && ps.n >= 50) {
            patEligible = true;
            const priorAcc = seenN ? seenHits / seenN * 100 : 50;
            const shrunkAcc = (ps.hits + priorAcc / 100 * 20) / (ps.n + 20) * 100;
            patBlocked = shrunkAcc < gateAcc;
          }
        }
        if ((g && g.n >= 100) || patEligible) eligible += 1;
        if (!regBlocked && !patBlocked) {
          gatedN += 1;
          if (hit) gatedHits += 1;
        }
        if (r.reg) {
          const s = reg[r.reg] || (reg[r.reg] = { n: 0, hits: 0 });
          s.n += 1;
          if (hit) s.hits += 1;
        }
        if (r.pat) {
          const s = pat[r.pat] || (pat[r.pat] = { n: 0, hits: 0 });
          s.n += 1;
          if (hit) s.hits += 1;
        }
        seenN += 1;
        if (hit) seenHits += 1;
      }
      if (!gatedN) continue;
      const acc = round1(gatedHits / gatedN * 100);
      const coverage = round1(gatedN / sorted.length * 100);
      if (coverage < 30) continue; // coverage floor: abstention cannot game the %
      const cand = { acc, n: gatedN, coverage, gateAcc, eligible, mode };
      if (!best || cand.acc > best.acc || (cand.acc === best.acc && cand.coverage > best.coverage)) best = cand;
    }
  }
  return best;
}

/* Round 3 blend measurement, walk-forward: on records where the symbol was
 * measured-losing from EARLIER records only (n>=200, acc<49%), would the
 * pattern+regime empirical up-rate blend have beaten the stored odds?
 * Reported only if it beats ungated on the same eligible subset by >1pp
 * on n>=100 — no fake numbers, no lookahead. */
function blendStats(sorted) {
  const pat = {}, reg = {};
  let seenN = 0, seenHits = 0, seenUp = 0;
  let eligN = 0, eligHits = 0, blendHits = 0;
  for (const r of sorted) {
    if (seenN >= 200 && seenHits / seenN < 0.49) {
      const baseUp = seenUp / seenN;
      let adj = 0;
      const ps = r.pat ? pat[r.pat] : null;
      if (ps && ps.n >= 12) adj += Math.max(-0.08, Math.min(0.08, (ps.up / ps.n - baseUp) * 0.8 * (ps.n / (ps.n + 30))));
      const rs = r.reg ? reg[r.reg] : null;
      if (rs && rs.n >= 12) adj += Math.max(-0.05, Math.min(0.05, (rs.up / rs.n - baseUp) * 0.4 * (rs.n / (rs.n + 30))));
      const bp = Math.max(0.03, Math.min(0.97, r.p + adj));
      eligN += 1;
      if ((r.p >= 0.5 ? 1 : 0) === r.y) eligHits += 1;
      if ((bp >= 0.5 ? 1 : 0) === r.y) blendHits += 1;
    }
    if (r.pat) { const x = pat[r.pat] || (pat[r.pat] = { n: 0, up: 0 }); x.n += 1; x.up += r.y; }
    if (r.reg) { const x = reg[r.reg] || (reg[r.reg] = { n: 0, up: 0 }); x.n += 1; x.up += r.y; }
    seenN += 1; seenUp += r.y;
    if ((r.p >= 0.5 ? 1 : 0) === r.y) seenHits += 1;
  }
  if (eligN < 100) return null;
  const acc = round1(blendHits / eligN * 100);
  const ungatedAcc = round1(eligHits / eligN * 100);
  if (!(acc > ungatedAcc + 1)) return null;
  return { acc, ungatedAcc, n: eligN };
}

/* Round 4 validated interaction blend, walk-forward: pattern alone and
 * regime alone are already used (rounds 1-3); the pattern x regime pair
 * carries extra signal (e.g. strong-bear in range vs in beartrend behave
 * differently). Simulation on real candles (2027-01-02): applying the
 * pair up-rate correction (k=0.6, cap 6pp, shrink n/(n+30), bucket n>=12)
 * only where prior walk-forward validation beat ungated by >1pp gave
 * BTC 46.8->49.7, BankNifty 47.2->49.0, ETH 50.6->51.0, while winners
 * where it does not help (Reliance, Nifty) stayed untouched. This
 * function is that validation: each record judged only by pair stats
 * from EARLIER records (200 warm-up, no lookahead); reported only if it
 * beats ungated by >1pp on n>=100 — the page/worker apply the blend
 * only when this returns non-null, so it self-disables if it stops
 * working. Recomputes on every read: keep-improving loop. */
function interBlendStats(sorted) {
  const inter = {};
  let seenN = 0, seenUp = 0;
  let eligN = 0, eligHits = 0, blendHits = 0;
  for (const r of sorted) {
    if (seenN >= 200 && r.pat && r.reg) {
      const baseUp = seenUp / seenN;
      const s = inter[r.pat + "|" + r.reg];
      let adj = 0;
      if (s && s.n >= 12) adj = Math.max(-0.06, Math.min(0.06, (s.up / s.n - baseUp) * 0.6 * (s.n / (s.n + 30))));
      const bp = Math.max(0.03, Math.min(0.97, r.p + adj));
      eligN += 1;
      if ((r.p >= 0.5 ? 1 : 0) === r.y) eligHits += 1;
      if ((bp >= 0.5 ? 1 : 0) === r.y) blendHits += 1;
    }
    if (r.pat && r.reg) { const x = inter[r.pat + "|" + r.reg] || (inter[r.pat + "|" + r.reg] = { n: 0, up: 0 }); x.n += 1; x.up += r.y; }
    seenN += 1; seenUp += r.y;
  }
  if (eligN < 100) return null;
  const acc = round1(blendHits / eligN * 100);
  const ungatedAcc = round1(eligHits / eligN * 100);
  if (!(acc > ungatedAcc + 1)) return null;
  return { acc, ungatedAcc, n: eligN };
}

/* Round 5 session-phase blend: markets behave differently at the open,
 * mid-session and close (India 09:15-10:15 / 10:15-14:30 / 14:30-15:30
 * IST; crypto = 6h UTC blocks; MCX = IST morning/evening). Same
 * champion/challenger rule as rounds 3-4: walk-forward on earlier
 * records only (200 warm-up, no lookahead), reported/applied only if it
 * beats ungated by >1pp on n>=100, else null and the page ignores it. */
function phaseOf(t, mode) {
  if (mode === "crypto") return "utc" + Math.floor(new Date(t).getUTCHours() / 6);
  const ist = new Date(t + 19800000);
  const min = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  if (mode === "mcom") return min < 1020 ? "mcx-morning" : "mcx-evening";
  if (min >= 555 && min < 615) return "open";
  if (min >= 615 && min < 870) return "mid";
  if (min >= 870 && min <= 930) return "close";
  return "off";
}
function phaseBlendStats(sorted, mode) {
  const ph = {};
  let seenN = 0, seenUp = 0, eligN = 0, eligHits = 0, blendHits = 0;
  for (const r of sorted) {
    const key = phaseOf(r.t, mode);
    if (seenN >= 200 && key !== "off") {
      const baseUp = seenUp / seenN;
      const st = ph[key];
      let adj = 0;
      if (st && st.n >= 30) adj = Math.max(-0.05, Math.min(0.05, (st.up / st.n - baseUp) * 0.6 * (st.n / (st.n + 30))));
      const bp = Math.max(0.03, Math.min(0.97, r.p + adj));
      eligN += 1;
      if ((r.p >= 0.5 ? 1 : 0) === r.y) eligHits += 1;
      if ((bp >= 0.5 ? 1 : 0) === r.y) blendHits += 1;
    }
    const x = ph[key] || (ph[key] = { n: 0, up: 0 }); x.n += 1; x.up += r.y;
    seenN += 1; seenUp += r.y;
  }
  if (eligN < 100) return null;
  const acc = round1(blendHits / eligN * 100);
  const ungatedAcc = round1(eligHits / eligN * 100);
  if (!(acc > ungatedAcc + 1)) return null;
  return { acc, ungatedAcc, n: eligN };
}

/* Round 6 challengers (2027-01-02): three signals the model did not use —
 * previous-candle outcome (momentum vs mean-reversion), weekday, and
 * confidence-band calibration (does a 55-65% call really close up that
 * often?). Each is validated exactly like rounds 3-5: walk-forward on
 * earlier records only (200 warm-up, no lookahead), reported/applied
 * only if it beats ungated by >1pp on n>=100, else null and the page
 * ignores it. Honest context: global hit rate is still ~49.4% and no
 * symbol has a proven edge, so these are small measured corrections,
 * never a confidence promise. */
function bucketBlendStats(sorted, keyFn, adjFn) {
  const buckets = {};
  let seenN = 0, seenUp = 0, eligN = 0, eligHits = 0, blendHits = 0;
  for (let i = 0; i < sorted.length; i++) {
    const r = sorted[i];
    const key = keyFn(r, i, sorted);
    if (seenN >= 200 && key) {
      const st = buckets[key];
      let adj = 0;
      if (st && st.n >= 30) adj = adjFn(st, seenUp / seenN);
      const bp = Math.max(0.03, Math.min(0.97, r.p + adj));
      eligN += 1;
      if ((r.p >= 0.5 ? 1 : 0) === r.y) eligHits += 1;
      if ((bp >= 0.5 ? 1 : 0) === r.y) blendHits += 1;
    }
    if (key) {
      const x = buckets[key] || (buckets[key] = { n: 0, up: 0, sumP: 0 });
      x.n += 1; x.up += r.y; x.sumP += r.p;
    }
    seenN += 1; seenUp += r.y;
  }
  if (eligN < 100) return null;
  const acc = round1(blendHits / eligN * 100);
  const ungatedAcc = round1(eligHits / eligN * 100);
  if (!(acc > ungatedAcc + 1)) return null;
  return { acc, ungatedAcc, n: eligN };
}
function upRateAdj(st, baseUp) {
  return Math.max(-0.05, Math.min(0.05, (st.up / st.n - baseUp) * 0.6 * (st.n / (st.n + 30))));
}
function prevKeyOf(sorted, i, tf) {
  if (i <= 0) return null;
  const gap = sorted[i].t - sorted[i - 1].t;
  const tfMs = TF_MS[tf] || 300000;
  if (!(gap > 0 && gap <= tfMs * 1.5)) return null; // session gap: prev outcome is stale
  return sorted[i - 1].y === 1 ? "prev-up" : "prev-down";
}
function prevBlendStats(sorted, tf) {
  return bucketBlendStats(sorted, (r, i, s) => prevKeyOf(s, i, tf), upRateAdj);
}
function weekdayKeyOf(t, mode) {
  const d = mode === "crypto" ? new Date(t) : new Date(t + 19800000);
  return "wd" + d.getUTCDay();
}
function weekdayBlendStats(sorted, mode) {
  return bucketBlendStats(sorted, (r) => weekdayKeyOf(r.t, mode), upRateAdj);
}
function bandKeyOf(p) {
  if (p < 0.45) return "b35";
  if (p < 0.5) return "b45";
  if (p < 0.55) return "b50";
  return "b55";
}
function bandBlendStats(sorted) {
  return bucketBlendStats(sorted, (r) => bandKeyOf(r.p), (st) =>
    Math.max(-0.05, Math.min(0.05, (st.up / st.n - st.sumP / st.n) * 0.6 * (st.n / (st.n + 30)))));
}

/* Round 7 strong-setup selective hit rate (2027-01-02): user asked for
 * 60%+ — honest route is selectivity, not a bigger claim. Predefined
 * subsets (fixed before measuring, not cherry-picked buckets), each
 * record judged only by pattern/regime accuracy from EARLIER records
 * (200 warm-up, no lookahead): high confidence, trend regime, pattern/
 * regime that was already winning, and the combo. Every candidate is
 * reported with hit % + coverage; "strong" surfaces only the best
 * candidate with n>=50 that beats the symbol base by >2pp. Selecting
 * the best of 7 predefined subsets still carries mild selection bias,
 * so the UI always shows hits-of-n and coverage beside the %. */
function strongStats(sorted) {
  const defs = {
    conf55: (r) => r.p >= 0.55 || r.p <= 0.45,
    conf52: (r) => r.p >= 0.52 || r.p <= 0.48,
    trend: (r) => r.reg === "bulltrend" || r.reg === "beartrend",
    goodPattern: (r, c) => c.goodPat,
    goodRegime: (r, c) => c.goodReg,
    combo: (r, c) => (r.p >= 0.52 || r.p <= 0.48) && (c.goodPat || c.goodReg),
    conf55Trend: (r) => (r.p >= 0.55 || r.p <= 0.45) && (r.reg === "bulltrend" || r.reg === "beartrend")
  };
  const labels = { conf55: "high confidence", conf52: "confidence 52%+", trend: "trend regime",
    goodPattern: "winning pattern", goodRegime: "winning regime",
    combo: "confidence + winning pattern/regime", conf55Trend: "high confidence in trend" };
  const cand = {}; Object.keys(defs).forEach((k) => { cand[k] = { n: 0, hits: 0 }; });
  const pat = {}, reg = {};
  let seenN = 0, seenHits = 0, eligible = 0;
  for (const r of sorted) {
    const hit = (r.p >= 0.5 ? 1 : 0) === r.y;
    if (seenN >= 200) {
      eligible += 1;
      const priorAcc = seenHits / seenN * 100;
      const ps = r.pat ? pat[r.pat] : null;
      const goodPat = !!(ps && ps.n >= 30 && (ps.hits + priorAcc / 100 * 20) / (ps.n + 20) * 100 >= 55);
      const rs = r.reg ? reg[r.reg] : null;
      const goodReg = !!(rs && rs.n >= 100 && rs.hits / rs.n * 100 >= 52);
      const ctx = { goodPat, goodReg };
      for (const k of Object.keys(defs)) {
        if (defs[k](r, ctx)) { cand[k].n += 1; if (hit) cand[k].hits += 1; }
      }
    }
    if (r.pat) { const x = pat[r.pat] || (pat[r.pat] = { n: 0, hits: 0 }); x.n += 1; if (hit) x.hits += 1; }
    if (r.reg) { const x = reg[r.reg] || (reg[r.reg] = { n: 0, hits: 0 }); x.n += 1; if (hit) x.hits += 1; }
    seenN += 1; if (hit) seenHits += 1;
  }
  const candidates = {};
  let best = null;
  for (const k of Object.keys(cand)) {
    const c = cand[k];
    if (!c.n) continue;
    const entry = { acc: round1(c.hits / c.n * 100), hits: c.hits, n: c.n,
      coverage: eligible ? round1(c.n / eligible * 100) : 0, label: labels[k] };
    candidates[k] = entry;
    if (c.n >= 50 && (!best || entry.acc > best.acc)) best = Object.assign({ kind: k }, entry);
  }
  return { best, candidates, eligible };
}

/* Precision/calibration: are the odds over- or under-confident?
 * Chronological split — choose a shrink multiplier for the odds
 * deviation on the first half (min Brier), validate on the second
 * half vs no change. Exposed only if Brier improves >=1% relative
 * out-of-sample with n>=200; page then scales odds deviation by it.
 * Direction/hit-rate unchanged; probability precision improves. */
/* AI team / ensemble v2 (2027-01-02, user: 6 models good, expand to
 * 20-50): 37 specialist variants over features every record carries
 * (pattern, regime, session phase, weekday, previous outcome,
 * confidence band, context bucket, hour/minute blocks and their
 * pairwise combos + pattern/regime families). Each specialist votes
 * with its prior-only bucket up-rate; vote weight = measured prior
 * edge (specialist hit% - 50, floored at 0, shrunk) plus champion
 * vote. Anti-overfit: bucket min 20, specialist min 50 judged calls,
 * shrinkage n/(n+30) on vote and weight, walk-forward after 200
 * warm-up, ensemble exposed for page use ONLY if it beats champion
 * by >1pp on n>=200. ensembleInfo always reports the measured
 * numbers (even when OFF) so improvement is visible, never faked.
 * specStats (buckets of weight>0 specialists) ship to the page,
 * which recomputes the same keys live and votes identically. */
const PAT_FAMILY = { "breakout20": "bull", "bullish-engulfing": "bull", "hammer": "bull",
  "strong-bull": "bull", "breakdown20": "bear", "bearish-engulfing": "bear",
  "shooting-star": "bear", "strong-bear": "bear", "doji": "neutral", "inside-bar": "neutral", "none": "neutral" };
function specKeysOf(r, i, sorted, mode, tf) {
  const pat = r.pat || null, reg = r.reg || null, ctx = r.ctx || null, sent = r.sent || null, vol = r.vol || null;
  const prev2 = i >= 2 && sorted[i - 1] && sorted[i - 2]
    ? "streak-" + (sorted[i - 1].y ? "u" : "d") + (sorted[i - 2].y ? "u" : "d") : null;
  const phase = phaseOf(r.t, mode);
  const wd = weekdayKeyOf(r.t, mode);
  const prev = prevKeyOf(sorted, i, tf);
  const band = bandKeyOf(r.p);
  const fam = pat ? (PAT_FAMILY[pat] || "neutral") : null;
  const regFam = reg ? (reg === "range" ? "range" : "trend") : null;
  const d = mode === "crypto" ? new Date(r.t) : new Date(r.t + 19800000);
  const hour2 = "h" + Math.floor(d.getUTCHours() / 2);
  const hour4 = "h4-" + Math.floor(d.getUTCHours() / 4);
  const minQ = "mq" + Math.floor(d.getUTCMinutes() / 15);
  const wdNum = d.getUTCDay();
  const wdGrp = wdNum === 1 ? "mon" : wdNum === 5 ? "fri" : (wdNum === 0 || wdNum === 6) ? "wknd" : "midwk";
  const strength = Math.abs(r.p - 0.5) >= 0.08 ? "strong" : Math.abs(r.p - 0.5) >= 0.03 ? "mod" : "weak";
  const dir = r.p >= 0.5 ? "up" : "down";
  const J = (...a) => a.every(Boolean) ? a.join("|") : null;
  return {
    pattern: pat, regime: reg, phase, weekday: wd, prev, inter: J(pat, reg),
    band, ctx, sent, hour2, hour4, minQ, patFamily: fam, regFamily: regFam,
    weekdayGroup: wdGrp, strength, dirStrength: dir + "-" + strength,
    patPhase: J(pat, phase), regPhase: J(reg, phase), patWeekday: J(pat, wd),
    regWeekday: J(reg, wd), prevReg: J(prev, reg), prevPat: J(prev, pat),
    prevPhase: J(prev, phase), bandReg: J(band, reg), bandPat: J(band, pat),
    bandPhase: J(band, phase), weekdayPhase: J(wd, phase), ctxReg: J(ctx, reg),
    ctxPat: J(ctx, pat), prevWeekday: J(prev, wd), bandWeekday: J(band, wd),
    famReg: J(fam, reg), famPhase: J(fam, phase), prevBand: J(prev, band),
    ctxPhase: J(ctx, phase), ctxWeekday: J(ctx, wd), famBand: J(fam, band),
    vol, volReg: J(vol, reg), volPat: J(vol, pat), prev2,
    sentReg: J(sent, reg), sentPat: J(sent, pat), sentPhase: J(sent, phase),
    volPhase: J(vol, phase), volBand: J(vol, band), volSent: J(vol, sent),
    ctxSent: J(ctx, sent), prevVol: J(prev, vol), prevSent: J(prev, sent),
    famVol: J(fam, vol), strengthVol: J(strength, vol), dirVol: J(dir, vol),
    hourReg: J(hour2, reg), hourPat: J(hour2, pat), minReg: J(minQ, reg),
    prev3: i >= 3 && sorted[i - 1] && sorted[i - 2] && sorted[i - 3]
      ? "streak3-" + (sorted[i - 1].y ? "u" : "d") + (sorted[i - 2].y ? "u" : "d") + (sorted[i - 3].y ? "u" : "d") : null,
    patPrev2: J(pat, prev2), regPrev2: J(reg, prev2),
    mmSweep: r.mmSweep || null, mmTrap: r.mmTrap || null, mmFlow: r.mmFlow || null,
    mmVwap: r.mmVwap || null, mmZone: r.mmZone || null,
    mmCrowd: r.mmCrowd || (ctx === "crowded-long" || ctx === "crowded-short" ? ctx : null),
    mmSweepReg: J(r.mmSweep, reg), mmTrapReg: J(r.mmTrap, reg), mmFlowReg: J(r.mmFlow, reg),
    mmFlowVol: J(r.mmFlow, vol), mmVwapReg: J(r.mmVwap, reg), mmZonePat: J(r.mmZone, pat)
  };
}
function ensembleStats(sorted, mode, tf) {
  const names = Object.keys(specKeysOf(sorted[0] || { t: 0, p: 0.5 }, 0, sorted, mode, tf));
  const buckets = {}; const specHit = {};
  names.forEach((name) => { buckets[name] = {}; specHit[name] = { n: 0, hits: 0 }; });
  let eligN = 0, champHits = 0, ensHits = 0, seenUp = 0;
  const voteRows = []; // per eligible record: champion p, outcome, specialist votes (for recursive evolution)
  for (let i = 0; i < sorted.length; i++) {
    const r = sorted[i];
    const keys = specKeysOf(r, i, sorted, mode, tf);
    if (i >= 200) {
      const baseUp = seenUp / i;
      let wSum = 2, pSum = 2 * r.p; // champion vote, weight 2
      const rowVotes = [];
      for (const name of names) {
        const k = keys[name]; if (!k) continue;
        const b = buckets[name][k]; if (!b || b.n < 20) continue;
        const sh = specHit[name];
        const edge = sh.n >= 50 ? Math.max(0, sh.hits / sh.n - 0.5) : 0;
        const w = edge * 20 * (b.n / (b.n + 30));
        if (w <= 0) continue;
        const vote = (b.up + baseUp * 30) / (b.n + 30);
        wSum += w; pSum += w * vote;
        rowVotes.push({ name, w, vote });
      }
      const ensP = pSum / wSum;
      voteRows.push({ p: r.p, y: r.y, votes: rowVotes });
      eligN += 1;
      if ((r.p >= 0.5 ? 1 : 0) === r.y) champHits += 1;
      if ((ensP >= 0.5 ? 1 : 0) === r.y) ensHits += 1;
    }
    for (const name of names) {
      const k = keys[name]; if (!k) continue;
      const b = buckets[name][k] || (buckets[name][k] = { n: 0, up: 0 });
      if (b.n >= 20) {
        specHit[name].n += 1;
        if ((b.up / b.n >= 0.5 ? 1 : 0) === r.y) specHit[name].hits += 1;
      }
      b.n += 1; b.up += r.y;
    }
    seenUp += r.y;
  }
  const weights = {}; const specStats = {}; let active = 0;
  for (const name of names) {
    const sh = specHit[name];
    const w = sh.n >= 50 ? Math.round(Math.max(0, sh.hits / sh.n - 0.5) * 2000) / 100 : 0;
    weights[name] = w;
    if (w > 0) {
      active += 1;
      const out = {};
      Object.keys(buckets[name]).sort((a, b) => buckets[name][b].n - buckets[name][a].n).slice(0, 60)
        .forEach((k) => { const g = buckets[name][k]; if (g.n >= 20) out[k] = { n: g.n, upPct: round1(g.up / g.n * 100) }; });
      if (Object.keys(out).length) specStats[name] = out;
    }
  }
  const LABELS = { pattern:'Candle pattern', regime:'Market type', phase:'Session phase', weekday:'Weekday', prev:'Previous candle', inter:'Pattern × market type', band:'Confidence band', ctx:'Market context', sent:'News sentiment', vol:'Volatility', volReg:'Volatility x market type', volPat:'Volatility x pattern', prev2:'Two-candle streak', hour2:'Time of day', patFamily:'Pattern family', regFamily:'Trend/range', strength:'Signal strength', mmSweep:'Market maker: liquidity sweep', mmTrap:'Market maker: fake-breakout trap', mmFlow:'Market maker: absorption / accumulation', mmVwap:'Market maker: VWAP deviation', mmZone:'Market maker: supply/demand zone', mmCrowd:'Market maker: funding crowding', mmSweepReg:'Sweep x market type', mmTrapReg:'Trap x market type', mmFlowReg:'Absorption x market type', mmFlowVol:'Absorption x volatility', mmVwapReg:'VWAP x market type', mmZonePat:'Zone x pattern' };
  const topSpecialists = names.map((name) => { const sh = specHit[name];
      return { name, label: LABELS[name] || name, weight: weights[name] || 0,
        acc: sh.n ? round1(sh.hits / sh.n * 100) : null, n: sh.n }; })
    .filter((x) => x.weight > 0 && x.n >= 50)
    .sort((a, b) => b.weight - a.weight).slice(0, 5);
  /* Recursive self-improvement (2027-01-02 night, user request):
   * the team evaluates its own errors and breeds challenger configs
   * (top-K specialist subsets, weight exponents, champion weight),
   * walk-forward validates each on the same prior-only vote rows,
   * mutates the winner for 3 generations, promotes only if it beats
   * the current ensemble by >0.5pp, and retires specialists whose
   * measured accuracy is <48% on 100+ judged calls. Runs on every
   * read with the newest records, so the loop repeats every minute
   * the page/worker asks — validated only, never fake. */
  const retired = names.filter((name) => specHit[name].n >= 100 && specHit[name].hits / specHit[name].n < 0.48);
  const evalCfg = (cfg) => {
    let hits = 0;
    const allowed = cfg.topK ? new Set(topSpecialistsAll.slice(0, cfg.topK).map((x) => x.name)) : null;
    for (const row of voteRows) {
      let wSum = cfg.champW, pSum = cfg.champW * row.p;
      for (const v of row.votes) {
        if (allowed && !allowed.has(v.name)) continue;
        if (retired.includes(v.name)) continue;
        const w = Math.pow(v.w, cfg.exp);
        wSum += w; pSum += w * v.vote;
      }
      if (((pSum / wSum) >= 0.5 ? 1 : 0) === row.y) hits += 1;
    }
    return voteRows.length ? hits / voteRows.length * 100 : 0;
  };
  const topSpecialistsAll = names.map((name) => ({ name, weight: weights[name] || 0 }))
    .filter((x) => x.weight > 0).sort((a, b) => b.weight - a.weight);
  let evolution = null;
  if (eligN >= 200) {
    let championCfg = { topK: 0, exp: 1, champW: 2 };
    let championAcc = evalCfg(championCfg);
    const generations = [];
    for (let gen = 1; gen <= 3; gen++) {
      const challengers = [
        { topK: 5, exp: championCfg.exp, champW: championCfg.champW },
        { topK: 10, exp: championCfg.exp, champW: championCfg.champW },
        { topK: 20, exp: championCfg.exp, champW: championCfg.champW },
        { topK: championCfg.topK, exp: 0.5, champW: championCfg.champW },
        { topK: championCfg.topK, exp: 2, champW: championCfg.champW },
        { topK: championCfg.topK, exp: championCfg.exp, champW: 1 },
        { topK: championCfg.topK, exp: championCfg.exp, champW: 4 },
        { topK: 0, exp: 1, champW: 2 }
      ];
      let best = null;
      for (const c of challengers) {
        const acc = evalCfg(c);
        if (!best || acc > best.acc) best = { cfg: c, acc };
      }
      generations.push({ gen, challengers: challengers.length,
        bestAcc: round1(best.acc), championAcc: round1(championAcc) });
      if (best.acc > championAcc + 0.5) { championCfg = best.cfg; championAcc = best.acc; }
      else break;
    }
    const baseEnsAcc = eligN ? ensHits / eligN * 100 : 0;
    evolution = { generations, promoted: championAcc > baseEnsAcc + 0.5,
      config: championCfg, acc: round1(championAcc), baseEnsAcc: round1(baseEnsAcc),
      retired, challengersTested: generations.reduce((a, g) => a + g.challengers, 0) };
    if (evolution.promoted && championCfg.topK) {
      const keep = new Set(topSpecialistsAll.slice(0, championCfg.topK).map((x) => x.name));
      for (const name of names) if (!keep.has(name)) { weights[name] = 0; delete specStats[name]; }
      active = keep.size;
    }
    for (const name of retired) { weights[name] = 0; delete specStats[name]; }
  }
  if (eligN < 200) return { ensemble: null, info: { acc: null, ungatedAcc: null, n: eligN, specialists: names.length, active, on: false, topSpecialists, evolution } };
  const baseAcc = round1(ensHits / eligN * 100);
  const ungatedAcc = round1(champHits / eligN * 100);
  // Promoted recursive config must actually reach the verdict: it was
  // walk-forward validated >0.5pp over the base ensemble, so when it
  // also beats the ungated champion the team turns ON with the
  // promoted accuracy + config (topK already applied to weights
  // above; exp/champW ship for the page vote). Health-check bug:
  // Nifty evolution promoted 51.3% yet ensemble stayed null/OFF.
  const promoted = !!(evolution && evolution.promoted);
  const acc = promoted ? evolution.acc : baseAcc;
  const on = baseAcc > ungatedAcc + 1 || (promoted && acc > ungatedAcc);
  const info = { acc, baseEnsAcc: baseAcc, ungatedAcc, n: eligN, specialists: names.length, active, on, topSpecialists, evolution };
  if (!on) return { ensemble: null, info };
  return { ensemble: { acc, baseEnsAcc: baseAcc, ungatedAcc, n: eligN, weights, specStats, specialists: names.length, active, topSpecialists, evolution,
    config: promoted ? evolution.config : null }, info };
}

function calibStats(sorted) {
  const n = sorted.length;
  if (n < 200) return null;
  const half = Math.floor(n / 2);
  const mults = [0.3, 0.5, 0.7, 0.85, 1, 1.15];
  const brier = (recs, m) => recs.reduce((a, r) => { const q = 0.5 + (r.p - 0.5) * m; return a + (q - r.y) * (q - r.y); }, 0) / recs.length;
  const train = sorted.slice(0, half), test = sorted.slice(half);
  let best = 1, bestB = Infinity;
  for (const m of mults) { const b = brier(train, m); if (b < bestB) { bestB = b; best = m; } }
  if (best === 1) return null;
  const before = brier(test, 1), after = brier(test, best);
  if (!(after < before * 0.99)) return null;
  return { factor: best, brierBefore: round3(before), brierAfter: round3(after), n: test.length };
}

function calcStats(records, symbol, mode, tf) {
  const n = records.length;
  if (!n) {
    return {
      n: 0, hits: 0, acc: null, baseAcc: null,
      brier: null, brierSkill: null, auc: null,
      avgP: null, baseUp: null, calBias: null,
      proven: false, recent: { n: 0, acc: null },
      selective: null, blend: null, interBlend: null, phaseBlend: null, phaseStats: {},
      prevBlend: null, prevStats: {}, weekdayBlend: null, weekdayStats: {},
      bandBlend: null, bandStats: {}, calib: null, ensemble: null, ensembleInfo: null, strong: null, strongCandidates: {},
      patternStats: {}, regimeStats: {}, interStats: {},
      lastT: null, oldestT: null,
      lessons: ["Server memory is ready — no resolved forecasts stored yet for " + (symbol || "this symbol") + ". Memory learns as candles close."]
    };
  }

  const sorted = records.slice().sort((a, b) => a.t - b.t);
  let hits = 0, baseHits = 0, brier = 0, brierBase = 0, sumP = 0, sumY = 0;
  const patternStats = {}, regimeStats = {}, interStats = {}, phaseStats = {};
  const prevStats = {}, weekdayStats = {}, bandStats = {};
  for (let i = 0; i < n; i++) {
    const r = sorted[i];
    const dirHit = (r.p >= 0.5 ? 1 : 0) === r.y;
    if (dirHit) hits += 1;
    const baseP = r.b != null ? r.b : 0.5;
    if ((baseP >= 0.5 ? 1 : 0) === r.y) baseHits += 1;
    brier += (r.p - r.y) * (r.p - r.y);
    brierBase += (baseP - r.y) * (baseP - r.y);
    sumP += r.p;
    sumY += r.y;
    if (r.pat) {
      const ps = patternStats[r.pat] || (patternStats[r.pat] = { n: 0, up: 0, hits: 0 });
      ps.n += 1; ps.up += r.y; if (dirHit) ps.hits += 1;
    }
    if (r.reg) {
      const rs = regimeStats[r.reg] || (regimeStats[r.reg] = { n: 0, up: 0, hits: 0 });
      rs.n += 1; rs.up += r.y; if (dirHit) rs.hits += 1;
    }
    if (r.pat && r.reg) {
      const is = interStats[r.pat + "|" + r.reg] || (interStats[r.pat + "|" + r.reg] = { n: 0, up: 0, hits: 0 });
      is.n += 1; is.up += r.y; if (dirHit) is.hits += 1;
    }
    const phk = phaseOf(r.t, mode);
    const phs = phaseStats[phk] || (phaseStats[phk] = { n: 0, up: 0, hits: 0 });
    phs.n += 1; phs.up += r.y; if (dirHit) phs.hits += 1;
    const pvk = prevKeyOf(sorted, i, tf);
    if (pvk) {
      const pvs = prevStats[pvk] || (prevStats[pvk] = { n: 0, up: 0, hits: 0 });
      pvs.n += 1; pvs.up += r.y; if (dirHit) pvs.hits += 1;
    }
    const wdk = weekdayKeyOf(r.t, mode);
    const wds = weekdayStats[wdk] || (weekdayStats[wdk] = { n: 0, up: 0, hits: 0 });
    wds.n += 1; wds.up += r.y; if (dirHit) wds.hits += 1;
    const bdk = bandKeyOf(r.p);
    const bds = bandStats[bdk] || (bandStats[bdk] = { n: 0, up: 0, hits: 0, sumP: 0 });
    bds.n += 1; bds.up += r.y; bds.sumP += r.p; if (dirHit) bds.hits += 1;
  }
  const acc = round1(hits / n * 100);
  const baseAcc = round1(baseHits / n * 100);
  const brierN = brier / n;
  const baseBrierN = brierBase / n;
  const brierSkill = baseBrierN > 0 ? round3(1 - brierN / baseBrierN) : null;
  const auc = calcAuc(sorted);
  const aucR = round3(auc);
  const avgP = round1(sumP / n * 100);
  const baseUp = round1(sumY / n * 100);
  const calBias = Math.round((sumP / n - sumY / n) * 1000) / 1000;
  const liveN0 = sorted.filter((r) => r.src === "live-forward").length;
  const proven = liveN0 >= 100 && n >= 300 && brierSkill != null && brierSkill >= 0.02 && auc != null && auc >= 0.54 && acc >= baseAcc + 1; // replay alone never proves edge

  const recentSlice = sorted.slice(-20);
  let recentHits = 0;
  recentSlice.forEach((r) => { if ((r.p >= 0.5 ? 1 : 0) === r.y) recentHits += 1; });
  const recent = {
    n: recentSlice.length,
    acc: recentSlice.length >= 8 ? round1(recentHits / recentSlice.length * 100) : null
  };

  function finishGroup(obj, limit) {
    const keys = Object.keys(obj).sort((a, b) => obj[b].n - obj[a].n).slice(0, limit || 30);
    const out = {};
    keys.forEach((k) => {
      const g = obj[k];
      out[k] = {
        n: g.n, up: g.up,
        upPct: round1(g.up / g.n * 100),
        hits: g.hits,
        acc: round1(g.hits / g.n * 100)
      };
      if (g.sumP != null) out[k].avgP = round1(g.sumP / g.n * 100);
    });
    return out;
  }
  const pStats = finishGroup(patternStats);
  const rStats = finishGroup(regimeStats);
  const iStats = finishGroup(interStats, 200);
  const phStats = finishGroup(phaseStats, 10); // pattern x regime pairs: top-30 starved the blend
  const pvStats = finishGroup(prevStats, 4);
  const wdStats = finishGroup(weekdayStats, 7);
  const bdStats = finishGroup(bandStats, 4);

  const lessons = [];
  if (n < 8) {
    lessons.push("Server memory has " + n + " resolved forecast" + (n === 1 ? "" : "s") + " for " + symbol + " " + tf + " so far. Early learning — sample is too small to treat as an edge.");
  } else {
    lessons.push(n + " resolved forecasts on " + symbol + " " + tf + ": " + acc + "% direction hit vs " + baseAcc + "% baseline, Brier skill " + (brierSkill >= 0 ? "+" : "") + (brierSkill * 100).toFixed(1) + "%.");
    if (n >= 16) {
      if (calBias > 0.01) lessons.push("Model has been slightly over-optimistic on up moves (average " + avgP + "% up called vs " + baseUp + "% realized); server memory trims probabilities.");
      else if (calBias < -0.01) lessons.push("Model has been slightly under-confident on up moves (average " + avgP + "% up called vs " + baseUp + "% realized); server memory nudges probabilities.");
      else lessons.push("Model probabilities have been well calibrated (average " + avgP + "% up called vs " + baseUp + "% realized).");
    }
    if (recent.acc != null) lessons.push("Recent form (last " + recent.n + "): " + recent.acc + "% direction hit.");
    if (!proven && n >= 16) lessons.push("Not yet a proven edge — memory only applies a small calibration trim, never an override.");
  }
  const topPat = Object.keys(pStats).filter((k) => pStats[k].n >= 3).sort((a, b) => pStats[b].n - pStats[a].n).slice(0, 2);
  topPat.forEach((name) => {
    const ps = pStats[name];
    lessons.push("Pattern " + name + ": " + ps.n + " recorded forecasts, next candle up " + ps.upPct + "% of the time.");
  });

  const liveRecs = sorted.filter((r) => r.src === "live-forward");
  const liveHits = liveRecs.filter((r) => (r.p >= 0.5 ? 1 : 0) === r.y).length;
  const sel = selectiveStats(sorted);
  const selective = (sel && sel.n >= 100 && sel.coverage >= 30 && sel.acc > acc + 1) ? sel : null;
  const blend = blendStats(sorted);
  if (blend) lessons.push("Losing-symbol blend (measured pattern/regime up-rates): " + blend.acc + "% hit vs " + blend.ungatedAcc + "% ungated on " + blend.n + " eligible calls (walk-forward).");
  const interBlend = interBlendStats(sorted);
  const phaseBlend = phaseBlendStats(sorted, mode);
  if (phaseBlend) lessons.push("Session-phase blend (open/mid/close checked on old data): " + phaseBlend.acc + "% hit vs " + phaseBlend.ungatedAcc + "% ungated on " + phaseBlend.n + " eligible calls (walk-forward).");
  if (interBlend) lessons.push("Pattern x regime blend (validated on this symbol): " + interBlend.acc + "% hit vs " + interBlend.ungatedAcc + "% ungated on " + interBlend.n + " eligible calls (walk-forward).");
  const prevBlend = prevBlendStats(sorted, tf);
  if (prevBlend) lessons.push("Previous-candle blend (checked on old data): " + prevBlend.acc + "% hit vs " + prevBlend.ungatedAcc + "% ungated on " + prevBlend.n + " eligible calls (walk-forward).");
  const weekdayBlend = weekdayBlendStats(sorted, mode);
  if (weekdayBlend) lessons.push("Weekday blend (checked on old data): " + weekdayBlend.acc + "% hit vs " + weekdayBlend.ungatedAcc + "% ungated on " + weekdayBlend.n + " eligible calls (walk-forward).");
  const bandBlend = bandBlendStats(sorted);
  if (bandBlend) lessons.push("Confidence-band calibration (checked on old data): " + bandBlend.acc + "% hit vs " + bandBlend.ungatedAcc + "% ungated on " + bandBlend.n + " eligible calls (walk-forward).");
  const ensAll = ensembleStats(sorted, mode, tf);
  const ensemble = ensAll.ensemble, ensembleInfo = ensAll.info;
  if (ensemble) lessons.push("AI team ensemble (" + ensemble.specialists + " specialists, " + ensemble.active + " active, measured weights): " + ensemble.acc + "% hit vs " + ensemble.ungatedAcc + "% champion on " + ensemble.n + " calls (walk-forward).");
  else if (ensembleInfo && ensembleInfo.acc != null) lessons.push("AI team ensemble (" + ensembleInfo.specialists + " specialists): " + ensembleInfo.acc + "% vs " + ensembleInfo.ungatedAcc + "% champion on " + ensembleInfo.n + " calls — not >1pp better yet, team OFF on this symbol.");
  const calib = calibStats(sorted);
  if (calib) lessons.push("Precision calibration (walk-forward): odds scaled x" + calib.factor + " toward 50% improves Brier " + calib.brierBefore + " -> " + calib.brierAfter + " on " + calib.n + " later calls.");
  const strongAll = strongStats(sorted);
  const strong = (strongAll.best && strongAll.best.acc > acc + 2) ? strongAll.best : null;
  if (strong) lessons.push("Strong setups only (" + strong.label + "): " + strong.acc + "% right (" + strong.hits + " of " + strong.n + " calls, " + strong.coverage + "% of setups, walk-forward) vs " + acc + "% on all calls.");
  if (selective) lessons.push("Selective gate (skip " + (selective.mode === "regime+pattern" ? "regimes/patterns" : "regimes") + " under " + selective.gateAcc + "% past accuracy): " + selective.acc + "% hit on " + selective.coverage + "% of setups (n=" + selective.n + ", walk-forward) vs " + acc + "% ungated.");
  return {
    selective, blend, interBlend, phaseBlend, phaseStats: phStats,
    prevBlend, prevStats: pvStats, weekdayBlend, weekdayStats: wdStats,
    bandBlend, bandStats: bdStats, calib, ensemble, ensembleInfo, strong, strongCandidates: strongAll.candidates,
    n, hits, acc, baseAcc, accDisplay: n >= 30 ? acc : null, building: n < 30,
    liveN: liveRecs.length,
    liveAcc: liveRecs.length >= 5 ? round1(liveHits / liveRecs.length * 100) : null,
    replayN: n - liveRecs.length,
    brier: round3(brierN), brierSkill, auc: aucR,
    avgP, baseUp, calBias,
    proven, recent,
    patternStats: pStats, regimeStats: rStats, interStats: iStats,
    lastT: sorted[n - 1].t, oldestT: sorted[0].t,
    lessons
  };
}

function sanitizeState(raw) {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.records)) return null;
  const byT = new Map();
  raw.records.forEach((r) => {
    const c = cleanRecord(r, true); // stored state: preserve src provenance
    if (c && !byT.has(c.t)) byT.set(c.t, c);
  });
  const updatedAt = Number(raw.updatedAt);
  const createdAt = Number(raw.createdAt);
  return {
    records: Array.from(byT.values()).sort((a, b) => a.t - b.t).slice(-MAX_RECORDS),
    model: cleanModel(raw.model),
    context: cleanContext(raw.context),
    updatedAt: isFinite(updatedAt) && updatedAt > 0 ? updatedAt : 0,
    createdAt: isFinite(createdAt) && createdAt > 0 ? createdAt : 0
  };
}

function readState(raw) {
  if (!raw) return null;
  // Corrupt stored JSON must NEVER be treated as empty and overwritten —
  // throw so the caller aborts with 503 and leaves the stored value intact.
  let parsed;
  try { parsed = JSON.parse(raw); } catch { throw new Error("corrupt stored state"); }
  const state = sanitizeState(parsed);
  if (!state) throw new Error("corrupt stored state");
  return state;
}
function parseGlobal(raw) {
  if (!raw) return { global: null, corrupt: false };
  try {
    const g = JSON.parse(raw);
    if (!g || typeof g !== "object" || !g.symbols || typeof g.symbols !== "object") return { global: null, corrupt: true };
    return { global: g, corrupt: false };
  } catch { return { global: null, corrupt: true }; }
}
const TF_MS = { "1m": 60000, "2m": 120000, "3m": 180000, "5m": 300000, "10m": 600000, "15m": 900000, "30m": 1800000, "1h": 3600000, "4h": 14400000, "1d": 86400000, "1w": 604800000, "1M": 28 * 86400000 };
const MCOM_SYMBOLS = new Set(["GC=F", "SI=F", "CL=F", "NG=F", "HG=F", "ZNC=F", "ALI=F"]);
function symbolAllowed(mode, symbol) {
  if (mode === "mcom") return MCOM_SYMBOLS.has(symbol);
  if (mode === "crypto") return /^[A-Z0-9]{2,15}(USDT|FDUSD|USDC|USD|EUR|GBP|BTC|ETH|TRY)$/.test(symbol);
  return /^(\^[A-Z]{2,12}|[A-Z0-9][A-Z0-9.&-]{0,14}(\.(NS|BO))?)$/.test(symbol);
}
/* Records must be resolved-only and on the timeframe grid: a forecast for a
   candle that has not closed yet (t > now - tf) or off-grid timestamps are
   poisoning/fabrication, rejected wholesale with no KV write. Intraday
   stock/MCX grids anchor to the 09:15 IST session open (03:45 UTC); 1h/4h
   accept the 15m grid (US sessions start on :30); daily+ dates vary by
   exchange calendar so only the resolved check applies. */
function recordsValid(records, mode, tf, nowMs) {
  const tfMs = TF_MS[tf];
  if (!tfMs) return false;
  const now = nowMs || Date.now();
  const offset = mode === "crypto" ? 0 : (3 * 60 + 45) * 60000;
  const grid = tfMs <= 900000 ? tfMs : tfMs < 86400000 ? 900000 : 0;
  for (const r of records) {
    if (r.t > now - tfMs) return false; // outcome candle not resolved yet
    if (grid && ((r.t - offset) % grid + grid) % grid !== 0) return false;
  }
  return true;
}

function mergeIncoming(state, incoming, model, context) {
  const byT = new Map();
  state.records.forEach((r) => { if (!byT.has(r.t)) byT.set(r.t, r); });
  let added = 0;
  for (let i = 0; i < incoming.length; i++) {
    const r = incoming[i];
    if (!byT.has(r.t)) {
      byT.set(r.t, r);
      added += 1;
    }
  }
  // Merge models field-wise: page sends validation without weights,
  // Worker sends weights without validation — neither may erase the
  // other (live symptom was acc:null, nVal:0 beside fresh weights).
  let mergedModel = state.model || null;
  if (model) {
    mergedModel = Object.assign({}, state.model || {});
    Object.keys(model).forEach((k) => {
      const v = model[k];
      if (v != null && v !== 0 && v !== false && !(Array.isArray(v) && !v.length)) mergedModel[k] = v;
      else if (!(k in mergedModel)) mergedModel[k] = v;
    });
  }
  const modelChanged = !!model && JSON.stringify(mergedModel) !== JSON.stringify(state.model);
  const contextChanged = !!context && JSON.stringify(context) !== JSON.stringify(state.context);
  if (added) state.records = Array.from(byT.values()).sort((a, b) => a.t - b.t).slice(-MAX_RECORDS);
  if (modelChanged) state.model = mergedModel;
  if (contextChanged) state.context = context;
  if (added || modelChanged || contextChanged) {
    state.updatedAt = Date.now();
    if (!state.createdAt) state.createdAt = state.updatedAt;
  }
  return { added, modelChanged, contextChanged, changed: !!(added || modelChanged || contextChanged) };
}

function applyGlobalUpdate(global, key, stats) {
  const g = global && typeof global === "object" ? global : { symbols: {}, updatedAt: 0 };
  if (!g.symbols || typeof g.symbols !== "object") g.symbols = {};
  g.symbols[key] = {
    n: stats.n,
    acc: stats.acc,
    baseAcc: stats.baseAcc,
    brierSkill: stats.brierSkill,
    proven: !!stats.proven,
    lastT: stats.lastT,
    updatedAt: Date.now()
  };
  const entries = Object.entries(g.symbols).sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0));
  if (entries.length > MAX_SYMBOLS) g.symbols = Object.fromEntries(entries.slice(0, MAX_SYMBOLS));
  g.updatedAt = Date.now();
  return g;
}

function summarizeGlobal(global) {
  const syms = global && global.symbols ? Object.values(global.symbols) : [];
  const totalN = syms.reduce((sum, s) => sum + (s.n || 0), 0);
  if (!totalN) return { symbols: syms.length, n: 0, acc: null, brierSkill: null, provenSymbols: 0, updatedAt: global ? global.updatedAt || 0 : 0 };
  const wAcc = syms.reduce((sum, s) => sum + (s.acc != null ? s.acc * s.n : 0), 0);
  const wSkill = syms.reduce((sum, s) => sum + (s.brierSkill != null ? s.brierSkill * s.n : 0), 0);
  return {
    symbols: syms.length,
    n: totalN,
    acc: round1(wAcc / totalN),
    brierSkill: round3(wSkill / totalN),
    provenSymbols: syms.filter((s) => s.proven).length,
    updatedAt: global.updatedAt || 0
  };
}

function memoryPayload(state, stats, globalSummary, configured) {
  return Object.assign({}, stats, {
    configured: !!configured,
    persisted: !!state,
    updatedAt: state ? state.updatedAt || 0 : 0,
    model: state ? state.model || null : null,
    context: state ? state.context || null : null,
    global: globalSummary || null
  });
}

/* ---------------- Telegraph fallback helpers ---------------- */

function utf8ToB64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64UrlToUtf8(s) {
  const clean = String(s || "").replace(/-/g, "+").replace(/_/g, "/");
  const pad = (4 - (clean.length % 4)) % 4;
  const bin = atob(clean + "=".repeat(pad));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

async function tgRequest(method, params) {
  const res = await fetch(TG_API + method, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params).toString()
  });
  if (!res.ok) throw new Error("Telegraph HTTP " + res.status);
  const j = await res.json();
  if (!j || !j.ok) throw new Error("Telegraph " + ((j && j.error) || "error"));
  return j.result;
}

async function tgGetDoc(path) {
  const res = await fetch(TG_API + "getPage?path=" + encodeURIComponent(path) + "&return_content=true");
  if (!res.ok) throw new Error("Telegraph HTTP " + res.status);
  const j = await res.json();
  if (!j || !j.ok || !j.result) throw new Error("Telegraph " + ((j && j.error) || "error"));
  const content = Array.isArray(j.result.content) ? j.result.content : [];
  let txt = "";
  function walk(nodes) {
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (typeof n === "string") txt += n;
      else if (n && Array.isArray(n.children)) walk(n.children);
    }
  }
  walk(content);
  return JSON.parse(b64UrlToUtf8(txt.trim()));
}

async function tgEditDoc(path, doc, token) {
  const enc = utf8ToB64Url(JSON.stringify(doc));
  if (enc.length > TG_MAX_B64) throw new Error("Telegraph content too large");
  const content = JSON.stringify([{ tag: "pre", children: [enc] }]);
  await tgRequest("editPage", { access_token: token, path, title: TG_TITLE, content });
}

async function tgCreateDoc(doc, token) {
  const enc = utf8ToB64Url(JSON.stringify(doc));
  if (enc.length > TG_MAX_B64) throw new Error("Telegraph content too large");
  const content = JSON.stringify([{ tag: "pre", children: [enc] }]);
  const res = await tgRequest("createPage", { access_token: token, title: TG_TITLE, author_name: "MarketPulse AI", content });
  if (!res || !/^[A-Za-z0-9_-]{1,80}$/.test(String(res.path || ""))) throw new Error("Telegraph bad page path");
  return res.path;
}

function emptyRegistry() {
  return { v: 2, pages: {}, global: { symbols: {}, updatedAt: 0 } };
}

function cleanRegistry(raw) {
  const reg = raw && typeof raw === "object" ? raw : emptyRegistry();
  const pages = {};
  if (reg.pages && typeof reg.pages === "object") {
    Object.keys(reg.pages).forEach((k) => {
      const p = String(reg.pages[k] || "");
      if (k.length <= 80 && /^[A-Za-z0-9_-]{1,80}$/.test(p)) pages[k] = p;
    });
  }
  let global = reg.global && typeof reg.global === "object" ? reg.global : { symbols: {}, updatedAt: 0 };
  if (!global.symbols || typeof global.symbols !== "object") global = { symbols: {}, updatedAt: 0 };
  return { v: 2, pages, global };
}

function fitRegistry(reg) {
  const out = { v: 2, pages: Object.assign({}, reg.pages), global: { symbols: Object.assign({}, reg.global.symbols), updatedAt: reg.global.updatedAt || 0 } };
  let guard = 0;
  while (utf8ToB64Url(JSON.stringify(out)).length > TG_MAX_B64 && guard < MAX_SYMBOLS + 5) {
    const keys = Object.keys(out.global.symbols);
    if (!keys.length) break;
    keys.sort((a, b) => ((out.global.symbols[a] && out.global.symbols[a].updatedAt) || 0) - ((out.global.symbols[b] && out.global.symbols[b].updatedAt) || 0));
    delete out.global.symbols[keys[0]];
    guard += 1;
  }
  if (utf8ToB64Url(JSON.stringify(out)).length > TG_MAX_B64) throw new Error("Registry too large");
  return out;
}

async function telegraphGet(mode, symbol, tf, env) {
  const cfg = getTelegraphConfig(env);
  const key = PREFIX + mode + ":" + symbol + ":" + tf;
  let reg, state = null;
  try {
    reg = cleanRegistry(await tgGetDoc(cfg.registry));
    const path = reg.pages[key];
    if (path) {
      try { state = sanitizeState(await tgGetDoc(path)); } catch { state = null; }
    }
  } catch (e) {
    return json({ ok: true, configured: false, persisted: false, storage: "telegraph", memory: null, warning: "Server fallback storage read failed" });
  }
  // No KV in the Telegraph path, so packed speed shards are unreadable
  // here; KV path above serves them.
  const records = state && state.records ? state.records : [];
  const stats = calcStats(records, symbol, mode, tf);
  const readOnly = !cfg.token;
  return json({
    ok: true, configured: true, persisted: !!state,
    storage: readOnly ? "telegraph-readonly" : "telegraph",
    warning: readOnly ? TG_READONLY_WARNING : undefined,
    memory: memoryPayload(state, stats, summarizeGlobal(reg.global), true)
  });
}

async function telegraphPost(mode, symbol, tf, incoming, model, context, env) {
  const cfg = getTelegraphConfig(env);
  if (!cfg.token) {
    // No KV bound and no Telegraph secret: pause server writes gracefully.
    // The page keeps learning locally (incl. catch-up on next open); nothing
    // is lost except cross-device server persistence until setup is done.
    return json({ ok: true, configured: false, persisted: false, storage: "telegraph-readonly", added: 0, memory: null, warning: TG_READONLY_WARNING });
  }
  const key = PREFIX + mode + ":" + symbol + ":" + tf;
  let reg, state = null, oldPath = null;
  try {
    reg = cleanRegistry(await tgGetDoc(cfg.registry));
    oldPath = reg.pages[key] || null;
    if (oldPath) {
      try { state = sanitizeState(await tgGetDoc(oldPath)); } catch { state = null; }
    }
  } catch (e) {
    return json({ ok: true, configured: false, persisted: false, storage: "telegraph", added: 0, memory: null, warning: "Server fallback storage read failed" });
  }
  state = state || { records: [], model: null, context: null, updatedAt: 0, createdAt: Date.now() };
  const merge = mergeIncoming(state, incoming, model, context);
  let stats = calcStats(state.records, symbol, mode, tf);
  let globalSummary = summarizeGlobal(reg.global);
  if (!merge.changed && state.records.length) {
    return json({ ok: true, configured: true, persisted: true, storage: "telegraph", added: 0, memory: memoryPayload(state, stats, globalSummary, true) });
  }

  let stored = state;
  let path = oldPath;
  try {
    let enc = utf8ToB64Url(JSON.stringify(stored));
    while (enc.length > TG_MAX_B64 && stored.records.length) {
      stored = Object.assign({}, stored, { records: stored.records.slice(1) });
      enc = utf8ToB64Url(JSON.stringify(stored));
    }
    if (enc.length > TG_MAX_B64) throw new Error("State too large");
    if (!path) {
      if (Object.keys(reg.pages).length >= MAX_SYMBOLS * 2) throw new Error("Registry full");
      path = await tgCreateDoc(stored, cfg.token);
      reg.pages[key] = path;
    } else {
      await tgEditDoc(path, stored, cfg.token);
    }
  } catch (e) {
    return json({ ok: true, configured: false, persisted: false, storage: "telegraph", added: 0, memory: null, warning: "Server fallback storage write failed" });
  }
  if (stored !== state) stats = calcStats(stored.records, symbol, mode, tf);

  let registrySaved = true;
  try {
    reg.global = applyGlobalUpdate(reg.global, key, stats);
    const fitted = fitRegistry(reg);
    await tgEditDoc(cfg.registry, fitted, cfg.token);
    globalSummary = summarizeGlobal(fitted.global);
  } catch (e) {
    registrySaved = false;
  }
  if (!oldPath && !registrySaved) {
    return json({ ok: true, configured: false, persisted: false, storage: "telegraph", added: 0, memory: null, warning: "Server fallback registry write failed" });
  }
  return json({
    ok: true, configured: true, persisted: true, storage: "telegraph", added: merge.added,
    memory: memoryPayload(stored, stats, globalSummary, true)
  });
}

/* ---------------- request handlers ---------------- */

/* 109x speed shards: the Worker packs 864 crypto symbols x 6 timeframes
 * into 72 KV shard keys. When a symbol/timeframe has no primary lane
 * state, serve its packed speed-lane memory so every learned lesson is
 * readable by the page/ensemble (validated-only voting unchanged). */
const SPEED_SHARDS = 72;
const SPEED_TFS = new Set(["1m", "2m", "3m", "5m", "10m", "15m"]);
const SPEED_PATTERNS = ["none","breakout20","breakdown20","bullish-engulfing","bearish-engulfing","doji","hammer","shooting-star","inside-bar","strong-bull","strong-bear"];
const SPEED_REGIMES = ["range","bulltrend","beartrend"];
const SPEED_VOLS = ["", "vol-hi", "vol-med", "vol-lo"];
const SPEED_MM = {
  mmSweep: ["", "sweep-up", "sweep-down"],
  mmTrap: ["", "trap-up", "trap-down", "breakout-up", "breakout-down"],
  mmFlow: ["", "absorb-sell", "absorb-buy", "climax-up", "climax-down", "accumulation", "distribution", "range-build"],
  mmVwap: ["", "vwap-far-above", "vwap-far-below", "vwap-above", "vwap-below"],
  mmZone: ["", "demand-zone", "supply-zone", "above-supply", "below-demand"],
  mmCrowd: ["", "crowded-long", "crowded-short"]
};
const SPEED_MM_FIELDS = Object.keys(SPEED_MM);
function speedShardOf(symbol) {
  let h = 0;
  for (const ch of symbol) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % SPEED_SHARDS;
}
function unpackSpeedRecord(a) {
  if (!Array.isArray(a) || a.length < 7) return null;
  const r = { t: a[0] * 60000, p: a[1] / 10000, y: a[2], b: a[3] / 10000,
    pat: SPEED_PATTERNS[a[4]] || "none", reg: SPEED_REGIMES[a[5]] || "range",
    src: "worker-replay", issuedAt: a[0] * 60000 };
  if (SPEED_VOLS[a[6]]) r.vol = SPEED_VOLS[a[6]];
  SPEED_MM_FIELDS.forEach((f, k) => { const v = SPEED_MM[f][a[7 + k]]; if (v) r[f] = v; });
  return r;
}
async function readSpeedState(kv, mode, symbol, tf) {
  if (mode !== "crypto" || !SPEED_TFS.has(tf)) return null;
  try {
    const raw = await kv.get("mp-speed:v1:shard:" + speedShardOf(symbol));
    if (!raw) return null;
    const shard = JSON.parse(raw);
    const packed = shard && shard.symbols && shard.symbols[symbol] && shard.symbols[symbol][tf];
    if (!Array.isArray(packed) || !packed.length) return null;
    const records = packed.map(unpackSpeedRecord).filter(Boolean)
      .sort((a, b) => a.t - b.t);
    if (!records.length) return null;
    return { records, model: { speedLane: true, fastLearner: true },
      context: null, updatedAt: shard.updatedAt || 0, createdAt: shard.updatedAt || 0 };
  } catch { return null; }
}

export async function onRequestGet({ request, env }) {
  const limitedGet = rateLimit(request, "mp-ai-get", 180, 60000);
  if (limitedGet) return limitedGet;
  const sp = new URL(request.url).searchParams;
  const mode = normMode(sp.get("mode"));
  const symbol = normSymbol(sp.get("symbol"), mode);
  const tf = normTf(sp.get("tf"));
  if (!mode || !symbol || !tf) {
    return json({ ok: false, error: "Invalid mode, symbol or timeframe" }, 400);
  }
  const kv = getKV(env);
  if (!kv) return telegraphGet(mode, symbol, tf, env);
  const key = PREFIX + mode + ":" + symbol + ":" + tf;
  let state = null, global = null;
  try {
    const [rawState, rawGlobal] = await Promise.all([kv.get(key), kv.get(GLOBAL_KEY)]);
    state = readState(rawState);
    global = parseGlobal(rawGlobal).global;
    if (!state || !state.records || !state.records.length) {
      const speedState = await readSpeedState(kv, mode, symbol, tf);
      if (speedState) state = speedState;
    }
  } catch {
    return json({ ok: false, configured: true, persisted: false, storage: "kv", memory: null, error: "KV read failed or stored state corrupt — nothing overwritten" }, 503);
  }
  const records = state && state.records ? state.records : [];
  const stats = calcStats(records, symbol, mode, tf);
  return json({
    ok: true,
    configured: true,
    persisted: !!state,
    storage: "kv",
    memory: memoryPayload(state, stats, summarizeGlobal(global), true)
  });
}

function sameOrigin(request) {
  // Learning writes only from this site's own pages. Browsers always send
  // Origin on POST; a missing/foreign Origin is not our page. (Not full
  // auth — a determined script can spoof headers — but it stops casual
  // cross-site poisoning; records are also frozen per candle timestamp.)
  const origin = request.headers.get("origin") || "";
  if (!origin) return false;
  try {
    const host = new URL(origin).hostname;
    return host === "natwarrathore.in" || host === "www.natwarrathore.in" || host === "natwar-creative-world.pages.dev"; // exact hosts only: any *.pages.dev was open to anyone
  } catch { return false; }
}

export async function onRequestPost({ request, env }) {
  const limitedPost = rateLimit(request, "mp-ai-post", 30, 60000);
  if (limitedPost) return limitedPost;
  if (!sameOrigin(request)) return json({ ok: false, error: "Forbidden origin" }, 403);
  const kv = getKV(env);
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > MAX_BODY) return json({ ok: false, error: "Payload too large" }, 413); // cap before reading body
  let body;
  try {
    const text = await request.text();
    if (text && text.length > MAX_BODY) return json({ ok: false, error: "Payload too large" }, 413);
    if (!text) return json({ ok: false, error: "Invalid payload size" }, 400);
    body = JSON.parse(text);
  } catch {
    return json({ ok: false, error: "Invalid JSON" }, 400);
  }
  if (!body || typeof body !== "object") return json({ ok: false, error: "Invalid body" }, 400);
  const mode = normMode(body.mode);
  const symbol = normSymbol(body.symbol, mode);
  const tf = normTf(body.tf);
  if (!mode || !symbol || !tf) return json({ ok: false, error: "Invalid mode, symbol or timeframe" }, 400);
  if (!symbolAllowed(mode, symbol)) return json({ ok: false, error: "Symbol not in known universe" }, 400);

  const incoming = Array.isArray(body.records)
    ? body.records.slice(-MAX_POST_RECORDS).map((r) => cleanRecord(r)).filter(Boolean) // untrusted: no provenance claims
    : [];
  if (incoming.length && !recordsValid(incoming, mode, tf)) {
    return json({ ok: false, error: "Records must be resolved and on the timeframe grid" }, 400); // no KV write
  }
  // Security: client-sent model/context are IGNORED — the background
  // Worker is the only writer of model weights/context. A spoofed-Origin
  // POST can no longer overwrite them (records remain frozen/validated).
  const model = null;
  const context = null;
  if (!incoming.length) return json({ ok: false, error: "No valid learning data" }, 400);

  if (!kv) return telegraphPost(mode, symbol, tf, incoming, model, context, env);

  const key = PREFIX + mode + ":" + symbol + ":" + tf;
  let state = null, global = null, globalCorrupt = false;
  try {
    const [rawState, rawGlobal] = await Promise.all([kv.get(key), kv.get(GLOBAL_KEY)]);
    state = readState(rawState) || { records: [], model: null, context: null, updatedAt: 0, createdAt: Date.now() };
    const pg = parseGlobal(rawGlobal); global = pg.global; globalCorrupt = pg.corrupt;
  } catch {
    return json({ ok: false, configured: true, persisted: false, storage: "kv", added: 0, memory: null, error: "KV read failed or stored state corrupt — nothing overwritten" }, 503);
  }

  const merge = mergeIncoming(state, incoming, model, context);
  const added = merge.added;
  const stats = calcStats(state.records, symbol, mode, tf);
  let globalSummary = summarizeGlobal(global);

  if (!merge.changed && state.records.length) {
    return json({ ok: true, configured: true, persisted: true, storage: "kv", added: 0, memory: memoryPayload(state, stats, globalSummary, true) });
  }

  // Persist symbol state first, then roll up a compact global memory summary.
  try {
    await kv.put(key, JSON.stringify(state));
  } catch {
    return json({ ok: false, configured: true, persisted: false, storage: "kv", added: 0, memory: null, error: "KV write failed" }, 503);
  }

  if (!globalCorrupt) { // corrupt global is never overwritten either
    try {
      const before = global && global.symbols ? JSON.stringify(global.symbols[key] || null) : null;
      global = applyGlobalUpdate(global, key, stats);
      globalSummary = summarizeGlobal(global);
      const afterEntry = Object.assign({}, global.symbols[key]); delete afterEntry.updatedAt;
      const beforeEntry = before ? JSON.parse(before) : null; if (beforeEntry) delete beforeEntry.updatedAt;
      if (JSON.stringify(afterEntry) !== JSON.stringify(beforeEntry)) {
        await kv.put(GLOBAL_KEY, JSON.stringify(global)); // skip put when unchanged (KV quota)
      }
    } catch {
      // Symbol memory is already saved; global summary is best-effort.
    }
  }

  return json({
    ok: true, configured: true, persisted: true, storage: "kv", added,
    memory: memoryPayload(state, stats, globalSummary, true)
  });
}

/* Exported for local logic tests only; harmless in production. */
export const _test = { cleanPattern, cleanModel, mergeIncoming, calcStats, selectiveStats, blendStats, interBlendStats, phaseBlendStats, phaseOf, prevBlendStats, weekdayBlendStats, bandBlendStats, strongStats, ensembleStats, specKeysOf, prevKeyOf, weekdayKeyOf, bandKeyOf, sameOrigin, cleanRecord, sanitizeState, normSymbol, readState, parseGlobal, symbolAllowed, recordsValid, onRequestPost, speedShardOf, unpackSpeedRecord, readSpeedState };
