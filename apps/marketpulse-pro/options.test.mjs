/* Options EOD (NSE F&O bhavcopy) regression tests.
 * Run: node options.test.mjs  (no network: fetch is injected/stubbed) */
import assert from 'node:assert';
import fs from 'node:fs';
import vm from 'node:vm';
import zlib from 'node:zlib';
import {
  parseFoBhavcopy, deriveSignals, parseParticipantOi, unzipFirstCsv,
  fetchOptionsEod, optionsFreshness, optionsBucket
} from '../../worker/src/options.js';
import { _test as W } from '../../worker/src/index.js';
import { onRequestGet, _test as F } from '../../functions/api/mp-options.js';

let n = 0;
const t = (name, fn) => { const r = fn(); if (r && r.then) return r.then(() => { n++; console.log('PASS', n, name); }); n++; console.log('PASS', n, name); };

/* Fixture with hand-computed expectations.
 * Spot 25000, front expiry 2027-01-07, trade date 2027-01-01.
 * CE OI 100/200/300/1000/200 = 1800, PE OI 1000/600/300/200/100 = 2200
 *   -> PCR(OI) 1.2222; vol 150 vs 200 -> 1.3333; dOI 150 vs 200 -> 1.3333
 * Near-ATM (±2% = 24500..25500): CE 1500, PE 1100 -> 0.7333
 * Max pain 25000 (pain 400k, next best 550k) -> dist 0%
 * CE median OI 200 -> walls >=300: 25500, 25000; resistance 25500
 * PE median OI 300 -> walls >=450: 24000, 24500; support 24000
 * Strike totals 1100/800/600/1200/300, top3 3100/4000 -> 77.5% */
const HEADER = 'TradDt,BizDt,Sgmt,Src,FinInstrmTp,FinInstrmId,ISIN,TckrSymb,SctySrs,XpryDt,FininstrmActlXpryDt,StrkPric,OptnTp,FinInstrmNm,OpnPric,HghPric,LwPric,ClsPric,LastPric,PrvsClsgPric,UndrlygPric,SttlmPric,OpnIntrst,ChngInOpnIntrst,TtlTradgVol,TtlTrfVal,TtlNbOfTxsExctd,NewBrdLotQty';
function row(sym, expiry, strike, type, oi, doi, vol, close, prev, spot, instr) {
  return ['2027-01-01', '2027-01-01', 'FO', 'NSE', instr || 'IDO', '1', '', sym, '', expiry, expiry,
    strike, type, sym + expiry + strike + type, close, close, close, close, close, prev, spot, close,
    oi, doi, vol, '0', '10', '25'].join(',');
}
const CE = [[24000, 100, 10, 10], [24500, 200, 20, 20], [25000, 300, 30, 30], [25500, 1000, 40, 40], [26000, 200, 50, 50]];
const PE = [[24000, 1000, 90, 60], [24500, 600, 60, 50], [25000, 300, 30, 40], [25500, 200, 15, 30], [26000, 100, 5, 20]];
const CSV = [HEADER,
  ...CE.map(([k, oi, doi, vol]) => row('NIFTY', '2027-01-07', k, 'CE', oi, doi, vol, 100, 90, 25000)),
  ...PE.map(([k, oi, doi, vol]) => row('NIFTY', '2027-01-07', k, 'PE', oi, doi, vol, 100, 90, 25000)),
  row('NIFTY', '2027-01-28', 25000, 'CE', 1800, 0, 0, 200, 190, 25000), // far expiry: all-expiry PCR only
  row('NIFTY', '2027-01-28', '', '', 5000, 100, 1000, 25100, 25000, 25000, 'IDF'), // future: +0.4%
  row('BANKNIFTY', '2027-01-07', 55000, 'CE', 999, 9, 9, 100, 90, 55000), // other symbol: excluded
  row('NIFTYNXT50', '2027-01-07', 25000, 'CE', 999, 9, 9, 100, 90, 25000), // decoy prefix: excluded
  row('RELIANCE', '2027-01-28', 2500, 'CE', 999, 9, 9, 100, 90, 2500)
].join('\n');

await t('exact PCR / max-pain / walls / concentration from fixture', () => {
  const sig = deriveSignals(parseFoBhavcopy(CSV, 'NIFTY'), { todayIso: '2027-01-02' });
  assert.strictEqual(sig.asOf, '2027-01-01');
  assert.strictEqual(sig.spot, 25000);
  assert.strictEqual(sig.frontExpiry, '2027-01-07');
  assert.strictEqual(sig.expiryDays, 6);
  assert.strictEqual(sig.daysToExpiry, 5);
  assert.strictEqual(sig.pcrOi, 1.2222);
  assert.strictEqual(sig.pcrVol, 1.3333);
  assert.strictEqual(sig.pcrDeltaOi, 1.3333);
  assert.strictEqual(sig.pcrOiAllExpiries, 0.6111); // 2200/(1800+1800)
  assert.strictEqual(sig.nearAtm.pcrOi, 0.7333);
  assert.strictEqual(sig.nearAtm.windowPct, 2);
  assert.strictEqual(sig.maxPain, 25000);
  assert.strictEqual(sig.maxPainDistPct, 0);
  assert.strictEqual(sig.resistance.strike, 25500);
  assert.strictEqual(sig.support.strike, 24000);
  assert.deepStrictEqual(sig.ceWalls.map((w) => w.strike), [25500, 25000]);
  assert.deepStrictEqual(sig.peWalls.map((w) => w.strike), [24000, 24500]);
  assert.strictEqual(sig.concentrationTop3Pct, 77.5);
  assert.strictEqual(sig.buildup, 'long-buildup'); // future +0.4%, OI +9.59%
  assert.strictEqual(sig.atmStrike, 25000);
});

await t('empty / blocked bhavcopy throws, never invents signals', async () => {
  assert.throws(() => parseFoBhavcopy('', 'NIFTY'));
  assert.throws(() => parseFoBhavcopy(HEADER + '\n', 'NIFTY'), /no NIFTY option rows/);
  assert.throws(() => parseFoBhavcopy(CSV, 'SENSEX'), /unsupported/);
  assert.strictEqual(deriveSignals({ rows: [] }), null);
  await assert.rejects(
    fetchOptionsEod(['NIFTY'], { now: new Date('2027-01-02T05:00:00Z'), fetchImpl: async () => ({ ok: false, status: 404 }) }),
    /HTTP 404/);
});

await t('stale / previous-session labels (Saturday -> Friday EOD)', () => {
  const sat = optionsFreshness('2027-01-01', '2027-01-02');
  assert.strictEqual(sat.stale, false);
  assert.match(sat.label, /previous session 2027-01-01/);
  const old = optionsFreshness('2026-12-20', '2027-01-02');
  assert.strictEqual(old.stale, true);
  assert.match(old.label, /STALE/);
});

await t('participant OI nets (all indices pooled)', () => {
  const csv = [
    'Participant wise Open Interest (no. of contracts) in Equity Derivatives as on 01-Jan-2027',
    'Client Type,Future Index Long,Future Index Short,Future Stock Long,Future Stock Short,Option Index Call Long,Option Index Put Long,Option Index Call Short,Option Index Put Short,Option Stock Call Long,Option Stock Put Long,Option Stock Call Short,Option Stock Put Short,Total Long Contracts,Total Short Contracts',
    'Client,150000,80000,0,0,3000000,3200000,3100000,3300000,0,0,0,0,0,0',
    'FII,40000,130000,0,0,2000000,1800000,1900000,2100000,0,0,0,0,0,0',
    'TOTAL,190000,210000,0,0,5000000,5000000,5000000,5400000,0,0,0,0,0,0'
  ].join('\n');
  const p = parseParticipantOi(csv);
  assert.strictEqual(p.date, '2027-01-01');
  assert.strictEqual(p.groups.fii.indexFutNet, -90000);
  assert.strictEqual(p.groups.client.indexFutNet, 70000);
  assert.strictEqual(p.groups.fii.indexPutNet, -300000);
  assert.strictEqual(parseParticipantOi('garbage'), null);
  const p2 = parseParticipantOi(csv.replace('as on 01-Jan-2027', 'as on January 01, 2027'));
  assert.strictEqual(p2.date, '2027-01-01');
});

/* Minimal ZIP builder (deflate) to prototype-test unzipFirstCsv. */
function makeZip(name, text) {
  const data = Buffer.from(text);
  const comp = zlib.deflateRawSync(data);
  const crcTable = [];
  for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcTable[i] = c >>> 0; }
  let crc = 0xffffffff;
  for (const b of data) crc = crcTable[(crc ^ b) & 0xff] ^ (crc >>> 8);
  crc = (crc ^ 0xffffffff) >>> 0;
  const nameBuf = Buffer.from(name);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(8, 8);
  local.writeUInt32LE(crc, 14); local.writeUInt32LE(comp.length, 18); local.writeUInt32LE(data.length, 22);
  local.writeUInt16LE(nameBuf.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6);
  central.writeUInt16LE(8, 10); central.writeUInt32LE(crc, 16);
  central.writeUInt32LE(comp.length, 20); central.writeUInt32LE(data.length, 24);
  central.writeUInt16LE(nameBuf.length, 28); central.writeUInt32LE(0, 42);
  const cdOffset = 30 + nameBuf.length + comp.length;
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(1, 8); eocd.writeUInt16LE(1, 10);
  eocd.writeUInt32LE(46 + nameBuf.length, 12); eocd.writeUInt32LE(cdOffset, 16);
  return Buffer.concat([local, nameBuf, comp, central, nameBuf, eocd]);
}

await t('zip prototype: deflated CSV inside zip round-trips + fetch path', async () => {
  const zip = makeZip('BhavCopy_NSE_FO_0_0_0_20270101_F_0000.csv', CSV);
  assert.strictEqual(await unzipFirstCsv(zip), CSV);
  await assert.rejects(unzipFirstCsv(Buffer.from('not a zip at all, definitely not')), /not a zip|size/);
  const bundle = await fetchOptionsEod(['NIFTY'], {
    now: new Date('2027-01-02T05:00:00Z'), // Saturday IST -> Friday file
    fetchImpl: async (url) => {
      if (url.includes('20270101')) return { ok: true, arrayBuffer: async () => zip.buffer.slice(zip.byteOffset, zip.byteOffset + zip.byteLength) };
      return { ok: false, status: 404, text: async () => '' };
    }
  });
  assert.strictEqual(bundle.asOf, '2027-01-01');
  assert.strictEqual(bundle.signals.NIFTY.pcrOi, 1.2222);
});

await t('endpoint: origin allowlist, symbol allowlist, honest 503, KV last-good stale', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('blocked in test'); };
  try {
    const foreign = await onRequestGet({ request: new Request('https://x/api/mp-options?symbol=NIFTY', { headers: { origin: 'https://evil.example' } }), env: {} });
    assert.strictEqual(foreign.status, 403);
    const badSym = await onRequestGet({ request: new Request('https://x/api/mp-options?symbol=SENSEX'), env: {} });
    assert.strictEqual(badSym.status, 400);
    const down = await onRequestGet({ request: new Request('https://x/api/mp-options?symbol=NIFTY'), env: {} });
    assert.strictEqual(down.status, 503);
    assert.strictEqual((await down.json()).ok, false);
    const bundle = { asOf: '2027-01-01', file: 'f.zip', participant: null,
      signals: { NIFTY: deriveSignals(parseFoBhavcopy(CSV, 'NIFTY'), { todayIso: '2027-01-02' }) } };
    const kv = { get: async () => JSON.stringify({ fetchedAt: 1, checkedAt: 1, bundle }), put: async () => {} };
    const staleRes = await onRequestGet({ request: new Request('https://x/api/mp-options?symbol=NIFTY'), env: { MP_AI_KV: kv } });
    const staleJson = await staleRes.json();
    assert.strictEqual(staleRes.status, 200);
    assert.strictEqual(staleJson.stale, true);
    assert.match(staleJson.freshness, /STALE/);
    assert.strictEqual(staleJson.signals.pcrOi, 1.2222);
    assert.strictEqual(F.originAllowed(new Request('https://x/', { headers: { origin: 'https://natwarrathore.in' } })), true);
  } finally { globalThis.fetch = realFetch; }
});

await t('worker context: snapshotFeatures + rec.opt bucket, cap 0.02, n>=12', () => {
  const snap = W.snapshotFeatures({ fetchedAt: 123, sources: {
    optionsEod: { asOf: '2027-01-01',
      nifty: { pcrOi: 1.2222, maxPainDistPct: 0, daysToExpiry: 5 },
      banknifty: { pcrOi: 0.6, maxPainDistPct: -2, daysToExpiry: 5 } }
  } });
  assert.strictEqual(snap.pcrOi, 1.2222);
  assert.strictEqual(snap.maxPainDistPct, 0);
  assert.strictEqual(snap.expiryDays, 5);
  assert.strictEqual(snap.bankPcrOi, 0.6);
  assert.strictEqual(W.optionsBucketFor(snap, '^NSEI'), 'opt-put-heavy');
  assert.strictEqual(W.optionsBucketFor(snap, '^NIFTYBANK'), 'opt-call-heavy');
  assert.strictEqual(W.optionsBucketFor(snap, 'BTCUSDT'), null); // Nifty PCR never nudges BTC
  assert.strictEqual(optionsBucket({ pcrOi: 0.95, maxPainDistPct: 1.5 }), 'opt-maxpain-above');
  // groupBias cap + minimum sample (the rec.opt bias uses cap 0.02)
  assert.strictEqual(W.groupBias({ n: 11, up: 11 }, 0.02), 0);
  assert.strictEqual(W.groupBias({ n: 10000, up: 10000 }, 0.02), 0.02);
  assert.ok(Math.abs(W.groupBias({ n: 12, up: 9 }, 0.02)) < 0.02, 'small sample shrunk below cap');
  assert.strictEqual(W.groupBias({ n: 12, up: 12 }, 0.02), 0.02); // extreme small sample still capped
  // resolvedRecords stamps rec.opt only for the index symbol
  const candles = [];
  let price = 25000;
  for (let i = 0; i < 90; i++) { price += (i % 3 - 1) * 10; candles.push({ t: 1700000000000 + i * 300000, o: price, h: price + 5, l: price - 5, c: price + 2, v: 1000 }); }
  const ctxHist = [{ at: candles[60].t, pcrOi: 1.5, maxPainDistPct: 0, bankPcrOi: null, bankMaxPainDistPct: null }];
  const prior = Array.from({ length: 20 }, (_, i) => ({ t: candles[0].t + i, p: 0.55, y: 1, opt: 'opt-put-heavy' }));
  const recs = W.resolvedRecords(candles, '5m', candles[89].t + 600000, ctxHist, prior, '^NSEI');
  assert.ok(recs.some((r) => r.opt === 'opt-put-heavy'), 'rec.opt stamped for ^NSEI');
  const recsBtc = W.resolvedRecords(candles, '5m', candles[89].t + 600000, ctxHist, prior, 'BTCUSDT');
  assert.ok(!recsBtc.some((r) => r.opt), 'no rec.opt for BTC');
  assert.ok(W.statsFor(recs).byOptions['opt-put-heavy'].n >= 1, 'byOptions grouped');
});

await t('app nudge: capped ±2pp, stale = 0, never crosses TAKE gate alone', () => {
  const store = { mp_sound: 'false' };
  const els = {};
  const fakeEl = (id) => els[id] || (els[id] = { id, hidden: true, innerHTML: '', textContent: '', className: '', style: {}, dataset: {}, addEventListener() {}, appendChild() {}, remove() {} });
  const sandbox = {
    console, setTimeout, clearTimeout, setInterval, clearInterval,
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; }, key: () => null, get length() { return 0; } },
    document: { getElementById: (id) => (id === 'chartCanvas' ? null : fakeEl(id)), createElement: () => fakeEl('tmp' + Math.random()), querySelectorAll: () => [], documentElement: {}, hidden: false },
    navigator: {}, location: { search: '' }, URLSearchParams,
    fetch: () => Promise.reject(new Error('offline in tests')),
    WebSocket: class { constructor() { this.readyState = 1; } send() {} close() {} }
  };
  sandbox.window = sandbox; sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(new URL('./app.js', import.meta.url), 'utf8'), sandbox, { filename: 'app.js' });
  const MP = sandbox.window.MP;
  assert.strictEqual(MP.optionsSymbolFor('stock', '^NSEI'), 'NIFTY');
  assert.strictEqual(MP.optionsSymbolFor('stock', '^NSEBANK'), 'BANKNIFTY'); // page internal = Yahoo symbol
  assert.strictEqual(MP.optionsSymbolFor('crypto', 'BTCUSDT'), null);
  const hot = { ok: true, stale: false, signals: { pcrOi: 3, nearAtm: { pcrOi: 3 }, maxPainDistPct: 5, daysToExpiry: 3 } };
  assert.strictEqual(MP.optionsNudgePp(hot), 2); // capped
  const cold = { ok: true, stale: false, signals: { pcrOi: 0.1, nearAtm: { pcrOi: 0.1 }, maxPainDistPct: -5, daysToExpiry: 3 } };
  assert.strictEqual(MP.optionsNudgePp(cold), -2);
  assert.strictEqual(MP.optionsNudgePp(Object.assign({}, hot, { stale: true })), 0);
  assert.strictEqual(MP.applyOptionsNudge(51, 2), 51.9); // cannot cross 52 TAKE gate
  assert.strictEqual(MP.applyOptionsNudge(49, -2), 48.1);
  assert.strictEqual(MP.applyOptionsNudge(55, 2), 57); // already past gate: full nudge
});

await t('options row paints when EOD fetch resolves after first card render (closed market)', async () => {
  const store = { mp_sound: 'false' };
  const els = {};
  const fakeEl = (id) => els[id] || (els[id] = { id, hidden: true, innerHTML: '', textContent: '', className: '', style: {}, dataset: {}, addEventListener() {}, appendChild() {}, remove() {}, setAttribute() {} });
  let calls = 0;
  const payload = { ok: true, symbol: 'NIFTY', asOf: '2027-01-01', stale: false, freshness: 'EOD · previous session 2027-01-01',
    signals: { pcrOi: 0.7905, nearAtm: { pcrOi: 0.9035 }, maxPain: 25300, maxPainDistPct: 0.1,
      resistance: { strike: 26500 }, support: { strike: 25000 }, frontExpiry: '2027-01-05', daysToExpiry: 3 } };
  const sandbox = {
    console, setTimeout, clearTimeout, setInterval, clearInterval, AbortController,
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; }, key: () => null, get length() { return 0; } },
    document: { getElementById: (id) => (id === 'chartCanvas' ? null : fakeEl(id)), createElement: () => fakeEl('tmp' + Math.random()), querySelectorAll: () => [], documentElement: {}, hidden: false },
    navigator: {}, location: { search: '' }, URLSearchParams,
    fetch: (url) => { calls++; assert.ok(String(url).includes('/api/mp-options?symbol=NIFTY'));
      return Promise.resolve({ ok: true, json: () => Promise.resolve(payload) }); },
    WebSocket: class { constructor() { this.readyState = 1; } send() {} close() {} }
  };
  sandbox.window = sandbox; sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(new URL('./app.js', import.meta.url), 'utf8'), sandbox, { filename: 'app.js' });
  const MP = sandbox.window.MP, S = MP.state;
  S.mode = 'stock'; S.symbol = '^NSEI'; S.tf = '5m'; S._loading = false; S.ind = null; S.chances = null;
  S.candles = Array.from({ length: 10 }, (_, i) => ({ t: 1700000000000 + i * 300000, o: 25270, h: 25290, l: 25260, c: 25275.5, v: 1000 }));
  S.meta = { price: 25275.5, currency: '₹', liveTime: Date.now() - 3600000 };
  S.lastTickAt = S.meta.liveTime;
  S.tradePlan = { dir: 1, score: 60, oddsUp: 52, atr: 50,
    main: { dir: 1, trigger: 25300, stop: 25200, target1: 25400, target2: 25500, rr: 2, chance: 55, chanceN: 10, chanceOpen: 0 } };
  MP.maybeRenderIntradayCard(true); // first render, fetch not resolved yet
  // Regression (live 2027-01-02): row must exist from first paint and the
  // card render itself must kick the EOD fetch — previously neither the
  // row nor any PCR text appeared on a closed market.
  assert.ok(els.intradayCard.innerHTML.includes('Options EOD (PCR / max pain)'), 'row present from first paint');
  assert.ok(els.intradayCard.innerHTML.includes('PCR'), 'PCR text present from first paint');
  await new Promise((r) => setTimeout(r, 50)); // let kicked fetch settle + repaint
  assert.strictEqual(calls, 1, 'card render kicked exactly one EOD fetch');
  assert.ok(els.intradayCard.innerHTML.includes('Options EOD (PCR / max pain)'), 'row painted after fetch');
  assert.ok(els.intradayCard.innerHTML.includes('PCR(OI) 0.79'), 'PCR value painted');
  assert.ok(els.intradayCard.innerHTML.includes('max pain'), 'max pain painted');
  assert.ok(!els.intradayCard.innerHTML.includes('could not be loaded'), 'failure note gone');
});

console.log('\nAll ' + n + ' options tests passed.');
