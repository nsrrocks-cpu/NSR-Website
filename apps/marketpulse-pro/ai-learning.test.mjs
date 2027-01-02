/* AI learning fixes regression tests. Run: node ai-learning.test.mjs */
import assert from 'node:assert';
import fs from 'node:fs';
import vm from 'node:vm';
import { _test as W } from '../../worker/src/index.js';
import { _test as F } from '../../functions/api/mp-ai.js';
import { _test as NEWS } from '../../functions/api/mp-news.js';

let n = 0;
const t = (name, fn) => { fn(); n++; console.log('PASS', n, name); };

// 1. Worker batch fills memory to cap
t('MAX_BATCH fills MAX_RECORDS memory cap', () => {
  assert.strictEqual(W.MAX_BATCH, W.MAX_RECORDS);
  assert.strictEqual(W.MAX_BATCH, W.MAX_RECORDS);
});

// 6. Deeper history ranges
t('deeper Yahoo ranges at measured caps (no failing 6mo/3mo intraday)', () => {
  assert.strictEqual(W.TF_PERIOD_DAYS['5m'], 59);   // Yahoo 60-day cap, measured live
  assert.strictEqual(W.TF_PERIOD_DAYS['15m'], 59);
  assert.strictEqual(W.TF_PERIOD_DAYS['1m'], 7);
  assert.strictEqual(W.TF_PERIOD_DAYS['1h'], 729);
  assert.strictEqual(W.MAX_RECORDS, 4000);
});

t('speed lanes: 153 lanes, 52 symbols, ~2533 unique lessons/hour steady', () => {
  const w = W.parseWatchlist({});
  assert.strictEqual(w.length, 153);
  assert.strictEqual(new Set(w.map((x) => x.symbol)).size, 52);
  const c = {};
  w.forEach((x) => { c[x.tf] = (c[x.tf] || 0) + 1; });
  assert.deepStrictEqual(c, { '1m': 28, '5m': 52, '15m': 52, '1h': 21 });
  assert.strictEqual(c['1m'] * 60 + c['5m'] * 12 + c['15m'] * 4 + c['1h'], 2533);
  // no duplicate lane = no recounted candle
  assert.strictEqual(new Set(w.map((x) => x.mode + ':' + x.symbol + ':' + x.tf)).size, 153);
});

t('stale dashboard watchlist var cannot shrink lanes (union)', () => {
  const w = W.parseWatchlist({ MP_WATCHLIST: JSON.stringify([{ mode: 'stock', symbol: '^NSEI', yahoo: '^NSEI', tf: '5m' }]) });
  assert.strictEqual(w.length, 153);
});

t('bucket prefix index: ctx bias uses earlier records only, no mutation', () => {
  const candles = [];
  let price = 100;
  for (let i = 0; i < 300; i++) { price *= 1.001; candles.push({ t: i * 900000, o: price, h: price * 1.002, l: price * 0.998, c: price, v: 1 }); }
  const prior = candles.slice(0, 200).map((c) => ({ t: c.t, p: 0.5, y: 1, b: 0.5, ctx: 'extreme-fear' }));
  const ctxHist = [{ at: 0, fearGreed: 10, vix: null, funding: null }];
  const recs = W.resolvedRecords(candles, '15m', Date.now() + 1e13, ctxHist, prior, '^NSEI');
  assert.ok(recs.length > 200);
  assert.ok(!('_upPrefix' in prior[0]), 'stored records never mutated');
});

// 3. Pattern slug normalization (page name == worker name)
t('pattern slug matches worker bucket', () => {
  assert.strictEqual(F.cleanPattern('Bullish Engulfing'), 'bullish-engulfing');
  assert.strictEqual(F.cleanPattern('bearish-engulfing'), 'bearish-engulfing');
  assert.strictEqual(F.cleanPattern(' Morning  Star '), 'morning-star');
});

// 2. Model merge: page validation must not erase worker weights and vice versa
t('model merge preserves weights + validation', () => {
  const state = { records: [], model: { weights: [0.1, 0.2], samples: 900, fastLearner: true }, context: null, updatedAt: 0, createdAt: 1 };
  const pageModel = F.cleanModel({ acc: 54.2, baseAcc: 52.0, auc: 0.55, brierSkill: 0.01, nVal: 300, samples: 800, edge1: true });
  F.mergeIncoming(state, [], pageModel, null);
  assert.deepStrictEqual(state.model.weights, [0.1, 0.2], 'weights preserved');
  assert.strictEqual(state.model.acc, 54.2);
  assert.strictEqual(state.model.nVal, 300);
  // worker-style weights-only update keeps validation
  const workerModel = F.cleanModel({ weights: [0.3, 0.4], samples: 1500, fastLearner: true });
  F.mergeIncoming(state, [], workerModel, null);
  assert.deepStrictEqual(state.model.weights, [0.3, 0.4]);
  assert.strictEqual(state.model.acc, 54.2, 'validation preserved');
  assert.strictEqual(state.model.nVal, 300);
});

// 4. Context: Bybit funding fallback forms crowded buckets
t('bybit funding fallback + crowded bucket', () => {
  const snap = W.snapshotFeatures({ fetchedAt: 123, sources: {
    binanceFunding: { error: 'HTTP 403' },
    bybitLinear: { fundingRate: 0.0009 },
    vix: { value: 31, source: 'Stooq ^VIX (FRED fallback)' },
    fearGreed: { value: 50 }
  }});
  assert.strictEqual(snap.funding, 0.0009);
  assert.strictEqual(snap.vix, 31);
  assert.strictEqual(W.contextBucket(snap), 'crowded-long');
  const snap2 = W.snapshotFeatures({ fetchedAt: 124, sources: { vix: { value: 31 }, fearGreed: { value: 50 } } });
  assert.strictEqual(W.contextBucket(snap2), 'high-vix');
});

// 5. Drift shrink (worker)
t('drift shrink pulls odds to 50% on poor recent form', () => {
  assert.strictEqual(W.driftShrink(0.65, 30, 20), 0.59); // 40% shrink of 15pp
  assert.strictEqual(W.driftShrink(0.65, 55, 20), 0.65); // good form: untouched
  assert.strictEqual(W.driftShrink(0.65, 30, 5), 0.65);  // too few samples
  assert.ok(W.driftShrink(0.35, 30, 20) > 0.35);          // bearish odds shrink too
});

// 3+5. Page side: slug pattern bucket applies + drift shrink in aiMemoryAdjust
const store = { mp_sound: 'false' };
const els = {};
const fakeEl = (id) => els[id] || (els[id] = { id, hidden: true, innerHTML: '', textContent: '', className: '', style: {}, dataset: {}, addEventListener() {}, appendChild() {}, scrollIntoView() {}, remove() {} });
const sandbox = {
  console, setTimeout, clearTimeout, setInterval, clearInterval,
  localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }, key: i => Object.keys(store)[i] || null, get length() { return Object.keys(store).length; } },
  document: { getElementById: id => id === 'chartCanvas' ? null : fakeEl(id), createElement: () => fakeEl('tmp' + Math.random()), querySelectorAll: () => [], documentElement: {}, hidden: false },
  navigator: {}, location: { search: '' }, URLSearchParams,
  fetch: () => Promise.reject(new Error('offline in tests')),
};
sandbox.window = sandbox; sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(new URL('./app.js', import.meta.url), 'utf8'), sandbox, { filename: 'app.js' });
const MP = sandbox.window.MP;
assert(MP && MP.aiMemoryAdjust, 'aiMemoryAdjust exported');

t('page pattern nudge applies via slug bucket', () => {
  const mem = { n: 600, calBias: 0, baseUp: 50, recent: { n: 20, acc: 55 },
    patternStats: { 'bullish-engulfing': { n: 40, up: 28, upPct: 70 } }, regimeStats: {} };
  const out = MP.aiMemoryAdjust(0.55, mem, 'Bullish Engulfing', 'range');
  assert.ok(out.bucket && out.bucket.type === 'pattern', 'pattern bucket matched');
  assert.ok(out.p > 0.55, 'up nudge applied');
});

t('page drift shrink on 30% recent form', () => {
  const mem = { n: 639, calBias: 0, baseUp: 50, recent: { n: 20, acc: 30 }, patternStats: {}, regimeStats: {} };
  const out = MP.aiMemoryAdjust(0.65, mem, '', 'range');
  assert.ok(out.p < 0.65 && out.p > 0.5, 'odds pulled toward 50%: ' + out.p);
  assert.ok(/recent form/.test(out.note));
});

console.log('\nAll ' + n + ' AI learning tests passed');

t('learning POST origin check', () => {
  const req = (origin) => ({ headers: { get: (h) => h === 'origin' ? origin : null } });
  assert.strictEqual(F.sameOrigin(req('https://natwarrathore.in')), true);
  assert.strictEqual(F.sameOrigin(req('https://natwar-creative-world.pages.dev')), true);
  assert.strictEqual(F.sameOrigin(req('https://evil.example.com')), false);
  assert.strictEqual(F.sameOrigin(req(null)), false);
});
t('cleanModel keeps worker validation fields', () => {
  const m = F.cleanModel({ acc: 51.2, nVal: 1200, validationSource: 'worker-replay', updatedAt: 123 });
  assert.strictEqual(m.acc, 51.2);
  assert.strictEqual(m.nVal, 1200);
  assert.strictEqual(m.validationSource, 'worker-replay');
});
console.log('Origin/validation tests done. Total:', n);
t('experts: exact origin + record clamp/ancient reject', () => {
  const req = (origin) => ({ headers: { get: (h) => h === 'origin' ? origin : null } });
  assert.strictEqual(F.sameOrigin(req('https://evil.pages.dev')), false);
  const now = Date.now();
  assert.strictEqual(F.cleanRecord({ t: now - 1000, p: 0.99, y: 1 }).p, 0.65);
  assert.strictEqual(F.cleanRecord({ t: now - 10 * 365 * 86400000, p: 0.5, y: 1 }), null);
});
console.log('Expert backend tests done. Total:', n);

// ---- audit round: proven gate / corrupt KV / POST validation ----
const goodRecs = (count) => Array.from({ length: count }, (_, i) => {
  const y = i % 2;
  return { t: 1700000000000 + i * 300000, p: y ? 0.62 : 0.42, y, b: 0.5, pat: '', reg: 'range' };
});
t('audit: server proven needs live-forward n>=100 + n>=300 (replay alone never proven)', () => {
  assert.strictEqual(F.calcStats(goodRecs(300), 'BTCUSDT', 'crypto', '5m').proven, false);
  const live = goodRecs(300).map((r,i)=> i<150 ? {...r, src:'live-forward'} : r);
  assert.strictEqual(F.calcStats(live, 'BTCUSDT', 'crypto', '5m').proven, true);
});
t('audit: worker proven needs AUC>=0.54 + n>=300', () => {
  const st = W.statsFor(goodRecs(300));
  assert.ok(st.auc >= 0.54, 'auc computed: ' + st.auc);
  assert.strictEqual(st.proven, true);
  assert.strictEqual(W.statsFor(goodRecs(100)).proven, false);
});
t('audit: corrupt stored state throws, never treated as empty', () => {
  assert.throws(() => F.readState('{not json'));
  assert.throws(() => F.readState('{"records":"nope"}'));
  assert.strictEqual(F.readState(null), null);
  assert.strictEqual(F.parseGlobal('{bad').corrupt, true);
});
t('audit: symbol allowlist + resolved/grid record validation', () => {
  assert.strictEqual(F.symbolAllowed('crypto', 'BTCUSDT'), true);
  assert.strictEqual(F.symbolAllowed('crypto', 'EVIL;DROP'), false);
  assert.strictEqual(F.symbolAllowed('mcom', 'SI=F'), true);
  assert.strictEqual(F.symbolAllowed('mcom', 'XX=F'), false);
  assert.strictEqual(F.symbolAllowed('stock', '^NSEI'), true);
  assert.strictEqual(F.symbolAllowed('stock', 'RELIANCE.NS'), true);
  const now = 1700001000000;
  const aligned = Math.floor((now - 600000) / 300000) * 300000;
  assert.strictEqual(F.recordsValid([{ t: aligned }], 'crypto', '5m', now), true);
  assert.strictEqual(F.recordsValid([{ t: aligned + 60000 }], 'crypto', '5m', now), false, 'off-grid rejected');
  assert.strictEqual(F.recordsValid([{ t: now - 60000 }], 'crypto', '5m', now), false, 'unresolved rejected');
});
t('audit: live-forward stats kept separate from replay', () => {
  const recs = goodRecs(20).map((r, i) => i < 10 ? { ...r, src: 'live-forward', issuedAt: r.t } : { ...r, src: 'replay', issuedAt: r.t });
  const st = F.calcStats(recs, 'BTCUSDT', 'crypto', '5m');
  assert.strictEqual(st.liveN, 10);
  assert.strictEqual(st.replayN, 10);
  assert.strictEqual(F.cleanRecord({ t: Date.now() - 3600000, p: 0.55, y: 1, src: 'live-forward', issuedAt: Date.now() - 3600000 }).src, undefined, 'client cannot claim live-forward provenance');
  assert.strictEqual(F.cleanRecord({ t: Date.now() - 3600000, p: 0.55, y: 1, src: 'forged' }).src, undefined);
});
console.log('Audit backend tests done. Total:', n);

// ---- hit-ratio gate round ----
t('hit gate: range regime <48% n>=100 blocks + shrinks odds', () => {
  const mem = { n: 1200, calBias: 0, baseUp: 49.7, auc: 0.501, recent: { n: 20, acc: 55 },
    patternStats: {}, regimeStats: { range: { n: 210, up: 100, upPct: 47.6, hits: 97, acc: 46.2 } } };
  const out = MP.aiMemoryAdjust(0.60, mem, '', 'range');
  assert.strictEqual(out.gateBlocked, true);
  assert.ok(out.p < 0.56 && out.p > 0.5, 'shrunk toward 50: ' + out.p);
});
t('hit gate: good regime not blocked', () => {
  const mem = { n: 1200, calBias: 0, baseUp: 49.7, auc: 0.501, recent: { n: 20, acc: 55 },
    patternStats: {}, regimeStats: { bullTrend: { n: 404, up: 210, upPct: 52, hits: 213, acc: 52.7 } } };
  const out = MP.aiMemoryAdjust(0.60, mem, '', 'bullTrend');
  assert.strictEqual(out.gateBlocked, false);
});
t('hit gate: anti-predictive AUC<0.48 n>=300 blocks', () => {
  const mem = { n: 1200, calBias: 0, baseUp: 48.9, auc: 0.462, recent: { n: 20, acc: 55 },
    patternStats: {}, regimeStats: {} };
  const out = MP.aiMemoryAdjust(0.60, mem, '', 'bullTrend');
  assert.strictEqual(out.gateBlocked, true);
  assert.ok(/past calls here were often wrong/.test(out.gateNote));
});
t('selective stats: gated hit beats ungated, coverage shown', () => {
  // 300 range records mostly wrong + 300 trend records mostly right.
  const recs = [];
  for (let i = 0; i < 600; i++) {
    const range = i % 2 === 0;
    const y = range ? (i % 4 === 0 ? 1 : 0) : 1; // range: p=0.6 up-call hits 50%... make worse below
    recs.push({ t: 1700000000000 + i * 300000, p: 0.6, y: range ? 0 : 1, b: 0.5, pat: '', reg: range ? 'range' : 'bullTrend' });
  }
  const st = F.calcStats(recs, 'BTCUSDT', 'crypto', '15m');
  assert.ok(st.selective, 'selective reported');
  assert.ok(st.selective.acc > st.acc + 1, st.selective.acc + ' > ' + st.acc);
  assert.ok(st.selective.coverage >= 30 && st.selective.coverage < 100);
});
t('selective stats: no fake improvement when uniform', () => {
  const recs = goodRecs(400).map(r => ({ ...r, reg: 'range' }));
  const st = F.calcStats(recs, 'BTCUSDT', 'crypto', '15m');
  assert.strictEqual(st.selective, null);
});

// ---- hit-ratio round 2: pattern gate ----
t('pattern gate: losing pattern <48% shrunk n>=50 blocks + shrinks odds', () => {
  const mem = { n: 1200, acc: 51.2, calBias: 0, baseUp: 49.7, auc: 0.501, recent: { n: 20, acc: 55 },
    patternStats: { 'strong-bull': { n: 59, up: 23, upPct: 39, hits: 27, acc: 45.8 } },
    regimeStats: { bullTrend: { n: 404, up: 210, upPct: 52, hits: 213, acc: 52.7 } } };
  const out = MP.aiMemoryAdjust(0.60, mem, 'Strong Bull', 'bullTrend');
  assert.strictEqual(out.gateBlocked, true);
  assert.ok(/past calls on this candle pattern were right only/.test(out.gateNote), out.gateNote);
  assert.ok(out.p < 0.56 && out.p > 0.5, 'shrunk toward 50: ' + out.p);
});
t('pattern gate: good pattern and small sample not blocked (shrinkage)', () => {
  const good = { n: 1200, acc: 51.2, calBias: 0, baseUp: 49.7, auc: 0.501, recent: { n: 20, acc: 55 },
    patternStats: { 'bullish-engulfing': { n: 66, up: 40, upPct: 60.6, hits: 38, acc: 57.6 } }, regimeStats: {} };
  assert.strictEqual(MP.aiMemoryAdjust(0.60, good, 'Bullish Engulfing', 'bullTrend').gateBlocked, false);
  const small = { n: 1200, acc: 51.2, calBias: 0, baseUp: 49.7, auc: 0.501, recent: { n: 20, acc: 55 },
    patternStats: { 'strong-bull': { n: 49, up: 10, upPct: 20.4, hits: 10, acc: 20.4 } }, regimeStats: {} };
  assert.strictEqual(MP.aiMemoryAdjust(0.60, small, 'Strong Bull', 'bullTrend').gateBlocked, false, 'n<50 never blocks');
  // Borderline raw acc pulled above 48 by shrinkage toward symbol acc: no block.
  const borderline = { n: 1200, acc: 55, calBias: 0, baseUp: 49.7, auc: 0.501, recent: { n: 20, acc: 55 },
    patternStats: { 'inside-bar': { n: 50, up: 24, upPct: 48, hits: 23, acc: 46 } }, regimeStats: {} };
  assert.strictEqual(MP.aiMemoryAdjust(0.60, borderline, 'Inside Bar', 'bullTrend').gateBlocked, false, 'shrunk (23+11)/70=48.6% not blocked');
});
t('pattern gate: worker helper same rule', () => {
  assert.strictEqual(W.patternGateBlocked({ n: 59, hits: 27 }, 0.512), true);
  assert.strictEqual(W.patternGateBlocked({ n: 52, hits: 24 }, 0.512), true, 'shooting-star-like');
  assert.strictEqual(W.patternGateBlocked({ n: 66, hits: 38 }, 0.512), false);
  assert.strictEqual(W.patternGateBlocked({ n: 49, hits: 0 }, 0.512), false, 'n<50');
  assert.strictEqual(W.patternGateBlocked(null, 0.512), false);
});
t('selective stats: regime+pattern beats regime-only, walk-forward', () => {
  // Same good regime; strong-bull calls always wrong, breakout always right.
  const recs = [];
  for (let i = 0; i < 600; i++) {
    const bad = i % 2 === 0;
    recs.push({ t: 1700000000000 + i * 300000, p: 0.6, y: bad ? 0 : 1, b: 0.5,
      pat: bad ? 'strong-bull' : 'breakout20', reg: 'bullTrend' });
  }
  const st = F.calcStats(recs, '^NSEI', 'stock', '5m');
  assert.ok(st.selective, 'selective reported');
  assert.strictEqual(st.selective.mode, 'regime+pattern');
  assert.ok(st.selective.acc > st.acc + 1, st.selective.acc + ' > ' + st.acc);
  assert.ok(st.selective.coverage >= 30 && st.selective.coverage < 100);
  // No lookahead: the first 50 bad-pattern records (before n>=50 evidence)
  // are still counted in gated n, so coverage stays well above 50%.
  assert.ok(st.selective.coverage > 55, 'early records not retro-blocked: ' + st.selective.coverage);
});
t('selective stats: coverage floor rejects abstention gaming', () => {
  // 90% losing pattern: gating it would leave <30% coverage -> no report.
  const recs = [];
  for (let i = 0; i < 1000; i++) {
    const bad = i % 10 !== 0;
    recs.push({ t: 1700000000000 + i * 300000, p: 0.6, y: bad ? 0 : 1, b: 0.5,
      pat: bad ? 'strong-bull' : 'breakout20', reg: 'bullTrend' });
  }
  const st = F.calcStats(recs, '^NSEI', 'stock', '5m');
  assert.strictEqual(st.selective, null);
});

// ---- hit-ratio round 3: losing-symbol conditional blend ----
t('blend: losing symbol lean flips toward measured up-rate, TAKE blocked', () => {
  // BTC-like: acc 47%, strong-bear next candle up 63.6% while model leans down.
  const mem = { n: 1200, acc: 47, calBias: 0, baseUp: 48.9, auc: 0.462, recent: { n: 20, acc: 55 },
    patternStats: { 'strong-bear': { n: 110, up: 70, upPct: 63.6, hits: 40, acc: 36.4 } },
    regimeStats: { range: { n: 300, up: 129, upPct: 43, hits: 129, acc: 43 } } };
  const out = MP.aiMemoryAdjust(0.45, mem, 'Strong Bear', 'range');
  assert.strictEqual(out.blendApplied, true);
  assert.ok(out.p > 0.5, 'lean corrected up: ' + out.p);
  assert.strictEqual(out.gateBlocked, true, 'TAKE still blocked');
});
t('blend: winning symbol keeps weak nudge, no blend, not blocked', () => {
  const mem = { n: 1200, acc: 51.2, calBias: 0, baseUp: 49.7, auc: 0.501, recent: { n: 20, acc: 55 },
    patternStats: { 'strong-bear': { n: 110, up: 70, upPct: 63.6, hits: 40, acc: 36.4 } },
    regimeStats: { bullTrend: { n: 404, up: 210, upPct: 52, hits: 213, acc: 52.7 } } };
  const out = MP.aiMemoryAdjust(0.44, mem, 'Strong Bear', 'bullTrend');
  assert.strictEqual(out.blendApplied, false);
  assert.ok(out.p < 0.5, 'lean not flipped by blend: ' + out.p);
});
t('blend: worker helper caps + min sample', () => {
  assert.ok(W.losingBlendAdj({ n: 110, up: 70 }, 0.489, 0.8, 0.08) > 0.05);
  assert.strictEqual(W.losingBlendAdj({ n: 11, up: 11 }, 0.5, 0.8, 0.08), 0, 'n<12');
  assert.ok(W.losingBlendAdj({ n: 10000, up: 10000 }, 0, 0.8, 0.08) <= 0.08, 'cap');
});
t('blend stats: walk-forward beats ungated on losing symbol, no lookahead', () => {
  // Model always calls down (p=0.44) after strong-bear, but next candle is
  // up 2 of 3 times -> losing symbol; blend should flip lean and win.
  const recs = [];
  for (let i = 0; i < 900; i++) {
    if (i % 2 === 0) recs.push({ t: 1700000000000 + i * 900000, p: 0.44, y: i % 6 === 0 ? 0 : 1, b: 0.5, pat: 'strong-bear', reg: 'range' });
    else recs.push({ t: 1700000000000 + i * 900000, p: 0.56, y: 0, b: 0.5, pat: 'inside-bar', reg: 'range' });
  }
  const st = F.calcStats(recs, 'BTCUSDT', 'crypto', '15m');
  assert.ok(st.blend, 'blend reported');
  assert.ok(st.blend.acc > st.blend.ungatedAcc + 1, st.blend.acc + ' > ' + st.blend.ungatedAcc);
  assert.ok(st.blend.n >= 100 && st.blend.n < 900, 'only post-warmup eligible: ' + st.blend.n);
});
t('blend stats: winning symbol reports null (no fake number)', () => {
  const st = F.calcStats(goodRecs(600).map(r => ({ ...r, pat: 'breakout20', reg: 'bullTrend' })), '^NSEI', 'stock', '5m');
  assert.strictEqual(st.blend, null);
});

// ---- hit-ratio round 4: validated pattern x regime interaction blend ----
t('inter blend: validated symbol lean corrected by pair up-rate', () => {
  const mem = { n: 1200, acc: 47.1, calBias: 0, baseUp: 50.9, auc: 0.463, recent: { n: 20, acc: 65 },
    patternStats: { 'strong-bear': { n: 77, up: 49, upPct: 63.6, hits: 28, acc: 36.4 } },
    regimeStats: { range: { n: 222, up: 119, upPct: 53.6, hits: 95, acc: 42.8 } },
    interStats: { 'strong-bear|range': { n: 60, up: 42, upPct: 70, hits: 20, acc: 33.3 } },
    interBlend: { acc: 49.7, ungatedAcc: 46.8, n: 1000 } };
  const out = MP.aiMemoryAdjust(0.45, mem, 'Strong Bear', 'range');
  assert.strictEqual(out.interApplied, true);
  assert.ok(out.p > 0.5, 'pair lean corrected up: ' + out.p);
  assert.strictEqual(out.gateBlocked, true, 'TAKE still blocked on losing symbol');
});
t('inter blend: unvalidated symbol untouched (no fake correction)', () => {
  const mem = { n: 1200, acc: 51.2, calBias: 0, baseUp: 49.3, auc: 0.501, recent: { n: 20, acc: 55 },
    patternStats: { 'strong-bear': { n: 65, up: 36, upPct: 55.4, hits: 32, acc: 49.2 } },
    regimeStats: { bulltrend: { n: 404, up: 194, upPct: 48, hits: 213, acc: 52.7 } },
    interStats: { 'strong-bear|bulltrend': { n: 60, up: 42, upPct: 70, hits: 20, acc: 33.3 } },
    interBlend: null };
  const out = MP.aiMemoryAdjust(0.44, mem, 'Strong Bear', 'bullTrend');
  assert.strictEqual(out.interApplied, false);
  assert.strictEqual(out.blendApplied, false);
});
t('inter blend: worker helper caps + validation gate', () => {
  assert.ok(W.interBlendAdj({ n: 60, up: 42 }, 0.509) > 0.03);
  assert.strictEqual(W.interBlendAdj({ n: 11, up: 11 }, 0.5), 0, 'n<12');
  assert.ok(W.interBlendAdj({ n: 10000, up: 10000 }, 0) <= 0.06, 'cap 6pp');
  assert.strictEqual(W.interValidated(99, 40, 60), false, 'n<100');
  assert.strictEqual(W.interValidated(1000, 468, 497), true, '>1pp');
  assert.strictEqual(W.interValidated(1000, 468, 478), false, 'exactly 1pp not enough');
});
t('inter blend stats: walk-forward validated where pair signal is real', () => {
  // strong-bear in range: next candle up 2/3, model calls down;
  // inside-bar in range: down, model calls down (correct).
  const recs = [];
  for (let i = 0; i < 900; i++) {
    if (i % 2 === 0) recs.push({ t: 1700000000000 + i * 900000, p: 0.44, y: i % 6 === 0 ? 0 : 1, b: 0.5, pat: 'strong-bear', reg: 'range' });
    else recs.push({ t: 1700000000000 + i * 900000, p: 0.44, y: 0, b: 0.5, pat: 'inside-bar', reg: 'range' });
  }
  const st = F.calcStats(recs, 'BTCUSDT', 'crypto', '15m');
  assert.ok(st.interBlend, 'interBlend reported');
  assert.ok(st.interBlend.acc > st.interBlend.ungatedAcc + 1);
  assert.ok(st.interStats['strong-bear|range'].n >= 12, 'pair stats exposed');
});
t('inter blend stats: no pair signal reports null (no fake number)', () => {
  const st = F.calcStats(goodRecs(600).map(r => ({ ...r, pat: 'breakout20', reg: 'bullTrend' })), '^NSEI', 'stock', '5m');
  assert.strictEqual(st.interBlend, null);
});


// ---- live/wait round: canonical key, src preservation, interStats slice, soft gate ----
t('mp-ai canonical key: ^NSEBANK/BANKNIFTY -> ^NIFTYBANK lane, BTC -> BTCUSDT', () => {
  assert.strictEqual(F.normSymbol('^NSEBANK', 'stock'), '^NIFTYBANK');
  assert.strictEqual(F.normSymbol('BANKNIFTY', 'stock'), '^NIFTYBANK');
  assert.strictEqual(F.normSymbol('^NIFTYBANK', 'stock'), '^NIFTYBANK');
  assert.strictEqual(F.normSymbol('BTC', 'crypto'), 'BTCUSDT');
  assert.strictEqual(F.normSymbol('ETHBTC', 'crypto'), 'ETHBTC');
  assert.strictEqual(F.normSymbol('^NSEI', 'stock'), '^NSEI');
});
t('src preservation: stored provenance kept, POST cannot claim it', () => {
  const now = Date.now();
  const stored = { records: [
    { t: now - 7200000, p: 0.55, y: 1, src: 'live-forward', issuedAt: now - 7200000 },
    { t: now - 3600000, p: 0.55, y: 0, src: 'worker-replay' },
    { t: now - 1800000, p: 0.55, y: 1, src: 'replay' },
    { t: now - 900000, p: 0.55, y: 1, src: 'forged' }
  ], model: null, context: null, updatedAt: 1, createdAt: 1 };
  const out = F.sanitizeState(stored);
  assert.deepStrictEqual(out.records.map(r => r.src), ['live-forward', 'worker-replay', 'replay', undefined]);
  assert.strictEqual(F.cleanRecord({ t: now - 3600000, p: 0.55, y: 1, src: 'live-forward' }).src, undefined, 'untrusted POST stripped');
  assert.strictEqual(F.cleanRecord({ t: now - 3600000, p: 0.55, y: 1, src: 'worker-replay' }).src, undefined);
});
t('interStats slice top 200 (not 30)', () => {
  const recs = [];
  for (let i = 0; i < 300; i++)
    recs.push({ t: 1700000000000 + i * 300000, p: 0.55, y: i % 2, b: 0.5, pat: 'pat' + (i % 60), reg: 'reg' + Math.floor(i / 60) });
  const st = F.calcStats(recs, 'BTCUSDT', 'crypto', '5m');
  assert.strictEqual(Object.keys(st.interStats).length, 200);
});
t('soft gate: gateAcc exposed, smaller-size note, odds shrunk not blocked', () => {
  const mem = { n: 1200, acc: 47.2, calBias: 0, baseUp: 49.7, auc: 0.49, recent: { n: 20, acc: 55 },
    patternStats: {}, regimeStats: { range: { n: 210, up: 100, upPct: 47.6, hits: 97, acc: 46.2 } } };
  const out = MP.aiMemoryAdjust(0.60, mem, 'none', 'range');
  assert.strictEqual(out.gateBlocked, true);
  assert.strictEqual(out.gateAcc, 46.2);
  assert.match(out.gateNote, /smaller size/);
  assert.doesNotMatch(out.gateNote, /TAKE blocked/);
  assert.ok(out.p < 0.60 && out.p > 0.52, 'shrunk but TAKE-able on clear move: ' + out.p);
});
t('taxonomy bucket match: worker pattern name hits patternStats directly', () => {
  const mem = { n: 600, calBias: 0, baseUp: 50, recent: { n: 20, acc: 55 },
    patternStats: { 'strong-bull': { n: 40, up: 28, upPct: 70, hits: 24, acc: 60 } }, regimeStats: {} };
  const out = MP.aiMemoryAdjust(0.55, mem, 'strong-bull', 'bulltrend');
  assert.ok(out.bucket && out.bucket.type === 'pattern' && out.bucket.name === 'strong-bull');
});

// async: POST caps/validation + worker corrupt-KV lane abort (no put)

// Round 5 session-phase blend: validated only, no lookahead
t('phaseOf: India open/mid/close + crypto blocks', () => {
  const ist=(h,m)=>Date.UTC(2027,0,4,h-5,m-30);
  assert.strictEqual(F.phaseOf(ist(9,30),'stock'),'open');
  assert.strictEqual(F.phaseOf(ist(12,0),'stock'),'mid');
  assert.strictEqual(F.phaseOf(ist(15,0),'stock'),'close');
  assert.strictEqual(F.phaseOf(ist(20,0),'stock'),'off');
  assert.strictEqual(F.phaseOf(Date.UTC(2027,0,4,13,0),'crypto'),'utc2');
});
t('phaseBlendStats: enables only when walk-forward beats ungated >1pp', () => {
  const recs=[]; let t0=Date.UTC(2026,11,1,4,0); // 09:30 IST open phase
  for(let d=0;d<40;d++){ for(let i=0;i<10;i++){ recs.push({t:t0+d*86400000+i*300000,p:0.45,y:1}); recs.push({t:t0+d*86400000+3*3600000+i*300000,p:0.55,y:0}); } }
  const r=F.phaseBlendStats(recs,'stock');
  assert(r && r.acc>r.ungatedAcc+1, JSON.stringify(r));
  const flat=[]; for(let d=0;d<40;d++){ for(let i=0;i<10;i++){ flat.push({t:t0+d*86400000+i*300000,p:0.55,y:i%2}); } }
  assert.strictEqual(F.phaseBlendStats(flat,'stock'),null);
});

// Round 6 challengers: prev-candle / weekday / confidence-band, validated only
t('prevBlendStats: mean-reversion signal enables, flat stays null, gap excluded', () => {
  const recs = []; const t0 = Date.UTC(2026, 11, 1, 4, 0);
  for (let i = 0; i < 800; i++) recs.push({ t: t0 + i * 300000, p: 0.52, y: i % 2 });
  const r = F.prevBlendStats(recs, '5m');
  assert(r && r.acc > r.ungatedAcc + 1, JSON.stringify(r));
  const flat = []; for (let i = 0; i < 800; i++) flat.push({ t: t0 + i * 300000, p: 0.55, y: 1 });
  assert.strictEqual(F.prevBlendStats(flat, '5m'), null);
  assert.strictEqual(F.prevKeyOf([{ t: 0, y: 1 }, { t: 3600000, y: 0 }], 1, '5m'), null);
  assert.strictEqual(F.prevKeyOf([{ t: 0, y: 1 }, { t: 300000, y: 0 }], 1, '5m'), 'prev-up');
});
t('weekdayBlendStats + bandBlendStats: validated only', () => {
  const recs = []; const t0 = Date.UTC(2026, 10, 2, 4, 0);
  for (let w = 0; w < 30; w++) for (let d = 0; d < 5; d++) for (let i = 0; i < 10; i++)
    recs.push({ t: t0 + (w * 7 + d) * 86400000 + i * 300000, p: 0.45, y: d === 0 ? 1 : 0 });
  const r = F.weekdayBlendStats(recs, 'stock');
  assert(r && r.acc > r.ungatedAcc + 1, JSON.stringify(r));
  const band = []; const t1 = Date.UTC(2026, 11, 1, 4, 0);
  for (let i = 0; i < 800; i++) band.push({ t: t1 + i * 300000, p: i % 2 ? 0.54 : 0.46, y: i % 2 ? 0 : 1 });
  const b = F.bandBlendStats(band);
  assert(b && b.acc > b.ungatedAcc + 1, JSON.stringify(b));
  assert.strictEqual(F.bandKeyOf(0.44), 'b35'); assert.strictEqual(F.bandKeyOf(0.52), 'b50');
});
t('page round-6: validated prev lean applies, unvalidated does not; phase lean not gate-shrunk', () => {
  const mem = { n: 1200, acc: 47, auc: 0.46, calBias: 0, baseUp: 50, recent: { n: 20, acc: 55 },
    patternStats: {}, regimeStats: {}, prevBlend: { acc: 52, ungatedAcc: 47, n: 900 },
    prevStats: { 'prev-up': { n: 500, up: 200, upPct: 40 } } };
  const out = MP.aiMemoryAdjust(0.55, mem, 'none', 'range', true);
  assert.ok(out.p < 0.55, 'prev-up mean-reversion lean down: ' + out.p);
  const out2 = MP.aiMemoryAdjust(0.55, { ...mem, prevBlend: null }, 'none', 'range', true);
  assert.ok(!/previous-candle/.test(out2.note), 'unvalidated prev blend ignored');
  const ph = { n: 300, up: 180, upPct: 60 };
  const mem3 = { n: 1200, acc: 47, auc: 0.46, calBias: 0, baseUp: 50, recent: { n: 20, acc: 55 },
    patternStats: {}, regimeStats: { range: { n: 200, up: 100, upPct: 50, acc: 43 } },
    phaseBlend: { acc: 52, ungatedAcc: 47, n: 900 },
    phaseStats: { open: ph, mid: ph, close: ph, 'mcx-morning': ph, 'mcx-evening': ph, utc0: ph, utc1: ph, utc2: ph, utc3: ph } };
  const out3 = MP.aiMemoryAdjust(0.55, mem3, 'none', 'range', null);
  assert.ok(out3.p > 0.55, 'phase lean survives gate shrink: ' + out3.p);
});

// Round 7 strong-setup selective hit rate
t('strongStats: high-confidence subset measured walk-forward with coverage', () => {
  const recs = [];
  for (let i = 0; i < 400; i++) {
    const strong = i % 2 === 0;
    recs.push({ t: i * 300000, p: strong ? 0.6 : 0.51, y: strong ? (i % 10 === 8 ? 0 : 1) : (i % 4 === 1 ? 1 : 0), pat: 'none', reg: 'bulltrend' });
  }
  const out = F.strongStats(recs);
  assert.ok(out.candidates.conf55.n >= 50);
  assert.ok(out.candidates.conf55.acc > 70, 'conf55 acc ' + out.candidates.conf55.acc);
  assert.ok(out.best && out.best.n >= 50 && out.best.coverage > 0);
});
t('strongStats: small sample never surfaces a best', () => {
  const recs = Array.from({length: 120}, (_, i) => ({ t: i * 300000, p: 0.6, y: 1, pat: 'none', reg: 'bulltrend' }));
  assert.strictEqual(F.strongStats(recs).best, null);
});
t('worker watchlist not truncated; env lanes union with expanded default', () => {
  const wl = Array.from({length: 29}, (_, i) => ({ mode: 'crypto', symbol: 'S' + i + 'USDT', tf: '15m' }));
  assert.strictEqual(W.parseWatchlist({ MP_WATCHLIST: JSON.stringify(wl) }).length, 153 + 29);
});

// Ensemble v2: 37 specialists, walk-forward, ON only if >1pp better
t('ensemble: 72 specialists defined (60 + 12 market-maker)', () => {
  const keys = F.specKeysOf({ t: Date.UTC(2027,0,4,4,0), p: 0.56, pat: 'hammer', reg: 'bulltrend', ctx: 'neutral' }, 0, [], 'stock', '5m');
  assert.strictEqual(Object.keys(keys).length, 72);
  assert.strictEqual(keys.patFamily, 'bull');
  assert.strictEqual(keys.inter, 'hammer|bulltrend');
});
t('ensemble: pattern signal team beats champion and turns ON', () => {
  // hammer -> up 80%, shooting-star -> up 20%; champion always 0.52 (weak)
  const recs = [];
  for (let i = 0; i < 900; i++) {
    const hammer = i % 2 === 0;
    recs.push({ t: Date.UTC(2026,10,2,4,0) + i * 300000, p: 0.52,
      y: (i % 5 < 4) === hammer ? 1 : 0, pat: hammer ? 'hammer' : 'shooting-star', reg: 'range' });
  }
  const out = F.ensembleStats(recs, 'stock', '5m');
  assert.ok(out.info.acc > out.info.ungatedAcc + 1, JSON.stringify(out.info));
  assert.ok(out.ensemble && out.ensemble.specStats.pattern, 'specStats shipped');
  assert.strictEqual(out.info.specialists, 72);
  assert.ok(out.info.evolution && out.info.evolution.challengersTested >= 8, 'recursive evolution challengers tested');
  assert.ok(Array.isArray(out.info.evolution.retired), 'retired specialists reported');
});
t('ensemble: noise stays OFF but info reports honestly', () => {
  const recs = []; let seed = 123456789;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = 0; i < 700; i++) recs.push({ t: Date.UTC(2026,10,2,4,0) + i * 300000,
    p: 0.52, y: rnd() < 0.5 ? 1 : 0, pat: 'none', reg: 'range' });
  const out = F.ensembleStats(recs, 'stock', '5m');
  assert.strictEqual(out.ensemble, null);
  assert.ok(out.info.n >= 200 && out.info.on === false);
});

(async () => {
  const mkReq = (body, headers) => ({
    headers: { get: (h) => (headers || {})[h.toLowerCase()] || null },
    text: async () => typeof body === 'string' ? body : JSON.stringify(body)
  });
  const origin = { origin: 'https://natwarrathore.in' };
  let r = await F.onRequestPost({ request: mkReq('{}', { ...origin, 'content-length': '99999' }), env: {} });
  assert.strictEqual(r.status, 413, 'content-length cap before read');
  r = await F.onRequestPost({ request: mkReq({ mode: 'crypto', symbol: 'EVIL', tf: '5m', records: [] }, origin), env: {} });
  assert.strictEqual(r.status, 400, 'symbol allowlist');
  r = await F.onRequestPost({ request: mkReq({ mode: 'crypto', symbol: 'BTCUSDT', tf: '5m', records: [{ t: Date.now() - 60000, p: 0.55, y: 1 }] }, origin), env: {} });
  assert.strictEqual(r.status, 400, 'unresolved record rejected, no put');
  n++; console.log('PASS', n, 'audit: POST 413/allowlist/unresolved');

  let puts = 0;
  const kv = { get: async () => '{corrupt', put: async () => { puts++; } };
  await assert.rejects(() => W.learnFromCandles({ MP_AI_KV: kv }, { mode: 'crypto', symbol: 'BTCUSDT', tf: '5m' }, [], Date.now(), []));
  assert.strictEqual(puts, 0, 'corrupt KV: lane aborted, nothing overwritten');
  n++; console.log('PASS', n, 'audit: worker corrupt KV abort, no put');
  console.log('All audit async tests passed. Total:', n);
})().catch((e) => { console.error('AUDIT ASYNC FAIL', e); process.exit(1); });

// News + sentiment + top specialists (2027-01-02)
t('mp-news parses RSS and scores sentiment', () => {
  const items = NEWS.parseRss('<rss><channel><item><title>Nifty rally surge record profit</title><link>https://x</link><pubDate>today</pubDate><source>ET</source></item><item><title>Market crash fall loss warning</title><link>https://y</link></item></channel></rss>');
  assert.strictEqual(items.length, 2);
  assert.ok(items[0].sent > 0 && items[1].sent < 0);
  const sum = NEWS.sentimentSummary(items);
  assert.strictEqual(sum.pos, 1); assert.strictEqual(sum.neg, 1);
});
t('sentiment specialist key + top specialists ranked', () => {
  const recs = [];
  for (let i = 0; i < 600; i++) recs.push({ t: 1700000000000 + i * 300000, p: 0.55, y: i % 3 ? 1 : 0, pat: 'hammer', reg: 'bulltrend', sent: i % 3 ? 'sent-pos' : 'sent-neg' });
  const keys = F.specKeysOf(recs[10], 10, recs, 'stock', '5m');
  assert.strictEqual(keys.sent, recs[10].sent);
  const ens = F.ensembleStats(recs, 'stock', '5m');
  assert.ok(Array.isArray(ens.info.topSpecialists));
  assert.ok(ens.info.specialists >= 38);
});
t('cleanRecord keeps valid sentiment bucket only', () => {
  const now = Date.now();
  assert.strictEqual(F.cleanRecord({ t: now, p: 0.55, y: 1, sent: 'sent-pos' }).sent, 'sent-pos');
  assert.strictEqual(F.cleanRecord({ t: now, p: 0.55, y: 1, sent: 'junk' }).sent, undefined);
});

// 109x speed shards (2027-01-02)
t('speed universe: 1464 unique symbols, 14737 lanes, >200x realised estimate', () => {
  assert.strictEqual(W.SPEED_SYMBOLS.length, 1464);
  assert.strictEqual(new Set(W.SPEED_SYMBOLS).size, 1464, 'no duplicate symbol = no recounted candle');
  const lph = W.speedLessonsPerHour();
  assert.strictEqual(lph.lanes, 14737);
  assert.ok(lph.realisedEstimate >= 200 * 334, 'realised estimate ' + lph.realisedEstimate);
  assert.ok(lph.multipleVs334 >= 200);
  // primary symbols learn only uncovered timeframes in speed shards
  assert.deepStrictEqual(W.speedTfsFor('BTCUSDT'), ['2m', '3m', '4m', '10m', '20m', '30m']);
  assert.deepStrictEqual(W.speedTfsFor('ZECUSDT'), ['1m', '2m', '3m', '4m', '5m', '10m', '15m', '20m', '30m', '1h']);
  // shard sizes bounded for subrequest budget
  const counts = {};
  W.SPEED_SYMBOLS.forEach((s) => { counts[W.speedShardOf(s)] = (counts[W.speedShardOf(s)] || 0) + 1; });
  assert.ok(Math.max(...Object.values(counts)) <= 32, 'shard size ' + Math.max(...Object.values(counts)));
  // worker/api shard hash agree (packed read finds the right shard)
  for (const s of ['BTCUSDT', 'ZECUSDT', 'BANANATRY', 'ETHUSDC']) {
    assert.strictEqual(W.speedShardOf(s), F.speedShardOf(s));
  }
});
t('speed pack/unpack roundtrip', () => {
  const r = { t: 1798900000000 - (1798900000000 % 60000), p: 0.5732, y: 1, b: 0.51, pat: 'hammer', reg: 'bulltrend', vol: 'vol-hi' };
  const back = W.unpackSpeedRecord(W.packSpeedRecord(r));
  assert.strictEqual(back.t, r.t); assert.strictEqual(back.p, r.p);
  assert.strictEqual(back.y, 1); assert.strictEqual(back.pat, 'hammer');
  assert.strictEqual(back.reg, 'bulltrend'); assert.strictEqual(back.vol, 'vol-hi');
  assert.deepStrictEqual(F.unpackSpeedRecord(W.packSpeedRecord(r)), back);
});
(async () => {
  // Speed shard simulation: first visit backfills, repeat visit adds 0
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const u = new URL(url);
    const sym = u.searchParams.get('symbol') || (u.searchParams.get('currency_pair') || '').replace('_', '') || u.searchParams.get('instId') || 'X';
    let seed = 0; for (const ch of sym) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    const nowMin = Math.floor(Date.now() / 60000) * 60000;
    const rows = []; let price = 100;
    for (let i = 999; i >= 0; i--) { const o = price; price *= (1 + (rnd() - 0.495) * 0.002);
      const t = nowMin - i * 60000, h = Math.max(o, price) * 1.0005, l = Math.min(o, price) * 0.9995;
      // Gate format: [tsSec, quoteVol, close, high, low, open, baseVol, closed]
      rows.push(url.includes('gateio')
        ? [String(t / 1000), '1000', String(price), String(h), String(l), String(o), '10', 'true']
        : [t, String(o), String(h), String(l), String(price), '10']); }
    return { ok: true, status: 200, json: async () => rows };
  };
  const store = new Map();
  const kv = { get: async (k) => store.get(k) || null, put: async (k, v) => { store.set(k, v); } };
  try {
    const now = new Date();
    const r1 = await W.runSpeedShard({ MP_AI_KV: kv }, now);
    assert.ok(r1.added > 1000 && r1.errors === 0, JSON.stringify(r1).slice(0, 200));
    const r2 = await W.runSpeedShard({ MP_AI_KV: kv }, now);
    assert.strictEqual(r2.added, 0, 'repeat visit recounts nothing');
    // packed state readable through the API fallback
    const sym = r1.perSymbol[0].symbol;
    const st = await F.readSpeedState(kv, 'crypto', sym, W.speedTfsFor(sym)[0]);
    assert.ok(st && st.records.length > 100, 'api reads packed speed memory');
    n++; console.log('PASS', n, 'speed shard sim: backfill, no recount, api packed read');
  } finally { globalThis.fetch = realFetch; }
})().catch((e) => { console.error('SPEED SHARD FAIL', e); process.exit(1); });
t('speed candle parsers: Bybit/Gate/Binance formats', () => {
  const b = W.parseBybitKlines({ result: { list: [['1700000000000', '10', '12', '9', '11', '5']] } });
  assert.deepStrictEqual(b, [{ t: 1700000000000, o: 10, h: 12, l: 9, c: 11, v: 5 }]);
  const g = W.parseGateKlines([['1700000000', '100', '11', '12', '9', '10', '5', 'true']]);
  assert.deepStrictEqual(g, [{ t: 1700000000000, o: 10, h: 12, l: 9, c: 11, v: 5 }]);
  const m = W.parseBinanceKlines([[1700000000000, '10', '12', '9', '11', '5']]);
  assert.deepStrictEqual(m, [{ t: 1700000000000, o: 10, h: 12, l: 9, c: 11, v: 5 }]);
});

t('market-maker buckets: sweep/trap/flow/vwap/zone + pack roundtrip', () => {
  const cs = [];
  for (let i = 0; i < 25; i++) cs.push({ t: i * 60000, o: 100, h: 101, l: 99, c: 100, v: 10 });
  cs.push({ t: 25 * 60000, o: 100, h: 103, l: 99.5, c: 100.5, v: 30 }); // sweep up + absorb
  const mm = W.marketMakerAt(cs, 25, 'crowded-long');
  assert.strictEqual(mm.mmSweep, 'sweep-up');
  assert.strictEqual(mm.mmCrowd, 'crowded-long');
  assert.ok(mm.mmVwap && mm.mmZone);
  const r = { t: 1798900000000 - (1798900000000 % 60000), p: 0.55, y: 0, b: 0.5, pat: 'hammer', reg: 'range', vol: 'vol-hi', ...mm };
  const back = W.unpackSpeedRecord(W.packSpeedRecord(r));
  assert.strictEqual(back.mmSweep, 'sweep-up');
  assert.deepStrictEqual(F.unpackSpeedRecord(W.packSpeedRecord(r)), back);
  const keys = F.specKeysOf({ t: 0, p: 0.55, ...mm }, 0, [], 'crypto', '15m');
  assert.strictEqual(keys.mmSweep, 'sweep-up');
  assert.ok('mmFlowReg' in keys && 'mmZonePat' in keys);
  const cleaned = F.cleanRecord({ t: Date.now() - 60000, p: 0.55, y: 1, pat: 'hammer', reg: 'range', mmSweep: 'sweep-up', mmFlow: 'evil' }, true);
  assert.strictEqual(cleaned.mmSweep, 'sweep-up');
  assert.strictEqual(cleaned.mmFlow, undefined);
});
t('small sample building + dead pairs', () => {
  const st = F.calcStats(Array.from({ length: 7 }, (_, i) => ({ t: i * 60000, p: 0.4, y: 1, b: 0.5, pat: 'none', reg: 'range' })), 'X', 'crypto', '15m');
  assert.strictEqual(st.building, true);
  assert.strictEqual(st.accDisplay, null);
  assert.ok(W.SPEED_DEAD.has('ZROTRY') && W.SPEED_DEAD.has('EWJBUSDT'));
});
