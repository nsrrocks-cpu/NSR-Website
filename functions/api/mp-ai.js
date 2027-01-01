/* Server-side learning memory for MarketPulse Pro AI.
   Stores resolved out-of-sample forecast outcomes, model/context snapshots and
   derives honest calibration / pattern context in Cloudflare KV. The client
   still trains its own walk-forward model on candle history; this endpoint is
   the persistent memory that survives reloads and learns as candles close.

   KV binding: MP_AI_KV if present, otherwise the existing SITE_KV.
   Predictions are frozen when first stored for a candle timestamp — a later
   reload can never rewrite a past forecast after seeing its outcome. */

const PREFIX = "mp-ai:v2:";
const GLOBAL_KEY = PREFIX + "global";
const MAX_RECORDS = 240;
const MAX_POST_RECORDS = 80;
const MAX_BODY = 48000;
const MAX_SYMBOLS = 160;
const MODES = new Set(["stock", "crypto", "mcom"]);
const TFS = new Set(["1m", "5m", "15m", "1h", "4h", "1d", "1w", "1M"]);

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

function normSymbol(v) {
  const s = String(v || "").trim().toUpperCase().replace(/[^A-Z0-9.^=!:_-]/g, "");
  return s.slice(0, 32);
}

function normTf(v) {
  const s = String(v || "");
  return TFS.has(s) ? s : "";
}

function cleanPattern(v) {
  return String(v || "").replace(/[^A-Za-z0-9 ()/&.-]/g, "").trim().slice(0, 40);
}

function cleanRegime(v) {
  return String(v || "").toLowerCase().replace(/[^a-z]/g, "").slice(0, 20);
}

function cleanRecord(raw) {
  if (!raw || typeof raw !== "object") return null;
  const t = Number(raw.t);
  const p = Number(raw.p);
  const y = Number(raw.y);
  if (!isFinite(t) || t < 946684800000 || t > Date.now() + 3 * 86400000) return null;
  if (!isFinite(p) || p < 0 || p > 1) return null;
  if (y !== 0 && y !== 1) return null;
  const b = raw.b != null && isFinite(Number(raw.b)) ? Math.max(0, Math.min(1, Number(raw.b))) : null;
  return {
    t: Math.round(t),
    p: Math.round(p * 10000) / 10000,
    y,
    b: b == null ? null : Math.round(b * 10000) / 10000,
    pat: cleanPattern(raw.pat),
    reg: cleanRegime(raw.reg)
  };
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
    edge5: !!raw.edge5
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
  return (env && (env.MP_AI_KV || env.SITE_KV)) || null;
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

function calcStats(records, symbol, mode, tf) {
  const n = records.length;
  if (!n) {
    return {
      n: 0, hits: 0, acc: null, baseAcc: null,
      brier: null, brierSkill: null, auc: null,
      avgP: null, baseUp: null, calBias: null,
      proven: false, recent: { n: 0, acc: null },
      patternStats: {}, regimeStats: {},
      lastT: null, oldestT: null,
      lessons: ["Server memory is ready — no resolved forecasts stored yet for " + (symbol || "this symbol") + ". Memory learns as candles close."]
    };
  }

  const sorted = records.slice().sort((a, b) => a.t - b.t);
  let hits = 0, baseHits = 0, brier = 0, brierBase = 0, sumP = 0, sumY = 0;
  const patternStats = {}, regimeStats = {};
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
  const proven = n >= 30 && brierSkill != null && brierSkill >= 0.02 && auc != null && auc >= 0.54 && acc >= baseAcc + 1;

  const recentSlice = sorted.slice(-20);
  let recentHits = 0;
  recentSlice.forEach((r) => { if ((r.p >= 0.5 ? 1 : 0) === r.y) recentHits += 1; });
  const recent = {
    n: recentSlice.length,
    acc: recentSlice.length >= 8 ? round1(recentHits / recentSlice.length * 100) : null
  };

  function finishGroup(obj) {
    const keys = Object.keys(obj).sort((a, b) => obj[b].n - obj[a].n).slice(0, 30);
    const out = {};
    keys.forEach((k) => {
      const g = obj[k];
      out[k] = {
        n: g.n, up: g.up,
        upPct: round1(g.up / g.n * 100),
        hits: g.hits,
        acc: round1(g.hits / g.n * 100)
      };
    });
    return out;
  }
  const pStats = finishGroup(patternStats);
  const rStats = finishGroup(regimeStats);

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

  return {
    n, hits, acc, baseAcc,
    brier: round3(brierN), brierSkill, auc: aucR,
    avgP, baseUp, calBias,
    proven, recent,
    patternStats: pStats, regimeStats: rStats,
    lastT: sorted[n - 1].t, oldestT: sorted[0].t,
    lessons
  };
}

function readState(raw) {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw);
    if (!s || !Array.isArray(s.records)) return null;
    return s;
  } catch {
    return null;
  }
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

export async function onRequestGet({ request, env }) {
  const sp = new URL(request.url).searchParams;
  const mode = normMode(sp.get("mode"));
  const symbol = normSymbol(sp.get("symbol"));
  const tf = normTf(sp.get("tf"));
  const kv = getKV(env);
  if (!mode || !symbol || !tf) {
    return json({ ok: false, error: "Invalid mode, symbol or timeframe" }, 400);
  }
  if (!kv) {
    return json({ ok: true, configured: false, persisted: false, memory: null, warning: "No KV binding (MP_AI_KV or SITE_KV) configured" });
  }
  const key = PREFIX + mode + ":" + symbol + ":" + tf;
  let state = null, global = null;
  try {
    const [rawState, rawGlobal] = await Promise.all([kv.get(key), kv.get(GLOBAL_KEY)]);
    state = readState(rawState);
    if (rawGlobal) { try { global = JSON.parse(rawGlobal); } catch { global = null; } }
  } catch {
    return json({ ok: true, configured: true, persisted: false, memory: null, warning: "KV read failed" });
  }
  const records = state && state.records ? state.records : [];
  const stats = calcStats(records, symbol, mode, tf);
  return json({
    ok: true,
    configured: true,
    persisted: !!state,
    memory: memoryPayload(state, stats, summarizeGlobal(global), true)
  });
}

export async function onRequestPost({ request, env }) {
  const kv = getKV(env);
  let body;
  try {
    const text = await request.text();
    if (!text || text.length > MAX_BODY) return json({ ok: false, error: "Invalid payload size" }, 400);
    body = JSON.parse(text);
  } catch {
    return json({ ok: false, error: "Invalid JSON" }, 400);
  }
  if (!body || typeof body !== "object") return json({ ok: false, error: "Invalid body" }, 400);
  const mode = normMode(body.mode);
  const symbol = normSymbol(body.symbol);
  const tf = normTf(body.tf);
  if (!mode || !symbol || !tf) return json({ ok: false, error: "Invalid mode, symbol or timeframe" }, 400);

  const incoming = Array.isArray(body.records)
    ? body.records.slice(-MAX_POST_RECORDS).map(cleanRecord).filter(Boolean)
    : [];
  const model = cleanModel(body.model);
  const context = cleanContext(body.context);
  if (!incoming.length && !model && !context) return json({ ok: false, error: "No valid learning data" }, 400);

  if (!kv) {
    // Do not break the app when KV is not configured; report honestly that
    // nothing was persisted and return no server memory.
    return json({
      ok: true, configured: false, persisted: false, added: 0, memory: null,
      warning: "No KV binding (MP_AI_KV or SITE_KV) configured"
    });
  }

  const key = PREFIX + mode + ":" + symbol + ":" + tf;
  let state = null, global = null;
  try {
    const [rawState, rawGlobal] = await Promise.all([kv.get(key), kv.get(GLOBAL_KEY)]);
    state = readState(rawState) || { records: [], model: null, context: null, updatedAt: 0, createdAt: Date.now() };
    if (rawGlobal) { try { global = JSON.parse(rawGlobal); } catch { global = null; } }
  } catch {
    return json({ ok: true, configured: true, persisted: false, added: 0, memory: null, warning: "KV read failed" });
  }

  // Preserve the FIRST stored prediction for each candle timestamp: learned
  // history must stay out-of-sample rather than rewritten with hindsight.
  const byT = new Map();
  state.records.forEach((r) => {
    const c = cleanRecord(r);
    if (c) byT.set(c.t, c);
  });
  let added = 0, changed = false;
  for (let i = 0; i < incoming.length; i++) {
    const r = incoming[i];
    if (!byT.has(r.t)) {
      byT.set(r.t, r);
      added += 1;
      changed = true;
    }
  }
  const modelChanged = model && JSON.stringify(model) !== JSON.stringify(state.model);
  const contextChanged = context && JSON.stringify(context) !== JSON.stringify(state.context);
  if (added) {
    const merged = Array.from(byT.values()).sort((a, b) => a.t - b.t).slice(-MAX_RECORDS);
    state.records = merged;
  }
  if (modelChanged) state.model = model;
  if (contextChanged) state.context = context;
  if (added || modelChanged || contextChanged) {
    state.updatedAt = Date.now();
    if (!state.createdAt) state.createdAt = state.updatedAt;
  }

  const stats = calcStats(state.records, symbol, mode, tf);
  let globalSummary = summarizeGlobal(global);

  if (!added && !modelChanged && !contextChanged && state.records.length) {
    return json({ ok: true, configured: true, persisted: true, added: 0, memory: memoryPayload(state, stats, globalSummary, true) });
  }

  // Persist symbol state first, then roll up a compact global memory summary.
  try {
    await kv.put(key, JSON.stringify(state));
  } catch {
    return json({ ok: true, configured: true, persisted: false, added: 0, memory: null, warning: "KV write failed" });
  }

  try {
    if (!global || typeof global !== "object") global = { symbols: {}, updatedAt: 0 };
    if (!global.symbols || typeof global.symbols !== "object") global.symbols = {};
    global.symbols[mode + ":" + symbol + ":" + tf] = {
      n: stats.n,
      acc: stats.acc,
      baseAcc: stats.baseAcc,
      brierSkill: stats.brierSkill,
      proven: !!stats.proven,
      lastT: stats.lastT,
      updatedAt: Date.now()
    };
    const entries = Object.entries(global.symbols).sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0));
    if (entries.length > MAX_SYMBOLS) global.symbols = Object.fromEntries(entries.slice(0, MAX_SYMBOLS));
    global.updatedAt = Date.now();
    globalSummary = summarizeGlobal(global);
    await kv.put(GLOBAL_KEY, JSON.stringify(global));
  } catch {
    // Symbol memory is already saved; global summary is best-effort.
  }

  return json({
    ok: true, configured: true, persisted: true, added,
    memory: memoryPayload(state, stats, globalSummary, true)
  });
}
